import { randomUUID } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { createIdService, readPublishedIds, type IdService } from '../main/ids';
import { PARAMS_FILE, readTeamParams } from '../main/params';
import {
  publishedCopyV2Schema,
  upgradeV1,
  publishedCopyV1Schema,
  type PublishedCopy,
  type PublishedCopyV2,
} from '../main/published-copy';
import { createPublisher, type Publisher } from '../main/publisher';
import { createProjectRepository, draftKey, type ProjectRepository } from '../main/repository';
import { pmoMigrations } from '../main/schema';
import { COPY_SECTIONS, DEFAULT_SCHEDULE_FIELDS, type Project } from '../model';
import { createProjectService, makeBuildCopy, type ProjectService } from '../main/service';
import { buildWorkbook, importBooks, sampleProject, type SyntheticProject } from '../portfolio/test-fixtures';
import { transferWorkbookBytes } from '../export/transfer-test-book';
import { buildScheduleBook } from '../schedule-import/test-book';
import { emptySchedule } from '../schedule/types';
import { readBook } from './read-book';
import { createUndoStore } from './undo-store';
import { createImportService, type ImportService, type ImportServiceDeps } from './service';
import { sameProjectData } from './test-compare';
import type { ImportOutcome, ImportPreview } from './types';

// Servicio de importación (T217–T221; plan pmo-importacion §3.1, §3.4 y §4) con dependencias REALES: SQLite en un
// archivo temporal, publicador y servicio de IDs sobre una carpeta del equipo temporal, libros `.xlsx` escritos en
// disco y leídos con `readBook` y `readWorkbook`. Solo el cuadro de archivos, el reloj y el contador de revisión
// (que la prueba sube como lo haría `handle`) son falsos.

const ROOT = path.resolve(__dirname, '../../../..');
const NOW = '2027-03-01T10:00:00.000Z';
const TODAY = '2027-03-01';
const OTHER_COPY: PublishedCopy = upgradeV1(
  publishedCopyV1Schema.parse(
    JSON.parse(
      readFileSync(path.join(ROOT, 'fixtures/copia-publicada-v1/ana/pmo-proyecto/P-001.json'), 'utf8'),
    ),
  ),
);

let dir: string;
let team: string;
let books: string;
let db: DatabaseSync;
let repo: ProjectRepository;
let publisher: Publisher;
let ids: IdService;
let projects: ProjectService;
let teamFolder: string | null;
let rev: number;
let clock: number;
let readCopiesCalls: number;
let chosen: (string | null)[];
let deps: ImportServiceDeps;
/** Lo que el servicio usa para retirar una copia (las pruebas lo bloquean o lo trazan). */
let unpublish: (id: string) => boolean;
/** Fuerza un fallo de `writeImport` (disco). */
let writeImportFails: boolean;
let importer: ImportService;

const copiesDir = () => path.join(team, 'ana', 'pmo-proyecto');
const copyPath = (id: string) => path.join(copiesDir(), `${id}.json`);
const readCopy = (id: string) => JSON.parse(readFileSync(copyPath(id), 'utf8')) as PublishedCopyV2;

function open(): void {
  db = openDatabase(path.join(dir, 'pulse.db'));
  const migrated = migrate(db, pmoMigrations);
  if (!migrated.ok) throw new Error(migrated.message);
  repo = createProjectRepository(db, () => NOW);
  publisher = createPublisher({
    repo,
    destination: () => (teamFolder === null ? null : { teamFolder, subfolder: 'ana' }),
    now: () => NOW,
    buildCopy: makeBuildCopy({
      currentParams: () => readTeamParams(teamFolder).params,
      author: 'ana.perez',
      appVersion: '0.1.0',
      now: () => NOW,
      today: () => TODAY,
    }),
  });
  ids = createIdService({
    repo,
    readCopies: () => {
      readCopiesCalls++;
      return teamFolder === null ? null : readPublishedIds(teamFolder);
    },
  });
  projects = createProjectService({
    repo,
    ids,
    publisher,
    teamParams: () => readTeamParams(teamFolder),
    author: 'ana.perez',
    today: () => TODAY,
  });
  unpublish = (id) => publisher.unpublish(id);
  writeImportFails = false;
  deps = {
    repo: {
      ...repo,
      writeImport: (writes) => {
        if (writeImportFails) throw new Error('disco');
        repo.writeImport(writes);
      },
    },
    ids,
    today: () => TODAY,
    refresh: (id) => projects.refresh(id),
    unpublish: (id) => unpublish(id),
    teamParams: () => readTeamParams(teamFolder).params,
    hasTeamFolder: () => teamFolder !== null && existsSync(teamFolder),
    readBook,
    chooseWorkbook: () => Promise.resolve(chosen.shift() ?? null),
    revision: () => rev,
    now: () => clock,
    newToken: () => randomUUID(),
  };
  importer = createImportService(deps);
}

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-import-'));
  team = path.join(dir, 'equipo');
  books = path.join(dir, 'libros');
  mkdirSync(team);
  mkdirSync(books);
  teamFolder = team;
  rev = 0;
  clock = 1_000_000;
  readCopiesCalls = 0;
  chosen = [];
  open();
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
const original = (list: readonly SyntheticProject[]) =>
  buildWorkbook({ layout: 'original', projects: list, author: 'Responsable Uno', idRange: [1, 99] });

/** Crea un proyecto en la app como lo haría «Nuevo proyecto» (sube la revisión como `handle`). */
function appProject(id: string, over: Partial<SyntheticProject> = {}): void {
  const sample = sampleProject(id, over);
  const created = projects.create(id, sample.general);
  if (!created.ok) throw new Error(JSON.stringify(created));
  // Un proyecto nuevo trae las 4 macro (T518); estas pruebas parten de un cronograma vacío.
  repo.updateSection(id, 'schedule', emptySchedule());
  rev++;
}

/** Una copia publicada por otra persona en la carpeta del equipo (ocupa el ID). */
function foreignCopy(id: string): void {
  const folder = path.join(team, 'otra', 'pmo-proyecto');
  mkdirSync(folder, { recursive: true });
  const copy = { ...OTHER_COPY, meta: { ...OTHER_COPY.meta, projectId: id, author: 'otra.persona' } };
  writeFileSync(path.join(folder, `${id}.json`), JSON.stringify(copy));
}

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

function preview(outcome: ImportOutcome<ImportPreview | { canceled: true }>): ImportPreview {
  if (!outcome.ok || 'canceled' in outcome.value) throw new Error(JSON.stringify(outcome));
  return outcome.value;
}

const noPath = (text: string | undefined) => {
  expect(text ?? '').not.toMatch(/[\\/]|libros|equipo|pulse-import|Error:|undefined/);
};

