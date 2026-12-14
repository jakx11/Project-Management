import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp, type App } from '../../../main/api';
import type { IpcResult } from '../../../shared/ipc/channels';
import type { PublishedCopyV1 } from '../main/published-copy';
import { keyDate, schedule, task } from '../schedule/test-fixtures';
import { emptySchedule, type ScheduleData } from '../schedule/types';
import type { ScheduleImportPreview, ScheduleImportResult } from './types';

// T351 — ida y vuelta del cronograma por la app real (CR-30, CR-42): se exporta con `schedule.exportExcel` desde una
// app y se importa con `scheduleImport.*` en otra app (otra base) donde el proyecto tiene el cronograma vacío.

const ROOT = path.resolve(__dirname, '../../../..');
const COPY = JSON.parse(
  readFileSync(path.join(ROOT, 'fixtures/copia-publicada-v1/ana/pmo-proyecto/P-001.json'), 'utf8'),
) as PublishedCopyV1;

const ORIGIN: ScheduleData = schedule(
  [
    task({
      id: 'T-1',
      phase: 1,
      activity: 'Levantamiento',
      owner: 'Arquitectura',
      front: 'Datos',
      durationDays: 5,
      plannedStart: '2027-02-01',
      plannedEnd: '2027-02-05',
      actualStart: '2027-02-01',
      baselineStart: '2027-02-01',
      baselineEnd: '2027-02-05',
      progressPct: 40,
      notes: 'Con el equipo de datos',
    }),
    task({
      id: 'H-2',
      phase: 2,
      activity: 'Aprobación del diseño',
      owner: 'Comité Directivo',
      isMilestone: true,
      dependsOn: 'T-1',
      durationDays: 0,
      plannedStart: '2027-03-10',
      plannedEnd: '2027-03-10',
      baselineStart: '2027-03-05',
      baselineEnd: '2027-03-05',
      progressPct: 0,
      acceptanceCriteria: 'Diseño aprobado por el comité',
    }),
    task({ id: 'T-3', phase: 3, activity: '=SUMA(1;1) sin fechas', isMilestone: false, progressPct: null }),
  ],
  {
    cutoffDate: '2027-03-01',
    baseline: { version: 'v1', date: '2027-02-01' },
    keyDates: [
      keyDate({ name: 'Arranque', plannedDate: '2027-02-01', linkedTaskId: 'T-1' }),
      keyDate({ name: 'Cierre', plannedDate: '2027-03-31', actualDate: '2027-03-30', linkedTaskId: 'H-2' }),
    ],
  },
);

let dir: string;
let choice: string | null;
const apps: App[] = [];

function open(name: string): App {
  const userDataDir = path.join(dir, name);
  mkdirSync(userDataDir);
  const team = path.join(dir, `${name}-equipo`);
  mkdirSync(team);
  const app = createApp({
    userDataDir,
    author: 'ana.perez',
    appVersion: '0.1.0',
    now: () => '2027-03-02T09:30:00.000Z',
    dialogs: {
      chooseFolder: () => Promise.resolve(team),
      chooseSavePath: () => Promise.resolve(choice),
      choosePdfPath: () => Promise.resolve(null),
      chooseWorkbook: () => Promise.resolve(choice),
    },
    printPdf: () => Promise.resolve(new Uint8Array()),
  });
  apps.push(app);
  return app;
}

/** La app con su carpeta del equipo ya elegida (sin ella no se crean proyectos). */
const opened = async (name: string): Promise<App> => {
  const app = open(name);
  await ok(app, 'setup.chooseTeamFolder');
  return app;
};
const ok = async <T>(app: App, operation: string, ...args: unknown[]): Promise<T> => {
  const result = (await app.handle(operation, args)) as IpcResult<T>;
  if (!result.ok) throw new Error(`${operation}: ${JSON.stringify(result)}`);
  return result.value;
};
const scheduleOf = async (app: App): Promise<ScheduleData> =>
  (await ok<{ schedule: ScheduleData }>(app, 'projects.get', 'P-001')).schedule;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-schedule-roundtrip-'));
  choice = path.join(dir, 'P-001-cronograma.xlsx');
});
afterEach(() => {
  for (const app of apps.splice(0)) app.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('T351: ida y vuelta del cronograma (CR-30, CR-42)', () => {
  it('exportar un cronograma completo e importarlo en un proyecto con cronograma vacío lo deja igual; repetir → Nada que importar', async () => {
    const source = await opened('origen');
    await ok(source, 'projects.create', 'P-001', COPY.data.general);
    await ok(source, 'projects.update', 'P-001', 'schedule', ORIGIN);
    const exported = await scheduleOf(source);
    expect(exported.tasks).toHaveLength(3);
    expect(await ok(source, 'schedule.exportExcel', 'P-001')).toEqual({ saved: true });

    const target = await opened('destino');
    await ok(target, 'projects.create', 'P-001', COPY.data.general);
    // Un proyecto nuevo trae las 4 macro (T518); aquí se parte de un cronograma vacío.
    await ok(target, 'projects.update', 'P-001', 'schedule', emptySchedule());
    expect((await scheduleOf(target)).tasks).toEqual([]);

    const preview = await ok<ScheduleImportPreview>(target, 'scheduleImport.inspect', { projectId: 'P-001' });
    expect(preview.nothingToImport).toBe(false);
    expect(preview.confirmations).toEqual([]);
    const result = await ok<ScheduleImportResult>(target, 'scheduleImport.apply', {
      token: preview.token,
      confirmed: true,
    });
    expect(result).toMatchObject({ applied: true, tasksAdded: 3, keyDatesAdded: 2 });

    // sameSchedule: tareas (con criterio de aceptación y % vacío), fechas clave, línea base y corte, sin diferencias.
    expect(await scheduleOf(target)).toEqual(exported);

    // CR-42: la segunda importación del mismo libro no tiene nada que importar.
    const again = await ok<ScheduleImportPreview>(target, 'scheduleImport.inspect', { projectId: 'P-001' });
    expect(again.nothingToImport).toBe(true);
    expect(again.adds).toEqual([]);
    expect(again.differs).toEqual([]);
    expect(await ok(target, 'scheduleImport.apply', { token: again.token, confirmed: true })).toMatchObject({
      applied: false,
      tasksAdded: 0,
      keyDatesAdded: 0,
      undoAvailable: false,
    });
    expect(await scheduleOf(target)).toEqual(exported);
  });

  it('con la fecha de corte vacía, la ida y vuelta la conserva vacía («vacía = hoy»)', async () => {
    const source = await opened('origen');
    await ok(source, 'projects.create', 'P-001', COPY.data.general);
    await ok(source, 'projects.update', 'P-001', 'schedule', { ...ORIGIN, cutoffDate: null });
    await ok(source, 'schedule.exportExcel', 'P-001');

    const target = await opened('destino');
    await ok(target, 'projects.create', 'P-001', COPY.data.general);
    // Un proyecto nuevo trae las 4 macro (T518); aquí se parte de un cronograma vacío.
    await ok(target, 'projects.update', 'P-001', 'schedule', emptySchedule());
    const preview = await ok<ScheduleImportPreview>(target, 'scheduleImport.inspect', { projectId: 'P-001' });
    await ok(target, 'scheduleImport.apply', { token: preview.token, confirmed: true });

    expect((await scheduleOf(target)).cutoffDate).toBeNull();
    expect(await scheduleOf(target)).toEqual(await scheduleOf(source));
  });
});
