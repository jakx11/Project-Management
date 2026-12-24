import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { energyPlantPort } from '../modules/energy-plants/domain/port';
import { ANNEX_A_PARAMS } from '../modules/pmo/domain/types';
import { createIdService } from '../modules/pmo/main/ids';
import { DEFAULT_SOURCE } from '../modules/pmo/main/params';
import { createPublisher } from '../modules/pmo/main/publisher';
import { createProjectRepository } from '../modules/pmo/main/repository';
import { pmoMigrations } from '../modules/pmo/main/schema';
import { createProjectService, makeBuildCopy, type ProjectService } from '../modules/pmo/main/service';
import { baseProject } from '../modules/pmo/main/test-copy-v3';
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

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-plant-schedule-'));
  db = openDatabase(path.join(dir, 'pulse.db'));
  const migrated = migrate(db, pmoMigrations);
  if (!migrated.ok) throw new Error(migrated.message);
  const repo = createProjectRepository(db, () => NOW, energyPlantPort);
  service = createProjectService({
    repo,
    ids: createIdService({ repo, readCopies: () => ({ copies: [], problems: [] }) }),
    publisher: createPublisher({
      repo,
      destination: () => null,
      now: () => NOW,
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
