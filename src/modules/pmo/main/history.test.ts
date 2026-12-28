import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { ANNEX_A_PARAMS } from '../domain/types';
import { DEFAULT_SCHEDULE_FIELDS, type GeneralData, type Project } from '../model';
import { emptySchedule } from '../schedule/types';
import { task } from '../schedule/test-fixtures';
import { buildPublishedCopy, readCopy } from './published-copy';
import { createRecovery } from './recovery';
import { createProjectRepository, type ProjectRepository } from './repository';
import { pmoMigrations } from './schema';

// Historial del avance (spec reportes-gerencia, CR-05): un registro por día, que se conserva al publicar y recuperar.

let dir: string;
let db: DatabaseSync;
let repo: ProjectRepository;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-history-'));
  db = openDatabase(path.join(dir, 'pulse.db'));
  expect(migrate(db, pmoMigrations).ok).toBe(true);
  repo = createProjectRepository(db, () => '2027-03-01T10:00:00Z');
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

const general = { ...DEFAULT_SCHEDULE_FIELDS, name: 'Proyecto inventado' } as GeneralData;

function saved(progressPct: number, day: string): Project {
  if (repo.get('P-001') === null) repo.create('P-001', general);
  repo.updateSection('P-001', 'schedule', { ...emptySchedule(), tasks: [task({ id: '1', progressPct })] });
  repo.recordProgress('P-001', day);
  return repo.get('P-001') as Project;
}

const copyOf = (project: Project) =>
  buildPublishedCopy(project, {
    computed: {
      level: null,
      weightedScore: null,
      health: null,
      nextControlPoint: null,
      scheduleProgressPct: null,
      progressSource: null,
      milestonesSource: 'cronograma',
    },
    paramsUsed: ANNEX_A_PARAMS,
    author: 'ana',
    publishedAt: '2027-03-02T10:00:00Z',
    appVersion: '2.6.0',
  });

describe('historial del avance en la base y en la copia', () => {
  it('guardar dos veces el mismo día deja un registro, con lo último', () => {
    saved(10, '2027-03-01');
    expect(saved(20, '2027-03-01').history).toEqual([{ day: '2027-03-01', plannedPct: null, actualPct: 20 }]);
    expect(saved(30, '2027-03-02').history).toHaveLength(2);
  });

  it('sin tareas no registra', () => {
    repo.create('P-001', general);
    repo.recordProgress('P-001', '2027-03-01');
    expect(repo.get('P-001')?.history).toBeUndefined();
  });

  it('la copia v6 lo lleva y al recuperar vuelve', () => {
    saved(10, '2027-03-01');
    const project = saved(20, '2027-03-02');
    const file = copyOf(project);
    expect(file.meta.schemaVersion).toBe(6);
    const read = readCopy(file);
    if (!read.ok) throw new Error(read.reason);
    expect(read.copy.history).toEqual(project.history);

    repo.remove('P-001');
    repo.restore(
      'P-001',
      { ...read.copy.data, history: read.copy.history },
      ANNEX_A_PARAMS,
      file.meta.publishedAt,
    );
    expect(repo.get('P-001')?.history).toEqual(project.history);
  });

  it('recuperar mis proyectos desde la carpeta trae el historial', () => {
    const project = saved(10, '2027-03-01');
    const folder = path.join(dir, 'equipo', 'ana', 'pmo-proyecto');
    mkdirSync(folder, { recursive: true });
    writeFileSync(path.join(folder, 'P-001.json'), JSON.stringify(copyOf(project)));
    repo.remove('P-001');
    const recovery = createRecovery({ repo, author: 'ana', teamFolder: () => path.join(dir, 'equipo') });
    expect(recovery.apply(['P-001'], [])).toMatchObject({ ok: true, value: { restored: ['P-001'] } });
    expect(repo.get('P-001')?.history).toEqual(project.history);
  });

  it('recuperar una copia sin historial conserva el de la app', () => {
    const project = saved(10, '2027-03-01');
    const file = copyOf({ ...project, history: [] });
    expect(file.meta.schemaVersion).toBe(2);
    const read = readCopy(file);
    if (!read.ok) throw new Error(read.reason);
    repo.restore('P-001', read.copy.data, ANNEX_A_PARAMS, file.meta.publishedAt);
    expect(repo.get('P-001')?.history).toEqual(project.history);
  });

  it('borrar el proyecto borra su historial y cambiar el ID lo lleva', () => {
    saved(10, '2027-03-01');
    repo.renameId('P-001', 'P-002');
    expect(repo.get('P-002')?.history).toHaveLength(1);
    repo.remove('P-002');
    expect(db.prepare('SELECT COUNT(*) AS n FROM schedule_history').get()).toEqual({ n: 0 });
  });
});

// Ejemplo versionado de la copia v6 (constitución 8a). Para regenerarlo:
//   PULSE_REGENERATE_FIXTURES=1 npx vitest run src/modules/pmo/main/history.test.ts
const FIXTURE = path.resolve('fixtures/copia-publicada-v6/pmo-proyecto/P-001.json');

describe('ejemplo fixtures/copia-publicada-v6/', () => {
  const example = () => {
    saved(10, '2027-03-01');
    return `${JSON.stringify(copyOf(saved(20, '2027-03-02')), null, 2)}\n`;
  };

  it.runIf(process.env.PULSE_REGENERATE_FIXTURES === '1')('regenera el ejemplo', () => {
    mkdirSync(path.dirname(FIXTURE), { recursive: true });
    writeFileSync(FIXTURE, example());
  });

  it('es lo que la app escribe y se lee con su historial', () => {
    const text = readFileSync(FIXTURE, 'utf8');
    expect(text).toBe(example());
    const read = readCopy(JSON.parse(text));
    expect(read.ok && read.copy.history).toHaveLength(2);
  });
});
