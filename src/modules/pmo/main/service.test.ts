import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { ANNEX_A_PARAMS, type TeamParams } from '../domain/types';
import type { GeneralData, Project } from '../model';
import { schedule, task } from '../schedule/test-fixtures';
import { emptySchedule, type Task } from '../schedule/types';
import { newTransfer } from '../transfer/template';
import type { TransferData } from '../transfer/types';
import { createIdService, readPublishedIds } from './ids';
import { DEFAULT_SOURCE, type TeamParamsRead } from './params';
import {
  publishedCopyV1Schema,
  publishedCopyV2Schema,
  publishedCopyV6Schema,
  upgradeV1,
  type PublishedCopy,
  type PublishedCopyV2,
} from './published-copy';
import { createPublisher } from './publisher';
import {
  createProjectRepository,
  draftKey,
  TransferUnreadableError,
  type ProjectRepository,
} from './repository';
import { pmoMigrations } from './schema';
import { withoutScheduleFields } from './test-copy-v3';
import { createProjectService, makeBuildCopy, type ProjectService } from './service';

const ROOT = path.resolve(__dirname, '../../../..');
// La copia de ejemplo es vieja (sin lista de verificación): al leerla con el esquema, el valor manual queda «forzado».
const COPY: PublishedCopy = upgradeV1(
  publishedCopyV1Schema.parse(
    JSON.parse(
      readFileSync(path.join(ROOT, 'fixtures/copia-publicada-v1/ana/pmo-proyecto/P-001.json'), 'utf8'),
    ),
  ),
);
const GENERAL: GeneralData = COPY.data.general;
const NOW = '2027-03-01T10:00:00.000Z';
const TODAY = '2027-03-01';
// El «hoy» que ve el servicio; cada prueba parte de TODAY.
let clock = TODAY;

let dir: string;
let team: string;
let dbFile: string;
let db: DatabaseSync;
let repo: ProjectRepository;
let teamFolder: string | null;
let teamParams: TeamParamsRead;
let service: ProjectService;

const copiesDir = () => path.join(team, 'ana', 'pmo-proyecto');
const readCopy = (id: string) =>
  JSON.parse(readFileSync(path.join(copiesDir(), `${id}.json`), 'utf8')) as PublishedCopyV2;

function open() {
  db = openDatabase(dbFile);
  const migrated = migrate(db, pmoMigrations);
  if (!migrated.ok) throw new Error(migrated.message);
  repo = createProjectRepository(db, () => NOW);
  const destination = () => (teamFolder === null ? null : { teamFolder, subfolder: 'ana' });
  const publisher = createPublisher({
    repo,
    destination,
    now: () => NOW,
    buildCopy: makeBuildCopy({
      currentParams: () => teamParams.params,
      author: 'ana.perez',
      appVersion: '0.1.0',
      now: () => NOW,
      today: () => clock,
    }),
  });
  const ids = createIdService({
    repo,
    readCopies: () => (teamFolder === null ? null : readPublishedIds(teamFolder)),
  });
  service = createProjectService({
    repo,
    ids,
    publisher,
    teamParams: () => teamParams,
    author: 'ana.perez',
    today: () => clock,
  });
}

beforeEach(() => {
  clock = TODAY;
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-svc-'));
  team = path.join(dir, 'equipo');
  mkdirSync(team);
  dbFile = path.join(dir, 'pulse.db');
  teamFolder = team;
  teamParams = { params: ANNEX_A_PARAMS, source: DEFAULT_SOURCE, notice: null };
  open();
});
afterEach(() => {
  if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
});

/** Crea con las 4 macro de siempre (T518). */
const createdWithMacro = (id = 'P-001', general: unknown = GENERAL): Project => {
  const result = service.create(id, general);
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result.value;
};

/** Crea y deja el cronograma vacío: el punto de partida de casi todas las pruebas (sin las macro de T518). */
const created = (id = 'P-001', general: unknown = GENERAL): Project => {
  const project = createdWithMacro(id, general);
  if (project.schedule.tasks.length === 0) return project;
  const cleared = service.update(id, 'schedule', emptySchedule());
  if (!cleared.ok) throw new Error(JSON.stringify(cleared));
  return cleared.value;
};

describe('projects.delete (CA-03)', () => {
  it('borra el proyecto y su copia propia; la copia de otra persona queda intacta', () => {
    created('P-001');
    created('P-002');
    const theirsDir = path.join(team, 'luis', 'pmo-proyecto');
    mkdirSync(theirsDir, { recursive: true });
    const theirs = JSON.stringify({
      ...readCopy('P-001'),
      meta: { ...readCopy('P-001').meta, author: 'luis.mora' },
    });
    writeFileSync(path.join(theirsDir, 'P-001.json'), theirs);

    expect(service.delete('P-001')).toEqual({ ok: true, value: null });

    expect(service.get('P-001')).toBeNull();
    expect(service.list().map((p) => p.id)).toEqual(['P-002']);
    expect(existsSync(path.join(copiesDir(), 'P-001.json'))).toBe(false);
    expect(existsSync(path.join(copiesDir(), 'P-002.json'))).toBe(true);
    expect(readFileSync(path.join(theirsDir, 'P-001.json'), 'utf8')).toBe(theirs);
    // La copia ajena sigue ocupando su ID: no se puede recrear.
    expect(service.create('P-001', GENERAL)).toEqual({ ok: false, code: 'DuplicateId' });
  });

  it('inexistente → NotFound', () => {
    expect(service.delete('P-404')).toEqual({ ok: false, code: 'NotFound' });
  });

  it('si no se puede retirar la copia propia, no borra nada y responde CannotWrite', () => {
    created('P-001');
    teamFolder = null;
    expect(service.delete('P-001')).toEqual({ ok: false, code: 'CannotWrite' });
    teamFolder = team;
    expect(service.get('P-001')).not.toBeNull();
    expect(existsSync(path.join(copiesDir(), 'P-001.json'))).toBe(true);
    expect(service.delete('P-001')).toEqual({ ok: true, value: null });
  });
});

