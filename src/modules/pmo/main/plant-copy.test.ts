import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { Project } from '../model';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { ANNEX_A_PARAMS } from '../domain/types';
import { summarize } from '../portfolio/aggregate';
import { NO_FILTERS } from '../portfolio/aggregate-types';
import { createLoaderState, loadPortfolio } from '../portfolio/loader';
import { task } from '../schedule/test-fixtures';
import { computeProject, toCopyComputed } from './compute';
import { createIdService, readPublishedIds } from './ids';
import { DEFAULT_SOURCE } from './params';
import { buildPublishedCopy, createCopySchemas, readCopy, versionFor } from './published-copy';
import { createPublisher } from './publisher';
import { createRecovery } from './recovery';
import { createProjectRepository, type ProjectRepository } from './repository';
import { pmoMigrations } from './schema';
import { createProjectService, makeBuildCopy, type ProjectService } from './service';
import { baseProject, sampleTransfer } from './test-copy-v3';
import { fakePlant, fakePlantPort } from './test-plant-port';

const TODAY = '2027-03-01';
const NOW = '2027-03-01T10:00:00.000Z';

const plant = fakePlant({
  cod: '2027-12-01',
  next: 3,
  pct: 25,
  dates: { internet: { date: '2027-02-01' }, cod: { date: '2027-12-01' } },
});

const plantProject = (): Project => {
  const { project } = baseProject();
  return {
    ...project,
    plant,
    raid: [],
    milestones: [],
    tests: [],
    schedule: { ...project.schedule, tasks: [] },
  };
};

const copyOf = (project: Project) =>
  JSON.parse(
    JSON.stringify(
      buildPublishedCopy(project, {
        computed: toCopyComputed(computeProject(project, ANNEX_A_PARAMS, TODAY, fakePlantPort)),
        paramsUsed: ANNEX_A_PARAMS,
        author: 'ana.perez',
        publishedAt: NOW,
        appVersion: '2.0.0',
      }),
    ),
  ) as { meta: { schemaVersion: number }; data: Record<string, unknown>; computed: Record<string, unknown> };

describe('cálculo de una planta (CA-22)', () => {
  it('sin tareas, el avance es el del Checklist y lo dice; las fechas clave son hitos', () => {
    const computed = computeProject(plantProject(), ANNEX_A_PARAMS, TODAY, fakePlantPort);
    expect(computed.plant?.nextStep?.n).toBe(3);
    expect(computed.vigentes).toMatchObject({ progressPct: 25, progressSource: 'levantamiento' });
    expect(computed.vigentes.milestones).toEqual([
      expect.objectContaining({ name: 'Enlace de internet', date: '2027-02-01', status: 'Saludable' }),
      expect.objectContaining({ name: 'Operación comercial', date: '2027-12-01' }),
    ]);
  });

  it('con tareas, el avance es el del cronograma', () => {
    const project = plantProject();
    project.schedule = { ...project.schedule, tasks: [task({ id: 'T-1', progressPct: 60 })] };
    const computed = computeProject(project, ANNEX_A_PARAMS, TODAY, fakePlantPort);
    expect(computed.vigentes).toMatchObject({ progressSource: 'cronograma' });
    expect(computed.vigentes.milestones.map((m) => m.name)).toContain('Enlace de internet');
  });

  it('CP-07: con tareas sin avance sigue el del Checklist', () => {
    const project = plantProject();
    project.schedule = { ...project.schedule, tasks: [task({ id: 'T-1' }), task({ id: 'T-2' })] };
    const computed = computeProject(project, ANNEX_A_PARAMS, TODAY, fakePlantPort);
    expect(computed.vigentes).toMatchObject({ progressPct: 25, progressSource: 'levantamiento' });
  });

  it('una fecha clave vencida con la compuerta pendiente pone «Atención»; lista, no', () => {
    expect(computeProject(plantProject(), ANNEX_A_PARAMS, TODAY, fakePlantPort).health).toMatchObject({
      status: 'Atención',
      cause: 'Hitos',
    });
    const project = plantProject();
    project.plant = fakePlant({ ...plant, dates: { internet: { date: '2027-02-01', ready: true } } });
    expect(computeProject(project, ANNEX_A_PARAMS, TODAY, fakePlantPort).health.status).toBe('Saludable');
  });

  it('un proyecto normal no tiene resumen de planta', () => {
    expect(computeProject(baseProject().project, ANNEX_A_PARAMS, TODAY, fakePlantPort).plant).toBeNull();
  });
});

