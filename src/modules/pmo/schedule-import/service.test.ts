import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { createImportSession, SESSION_TTL_MS } from '../import/session';
import { createUndoStore, type UndoStore } from '../import/undo-store';
import { createIdService, readPublishedIds } from '../main/ids';
import { readTeamParams } from '../main/params';
import type { PublishedCopyV2 } from '../main/published-copy';
import { createPublisher } from '../main/publisher';
import { createProjectRepository, draftKey, type ProjectRepository } from '../main/repository';
import { pmoMigrations } from '../main/schema';
import { createProjectService, makeBuildCopy, type ProjectService } from '../main/service';
import { readBook } from '../import/read-book';
import { sampleProject } from '../portfolio/test-fixtures';
import { emptySchedule, type ScheduleData } from '../schedule/types';
import { keyDate, schedule, task } from '../schedule/test-fixtures';
import { scheduleErrorText, tooManyKeyDates, tooManyTasks } from './reasons';
import {
  createScheduleImportService,
  type ScheduleImportOutcome,
  type ScheduleImportService,
  type ScheduleSlot,
} from './service';
import { buildScheduleBook, manyTasks, scheduleBook, type ScheduleBookName } from './test-book';
import type { ScheduleImportPreview } from './types';

// T347 — servicio de la importación del cronograma (plan pmo-cronograma §3.2 y §3.5) con dependencias REALES: SQLite
// en un archivo temporal, publicador y servicio de IDs sobre una carpeta del equipo temporal, libros `.xlsx` en
// disco leídos con `readBook` y `readScheduleBook`. Solo el cuadro de archivos, el reloj y el contador de revisión
// (que la prueba sube como lo haría `handle`) son falsos.

const NOW = '2027-03-01T10:00:00.000Z';
const TODAY = '2027-03-01';
const ID = 'P-001';

let dir: string;
let team: string;
let books: string;
let db: DatabaseSync;
let repo: ProjectRepository;
let projects: ProjectService;
let undo: UndoStore;
let service: ScheduleImportService;
let rev: number;
let clock: number;
let dialogCalls: number;
let chosen: (string | null)[];
let writeImportFails: boolean;
let writes: Parameters<ProjectRepository['writeImport']>[0][];

const copyPath = (id: string) => path.join(team, 'ana', 'pmo-proyecto', `${id}.json`);
const readCopy = (id: string) => JSON.parse(readFileSync(copyPath(id), 'utf8')) as PublishedCopyV2;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-schedule-import-'));
  team = path.join(dir, 'equipo');
  books = path.join(dir, 'libros');
  mkdirSync(team);
  mkdirSync(books);
  rev = 0;
  clock = 1_000_000;
  dialogCalls = 0;
  chosen = [];
  writeImportFails = false;
  writes = [];
  db = openDatabase(path.join(dir, 'pulse.db'));
  const migrated = migrate(db, pmoMigrations);
  if (!migrated.ok) throw new Error(migrated.message);
  repo = createProjectRepository(db, () => NOW);
  const publisher = createPublisher({
    repo,
    destination: () => ({ teamFolder: team, subfolder: 'ana' }),
    now: () => NOW,
    buildCopy: makeBuildCopy({
      currentParams: () => readTeamParams(team).params,
      author: 'ana.perez',
      appVersion: '0.1.0',
      now: () => NOW,
      today: () => TODAY,
    }),
  });
  const ids = createIdService({ repo, readCopies: () => readPublishedIds(team) });
  projects = createProjectService({
    repo,
    ids,
    publisher,
    teamParams: () => readTeamParams(team),
    author: 'ana.perez',
    today: () => TODAY,
  });
  undo = createUndoStore();
  service = createScheduleImportService({
    repo: {
      get: (id) => repo.get(id),
      getDraft: (key) => repo.getDraft(key),
      recordProgress: (id, day) => repo.recordProgress(id, day),
      writeImport: (items) => {
        writes.push(items);
        if (writeImportFails) throw new Error('disco');
        repo.writeImport(items);
      },
    },
    refresh: (id) => projects.refresh(id),
    readBook,
    chooseWorkbook: () => {
      dialogCalls++;
      return Promise.resolve(chosen.shift() ?? null);
    },
    session: createImportSession<ScheduleSlot>({ now: () => clock, newToken: () => randomUUID() }),
    undo,
    revision: () => rev,
    today: () => TODAY,
  });
});
afterEach(() => {
  if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
});

