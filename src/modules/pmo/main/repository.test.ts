import { DEFAULT_SCHEDULE_FIELDS } from '../model';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { ANNEX_A_PARAMS } from '../domain/types';
import type { GeneralData, SectionRows } from '../model';
import { emptySchedule, type ScheduleData, type Task } from '../schedule/types';
import { newTransfer } from '../transfer/template';
import type { TransferData } from '../transfer/types';
import {
  createProjectRepository,
  draftKey,
  ImportWriteError,
  TransferUnreadableError,
  type ProjectRepository,
} from './repository';
import { pmoMigrations } from './schema';
import { withoutScheduleFields } from './test-copy-v3';

let dir: string;
let file: string;
const open: DatabaseSync[] = [];
let tick = 0;
const now = () => `2027-01-04T10:00:${String(tick++).padStart(2, '0')}Z`;

function openRepo(): { db: DatabaseSync; repo: ProjectRepository } {
  const db = openDatabase(file);
  open.push(db);
  const result = migrate(db, pmoMigrations);
  if (!result.ok) throw new Error(result.message);
  return { db, repo: createProjectRepository(db, now) };
}

beforeEach(() => {
  tick = 0;
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-repo-'));
  file = path.join(dir, 'pulse.db');
});
afterEach(() => {
  for (const db of open.splice(0)) if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
});

const general: GeneralData = {
  ...DEFAULT_SCHEDULE_FIELDS,
  name: 'Modernización SCADA Planta Umaña',
  businessOwner: 'Operaciones Generación',
  itBusinessPartner: 'Luis Mora',
  projectManager: 'Ana Pérez',
  sponsor: 'Gerencia de Planta',
  location: 'Planta Umaña',
  phase: 'Ejecución',
  status: 'Activo',
  startDate: '2027-01-04',
  plannedEndDate: '2027-07-03',
  approvedBudgetUsd: 420000,
  executedBudgetUsd: 126000.5,
  scheduleProgressPct: 30,
  pendingDecision: 'Aprobar FAT',
  statusComment: 'En pruebas de fábrica',
  projectType: 'Redes OT',
};

const sections: Omit<SectionRows, 'general'> = {
  classification: {
    factors: {
      businessImpact: 4,
      techComplexity: 4,
      implementationComplexity: 3,
      dependencies: 3,
      operationalCriticality: 4,
      areasInvolved: 3,
      vendorCount: 3,
      residualRisk: 3,
    },
    techChecklist: [true, false, true, false, false, true],
    techForced: false,
    anchors: { cyber: 4, ot: 4, regulatory: 2, continuity: null },
  },
  controlPoints: [
    {
      n: 1,
      plannedDate: '2027-01-10',
      actualDate: '2027-01-11',
      decision: 'Aprobar',
      approver: 'Patrocinador + TI',
      cyberOtConformity: 'Conforme',
      notes: null,
    },
    {
      n: 2,
      plannedDate: '2027-02-01',
      actualDate: null,
      decision: 'Aprobar con condiciones',
      approver: null,
      cyberOtConformity: 'Veto',
      notes: 'Falta dictamen',
    },
  ],
  milestones: [
    {
      milestoneId: 'H1',
      name: 'Kickoff',
      owner: 'Ana',
      date: '2027-01-15',
      acceptanceCriteria: 'Acta',
      status: 'Completado',
    },
    {
      milestoneId: 'H2',
      name: 'FAT',
      owner: null,
      date: '2027-03-01',
      acceptanceCriteria: null,
      status: 'En riesgo',
    },
  ],
  raid: [
    {
      itemId: 'R1',
      type: 'Riesgo',
      description: 'Proveedor sin repuestos',
      probability: 2,
      impact: 3,
      affectedAnchor: 'cyber',
      owner: 'Luis',
      mitigation: 'Stock',
      triggerEvent: 'Aviso del proveedor',
      contingency: 'Proveedor B',
      reviewDate: '2027-02-15',
      status: 'Abierto',
    },
  ],
  tests: [
    {
      testId: 'P1',
      name: 'FAT',
      result: 'No pasa',
      severity: 'Alta',
      comment: 'Reintentar',
      scheduledDate: null,
      executedDate: null,
    },
  ],
  benefits: [
    {
      name: 'Menos paradas',
      type: 'Prevención de pérdidas',
      kpi: 'Horas de parada',
      baseline: 10,
      target: 2,
      measurementDate: '2027-12-31',
      actual: null,
      status: 'En medición',
    },
  ],
  schedule: emptySchedule(),
  transfer: null,
  plant: null,
};

