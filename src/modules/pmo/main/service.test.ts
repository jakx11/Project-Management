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
import { createIdService, readPublishedIds } from './ids';
import { DEFAULT_SOURCE, type TeamParamsRead } from './params';
import { publishedCopyV1Schema, type PublishedCopyV1 } from './published-copy';
import { createPublisher } from './publisher';
import { createProjectRepository, draftKey, type ProjectRepository } from './repository';
import { pmoMigrations } from './schema';
import { createProjectService, makeBuildCopy, type ProjectService } from './service';

const ROOT = path.resolve(__dirname, '../../../..');
// La copia de ejemplo es vieja (sin lista de verificación): al leerla con el esquema, el valor manual queda «forzado».
const COPY: PublishedCopyV1 = publishedCopyV1Schema.parse(
  JSON.parse(
    readFileSync(path.join(ROOT, 'fixtures/copia-publicada-v1/ana/pmo-proyecto/P-001.json'), 'utf8'),
  ),
);
const GENERAL: GeneralData = COPY.data.general;
const NOW = '2027-03-01T10:00:00.000Z';
const TODAY = '2027-03-01';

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
  JSON.parse(readFileSync(path.join(copiesDir(), `${id}.json`), 'utf8')) as PublishedCopyV1;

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
      today: () => TODAY,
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
    today: () => TODAY,
  });
}

beforeEach(() => {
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

const created = (id = 'P-001', general: unknown = GENERAL): Project => {
  const result = service.create(id, general);
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result.value;
};

describe('projects.create / get (CA-01)', () => {
  it('CA-01: crear, cerrar y reabrir → mismos datos, y una copia publicada con módulo, versión, ID, autor y fecha', () => {
    const project = created();
    expect(project.publicationStatus).toBe('Publicado');

    db.close();
    open();

    const reopened = service.get('P-001');
    expect(reopened?.general).toEqual(GENERAL);
    expect(reopened?.publicationStatus).toBe('Publicado');
    const copy = readCopy('P-001');
    expect(publishedCopyV1Schema.safeParse(copy).success).toBe(true);
    expect(copy.meta).toEqual({
      module: 'pmo-proyecto',
      schemaVersion: 1,
      projectId: 'P-001',
      author: 'ana.perez',
      publishedAt: NOW,
      appVersion: '0.1.0',
    });
    expect(copy.data.general).toEqual(GENERAL);
  });

  it('CA-01: lo calculado viaja en la vista y en la copia (nivel, puntaje, salud, próximo PC)', () => {
    created();
    const updated = service.update('P-001', 'classification', COPY.data.classification);
    if (!updated.ok) throw new Error(JSON.stringify(updated));
    service.update('P-001', 'controlPoints', COPY.data.controlPoints);
    service.update('P-001', 'raid', COPY.data.raid);
    service.update('P-001', 'milestones', COPY.data.milestones);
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
          message: 'La fecha fin planificada no puede ser anterior a la fecha de inicio.',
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
        { field: 'general.startDate', message: 'Fecha de inicio: no es una fecha válida (AAAA-MM-DD).' },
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
            'Clasificación: la lista de verificación de Complejidad tecnológica debe tener las seis casillas, cada una en sí o no.',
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

    const issues = idIssues(service.update('P-001', 'milestones', rows));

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

    expect(service.update('P-001', 'milestones', [{ ...m, milestoneId: 'X-01' }]).ok).toBe(true);
    expect(service.update('P-001', 'raid', [{ ...r, itemId: 'X-01' }]).ok).toBe(true);
  });

  it('guardar de nuevo la misma fila (mismo ID) no choca consigo misma', () => {
    created();
    const rows = COPY.data.milestones;

    expect(service.update('P-001', 'milestones', rows).ok).toBe(true);
    expect(service.update('P-001', 'milestones', rows).ok).toBe(true);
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
    expect(service.update('P-001', 'milestones', step1).ok).toBe(true);
    const step2 = (repo.get('P-001')?.milestones ?? []).map((r, i) =>
      i === 1 ? { ...r, milestoneId: 'H-02' } : r,
    );
    expect(service.update('P-001', 'milestones', step2).ok).toBe(true);

    // Una fila que cambia sigue sujeta a la regla: no puede repetir el ID de otra.
    const step3 = (repo.get('P-001')?.milestones ?? []).map((r, i) =>
      i === 0 ? { ...r, milestoneId: 'h-02' } : r,
    );
    expect(idIssues(service.update('P-001', 'milestones', step3))).toEqual([
      {
        field: 'milestones[0].milestoneId',
        message: 'Hitos, fila 1 — ID hito: el ID H-02 ya está en otra fila.',
      },
    ]);
    // Y una fila nueva sin ID tampoco pasa.
    const step4 = [...(repo.get('P-001')?.milestones ?? []), { ...m, milestoneId: null }];
    expect(idIssues(service.update('P-001', 'milestones', step4))).toEqual([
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
      today: () => TODAY,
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
    created('P-001', {
      ...GENERAL,
      approvedBudgetUsd: 100_000,
      executedBudgetUsd: 60_000,
      scheduleProgressPct: 10,
    });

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
        today: () => TODAY,
      }),
    });
    const locked = createProjectService({
      repo,
      ids: createIdService({ repo, readCopies: () => readPublishedIds(team) }),
      publisher: { ...real, unpublish: () => false },
      teamParams: () => teamParams,
      author: 'ana.perez',
      today: () => TODAY,
    });

    expect(locked.reassignId('P-001', 'P-002')).toEqual({ ok: false, code: 'CannotWrite' });
    expect(repo.listIds()).toEqual(['P-001']);
    expect(repo.get('P-001')?.publicationStatus).toBe('Publicado');
    expect(readCopy('P-001').meta.projectId).toBe('P-001');
    expect(existsSync(path.join(copiesDir(), 'P-002.json'))).toBe(false);
  });

  it('sin choque → NoConflict', () => {
    created('P-001');
    expect(service.reassignId('P-001', 'P-002')).toEqual({ ok: false, code: 'NoConflict' });
  });
});

describe('service.refresh — expuesto para la importación (T215)', () => {
  it('AC9, AC13: recalcula, guarda la instantánea, deja «Pendiente» y publica la copia con lo que hay en la base', () => {
    // Lo escribe la importación directo en la base (sin pasar por update): refresh lo recalcula y lo publica.
    repo.writeImport([{ kind: 'create', id: 'P-001', data: { ...COPY.data, general: GENERAL } }]);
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
    expect(publishedCopyV1Schema.safeParse(copy).success).toBe(true);
    expect(copy.data.raid).toEqual(COPY.data.raid);
    expect(copy.computed).toEqual(COPY.computed);
  });

  it('AC9: sin carpeta del equipo deja «Pendiente de publicar» y no escribe copia', () => {
    repo.writeImport([{ kind: 'create', id: 'P-001', data: { ...COPY.data, general: GENERAL } }]);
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