describe('projects.create / get (CA-01)', () => {
  it('CA-01: crear, cerrar y reabrir → mismos datos, y una copia publicada con módulo, versión, ID, autor y fecha', () => {
    const project = created();
    expect(project.publicationStatus).toBe('Publicado');

    db.close();
    open();

    const reopened = service.get('P-001');
    // El % de avance ya no se captura al crear (CR-12): nace vacío.
    expect(reopened?.general).toEqual({ ...GENERAL, scheduleProgressPct: null });
    expect(reopened?.publicationStatus).toBe('Publicado');
    const copy = readCopy('P-001');
    expect(publishedCopyV2Schema.safeParse(copy).success).toBe(true);
    expect(copy.meta).toEqual({
      module: 'pmo-proyecto',
      schemaVersion: 2,
      projectId: 'P-001',
      author: 'ana.perez',
      publishedAt: NOW,
      appVersion: '0.1.0',
    });
    // Con los valores de siempre (modo «con», sin fechas reales) la copia no lleva las claves nuevas.
    expect(copy.data.general).toEqual({ ...withoutScheduleFields(GENERAL), scheduleProgressPct: null });
  });

  it('CA-01: lo calculado viaja en la vista y en la copia (nivel, puntaje, salud, próximo PC)', () => {
    created();
    const updated = service.update('P-001', 'classification', COPY.data.classification);
    if (!updated.ok) throw new Error(JSON.stringify(updated));
    service.update('P-001', 'controlPoints', COPY.data.controlPoints);
    service.update('P-001', 'raid', COPY.data.raid);
    // Los hitos y el % de avance ya no se escriben por `update`: son la referencia que traía la copia v1.
    repo.updateSection('P-001', 'milestones', COPY.data.milestones);
    repo.updateSection('P-001', 'general', COPY.data.general);
    service.update('P-001', 'tests', COPY.data.tests);
    service.update('P-001', 'benefits', COPY.data.benefits);

    const view = service.get('P-001');

    expect(view?.computed.classification.kind).toBe('classified');
    expect(readCopy('P-001').computed).toEqual(COPY.computed);
    expect(view?.lastLevel).toBe('Estratégico');
    expect(view?.paramsSnapshot).toEqual(ANNEX_A_PARAMS);
  });

  it('un ID ya usado en la app o publicado por otra persona → DuplicateId', () => {
    created('P-001');
    mkdirSync(path.join(team, 'luis', 'pmo-proyecto'), { recursive: true });
    writeFileSync(
      path.join(team, 'luis', 'pmo-proyecto', 'P-002.json'),
      JSON.stringify({ ...COPY, meta: { ...COPY.meta, projectId: 'P-002', author: 'luis.mora' } }),
    );

    expect(service.create('P-001', GENERAL)).toEqual({ ok: false, code: 'DuplicateId' });
    expect(service.create('P-002', GENERAL)).toEqual({ ok: false, code: 'DuplicateId' });
  });

  it('ID con otro formato → InvalidId; sin carpeta del equipo → NoTeamFolder; nada se guarda', () => {
    expect(service.create('P-1', GENERAL)).toEqual({ ok: false, code: 'InvalidId' });
    teamFolder = null;
    expect(service.create('P-001', GENERAL)).toEqual({ ok: false, code: 'NoTeamFolder' });
    expect(repo.listIds()).toEqual([]);
  });

  it('nombre vacío o solo espacios → Validation, no se crea (nota T015→T018)', () => {
    const result = service.create('P-001', { ...GENERAL, name: '   ' });

    expect(result).toEqual({
      ok: false,
      code: 'Validation',
      issues: [{ field: 'general.name', message: 'El nombre del proyecto es obligatorio.' }],
    });
    expect(repo.listIds()).toEqual([]);
  });

  it('get de un ID que no existe → null', () => {
    expect(service.get('P-404')).toBeNull();
  });
});

describe('projects.update — rechazos (spec, Casos borde)', () => {
  /** Estado observable antes de un rechazo: base, borrador y copia publicada. */
  function snapshot(id: string) {
    return {
      project: repo.get(id),
      drafts: (['general', 'classification', 'raid'] as const).map((s) => repo.getDraft(draftKey(id, s))),
      copy: readFileSync(path.join(copiesDir(), `${id}.json`), 'utf8'),
      files: readdirSync(copiesDir()),
    };
  }

  beforeEach(() => {
    created();
    repo.saveDraft(draftKey('P-001', 'general'), { name: 'a medio escribir' });
    repo.saveDraft(draftKey('P-001', 'classification'), { businessImpact: 4 });
    repo.saveDraft(draftKey('P-001', 'raid'), { description: 'riesgo nuevo' });
  });

  it('rechazo: un factor fuera de 1-5 no se acepta y dice por qué', () => {
    const before = snapshot('P-001');
    const rows = {
      ...COPY.data.classification,
      factors: { ...COPY.data.classification.factors, businessImpact: 6 },
    };

    expect(service.update('P-001', 'classification', rows)).toEqual({
      ok: false,
      code: 'Validation',
      issues: [
        {
          field: 'classification.factors.businessImpact',
          message: 'Impacto al negocio: la calificación va de 1 a 5.',
        },
      ],
    });
    expect(snapshot('P-001')).toEqual(before);
  });

  it('rechazo: probabilidad o impacto fuera de 1-5 no se acepta y dice por qué', () => {
    const before = snapshot('P-001');
    const [first, second] = COPY.data.raid;
    if (first === undefined || second === undefined) throw new Error('fixture sin RAID');

    const result = service.update('P-001', 'raid', [
      { ...first, probability: 0 },
      { ...second, impact: 9 },
    ]);

    expect(result).toEqual({
      ok: false,
      code: 'Validation',
      issues: [
        {
          field: 'raid[0].probability',
          message: 'RAID, fila 1 — Probabilidad: la calificación va de 1 a 5.',
        },
        { field: 'raid[1].impact', message: 'RAID, fila 2 — Impacto: la calificación va de 1 a 5.' },
      ],
    });
    expect(snapshot('P-001')).toEqual(before);
  });

  it('rechazo: fecha fin antes que fecha inicio no se acepta y dice por qué', () => {
    const before = snapshot('P-001');

    expect(
      service.update('P-001', 'general', {
        ...GENERAL,
        startDate: '2027-07-03',
        plannedEndDate: '2027-01-04',
      }),
    ).toEqual({
      ok: false,
      code: 'Validation',
      issues: [
        {
          field: 'general.plannedEndDate',
          message: 'El fin planificado del proyecto debe ser igual o posterior al inicio planificado.',
        },
      ],
    });
    expect(snapshot('P-001')).toEqual(before);
  });

  it('rechazo: presupuesto negativo no se acepta y dice por qué', () => {
    const before = snapshot('P-001');

    expect(
      service.update('P-001', 'general', { ...GENERAL, approvedBudgetUsd: -1, executedBudgetUsd: -5 }),
    ).toEqual({
      ok: false,
      code: 'Validation',
      issues: [
        { field: 'general.approvedBudgetUsd', message: 'Presupuesto aprobado (USD): no puede ser negativo.' },
        {
          field: 'general.executedBudgetUsd',
          message: 'Presupuesto ejecutado (USD): no puede ser negativo.',
        },
      ],
    });
    expect(snapshot('P-001')).toEqual(before);
  });

  it('una fecha que no existe en el calendario no se acepta', () => {
    const result = service.update('P-001', 'general', { ...GENERAL, startDate: '2027-02-30' });

    expect(result).toEqual({
      ok: false,
      code: 'Validation',
      issues: [
        {
          field: 'general.startDate',
          message: 'Inicio planificado del proyecto: no es una fecha válida (AAAA-MM-DD).',
        },
      ],
    });
  });

  it('% avance fuera de 0-100 y campos desconocidos no se aceptan', () => {
    const result = service.update('P-001', 'general', { ...GENERAL, scheduleProgressPct: 120, extra: 1 });

    expect(result.ok).toBe(false);
    expect(!result.ok && result.code === 'Validation' && result.issues.map((i) => i.field)).toEqual([
      'general',
      'general.scheduleProgressPct',
    ]);
  });

  it('una lista de verificación que no tiene seis casillas no se acepta y no se guarda nada', () => {
    const before = repo.get('P-001')?.classification;
    const result = service.update('P-001', 'classification', {
      ...COPY.data.classification,
      techChecklist: [true, true, true],
      techForced: false,
    });

    expect(result).toEqual({
      ok: false,
      code: 'Validation',
      issues: [
        {
          field: 'classification.techChecklist',
          message:
            'Clasificación: la lista de verificación de complejidad tecnológica debe tener las seis casillas, cada una en sí o no.',
        },
      ],
    });
    expect(repo.get('P-001')?.classification).toEqual(before);
  });

  it('guardar la lista en automático recalcula el nivel con el puntaje de la lista', () => {
    const base = COPY.data.classification;
    const level = (marked: number) => {
      const checklist = [0, 1, 2, 3, 4, 5].map((i) => i < marked) as unknown as NonNullable<
        typeof base.techChecklist
      >;
      service.update('P-001', 'classification', { ...base, techChecklist: checklist, techForced: false });
      return service.get('P-001')?.computed.classification;
    };
    const none = level(0);
    const many = level(5);
    expect(none?.kind).toBe('classified');
    expect(many?.kind).toBe('classified');
    if (none?.kind === 'classified' && many?.kind === 'classified')
      expect(many.weightedScore - none.weightedScore).toBeCloseTo(0.48, 5); // 12 % × (5 − 1)
  });

  it('un PC repetido no se acepta', () => {
    const [pc1] = COPY.data.controlPoints;
    if (pc1 === undefined) throw new Error('fixture sin PC');

    const result = service.update('P-001', 'controlPoints', [pc1, pc1]);

    expect(result).toEqual({
      ok: false,
      code: 'Validation',
      issues: [{ field: 'controlPoints', message: 'Puntos de Control: hay un Punto de Control repetido.' }],
    });
  });
});

