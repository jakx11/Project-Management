import { ANNEX_A_PARAMS, WEIGHTED_FACTORS } from '../domain/types';
import type { Project, SectionRows } from '../model';
import type { ProjectContent } from '../portfolio/model';
import { emptySchedule } from '../schedule/types';
import { sampleProject, type SyntheticProject } from '../portfolio/test-fixtures';
import { composeWrites } from './compose';
import { planImport } from './plan';
import type { AppView, ImportPlan } from './types';

// T211 — de un plan y una selección, lo que se escribe: secciones enteras ya fusionadas con sus previas, o el
// proyecto entero con el ID asignado. AC4, AC5, AC7 (`before`).

/** Las siete secciones de un proyecto sintético (sin su ID ni sus parámetros). */
function rowsOf(p: SyntheticProject): SectionRows {
  const { general, classification, controlPoints, milestones, raid, tests, benefits } = p;
  return {
    general,
    classification,
    controlPoints,
    milestones,
    raid,
    tests,
    benefits,
    schedule: emptySchedule(),
    transfer: null,
    plant: null,
  };
}

/** El primer elemento de una lista de ejemplo (falla si está vacía). */
function at0<T>(list: readonly T[]): T {
  const item = list[0];
  if (item === undefined) throw new Error('lista de ejemplo vacía');
  return item;
}

function appProject(id: string): Project {
  const rows = rowsOf(sampleProject(id));
  return {
    ...rows,
    id,
    publicationStatus: 'Publicado',
    lastPublishedAt: null,
    paramsSnapshot: null,
    lastLevel: null,
    createdAt: '2027-01-01T00:00:00.000Z',
    updatedAt: '2027-01-01T00:00:00.000Z',
  };
}

function bookProject(id: string): ProjectContent {
  const rows = rowsOf(sampleProject(id));
  return {
    sourceId: id,
    ...rows,
    weights: WEIGHTED_FACTORS.map((f) => ANNEX_A_PARAMS.weights[f] / 100),
    weightsSource: 'estándar',
    ranges: { budget: [50_000, 150_000, 500_000, 2_000_000], duration: [2, 4, 8, 14] },
    rangesSource: 'estándar',
    scheduleDigest: null,
    warnings: [],
  };
}

const view = (projects: Project[], folderIds: string[] = []): AppView => ({
  projects,
  folderIds: new Set(folderIds),
  draftSections: () => [],
});

function onlyPlan(plans: ImportPlan[]): ImportPlan {
  const [first] = plans;
  if (first === undefined || plans.length !== 1) throw new Error('se esperaba un plan');
  return first;
}

describe('AC4, AC5, AC7 — completar: secciones enteras con sus previas', () => {
  const app = appProject('P-001');
  app.general.sponsor = null;
  const book = bookProject('P-001');
  book.general.sponsor = 'Patrocinadora Nueva';
  book.general.projectManager = 'Otro gerente';
  book.milestones = [
    { ...at0(book.milestones), name: 'Arranque cambiado' },
    { ...at0(book.milestones), milestoneId: 'H-03', name: 'Cierre' },
  ];
  const plan = onlyPlan(planImport([book], view([app]), ANNEX_A_PARAMS, 'create'));

  it('conserva cada valor y elemento existente en su posición y agrega solo IDs nuevos', () => {
    const write = composeWrites(plan, { sourceId: 'P-001', action: 'complete' });
    if (write.kind !== 'complete') throw new Error('se esperaba completar');
    expect(write.id).toBe('P-001');
    expect(write.sections.general).toEqual({ ...app.general, sponsor: 'Patrocinadora Nueva' });
    const rows = write.sections.milestones ?? [];
    expect(rows.slice(0, app.milestones.length)).toEqual(app.milestones);
    expect(rows.slice(app.milestones.length).map((m) => m.milestoneId)).toEqual(['H-03']);
    expect(Object.keys(write.sections).sort()).toEqual(['general', 'milestones']);
  });

  it('`before` trae las mismas secciones tal como estaban', () => {
    const write = composeWrites(plan, { sourceId: 'P-001', action: 'complete' });
    if (write.kind !== 'complete') throw new Error('se esperaba completar');
    expect(write.before).toEqual({ general: app.general, milestones: app.milestones });
  });

  it('lo compuesto no comparte objetos con el plan (cambiarlo no altera el plan)', () => {
    const write = composeWrites(plan, { sourceId: 'P-001', action: 'complete' });
    if (write.kind !== 'complete' || write.sections.general === undefined) throw new Error('sin generales');
    write.sections.general.sponsor = 'Cambiado';
    expect(plan.complete?.sections.general?.sponsor).toBe('Patrocinadora Nueva');
  });
});

describe('AC3, AC8 — crear: el proyecto entero con el ID asignado', () => {
  it('`create` sin ID asignado usa el ID del libro', () => {
    const plan = onlyPlan(planImport([bookProject('P-010')], view([]), ANNEX_A_PARAMS, 'create'));
    const write = composeWrites(plan, { sourceId: 'P-010', action: 'create' });
    expect(write).toEqual({ kind: 'create', id: 'P-010', data: plan.create });
  });

  it('`create` con `assignedId` usa ese ID', () => {
    const plan = onlyPlan(planImport([bookProject('P-010')], view([]), ANNEX_A_PARAMS, 'create'));
    const write = composeWrites(plan, { sourceId: 'P-010', action: 'create' }, 'P-044');
    expect(write.kind).toBe('create');
    expect(write.id).toBe('P-044');
  });

  it('`newId` usa el ID propuesto, o el asignado al aplicar', () => {
    const plan = onlyPlan(planImport([bookProject('P-005')], view([], ['P-005']), ANNEX_A_PARAMS, 'create'));
    expect(composeWrites(plan, { sourceId: 'P-005', action: 'newId' })).toEqual({
      kind: 'create',
      id: 'P-006',
      data: plan.create,
    });
    expect(composeWrites(plan, { sourceId: 'P-005', action: 'newId' }, 'P-050').id).toBe('P-050');
  });

  it('una acción que el plan no permite se rechaza', () => {
    const plan = onlyPlan(planImport([bookProject('P-005')], view([], ['P-005']), ANNEX_A_PARAMS, 'create'));
    expect(() => composeWrites(plan, { sourceId: 'P-005', action: 'complete' })).toThrow();
    expect(() => composeWrites(plan, { sourceId: 'P-999', action: 'newId' })).toThrow();
  });

  it('con el mismo sourceId: `create` sobre un proyecto que ya existe se rechaza', () => {
    const plan = onlyPlan(
      planImport([bookProject('P-001')], view([appProject('P-001')]), ANNEX_A_PARAMS, 'create'),
    );
    // Precondición: hay algo que importar y el plan sí trae el proyecto para crear con ID nuevo.
    const book = bookProject('P-001');
    book.milestones = [...book.milestones, { ...at0(book.milestones), milestoneId: 'H-09' }];
    const exists = onlyPlan(planImport([book], view([appProject('P-001')]), ANNEX_A_PARAMS, 'create'));
    expect(exists.state).toBe('exists');
    expect(exists.create).not.toBeNull();
    expect(() => composeWrites(exists, { sourceId: 'P-001', action: 'create' })).toThrow();
    // Sin cambios: `complete` existe en el plan pero no está entre las acciones.
    expect(plan.state).toBe('upToDate');
    expect(plan.complete).not.toBeNull();
    expect(() => composeWrites(plan, { sourceId: 'P-001', action: 'complete' })).toThrow();
  });
});