describe('ImportService.inspect (T217)', () => {
  it('AC6: la vista previa no escribe: base, carpeta del equipo y carpeta de trabajo idénticas, cero temporales', async () => {
    appProject('P-001');
    foreignCopy('P-050');
    choose('PULSE_Importacion.xlsx', await original([sampleProject('P-001'), sampleProject('P-010')]));
    // Los temporales del sistema apuntan a una carpeta propia durante la vista previa: debe quedar vacía.
    const temp = path.join(dir, 'temporales');
    mkdirSync(temp);
    const saved = { TEMP: process.env.TEMP, TMP: process.env.TMP, TMPDIR: process.env.TMPDIR };
    const before = { db: dumpDatabase(), team: snapshot(team), all: snapshot(dir) };
    let result: ImportPreview;
    try {
      Object.assign(process.env, { TEMP: temp, TMP: temp, TMPDIR: temp });
      expect(tmpdir()).toBe(temp);
      result = preview(await importer.inspect({ target: null }));
    } finally {
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) Reflect.deleteProperty(process.env, key);
        else process.env[key] = value;
      }
    }

    expect(result.projects.map((p) => [p.sourceId, p.state])).toEqual([
      ['P-001', 'exists'],
      ['P-010', 'new'],
    ]);
    expect(dumpDatabase()).toEqual(before.db);
    expect(snapshot(team)).toEqual(before.team);
    expect(snapshot(dir)).toEqual(before.all);
    expect(readdirSync(temp)).toEqual([]);
  });

  it('AC6: responde el token, solo el nombre del archivo (nunca la ruta) y los avisos del libro', async () => {
    const file = choose('PULSE_Importacion.xlsx', await original([sampleProject('P-010')]));
    const result = preview(await importer.inspect({ target: null }));
    expect(result.token).toMatch(/^[0-9a-f-]{36}$/);
    expect(result.file).toBe('PULSE_Importacion.xlsx');
    expect(JSON.stringify(result)).not.toContain(path.dirname(file));
    expect(result.mode).toBe('create');
    expect(result.nothingToImport).toBe(false);
    expect(Array.isArray(result.bookWarnings)).toBe(true);
    expect(result.projects[0]).toMatchObject({ sourceId: 'P-010', state: 'new', choices: ['create'] });
  });

  it('AC8: un ID ocupado por la copia de otra persona sale «conflict», solo con ID nuevo y su ID propuesto', async () => {
    foreignCopy('P-010');
    choose('libro.xlsx', await original([sampleProject('P-010'), sampleProject('P-011')]));
    const result = preview(await importer.inspect({ target: null }));
    expect(result.projects[0]).toMatchObject({ state: 'conflict', choices: ['newId'], proposedId: 'P-012' });
    expect(result.projects[1]).toMatchObject({ state: 'new', choices: ['create'] });
  });

  it('cancelar el cuadro = { canceled: true }, sin leer nada', async () => {
    expect(await importer.inspect({ target: null })).toEqual({ ok: true, value: { canceled: true } });
  });

  it.each([
    ['xlsm', 'NotXlsx'],
    ['xls', 'NotXlsx'],
    ['tooBig', 'FileTooBig'],
  ] as const)(
    'AC11: libro %s → %s con mensaje en español sin ruta; base y carpeta intactas',
    async (name, code) => {
      const book = await importBooks[name]();
      choose(book.name, book.bytes);
      const before = { db: dumpDatabase(), team: snapshot(team) };
      const outcome = await importer.inspect({ target: null });
      expect(outcome).toEqual({ ok: false, code });
      expect(dumpDatabase()).toEqual(before.db);
      expect(snapshot(team)).toEqual(before.team);
    },
  );

  it('AC11: un libro dañado o vacío → Unreadable con el motivo del lector en español, sin ruta', async () => {
    const damaged = await importBooks.damaged();
    choose('dañado.xlsx', damaged.bytes);
    const first = await importer.inspect({ target: null });
    expect(first).toMatchObject({ ok: false, code: 'Unreadable' });
    if (first.ok) return;
    expect(first.message).toMatch(/^No se pudo leer el libro: El archivo está dañado/);
    noPath(first.message);

    choose('vacio.xlsx', new Uint8Array(0));
    const second = await importer.inspect({ target: null });
    expect(second).toEqual({
      ok: false,
      code: 'Unreadable',
      message: 'No se pudo leer el libro: El archivo está vacío.',
    });
  });

  it('AC11: un archivo que desapareció entre el cuadro y la lectura → Unreadable con un motivo sin ruta', async () => {
    chosen.push(path.join(books, 'no-existe.xlsx'));
    const outcome = await importer.inspect({ target: null });
    expect(outcome).toMatchObject({ ok: false, code: 'Unreadable' });
    if (!outcome.ok) noPath(outcome.message);
  });

  it('EDGE-1: un libro sin proyectos → NoProjects; base intacta', async () => {
    const book = await importBooks.noProjects();
    choose(book.name, book.bytes);
    const before = dumpDatabase();
    expect(await importer.inspect({ target: null })).toEqual({ ok: false, code: 'NoProjects' });
    expect(dumpDatabase()).toEqual(before);
  });

  it('CR-31: un libro de cronograma (heredado o exportado) en «Importar desde Excel» → ScheduleBook con su texto', async () => {
    const text =
      'Este es un libro de cronograma, no de proyectos. Impórtelo desde la pestaña Cronograma del proyecto con «Importar cronograma desde Excel».';
    const before = dumpDatabase();
    for (const meta of [undefined, { type: 'pmo-cronograma', schemaVersion: '1' }] as const) {
      choose('cronograma.xlsx', await buildScheduleBook(meta === undefined ? {} : { meta }));
      expect(await importer.inspect({ target: null })).toEqual({
        ok: false,
        code: 'ScheduleBook',
        message: text,
      });
    }
    expect(dumpDatabase()).toEqual(before);
    // También al completar un proyecto de la app.
    appProject('P-001');
    choose('cronograma.xlsx', await buildScheduleBook());
    expect(await importer.inspect({ target: 'P-001' })).toMatchObject({ ok: false, code: 'ScheduleBook' });
  });

  it('CT-24: un libro de transferencia en «Importar desde Excel» → TransferBook con su texto, sin tocar la base', async () => {
    const text =
      'Este es un libro de transferencia, no de proyectos. La transferencia se captura en la app y no se importa.';
    const before = dumpDatabase();
    choose('transferencia.xlsx', await transferWorkbookBytes());
    expect(await importer.inspect({ target: null })).toEqual({
      ok: false,
      code: 'TransferBook',
      message: text,
    });
    expect(dumpDatabase()).toEqual(before);
  });

  it('modo completar: solo se ofrece el proyecto del libro con el ID del objetivo', async () => {
    appProject('P-001');
    choose('libro.xlsx', await original([sampleProject('P-001'), sampleProject('P-010')]));
    const result = preview(await importer.inspect({ target: 'P-001' }));
    expect(result.mode).toEqual({ complete: 'P-001' });
    expect(result.projects.map((p) => p.sourceId)).toEqual(['P-001']);
    expect(result.projects[0]?.choices).toEqual(['complete']);
  });

  it('TargetNotInBook: el libro no trae el proyecto del objetivo', async () => {
    appProject('P-001');
    choose('libro.xlsx', await original([sampleProject('P-010')]));
    expect(await importer.inspect({ target: 'P-001' })).toEqual({
      ok: false,
      code: 'TargetNotInBook',
      message: 'El libro no trae el proyecto P-001.',
    });
  });

  it('TargetNotInApp: completar un proyecto que no está en la app falla con su ID, sin abrir el cuadro', async () => {
    choose('libro.xlsx', await original([sampleProject('P-001')]));
    expect(await importer.inspect({ target: 'P-001' })).toEqual({
      ok: false,
      code: 'TargetNotInApp',
      message: 'El proyecto P-001 no está en la app.',
    });
    expect(chosen).toHaveLength(1);
  });

  it('un inspect que falla después de elegir el archivo no reemplaza la vista previa anterior', async () => {
    const token = await inspectBook([sampleProject('P-010')]);
    const xlsm = await importBooks.xlsm();
    choose(xlsm.name, xlsm.bytes);
    expect(await importer.inspect({ target: null })).toEqual({ ok: false, code: 'NotXlsx' });
    choose('vacio.xlsx', new Uint8Array(0));
    expect(await importer.inspect({ target: null })).toMatchObject({ ok: false, code: 'Unreadable' });
    const noProjects = await importBooks.noProjects();
    choose(noProjects.name, noProjects.bytes);
    expect(await importer.inspect({ target: null })).toEqual({ ok: false, code: 'NoProjects' });
    expect(await importer.inspect({ target: null })).toEqual({ ok: true, value: { canceled: true } });

    const result = applied({
      token,
      selections: [{ sourceId: 'P-010', action: 'create' }],
      continueOnFailure: false,
    });
    expect(result.applied.map((a) => a.id)).toEqual(['P-010']);
  });

  it('§6: los avisos del libro pasan por bookText (sin caracteres de control) antes de salir en el DTO', async () => {
    const id = 'P-0\t10';
    choose('libro.xlsx', await original([sampleProject(id), sampleProject(id)]));
    const result = preview(await importer.inspect({ target: null }));
    const repeated = result.bookWarnings.find((w) => w.startsWith('IDs de proyecto repetidos'));
    expect(repeated).toContain('P-0 10');
    for (const warning of result.bookWarnings) expect(warning).not.toMatch(/\p{Cc}/u);
  });

  it('modo completar funciona sin carpeta del equipo; modo crear sin carpeta → NoTeamFolder sin abrir el cuadro', async () => {
    appProject('P-001');
    teamFolder = null;
    choose('libro.xlsx', await original([sampleProject('P-001')]));
    expect(await importer.inspect({ target: null })).toEqual({ ok: false, code: 'NoTeamFolder' });
    expect(chosen).toHaveLength(1);
    const result = preview(await importer.inspect({ target: 'P-001' }));
    expect(result.projects[0]?.state).toBe('exists');
  });

  it('R7: con 50 proyectos en el libro, la carpeta del equipo se lee una sola vez', async () => {
    const many = Array.from({ length: 50 }, (_, i) => sampleProject(`P-${String(100 + i)}`));
    choose('libro.xlsx', await original(many));
    readCopiesCalls = 0;
    const result = preview(await importer.inspect({ target: null }));
    expect(result.projects).toHaveLength(50);
    expect(readCopiesCalls).toBe(1);
  });

  it('AC10: pesos distintos en el libro dan el aviso «params» y los Parámetros del equipo no cambian', async () => {
    const paramsFile = path.join(team, PARAMS_FILE);
    const before = { params: readTeamParams(team), exists: existsSync(paramsFile) };
    const book = await importBooks.customParams();
    choose(book.name, book.bytes);
    const result = preview(await importer.inspect({ target: null }));
    expect(result.projects[0]?.notices.filter((n) => n.kind === 'params').length).toBeGreaterThan(0);
    expect(readTeamParams(team)).toEqual(before.params);
    expect(existsSync(paramsFile)).toBe(before.exists);
  });

  it('un inspect nuevo reemplaza la vista previa anterior: su token ya no sirve', async () => {
    choose('a.xlsx', await original([sampleProject('P-010')]));
    choose('b.xlsx', await original([sampleProject('P-011')]));
    const first = preview(await importer.inspect({ target: null }));
    const second = preview(await importer.inspect({ target: null }));
    expect(second.token).not.toBe(first.token);
    expect(second.file).toBe('b.xlsx');
  });

  it('un error inesperado al leer la app → Unexpected, sin lanzar', async () => {
    choose('libro.xlsx', await original([sampleProject('P-010')]));
    const broken = createImportService({
      ...deps,
      repo: {
        ...repo,
        listIds: () => {
          throw new Error('disco');
        },
      },
    });
    expect(await broken.inspect({ target: null })).toEqual({ ok: false, code: 'Unexpected' });
  });
});