describe('projects.update — ID de filas obligatorios y únicos por sección (T034)', () => {
  // D-6: solo un borrador viejo de hitos deja escribirlos a mano (los hitos salen del cronograma).
  const updateMilestones = (rows: unknown) => {
    repo.saveDraft(draftKey('P-001', 'milestones'), { rows: [] }); // guardar consume el borrador
    return service.update('P-001', 'milestones', rows);
  };
  const idIssues = (result: ReturnType<ProjectService['update']>) =>
    !result.ok && result.code === 'Validation' ? result.issues : null;

  it('hitos: un ID vacío o repetido (sin mayúsculas ni espacios) falla por fila, y no escribe', () => {
    created();
    const before = repo.get('P-001');
    const [a, b] = COPY.data.milestones;
    if (a === undefined || b === undefined) throw new Error('fixture sin hitos');
    const rows = [
      { ...a, milestoneId: 'H-01' },
      { ...b, milestoneId: ' h-01 ' },
      { ...b, milestoneId: '  ' },
      { ...b, milestoneId: null },
    ];

    const issues = idIssues(updateMilestones(rows));

    expect(issues).toEqual([
      {
        field: 'milestones[1].milestoneId',
        message: 'Hitos, fila 2 — ID hito: el ID H-01 ya está en otra fila.',
      },
      { field: 'milestones[2].milestoneId', message: 'Hitos, fila 3 — ID hito: el ID es obligatorio.' },
      { field: 'milestones[3].milestoneId', message: 'Hitos, fila 4 — ID hito: el ID es obligatorio.' },
    ]);
    expect(repo.get('P-001')).toEqual(before);
  });

  it('RAID y pruebas aplican la misma regla', () => {
    created();
    const [r] = COPY.data.raid;
    const [t] = COPY.data.tests;
    if (r === undefined || t === undefined) throw new Error('fixture sin filas');

    expect(
      idIssues(
        service.update('P-001', 'raid', [
          { ...r, itemId: 'R-01' },
          { ...r, itemId: 'r-01' },
        ]),
      ),
    ).toEqual([{ field: 'raid[1].itemId', message: 'RAID, fila 2 — ID: el ID R-01 ya está en otra fila.' }]);
    expect(idIssues(service.update('P-001', 'tests', [{ ...t, testId: null }]))).toEqual([
      { field: 'tests[0].testId', message: 'Pruebas, fila 1 — ID: el ID es obligatorio.' },
    ]);
  });

  it('el mismo ID en secciones distintas es válido, y las filas con ID únicos se guardan', () => {
    created();
    const [m] = COPY.data.milestones;
    const [r] = COPY.data.raid;
    if (m === undefined || r === undefined) throw new Error('fixture sin filas');

    expect(updateMilestones([{ ...m, milestoneId: 'X-01' }]).ok).toBe(true);
    expect(service.update('P-001', 'raid', [{ ...r, itemId: 'X-01' }]).ok).toBe(true);
  });

  it('guardar de nuevo la misma fila (mismo ID) no choca consigo misma', () => {
    created();
    const rows = COPY.data.milestones;

    expect(updateMilestones(rows).ok).toBe(true);
    expect(updateMilestones(rows).ok).toBe(true);
  });

  it('datos viejos: filas sin ID o con ID repetido que no cambian no bloquean guardar las que sí se corrigen', () => {
    created();
    const [m] = COPY.data.milestones;
    if (m === undefined) throw new Error('fixture sin hitos');
    // Forma anterior a T034 (o recuperada sin validar): dos hitos sin ID y tres con el mismo.
    repo.updateSection('P-001', 'milestones', [
      { ...m, milestoneId: null },
      { ...m, milestoneId: null },
      { ...m, milestoneId: 'H-09' },
      { ...m, milestoneId: 'H-09' },
      { ...m, milestoneId: 'H-09' },
    ] as never);
    const stored = repo.get('P-001')?.milestones ?? [];

    // Corregir una fila a la vez: la guardada lleva su ID nuevo y las demás siguen como estaban.
    const step1 = stored.map((r, i) => (i === 0 ? { ...r, milestoneId: 'H-01' } : r));
    expect(updateMilestones(step1).ok).toBe(true);
    const step2 = (repo.get('P-001')?.milestones ?? []).map((r, i) =>
      i === 1 ? { ...r, milestoneId: 'H-02' } : r,
    );
    expect(updateMilestones(step2).ok).toBe(true);

    // Una fila que cambia sigue sujeta a la regla: no puede repetir el ID de otra.
    const step3 = (repo.get('P-001')?.milestones ?? []).map((r, i) =>
      i === 0 ? { ...r, milestoneId: 'h-02' } : r,
    );
    expect(idIssues(updateMilestones(step3))).toEqual([
      {
        field: 'milestones[0].milestoneId',
        message: 'Hitos, fila 1 — ID hito: el ID H-02 ya está en otra fila.',
      },
    ]);
    // Y una fila nueva sin ID tampoco pasa.
    const step4 = [...(repo.get('P-001')?.milestones ?? []), { ...m, milestoneId: null }];
    expect(idIssues(updateMilestones(step4))).toEqual([
      { field: 'milestones[5].milestoneId', message: 'Hitos, fila 6 — ID hito: el ID es obligatorio.' },
    ]);
  });
});

