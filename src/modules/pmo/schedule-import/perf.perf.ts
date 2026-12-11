import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { readBook } from '../import/read-book';
import { createImportSession } from '../import/session';
import { createUndoStore } from '../import/undo-store';
import { createIdService, readPublishedIds } from '../main/ids';
import { readTeamParams } from '../main/params';
import { createPublisher } from '../main/publisher';
import { createProjectRepository } from '../main/repository';
import { pmoMigrations } from '../main/schema';
import { createProjectService, makeBuildCopy } from '../main/service';
import { sampleProject } from '../portfolio/test-fixtures';
import { createScheduleImportService, type ScheduleImportService, type ScheduleSlot } from './service';
import { buildScheduleBook, type TaskSpec } from './test-book';

// Rendimiento de la importación del cronograma (T347; plan pmo-cronograma §5.3): la vista previa de un libro 25 de
// 250 tareas (con fechas, dependencias, hitos, línea base y fechas clave) en 2 s o menos. SQLite, carpeta del equipo y
// libro reales en una carpeta temporal. Los tiempos se imprimen en la salida (`npm run perf -- <archivo>`).

const TASKS = 250;
const BUDGET_MS = 2_000;
const NOW = '2027-03-01T10:00:00.000Z';
const ID = 'P-001';

let dir: string;
let db: DatabaseSync;
let service: ScheduleImportService;
let book: string;

/** 250 tareas completas: cada una depende de la anterior y trae fechas y línea base. */
const tasks = (): TaskSpec[] =>
  Array.from({ length: TASKS }, (_, i) => {
    const day = (n: number) => new Date(Date.UTC(2027, 0, 4) + n * 86_400_000).toISOString().slice(0, 10);
    return {
      id: String(i + 1),
      phase: (i % 7) + 1,
      activity: `Actividad número ${String(i + 1)} del cronograma`,
      owner: 'PMO',
      front: `Frente ${String((i % 5) + 1)}`,
      milestone: i % 10 === 9 ? 'Sí' : 'No',
      dependsOn: i === 0 ? null : String(i),
      duration: 3,
      plannedStart: day(i),
      plannedEnd: day(i + 2),
      progress: 0.5,
      progressFormat: 'percent',
      baselineStart: day(i),
      baselineEnd: day(i + 2),
      notes: 'Nota de la tarea',
      criteria: i % 10 === 9 ? 'Acta firmada' : null,
    };
  });

beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-schedule-import-perf-'));
  const team = path.join(dir, 'equipo');
  mkdirSync(team);
  db = openDatabase(path.join(dir, 'pulse.db'));
  const migrated = migrate(db, pmoMigrations);
  if (!migrated.ok) throw new Error(migrated.message);
  const repo = createProjectRepository(db, () => NOW);
  const publisher = createPublisher({
    repo,
    destination: () => ({ teamFolder: team, subfolder: 'ana' }),
    now: () => NOW,
    buildCopy: makeBuildCopy({
      currentParams: () => readTeamParams(team).params,
      author: 'ana.perez',
      appVersion: '0.1.0',
      now: () => NOW,
      today: () => '2027-03-01',
    }),
  });
  const ids = createIdService({ repo, readCopies: () => readPublishedIds(team) });
  const projects = createProjectService({
    repo,
    ids,
    publisher,
    teamParams: () => readTeamParams(team),
    author: 'ana.perez',
    today: () => '2027-03-01',
  });
  const created = projects.create(ID, sampleProject(ID).general);
  if (!created.ok) throw new Error(JSON.stringify(created));

  book = path.join(dir, 'cronograma_250.xlsx');
  writeFileSync(
    book,
    await buildScheduleBook({
      tasks: tasks(),
      keyDates: Array.from({ length: 12 }, (_, i) => ({
        name: `Fecha clave ${String(i + 1)}`,
        plannedDate: '2027-06-01',
        linkedTaskId: String(i + 1),
      })),
    }),
  );
  service = createScheduleImportService({
    repo,
    refresh: (pid) => projects.refresh(pid),
    readBook,
    chooseWorkbook: () => Promise.resolve(book),
    session: createImportSession<ScheduleSlot>({ now: () => Date.now(), newToken: () => randomUUID() }),
    undo: createUndoStore(),
    revision: () => 0,
    today: () => '2027-03-01',
  });
}, 60_000);

afterAll(() => {
  if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('rendimiento de la importación del cronograma (T347, §5.3)', () => {
  it(`un libro de ${String(TASKS)} tareas: vista previa ≤ 2 s (y aplicar, que se imprime)`, async () => {
    const t0 = performance.now();
    const preview = await service.inspect({ projectId: ID });
    const inspectMs = performance.now() - t0;
    if (!preview.ok || 'canceled' in preview.value) throw new Error(JSON.stringify(preview));
    expect(preview.value.adds.length + preview.value.truncated.adds).toBe(TASKS + 12);

    const t1 = performance.now();
    const result = service.apply({ token: preview.value.token, confirmed: false });
    const applyMs = performance.now() - t1;
    if (!result.ok) throw new Error(JSON.stringify(result));

    process.stdout.write(
      `[perf] importación del cronograma de ${String(TASKS)} tareas: vista previa ${inspectMs.toFixed(0)} ms · aplicar ${applyMs.toFixed(0)} ms\n`,
    );
    expect(result.value.tasksAdded).toBe(TASKS);
    expect(inspectMs).toBeLessThanOrEqual(BUDGET_MS);
  });
});