describe('repositorio — guardar y recuperar el proyecto (CA-01)', () => {
  it('CA-01: crea un proyecto, guarda todas sus secciones, cierra la base y al reabrir están los mismos datos', () => {
    const first = openRepo();
    expect(first.repo.create('P-018', general)).toMatchObject({ ok: true });
    for (const [section, rows] of Object.entries(sections)) {
      const r = first.repo.updateSection('P-018', section as keyof typeof sections, rows as never);
      expect(r.ok).toBe(true);
    }
    first.repo.saveSnapshot('P-018', ANNEX_A_PARAMS, 'Estratégico');
    first.repo.setPublication('P-018', 'Publicado', '2027-01-04T11:00:00Z');
    const before = first.repo.get('P-018');
    first.db.close();

    const second = openRepo();
    const after = second.repo.get('P-018');
    expect(after).toEqual(before);
    expect(after).toMatchObject({
      id: 'P-018',
      general,
      classification: sections.classification,
      milestones: sections.milestones,
      raid: sections.raid,
      tests: sections.tests,
      benefits: sections.benefits,
      paramsSnapshot: ANNEX_A_PARAMS,
      lastLevel: 'Estratégico',
      publicationStatus: 'Publicado',
      lastPublishedAt: '2027-01-04T11:00:00Z',
    });
  });

  it('CA-01: los 7 Puntos de Control siempre vuelven, con los no capturados en «Pendiente»', () => {
    const { repo } = openRepo();
    repo.create('P-001', general);
    repo.updateSection('P-001', 'controlPoints', sections.controlPoints);
    const points = repo.get('P-001')?.controlPoints ?? [];
    expect(points.map((p) => p.n)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(points[1]).toEqual(sections.controlPoints[1]);
    expect(points[6]).toEqual({
      n: 7,
      plannedDate: null,
      actualDate: null,
      decision: 'Pendiente',
      approver: null,
      cyberOtConformity: 'No aplica',
      notes: null,
    });
  });

  it('CA-01: un proyecto recién creado vuelve vacío y «Pendiente de publicar»', () => {
    const { repo } = openRepo();
    const created = repo.create('P-001', general);
    expect(created.ok && created.value).toMatchObject({
      id: 'P-001',
      general,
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
      milestones: [],
      raid: [],
      tests: [],
      benefits: [],
      publicationStatus: 'Pendiente de publicar',
      lastPublishedAt: null,
      paramsSnapshot: null,
      lastLevel: null,
      createdAt: '2027-01-04T10:00:00Z',
    });
  });

  it('CT-18: sin fila de transferencia, el proyecto vuelve con `transfer` en `null` (no con una vacía)', () => {
    const { repo } = openRepo();
    repo.create('P-001', general);
    expect(repo.get('P-001')?.transfer).toBeNull();
  });

  it('CA-01: reemplazar una lista guarda las filas nuevas en orden y quita las que ya no están', () => {
    const { repo } = openRepo();
    repo.create('P-001', general);
    repo.updateSection('P-001', 'milestones', sections.milestones);
    const [kickoff, fat] = sections.milestones;
    if (!kickoff || !fat) throw new Error('faltan hitos de ejemplo');
    const reordered = [fat, { ...kickoff, name: 'Arranque' }];
    repo.updateSection('P-001', 'milestones', reordered);
    expect(repo.get('P-001')?.milestones).toEqual(reordered);
    repo.updateSection('P-001', 'milestones', []);
    expect(repo.get('P-001')?.milestones).toEqual([]);
  });

  it('CA-01: el ID duplicado o con otro formato no se crea; una sección de un proyecto inexistente no se escribe', () => {
    const { repo } = openRepo();
    repo.create('P-001', general);
    expect(repo.create('P-001', general)).toEqual({ ok: false, code: 'DuplicateId' });
    expect(repo.create('P-1', general)).toEqual({ ok: false, code: 'InvalidId' });
    expect(repo.updateSection('P-404', 'tests', sections.tests)).toEqual({ ok: false, code: 'NotFound' });
    expect(repo.saveSnapshot('P-404', ANNEX_A_PARAMS, null)).toEqual({ ok: false, code: 'NotFound' });
    expect(repo.setPublication('P-404', 'Publicado', null)).toEqual({ ok: false, code: 'NotFound' });
    expect(repo.get('P-404')).toBeNull();
  });

  it('CA-01: lista los IDs y los proyectos en orden de ID', () => {
    const { repo } = openRepo();
    repo.create('P-010', { ...general, name: 'B' });
    repo.create('P-002', { ...general, name: 'A' });
    expect(repo.listIds()).toEqual(['P-002', 'P-010']);
    expect(repo.list().map((p) => p.general.name)).toEqual(['A', 'B']);
  });

  it('CA-01: guardar una sección actualiza la fecha de modificación y no toca la de creación', () => {
    const { repo } = openRepo();
    repo.create('P-001', general);
    const r = repo.updateSection('P-001', 'general', { ...general, name: 'Nuevo nombre' });
    expect(r.ok && [r.value.general.name, r.value.createdAt, r.value.updatedAt]).toEqual([
      'Nuevo nombre',
      '2027-01-04T10:00:00Z',
      '2027-01-04T10:00:01Z',
    ]);
  });
});

describe('repositorio — lista de verificación de Complejidad tecnológica', () => {
  const classificationWith = (
    patch: Partial<SectionRows['classification']>,
  ): SectionRows['classification'] => ({ ...sections.classification, ...patch });

  it('guarda y devuelve la lista, el modo y el valor manual, y la lista vacía no es «sin evaluar»', () => {
    const { repo } = openRepo();
    repo.create('P-001', general);
    const forced = classificationWith({ techForced: true });
    repo.updateSection('P-001', 'classification', forced);
    expect(repo.get('P-001')?.classification).toEqual(forced);
    const none = classificationWith({ techChecklist: [false, false, false, false, false, false] });
    repo.updateSection('P-001', 'classification', none);
    expect(repo.get('P-001')?.classification.techChecklist).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
    repo.updateSection('P-001', 'classification', classificationWith({ techChecklist: null }));
    expect(repo.get('P-001')?.classification.techChecklist).toBeNull();
  });

  it('una lista sin guardar (NULL) se lee como «sin evaluar»', () => {
    const { db, repo } = openRepo();
    repo.create('P-001', general);
    repo.updateSection('P-001', 'classification', sections.classification);
    db.exec("UPDATE classification SET tech_checklist = NULL WHERE project_id = 'P-001'");
    expect(repo.get('P-001')?.classification.techChecklist).toBeNull();
  });

  it('la base rechaza una lista que no son seis 0/1', () => {
    const { db, repo } = openRepo();
    repo.create('P-001', general);
    repo.updateSection('P-001', 'classification', sections.classification);
    expect(() => db.exec("UPDATE classification SET tech_checklist = '01x101'")).toThrow();
    expect(() => db.exec("UPDATE classification SET tech_checklist = '0101'")).toThrow();
  });
});

describe('repositorio — remove (CA-03)', () => {
  it('borra el proyecto, sus hijos y sus borradores, y deja libre el ID', () => {
    const { db, repo } = openRepo();
    repo.create('P-001', general);
    repo.create('P-002', general);
    repo.updateSection('P-001', 'classification', sections.classification);
    repo.saveDraft('P-001:general', { name: 'x' });
    repo.saveDraft('P-002:general', { name: 'y' });

    expect(repo.remove('P-001')).toEqual({ ok: true, value: null });

    expect(repo.get('P-001')).toBeNull();
    expect(repo.getDraft('P-001:general')).toBeNull();
    expect(repo.getDraft('P-002:general')).toEqual({ name: 'y' });
    expect(repo.listIds()).toEqual(['P-002']);
    expect(db.prepare('SELECT COUNT(*) AS n FROM classification').get()).toEqual({ n: 0 });
    expect(repo.create('P-001', general).ok).toBe(true);
  });

  it('un ID que no existe → NotFound', () => {
    const { repo } = openRepo();
    expect(repo.remove('P-009')).toEqual({ ok: false, code: 'NotFound' });
  });
});

describe('repositorio — borradores y preferencias (CA-16)', () => {
  it('CA-16: el borrador se guarda por campo y lo ve otra conexión sin cerrar la primera (cierre inesperado)', () => {
    const { repo } = openRepo();
    repo.create('P-001', general);
    const key = draftKey('P-001', 'general');
    repo.saveDraft(key, { name: 'Medio escrito' });
    repo.saveDraft(key, { name: 'Medio escrito', sponsor: 'Gerencia' });
    // La primera conexión queda abierta, como si la app muriera sin cerrar la base.
    const other = openRepo();
    expect(other.repo.getDraft(key)).toEqual({ name: 'Medio escrito', sponsor: 'Gerencia' });
  });

  it('CA-16: guardar la sección borra su borrador en la misma transacción; otros borradores quedan', () => {
    const { repo } = openRepo();
    repo.create('P-001', general);
    repo.saveDraft(draftKey('P-001', 'general'), { name: 'x' });
    repo.saveDraft(draftKey('P-001', 'tests'), { name: 'y' });
    repo.updateSection('P-001', 'general', general);
    expect(repo.getDraft(draftKey('P-001', 'general'))).toBeNull();
    expect(repo.getDraft(draftKey('P-001', 'tests'))).toEqual({ name: 'y' });
  });

  it('CA-16: si escribir la sección falla, no se guarda nada y el borrador sigue ahí', () => {
    const { repo } = openRepo();
    repo.create('P-001', general);
    repo.updateSection('P-001', 'tests', sections.tests);
    const key = draftKey('P-001', 'tests');
    repo.saveDraft(key, { name: 'a medias' });
    // La segunda fila rompe el NOT NULL de `name`: la transacción se deshace entera.
    const bad = [
      { ...sections.tests[0], name: 'Nueva' },
      { ...sections.tests[0], name: null },
    ] as never;
    expect(() => repo.updateSection('P-001', 'tests', bad)).toThrow();
    expect(repo.get('P-001')?.tests).toEqual(sections.tests);
    expect(repo.getDraft(key)).toEqual({ name: 'a medias' });
  });

  it('CA-16: si falla borrar el borrador, la sección tampoco se guarda (misma transacción)', () => {
    const { db, repo } = openRepo();
    repo.create('P-001', general);
    repo.updateSection('P-001', 'tests', sections.tests);
    const key = draftKey('P-001', 'tests');
    repo.saveDraft(key, { name: 'a medias' });
    db.exec(
      "CREATE TRIGGER fail_draft_delete BEFORE DELETE ON draft BEGIN SELECT RAISE(ABORT, 'no se pudo borrar'); END",
    );
    const changed = [{ ...sections.tests[0], name: 'Otra prueba' }] as typeof sections.tests;
    expect(() => repo.updateSection('P-001', 'tests', changed)).toThrow(/no se pudo borrar/);
    expect(repo.get('P-001')?.tests).toEqual(sections.tests);
    expect(repo.get('P-001')?.updatedAt).toBe('2027-01-04T10:00:01Z');
    expect(repo.getDraft(key)).toEqual({ name: 'a medias' });
  });

  it('CA-16: un borrador o una instantánea dañados se leen como vacíos, sin impedir abrir el proyecto', () => {
    const { db, repo } = openRepo();
    repo.create('P-001', general);
    db.prepare(
      "INSERT INTO draft (form_key, field_values, updated_at) VALUES ('P-001:raid', '{', 'x')",
    ).run();
    db.prepare("UPDATE project SET params_snapshot = 'no es JSON' WHERE id = 'P-001'").run();
    expect(repo.getDraft('P-001:raid')).toBeNull();
    expect(repo.get('P-001')?.paramsSnapshot).toBeNull();
    expect(repo.list().map((p) => p.id)).toEqual(['P-001']);
  });

  it('CA-01: los métodos funcionan sueltos del objeto (como los registrará el IPC)', () => {
    const { repo } = openRepo();
    repo.create('P-001', general);
    const { list, listIds } = repo;
    expect(listIds()).toEqual(['P-001']);
    expect(list().map((p) => p.id)).toEqual(['P-001']);
  });

  it('CA-16: descartar un borrador lo quita; un borrador que no existe es null', () => {
    const { repo } = openRepo();
    repo.saveDraft('P-001:raid', { type: 'Riesgo' });
    repo.discardDraft('P-001:raid');
    expect(repo.getDraft('P-001:raid')).toBeNull();
  });

  it('CA-16: las preferencias se guardan y se leen tras reabrir', () => {
    const first = openRepo();
    expect(first.repo.getPreference('theme')).toBeNull();
    first.repo.setPreference('theme', 'dark');
    first.repo.setPreference('theme', 'light');
    first.db.close();
    expect(openRepo().repo.getPreference('theme')).toBe('light');
  });
});

describe('repositorio — writeImport (importación, T213)', () => {
  const full: SectionRows = { general, ...sections };
  const otherGeneral: GeneralData = { ...general, name: 'Otro proyecto', projectManager: null };
  /** Falla la escritura (no un método inexistente ni otro error de programación). */
  const expectWriteFailure = (work: () => void): void => {
    let caught: unknown = null;
    try {
      work();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect(caught).not.toBeInstanceOf(TypeError);
  };

  it('AC1: «create» inserta el proyecto con sus siete secciones, «Pendiente de publicar»', () => {
    const { repo } = openRepo();
    repo.writeImport([{ kind: 'create', id: 'P-007', data: full }]);
    const saved = repo.get('P-007');
    expect(saved).not.toBeNull();
    expect(saved?.general).toEqual(general);
    expect(saved?.classification).toEqual(sections.classification);
    expect(saved?.controlPoints.slice(0, 2)).toEqual(sections.controlPoints);
    expect(saved?.milestones).toEqual(sections.milestones);
    expect(saved?.raid).toEqual(sections.raid);
    expect(saved?.tests).toEqual(sections.tests);
    expect(saved?.benefits).toEqual(sections.benefits);
    expect(saved?.publicationStatus).toBe('Pendiente de publicar');
    expect(saved?.lastPublishedAt).toBeNull();
    expect(saved?.createdAt).toBe(saved?.updatedAt);
  });

  it('AC4: «complete» reescribe solo las secciones dadas, sube updated_at, no toca borradores ni publicación', () => {
    const { repo } = openRepo();
    repo.create('P-001', general);
    repo.updateSection('P-001', 'tests', sections.tests);
    repo.updateSection('P-001', 'raid', sections.raid);
    repo.setPublication('P-001', 'Publicado', '2027-01-04T09:00:00Z');
    repo.saveDraft(draftKey('P-001', 'milestones'), { name: 'a medias' });
    const before = repo.get('P-001');

    repo.writeImport([
      {
        kind: 'complete',
        id: 'P-001',
        sections: { milestones: sections.milestones, general: { ...general, location: 'Otra' } },
        before: { milestones: [], general },
      },
    ]);

    const after = repo.get('P-001');
    expect(after?.milestones).toEqual(sections.milestones);
    expect(after?.general.location).toBe('Otra');
    expect(after?.tests).toEqual(before?.tests);
    expect(after?.raid).toEqual(before?.raid);
    expect(after?.classification).toEqual(before?.classification);
    expect(after?.publicationStatus).toBe('Publicado');
    expect(after?.lastPublishedAt).toBe('2027-01-04T09:00:00Z');
    expect(after?.createdAt).toBe(before?.createdAt);
    expect((after?.updatedAt ?? '') > (before?.updatedAt ?? '')).toBe(true);
    expect(repo.getDraft(draftKey('P-001', 'milestones'))).toEqual({ name: 'a medias' });
  });

  it('AC7: «remove» borra el proyecto, sus hijos y sus borradores; otros proyectos quedan', () => {
    const { db, repo } = openRepo();
    repo.writeImport([
      { kind: 'create', id: 'P-001', data: full },
      { kind: 'create', id: 'P-002', data: { ...full, general: otherGeneral } },
    ]);
    repo.saveDraft(draftKey('P-001', 'raid'), { type: 'Riesgo' });
    repo.saveDraft(draftKey('P-002', 'raid'), { type: 'Riesgo' });

    repo.writeImport([{ kind: 'remove', id: 'P-001' }]);

    expect(repo.get('P-001')).toBeNull();
    expect(repo.getDraft(draftKey('P-001', 'raid'))).toBeNull();
    for (const table of [
      'classification',
      'control_point',
      'milestone',
      'raid_item',
      'test_case',
      'benefit',
    ]) {
      const row = db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE project_id = 'P-001'`).get() as {
        n: number;
      };
      expect(row.n).toBe(0);
    }
    expect(repo.get('P-002')?.general.name).toBe('Otro proyecto');
    expect(repo.getDraft(draftKey('P-002', 'raid'))).toEqual({ type: 'Riesgo' });
  });

  it('EP-1, AC12: si falla el tercero de un lote, ROLLBACK: no queda nada de los dos primeros', () => {
    const { db, repo } = openRepo();
    repo.create('P-001', general);
    repo.updateSection('P-001', 'tests', sections.tests);
    const before = repo.get('P-001');

    expectWriteFailure(() =>
      repo.writeImport([
        { kind: 'create', id: 'P-002', data: full },
        { kind: 'complete', id: 'P-001', sections: { tests: [] }, before: { tests: sections.tests } },
        // Ya existe: el INSERT rompe la clave primaria.
        { kind: 'create', id: 'P-001', data: full },
      ]),
    );

    expect(db.isTransaction).toBe(false);
    expect(repo.listIds()).toEqual(['P-001']);
    expect(repo.get('P-001')).toEqual(before);
  });

  it('EP-1: un lote con una fila que rompe la base a mitad de una sección no deja nada', () => {
    const { repo } = openRepo();
    const bad = { ...full, tests: [{ ...sections.tests[0], name: null }] } as never;
    expectWriteFailure(() =>
      repo.writeImport([
        { kind: 'create', id: 'P-003', data: full },
        { kind: 'create', id: 'P-004', data: bad },
      ]),
    );
    expect(repo.listIds()).toEqual([]);
  });

  it('EP-1: «complete» de un proyecto que no existe, o un ID sin formato, falla sin escribir nada', () => {
    const { repo } = openRepo();
    expectWriteFailure(() =>
      repo.writeImport([
        { kind: 'create', id: 'P-005', data: full },
        { kind: 'complete', id: 'P-404', sections: { tests: [] }, before: { tests: [] } },
      ]),
    );
    expectWriteFailure(() => repo.writeImport([{ kind: 'create', id: 'X-1', data: full }]));
    expect(repo.listIds()).toEqual([]);
  });

  it('EP-1: una sola transacción BEGIN IMMEDIATE por llamada, aunque el lote traiga varios proyectos', () => {
    const { db, repo } = openRepo();
    const seen: boolean[] = [];
    const exec = db.exec.bind(db);
    const spy = vi.spyOn(db, 'exec').mockImplementation((sql: string) => {
      seen.push(/BEGIN IMMEDIATE/.test(sql));
      exec(sql);
    });
    repo.writeImport([
      { kind: 'create', id: 'P-001', data: full },
      { kind: 'create', id: 'P-002', data: { ...full, general: otherGeneral } },
      { kind: 'remove', id: 'P-001' },
    ]);
    spy.mockRestore();
    expect(seen.filter(Boolean)).toHaveLength(1);
    expect(repo.listIds()).toEqual(['P-002']);
  });

  it('AC12: el error dice qué elemento del lote falló (para nombrar el proyecto en el resumen)', () => {
    const { repo } = openRepo();
    repo.create('P-001', general);
    let caught: unknown = null;
    try {
      repo.writeImport([
        { kind: 'create', id: 'P-002', data: full },
        { kind: 'create', id: 'P-001', data: full },
      ]);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ImportWriteError);
    expect((caught as ImportWriteError).index).toBe(1);
    expect(repo.listIds()).toEqual(['P-001']);
  });

  it('un lote vacío no falla y no cambia nada', () => {
    const { repo } = openRepo();
    expect(() => repo.writeImport([])).not.toThrow();
    expect(repo.listIds()).toEqual([]);
  });
});

// T321 (pmo-cronograma): el cronograma es la octava sección; sus tres tablas cambian juntas, en una transacción.
describe('repositorio — cronograma (T321, CR-21, CR-28)', () => {
  const task = (i: number, over: Partial<Task> = {}): Task => ({
    id: `T-${String(i).padStart(3, '0')}`,
    phase: ((i % 7) + 1) as Task['phase'],
    activity: `Actividad ${String(i)}`,
    owner: null,
    front: null,
    isMilestone: false,
    dependsOn: null,
    durationDays: 3,
    plannedStart: '2027-02-01',
    plannedEnd: '2027-02-03',
    actualStart: null,
    actualEnd: null,
    baselineStart: null,
    baselineEnd: null,
    progressPct: null,
    notes: null,
    acceptanceCriteria: null,
    ...over,
  });
  const scheduleOf = (n: number): ScheduleData => ({
    cutoffDate: '2027-02-15',
    baseline: { version: 'LB-1', date: '2027-01-04' },
    tasks: Array.from({ length: n }, (_, i) => task(i)),
    keyDates: [{ name: 'Fin de fase', plannedDate: '2027-03-01', actualDate: null, linkedTaskId: 'T-001' }],
  });

  it('un proyecto nuevo nace con el cronograma vacío (sin fila en `schedule`)', () => {
    const { db, repo } = openRepo();
    repo.create('P-001', general);
    expect(repo.get('P-001')?.schedule).toEqual(emptySchedule());
    expect(db.prepare('SELECT count(*) AS n FROM schedule').get()).toEqual({ n: 0 });
  });

  it('250 tareas se guardan, se leen en el mismo orden y sobreviven a cerrar y reabrir', () => {
    const first = openRepo();
    first.repo.create('P-001', general);
    const data = scheduleOf(250);
    // El orden de la tabla manda, no el orden de los IDs.
    data.tasks.reverse();

    expect(first.repo.updateSection('P-001', 'schedule', data).ok).toBe(true);
    first.db.close();

    const second = openRepo();
    const back = second.repo.get('P-001')?.schedule;
    expect(back).toEqual(data);
    expect(back?.tasks[0]?.id).toBe('T-249');
    expect(back?.tasks[249]?.id).toBe('T-000');
  });

  it('una línea base con versión y fecha vacías se distingue de «sin línea base»', () => {
    const { repo } = openRepo();
    repo.create('P-001', general);
    const empty = { ...emptySchedule(), baseline: { version: null, date: null } };

    repo.updateSection('P-001', 'schedule', empty);
    expect(repo.get('P-001')?.schedule.baseline).toEqual({ version: null, date: null });

    repo.updateSection('P-001', 'schedule', emptySchedule());
    expect(repo.get('P-001')?.schedule.baseline).toBeNull();
  });

  it('cada campo de tarea y de fecha clave se guarda y se relee tal cual (dependencias, reales, línea base, notas)', () => {
    const { repo } = openRepo();
    repo.create('P-001', general);
    const data: ScheduleData = {
      cutoffDate: '2027-02-15',
      baseline: null,
      tasks: [
        task(1),
        task(2, {
          owner: 'Ana Pérez',
          front: 'Datos',
          isMilestone: true,
          dependsOn: 'T-001',
          actualStart: '2027-02-02',
          actualEnd: '2027-02-04',
          baselineStart: '2027-01-30',
          baselineEnd: '2027-02-01',
          progressPct: 60,
          notes: 'una nota',
          acceptanceCriteria: 'un criterio',
        }),
      ],
      keyDates: [
        { name: 'Uno', plannedDate: '2027-03-01', actualDate: null, linkedTaskId: null },
        { name: 'Dos', plannedDate: '2027-04-01', actualDate: '2027-04-02', linkedTaskId: 'T-002' },
      ],
    };

    repo.updateSection('P-001', 'schedule', data);

    // Con fecha de corte y sin línea base se relee «sin línea base», no una vacía.
    expect(repo.get('P-001')?.schedule).toEqual(data);
    expect(repo.get('P-001')?.schedule.baseline).toBeNull();
  });

  it('si falla la tercera tabla se deshace todo: el cronograma anterior queda intacto', () => {
    const { db, repo } = openRepo();
    repo.create('P-001', general);
    const before = scheduleOf(5);
    repo.updateSection('P-001', 'schedule', before);
    const bad: ScheduleData = {
      ...scheduleOf(3),
      cutoffDate: '2030-01-01',
      keyDates: [{ name: null as never, plannedDate: null, actualDate: null, linkedTaskId: null }],
    };

    expect(() => repo.updateSection('P-001', 'schedule', bad)).toThrow();

    expect(repo.get('P-001')?.schedule).toEqual(before);
    expect(db.prepare('SELECT count(*) AS n FROM schedule_task').get()).toEqual({ n: 5 });
  });

  it('el mismo ID de tarea (sin mayúsculas ni espacios) no entra: lo frena la base, y no queda nada a medias', () => {
    const { repo } = openRepo();
    repo.create('P-001', general);
    const before = scheduleOf(2);
    repo.updateSection('P-001', 'schedule', before);
    const dup = { ...scheduleOf(2), tasks: [task(1), task(2, { id: ' t-001 ' })] };

    expect(() => repo.updateSection('P-001', 'schedule', dup)).toThrow();
    expect(repo.get('P-001')?.schedule).toEqual(before);
  });

  it('restaurar un proyecto reescribe también el cronograma, y no deja tareas del anterior', () => {
    const { repo } = openRepo();
    repo.create('P-001', general);
    repo.updateSection('P-001', 'schedule', scheduleOf(10));
    const data = { ...sections, general, schedule: scheduleOf(2) } as SectionRows;

    repo.restore('P-001', data, ANNEX_A_PARAMS, '2027-02-01T10:00:00Z');

    expect(repo.get('P-001')?.schedule).toEqual(scheduleOf(2));
  });

  it('restaurar guarda el nivel de la copia como último nivel (CA-27)', () => {
    const { repo } = openRepo();
    const data = { ...sections, general } as SectionRows;

    for (const level of ['Simple', 'Estándar', 'Estratégico']) {
      repo.restore('P-001', data, ANNEX_A_PARAMS, '2027-02-01T10:00:00Z', level);
      expect(repo.get('P-001')?.lastLevel).toBe(level);
    }

    repo.restore('P-001', data, ANNEX_A_PARAMS, '2027-02-01T10:00:00Z', 'Nivel inventado');
    expect(repo.get('P-001')?.lastLevel).toBeNull();

    repo.restore('P-001', data, ANNEX_A_PARAMS, '2027-02-01T10:00:00Z', null);
    expect(repo.get('P-001')?.lastLevel).toBeNull();
  });

  it('la importación crea con cronograma vacío y completar con `before` lo devuelve tal cual', () => {
    const { repo } = openRepo();
    const full = { ...sections, general } as SectionRows;
    repo.writeImport([{ kind: 'create', id: 'P-001', data: full }]);
    expect(repo.get('P-001')?.schedule).toEqual(emptySchedule());

    const filled = scheduleOf(4);
    repo.writeImport([
      {
        kind: 'complete',
        id: 'P-001',
        sections: { schedule: filled },
        before: { schedule: emptySchedule() },
      },
    ]);
    expect(repo.get('P-001')?.schedule).toEqual(filled);

    repo.writeImport([
      {
        kind: 'complete',
        id: 'P-001',
        sections: { schedule: emptySchedule() },
        before: { schedule: filled },
      },
    ]);
    expect(repo.get('P-001')?.schedule).toEqual(emptySchedule());
  });

  it('borrar el proyecto borra su cronograma (sin filas huérfanas)', () => {
    const { db, repo } = openRepo();
    repo.create('P-001', general);
    repo.updateSection('P-001', 'schedule', scheduleOf(3));

    repo.writeImport([{ kind: 'remove', id: 'P-001' }]);

    for (const table of ['schedule', 'schedule_task', 'schedule_key_date'])
      expect(db.prepare(`SELECT count(*) AS n FROM ${table}`).get()).toEqual({ n: 0 });
  });

  it('guardar el cronograma descarta su borrador y no toca el de otra sección', () => {
    const { repo } = openRepo();
    repo.create('P-001', general);
    repo.saveDraft(draftKey('P-001', 'schedule'), { cutoffDate: '2027-01-01' });
    repo.saveDraft(draftKey('P-001', 'raid'), { rows: [] });

    repo.updateSection('P-001', 'schedule', scheduleOf(1));

    expect(repo.getDraft(draftKey('P-001', 'schedule'))).toBeNull();
    expect(repo.getDraft(draftKey('P-001', 'raid'))).toEqual({ rows: [] });
  });
});

describe('repositorio — transferencia y cierre (T416, CT-18, CT-27)', () => {
  const doc = (): TransferData => {
    const t = newTransfer();
    return { ...t, delivery: { ...t.delivery, system: 'SCADA Umaña' } };
  };
  const seedProject = (repo: ProjectRepository): void => {
    repo.create('P-001', general);
  };

  it('un proyecto sin fila en `transfer` devuelve null (get y list)', () => {
    const { repo } = openRepo();
    seedProject(repo);
    expect(repo.get('P-001')?.transfer).toBeNull();
    expect(repo.list()[0]?.transfer).toBeNull();
  });

  it('guardar y leer devuelve el mismo documento, también tras reabrir la base', () => {
    const first = openRepo();
    seedProject(first.repo);
    const saved = first.repo.updateSection('P-001', 'transfer', doc());
    expect(saved.ok).toBe(true);
    first.db.close();

    const second = openRepo();
    expect(second.repo.get('P-001')?.transfer).toEqual(doc());
    expect(second.repo.list()[0]?.transfer).toEqual(doc());
  });

  it('guardar vuelve a escribir el documento entero (una sola fila) y null lo quita', () => {
    const { db, repo } = openRepo();
    seedProject(repo);
    repo.updateSection('P-001', 'transfer', doc());
    const second = { ...doc(), lessons: [{ topic: 'a', lesson: 'b', owner: null, date: null }] };
    repo.updateSection('P-001', 'transfer', second);

    expect(db.prepare('SELECT count(*) AS n FROM transfer').get()).toEqual({ n: 1 });
    expect(repo.get('P-001')?.transfer).toEqual(second);

    repo.updateSection('P-001', 'transfer', null);
    expect(db.prepare('SELECT count(*) AS n FROM transfer').get()).toEqual({ n: 0 });
    expect(repo.get('P-001')?.transfer).toBeNull();
  });

  it('guardar descarta su borrador y no toca el de otra sección', () => {
    const { repo } = openRepo();
    seedProject(repo);
    repo.saveDraft(draftKey('P-001', 'transfer'), { rows: 1 });
    repo.saveDraft(draftKey('P-001', 'schedule'), { cutoffDate: '2027-01-01' });

    repo.updateSection('P-001', 'transfer', doc());

    expect(repo.getDraft(draftKey('P-001', 'transfer'))).toBeNull();
    expect(repo.getDraft(draftKey('P-001', 'schedule'))).toEqual({ cutoffDate: '2027-01-01' });
  });

  it('un fallo a mitad de escritura no deja documento ni borrador a medias', () => {
    const { db, repo } = openRepo();
    seedProject(repo);
    repo.updateSection('P-001', 'transfer', doc());
    repo.saveDraft(draftKey('P-001', 'transfer'), { rows: 1 });
    db.exec(
      `CREATE TRIGGER fail_transfer BEFORE INSERT ON transfer BEGIN SELECT RAISE(ABORT, 'disco lleno'); END`,
    );
    const changed = { ...doc(), lessons: [{ topic: 'x', lesson: 'y', owner: null, date: null }] };

    expect(() => repo.updateSection('P-001', 'transfer', changed)).toThrow();

    db.exec('DROP TRIGGER fail_transfer');
    expect(repo.get('P-001')?.transfer).toEqual(doc());
    expect(repo.getDraft(draftKey('P-001', 'transfer'))).toEqual({ rows: 1 });
    expect(db.isTransaction).toBe(false);
  });

  it('un documento que no es JSON da TransferUnreadable con motivo en español (get y list), nunca vacío', () => {
    const { db, repo } = openRepo();
    seedProject(repo);
    db.prepare('INSERT INTO transfer (project_id, document, updated_at) VALUES (?, ?, ?)').run(
      'P-001',
      '{no es json',
      '2027-01-04T10:00:00Z',
    );

    for (const read of [() => repo.get('P-001'), () => repo.list()]) {
      let caught: unknown;
      try {
        read();
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(TransferUnreadableError);
      expect(caught).toMatchObject({ code: 'TransferUnreadable', projectId: 'P-001' });
      expect((caught as Error).message).toMatch(/transferencia/i);
      expect((caught as Error).message).not.toMatch(/JSON|SyntaxError|Unexpected/);
    }
  });

  it('un documento con otra forma, con un campo desconocido o con un contador menor que sus IDs también es ilegible', () => {
    const { db, repo } = openRepo();
    seedProject(repo);
    const put = (document: unknown) =>
      db
        .prepare('INSERT OR REPLACE INTO transfer (project_id, document, updated_at) VALUES (?, ?, ?)')
        .run('P-001', JSON.stringify(document), '2027-01-04T10:00:00Z');
    const t = doc();
    const cases: unknown[] = [
      { schemaVersion: 1 },
      [],
      null,
      { ...t, extra: true },
      { ...t, counters: { ...t.counters, point: 3 } },
    ];
    for (const bad of cases) {
      put(bad);
      expect(() => repo.get('P-001')).toThrow(TransferUnreadableError);
    }
  });

  it('`getIgnoringTransfer` abre el proyecto aunque su documento sea ilegible (para listar y para sobrescribirlo)', () => {
    const { db, repo } = openRepo();
    seedProject(repo);
    db.prepare('INSERT INTO transfer (project_id, document, updated_at) VALUES (?, ?, ?)').run(
      'P-001',
      'basura',
      '2027-01-04T10:00:00Z',
    );
    expect(repo.getIgnoringTransfer('P-001')?.general.name).toBe(general.name);
    expect(repo.getIgnoringTransfer('P-001')?.transfer).toBeNull();
    expect(repo.getIgnoringTransfer('P-999')).toBeNull();

    // Guardar de nuevo sobrescribe el documento dañado.
    repo.updateSection('P-001', 'transfer', doc());
    expect(repo.get('P-001')?.transfer).toEqual(doc());
  });

  it('restaurar escribe las nueve secciones y la ida y vuelta devuelve la transferencia igual', () => {
    const { repo } = openRepo();
    const data = { ...sections, general, transfer: doc() } as SectionRows;

    repo.restore('P-001', data, ANNEX_A_PARAMS, '2027-02-01T10:00:00Z');

    expect(repo.get('P-001')?.transfer).toEqual(doc());
  });

  it('restaurar es atómico con la novena sección: si falla al escribir la transferencia, no cambia nada', () => {
    const { db, repo } = openRepo();
    seedProject(repo);
    const before = repo.get('P-001');
    db.exec(
      `CREATE TRIGGER fail_transfer BEFORE INSERT ON transfer BEGIN SELECT RAISE(ABORT, 'disco lleno'); END`,
    );
    const data = { ...sections, general, transfer: doc() } as SectionRows;

    expect(() => repo.restore('P-001', data, ANNEX_A_PARAMS, '2027-02-01T10:00:00Z')).toThrow();

    db.exec('DROP TRIGGER fail_transfer');
    expect(repo.get('P-001')).toEqual(before);
    expect(db.isTransaction).toBe(false);
  });

  it('restaurar sin transferencia (copia v1 o v2) deja el proyecto sin ella, aunque hoy tuviera una', () => {
    const { db, repo } = openRepo();
    seedProject(repo);
    repo.updateSection('P-001', 'transfer', doc());
    const copyData = { ...sections, general } as Omit<SectionRows, 'transfer'>;

    repo.restore('P-001', copyData, ANNEX_A_PARAMS, '2027-02-01T10:00:00Z');

    expect(repo.get('P-001')?.transfer).toBeNull();
    expect(db.prepare('SELECT count(*) AS n FROM transfer').get()).toEqual({ n: 0 });
  });

  it('la importación no la toca: completar otras secciones, ni crear con ella, ni quitar y volver', () => {
    const { db, repo } = openRepo();
    seedProject(repo);
    repo.updateSection('P-001', 'transfer', doc());

    repo.writeImport([{ kind: 'complete', id: 'P-001', sections: { raid: [] }, before: { raid: [] } }]);
    expect(repo.get('P-001')?.transfer).toEqual(doc());

    // Un libro de portafolio nunca trae transferencia: aunque el dato llegara en el lote, no se escribe.
    repo.writeImport([
      {
        kind: 'create',
        id: 'P-002',
        data: { ...sections, general, transfer: doc() } as SectionRows,
      },
    ]);
    expect(repo.get('P-002')?.transfer).toBeNull();
    expect(db.prepare('SELECT count(*) AS n FROM transfer').get()).toEqual({ n: 1 });

    repo.writeImport([{ kind: 'remove', id: 'P-002' }]);
    expect(repo.get('P-001')?.transfer).toEqual(doc());
  });

  it('borrar el proyecto borra su transferencia, y cambiar su ID la lleva consigo', () => {
    const { db, repo } = openRepo();
    seedProject(repo);
    repo.updateSection('P-001', 'transfer', doc());

    repo.renameId('P-001', 'P-005');
    expect(repo.get('P-005')?.transfer).toEqual(doc());

    repo.writeImport([{ kind: 'remove', id: 'P-005' }]);
    expect(db.prepare('SELECT count(*) AS n FROM transfer').get()).toEqual({ n: 0 });
  });

  it('guardar la transferencia sube `updated_at` del proyecto', () => {
    const { repo } = openRepo();
    seedProject(repo);
    const before = repo.get('P-001')?.updatedAt;
    repo.updateSection('P-001', 'transfer', doc());
    expect(repo.get('P-001')?.updatedAt).not.toBe(before);
  });
});

describe('modo de cronograma y fechas reales (S7 de la 1.2)', () => {
  it('un proyecto nuevo nace «con» cronograma y sin fechas reales', () => {
    const { repo } = openRepo();
    repo.create('P-001', general);
    expect(repo.get('P-001')?.general).toMatchObject({
      scheduleMode: 'con',
      actualStartDate: null,
      actualEndDate: null,
    });
  });

  it('guardar los datos generales escribe y devuelve el modo y las fechas reales', () => {
    const { repo } = openRepo();
    repo.create('P-001', general);
    const sin = {
      ...general,
      scheduleMode: 'sin',
      actualStartDate: '2027-01-10',
      actualEndDate: '2027-06-30',
    } as const;
    repo.updateSection('P-001', 'general', sin);
    expect(repo.get('P-001')?.general).toEqual(sin);
  });

  it('un registro sin modo (importación, datos viejos) se guarda «con», no falla', () => {
    const { repo } = openRepo();
    const legacy = withoutScheduleFields(general);
    expect(repo.create('P-001', legacy as never).ok).toBe(true);
    expect(repo.get('P-001')?.general.scheduleMode).toBe('con');
  });
});