describe('projects.update — guardar → recalcular → instantánea → publicar', () => {
  it('guarda la sección, borra su borrador, guarda la instantánea y publica', () => {
    created();
    repo.saveDraft(draftKey('P-001', 'classification'), { businessImpact: 4 });

    const result = service.update('P-001', 'classification', COPY.data.classification);

    expect(result.ok && result.value.classification).toEqual(COPY.data.classification);
    expect(repo.getDraft(draftKey('P-001', 'classification'))).toBeNull();
    expect(readCopy('P-001').data.classification).toEqual(COPY.data.classification);
  });

  it('con la clasificación completa, la instantánea guarda los parámetros y el nivel', () => {
    created();
    const team: TeamParams = { ...ANNEX_A_PARAMS, budgetRanges: [40000, 120000, 400000, 1500000] };
    teamParams = { params: team, source: 'equipo', notice: null };

    service.update('P-001', 'classification', COPY.data.classification);

    expect(repo.get('P-001')?.paramsSnapshot).toEqual(team);
    expect(repo.get('P-001')?.lastLevel).toBe('Estratégico');
    expect(readCopy('P-001').paramsUsed).toEqual(team);
  });

  it('sin carpeta del equipo: guarda y queda «Pendiente de publicar»', () => {
    created();
    teamFolder = null;

    const result = service.update('P-001', 'general', { ...GENERAL, statusComment: 'nuevo' });

    expect(result.ok && result.value.publicationStatus).toBe('Pendiente de publicar');
    expect(repo.get('P-001')?.general.statusComment).toBe('nuevo');
  });

  it('si armar la copia falla, el cambio queda guardado y «Pendiente de publicar» (no «Publicado» con copia vieja)', () => {
    created();
    const failing = createProjectService({
      repo,
      ids: createIdService({ repo, readCopies: () => readPublishedIds(team) }),
      publisher: createPublisher({
        repo,
        destination: () => ({ teamFolder: team, subfolder: 'ana' }),
        now: () => NOW,
        buildCopy: () => {
          throw new Error('fallo al armar');
        },
      }),
      teamParams: () => teamParams,
      author: 'ana.perez',
      today: () => clock,
    });

    const result = failing.update('P-001', 'general', { ...GENERAL, statusComment: 'nuevo' });

    expect(result.ok && result.value.publicationStatus).toBe('Pendiente de publicar');
    expect(repo.get('P-001')?.general.statusComment).toBe('nuevo');
  });

  it('un proyecto que no existe → NotFound', () => {
    expect(service.update('P-404', 'general', GENERAL)).toEqual({ ok: false, code: 'NotFound' });
  });

  it('una sección desconocida → Validation', () => {
    created();
    expect(service.update('P-001', 'otra' as never, [])).toEqual({
      ok: false,
      code: 'Validation',
      issues: [{ field: 'otra', message: 'La sección «otra» no existe.' }],
    });
  });
});

describe('projects.get — avisos (CA-27, CA-28)', () => {
  it('CA-27: si los parámetros del equipo cambian el nivel, el proyecto lo avisa al abrirse', () => {
    created();
    service.update('P-001', 'classification', {
      factors: {
        businessImpact: 3,
        techComplexity: 3,
        implementationComplexity: 3,
        dependencies: 3,
        operationalCriticality: 3,
        areasInvolved: 3,
        vendorCount: 3,
        residualRisk: 3,
      },
      techChecklist: null,
      techForced: true,
      anchors: { cyber: 1, ot: 1, regulatory: 1, continuity: 1 },
    });
    expect(repo.get('P-001')?.lastLevel).toBe('Estándar');
    teamParams = {
      params: {
        weights: {
          businessImpact: 5,
          budget: 30,
          techComplexity: 5,
          duration: 30,
          implementationComplexity: 5,
          dependencies: 5,
          operationalCriticality: 5,
          areasInvolved: 5,
          vendorCount: 5,
          residualRisk: 5,
        },
        budgetRanges: [1, 2, 3, 4],
        durationRanges: [0.1, 0.2, 0.3, 0.4],
      },
      source: 'equipo',
      notice: null,
    };

    expect(service.get('P-001')?.notices).toEqual([
      'El nivel pasó de Estándar a Estratégico por cambio de parámetros',
    ]);
  });

  it('CA-28: con los valores por defecto, el aviso de origen va en los avisos', () => {
    created();
    teamParams = {
      params: ANNEX_A_PARAMS,
      source: DEFAULT_SOURCE,
      notice: 'Se usan los valores por defecto.',
    };

    expect(service.get('P-001')?.notices).toEqual(['Se usan los valores por defecto.']);
  });
});

describe('projects.list', () => {
  it('resumen por proyecto: ID, nombre, nivel, salud, estado y publicación', () => {
    created('P-001');
    created('P-002', { ...GENERAL, name: 'Otro', status: 'En pausa' });

    expect(service.list()).toEqual([
      {
        id: 'P-001',
        name: GENERAL.name,
        level: 'Sin clasificar',
        health: 'Saludable',
        healthCause: null,
        projectType: GENERAL.projectType,
        status: 'Activo',
        publicationStatus: 'Publicado',
        lastPublishedAt: NOW,
      },
      {
        id: 'P-002',
        name: 'Otro',
        level: 'Sin clasificar',
        health: 'Saludable',
        healthCause: null,
        projectType: GENERAL.projectType,
        status: 'En pausa',
        publicationStatus: 'Publicado',
        lastPublishedAt: NOW,
      },
    ]);
  });

  it('T022: un proyecto que no está Saludable trae la señal que lo causa, con su texto corto', () => {
    created('P-001', { ...GENERAL, approvedBudgetUsd: 100_000, executedBudgetUsd: 60_000 });
    // El % de referencia ya no se captura al crear: viene de un dato anterior (copia v1 o importación).
    const stored = repo.get('P-001');
    if (stored === null) throw new Error('no se guardó');
    repo.updateSection('P-001', 'general', { ...stored.general, scheduleProgressPct: 10 });

    expect(service.list()[0]).toMatchObject({
      health: 'Crítico',
      healthCause: { signal: 'Presupuesto', reason: expect.stringContaining('50,0') as unknown },
    });
  });
});

