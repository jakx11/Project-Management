import { DEFAULT_SCHEDULE_FIELDS } from '../model';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { ControlPointNumber } from '../domain/control-points';
import { ANNEX_A_PARAMS, WEIGHTED_FACTORS } from '../domain/types';
import { validateSection } from '../main/validation';
import type { BookSection as Section, ControlPointRecord, Project, SectionRows } from '../model';
import type { ProjectContent } from '../portfolio/model';
import { readWorkbook } from '../portfolio/read-workbook';
import { exportProjectToXlsx } from '../export/xlsx';
import { emptySchedule, type Task } from '../schedule/types';
import {
  importBooks,
  sampleProject,
  type ImportBookName,
  type SyntheticProject,
} from '../portfolio/test-fixtures';
import { draftBlockedCount, isNothingToImport, planImport, summaryOf } from './plan';
import { CASES, createRng, randomCase } from './test-generator';
import type { AppView, ImportMode, ImportPlan, Line } from './types';

// T208 — tabla de casos fijos de `planImport` (plan §5) y generador con semilla. Reglas: página
// `02-DOCS/wiki/pmo/importacion-excel.md`. Cada prueba lleva el criterio que cubre.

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

const POINTS: readonly ControlPointNumber[] = [1, 2, 3, 4, 5, 6, 7];

const emptyPoint = (n: ControlPointNumber): ControlPointRecord => ({
  n,
  plannedDate: null,
  actualDate: null,
  decision: 'Pendiente',
  approver: null,
  cyberOtConformity: 'No aplica',
  notes: null,
});

/** Las siete casillas, como las entrega el repositorio, con las capturadas encima. */
const sevenPoints = (captured: readonly ControlPointRecord[]): ControlPointRecord[] =>
  POINTS.map((n) => captured.find((p) => p.n === n) ?? emptyPoint(n));

/** Un proyecto de la app con datos del ejemplo sintético. */
function appProject(id: string, over: Partial<SectionRows> = {}): Project {
  const rows = rowsOf(sampleProject(id));
  return {
    ...rows,
    ...over,
    controlPoints: sevenPoints(over.controlPoints ?? rows.controlPoints),
    id,
    publicationStatus: 'Publicado',
    lastPublishedAt: null,
    paramsSnapshot: null,
    lastLevel: null,
    createdAt: '2027-01-01T00:00:00.000Z',
    updatedAt: '2027-01-01T00:00:00.000Z',
  };
}

/** Un proyecto recién creado a mano: solo nombre y `Activo`. */
function blankProject(id: string): Project {
  const base = appProject(id);
  return {
    ...base,
    general: {
      ...DEFAULT_SCHEDULE_FIELDS,
      name: `Proyecto ${id}`,
      businessOwner: null,
      itBusinessPartner: null,
      projectManager: null,
      sponsor: null,
      location: null,
      phase: null,
      status: 'Activo',
      startDate: null,
      plannedEndDate: null,
      approvedBudgetUsd: null,
      executedBudgetUsd: null,
      scheduleProgressPct: null,
      pendingDecision: null,
      statusComment: null,
      projectType: null,
    },
    classification: {
      factors: {
        businessImpact: null,
        techComplexity: null,
        implementationComplexity: null,
        dependencies: null,
        operationalCriticality: null,
        areasInvolved: null,
        vendorCount: null,
        residualRisk: null,
      },
      techChecklist: null,
      techForced: false,
      anchors: { cyber: null, ot: null, regulatory: null, continuity: null },
    },
    controlPoints: sevenPoints([]),
    milestones: [],
    raid: [],
    tests: [],
    benefits: [],
  };
}

const STANDARD_WEIGHTS = WEIGHTED_FACTORS.map((f) => ANNEX_A_PARAMS.weights[f] / 100);

/** Un proyecto del libro con los datos del ejemplo sintético. */
function bookProject(id: string, over: Partial<ProjectContent> = {}): ProjectContent {
  const rows = rowsOf(sampleProject(id));
  return {
    sourceId: id,
    ...rows,
    weights: STANDARD_WEIGHTS,
    weightsSource: 'estándar',
    ranges: { budget: [50_000, 150_000, 500_000, 2_000_000], duration: [2, 4, 8, 14] },
    rangesSource: 'estándar',
    scheduleDigest: null,
    warnings: [],
    ...over,
  };
}

function view(
  projects: Project[],
  folderIds: string[] = [],
  drafts: Partial<Record<string, Section[]>> = {},
): AppView {
  return { projects, folderIds: new Set(folderIds), draftSections: (id) => drafts[id] ?? [] };
}

const plan = (book: ProjectContent[], app: AppView, mode: ImportMode = 'create'): ImportPlan[] =>
  planImport(book, app, ANNEX_A_PARAMS, mode);

function only(plans: ImportPlan[]): ImportPlan {
  expect(plans).toHaveLength(1);
  const [first] = plans;
  if (first === undefined) throw new Error('sin plan');
  return first;
}

const labels = (lines: readonly { label: string }[]): string[] => lines.map((l) => l.label);
const line = (lines: readonly Line[], label: string): Line | undefined =>
  lines.find((l) => l.label === label);

/** Aplica lo que el plan permite (crear o completar) sobre la app, como lo haría el servicio. */
function applyAll(app: AppView, plans: ImportPlan[]): AppView {
  let projects = [...app.projects];
  for (const p of plans) {
    if (p.choices.includes('complete') && p.complete !== null) {
      const sections = p.complete.sections;
      projects = projects.map((proj) => (proj.id === p.sourceId ? { ...proj, ...sections } : proj));
    } else if (p.choices.includes('create') && p.create !== null) {
      projects.push({ ...blankProject(p.sourceId), ...p.create });
    }
  }
  return { ...app, projects };
}

async function readBook(name: ImportBookName): Promise<ProjectContent[]> {
  const book = await importBooks[name]();
  const read = await readWorkbook(new Uint8Array(book.bytes), book.name);
  if ('unreadable' in read) throw new Error(read.unreadable);
  return read.projects;
}