/** Vista previa en modo crear (o completar) del libro dado; devuelve el token. */
async function inspectBook(list: readonly SyntheticProject[], target: string | null = null): Promise<string> {
  choose('libro.xlsx', await original(list));
  return preview(await importer.inspect({ target })).token;
}

type ApplyArgs = Parameters<ImportService['apply']>[0];
/** `apply` y, como `handle`, sube la revisión si aplicó algo. */
function apply(args: ApplyArgs) {
  const outcome = importer.apply(args);
  if (outcome.ok && outcome.value.applied.length > 0) rev++;
  return outcome;
}
function applied(args: ApplyArgs) {
  const outcome = apply(args);
  if (!outcome.ok) throw new Error(JSON.stringify(outcome));
  return outcome.value;
}

/** Una escritura de la base falla para ese ID (disparador real de SQLite). */
const failInsertOf = (id: string) => {
  db.exec(
    `CREATE TRIGGER fail_${id.replace('-', '_')} BEFORE INSERT ON project WHEN NEW.id = '${id}'
     BEGIN SELECT RAISE(ABORT, 'falla forzada'); END`,
  );
};

const generalOf = (id: string, over: Partial<SyntheticProject['general']>) => ({
  ...sampleProject(id).general,
  ...over,
});
const NOT_ALLOWED_CONFLICT = 'Este proyecto no admite esa acción: ID ocupado en la carpeta del equipo.';
const WRITE_FAILED = 'No se pudo guardar este proyecto; no se escribió nada de él.';