describe('projects.reassignId (CA-26, nota T013→T018)', () => {
  function luisPublishes(id: string) {
    mkdirSync(path.join(team, 'luis', 'pmo-proyecto'), { recursive: true });
    writeFileSync(
      path.join(team, 'luis', 'pmo-proyecto', `${id}.json`),
      JSON.stringify({ ...COPY, meta: { ...COPY.meta, projectId: id, author: 'luis.mora' } }),
    );
  }

  it('con la transferencia dañada reasigna igual y la copia queda pendiente, sin error ni ID a medias', () => {
    created('P-001');
    luisPublishes('P-001');
    db.prepare('INSERT INTO transfer (project_id, document, updated_at) VALUES (?, ?, ?)').run(
      'P-001',
      'basura',
      NOW,
    );

    expect(service.reassignId('P-001', 'P-002')).toEqual({ ok: true, value: null });
    expect(repo.listIds()).toEqual(['P-002']);
    expect(repo.getIgnoringTransfer('P-002')?.publicationStatus).toBe('Pendiente de publicar');
  });

  it('CA-26: con un choque que incluye mi copia, reasigna, borra mi copia vieja y publica la nueva', () => {
    created('P-001');
    luisPublishes('P-001');

    expect(service.reassignId('P-001', 'P-002')).toEqual({ ok: true, value: null });
    expect(repo.listIds()).toEqual(['P-002']);
    expect(existsSync(path.join(copiesDir(), 'P-001.json'))).toBe(false);
    expect(readCopy('P-002').meta.projectId).toBe('P-002');
    expect(repo.get('P-002')?.publicationStatus).toBe('Publicado');
    expect(existsSync(path.join(team, 'luis', 'pmo-proyecto', 'P-001.json'))).toBe(true);
  });

  it('un choque entre copias de otras personas no deja reasignar mi proyecto publicado', () => {
    created('P-001');
    rmSync(path.join(copiesDir(), 'P-001.json'));
    luisPublishes('P-001');
    mkdirSync(path.join(team, 'eva', 'pmo-proyecto'), { recursive: true });
    writeFileSync(
      path.join(team, 'eva', 'pmo-proyecto', 'P-001.json'),
      JSON.stringify({ ...COPY, meta: { ...COPY.meta, projectId: 'P-001', author: 'eva.rios' } }),
    );

    expect(service.reassignId('P-001', 'P-002')).toEqual({ ok: false, code: 'NotOwnConflict' });
    expect(repo.listIds()).toEqual(['P-001']);
  });

  it('si no se puede borrar mi copia vieja, no se reasigna: CannotWrite y el ID sigue igual', () => {
    created('P-001');
    luisPublishes('P-001');
    const real = createPublisher({
      repo,
      destination: () => ({ teamFolder: team, subfolder: 'ana' }),
      now: () => NOW,
      buildCopy: makeBuildCopy({
        currentParams: () => ANNEX_A_PARAMS,
        author: 'ana.perez',
        appVersion: '0.1.0',
        now: () => NOW,
        today: () => clock,
      }),
    });
    const locked = createProjectService({
      repo,
      ids: createIdService({ repo, readCopies: () => readPublishedIds(team) }),
      publisher: { ...real, unpublish: () => false },
      teamParams: () => teamParams,
      author: 'ana.perez',
      today: () => clock,
    });

    expect(locked.reassignId('P-001', 'P-002')).toEqual({ ok: false, code: 'CannotWrite' });
    expect(repo.listIds()).toEqual(['P-001']);
    expect(repo.get('P-001')?.publicationStatus).toBe('Publicado');
    expect(readCopy('P-001').meta.projectId).toBe('P-001');
    expect(existsSync(path.join(copiesDir(), 'P-002.json'))).toBe(false);
  });

  it('hallazgo (a): mi proyecto ya publicado y una sola copia, de otra persona, en mi sitio: se reasigna', () => {
    // Mi copia ya no está (OneDrive trajo la de luis.mora al mismo sitio): solo queda la suya, con mi ID.
    created('P-001');
    expect(repo.get('P-001')?.lastPublishedAt).not.toBeNull();
    const theirs = JSON.stringify({
      ...COPY,
      meta: { ...COPY.meta, projectId: 'P-001', author: 'luis.mora' },
    });
    writeFileSync(path.join(copiesDir(), 'P-001.json'), theirs);
    const withAuthor = createProjectService({
      repo,
      ids: createIdService({ repo, readCopies: () => readPublishedIds(team), author: 'ana.perez' }),
      publisher: createPublisher({
        repo,
        destination: () => ({ teamFolder: team, subfolder: 'ana' }),
        now: () => NOW,
        author: 'ana.perez',
        buildCopy: makeBuildCopy({
          currentParams: () => ANNEX_A_PARAMS,
          author: 'ana.perez',
          appVersion: '0.1.0',
          now: () => NOW,
          today: () => clock,
        }),
      }),
      teamParams: () => teamParams,
      author: 'ana.perez',
      today: () => clock,
    });

    expect(withAuthor.reassignId('P-001', 'P-002')).toEqual({ ok: true, value: null });
    expect(repo.listIds()).toEqual(['P-002']);
    expect(readFileSync(path.join(copiesDir(), 'P-001.json'), 'utf8')).toBe(theirs);
    expect(readCopy('P-002').meta.author).toBe('ana.perez');
  });

  it('sin choque → NoConflict', () => {
    created('P-001');
    expect(service.reassignId('P-001', 'P-002')).toEqual({ ok: false, code: 'NoConflict' });
  });
});

describe('service.refresh — expuesto para la importación (T215)', () => {
  it('AC9, AC13: recalcula, guarda la instantánea, deja «Pendiente» y publica la copia con lo que hay en la base', () => {
    // Lo escribe la importación directo en la base (sin pasar por update): refresh lo recalcula y lo publica.
    repo.writeImport([
      { kind: 'create', id: 'P-001', data: { ...COPY.data, transfer: null, plant: null, general: GENERAL } },
    ]);
    expect(repo.get('P-001')?.paramsSnapshot).toBeNull();
    const states: string[] = [];
    const setPublication = repo.setPublication.bind(repo);
    repo.setPublication = (id, status, at) => {
      states.push(status);
      return setPublication(id, status, at);
    };

    const refreshed = service.refresh('P-001');

    if (!refreshed.ok) throw new Error(JSON.stringify(refreshed));
    expect(states).toEqual(['Pendiente de publicar', 'Publicado']);
    expect(refreshed.value.publicationStatus).toBe('Publicado');
    expect(refreshed.value.paramsSnapshot).toEqual(ANNEX_A_PARAMS);
    expect(refreshed.value.lastLevel).toBe('Estratégico');
    expect(refreshed.value.computed.classification.kind).toBe('classified');
    const copy = readCopy('P-001');
    expect(publishedCopyV2Schema.safeParse(copy).success).toBe(true);
    expect(copy.data.raid).toEqual(COPY.data.raid);
    expect(copy.computed).toEqual(COPY.computed);
  });

  it('AC9: sin carpeta del equipo deja «Pendiente de publicar» y no escribe copia', () => {
    repo.writeImport([
      { kind: 'create', id: 'P-001', data: { ...COPY.data, transfer: null, plant: null, general: GENERAL } },
    ]);
    teamFolder = null;
    const refreshed = service.refresh('P-001');
    if (!refreshed.ok) throw new Error(JSON.stringify(refreshed));
    expect(refreshed.value.publicationStatus).toBe('Pendiente de publicar');
    expect(existsSync(path.join(copiesDir(), 'P-001.json'))).toBe(false);
  });

  it('un proyecto que no existe → NotFound', () => {
    expect(service.refresh('P-404')).toEqual({ ok: false, code: 'NotFound' });
  });
});