describe('copia publicada v4 (CA-15)', () => {
  it('lleva el documento y el resumen; con o sin transferencia', () => {
    expect(versionFor(plantProject())).toBe(4);
    const json = copyOf(plantProject());
    expect(json.meta.schemaVersion).toBe(4);
    expect(json.data.plant).toEqual(plant);
    expect(json.data.transfer).toBeNull();
    expect(json.computed).toMatchObject({ progressSource: 'levantamiento', plant: { checklistPct: 25 } });

    const both = copyOf({ ...plantProject(), transfer: sampleTransfer() });
    expect(both.data.transfer).toEqual(sampleTransfer());
    expect(both.computed.transfer).toBeDefined();
  });

  it('un proyecto sin planta no cambia: ni versión ni claves nuevas', () => {
    const { project } = baseProject();
    expect(versionFor(project)).toBe(2);
    const json = copyOf(project);
    expect('plant' in json.data || 'plant' in json.computed).toBe(false);
  });

  it('se lee de vuelta con el puerto', () => {
    const read = readCopy(copyOf(plantProject()), fakePlantPort);
    expect(read.ok && read.copy.plant).toEqual(plant);
    expect(read.ok && read.copy.plantIssue).toBeNull();
    expect(read.ok && 'plant' in read.copy.data).toBe(false);
  });

  it('un Levantamiento ilegible no vuelve ilegible el proyecto: se dice el motivo', () => {
    const json = copyOf(plantProject());
    json.data.plant = { schemaVersion: 1 };
    const read = readCopy(json, fakePlantPort);
    expect(read.ok && read.copy.plant).toBeNull();
    expect(read.ok && read.copy.plantIssue).toContain('El avance no es válido.');
    expect(read.ok && read.copy.data.general.name).toBe(plantProject().general.name);
  });

  it('las versiones anteriores se leen sin planta', () => {
    const read = readCopy(copyOf(baseProject().project), fakePlantPort);
    expect(read.ok && [read.copy.plant, read.copy.plantIssue]).toEqual([null, null]);
  });
});