describe('ImportService.apply (T218)', () => {
  it('AC1, AC13: crea solo los dos marcados con sus datos, en la lista, con copia publicada válida', async () => {
    const token = await inspectBook([sampleProject('P-010'), sampleProject('P-011'), sampleProject('P-012')]);

    const result = applied({
      token,
      selections: [
        { sourceId: 'P-010', action: 'create' },
        { sourceId: 'P-012', action: 'create' },
      ],
      continueOnFailure: false,
    });

    expect(result.failed).toEqual([]);
    expect(result.undoAvailable).toBe(true);
    expect(result.applied.map((a) => [a.sourceId, a.id, a.kind, a.publication])).toEqual([
      ['P-010', 'P-010', 'created', 'Publicado'],
      ['P-012', 'P-012', 'created', 'Publicado'],
    ]);
    // Disposición «original» (sin Patrocinador ni Ubicación): 13 datos generales sin contar el nombre + 8 factores y
    // 4 anclas + 2 PC = 27 campos; 2 hitos + 2 RAID + 2 pruebas + 1 beneficio = 7 elementos.
    expect(result.applied[0]).toMatchObject({ filled: 27, added: 7 });
    expect(projects.list().map((p) => p.id)).toEqual(['P-010', 'P-012']);
    const saved = repo.get('P-010');
    expect(saved?.general.name).toBe('Proyecto de ejemplo P-010');
    expect(saved?.milestones.map((m) => m.milestoneId)).toEqual(['H-01', 'H-02']);
    for (const id of ['P-010', 'P-012']) {
      expect(publishedCopyV2Schema.safeParse(readCopy(id)).success).toBe(true);
      expect(repo.get(id)?.publicationStatus).toBe('Publicado');
    }
    expect(existsSync(copyPath('P-011'))).toBe(false);
  });

  it('AC3: un ID que ya está en la app se completa (solo se llenan vacíos); el mismo libro otra vez = «Sin cambios»', async () => {
    appProject('P-001', {
      general: generalOf('P-001', { businessOwner: null, projectManager: 'Gerente App' }),
    });
    const book = [
      sampleProject('P-001', { general: generalOf('P-001', { projectManager: 'Gerente Libro' }) }),
    ];
    const token = await inspectBook(book);
    const result = applied({
      token,
      selections: [{ sourceId: 'P-001', action: 'complete' }],
      continueOnFailure: false,
    });
    expect(result.applied[0]).toMatchObject({ sourceId: 'P-001', id: 'P-001', kind: 'completed' });
    expect(result.applied[0]?.filled).toBeGreaterThan(0);
    const saved = repo.get('P-001');
    expect(saved?.general.projectManager).toBe('Gerente App');
    expect(saved?.general.businessOwner).toBe('Área Uno');
    expect(saved?.milestones.map((m) => m.milestoneId)).toEqual(['H-01', 'H-02']);

    choose('libro.xlsx', await original(book));
    const second = preview(await importer.inspect({ target: null }));
    expect(second.projects[0]?.state).toBe('upToDate');
    expect(second.nothingToImport).toBe(true);
  });

  it('AC3: «newId» crea otro proyecto con el ID propuesto y deja el de la app intacto', async () => {
    appProject('P-001');
    const before = repo.get('P-001');
    const token = await inspectBook([
      sampleProject('P-001', { general: generalOf('P-001', { name: 'Copia del libro' }) }),
    ]);
    const result = applied({
      token,
      selections: [{ sourceId: 'P-001', action: 'newId' }],
      continueOnFailure: false,
    });
    expect(result.applied[0]).toMatchObject({ sourceId: 'P-001', id: 'P-002', kind: 'created' });
    expect(repo.get('P-001')).toEqual(before);
    expect(repo.get('P-002')?.general.name).toBe('Copia del libro');
    expect(publishedCopyV2Schema.safeParse(readCopy('P-002')).success).toBe(true);
  });

  it('G2 (punto 4): el summary de «ya existe» anuncia lo que «newId» crea (mismos conteos que el resultado)', async () => {
    appProject('P-001');
    choose(
      'libro.xlsx',
      await original([sampleProject('P-001', { general: generalOf('P-001', { name: 'Copia del libro' }) })]),
    );
    const shown = preview(await importer.inspect({ target: null }));
    const project = shown.projects[0];
    expect(project).toMatchObject({ state: 'exists', choices: ['complete', 'newId'], proposedId: 'P-002' });
    const s = project?.summary;
    if (s === undefined) throw new Error('«ya existe» con newId debería traer summary');
    const result = applied({
      token: shown.token,
      selections: [{ sourceId: 'P-001', action: 'newId' }],
      continueOnFailure: false,
    });
    expect(result.applied[0]).toMatchObject({
      id: 'P-002',
      kind: 'created',
      filled: s.general + s.classification + s.controlPoints,
      added: s.milestones + s.raid + s.tests + s.benefits,
    });
  });

  it('AC3: lo que no se marca no se escribe', async () => {
    appProject('P-001');
    const before = repo.get('P-001');
    const token = await inspectBook([sampleProject('P-001'), sampleProject('P-010')]);
    applied({ token, selections: [{ sourceId: 'P-010', action: 'create' }], continueOnFailure: false });
    expect(repo.get('P-001')).toEqual(before);
    expect(repo.listIds()).toEqual(['P-001', 'P-010']);
  });

  it('AC8: un ID ocupado por la copia de otra persona solo admite ID nuevo; «complete» falla con su motivo', async () => {
    foreignCopy('P-010');
    const token = await inspectBook([sampleProject('P-010')]);
    const refused = apply({
      token,
      selections: [{ sourceId: 'P-010', action: 'complete' }],
      continueOnFailure: false,
    });
    expect(refused).toEqual({
      ok: true,
      value: {
        applied: [],
        failed: [{ sourceId: 'P-010', reason: NOT_ALLOWED_CONFLICT }],
        notApplied: [],
        undoAvailable: false,
      },
    });
    expect(repo.listIds()).toEqual([]);
    const result = applied({
      token,
      selections: [{ sourceId: 'P-010', action: 'newId' }],
      continueOnFailure: false,
    });
    expect(result.applied[0]).toMatchObject({ sourceId: 'P-010', id: 'P-011', kind: 'created' });
    expect(repo.listIds()).toEqual(['P-011']);
  });

  it('AC5: H-01 distinto no se toca y H-02 nuevo se agrega al final', async () => {
    appProject('P-001');
    const first = sampleProject('P-001').milestones[0];
    if (first === undefined) throw new Error('sin hito');
    const appMilestone = { ...first, name: 'Arranque en la app' };
    repo.saveDraft('P-001:milestones', {}); // D-6: los hitos a mano solo con un borrador viejo
    const updated = projects.update('P-001', 'milestones', [appMilestone]);
    if (!updated.ok) throw new Error(JSON.stringify(updated));
    rev++;
    const token = await inspectBook([sampleProject('P-001')]);
    applied({ token, selections: [{ sourceId: 'P-001', action: 'complete' }], continueOnFailure: false });
    const milestones = repo.get('P-001')?.milestones;
    expect(milestones?.[0]).toEqual(appMilestone);
    expect(milestones?.map((m) => m.milestoneId)).toEqual(['H-01', 'H-02']);
  });

  it('AC12, EP-1: dos llamadas con el mismo token — primero nada escrito y la ranura viva, luego «Importar los demás»', async () => {
    const token = await inspectBook([sampleProject('P-010'), sampleProject('P-011'), sampleProject('P-012')]);
    failInsertOf('P-011');
    const selections = [
      { sourceId: 'P-010', action: 'create' as const },
      { sourceId: 'P-011', action: 'create' as const },
      { sourceId: 'P-012', action: 'create' as const },
    ];
    const revBefore = rev;

    const first = apply({ token, selections, continueOnFailure: false });
    expect(first).toEqual({
      ok: true,
      value: {
        applied: [],
        failed: [{ sourceId: 'P-011', reason: WRITE_FAILED }],
        notApplied: ['P-010', 'P-012'],
        undoAvailable: false,
      },
    });
    expect(repo.listIds()).toEqual([]);
    expect(rev).toBe(revBefore);
    expect(readdirSync(team)).toEqual([]);

    const second = applied({ token, selections, continueOnFailure: true });
    expect(second.applied.map((a) => a.id)).toEqual(['P-010', 'P-012']);
    expect(second.failed).toEqual([{ sourceId: 'P-011', reason: WRITE_FAILED }]);
    expect(second.notApplied).toEqual([]);
    expect(second.undoAvailable).toBe(true);
    expect(repo.listIds()).toEqual(['P-010', 'P-012']);

    expect(importer.apply({ token, selections, continueOnFailure: true })).toEqual({
      ok: false,
      code: 'PreviewExpired',
    });
  });

  it('PreviewExpired: un token ajeno o caducado (15 min) no existe', async () => {
    const token = await inspectBook([sampleProject('P-010')]);
    const selections = [{ sourceId: 'P-010', action: 'create' as const }];
    expect(importer.apply({ token: 'otro', selections, continueOnFailure: false })).toEqual({
      ok: false,
      code: 'PreviewExpired',
    });
    clock += 15 * 60 * 1000;
    expect(importer.apply({ token, selections, continueOnFailure: false })).toEqual({
      ok: false,
      code: 'PreviewExpired',
    });
    expect(repo.listIds()).toEqual([]);
  });

  it('PreviewStale: la ranura guarda la revisión del inspect; otro cambio de datos en medio pide rehacer la vista previa', async () => {
    rev = 7;
    const token = await inspectBook([sampleProject('P-010')]);
    const selections = [{ sourceId: 'P-010', action: 'create' as const }];
    rev = 8;
    expect(importer.apply({ token, selections, continueOnFailure: false })).toEqual({
      ok: false,
      code: 'PreviewStale',
    });
    expect(repo.listIds()).toEqual([]);
    rev = 7;
    expect(applied({ token, selections, continueOnFailure: false }).applied).toHaveLength(1);
  });

  it('InvalidSelection: un sourceId repetido o que no está en el libro (o fuera del objetivo al completar)', async () => {
    appProject('P-001');
    const token = await inspectBook([sampleProject('P-010'), sampleProject('P-011')]);
    const twice = [
      { sourceId: 'P-010', action: 'create' as const },
      { sourceId: 'P-010', action: 'create' as const },
    ];
    expect(importer.apply({ token, selections: twice, continueOnFailure: false })).toEqual({
      ok: false,
      code: 'InvalidSelection',
    });
    expect(
      importer.apply({
        token,
        selections: [{ sourceId: 'P-099', action: 'create' }],
        continueOnFailure: false,
      }),
    ).toEqual({ ok: false, code: 'InvalidSelection' });

    const completing = await inspectBook([sampleProject('P-001'), sampleProject('P-010')], 'P-001');
    expect(
      importer.apply({
        token: completing,
        selections: [{ sourceId: 'P-010', action: 'create' }],
        continueOnFailure: false,
      }),
    ).toEqual({ ok: false, code: 'InvalidSelection' });
    expect(repo.listIds()).toEqual(['P-001']);
  });

  it('recalcula con el estado ACTUAL: una copia ajena que aparece tras la vista previa vuelve «conflict» lo que era «new»', async () => {
    const token = await inspectBook([sampleProject('P-010'), sampleProject('P-011')]);
    foreignCopy('P-010');
    readCopiesCalls = 0;
    const result = applied({
      token,
      selections: [
        { sourceId: 'P-010', action: 'create' },
        { sourceId: 'P-011', action: 'create' },
      ],
      continueOnFailure: true,
    });
    expect(readCopiesCalls).toBe(1);
    expect(result.failed).toEqual([{ sourceId: 'P-010', reason: NOT_ALLOWED_CONFLICT }]);
    expect(repo.listIds()).toEqual(['P-011']);
  });

  it('recalcula con el estado ACTUAL: un borrador guardado tras la vista previa descarta su sección', async () => {
    appProject('P-001');
    const token = await inspectBook([sampleProject('P-001')]);
    repo.saveDraft(draftKey('P-001', 'milestones'), { name: 'a medias' });
    applied({ token, selections: [{ sourceId: 'P-001', action: 'complete' }], continueOnFailure: false });
    expect(repo.get('P-001')?.milestones).toEqual([]);
    expect(repo.get('P-001')?.raid.length).toBeGreaterThan(0);
  });

  it('draftBlocked (reservas T238): cuenta los proyectos cuyo único cambio lo bloquea un borrador', async () => {
    appProject('P-001');
    const book = sampleProject('P-001');
    const token = await inspectBook([book]);
    applied({ token, selections: [{ sourceId: 'P-001', action: 'complete' }], continueOnFailure: false });
    const first = book.milestones[0];
    if (first === undefined) throw new Error('el ejemplo trae hitos');
    const more = { ...book, milestones: [...book.milestones, { ...first, milestoneId: 'H-99' }] };

    choose('libro.xlsx', await original([more]));
    const free = preview(await importer.inspect({ target: null }));
    expect(free.projects[0]?.state).toBe('exists');
    expect(free.draftBlocked).toBe(0);

    repo.saveDraft(draftKey('P-001', 'milestones'), { name: 'a medias' });
    choose('libro.xlsx', await original([more]));
    const blocked = preview(await importer.inspect({ target: null }));
    expect(blocked.projects[0]?.state).toBe('upToDate');
    expect(blocked.nothingToImport).toBe(true);
    expect(blocked.draftBlocked).toBe(1);
  });

  it('newId: el ID final sale de carpeta ∪ app ∪ libro leídos al aplicar y no choca con otro proyecto del libro', async () => {
    appProject('P-001');
    const token = await inspectBook([sampleProject('P-001'), sampleProject('P-005')]);
    foreignCopy('P-006');
    const result = applied({
      token,
      selections: [
        { sourceId: 'P-001', action: 'newId' },
        { sourceId: 'P-005', action: 'create' },
      ],
      continueOnFailure: false,
    });
    expect(result.applied.map((a) => [a.sourceId, a.id])).toEqual([
      ['P-001', 'P-007'],
      ['P-005', 'P-005'],
    ]);
    expect(repo.listIds()).toEqual(['P-001', 'P-005', 'P-007']);
  });

  it('EDGE-3: un proyecto cerrado se completa sin reabrirse', async () => {
    appProject('P-001', { general: generalOf('P-001', { status: 'Cerrado', businessOwner: null }) });
    const token = await inspectBook([sampleProject('P-001')]);
    applied({ token, selections: [{ sourceId: 'P-001', action: 'complete' }], continueOnFailure: false });
    expect(repo.get('P-001')?.general.status).toBe('Cerrado');
    expect(repo.get('P-001')?.general.businessOwner).toBe('Área Uno');
  });

  it('EDGE-5: con base vacía todo sale «Nuevo» salvo lo ocupado en la carpeta; otros autores solo ocupan IDs', async () => {
    foreignCopy('P-020');
    const token = await inspectBook([sampleProject('P-010'), sampleProject('P-020')]);
    const result = applied({
      token,
      selections: [
        { sourceId: 'P-010', action: 'create' },
        { sourceId: 'P-020', action: 'newId' },
      ],
      continueOnFailure: false,
    });
    expect(result.applied.map((a) => a.id)).toEqual(['P-010', 'P-021']);
    expect(existsSync(path.join(team, 'otra', 'pmo-proyecto', 'P-020.json'))).toBe(true);
  });

  it('un proyecto «invalid» no se puede aplicar: va a «failed» con su motivo', async () => {
    const book = await importBooks.invalidProjectId();
    choose(book.name, book.bytes);
    const token = preview(await importer.inspect({ target: null })).token;
    const result = applied({
      token,
      selections: [
        { sourceId: 'P-020', action: 'create' },
        { sourceId: 'PROY-7', action: 'create' },
      ],
      continueOnFailure: true,
    });
    expect(result.applied.map((a) => a.id)).toEqual(['P-020']);
    expect(result.failed).toEqual([
      { sourceId: 'PROY-7', reason: 'El ID «PROY-7» no tiene el formato P-### de la app.' },
    ]);
  });

  it('AC9: sin carpeta del equipo, completar aplica y deja «Pendiente de publicar»', async () => {
    appProject('P-001', { general: generalOf('P-001', { businessOwner: null }) });
    teamFolder = null;
    const token = await inspectBook([sampleProject('P-001')], 'P-001');
    const result = applied({
      token,
      selections: [{ sourceId: 'P-001', action: 'complete' }],
      continueOnFailure: false,
    });
    expect(result.applied[0]).toMatchObject({ kind: 'completed', publication: 'Pendiente de publicar' });
    expect(repo.get('P-001')?.publicationStatus).toBe('Pendiente de publicar');
  });

  it('NoTeamFolder: en modo crear, si la carpeta desaparece antes de aplicar no se escribe nada', async () => {
    const token = await inspectBook([sampleProject('P-010')]);
    teamFolder = null;
    expect(
      importer.apply({
        token,
        selections: [{ sourceId: 'P-010', action: 'create' }],
        continueOnFailure: false,
      }),
    ).toEqual({ ok: false, code: 'NoTeamFolder' });
    expect(repo.listIds()).toEqual([]);
  });

  it('AC12: sin «Importar los demás», una acción no permitida no deja escribir a nadie y nombra a los válidos que esperan', async () => {
    foreignCopy('P-010');
    const token = await inspectBook([sampleProject('P-010'), sampleProject('P-011')]);
    const revBefore = rev;
    const outcome = apply({
      token,
      selections: [
        { sourceId: 'P-010', action: 'complete' },
        { sourceId: 'P-011', action: 'create' },
      ],
      continueOnFailure: false,
    });
    expect(outcome).toEqual({
      ok: true,
      value: {
        applied: [],
        failed: [{ sourceId: 'P-010', reason: NOT_ALLOWED_CONFLICT }],
        notApplied: ['P-011'],
        undoAvailable: false,
      },
    });
    expect(repo.listIds()).toEqual([]);
    expect(rev).toBe(revBefore);
    expect(existsSync(copyPath('P-011'))).toBe(false);
  });

  it('AC12: un fallo genérico de la escritura del lote (sin índice) pone en «failed» a ese proyecto con FAILED_WRITE', async () => {
    const token = await inspectBook([sampleProject('P-010')]);
    writeImportFails = true;
    expect(
      apply({ token, selections: [{ sourceId: 'P-010', action: 'create' }], continueOnFailure: false }),
    ).toEqual({
      ok: true,
      value: {
        applied: [],
        failed: [{ sourceId: 'P-010', reason: WRITE_FAILED }],
        notApplied: [],
        undoAvailable: false,
      },
    });
    expect(repo.listIds()).toEqual([]);
  });

  it('AC12: «failed» sale en el orden de la selección aunque mezcle fallos del plan y de la escritura', async () => {
    foreignCopy('P-010');
    const token = await inspectBook([sampleProject('P-010'), sampleProject('P-011'), sampleProject('P-012')]);
    failInsertOf('P-011');
    const result = applied({
      token,
      selections: [
        { sourceId: 'P-011', action: 'create' },
        { sourceId: 'P-012', action: 'create' },
        { sourceId: 'P-010', action: 'complete' },
      ],
      continueOnFailure: true,
    });
    expect(result.failed).toEqual([
      { sourceId: 'P-011', reason: WRITE_FAILED },
      { sourceId: 'P-010', reason: NOT_ALLOWED_CONFLICT },
    ]);
    expect(result.applied.map((a) => a.id)).toEqual(['P-012']);
  });

  it('Unexpected: si leer los Parámetros del equipo falla al aplicar, responde Unexpected (no un éxito vacío) y no escribe', async () => {
    let calls = 0;
    const broken = createImportService({
      ...deps,
      teamParams: () => {
        if (++calls > 1) throw new Error('disco');
        return readTeamParams(teamFolder).params;
      },
    });
    choose('libro.xlsx', await original([sampleProject('P-010')]));
    const token = preview(await broken.inspect({ target: null })).token;
    expect(
      broken.apply({
        token,
        selections: [{ sourceId: 'P-010', action: 'create' }],
        continueOnFailure: false,
      }),
    ).toEqual({ ok: false, code: 'Unexpected' });
    expect(repo.listIds()).toEqual([]);
  });

  it('AC9: si refresh lanza tras escribir, el proyecto queda aplicado y «Pendiente de publicar»', async () => {
    const broken = createImportService({
      ...deps,
      refresh: () => {
        throw new Error('disco');
      },
    });
    choose('libro.xlsx', await original([sampleProject('P-010')]));
    const token = preview(await broken.inspect({ target: null })).token;
    const outcome = broken.apply({
      token,
      selections: [{ sourceId: 'P-010', action: 'create' }],
      continueOnFailure: false,
    });
    expect(outcome.ok && outcome.value.applied).toMatchObject([
      { id: 'P-010', publication: 'Pendiente de publicar' },
    ]);
    expect(outcome.ok && outcome.value.undoAvailable).toBe(true);
    expect(repo.listIds()).toEqual(['P-010']);
  });

  it('AC7: un fallo al leer la revisión después de escribir no pierde el deshacer de lo ya escrito', async () => {
    // Dentro de apply, la primera lectura (la comprobación de PreviewStale) va bien; cualquier otra lanza.
    let readsInApply: number | null = null;
    const broken = createImportService({
      ...deps,
      revision: () => {
        if (readsInApply !== null && ++readsInApply > 1) throw new Error('contador');
        return rev;
      },
    });
    choose('libro.xlsx', await original([sampleProject('P-010')]));
    const token = preview(await broken.inspect({ target: null })).token;
    readsInApply = 0;
    const outcome = broken.apply({
      token,
      selections: [{ sourceId: 'P-010', action: 'create' }],
      continueOnFailure: false,
    });
    readsInApply = null;
    expect(outcome.ok && outcome.value.applied.map((a) => a.id)).toEqual(['P-010']);
    expect(outcome.ok && outcome.value.undoAvailable).toBe(true);
    rev++;
    expect(broken.status()).toEqual({
      ok: true,
      value: { undo: { created: ['P-010'], completed: [], source: 'portafolio' } },
    });
    expect(broken.undo()).toEqual({ ok: true, value: { restored: [], removed: ['P-010'], pending: [] } });
    expect(repo.listIds()).toEqual([]);
  });
});