// T323/T324 (pmo-cronograma): los hitos y el % vigentes salen del cronograma; sin tareas valen los capturados a mano
// («referencia»). CR-12, CR-13, CR-15, CR-16, CR-17, CR-19, CR-43; D-6 (borradores viejos).
describe('hitos y % de avance vigentes (T323, T324)', () => {
  const GOOD_BUDGET = { ...GENERAL, approvedBudgetUsd: 1000 };
  const dated = (id: string, over: Partial<Task> = {}): Task =>
    task({ id, plannedStart: '2027-02-01', plannedEnd: '2027-02-10', ...over });
  const setReference = (id: string, pct: number | null, milestones = COPY.data.milestones.slice(0, 3)) => {
    const stored = repo.get(id);
    if (stored === null) throw new Error('no existe');
    repo.updateSection(id, 'general', { ...stored.general, scheduleProgressPct: pct });
    repo.updateSection(id, 'milestones', milestones);
  };
  const setSchedule = (tasks: Task[], over = {}) => {
    const result = service.update('P-001', 'schedule', schedule(tasks, over));
    if (!result.ok) throw new Error(JSON.stringify(result));
  };
  const computedOf = () => {
    const view = service.get('P-001');
    if (view === null) throw new Error('no existe');
    return view.computed;
  };
  const signal = (name: string) => computedOf().health.signals.find((x) => x.name === name);

  it('CR-12: duración 1 al 100 % y duración 7 al 0 % dan 12,5 exacto, y con 24,6 % ejecutado el presupuesto es Atención', () => {
    created('P-001', { ...GOOD_BUDGET, executedBudgetUsd: 246 });
    setSchedule([
      dated('A', { durationDays: 1, progressPct: 100 }),
      dated('B', { durationDays: 7, progressPct: 0 }),
    ]);

    expect(computedOf().vigentes.progressPct).toBe(12.5);
    expect(signal('Presupuesto')).toMatchObject({ status: 'Atención' });
    expect(signal('Presupuesto')).toMatchObject({
      reason: expect.stringContaining('12,1 puntos') as unknown,
    });
  });

  it('CR-13: los hitos vigentes son las tareas «hito», con su ID, nombre, responsable y fecha, marcados del cronograma', () => {
    created();
    setReference('P-001', 40);
    setSchedule([
      dated('H-1', { isMilestone: true, activity: 'Arranque', owner: 'Ana Pérez', plannedEnd: '2027-02-20' }),
      dated('T-1'),
      dated('H-2', { isMilestone: true, activity: 'Cierre', plannedEnd: '2027-03-30' }),
      dated('T-2'),
      dated('T-3'),
    ]);

    const { milestones, milestonesSource } = computedOf().vigentes;
    expect(milestonesSource).toBe('cronograma');
    expect(milestones.map((m) => [m.milestoneId, m.name, m.owner, m.date, m.source])).toEqual([
      ['H-1', 'Arranque', 'Ana Pérez', '2027-02-20', 'cronograma'],
      ['H-2', 'Cierre', null, '2027-03-30', 'cronograma'],
    ]);
  });

  it('CR-15: con el reloj al 10 de marzo, un hito vencido al 50 % es Atención y no Crítico; al 100 % no cuenta; En curso es Saludable', () => {
    clock = '2027-03-10';
    created();
    setSchedule([dated('H-1', { isMilestone: true, plannedEnd: '2027-03-05', progressPct: 50 })]);
    expect(computedOf().vigentes.milestones[0]).toMatchObject({ status: 'Atención' });
    expect(signal('Hitos')).toMatchObject({ status: 'Atención' });

    setSchedule([dated('H-1', { isMilestone: true, plannedEnd: '2027-03-05', progressPct: 100 })]);
    expect(computedOf().vigentes.milestones[0]).toMatchObject({ status: 'Completado' });
    expect(signal('Hitos')).toMatchObject({ status: 'Saludable' });

    setSchedule([
      dated('H-1', {
        isMilestone: true,
        plannedStart: '2027-03-08',
        plannedEnd: '2027-03-20',
        progressPct: 20,
      }),
    ]);
    expect(computedOf().vigentes.milestones[0]).toMatchObject({ status: 'Saludable' });
  });

  it('CR-16: con 50 % ejecutado y una tarea al 30 %, el % vigente es 30 y el presupuesto es Atención (20 puntos)', () => {
    created('P-001', { ...GOOD_BUDGET, executedBudgetUsd: 500 });
    setReference('P-001', 90); // la referencia no entra en el cálculo cuando hay tareas
    setSchedule([dated('A', { durationDays: 5, progressPct: 30 })]);

    expect(computedOf().vigentes).toMatchObject({ progressPct: 30, progressSource: 'cronograma' });
    expect(signal('Presupuesto')).toMatchObject({
      status: 'Atención',
      reason: expect.stringContaining('20,0 puntos') as unknown,
    });
  });

  it('CR-17: sin tareas se usa el % de referencia (40 %: 10 puntos, sin Atención); sin referencia, «falta el cronograma»', () => {
    created('P-001', { ...GOOD_BUDGET, executedBudgetUsd: 500 });
    setReference('P-001', 40);

    expect(computedOf().vigentes).toMatchObject({ progressPct: 40, progressSource: 'referencia' });
    expect(signal('Presupuesto')).toMatchObject({
      status: 'Saludable',
      reason: expect.stringContaining('10,0 puntos') as unknown,
    });

    setReference('P-001', null);
    expect(computedOf().vigentes).toMatchObject({ progressPct: null, progressSource: null });
    expect(signal('Presupuesto')).toMatchObject({
      computed: false,
      reason: 'no calculada: falta el cronograma',
    });
  });

  it('CR-19: al agregar la primera tarea, los hitos y el % salen solo del cronograma y la referencia se conserva sin entrar en nada', () => {
    created('P-001', { ...GOOD_BUDGET, executedBudgetUsd: 500 });
    setReference('P-001', 40);
    const reference = repo.get('P-001');
    expect(computedOf().vigentes.milestonesSource).toBe('referencia');

    setSchedule([dated('A', { durationDays: 2, progressPct: 10 })]);

    const after = computedOf().vigentes;
    expect(after).toMatchObject({
      progressPct: 10,
      progressSource: 'cronograma',
      milestonesSource: 'cronograma',
    });
    expect(after.milestones).toEqual([]);
    // La referencia sigue guardada, igual que antes.
    expect(repo.get('P-001')?.milestones).toEqual(reference?.milestones);
    expect(repo.get('P-001')?.general.scheduleProgressPct).toBe(40);
    expect(signal('Presupuesto')).toMatchObject({
      reason: expect.stringContaining('40,0 puntos') as unknown,
    });
  });

  it('referencia: crear un proyecto no captura el % de avance, aunque el formulario lo traiga', () => {
    const view = created('P-001', { ...GENERAL, scheduleProgressPct: 55 });
    expect(view.general.scheduleProgressPct).toBeNull();
  });

  it('referencia: guardar los datos generales conserva el % de referencia guardado, aunque el valor llegue distinto', () => {
    created();
    setReference('P-001', 40);

    const result = service.update('P-001', 'general', {
      ...GENERAL,
      name: 'Otro nombre',
      scheduleProgressPct: 99,
    });

    if (!result.ok) throw new Error(JSON.stringify(result));
    expect(result.value.general).toMatchObject({ name: 'Otro nombre', scheduleProgressPct: 40 });
  });

  it('referencia: los hitos a mano no se guardan por la vía normal; lo dice la app en español y no escribe', () => {
    created();
    setReference('P-001', 40);
    const before = repo.get('P-001');

    const result = service.update('P-001', 'milestones', COPY.data.milestones);

    expect(result).toEqual({
      ok: false,
      code: 'Validation',
      issues: [
        {
          field: 'milestones',
          message:
            'Los hitos se calculan con base en el cronograma; los capturados a mano quedan como referencia.',
        },
      ],
    });
    expect(repo.get('P-001')).toEqual(before);
  });

  it('referencia (D-6): un borrador viejo de hitos o de % aún se puede guardar, y guardar lo consume', () => {
    created();
    setReference('P-001', 40);
    repo.saveDraft(draftKey('P-001', 'milestones'), { rows: [] });
    repo.saveDraft(draftKey('P-001', 'general'), { scheduleProgressPct: 70 });

    expect(service.update('P-001', 'milestones', COPY.data.milestones.slice(0, 1)).ok).toBe(true);
    const general = service.update('P-001', 'general', { ...GENERAL, scheduleProgressPct: 70 });

    if (!general.ok) throw new Error(JSON.stringify(general));
    expect(general.value.general.scheduleProgressPct).toBe(70);
    expect(repo.get('P-001')?.milestones).toHaveLength(1);
    expect(repo.getDraft(draftKey('P-001', 'milestones'))).toBeNull();
    // Sin borrador otra vez, queda cerrado.
    expect(service.update('P-001', 'milestones', COPY.data.milestones).ok).toBe(false);
  });

  it('D-6: un borrador de «general» sin el campo de % no deja escribir el % a mano', () => {
    created();
    setReference('P-001', 40);
    repo.saveDraft(draftKey('P-001', 'general'), { name: 'otro' });

    const result = service.update('P-001', 'general', { ...GENERAL, scheduleProgressPct: 99 });

    if (!result.ok) throw new Error(JSON.stringify(result));
    expect(result.value.general.scheduleProgressPct).toBe(40);
  });

  it('CR-15/CR-47: la salud usa «hoy», no la fecha de corte; y los hitos de referencia sin cronograma mueven Hitos', () => {
    clock = '2027-03-10';
    created();
    setSchedule([dated('H-1', { isMilestone: true, plannedEnd: '2027-03-05', progressPct: 50 })], {
      cutoffDate: '2027-03-01',
    });
    // Con el corte (1 de marzo) el hito no estaría vencido; con hoy (10 de marzo) sí.
    expect(computedOf().vigentes.milestones[0]).toMatchObject({ status: 'Atención' });
    expect(signal('Hitos')).toMatchObject({ status: 'Atención' });

    created('P-002');
    setReference('P-002', null, [
      { ...COPY.data.milestones[0], date: '2027-03-01', status: 'En curso' } as never,
    ]);
    const view = service.get('P-002');
    expect(view?.computed.vigentes.milestonesSource).toBe('referencia');
    expect(view?.computed.health.signals.find((x) => x.name === 'Hitos')).not.toMatchObject({
      status: 'Saludable',
    });
  });

  it('CR-43: un proyecto cerrado acepta su cronograma y sigue cerrado', () => {
    created('P-001', { ...GOOD_BUDGET, status: 'Cerrado' });

    setSchedule([dated('A', { progressPct: 100 })]);

    expect(repo.get('P-001')?.general.status).toBe('Cerrado');
    expect(repo.get('P-001')?.schedule.tasks).toHaveLength(1);
  });

  it('el cronograma guardado se publica en la copia v6 con lo vigente calculado', () => {
    created('P-001', { ...GOOD_BUDGET, executedBudgetUsd: 500 });
    setSchedule([dated('A', { durationDays: 4, progressPct: 25 })], { cutoffDate: '2027-02-15' });

    const copy = readCopy('P-001');

    expect(copy.data.schedule.tasks.map((t) => t.id)).toEqual(['A']);
    expect(copy.data.schedule.cutoffDate).toBe('2027-02-15');
    expect(copy.computed).toMatchObject({
      scheduleProgressPct: 25,
      progressSource: 'cronograma',
      milestonesSource: 'cronograma',
    });
    expect(publishedCopyV6Schema.safeParse(copy).success).toBe(true);
  });

  it('un cronograma con errores no se guarda y no cambia nada', () => {
    created();
    const before = repo.get('P-001');

    const result = service.update('P-001', 'schedule', schedule([dated('A'), dated('a')]));

    expect(result.ok).toBe(false);
    expect(repo.get('P-001')).toEqual(before);
  });
});