describe('AC3, AC8, EDGE-5 — estado y acciones de cada proyecto del libro', () => {
  it('nuevo: ID libre en la app y en la carpeta → [create], sin ID propuesto', () => {
    const p = only(plan([bookProject('P-010')], view([appProject('P-001')])));
    expect(p.state).toBe('new');
    expect(p.choices).toEqual(['create']);
    expect(p.proposedId).toBeNull();
    expect(p.create?.general.name).toBe('Proyecto de ejemplo P-010');
    expect(p.complete).toBeNull();
    expect(p.preview.summary?.milestones).toBe(2);
  });

  it('ya existe en modo crear → [complete, newId] con ID propuesto; en modo completar → [complete]', () => {
    const app = view([blankProject('P-001')]);
    const create = only(plan([bookProject('P-001')], app));
    expect(create.state).toBe('exists');
    expect(create.choices).toEqual(['complete', 'newId']);
    expect(create.proposedId).toBe('P-002');
    expect(create.preview.proposedId).toBe('P-002');
    expect(create.create).not.toBeNull();
    expect(create.complete).not.toBeNull();

    const complete = only(plan([bookProject('P-001')], app, { complete: 'P-001' }));
    expect(complete.state).toBe('exists');
    expect(complete.choices).toEqual(['complete']);
    expect(complete.proposedId).toBeNull();
  });

  it('G2 (punto 4): «ya existe» con «Crear con ID nuevo» trae el summary del proyecto que se crearía', () => {
    const app = view([blankProject('P-001')]);
    const create = only(plan([bookProject('P-001')], app));
    expect(create.choices).toContain('newId');
    if (create.create === null) throw new Error('debería poder crearse');
    expect(create.preview.summary).toEqual(summaryOf(create.create));
    expect(create.preview.summary?.milestones).toBe(2);
    // Lo que haría completar sigue en fills/adds; summary no lo reemplaza.
    expect(create.preview.fills.length).toBeGreaterThan(0);

    // Sin «Crear con ID nuevo» (modo completar) no hay summary: no hay nada que crear.
    const complete = only(plan([bookProject('P-001')], app, { complete: 'P-001' }));
    expect(complete.preview.summary).toBeUndefined();
    // «Sin cambios» tampoco lo trae.
    const same = only(plan([bookProject('P-001')], view([appProject('P-001')])));
    expect(same.state).toBe('upToDate');
    expect(same.preview.summary).toBeUndefined();
  });

  it('conflicto: ID libre en la app pero ocupado por otra persona en la carpeta → solo [newId]', () => {
    const p = only(plan([bookProject('P-005')], view([], ['P-005'])));
    expect(p.state).toBe('conflict');
    expect(p.choices).toEqual(['newId']);
    expect(p.proposedId).toBe('P-006');
    expect(p.complete).toBeNull();
  });

  it('no importable: ID sin formato P-###, sin nombre o sin IDs libres, con su motivo', () => {
    const plans = plan(
      [
        bookProject('PROY-7'),
        bookProject('P-020', { general: { ...bookProject('P-020').general, name: '  ' } }),
        bookProject('P-030'),
      ],
      view([], ['P-030', 'P-999']),
    );
    expect(plans.map((p) => p.state)).toEqual(['invalid', 'invalid', 'invalid']);
    expect(plans.map((p) => p.preview.reason)).toEqual([
      'El ID «PROY-7» no tiene el formato P-### de la app.',
      'El proyecto no tiene nombre.',
      'No quedan IDs libres: la app llega hasta P-999.',
    ]);
    for (const p of plans) {
      expect(p.choices).toEqual([]);
      expect(p.create).toBeNull();
      expect(p.complete).toBeNull();
    }
  });

  it('ya existe sin nombre en el libro: se puede completar, no crear con ID nuevo', () => {
    const book = bookProject('P-001', { general: { ...bookProject('P-001').general, name: '' } });
    const p = only(plan([book], view([blankProject('P-001')])));
    expect(p.state).toBe('exists');
    expect(p.choices).toEqual(['complete']);
    expect(p.create).toBeNull();
    expect(p.preview.summary).toBeUndefined();
  });

  it('sin cambios: existe y no hay nada que llenar ni agregar → [] y «Nada que importar»', () => {
    const app = view([appProject('P-001')]);
    const plans = plan([bookProject('P-001')], app);
    expect(only(plans).state).toBe('upToDate');
    expect(only(plans).choices).toEqual([]);
    expect(isNothingToImport(plans)).toBe(true);
  });

  it('dos conflictos reciben IDs distintos que no chocan con un nuevo del mismo libro (AC3, AC8)', () => {
    const plans = plan(
      [bookProject('P-005'), bookProject('P-010'), bookProject('P-006')],
      view([appProject('P-001')], ['P-005', 'P-006']),
    );
    expect(plans.map((p) => p.state)).toEqual(['conflict', 'new', 'conflict']);
    expect(plans.map((p) => p.proposedId)).toEqual(['P-011', null, 'P-012']);
  });

  it('modo completar: solo se planifica el proyecto del libro con el ID del objetivo', () => {
    const plans = plan(
      [bookProject('P-001'), bookProject('P-002')],
      view([blankProject('P-001'), blankProject('P-002')]),
      { complete: 'P-002' },
    );
    expect(plans.map((p) => p.sourceId)).toEqual(['P-002']);
  });
});