/** Importa (crear) los proyectos dados del libro y deja la revisión como la dejaría `handle`. */
async function importCreated(ids: string[]) {
  const token = await inspectBook(ids.map((id) => sampleProject(id)));
  return applied({
    token,
    selections: ids.map((sourceId) => ({ sourceId, action: 'create' as const })),
    continueOnFailure: false,
  });
}

/** Un proyecto de la app con datos propios y casillas vacías que el libro llenará. */
function appProjectWithData(id: string): Project {
  appProject(id, { general: generalOf(id, { businessOwner: null, projectManager: 'Gerente App' }) });
  const first = sampleProject(id).milestones[0];
  if (first === undefined) throw new Error('sin hito');
  repo.saveDraft(`${id}:milestones`, {}); // D-6: los hitos a mano solo con un borrador viejo
  const updated = projects.update(id, 'milestones', [{ ...first, name: 'Arranque en la app' }]);
  if (!updated.ok) throw new Error(JSON.stringify(updated));
  rev++;
  return repo.get(id) as Project;
}

/** `undo` y, como `handle`, sube la revisión si respondió ok. */
function undo() {
  const outcome = importer.undo();
  if (outcome.ok) rev++;
  return outcome;
}

/** La copia publicada trae los mismos datos que la base. */
function copyMatches(id: string): void {
  const copy = readCopy(id);
  const saved = repo.get(id);
  if (saved === null) throw new Error(`${id} no existe`);
  for (const section of COPY_SECTIONS) {
    // La copia no escribe el modo de cronograma ni las fechas reales cuando valen lo de siempre: al leerla valen el defecto.
    const written =
      section === 'general' ? { ...DEFAULT_SCHEDULE_FIELDS, ...copy.data.general } : copy.data[section];
    expect(written).toEqual(saved[section]);
  }
}