describe('publicar, recuperar y el Tablero (CA-14, CA-15, CA-22)', () => {
  let dir: string;
  let team: string;
  let db: DatabaseSync;
  let repo: ProjectRepository;
  let service: ProjectService;

  const copyFile = (id: string) => path.join(team, 'ana', 'pmo-proyecto', `${id}.json`);

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'pulse-plant-copy-'));
    team = path.join(dir, 'equipo');
    mkdirSync(team);
    db = openDatabase(path.join(dir, 'pulse.db'));
    const migrated = migrate(db, pmoMigrations);
    if (!migrated.ok) throw new Error(migrated.message);
    repo = createProjectRepository(db, () => NOW, fakePlantPort);
    const publisher = createPublisher({
      repo,
      destination: () => ({ teamFolder: team, subfolder: 'ana' }),
      now: () => NOW,
      author: 'ana.perez',
      schemas: createCopySchemas(fakePlantPort),
      buildCopy: makeBuildCopy({
        currentParams: () => ANNEX_A_PARAMS,
        author: 'ana.perez',
        appVersion: '2.0.0',
        now: () => NOW,
        today: () => TODAY,
        plant: fakePlantPort,
      }),
    });
    service = createProjectService({
      repo,
      ids: createIdService({ repo, readCopies: () => readPublishedIds(team) }),
      publisher,
      teamParams: () => ({ params: ANNEX_A_PARAMS, source: DEFAULT_SOURCE, notice: null }),
      author: 'ana.perez',
      today: () => TODAY,
      plant: fakePlantPort,
    });
    expect(service.create('P-001', baseProject().project.general, true).ok).toBe(true);
    const saved = service.update('P-001', 'plant', plant);
    if (!saved.ok) throw new Error(JSON.stringify(saved));
  });
  afterEach(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });

  const recovery = () =>
    createRecovery({ repo, author: 'ana.perez', teamFolder: () => team, plant: fakePlantPort });

  it('cada guardado publica la planta (v4; v6 con historial) y recuperar restaura la planta completa', () => {
    expect(JSON.parse(readFileSync(copyFile('P-001'), 'utf8'))).toMatchObject({
      meta: { schemaVersion: 6 },
      data: { plant },
    });
    expect(repo.get('P-001')?.publicationStatus).toBe('Publicado');
    repo.remove('P-001');
    const applied = recovery().apply(['P-001'], []);
    expect(applied.ok && applied.value).toEqual({ restored: ['P-001'], failed: [], transferIssues: [] });
    expect(repo.get('P-001')?.plant).toEqual(plant);
  });

  it('un Levantamiento ilegible se dice al buscar y al recuperar', () => {
    const json = JSON.parse(readFileSync(copyFile('P-001'), 'utf8')) as { data: { plant: unknown } };
    json.data.plant = { schemaVersion: 1 };
    writeFileSync(copyFile('P-001'), JSON.stringify(json));
    const scanned = recovery().scan();
    expect(scanned.ok && scanned.value.found[0]?.plantIssue).toContain('El avance no es válido.');
    const applied = recovery().apply(['P-001'], ['P-001']);
    expect(applied.ok && applied.value.plantIssues?.[0]?.id).toBe('P-001');
    expect(applied.ok && applied.value.plantIssues?.[0]?.reason).toContain('Se conservó el Levantamiento');
    // Al reemplazar se queda el Levantamiento que ya había en la app.
    expect(repo.get('P-001')?.plant).toEqual(plant);
  });

  it('recuperar como nuevo un Levantamiento ilegible deja una planta con el documento vacío', () => {
    const json = JSON.parse(readFileSync(copyFile('P-001'), 'utf8')) as { data: { plant: unknown } };
    json.data.plant = { schemaVersion: 1 };
    writeFileSync(copyFile('P-001'), JSON.stringify(json));
    repo.remove('P-001');
    const applied = recovery().apply(['P-001'], []);
    expect(applied.ok && applied.value.restored).toEqual(['P-001']);
    expect(applied.ok && applied.value.plantIssues?.[0]?.reason).toContain('El avance no es válido.');
    expect(applied.ok && applied.value.plantIssues?.[0]?.reason).not.toContain('Se conservó');
    expect(repo.get('P-001')?.plant).toEqual(fakePlant());
  });

  it('la copia v4 ocupa su ID', () => {
    expect(readPublishedIds(team).copies.map((c) => c.copy.meta.projectId)).toEqual(['P-001']);
  });

  it('la lista lleva el resumen de la planta y la salud', () => {
    expect(service.list()).toEqual([
      expect.objectContaining({
        isPlant: true,
        health: 'Atención',
        plant: expect.objectContaining({ checklistPct: 25 }),
      }),
    ]);
  });

  it('el Tablero aplica la misma regla de avance y salud', async () => {
    const loaded = await loadPortfolio(team, { state: createLoaderState(), plant: fakePlantPort });
    expect(loaded.problems).toEqual([]);
    expect(loaded.projects[0]?.plantDigest?.nextStep?.n).toBe(3);
    const { rows } = summarize(loaded.projects, {
      cutoff: TODAY,
      filters: NO_FILTERS,
      includeClosed: false,
    });
    expect(rows[0]).toMatchObject({ progressPct: 25, health: 'Atención', healthCause: 'Hitos' });
  });
});