/** Escribe el libro en disco y lo deja listo para que el cuadro lo «elija». */
function choose(name: string, bytes: Uint8Array): string {
  const file = path.join(books, name);
  writeFileSync(file, bytes);
  chosen.push(file);
  return file;
}
async function chooseNamed(name: ScheduleBookName): Promise<string> {
  const book = await scheduleBook(name);
  return choose(book.fileName, book.bytes);
}

/** Un proyecto de la app como lo crearía «Nuevo proyecto» (sube la revisión como `handle`). */
function appProject(id = ID): void {
  const created = projects.create(id, sampleProject(id).general);
  if (!created.ok) throw new Error(JSON.stringify(created));
  // Un proyecto nuevo trae las 4 macro (T518); estas pruebas parten de un cronograma vacío.
  repo.updateSection(id, 'schedule', emptySchedule());
  rev++;
}
/** El cronograma del proyecto, como si ya lo tuviera. */
function seed(data: ScheduleData, id = ID): void {
  repo.updateSection(id, 'schedule', data);
  rev++;
}
const scheduleOf = (id = ID): ScheduleData => repo.get(id)?.schedule ?? emptySchedule();

function dumpDatabase(): Record<string, unknown[]> {
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all() as {
    name: string;
  }[];
  return Object.fromEntries(
    tables.map(({ name }) => [name, db.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all()]),
  );
}

/** Archivos con tamaño y fecha de modificación, recursivo. */
function snapshot(root: string): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (folder: string): void => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const full = path.join(folder, entry.name);
      if (entry.isDirectory()) walk(full);
      const info = statSync(full);
      out[path.relative(root, full)] = `${String(info.size)}:${String(info.mtimeMs)}`;
    }
  };
  walk(root);
  return out;
}

function preview(
  outcome: ScheduleImportOutcome<ScheduleImportPreview | { canceled: true }>,
): ScheduleImportPreview {
  if (!outcome.ok || 'canceled' in outcome.value) throw new Error(JSON.stringify(outcome));
  return outcome.value;
}
const noPath = (text: string | undefined) => {
  expect(text ?? '').not.toMatch(/[\\/]|libros|equipo|pulse-schedule-import|Error:|undefined/);
};