describe('ImportService.undo (T220)', () => {
  it('AC7, AC9: deshacer lo completado deja las siete secciones idénticas y la copia publicada coincide', async () => {
    const before = appProjectWithData('P-001');
    const token = await inspectBook([sampleProject('P-001')]);
    applied({ token, selections: [{ sourceId: 'P-001', action: 'complete' }], continueOnFailure: false });
    expect(repo.get('P-001')?.general.businessOwner).toBe('Área Uno');

    const outcome = undo();

    expect(outcome).toEqual({ ok: true, value: { restored: ['P-001'], removed: [], pending: [] } });
    const after = repo.get('P-001');
    if (after === null) throw new Error('P-001 desapareció');
    expect(sameProjectData(after, before)).toEqual({ equal: true, differences: [] });
    expect(after.publicationStatus).toBe('Publicado');
    copyMatches('P-001');
  });

  it('AC7, AC9: deshacer lo creado lo quita de la base y retira su copia publicada', async () => {
    await importCreated(['P-010', 'P-011']);
    expect(existsSync(copyPath('P-010'))).toBe(true);

    const outcome = undo();

    expect(outcome).toEqual({ ok: true, value: { restored: [], removed: ['P-010', 'P-011'], pending: [] } });
    expect(repo.listIds()).toEqual([]);
    expect(existsSync(copyPath('P-010'))).toBe(false);
    expect(existsSync(copyPath('P-011'))).toBe(false);
  });

  it('AC9: orden «Pendiente → retirar copia → borrar»: al retirar la copia el proyecto ya está «Pendiente» y aún existe', async () => {
    const log: string[] = [];
    const traced = createImportService({
      ...deps,
      repo: {
        ...repo,
        setPublication: (id, status, at) => {
          log.push(`setPublication ${id} ${status}`);
          return repo.setPublication(id, status, at);
        },
        writeImport: (writes) => {
          log.push(`writeImport ${writes.map((w) => `${w.kind} ${w.id}`).join(', ')}`);
          repo.writeImport(writes);
        },
      },
      unpublish: (id) => {
        const project = repo.get(id);
        log.push(`unpublish ${id} (${project === null ? 'no existe' : project.publicationStatus})`);
        return publisher.unpublish(id);
      },
    });
    choose('libro.xlsx', await original([sampleProject('P-020')]));
    const token = preview(await traced.inspect({ target: null })).token;
    const done = traced.apply({
      token,
      selections: [{ sourceId: 'P-020', action: 'create' }],
      continueOnFailure: false,
    });
    expect(done.ok).toBe(true);
    rev++;
    log.length = 0;

    expect(traced.undo()).toEqual({ ok: true, value: { restored: [], removed: ['P-020'], pending: [] } });

    expect(log).toEqual([
      'setPublication P-020 Pendiente de publicar',
      'unpublish P-020 (Pendiente de publicar)',
      'writeImport remove P-020',
    ]);
  });

  it('CannotUnpublish: si una copia no se puede retirar se aborta TODO, se republica lo retirado y el registro se conserva', async () => {
    await importCreated(['P-010', 'P-011']);
    unpublish = (id) => (id === 'P-011' ? false : publisher.unpublish(id));

    const outcome = importer.undo();

    expect(outcome).toEqual({
      ok: false,
      code: 'CannotUnpublish',
      message:
        'No se pudo retirar la copia publicada de P-011 de la carpeta del equipo. No se deshizo nada; vuelva a intentarlo con la carpeta disponible.',
    });
    expect(repo.listIds()).toEqual(['P-010', 'P-011']);
    expect(existsSync(copyPath('P-010'))).toBe(true);
    expect(repo.get('P-010')?.publicationStatus).toBe('Publicado');
    expect(importer.status()).toEqual({
      ok: true,
      value: { undo: { created: ['P-010', 'P-011'], completed: [], source: 'portafolio' } },
    });

    unpublish = (id) => publisher.unpublish(id);
    expect(undo()).toEqual({ ok: true, value: { restored: [], removed: ['P-010', 'P-011'], pending: [] } });
  });

  it('AC9: la carpeta del equipo desaparece a mitad del deshacer: nada cambia y lo retirado queda «Pendiente de publicar»', async () => {
    await importCreated(['P-010', 'P-011']);
    unpublish = (id) => {
      const done = publisher.unpublish(id);
      teamFolder = null;
      return done;
    };

    const outcome = importer.undo();

    expect(outcome).toMatchObject({ ok: false, code: 'CannotUnpublish' });
    expect(repo.listIds()).toEqual(['P-010', 'P-011']);
    expect(repo.get('P-010')?.publicationStatus).toBe('Pendiente de publicar');
    expect(repo.get('P-011')?.publicationStatus).toBe('Pendiente de publicar');
    expect(importer.status().ok && importer.status()).toMatchObject({
      value: { undo: { created: ['P-010', 'P-011'] } },
    });
  });

  it('AC9: sin carpeta del equipo, deshacer lo completado lo restaura y queda en `pending` y «Pendiente de publicar»', async () => {
    const before = appProjectWithData('P-001');
    const token = await inspectBook([sampleProject('P-001')]);
    applied({ token, selections: [{ sourceId: 'P-001', action: 'complete' }], continueOnFailure: false });
    teamFolder = null;

    const outcome = undo();

    expect(outcome).toEqual({ ok: true, value: { restored: ['P-001'], removed: [], pending: ['P-001'] } });
    expect(repo.get('P-001')?.publicationStatus).toBe('Pendiente de publicar');
    expect(sameProjectData(repo.get('P-001') as Project, before).equal).toBe(true);
  });

  it('un proyecto creado que nunca se publicó se quita sin tocar la carpeta', async () => {
    await importCreated(['P-010']);
    // La copia se borró por fuera y el proyecto quedó sin publicar: no hay nada que retirar.
    rmSync(copyPath('P-010'));
    repo.setPublication('P-010', 'Pendiente de publicar', null);
    let calls = 0;
    unpublish = (id) => {
      calls++;
      return publisher.unpublish(id);
    };
    expect(undo()).toEqual({ ok: true, value: { restored: [], removed: ['P-010'], pending: [] } });
    expect(calls).toBe(0);
  });

  it('NothingToUndo: sin importación, o tras deshacer (el registro se borra)', async () => {
    expect(importer.undo()).toEqual({ ok: false, code: 'NothingToUndo' });
    await importCreated(['P-010']);
    expect(undo().ok).toBe(true);
    expect(importer.undo()).toEqual({ ok: false, code: 'NothingToUndo' });
  });

  it('UndoStale: otro cambio de datos después de importar; el registro se borra', async () => {
    await importCreated(['P-010']);
    rev++;
    expect(importer.undo()).toEqual({ ok: false, code: 'UndoStale' });
    expect(repo.listIds()).toEqual(['P-010']);
    expect(importer.undo()).toEqual({ ok: false, code: 'NothingToUndo' });
  });

  it('un fallo inesperado al escribir el deshacer no cambia nada, republica lo retirado y conserva el registro', async () => {
    await importCreated(['P-010']);
    writeImportFails = true;
    expect(importer.undo()).toEqual({ ok: false, code: 'Unexpected' });
    expect(repo.listIds()).toEqual(['P-010']);
    expect(existsSync(copyPath('P-010'))).toBe(true);
    expect(repo.get('P-010')?.publicationStatus).toBe('Publicado');
    writeImportFails = false;
    expect(undo()).toEqual({ ok: true, value: { restored: [], removed: ['P-010'], pending: [] } });
  });
});