describe('AC4 — solo se llenan vacíos (tabla de casos fijos)', () => {
  it('status `Activo` contra `Cerrado`: distinto, no se llena', () => {
    const app = appProject('P-001');
    const book = bookProject('P-001', { general: { ...app.general, status: 'Cerrado' } });
    const p = only(plan([book], view([app])));
    expect(p.preview.differs).toContainEqual({
      section: 'general',
      label: 'Estado',
      app: 'Activo',
      book: 'Cerrado',
    });
    expect(labels(p.preview.fills)).not.toContain('Estado');
    expect(p.state).toBe('upToDate');
  });

  it('status `null` sí se llena con el del libro', () => {
    const app = appProject('P-001');
    app.general.status = null;
    const p = only(plan([bookProject('P-001')], view([app])));
    expect(line(p.preview.fills, 'Estado')?.value).toBe('Activo');
    expect(p.complete?.sections.general?.status).toBe('Activo');
  });

  it('cero y vacío en presupuesto: 0 de la app no se llena; un `null` se llena con el 0 del libro', () => {
    const app = blankProject('P-001');
    app.general.approvedBudgetUsd = 0;
    const book = bookProject('P-001');
    book.general.approvedBudgetUsd = 420_000;
    book.general.executedBudgetUsd = 0;
    const p = only(plan([book], view([app])));
    expect(p.complete?.sections.general?.approvedBudgetUsd).toBe(0);
    expect(p.complete?.sections.general?.executedBudgetUsd).toBe(0);
    expect(line(p.preview.fills, 'Presupuesto ejecutado (USD)')?.value).toBe('0');
    expect(p.preview.differs).toContainEqual({
      section: 'general',
      label: 'Presupuesto aprobado (USD)',
      app: '0',
      book: '420.000',
    });
  });

  it('un presupuesto 420000 se muestra como 420.000 y un texto de 250 caracteres con 200 y «…»', () => {
    const book = bookProject('P-001');
    book.general.approvedBudgetUsd = 420_000;
    book.general.statusComment = 'x'.repeat(250);
    const p = only(plan([book], view([blankProject('P-001')])));
    expect(line(p.preview.fills, 'Presupuesto aprobado (USD)')?.value).toBe('420.000');
    const comment = line(p.preview.fills, 'Comentario de estatus')?.value ?? '';
    expect([...comment]).toHaveLength(200);
    expect(comment.endsWith('…')).toBe(true);
    // Lo que se escribe es el valor entero, no el recortado.
    expect(p.complete?.sections.general?.statusComment).toBe('x'.repeat(250));
  });

  it('PC parcial: se llena campo a campo; la casilla vacía que llega con datos se agrega', () => {
    const app = blankProject('P-001');
    app.controlPoints = sevenPoints([{ ...emptyPoint(3), plannedDate: '2027-02-01' }]);
    const book = bookProject('P-001', {
      controlPoints: [
        { ...emptyPoint(3), plannedDate: '2027-03-01', actualDate: '2027-02-03', decision: 'Aprobar' },
        { ...emptyPoint(4), plannedDate: '2027-03-01' },
      ],
    });
    const p = only(plan([book], view([app])));
    const pc3 = p.complete?.sections.controlPoints?.find((c) => c.n === 3);
    expect(pc3).toEqual({
      ...emptyPoint(3),
      plannedDate: '2027-02-01',
      actualDate: '2027-02-03',
      decision: 'Aprobar',
    });
    expect(labels(p.preview.fills)).toEqual(expect.arrayContaining(['PC3 · Fecha real', 'PC3 · Decisión']));
    expect(labels(p.preview.adds)).toContain('PC4');
    expect(p.preview.differs).toContainEqual({
      section: 'controlPoints',
      label: 'PC3 · Fecha planificada',
      app: '2027-02-01',
      book: '2027-03-01',
    });
    // Las casillas siguen en su posición.
    expect(p.complete?.sections.controlPoints?.map((c) => c.n)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('aprobador sugerido con y sin sufijo = no capturado; un nombre real sí se llena', () => {
    const book = bookProject('P-001', {
      controlPoints: [
        { ...emptyPoint(1), approver: 'Patrocinador + TI' },
        { ...emptyPoint(3), approver: 'Patrocinador + Comité Directivo' },
        { ...emptyPoint(5), approver: ' operaciones + patrocinador ' },
        { ...emptyPoint(6), approver: 'Ana Pérez' },
      ],
    });
    const p = only(plan([book], view([blankProject('P-001')])));
    const points = p.complete?.sections.controlPoints ?? [];
    expect(points.map((c) => c.approver)).toEqual([null, null, null, null, null, 'Ana Pérez', null]);
    expect(labels(p.preview.adds.filter((l) => l.section === 'controlPoints'))).toEqual(['PC6']);
  });

  it('el aprobador sugerido tampoco se crea al crear el proyecto', () => {
    const book = bookProject('P-010', {
      controlPoints: [{ ...emptyPoint(3), plannedDate: '2027-02-01', approver: 'Comité Directivo' }],
    });
    const p = only(plan([book], view([])));
    expect(p.create?.controlPoints.find((c) => c.n === 3)).toEqual({
      ...emptyPoint(3),
      plannedDate: '2027-02-01',
    });
  });

  it('grupo de complejidad tecnológica: se llena como grupo solo si los tres están vacíos', () => {
    const empty = blankProject('P-001');
    const book = bookProject('P-001');
    book.classification = {
      ...book.classification,
      techChecklist: [true, false, true, false, false, false],
      techForced: true,
    };
    book.classification.factors.techComplexity = 4;
    const filled = only(plan([book], view([empty])));
    const c = filled.complete?.sections.classification;
    expect(c?.techChecklist).toEqual([true, false, true, false, false, false]);
    expect(c?.techForced).toBe(true);
    expect(c?.factors.techComplexity).toBe(4);

    const withList = blankProject('P-001');
    withList.classification.techChecklist = [false, false, false, false, false, false];
    const kept = only(plan([book], view([withList])));
    const k = kept.complete?.sections.classification ?? withList.classification;
    expect(k.techChecklist).toEqual([false, false, false, false, false, false]);
    expect(k.techForced).toBe(false);
    expect(k.factors.techComplexity).toBeNull();
    expect(labels(kept.preview.differs)).toContain('Lista de verificación de Complejidad tecnológica');
  });

  it('una fecha fin anterior al inicio de la app no se llena: se descarta con aviso', () => {
    const app = blankProject('P-001');
    app.general.startDate = '2027-05-01';
    const book = bookProject('P-001');
    book.general.startDate = null;
    book.general.plannedEndDate = '2027-04-01';
    const p = only(plan([book], view([app])));
    expect(p.complete?.sections.general?.plannedEndDate ?? null).toBeNull();
    expect(labels(p.preview.fills)).not.toContain('Fin planificado del proyecto');
    expect(p.preview.notices).toContainEqual({
      kind: 'dropped',
      text: 'No se importó Fin planificado del proyecto: el fin planificado del proyecto debe ser igual o posterior al inicio planificado.',
    });
  });
});

describe('AC5, EDGE-2 — elementos de lista', () => {
  it('H-01 distinto no se toca y va a «Distinto»; H-03 nuevo se agrega al final', () => {
    const app = appProject('P-001');
    const book = bookProject('P-001');
    book.milestones = [
      { ...at0(app.milestones), name: 'Arranque cambiado' },
      { ...at0(app.milestones), milestoneId: 'H-03', name: 'Cierre' },
    ];
    const p = only(plan([book], view([app])));
    const rows = p.complete?.sections.milestones ?? [];
    expect(rows.slice(0, 2)).toEqual(app.milestones);
    expect(rows[2]?.milestoneId).toBe('H-03');
    expect(p.preview.adds).toContainEqual({ section: 'milestones', label: 'H-03', value: 'Cierre' });
    expect(p.preview.differs).toContainEqual({
      section: 'milestones',
      label: 'H-01 · Nombre',
      app: 'Arranque',
      book: 'Arranque cambiado',
    });
    expect(p.complete?.before.milestones).toEqual(app.milestones);
  });

  it('el ID del libro se compara sin mayúsculas ni espacios: « h-01 » es H-01', () => {
    const app = appProject('P-001');
    const book = bookProject('P-001');
    book.milestones = [{ ...at0(app.milestones), milestoneId: ' h-01 ', name: 'Arranque cambiado' }];
    const p = only(plan([book], view([app])));
    expect(p.state).toBe('upToDate');
    // Coincide con el de la app: va a «Distinto», no se intenta agregar (ni la guarda lo descarta como repetido).
    expect(p.preview.differs).toContainEqual({
      section: 'milestones',
      label: 'H-01 · Nombre',
      app: 'Arranque',
      book: 'Arranque cambiado',
    });
    expect(p.preview.adds).toEqual([]);
    expect(p.preview.notices).toEqual([]);
  });

  it('cada hito, elemento RAID y prueba de la app coincide con el del libro del mismo ID', () => {
    const app = appProject('P-001');
    const book = bookProject('P-001');
    book.milestones = app.milestones.map((m) => ({ ...m, owner: 'Otra persona' }));
    book.raid = app.raid.map((r) => ({ ...r, mitigation: 'Otra mitigación' }));
    book.tests = app.tests.map((t) => ({ ...t, comment: 'Otro comentario' }));
    const p = only(plan([book], view([app])));
    expect(p.state).toBe('upToDate');
    expect(p.preview.adds).toEqual([]);
    expect(p.preview.notices).toEqual([]);
    const differs = labels(p.preview.differs);
    for (const m of app.milestones) expect(differs).toContain(`${m.milestoneId ?? ''} · Responsable`);
    for (const r of app.raid) expect(differs).toContain(`${r.itemId ?? ''} · Mitigación`);
    for (const t of app.tests) expect(differs).toContain(`${t.testId ?? ''} · Comentario`);
  });

  it('ID repetido en el libro: gana la primera fila, el resto con aviso', () => {
    const book = bookProject('P-001');
    const first = at0(book.milestones);
    book.milestones = [first, { ...first, name: 'Arranque repetido' }];
    const p = only(plan([book], view([blankProject('P-001')])));
    expect(p.complete?.sections.milestones?.map((m) => m.name)).toEqual(['Arranque']);
    expect(p.preview.notices).toContainEqual({
      kind: 'dropped',
      text: 'H-01 repetido en el libro: se usa la primera fila.',
    });
  });

  it('elemento sin ID al crear: recibe el siguiente ID libre sin chocar con los del libro, con aviso', () => {
    const book = bookProject('P-010');
    const first = at0(book.milestones);
    book.milestones = [
      { ...first, milestoneId: null, name: 'Sin ID uno' },
      first,
      { ...first, milestoneId: 'H-04', name: 'Cuarto' },
      { ...first, milestoneId: '  ', name: 'Sin ID dos' },
    ];
    const p = only(plan([book], view([])));
    expect(p.create?.milestones.map((m) => m.milestoneId)).toEqual(['H-05', 'H-01', 'H-04', 'H-06']);
    expect(p.preview.notices).toContainEqual({
      kind: 'ids',
      text: '2 hitos sin ID recibieron uno nuevo (H-05 a H-06).',
    });
  });

  it('elemento sin ID al completar: no se importa, aviso con el conteo', () => {
    const book = bookProject('P-001');
    book.raid = [{ ...at0(book.raid), itemId: null }];
    book.tests = [
      { ...at0(book.tests), testId: null },
      { ...at0(book.tests), testId: null },
    ];
    const p = only(plan([book], view([blankProject('P-001')])));
    expect(p.complete?.sections.raid).toBeUndefined();
    expect(p.complete?.sections.tests).toBeUndefined();
    expect(p.preview.notices).toEqual(
      expect.arrayContaining([
        {
          kind: 'ids',
          text: '1 elemento RAID del Excel no tiene ID y no se importó: no se puede comparar con los que ya hay.',
        },
        {
          kind: 'ids',
          text: '2 pruebas del Excel no tienen ID y no se importaron: no se pueden comparar con los que ya hay.',
        },
      ]),
    );
  });

  it('beneficios del mismo nombre: al completar gana el primero; al crear se conservan todos', () => {
    const book = bookProject('P-001');
    const benefit = at0(book.benefits);
    book.benefits = [
      { ...benefit, name: 'Ahorro de energía' },
      { ...benefit, name: 'ahorro de energia.', target: 30 },
      { ...benefit, name: '' },
    ];
    const completed = only(plan([book], view([blankProject('P-001')])));
    expect(completed.complete?.sections.benefits?.map((b) => b.name)).toEqual(['Ahorro de energía']);
    expect(completed.preview.notices).toEqual(
      expect.arrayContaining([
        { kind: 'dropped', text: 'Beneficio «ahorro de energia.» repetido en el libro: se usa el primero.' },
        { kind: 'dropped', text: 'Un beneficio sin nombre no se importó.' },
      ]),
    );

    const created = only(plan([{ ...book, sourceId: 'P-010' }], view([])));
    expect(created.create?.benefits.map((b) => b.name)).toEqual(['Ahorro de energía', 'ahorro de energia.']);
  });

  it('un beneficio de la app con el mismo nombre normalizado no se agrega: va a «Distinto»', () => {
    const app = appProject('P-001');
    const book = bookProject('P-001');
    book.benefits = [
      { ...at0(app.benefits), name: ` ${at0(app.benefits).name.toUpperCase()} `, target: 999 },
    ];
    const p = only(plan([book], view([app])));
    expect(p.state).toBe('upToDate');
    expect(labels(p.preview.differs).some((l) => l.endsWith('· Meta'))).toBe(true);
  });
});

describe('AC10, AC12 — avisos, borradores y tope de líneas', () => {
  it('los avisos de calidad del libro llegan tal cual', () => {
    const book = bookProject('P-010', { warnings: ['Falta la fecha de inicio.'] });
    const p = only(plan([book], view([])));
    expect(p.preview.notices).toContainEqual({ kind: 'quality', text: 'Falta la fecha de inicio.' });
  });

  it('pesos o rangos del libro distintos: aviso `params` solo si salen del libro', () => {
    const custom = STANDARD_WEIGHTS.map((w, i) => (i === 0 ? w + 0.03 : i === 1 ? w - 0.03 : w));
    const fromBook = bookProject('P-010', { weights: custom, weightsSource: 'libro' });
    expect(only(plan([fromBook], view([]))).preview.notices.filter((n) => n.kind === 'params')).toHaveLength(
      1,
    );
    const standard = bookProject('P-010', { weights: custom, weightsSource: 'estándar' });
    expect(only(plan([standard], view([]))).preview.notices.filter((n) => n.kind === 'params')).toHaveLength(
      0,
    );
    const ranges = bookProject('P-010', {
      ranges: { budget: [1, 2, 3, 4], duration: [2, 4, 8, 14] },
      rangesSource: 'libro',
    });
    expect(only(plan([ranges], view([]))).preview.notices).toContainEqual({
      kind: 'params',
      text: 'Los rangos de presupuesto o duración del libro son distintos de los del equipo. Se usan los del equipo; los Parámetros no cambian.',
    });
  });

  it('rangos distintos: aviso solo si salen del libro (`rangesSource` «estándar» no avisa)', () => {
    const params = (over: Partial<ProjectContent>) =>
      only(plan([bookProject('P-010', over)], view([]))).preview.notices.filter((n) => n.kind === 'params');
    const odd: ProjectContent['ranges'] = { budget: [1, 2, 3, 4], duration: [1, 2, 3, 4] };
    expect(params({ ranges: odd, rangesSource: 'estándar' })).toEqual([]);
    expect(
      params({ ranges: { ...odd, budget: [50_000, 150_000, 500_000, 2_000_000] }, rangesSource: 'estándar' }),
    ).toEqual([]);
    expect(params({ ranges: odd, rangesSource: 'libro' })).toHaveLength(1);
    expect(
      params({ ranges: { budget: [1, 2, 3, 4], duration: [2, 4, 8, 14] }, rangesSource: 'libro' }),
    ).toHaveLength(1);
    expect(
      params({
        ranges: { budget: [50_000, 150_000, 500_000, 2_000_000], duration: [1, 2, 3, 4] },
        rangesSource: 'libro',
      }),
    ).toHaveLength(1);
    expect(
      params({
        ranges: { budget: [50_000, 150_000, 500_000, 2_000_000], duration: [2, 4, 8, 14] },
        rangesSource: 'libro',
      }),
    ).toEqual([]);
  });

  it('borrador sin guardar: solo avisa en las secciones que la importación cambiaría', () => {
    const app = blankProject('P-001');
    const book = bookProject('P-001', { controlPoints: [], raid: [], tests: [], benefits: [] });
    book.general = { ...app.general, sponsor: 'Ana Pérez' };
    book.classification = app.classification;
    book.milestones = [];
    // Borradores en secciones que el libro no toca: ningún aviso, se completa Datos generales.
    const untouched = only(
      plan(
        [book],
        view([app], [], { 'P-001': ['raid', 'tests', 'benefits', 'milestones', 'controlPoints'] }),
      ),
    );
    expect(untouched.preview.notices).toEqual([]);
    expect(Object.keys(untouched.complete?.sections ?? {})).toEqual(['general']);
    // Borrador en Datos generales (la que cambia) y en RAID (no cambia): un solo aviso, el de Datos generales.
    const drafted = only(plan([book], view([app], [], { 'P-001': ['general', 'raid'] })));
    expect(drafted.preview.notices).toEqual([
      {
        kind: 'draft',
        text: 'Tienes cambios sin guardar en Datos generales; guárdalos o descártalos y vuelve a importar.',
      },
    ]);
  });

  it('una sección guardada inválida de antes que el libro no toca no da avisos ni se escribe', () => {
    const app = appProject('P-001');
    app.raid = [{ ...at0(app.raid), reviewDate: '2027-02-31' }, ...app.raid.slice(1)];
    app.general.sponsor = null;
    // Precondición: la sección RAID guardada no valida por sí sola.
    expect(validateSection('raid', app.raid).ok).toBe(false);
    const book = bookProject('P-001');
    book.general = { ...app.general, sponsor: 'Ana Pérez' };
    book.raid = structuredClone(app.raid);
    const p = only(plan([book], view([app])));
    expect(p.state).toBe('exists');
    expect(Object.keys(p.complete?.sections ?? {})).toEqual(['general']);
    expect(p.complete?.sections.general?.sponsor).toBe('Ana Pérez');
    expect(p.preview.notices).toEqual([]);
    expect(p.preview.notices.some((n) => n.text.includes('RAID'))).toBe(false);
  });

  it('borrador sin guardar de una sección que se modificaría: se descarta esa sección con aviso', () => {
    const book = bookProject('P-001');
    const p = only(plan([book], view([blankProject('P-001')], [], { 'P-001': ['milestones'] })));
    expect(p.complete?.sections.milestones).toBeUndefined();
    expect(p.complete?.sections.general).toBeDefined();
    expect(p.preview.adds.some((l) => l.section === 'milestones')).toBe(false);
    expect(p.preview.notices).toContainEqual({
      kind: 'draft',
      text: 'Tienes cambios sin guardar en Hitos; guárdalos o descártalos y vuelve a importar.',
    });
  });

  it('«Sin cambios» por borradores (reservas T238): draftBlocked marca al proyecto y draftBlockedCount lo cuenta', () => {
    const app = blankProject('P-001');
    const book = bookProject('P-001', { controlPoints: [], raid: [], tests: [], benefits: [] });
    book.general = app.general;
    book.classification = app.classification;
    // Lo único que cambiaría son los Hitos, y tienen borrador: sale «Sin cambios», pero bloqueado por el borrador.
    const blocked = plan([book], view([app], [], { 'P-001': ['milestones'] }));
    expect(only(blocked).state).toBe('upToDate');
    expect(only(blocked).draftBlocked).toBe(true);
    // La vista previa lleva la misma marca: el detalle decide por ella aunque el aviso quede fuera del recorte a 200.
    expect(only(blocked).preview.draftBlocked).toBe(true);
    expect(isNothingToImport(blocked)).toBe(true);
    expect(draftBlockedCount(blocked)).toBe(1);
    // Sin borrador, el mismo libro completa los Hitos: no hay bloqueo.
    const free = plan([book], view([app]));
    expect(only(free).state).toBe('exists');
    expect(only(free).draftBlocked).toBe(false);
    expect(draftBlockedCount(free)).toBe(0);
    // Borrador en una sección que el libro no toca y nada más que hacer: «Sin cambios» de verdad, sin bloqueo.
    const same = bookProject('P-001', { controlPoints: [], raid: [], tests: [], benefits: [] });
    same.general = app.general;
    same.classification = app.classification;
    same.milestones = [];
    const clean = plan([same], view([app], [], { 'P-001': ['raid'] }));
    expect(only(clean).state).toBe('upToDate');
    expect(only(clean).draftBlocked).toBe(false);
    expect(draftBlockedCount(clean)).toBe(0);
    // Al crear nunca hay bloqueo por borradores.
    expect(only(plan([bookProject('P-002')], view([]))).draftBlocked).toBe(false);
  });

  it('draftBlocked solo cuenta avisos de borrador: «Sin cambios» con un aviso «dropped» no está bloqueado', () => {
    const app = appProject('P-001');
    const book = bookProject('P-001');
    const first = at0(app.milestones);
    book.milestones = [first, { ...first, name: 'Arranque repetido' }];
    // Hay borrador en RAID, pero el libro no cambia nada: el único aviso es el de la fila repetida.
    const plans = plan([book], view([app], [], { 'P-001': ['raid'] }));
    const p = only(plans);
    expect(p.state).toBe('upToDate');
    expect(p.preview.notices).toEqual([
      { kind: 'dropped', text: 'H-01 repetido en el libro: se usa la primera fila.' },
    ]);
    expect(p.draftBlocked).toBe(false);
    expect(p.preview.draftBlocked).toBeUndefined();
    expect(isNothingToImport(plans)).toBe(true);
    expect(draftBlockedCount(plans)).toBe(0);
  });

  it('más de 200 líneas en un grupo: se listan 200 y se cuenta el resto', () => {
    const book = bookProject('P-001', { controlPoints: [], raid: [], tests: [], benefits: [] });
    const first = at0(book.milestones);
    book.milestones = Array.from({ length: 230 }, (_, i) => ({
      ...first,
      milestoneId: `H-${String(i + 1).padStart(3, '0')}`,
    }));
    const p = only(plan([book], view([blankProject('P-001')])));
    expect(p.complete?.sections.milestones).toHaveLength(230);
    expect(p.preview.adds).toHaveLength(200);
    expect(p.preview.truncated.adds).toBe(30);
    expect(p.preview.truncated.fills).toBe(0);
  });
});

/**
 * Oráculo de §6: el texto del libro llega al DTO sin caracteres de control (cada racha → un espacio), recortado en los
 * bordes y con 200 caracteres como máximo, el último «…» si se cortó.
 */
function shown(raw: string): string {
  const text = raw.replace(/\p{Cc}+/gu, ' ').trim();
  const chars = [...text];
  return chars.length <= 200 ? text : `${chars.slice(0, 199).join('')}…`;
}

/** Ningún texto del DTO trae caracteres de control ni el texto largo entero. */
function expectClean(p: ImportPlan, long: string): void {
  const texts = [
    p.preview.sourceId,
    p.preview.name,
    p.preview.reason ?? '',
    ...p.preview.fills.flatMap((l) => [l.label, l.value]),
    ...p.preview.adds.flatMap((l) => [l.label, l.value]),
    ...p.preview.differs.flatMap((l) => [l.label, l.app, l.book]),
    ...p.preview.notices.map((n) => n.text),
  ];
  for (const text of texts) {
    expect(text).not.toMatch(/\p{Cc}/u);
    expect(text).not.toContain(long);
  }
}

describe('§6, R4 — el texto del libro entra al DTO recortado a 200 caracteres y sin caracteres de control', () => {
  const tail = (c: string) => c.repeat(320);

  it('nombre de proyecto largo con controles: el nombre de la vista previa se recorta (se escribe entero)', () => {
    const raw = `Proyecto\u0000\u0007${tail('n')}`;
    const book = bookProject('P-010');
    book.general = { ...book.general, name: raw };
    const p = only(plan([book], view([])));
    expect(p.preview.name).toBe(shown(raw));
    expect([...p.preview.name]).toHaveLength(200);
    expect(p.preview.name.endsWith('…')).toBe(true);
    expectClean(p, tail('n'));
  });

  it('ID de proyecto largo con controles: el motivo y el sourceId de la vista previa van recortados', () => {
    const raw = `PROY\u0007${tail('7')}`;
    const p = only(plan([bookProject(raw)], view([])));
    expect(p.state).toBe('invalid');
    expect(p.preview.sourceId).toBe(shown(raw));
    expect(p.preview.reason).toBe(`El ID «${shown(raw)}» no tiene el formato P-### de la app.`);
    expectClean(p, tail('7'));
  });

  it('ID de hito largo: la etiqueta de «Se agregará», el aviso de repetido y la etiqueta de «Distinto»', () => {
    const raw = `H-\u0007${tail('z')}`;
    const app = blankProject('P-001');
    const book = bookProject('P-001', { controlPoints: [], raid: [], tests: [], benefits: [] });
    const first = at0(book.milestones);
    book.milestones = [
      { ...first, milestoneId: raw },
      { ...first, milestoneId: raw, name: 'Repetido' },
    ];
    const added = only(plan([book], view([app])));
    expect(added.preview.adds).toContainEqual({
      section: 'milestones',
      label: shown(raw),
      value: first.name,
    });
    expect(added.preview.notices).toContainEqual({
      kind: 'dropped',
      text: `${shown(raw)} repetido en el libro: se usa la primera fila.`,
    });
    expectClean(added, tail('z'));
    // Se escribe el ID entero (solo la vista previa se recorta).
    expect(added.complete?.sections.milestones?.[0]?.milestoneId).toBe(raw);

    app.milestones = [{ ...first, milestoneId: raw }];
    book.milestones = [{ ...first, milestoneId: raw, name: 'Otro nombre' }];
    const differs = only(plan([book], view([app])));
    expect(labels(differs.preview.differs)).toContain(`${shown(raw)} · Nombre`);
    expectClean(differs, tail('z'));
  });

  it('beneficio repetido de nombre largo: el aviso y las etiquetas llevan el nombre recortado', () => {
    const raw = `Ahorro\u0007${tail('a')}`;
    const app = blankProject('P-001');
    const book = bookProject('P-001', { controlPoints: [], milestones: [], raid: [], tests: [] });
    const benefit = at0(book.benefits);
    book.benefits = [
      { ...benefit, name: raw },
      { ...benefit, name: raw, target: 30 },
    ];
    const p = only(plan([book], view([app])));
    expect(p.preview.notices).toContainEqual({
      kind: 'dropped',
      text: `Beneficio «${shown(raw)}» repetido en el libro: se usa el primero.`,
    });
    expectClean(p, tail('a'));

    app.benefits = [{ ...benefit, name: raw }];
    book.benefits = [{ ...benefit, name: raw, target: 999 }];
    const differs = only(plan([book], view([app])));
    expect(labels(differs.preview.differs)).toContain(`${shown(raw)} · Meta`);
    expectClean(differs, tail('a'));
  });

  it('elemento descartado por la guarda: el aviso nombra el ID recortado', () => {
    const raw = `H-\u0001${tail('q')}`;
    const book = bookProject('P-001', { controlPoints: [], raid: [], tests: [], benefits: [] });
    book.milestones = [{ ...at0(book.milestones), milestoneId: raw, date: '2027-02-31' }];
    const p = only(plan([book], view([blankProject('P-001')])));
    expect(p.preview.notices).toContainEqual({
      kind: 'dropped',
      text: `No se importó el hito ${shown(raw)}: no es una fecha válida (AAAA-MM-DD).`,
    });
    expectClean(p, tail('q'));
  });
});

describe('EDGE-2 — mismo libro, mismo plan; dos veces, nada que importar', () => {
  it('mismo libro + mismo estado = mismo plan', () => {
    const book = [bookProject('P-001'), bookProject('P-005'), bookProject('P-010')];
    const app = view([blankProject('P-001')], ['P-005']);
    expect(plan(book, app)).toEqual(plan(book, app));
  });

  it('planificar otra vez el mismo libro sobre el resultado da «Sin cambios» y «Nada que importar»', () => {
    const book = bookProject('P-001');
    const first = at0(book.milestones);
    book.milestones = [...book.milestones, { ...first, milestoneId: null }, { ...first, name: 'Repetido' }];
    book.controlPoints = [{ ...emptyPoint(3), approver: 'Patrocinador', plannedDate: '2027-02-01' }];
    const app = view([blankProject('P-001')]);
    const once = applyAll(app, plan([book, bookProject('P-010')], app));
    const twice = plan([book, bookProject('P-010')], once);
    expect(twice.map((p) => p.state)).toEqual(['upToDate', 'upToDate']);
    expect(isNothingToImport(twice)).toBe(true);
  });
});

describe('AC1, AC4, AC10, EDGE-4 — libros reales leídos con readWorkbook', () => {
  it('varios proyectos de un libro original: todos nuevos en una base vacía (EDGE-5)', async () => {
    const plans = plan(await readBook('severalProjects'), view([]));
    expect(plans.map((p) => [p.sourceId, p.state])).toEqual([
      ['P-010', 'new'],
      ['P-011', 'new'],
      ['P-012', 'new'],
    ]);
    expect(plans[1]?.create?.general.status).toBe('Cerrado');
  });

  it('IDs repetidos y vacíos: al crear se descartan los repetidos y se generan los vacíos', async () => {
    const p = only(plan(await readBook('repeatedAndBlankIds'), view([])));
    expect(p.create?.milestones.map((m) => m.milestoneId)).toEqual(['H-01', 'H-03', 'H-02']);
    expect(p.create?.raid.map((r) => r.itemId)).toEqual(['R-01', 'R-02']);
    expect(p.create?.tests.map((t) => t.testId)).toEqual([expect.any(String), expect.any(String)]);
    expect(p.preview.notices.filter((n) => n.kind === 'dropped')).toHaveLength(3);
  });

  it('aprobadores sugeridos del libro: no se capturan al crear', async () => {
    const p = only(plan(await readBook('suggestedApprovers'), view([])));
    expect(p.create?.controlPoints.map((c) => c.approver)).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
    expect(p.create?.controlPoints.find((c) => c.n === 4)?.plannedDate).toBe('2027-03-01');
  });

  it('beneficios del mismo nombre: se conservan al crear', async () => {
    const p = only(plan(await readBook('sameNameBenefits'), view([])));
    expect(p.create?.benefits).toHaveLength(2);
  });

  it('ID inválido: uno nuevo y uno no importable con motivo', async () => {
    const plans = plan(await readBook('invalidProjectId'), view([]));
    expect(plans.map((p) => p.state)).toEqual(['new', 'invalid']);
  });

  it('pesos propios del libro: aviso `params`; sin clasificar ni fechas: se importa igual (EDGE-4)', async () => {
    const custom = only(plan(await readBook('customParams'), view([])));
    expect(custom.preview.notices.some((n) => n.kind === 'params')).toBe(true);
    const unclassified = only(plan(await readBook('unclassifiedNoDates'), view([])));
    expect(unclassified.state).toBe('new');
    expect(unclassified.create?.general.startDate).toBeNull();
  });
});

describe('AC4 — generador con semilla (T208)', () => {
  it('la misma semilla produce el mismo conjunto de casos; otra semilla, otro', () => {
    const run = (seed: number) => {
      const rng = createRng(seed);
      return Array.from({ length: CASES }, () => randomCase(rng));
    };
    expect(run(20261206)).toEqual(run(20261206));
    expect(run(20261206)).not.toEqual(run(7));
    expect(CASES).toBe(200);
  });

  it('el generador cubre lo que pide §5: vacíos, sin ID, repetidos y valores que no validan', () => {
    const rng = createRng(20261206);
    const cases = Array.from({ length: CASES }, () => randomCase(rng));
    expect(cases.some((c) => c.app.milestones.some((m) => m.milestoneId === null))).toBe(true);
    expect(cases.some((c) => c.book.milestones.some((m) => m.milestoneId === null))).toBe(true);
    expect(cases.some((c) => c.book.general.approvedBudgetUsd === -5)).toBe(true);
    expect(cases.some((c) => c.app.general.status === null)).toBe(true);
    expect(cases.every((c) => c.app.controlPoints.length === 7)).toBe(true);
  });
});

describe('CR-31 — con cronograma, hitos y % de avance no se importan; sin él entran como referencia (T353)', () => {
  const task: Task = {
    id: 'T-01',
    phase: 3,
    activity: 'Actividad',
    owner: null,
    front: null,
    isMilestone: false,
    dependsOn: null,
    durationDays: 4,
    plannedStart: null,
    plannedEnd: null,
    actualStart: null,
    actualEnd: null,
    baselineStart: null,
    baselineEnd: null,
    progressPct: 30,
    notes: null,
    acceptanceCriteria: null,
  };
  const scheduled = { ...emptySchedule(), tasks: [task] };
  const DROPPED_MILESTONES = 'No se importó la sección Hitos: el proyecto tiene cronograma.';
  const DROPPED_PROGRESS = 'No se importó % avance del cronograma: el proyecto tiene cronograma.';
  const dropped = (p: ImportPlan): string[] =>
    p.preview.notices.filter((n) => n.kind === 'dropped').map((n) => n.text);

  /** Un proyecto de la app, vacío de hitos y de %, para que lo que entre se vea. */
  const bare = (id: string, schedule = emptySchedule()): Project => {
    const base = blankProject(id);
    return { ...base, schedule };
  };

  it('crear: un libro con dos hitos y 30 % da dos hitos y 30 % de referencia, sin tareas', () => {
    const book = bookProject('P-050');
    expect(book.milestones).toHaveLength(2);
    expect(book.general.scheduleProgressPct).toBe(30);
    const p = only(plan([book], view([])));
    expect(p.create?.milestones.map((m) => m.milestoneId)).toEqual(['H-01', 'H-02']);
    expect(p.create?.general.scheduleProgressPct).toBe(30);
    expect(p.create?.schedule.tasks).toEqual([]);
    expect(dropped(p)).toEqual([]);
  });

  it('crear con ID nuevo sobre un proyecto con cronograma: el proyecto nuevo no tiene cronograma, entran de referencia', () => {
    const app = view([bare('P-050', scheduled)]);
    const p = only(plan([bookProject('P-050')], app));
    expect(p.choices).toContain('newId');
    expect(p.create?.milestones).toHaveLength(2);
    expect(p.create?.general.scheduleProgressPct).toBe(30);
  });

  it('completar un proyecto con cronograma: no se importan hitos ni %, con los dos avisos aprobados', () => {
    const app = view([bare('P-050', scheduled)]);
    const p = only(plan([bookProject('P-050')], app, { complete: 'P-050' }));
    expect(dropped(p)).toEqual(expect.arrayContaining([DROPPED_MILESTONES, DROPPED_PROGRESS]));
    expect(p.complete?.sections.milestones).toBeUndefined();
    expect(p.complete?.sections.general?.scheduleProgressPct ?? null).toBeNull();
    expect(p.preview.adds.filter((l) => l.section === 'milestones')).toEqual([]);
    expect(p.preview.fills.filter((l) => l.label === '% avance del cronograma')).toEqual([]);
    expect(p.preview.differs.filter((d) => d.section === 'milestones')).toEqual([]);
  });

  it('completar con cronograma y un % distinto ya capturado: tampoco sale como «distinto»', () => {
    const base = bare('P-050', scheduled);
    const app = view([{ ...base, general: { ...base.general, scheduleProgressPct: 80 } }]);
    const p = only(plan([bookProject('P-050')], app, { complete: 'P-050' }));
    expect(p.preview.differs.filter((d) => d.label === '% avance del cronograma')).toEqual([]);
    expect(dropped(p)).toContain(DROPPED_PROGRESS);
  });

  it('completar con cronograma y un libro sin hitos ni %: no hay nada que avisar', () => {
    const noRef = bookProject('P-050');
    noRef.milestones = [];
    noRef.general = { ...noRef.general, scheduleProgressPct: null };
    const app = view([bare('P-050', scheduled)]);
    const p = only(plan([noRef], app, { complete: 'P-050' }));
    expect(dropped(p)).not.toContain(DROPPED_MILESTONES);
    expect(dropped(p)).not.toContain(DROPPED_PROGRESS);
  });

  it('completar SIN cronograma: hitos y % entran como referencia, sin esos avisos', () => {
    const app = view([bare('P-050')]);
    const p = only(plan([bookProject('P-050')], app, { complete: 'P-050' }));
    expect(p.complete?.sections.milestones?.map((m) => m.milestoneId)).toEqual(['H-01', 'H-02']);
    expect(p.complete?.sections.general?.scheduleProgressPct).toBe(30);
    expect(dropped(p)).toEqual([]);
  });

  it('EDGE-2: con cronograma, el mismo libro da los avisos cada vez sin cambiar el estado', () => {
    const app = view([bare('P-050', scheduled)]);
    const first = only(plan([bookProject('P-050')], app, { complete: 'P-050' }));
    const after = applyAll(app, [first]);
    const again = only(plan([bookProject('P-050')], after, { complete: 'P-050' }));
    expect(dropped(again)).toEqual(expect.arrayContaining([DROPPED_MILESTONES, DROPPED_PROGRESS]));
    // Lo demás ya se llenó; hitos y % no entraron, así que el estado es «Sin cambios».
    expect(again.state).toBe('upToDate');
    expect(after.projects[0]?.milestones).toEqual([]);
    expect(after.projects[0]?.general.scheduleProgressPct).toBeNull();
  });

  it('CR-31, de punta a punta: el Excel exportado con dos hitos del cronograma y 30 % se importa como referencia', async () => {
    const hito = (id: string, end: string): Task => ({
      ...task,
      id,
      isMilestone: true,
      durationDays: 3,
      progressPct: 30,
      plannedEnd: end,
      activity: `Actividad ${id}`,
    });
    const source: Project = {
      ...appProject('P-050'),
      milestones: [],
      general: { ...appProject('P-050').general, scheduleProgressPct: 77 },
      schedule: {
        ...emptySchedule(),
        cutoffDate: '2027-03-01',
        tasks: [{ ...task, durationDays: 4 }, hito('H-02', '2027-06-01'), hito('H-01', '2027-02-10')],
      },
    };
    const dir = mkdtempSync(path.join(tmpdir(), 'pulse-cr31-'));
    try {
      const dest = path.join(dir, 'P-050.xlsx');
      const exported = await exportProjectToXlsx(
        source,
        {
          currentParams: ANNEX_A_PARAMS,
          paramsSource: 'equipo',
          author: 'ana.perez',
          generatedAt: '2027-03-02T09:30:00.000Z',
        },
        dest,
      );
      expect(exported).toEqual({ ok: true, value: dest });
      const read = await readWorkbook(new Uint8Array(readFileSync(dest)), 'P-050.xlsx');
      if (!('projects' in read)) throw new Error('se esperaba un libro de proyectos');
      const p = only(plan(read.projects, view([])));
      expect(p.create?.milestones.map((m) => m.milestoneId)).toEqual(['H-01', 'H-02']);
      expect(p.create?.general.scheduleProgressPct).toBe(30);
      expect(p.create?.schedule.tasks).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

// T403 — CT-18, CT-19: el libro de portafolio no conoce la transferencia; importarlo no la toca ni la crea.
describe('CT-18, CT-19 — importar un libro de portafolio no toca `transfer`', () => {
  const transfer = {
    schemaVersion: 1,
    delivery: {
      system: 'Sistema de prueba',
      modality: 'Parcial',
      goLive: null,
      deliveredBy: { techLead: null, cyberLead: null },
      receivedBy: { serviceOwner: null, supportOwner: null, opsTechOwner: null },
      documentVersion: null,
    },
    phases: [],
    groups: [],
    points: [],
    punchList: [],
    contracts: [],
    indicators: {
      availabilityPct: null,
      cyberIncidents: null,
      scheduleCompliancePct: null,
      budgetCompliancePct: null,
      actualCost: null,
    },
    signatures: Array.from({ length: 6 }, (_, i) => ({
      role: `Rol ${i + 1}`,
      name: null,
      date: null,
      signed: false,
    })),
    lessons: [],
    counters: { point: 1, punch: 1, contract: 1, phase: 1, group: 1 },
  } as unknown as SectionRows['transfer'];

  it('completar un proyecto con transferencia: el plan no la escribe y la app la conserva igual', () => {
    const app = view([{ ...blankProject('P-001'), transfer }]);
    const p = only(plan([bookProject('P-001')], app, { complete: 'P-001' }));
    expect(p.complete).not.toBeNull();
    expect(Object.keys(p.complete?.sections ?? {})).not.toContain('transfer');
    expect(Object.keys(p.complete?.before ?? {})).not.toContain('transfer');
    const after = applyAll(app, [p]).projects[0];
    expect(after?.transfer).toEqual(transfer);
  });

  it('crear un proyecto desde el libro: nace sin transferencia (`null`), no con una vacía', () => {
    const p = only(plan([bookProject('P-010')], view([appProject('P-001')])));
    expect(p.create).not.toBeNull();
    expect(p.create?.transfer).toBeNull();
  });
});