describe('ScheduleImportService.inspect (T347)', () => {
  it('CR-32: la vista previa no escribe: base, carpeta del equipo y carpeta de trabajo idénticas, cero temporales', async () => {
    appProject();
    await chooseNamed('full');
    const temp = path.join(dir, 'temporales');
    mkdirSync(temp);
    const saved = { TEMP: process.env.TEMP, TMP: process.env.TMP, TMPDIR: process.env.TMPDIR };
    const before = { db: dumpDatabase(), team: snapshot(team), all: snapshot(dir) };
    let result: ScheduleImportPreview;
    try {
      Object.assign(process.env, { TEMP: temp, TMP: temp, TMPDIR: temp });
      expect(tmpdir()).toBe(temp);
      result = preview(await service.inspect({ projectId: ID }));
    } finally {
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) Reflect.deleteProperty(process.env, key);
        else process.env[key] = value;
      }
    }
    expect(result.adds).toHaveLength(6);
    expect(dumpDatabase()).toEqual(before.db);
    expect(snapshot(team)).toEqual(before.team);
    expect(snapshot(dir)).toEqual(before.all);
    expect(readdirSync(temp)).toEqual([]);
    expect(writes).toEqual([]);
    expect(undo.get()).toBeNull();
  });

  it('CR-32: responde el token, solo el nombre del archivo (nunca la ruta ni el libro) y el DTO de texto', async () => {
    appProject();
    const file = await chooseNamed('full');
    const result = preview(await service.inspect({ projectId: ID }));
    expect(result.token).toMatch(/^[0-9a-f-]{36}$/);
    expect(result.file).toBe('cronograma.xlsx');
    expect(result.projectId).toBe(ID);
    expect(result.nothingToImport).toBe(false);
    expect(result.confirmations).toEqual([]);
    expect(result.bookProjectId).toBe(ID);
    expect(result.adds[0]).toEqual({ label: 'Tarea 1 · Definir alcance' });
    expect(result.adds.slice(4)).toEqual([
      { label: 'Fecha clave «Comité de arranque»' },
      { label: 'Fecha clave «Cierre del contrato»' },
    ]);
    expect(JSON.stringify(result)).not.toContain(path.dirname(file));
    expect(Object.keys(result).sort()).toEqual([
      'adds',
      'bookProjectId',
      'confirmations',
      'differs',
      'file',
      'fills',
      'nothingToImport',
      'notices',
      'projectId',
      'skipped',
      'token',
      'truncated',
    ]);
  });

  it('TargetNotInApp: un proyecto que no está en la app, sin abrir el cuadro de archivos', async () => {
    await chooseNamed('full');
    const outcome = await service.inspect({ projectId: 'P-404' });
    expect(outcome).toEqual({
      ok: false,
      code: 'TargetNotInApp',
      message: 'El proyecto P-404 no está en la app.',
    });
    expect(dialogCalls).toBe(0);
  });

  it('DraftPending: con un borrador del cronograma se avisa ANTES del cuadro de archivos y no se lee nada', async () => {
    appProject();
    repo.saveDraft(draftKey(ID, 'schedule'), { cutoffDate: '2027-02-01' });
    await chooseNamed('full');
    const before = dumpDatabase();
    expect(await service.inspect({ projectId: ID })).toEqual({ ok: false, code: 'DraftPending' });
    expect(dialogCalls).toBe(0);
    expect(chosen).toHaveLength(1);
    expect(dumpDatabase()).toEqual(before);
  });

  it('DraftPending: un borrador de OTRA sección no estorba', async () => {
    appProject();
    repo.saveDraft(draftKey(ID, 'general'), { name: 'Otro' });
    await chooseNamed('full');
    expect(preview(await service.inspect({ projectId: ID })).adds).toHaveLength(6);
  });

  it('cancelar el cuadro = { canceled: true } y no toca la ranura anterior', async () => {
    appProject();
    await chooseNamed('full');
    const first = preview(await service.inspect({ projectId: ID }));
    chosen.push(null);
    expect(await service.inspect({ projectId: ID })).toEqual({ ok: true, value: { canceled: true } });
    expect(service.apply({ token: first.token, confirmed: false })).toMatchObject({ ok: true });
  });

  it('un inspect que falla tras elegir archivo no reemplaza la ranura (CR-44: la vista previa sigue)', async () => {
    appProject();
    await chooseNamed('full');
    const first = preview(await service.inspect({ projectId: ID }));
    await chooseNamed('damaged');
    expect(await service.inspect({ projectId: ID })).toMatchObject({ ok: false, code: 'Unreadable' });
    expect(service.apply({ token: first.token, confirmed: false })).toMatchObject({ ok: true });
  });

  it.each([
    ['xlsm', 'NotXlsx'],
    ['xls', 'NotXlsx'],
    ['over10MB', 'FileTooBig'],
    ['portfolioBook', 'ProjectsBook'],
    ['futureMeta', 'NewerScheduleBook'],
  ] as const)('CR-35: libro %s → %s sin ruta; base y carpeta intactas', async (name, code) => {
    appProject();
    await chooseNamed(name);
    const before = { db: dumpDatabase(), team: snapshot(team) };
    const outcome = await service.inspect({ projectId: ID });
    expect(outcome).toMatchObject({ ok: false, code });
    if (!outcome.ok) noPath(outcome.message);
    expect(dumpDatabase()).toEqual(before.db);
    expect(snapshot(team)).toEqual(before.team);
  });

  it('CR-35: un libro dañado, sin hoja Cronograma o cifrado → Unreadable con el motivo en español, sin ruta', async () => {
    appProject();
    for (const name of ['damaged', 'noScheduleSheet', 'encrypted'] as const) {
      await chooseNamed(name);
      const outcome = await service.inspect({ projectId: ID });
      expect(outcome).toMatchObject({ ok: false, code: 'Unreadable' });
      if (outcome.ok) continue;
      expect(outcome.message).toMatch(/^No se pudo leer el libro: /);
      noPath(outcome.message);
    }
    await chooseNamed('noScheduleSheet');
    const none = await service.inspect({ projectId: ID });
    expect(none).toEqual({
      ok: false,
      code: 'Unreadable',
      message: scheduleErrorText('Unreadable', {
        reason: 'No es un libro de cronograma: no tiene la hoja «Cronograma».',
      }),
    });
  });

  it('CR-35: un archivo que desapareció entre el cuadro y la lectura → Unreadable sin ruta', async () => {
    appProject();
    chosen.push(path.join(books, 'no-existe.xlsx'));
    const outcome = await service.inspect({ projectId: ID });
    expect(outcome).toMatchObject({ ok: false, code: 'Unreadable' });
    if (!outcome.ok) noPath(outcome.message);
  });

  it('CR-36: 200 tareas + 60 nuevas → TooManyTasks con las cifras, sin ranura y nada cambia', async () => {
    appProject();
    seed(schedule(Array.from({ length: 200 }, (_, i) => task({ id: `A${String(i + 1)}` }))));
    await chooseNamed('tasks60');
    const before = dumpDatabase();
    const outcome = await service.inspect({ projectId: ID });
    expect(outcome).toEqual({ ok: false, code: 'TooManyTasks', message: tooManyTasks(200, 60) });
    expect(dumpDatabase()).toEqual(before);
    expect(service.apply({ token: 'cualquiera', confirmed: true })).toEqual({
      ok: false,
      code: 'PreviewExpired',
    });
  });

  it('CR-36: 12 fechas clave + 1 nueva → TooManyKeyDates con las cifras', async () => {
    appProject();
    seed(
      schedule([], {
        keyDates: Array.from({ length: 12 }, (_, i) => keyDate({ name: `Existente ${String(i + 1)}` })),
      }),
    );
    await chooseNamed('keyDates1');
    expect(await service.inspect({ projectId: ID })).toEqual({
      ok: false,
      code: 'TooManyKeyDates',
      message: tooManyKeyDates(12, 1),
    });
  });

  it('CR-36: un libro al borde (200 + 50 = 250 tareas) sí se acepta', async () => {
    appProject();
    seed(schedule(Array.from({ length: 200 }, (_, i) => task({ id: `A${String(i + 1)}` }))));
    choose('borde.xlsx', await buildScheduleBook({ tasks: manyTasks(50, 'B'), keyDates: [] }));
    const result = preview(await service.inspect({ projectId: ID }));
    expect(result.adds).toHaveLength(50);
    expect(service.apply({ token: result.token, confirmed: false })).toMatchObject({
      ok: true,
      value: { applied: true, tasksAdded: 50 },
    });
    expect(scheduleOf().tasks).toHaveLength(250);
  });
});