describe('ImportService con el UndoStore compartido (T340)', () => {
  it('CR-34: un registro de source «cronograma» se ofrece y se deshace con ImportService.undo como uno de portafolio', () => {
    appProjectWithData('P-001');
    const store = createUndoStore();
    const shared = createImportService({ ...deps, undo: store });
    store.set({
      source: 'cronograma',
      revisionAfter: rev + 1,
      entries: [{ kind: 'completed', id: 'P-001', before: {} }],
    });
    rev++;
    expect(shared.status()).toEqual({
      ok: true,
      value: { undo: { created: [], completed: ['P-001'], source: 'cronograma' } },
    });
    expect(shared.undo()).toMatchObject({ ok: true, value: { restored: ['P-001'], removed: [] } });
    expect(store.get()).toBeNull();
    expect(shared.status()).toEqual({ ok: true, value: { undo: null } });
  });

  it('deshacer un cronograma vuelve a registrar el avance del día (reportes CR-05)', () => {
    appProjectWithData('P-001');
    const recorded: [string, string][] = [];
    const store = createUndoStore();
    const shared = createImportService({
      ...deps,
      repo: { ...deps.repo, recordProgress: (id, day) => recorded.push([id, day]) },
      undo: store,
    });
    const before = repo.get('P-001')?.schedule;
    if (before === undefined) throw new Error('sin proyecto');
    store.set({
      source: 'cronograma',
      revisionAfter: rev,
      entries: [{ kind: 'completed', id: 'P-001', before: { schedule: before } }],
    });
    expect(shared.undo()).toMatchObject({ ok: true });
    expect(recorded).toEqual([['P-001', TODAY]]);
  });

  it('CR-34: aplicar una importación de portafolio reemplaza el registro del cronograma en el mismo almacén', async () => {
    const store = createUndoStore();
    const shared = createImportService({ ...deps, undo: store });
    store.set({
      source: 'cronograma',
      revisionAfter: rev,
      entries: [{ kind: 'completed', id: 'P-001', before: {} }],
    });
    const token = preview(
      await (async () => {
        choose('nuevo.xlsx', await original([sampleProject('P-010')]));
        return shared.inspect({ target: null });
      })(),
    ).token;
    const outcome = shared.apply({
      token,
      selections: [{ sourceId: 'P-010', action: 'create' }],
      continueOnFailure: false,
    });
    expect(outcome.ok).toBe(true);
    expect(store.get()?.source).toBe('portafolio');
  });
});