describe('projects.update — transferencia y cierre (T417, CT-27, CT-29)', () => {
  const valid = (): TransferData => newTransfer();
  const rowsOf = () => db.prepare('SELECT count(*) AS n FROM transfer').get();
  const issuesOf = (result: ReturnType<ProjectService['update']>) => {
    if (result.ok || result.code !== 'Validation')
      throw new Error(`se esperaba Validation: ${JSON.stringify(result)}`);
    return result.issues;
  };

  it('guarda un documento válido, descarta su borrador y devuelve el proyecto con la transferencia', () => {
    created();
    repo.saveDraft(draftKey('P-001', 'transfer'), { rows: 1 });

    const result = service.update('P-001', 'transfer', valid());

    expect(result.ok).toBe(true);
    expect(repo.get('P-001')?.transfer).toEqual(valid());
    expect(repo.getDraft(draftKey('P-001', 'transfer'))).toBeNull();
    if (result.ok) expect(result.value.transfer).toEqual(valid());
  });

  it('CT-29: un contrato que termina antes de empezar ⇒ Validation con el texto de T409, y no se escribe nada', () => {
    created();
    const t = valid();
    const first = t.contracts[0];
    if (first === undefined) throw new Error('la plantilla trae contratos');
    first.start = '2027-02-01';
    first.end = '2027-01-10';
    repo.saveDraft(draftKey('P-001', 'transfer'), { rows: 1 });

    const issues = issuesOf(service.update('P-001', 'transfer', t));

    expect(issues).toContainEqual({
      field: 'transfer.contracts[0].end',
      message: 'El fin (2027-01-10) es anterior al inicio. Corrija una de las dos fechas.',
    });
    expect(rowsOf()).toEqual({ n: 0 });
    expect(repo.getDraft(draftKey('P-001', 'transfer'))).toEqual({ rows: 1 });
  });

  it('una fecha que no existe, un 101 % y un texto de 2 001 caracteres también se dicen en español', () => {
    created();
    const t = valid();
    const point = t.points[0];
    if (point === undefined) throw new Error('la plantilla trae puntos');
    point.date = '2027-02-30';
    point.text = 'x'.repeat(2001);
    t.indicators.availabilityPct = 101;

    const messages = issuesOf(service.update('P-001', 'transfer', t)).map((i) => i.message);

    expect(messages).toContain('La fecha 2027-02-30 no es válida. Use el formato AAAA-MM-DD.');
    expect(messages.some((m) => m.includes('demasiado largo'))).toBe(true);
    expect(messages).toContain('La disponibilidad debe estar entre 0 y 100.');
    expect(rowsOf()).toEqual({ n: 0 });
  });

  it('CT-27: 5 firmas, un campo desconocido, un tipo equivocado o null ⇒ Validation, y no se escribe nada', () => {
    created();
    const cases: unknown[] = [
      { ...valid(), signatures: valid().signatures.slice(0, 5) },
      { ...valid(), extra: 1 },
      { ...valid(), points: 'no es una lista' },
      { ...valid(), counters: { ...valid().counters, point: 3 } },
      null,
      'texto',
    ];
    for (const bad of cases) {
      const issues = issuesOf(service.update('P-001', 'transfer', bad));
      expect(issues.length).toBeGreaterThan(0);
      for (const issue of issues) {
        expect(issue.field.startsWith('transfer')).toBe(true);
        expect(issue.message).not.toMatch(/zod|Expected|Invalid input|undefined/i);
      }
    }
    expect(rowsOf()).toEqual({ n: 0 });
  });

  it('un proyecto que no existe → NotFound', () => {
    expect(service.update('P-404', 'transfer', valid())).toEqual({ ok: false, code: 'NotFound' });
  });

  it('un documento dañado en la base: el proyecto se lista, abrirlo dice TransferUnreadable y guardar uno nuevo lo repara', () => {
    created();
    db.prepare('INSERT INTO transfer (project_id, document, updated_at) VALUES (?, ?, ?)').run(
      'P-001',
      'basura',
      NOW,
    );

    expect(service.list().map((p) => p.id)).toEqual(['P-001']);
    expect(() => service.get('P-001')).toThrow(TransferUnreadableError);
    // Otra sección no se edita a ciegas sobre un proyecto cuya transferencia no se pudo leer.
    const raidBefore = repo.getIgnoringTransfer('P-001')?.raid;
    expect(() => service.update('P-001', 'raid', COPY.data.raid)).toThrow(TransferUnreadableError);
    expect(repo.getIgnoringTransfer('P-001')?.raid).toEqual(raidBefore);
    expect(raidBefore).not.toEqual(COPY.data.raid);
    // ...y el documento dañado sigue intacto (no se tocó la base).
    expect(db.prepare('SELECT document FROM transfer WHERE project_id = ?').get('P-001')).toEqual({
      document: 'basura',
    });

    const repaired = service.update('P-001', 'transfer', valid());
    expect(repaired.ok).toBe(true);
    expect(service.get('P-001')?.transfer).toEqual(valid());
  });
});