describe('ScheduleImportService.apply (T347)', () => {
  it('CR-33: aplica en UNA transacción lo agregado y lo llenado; `general` y lo demás quedan intactos y la copia se publica', async () => {
    appProject();
    const general = repo.get(ID)?.general;
    await chooseNamed('full');
    const result = preview(await service.inspect({ projectId: ID }));
    const outcome = service.apply({ token: result.token, confirmed: false });
    expect(outcome).toEqual({
      ok: true,
      value: {
        applied: true,
        projectId: ID,
        tasksAdded: 4,
        keyDatesAdded: 2,
        filled: 2,
        publication: 'Publicado',
        undoAvailable: true,
      },
    });
    expect(writes).toHaveLength(1);
    expect(writes[0]).toEqual([
      {
        kind: 'complete',
        id: ID,
        sections: { schedule: scheduleOf() },
        before: { schedule: emptySchedule() },
      },
    ]);
    const after = scheduleOf();
    expect(after.tasks.map((t) => [t.id, t.activity, t.dependsOn])).toEqual([
      ['1', 'Definir alcance', null],
      ['2', 'Diseñar la solución', '1'],
      ['3', 'Aprobar el diseño', '2'],
      ['4', 'Construir', '3'],
    ]);
    expect(after.cutoffDate).toBe('2027-02-01');
    expect(after.baseline).toEqual({ version: 'v1', date: '2027-01-05' });
    expect(after.keyDates.map((k) => k.name)).toEqual(['Comité de arranque', 'Cierre del contrato']);
    expect(repo.get(ID)?.general).toEqual(general);
    expect(readCopy(ID).data.schedule.tasks).toHaveLength(4);
    expect(repo.get(ID)?.history).toHaveLength(1);
  });

  it('CR-33: lo que la app ya tiene no se pisa y lo distinto se queda en «Distinto en el Excel»', async () => {
    appProject();
    seed(
      schedule([task({ id: '1', activity: 'Mi actividad', owner: 'Mía', front: null })], {
        cutoffDate: '2027-02-15',
      }),
    );
    await chooseNamed('full');
    const result = preview(await service.inspect({ projectId: ID }));
    expect(result.differs.map((d) => d.label)).toContain('Tarea 1 · Actividad');
    expect(result.differs).toContainEqual({ label: 'Fecha de corte', app: '2027-02-15', book: '2027-02-01' });
    expect(service.apply({ token: result.token, confirmed: false })).toMatchObject({ ok: true });
    const after = scheduleOf();
    expect(after.tasks[0]).toMatchObject({
      id: '1',
      activity: 'Mi actividad',
      owner: 'Mía',
      front: 'Alcance',
    });
    expect(after.cutoffDate).toBe('2027-02-15');
    expect(after.tasks).toHaveLength(4);
  });

  it('CR-34: tras el commit deja el registro de deshacer (source cronograma, revisión +1, antes del cronograma) y borra la ranura', async () => {
    appProject();
    const before = scheduleOf();
    await chooseNamed('full');
    const result = preview(await service.inspect({ projectId: ID }));
    expect(undo.get()).toBeNull();
    expect(service.apply({ token: result.token, confirmed: false })).toMatchObject({ ok: true });
    expect(undo.get()).toEqual({
      source: 'cronograma',
      revisionAfter: rev + 1,
      entries: [{ kind: 'completed', id: ID, before: { schedule: before } }],
    });
    expect(service.apply({ token: result.token, confirmed: false })).toEqual({
      ok: false,
      code: 'PreviewExpired',
    });
  });

  it('CR-40: el libro de otro proyecto pide confirmar: sin `confirmed` → ConfirmationRequired y no escribe; confirmado, aplica y `general` queda intacto', async () => {
    appProject();
    const general = repo.get(ID)?.general;
    await chooseNamed('projectDiffers');
    const result = preview(await service.inspect({ projectId: ID }));
    expect(result.confirmations).toEqual(['projectIdMismatch']);
    expect(result.bookProjectId).toBe('P-777');
    const before = dumpDatabase();
    expect(service.apply({ token: result.token, confirmed: false })).toEqual({
      ok: false,
      code: 'ConfirmationRequired',
    });
    expect(dumpDatabase()).toEqual(before);
    expect(writes).toEqual([]);
    expect(undo.get()).toBeNull();

    expect(service.apply({ token: result.token, confirmed: true })).toMatchObject({
      ok: true,
      value: { applied: true },
    });
    expect(repo.get(ID)?.general).toEqual(general);
    expect(scheduleOf().tasks).toHaveLength(4);
  });

  it('CR-19: la primera tarea de un proyecto con hitos de referencia pide confirmar (firstTaskWithReference)', async () => {
    appProject();
    repo.updateSection(ID, 'milestones', [
      {
        milestoneId: 'H-1',
        name: 'Arranque',
        owner: null,
        date: null,
        acceptanceCriteria: null,
        status: null,
      },
    ]);
    rev++;
    await chooseNamed('full');
    const result = preview(await service.inspect({ projectId: ID }));
    expect(result.confirmations).toEqual(['firstTaskWithReference']);
    expect(service.apply({ token: result.token, confirmed: false })).toEqual({
      ok: false,
      code: 'ConfirmationRequired',
    });
    expect(scheduleOf().tasks).toHaveLength(0);
    expect(service.apply({ token: result.token, confirmed: true })).toMatchObject({ ok: true });
    expect(repo.get(ID)?.milestones).toHaveLength(1);
  });

  it('CR-42: repetir la importación → «Nada que importar» y aplicar responde { applied: false } sin escribir', async () => {
    appProject();
    await chooseNamed('full');
    const first = preview(await service.inspect({ projectId: ID }));
    expect(service.apply({ token: first.token, confirmed: false })).toMatchObject({ ok: true });
    rev++; // `handle` sube la revisión tras aplicar
    const record = undo.get();

    await chooseNamed('full');
    const again = preview(await service.inspect({ projectId: ID }));
    expect(again.nothingToImport).toBe(true);
    expect(again.adds).toEqual([]);
    expect(again.fills).toEqual([]);
    const before = dumpDatabase();
    const writesBefore = writes.length;
    expect(service.apply({ token: again.token, confirmed: false })).toEqual({
      ok: true,
      value: {
        applied: false,
        projectId: ID,
        tasksAdded: 0,
        keyDatesAdded: 0,
        filled: 0,
        publication: 'Publicado',
        undoAvailable: false,
      },
    });
    expect(writes).toHaveLength(writesBefore);
    expect(dumpDatabase()).toEqual(before);
    expect(undo.get()).toEqual(record);
  });

  it('CR-43: un proyecto Cerrado sigue Cerrado después de importar su cronograma', async () => {
    appProject();
    const general = repo.get(ID)?.general;
    if (general === undefined) throw new Error('sin proyecto');
    repo.updateSection(ID, 'general', { ...general, status: 'Cerrado' });
    rev++;
    await chooseNamed('full');
    const result = preview(await service.inspect({ projectId: ID }));
    expect(service.apply({ token: result.token, confirmed: false })).toMatchObject({ ok: true });
    expect(repo.get(ID)?.general.status).toBe('Cerrado');
    expect(scheduleOf().tasks).toHaveLength(4);
  });

  it('CR-44: un fallo de escritura no cambia nada, responde Unexpected y la ranura sigue viva (la vista previa sigue disponible)', async () => {
    appProject();
    seed(schedule([task({ id: '9' })]));
    const before = dumpDatabase();
    await chooseNamed('full');
    const result = preview(await service.inspect({ projectId: ID }));
    writeImportFails = true;
    expect(service.apply({ token: result.token, confirmed: false })).toEqual({
      ok: false,
      code: 'Unexpected',
    });
    expect(dumpDatabase()).toEqual(before);
    expect(scheduleOf().tasks.map((t) => t.id)).toEqual(['9']);
    expect(undo.get()).toBeNull();

    writeImportFails = false;
    expect(service.apply({ token: result.token, confirmed: false })).toMatchObject({
      ok: true,
      value: { applied: true },
    });
    expect(scheduleOf().tasks).toHaveLength(5);
  });

  it('un fallo al publicar no deshace lo escrito: queda «Pendiente de publicar» y el registro de deshacer ya está', async () => {
    appProject();
    await chooseNamed('full');
    const result = preview(await service.inspect({ projectId: ID }));
    // Carpeta del equipo bloqueada: un archivo donde debería estar la carpeta de la copia.
    rmSync(path.join(team, 'ana'), { recursive: true, force: true });
    writeFileSync(path.join(team, 'ana'), 'bloqueo');
    const outcome = service.apply({ token: result.token, confirmed: false });
    expect(outcome).toMatchObject({
      ok: true,
      value: { applied: true, publication: 'Pendiente de publicar', undoAvailable: true },
    });
    expect(scheduleOf().tasks).toHaveLength(4);
    expect(undo.get()?.source).toBe('cronograma');
  });

  it('DraftPending también al aplicar: un borrador guardado entre la vista previa y aplicar bloquea la escritura', async () => {
    appProject();
    await chooseNamed('full');
    const result = preview(await service.inspect({ projectId: ID }));
    repo.saveDraft(draftKey(ID, 'schedule'), { cutoffDate: '2027-02-01' });
    const before = dumpDatabase();
    expect(service.apply({ token: result.token, confirmed: true })).toEqual({
      ok: false,
      code: 'DraftPending',
    });
    expect(dumpDatabase()).toEqual(before);
  });

  it('PreviewStale: si la revisión de datos cambió desde la vista previa, no escribe', async () => {
    appProject();
    await chooseNamed('full');
    const result = preview(await service.inspect({ projectId: ID }));
    rev++;
    const before = dumpDatabase();
    expect(service.apply({ token: result.token, confirmed: true })).toEqual({
      ok: false,
      code: 'PreviewStale',
    });
    expect(dumpDatabase()).toEqual(before);
  });

  it('PreviewExpired: token desconocido, vacío o caducado (15 min)', async () => {
    appProject();
    await chooseNamed('full');
    const result = preview(await service.inspect({ projectId: ID }));
    expect(service.apply({ token: 'otro', confirmed: true })).toEqual({ ok: false, code: 'PreviewExpired' });
    clock += SESSION_TTL_MS;
    expect(service.apply({ token: result.token, confirmed: true })).toEqual({
      ok: false,
      code: 'PreviewExpired',
    });
    expect(scheduleOf().tasks).toHaveLength(0);
  });

  it('el proyecto desapareció entre la vista previa y aplicar → TargetNotInApp y nada se escribe', async () => {
    appProject();
    await chooseNamed('full');
    const result = preview(await service.inspect({ projectId: ID }));
    db.prepare('DELETE FROM project WHERE id = ?').run(ID);
    expect(service.apply({ token: result.token, confirmed: true })).toMatchObject({
      ok: false,
      code: 'TargetNotInApp',
    });
    expect(writes).toEqual([]);
  });

  it('apply es síncrono de punta a punta: devuelve el resultado, no una promesa', async () => {
    appProject();
    await chooseNamed('full');
    const result = preview(await service.inspect({ projectId: ID }));
    const outcome: unknown = service.apply({ token: result.token, confirmed: false });
    expect(outcome).not.toBeInstanceOf(Promise);
    expect(outcome).toMatchObject({ ok: true });
  });

  it('CR-37: lo omitido no se escribe y lo corregido entra corregido (libro cr37 sobre un proyecto vacío)', async () => {
    appProject();
    await chooseNamed('cr37');
    const result = preview(await service.inspect({ projectId: ID }));
    expect(result.skipped.length).toBeGreaterThanOrEqual(6);
    expect(service.apply({ token: result.token, confirmed: false })).toMatchObject({ ok: true });
    const ids = scheduleOf().tasks.map((t) => t.id);
    expect(ids).not.toContain('7');
    expect(ids).toContain('11');
    expect(scheduleOf().tasks.find((t) => t.id === '11')?.progressPct).toBe(100);
  });
});