describe('ImportService.status (T220)', () => {
  it('AC7: ofrece el deshacer mientras revision() === revisionAfter (apply + el incremento de handle), aunque pasen lecturas', async () => {
    appProjectWithData('P-001');
    const token = await inspectBook([sampleProject('P-001'), sampleProject('P-010')]);
    expect(importer.status()).toEqual({ ok: true, value: { undo: null } });
    applied({
      token,
      selections: [
        { sourceId: 'P-001', action: 'complete' },
        { sourceId: 'P-010', action: 'create' },
      ],
      continueOnFailure: false,
    });
    const offer = {
      ok: true,
      value: { undo: { created: ['P-010'], completed: ['P-001'], source: 'portafolio' } },
    };
    expect(importer.status()).toEqual(offer);
    // Operaciones de solo lectura (vista previa, estado) no cambian la revisión.
    choose('otro.xlsx', await original([sampleProject('P-030')]));
    await importer.inspect({ target: null });
    expect(importer.status()).toEqual(offer);
    expect(importer.status()).toEqual(offer);
  });

  it('AC7: tras otro cambio de datos deja de ofrecerlo; sin registro es null', async () => {
    await importCreated(['P-010']);
    expect(importer.status().ok && importer.status()).toMatchObject({
      value: { undo: { created: ['P-010'] } },
    });
    rev++;
    expect(importer.status()).toEqual({ ok: true, value: { undo: null } });
  });

  it('AC7: una segunda importación aplicada reemplaza el registro: status y undo ofrecen solo la última', async () => {
    await importCreated(['P-010']);
    await importCreated(['P-011']);
    expect(importer.status()).toEqual({
      ok: true,
      value: { undo: { created: ['P-011'], completed: [], source: 'portafolio' } },
    });
    expect(undo()).toEqual({ ok: true, value: { restored: [], removed: ['P-011'], pending: [] } });
    expect(repo.listIds()).toEqual(['P-010']);
    expect(existsSync(copyPath('P-010'))).toBe(true);
    expect(importer.status()).toEqual({ ok: true, value: { undo: null } });
  });

  it('un apply que no aplicó nada no reemplaza el registro anterior', async () => {
    await importCreated(['P-010']);
    const token = await inspectBook([sampleProject('P-011')]);
    failInsertOf('P-011');
    const outcome = importer.apply({
      token,
      selections: [{ sourceId: 'P-011', action: 'create' }],
      continueOnFailure: false,
    });
    expect(outcome.ok && outcome.value.applied).toEqual([]);
    expect(importer.status()).toEqual({
      ok: true,
      value: { undo: { created: ['P-010'], completed: [], source: 'portafolio' } },
    });
  });
});
