import ExcelJS from 'exceljs';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { energyPlantPort } from '../modules/energy-plants/domain/port';
import { ANNEX_A_PARAMS } from '../modules/pmo/domain/types';
import { exportScheduleToXlsx } from '../modules/pmo/export/schedule-xlsx';
import { createIdService } from '../modules/pmo/main/ids';
import { DEFAULT_SOURCE } from '../modules/pmo/main/params';
import { createPublisher } from '../modules/pmo/main/publisher';
import { createCopySchemas } from '../modules/pmo/main/published-copy';
import { createRecovery } from '../modules/pmo/main/recovery';
import { createProjectRepository, type ProjectRepository } from '../modules/pmo/main/repository';
import { pmoMigrations } from '../modules/pmo/main/schema';
import { createProjectService, makeBuildCopy, type ProjectService } from '../modules/pmo/main/service';
import { baseProject } from '../modules/pmo/main/test-copy-v3';
import { createLoaderState, loadPortfolio } from '../modules/pmo/portfolio/loader';
import { stepOf } from '../modules/pmo/schedule/steps';
import { scheduleIssues } from '../modules/pmo/schedule/validate';
import { openDatabase } from '../shared/db/connection';
import { migrate } from '../shared/db/migrations';

// Composición del núcleo con el módulo de plantas real (spec plantas-cronograma): una planta nueva de punta a punta.

const TODAY = '2027-01-04';
const NOW = '2027-01-04T10:00:00.000Z';
const PER_STEP = [4, 5, 5, 7, 6, 7, 8, 8, 6, 7, 4, 6];

let dir: string;
let db: DatabaseSync;
let service: ProjectService;
let repo: ProjectRepository;
let team: string;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-plant-schedule-'));
  team = path.join(dir, 'equipo');
  mkdirSync(team);
  db = openDatabase(path.join(dir, 'pulse.db'));
  const migrated = migrate(db, pmoMigrations);
  if (!migrated.ok) throw new Error(migrated.message);
  repo = createProjectRepository(db, () => NOW, energyPlantPort);
  service = createProjectService({
    repo,
    ids: createIdService({ repo, readCopies: () => ({ copies: [], problems: [] }) }),
    publisher: createPublisher({
      repo,
      destination: () => ({ teamFolder: team, subfolder: 'ana' }),
      now: () => NOW,
      author: 'ana.perez',
      schemas: createCopySchemas(energyPlantPort),
      buildCopy: makeBuildCopy({
        currentParams: () => ANNEX_A_PARAMS,
        author: 'ana.perez',
        appVersion: '2.1.0',
        now: () => NOW,
        today: () => TODAY,
        plant: energyPlantPort,
      }),
    }),
    teamParams: () => ({ params: ANNEX_A_PARAMS, source: DEFAULT_SOURCE, notice: null }),
    author: 'ana.perez',
    today: () => TODAY,
    plant: energyPlantPort,
  });
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

const createPlant = (startDate: string | null = '2027-01-11') => {
  const general = { ...baseProject().project.general, startDate, plannedEndDate: null };
  const created = service.create('P-001', general, true);
  if (!created.ok) throw new Error(JSON.stringify(created));
  return created.value;
};

describe('planta nueva con el módulo real', () => {
  it('CP-01: 73 actividades en 12 pasos, 14 hitos, y el cronograma no tiene nada que corregir', () => {
    const { schedule } = createPlant();
    expect(schedule.tasks).toHaveLength(73);
    expect(PER_STEP.map((_, i) => schedule.tasks.filter((t) => stepOf(t.id) === i + 1).length)).toEqual(
      PER_STEP,
    );
    expect(schedule.tasks.filter((t) => t.isMilestone)).toHaveLength(14);
    expect(scheduleIssues(schedule)).toEqual([]);
  });

  it('CP-02: el paso 1 desde el 2027-01-11', () => {
    const step1 = createPlant().schedule.tasks.slice(0, 4);
    expect(step1.map((t) => [t.id, t.plannedStart, t.plannedEnd])).toEqual([
      ['P1-01', '2027-01-11', '2027-01-12'],
      ['P1-02', '2027-01-13', '2027-01-17'],
      ['P1-03', '2027-01-13', '2027-01-15'],
      ['P1-04', '2027-01-18', '2027-01-18'],
    ]);
  });

  it('CP-05: las 8 fechas clave con su actividad del libro', () => {
    expect(createPlant().schedule.keyDates.map((k) => k.linkedTaskId)).toEqual([
      'P5-06',
      'P8-02',
      'P7-07',
      'P8-07',
      'P8-08',
      'P9-06',
      'P10-07',
      'P11-04',
    ]);
  });
});

describe('CP-09: las 73 no se pierden al guardar, publicar, recuperar ni exportar', () => {
  it('publica en la carpeta del equipo, el Tablero la lee y recuperar las trae todas', async () => {
    const created = createPlant();
    expect(created.publicationStatus).toBe('Publicado');
    const copy = JSON.parse(readFileSync(path.join(team, 'ana', 'pmo-proyecto', 'P-001.json'), 'utf8')) as {
      data: { schedule: { tasks: unknown[] } };
    };
    expect(copy.data.schedule.tasks).toHaveLength(73);

    const loaded = await loadPortfolio(team, { state: createLoaderState(), plant: energyPlantPort });
    expect(loaded.problems).toEqual([]);
    expect(loaded.projects[0]?.scheduleDigest).toMatchObject({ taskCount: 73, started: false });

    repo.remove('P-001');
    const applied = createRecovery({
      repo,
      author: 'ana.perez',
      teamFolder: () => team,
      plant: energyPlantPort,
    }).apply(['P-001'], []);
    expect(applied.ok && applied.value.restored).toEqual(['P-001']);
    expect(repo.get('P-001')?.schedule).toEqual(created.schedule);
  });

  it('el Excel del cronograma lleva las 73 con sus textos', async () => {
    const created = createPlant();
    const destination = path.join(dir, 'P-001-cronograma.xlsx');
    const project = repo.get('P-001');
    if (project === null) throw new Error('P-001 no existe');
    const exported = await exportScheduleToXlsx(
      project,
      {
        currentParams: ANNEX_A_PARAMS,
        paramsSource: DEFAULT_SOURCE,
        author: 'ana.perez',
        generatedAt: NOW,
        today: TODAY,
      },
      destination,
    );
    expect(exported.ok).toBe(true);
    const book = new ExcelJS.Workbook();
    await book.xlsx.readFile(destination);
    const values: [unknown, unknown][] = [];
    book
      .getWorksheet('Cronograma')
      ?.eachRow((row) => values.push([row.getCell(1).value, row.getCell(3).value]));
    const activities = values.filter(([id]) => typeof id === 'string' && /^P\d+-\d+$/.test(id));
    expect(activities).toEqual(created.schedule.tasks.map((t) => [t.id, t.activity]));
  });
});
