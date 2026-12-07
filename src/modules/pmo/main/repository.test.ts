import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { ANNEX_A_PARAMS } from '../domain/types';
import type { GeneralData, SectionRows } from '../model';
import { createProjectRepository, draftKey, ImportWriteError, type ProjectRepository } from './repository';
import { pmoMigrations } from './schema';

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
  tests: [{ testId: 'P1', name: 'FAT', result: 'No pasa', severity: 'Alta', comment: 'Reintentar' }],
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