describe('projects.update — tamaño del documento de transferencia (revisión de seguridad T417)', () => {
  it('un documento de más de 3 MiB no se guarda: lo diría luego la copia (tope de 5 MiB) y quedaría sin respaldo', () => {
    created();
    const t = newTransfer();
    const point = t.points[0];
    if (point === undefined) throw new Error('la plantilla trae puntos');
    // 400 puntos de 9 000 caracteres de notas (≈ 3,6 MB): cada texto cumple su tope, el conjunto no.
    t.points = Array.from({ length: 400 }, (_, i) => ({
      ...point,
      pointId: `T-${String(i + 1).padStart(3, '0')}`,
      notes: 'x'.repeat(4900),
      evidence: 'y'.repeat(1900),
      text: 'z'.repeat(1900),
    }));
    t.counters.point = 401;

    const result = service.update('P-001', 'transfer', t);

    expect(result.ok).toBe(false);
    if (!result.ok && result.code === 'Validation')
      expect(result.issues[0]?.message).toMatch(/demasiado grande/);
    expect(db.prepare('SELECT count(*) AS n FROM transfer').get()).toEqual({ n: 0 });
  });

  it('el tope cuenta bytes: textos acentuados que no llegan a 3 Mi caracteres pero sí a 3 MiB no se guardan', () => {
    created();
    const t = newTransfer();
    const point = t.points[0];
    if (point === undefined) throw new Error('la plantilla trae puntos');
    // 300 puntos × 8 700 caracteres de 2 bytes ≈ 2,6 M caracteres (< 3 Mi) y ≈ 5,2 MB.
    t.points = Array.from({ length: 300 }, (_, i) => ({
      ...point,
      pointId: `T-${String(i + 1).padStart(3, '0')}`,
      notes: 'é'.repeat(4900),
      evidence: 'é'.repeat(1900),
      text: 'é'.repeat(1900),
    }));
    t.counters.point = 301;

    const result = service.update('P-001', 'transfer', t);

    expect(result.ok).toBe(false);
    if (!result.ok && result.code === 'Validation')
      expect(result.issues[0]?.message).toMatch(/demasiado grande/);
  });
});

describe('modo sin cronograma (S7 de la 1.2, CA-12)', () => {
  const SIN = { scheduleMode: 'sin', actualStartDate: '2027-01-10', actualEndDate: '2027-06-30' } as const;

  it('crear con «sin» guarda el modo y las fechas; sin indicarlo, el proyecto nace «con»', () => {
    const sin = created('P-001', { ...GENERAL, ...SIN });
    expect(sin.general).toMatchObject(SIN);
    const con = created('P-002', { ...GENERAL, scheduleMode: undefined });
    expect(con.general).toMatchObject({ scheduleMode: 'con', actualStartDate: null, actualEndDate: null });
  });

  it('el modo y las fechas viven al cerrar y reabrir, y viajan en la copia publicada', () => {
    created('P-001', { ...GENERAL, ...SIN });
    db.close();
    open();
    expect(service.get('P-001')?.general).toMatchObject(SIN);
    expect(readCopy('P-001').data.general).toMatchObject(SIN);
  });

  it('en modo «sin» los hitos se capturan a mano y se guardan', () => {
    created('P-001', { ...GENERAL, scheduleMode: 'sin' });
    const result = service.update('P-001', 'milestones', COPY.data.milestones.slice(0, 2));
    if (!result.ok) throw new Error(JSON.stringify(result));
    expect(repo.get('P-001')?.milestones).toHaveLength(2);
    // Y se pueden borrar.
    expect(service.update('P-001', 'milestones', []).ok).toBe(true);
    expect(repo.get('P-001')?.milestones).toHaveLength(0);
  });

  it('en modo «con» los hitos a mano siguen siendo de referencia (no se guardan)', () => {
    created('P-001');
    const result = service.update('P-001', 'milestones', COPY.data.milestones.slice(0, 2));
    expect(result).toMatchObject({ ok: false, code: 'Validation' });
  });

  it('activar el cronograma (cambiar a «con») conserva los hitos y las fechas reales capturados', () => {
    created('P-001', { ...GENERAL, ...SIN });
    service.update('P-001', 'milestones', COPY.data.milestones.slice(0, 2));
    const back = service.update('P-001', 'general', { ...GENERAL, ...SIN, scheduleMode: 'con' });
    if (!back.ok) throw new Error(JSON.stringify(back));
    expect(back.value.general).toMatchObject({ scheduleMode: 'con', actualStartDate: '2027-01-10' });
    expect(repo.get('P-001')?.milestones).toHaveLength(2);
  });

  it('los KPIs y la salud se calculan igual con un proyecto «sin» cronograma (usa los hitos a mano)', () => {
    created('P-001', { ...GENERAL, scheduleMode: 'sin' });
    const result = service.update('P-001', 'milestones', COPY.data.milestones.slice(0, 2));
    if (!result.ok) throw new Error(JSON.stringify(result));
    expect(result.value.computed.vigentes.milestonesSource).toBe('referencia');
    // Los dos a mano y el sintético «Fin planificado del proyecto» (CA-19), si el proyecto tiene fin planificado.
    const ids = result.value.computed.vigentes.milestones.map((m) => m.milestoneId);
    expect(ids).toHaveLength(GENERAL.plannedEndDate === null ? 2 : 3);
    if (GENERAL.plannedEndDate !== null) expect(ids[2]).toBe('FIN-PLAN');
    expect(result.value.computed.health.status).toBeDefined();
  });
});

describe('macro-tareas del cronograma (T518, CA-10, S11)', () => {
  const MACRO = ['M-1', 'M-2', 'M-3', 'M-4'];

  it('un proyecto nuevo con cronograma nace con las 4 macro, sin fechas, y se publican en la copia', () => {
    const project = createdWithMacro('P-001', { ...GENERAL, scheduleMode: 'con' });
    expect(project.schedule.tasks.map((t) => t.id)).toEqual(MACRO);
    expect(project.schedule.tasks.every((t) => t.plannedStart === null && t.plannedEnd === null)).toBe(true);
    expect(service.get('P-001')?.schedule.tasks).toHaveLength(4);
    expect(readCopy('P-001').data.schedule?.tasks.map((t) => t.id)).toEqual(MACRO);
  });

  it('sin indicar el modo también nace con las macro; los KPIs vigentes no fallan sin fechas', () => {
    const project = createdWithMacro('P-001', { ...GENERAL, scheduleMode: undefined });
    expect(project.schedule.tasks).toHaveLength(4);
    expect(service.list()).toHaveLength(1);
  });

  it('en modo «sin cronograma» no se siembra ninguna tarea', () => {
    const project = createdWithMacro('P-001', { ...GENERAL, scheduleMode: 'sin' });
    expect(project.schedule.tasks).toEqual([]);
  });

  it('no toca proyectos existentes: guardar su cronograma vacío o importar reemplaza como siempre', () => {
    createdWithMacro('P-001');
    const replaced = service.update('P-001', 'schedule', schedule([]));
    expect(replaced.ok).toBe(true);
    expect(service.get('P-001')?.schedule.tasks).toEqual([]);
  });
});
