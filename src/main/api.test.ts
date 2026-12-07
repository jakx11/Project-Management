import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { publishedCopyV1Schema, type PublishedCopyV1 } from '../modules/pmo/main/published-copy';
import { pmoMigrations } from '../modules/pmo/main/schema';
import type { LoadResult } from '../modules/pmo/portfolio/model';
import { buildWorkbook, sampleProject } from '../modules/pmo/portfolio/test-fixtures';
import { OPERATIONS, type IpcResult, type Operation } from '../shared/ipc/channels';
import { createApp, type App, type AppOptions } from './api';

const ROOT = path.resolve(__dirname, '../..');
const COPY = JSON.parse(
  readFileSync(path.join(ROOT, 'fixtures/copia-publicada-v1/ana/pmo-proyecto/P-001.json'), 'utf8'),
) as PublishedCopyV1;

let dir: string;
let userData: string;
let team: string;
let folderChoice: string | null;
let saveChoice: string | null;
/** Ruta que devuelve el cuadro «Guardar PDF» (o `null` = cancelar) y lo que pidió. */
let pdfChoice: string | null;
let pdfNames: string[];
let pdfRender: () => Promise<Uint8Array>;
let pdfRenders: number;
let app: App;

let clock: string;

/** Un error como los que lanza `node:sqlite` con una base dañada (SQLITE_CORRUPT = 11). */
const corruptError = (): Error =>
  Object.assign(new Error('database disk image is malformed'), {
    code: 'ERR_SQLITE_ERROR',
    errcode: 11,
    errstr: 'database disk image is malformed',
  });

const start = (migrations?: AppOptions['migrations'], extra: Partial<AppOptions> = {}) =>
  createApp({
    userDataDir: userData,
    author: 'ana.perez',
    appVersion: '0.1.0',
    now: () => clock,
    dialogs: {
      chooseFolder: () => Promise.resolve(folderChoice),
      chooseSavePath: () => Promise.resolve(saveChoice),
      choosePdfPath: (defaultName) => {
        pdfNames.push(defaultName);
        return Promise.resolve(pdfChoice);
      },
    },
    printPdf: () => {
      pdfRenders += 1;
      return pdfRender();
    },
    ...(migrations === undefined ? {} : { migrations }),
    ...extra,
  });

const ok = async <T>(operation: Operation, ...args: unknown[]): Promise<T> => {
  const result = (await app.handle(operation, args)) as IpcResult<T>;
  if (!result.ok) throw new Error(`${operation}: ${JSON.stringify(result)}`);
  return result.value;
};

beforeEach(() => {
  clock = '2027-03-01T10:00:00.000Z';
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-api-'));
  userData = path.join(dir, 'datos');
  mkdirSync(userData);
  team = path.join(dir, 'equipo');
  mkdirSync(team);
  folderChoice = team;
  saveChoice = path.join(dir, 'P-001.xlsx');
  pdfChoice = path.join(dir, 'tablero.pdf');
  pdfNames = [];
  pdfRenders = 0;
  pdfRender = () => Promise.resolve(new TextEncoder().encode('%PDF-1.4 prueba'));
  app = start();
});
afterEach(() => {
  app.close();
  rmSync(dir, { recursive: true, force: true });
});

const PDF_REQUEST = {
  tab: 'portafolio',
  filters: {
    file: null,
    manager: 'Ana',
    projectType: null,
    level: 'Estándar',
    health: 'Crítico',
    includeClosed: false,
  },
  cutoff: '2026-12-06',
};

describe('cada operación rechaza argumentos inválidos (const. 16)', () => {
  const BAD: Record<Operation, unknown[][]> = {
    'setup.getState': [['sobra']],
    'setup.chooseTeamFolder': [['C:/otra']],
    'setup.setTheme': [[], ['azul'], [1]],
    'setup.setSidebar': [[], ['x'], [1], [null], ['true'], [true, false]],
    'setup.setSubfolder': [
      [],
      [1],
      ['a/b'],
      ['..'],
      ['a\\b'],
      ['x'.repeat(81)],
      ['C:'],
      ['CON'],
      ['..ana'],
      ['ana.'],
      ['a\u0000b'],
      ['uno', 'dos'],
    ],
    'projects.list': [[1]],
    'projects.proposeId': [['P-001']],
    'projects.create': [[], ['P-1', {}], [null, {}], ['P-001']],
    'projects.get': [[], ['../P-001'], [7]],
    'projects.update': [['P-001'], ['P-001', 'otra', []], ['x', 'general', {}]],
    'projects.reassignId': [['P-001'], ['P-001', 'P-1']],
    'drafts.save': [['P-001:general'], ['C:/x', {}], ['P-001:general', 'texto'], ['P-001:general', []]],
    'drafts.get': [[], ['P-001:otra']],
    'drafts.discard': [[], [{}]],
    'params.get': [['x']],
    'params.save': [[], [{}], [{ weights: {}, budgetRanges: [1, 2, 3, 4], durationRanges: [1, 2, 3, 4] }]],
    'export.toExcel': [[], ['P-01']],
    'recovery.scan': [['x']],
    'recovery.apply': [[], [['P-001']], ['P-001', []], [['../x'], []]],
    'recovery.rebuild': [['x']],
    'teamFolder.problems': [['x']],
    'portfolio.load': [['x'], [{}], [null]],
    'portfolio.exportPdf': [
      [],
      ['portafolio'],
      [{ ...PDF_REQUEST, tab: 'otra' }],
      [{ ...PDF_REQUEST, tab: 'Portafolio' }],
      [{ ...PDF_REQUEST, filters: null }],
      [{ ...PDF_REQUEST, filters: { ...PDF_REQUEST.filters, level: 'Enorme' } }],
      [{ ...PDF_REQUEST, filters: { ...PDF_REQUEST.filters, health: 'Rojo' } }],
      [{ ...PDF_REQUEST, filters: { ...PDF_REQUEST.filters, includeClosed: 'si' } }],
      [{ ...PDF_REQUEST, filters: { ...PDF_REQUEST.filters, manager: 7 } }],
      [{ ...PDF_REQUEST, filters: { ...PDF_REQUEST.filters, file: 'x'.repeat(501) } }],
      [{ ...PDF_REQUEST, filters: { ...PDF_REQUEST.filters, extra: 1 } }],
      [{ ...PDF_REQUEST, filters: { file: null } }],
      [{ ...PDF_REQUEST, cutoff: '06/12/2026' }],
      [{ ...PDF_REQUEST, cutoff: '2026-13-40' }],
      [{ ...PDF_REQUEST, cutoff: '2026-02-30' }],
      [{ ...PDF_REQUEST, cutoff: '' }],
      [{ ...PDF_REQUEST, cutoff: 20261206 }],
      [{ tab: 'portafolio', filters: PDF_REQUEST.filters }],
      [{ ...PDF_REQUEST, sobra: true }],
      [PDF_REQUEST, 'sobra'],
    ],
  };

  it('la tabla cubre las 23 operaciones del contrato', () => {
    expect(Object.keys(BAD).sort()).toEqual([...OPERATIONS].sort());
  });

  it.each(OPERATIONS.flatMap((op) => BAD[op].map((args) => [op, args] as const)))(
    '%s con %j → Err InvalidArgs en español',
    async (operation, args) => {
      const result = await app.handle(operation, args);
      expect(result).toEqual({
        ok: false,
        code: 'InvalidArgs',
        message: `Datos no válidos para «${operation}». No se hizo ningún cambio.`,
      });
    },
  );

  it('una operación que no existe → Err', async () => {
    expect(await app.handle('projects.borrarTodo', [])).toEqual({
      ok: false,
      code: 'UnknownOperation',
      message: 'La operación «projects.borrarTodo» no existe.',
    });
  });
});

describe('base local (T010 → T019)', () => {
  it('con una actualización de la base forzada a fallar: getState dice MigrationFailed con el motivo en español', async () => {
    app.close();
    app = start([
      ...pmoMigrations,
      {
        version: pmoMigrations.length + 1,
        description: 'rota',
        up: () => {
          throw corruptError();
        },
      },
    ]);

    const state = await ok<{ dbState: string; dbError: string; dbCause: string }>('setup.getState');

    expect(state.dbState).toBe('MigrationFailed');
    expect(state.dbError).toBe(
      `No se pudo actualizar la base de datos a la versión ${String(pmoMigrations.length + 1)} (rota).`,
    );
    expect(state.dbCause).toBe('corrupt');
    expect(await app.handle('projects.list', [])).toEqual({
      ok: false,
      code: 'DatabaseUnavailable',
      message: `La base de datos local no se pudo abrir: ${state.dbError}`,
    });
  });

  it('solo abre pulse.db en la carpeta de datos de la app', () => {
    expect(readdirSync(userData).filter((f) => f.endsWith('.db'))).toEqual(['pulse.db']);
  });
});

describe('T026: recuperar con la base rota', () => {
  let breakIt: boolean;
  const flaky = () => [
    ...pmoMigrations,
    {
      version: pmoMigrations.length + 1,
      description: 'rota',
      up: () => {
        if (breakIt) throw corruptError();
      },
    },
  ];
  const publishOwnCopy = () => {
    mkdirSync(path.join(team, 'ana', 'pmo-proyecto'), { recursive: true });
    writeFileSync(path.join(team, 'ana', 'pmo-proyecto', 'P-001.json'), JSON.stringify(COPY));
  };
  const archived = () =>
    readdirSync(userData)
      .filter((f) => f.startsWith('pulse.db.rota-'))
      .sort();
  const restart = (broken: boolean, extra: Partial<AppOptions> = {}) => {
    app.close();
    breakIt = broken;
    app = start(flaky(), extra);
  };
  const file = (name: string) => path.join(userData, name);
  const bytes = (name: string) => readFileSync(file(name));
  /** Acompañantes de la base rota, escritos con la app cerrada sobre ella (como tras un corte de luz). */
  const writeCompanions = () => {
    writeFileSync(file('pulse.db-wal'), 'wal de la base rota');
    writeFileSync(file('pulse.db-shm'), 'shm de la base rota');
  };
  const STAMP = 'pulse.db.rota-2027-03-01-100000';

  let tz: string | undefined;
  beforeEach(() => {
    // El nombre apartado lleva la hora local: las pruebas fijan la zona para no depender de la máquina.
    tz = process.env.TZ;
    process.env.TZ = 'UTC';
    restart(true);
  });
  afterEach(() => {
    if (tz === undefined) delete process.env.TZ;
    else process.env.TZ = tz;
  });

  it('aparta también pulse.db-wal y pulse.db-shm, con los mismos bytes, junto a la base rota', async () => {
    writeCompanions();
    const before = bytes('pulse.db');
    breakIt = false;

    await ok('recovery.rebuild');

    expect(archived()).toEqual([STAMP, `${STAMP}-shm`, `${STAMP}-wal`]);
    expect(bytes(STAMP).equals(before)).toBe(true);
    expect(bytes(`${STAMP}-wal`).toString()).toBe('wal de la base rota');
    expect(bytes(`${STAMP}-shm`).toString()).toBe('shm de la base rota');
    app.close();
    expect(existsSync(file('pulse.db-wal'))).toBe(false);
  });

  it('si apartar un acompañante falla a medias, devuelve todo a su sitio y avisa (nada huérfano)', async () => {
    restart(true, {
      rename: (from, to) => {
        if (to.endsWith('-wal')) throw new Error('EBUSY: el archivo está en uso');
        renameSync(from, to);
      },
    });
    writeCompanions();
    const before = bytes('pulse.db');
    breakIt = false;

    const result = await app.handle('recovery.rebuild', []);

    expect(result).toMatchObject({ ok: false, code: 'ArchiveFailed' });
    expect((result as { message: string }).message).toMatch(/No se movió ni se borró nada/);
    expect(bytes('pulse.db').equals(before)).toBe(true);
    expect(bytes('pulse.db-wal').toString()).toBe('wal de la base rota');
    expect(bytes('pulse.db-shm').toString()).toBe('shm de la base rota');
    expect(archived()).toEqual([]);
    expect(await ok('setup.getState')).toMatchObject({ dbState: 'MigrationFailed' });
  });

  it('si además no se puede deshacer, lo dice y no afirma que nada se movió', async () => {
    const dbPath = file('pulse.db');
    restart(true, {
      rename: (from, to) => {
        if (to.endsWith('-wal') || to === dbPath) throw new Error('EBUSY: el archivo está en uso');
        renameSync(from, to);
      },
    });
    writeCompanions();
    breakIt = false;

    const result = await app.handle('recovery.rebuild', []);

    expect(result).toMatchObject({ ok: false, code: 'ArchiveFailed' });
    expect((result as { message: string }).message).toContain(STAMP);
    expect(archived()).toEqual([STAMP]);
    expect(bytes('pulse.db-wal').toString()).toBe('wal de la base rota');
  });

  it('el nombre libre se busca también entre los acompañantes (Windows sobrescribe al renombrar)', async () => {
    writeCompanions();
    writeFileSync(file(`${STAMP}-wal`), 'wal apartado antes');
    breakIt = false;

    const value = await ok<{ archivedAs: string }>('recovery.rebuild');

    expect(value.archivedAs).toBe(file(`${STAMP}-2`));
    expect(bytes(`${STAMP}-wal`).toString()).toBe('wal apartado antes');
    expect(bytes(`${STAMP}-2-wal`).toString()).toBe('wal de la base rota');
  });

  it('dos «Recuperar» a la vez: solo uno aparta la base; el otro ve que ya funciona', async () => {
    const answers: ((folder: string | null) => void)[] = [];
    restart(true, {
      dialogs: {
        chooseFolder: () => new Promise((resolve) => answers.push(resolve)),
        chooseSavePath: () => Promise.resolve(null),
        choosePdfPath: () => Promise.resolve(null),
      },
    });
    breakIt = false;

    const first = app.handle('recovery.rebuild', []);
    const second = app.handle('recovery.rebuild', []);
    expect(answers).toHaveLength(2);
    answers.forEach((answer) => answer(team));

    expect(await first).toMatchObject({ ok: true });
    expect(await second).toMatchObject({ ok: false, code: 'DatabaseOk' });
    expect(archived()).toEqual([STAMP]);
    expect(await ok('setup.getState')).toMatchObject({ dbState: 'ok' });
  });

  it('la fecha del nombre apartado es la hora local de la persona', async () => {
    process.env.TZ = 'America/Tegucigalpa';
    clock = '2027-03-01T02:30:05.000Z';
    breakIt = false;

    const value = await ok<{ archivedAs: string }>('recovery.rebuild');

    expect(value.archivedAs).toBe(file('pulse.db.rota-2027-02-28-203005'));
  });

  it('si la base nueva no se puede abrir (rama catch), avisa RebuildFailed con un motivo nuevo', async () => {
    const dbPath = file('pulse.db');
    restart(true, {
      rename: (from, to) => {
        renameSync(from, to);
        // Algo ocupa el lugar de la base nueva: abrirla lanza.
        if (from === dbPath) mkdirSync(dbPath);
      },
    });
    breakIt = false;
    const old = await ok<{ dbError: string }>('setup.getState');

    const result = await app.handle('recovery.rebuild', []);

    expect(result).toMatchObject({ ok: false, code: 'RebuildFailed' });
    expect(archived()).toEqual([STAMP]);
    const state = await ok<{ dbState: string; dbError: string }>('setup.getState');
    expect(state).toMatchObject({
      dbState: 'MigrationFailed',
      dbError: 'No se pudo crear la base de datos nueva.',
    });
    expect(state.dbError).not.toBe(old.dbError);
    expect(await app.handle('projects.list', [])).toMatchObject({ ok: false, code: 'DatabaseUnavailable' });
  });

  it('reintentar tras RebuildFailed no aparta otra vez la base nueva y vacía del intento anterior', async () => {
    expect(await app.handle('recovery.rebuild', [])).toMatchObject({ ok: false, code: 'RebuildFailed' });
    breakIt = false;

    const value = await ok<{ archivedAs: string }>('recovery.rebuild');

    expect(archived()).toEqual([STAMP]);
    expect(value.archivedAs).toBe(file(STAMP));
    expect(await ok('setup.getState')).toMatchObject({ dbState: 'ok', teamFolder: team });
  });

  it('aparta la base rota con nombre fechado (no la borra), crea una nueva, pide la carpeta y recupera', async () => {
    publishOwnCopy();
    const before = readFileSync(path.join(userData, 'pulse.db'));
    breakIt = false;

    const value = await ok<{ archivedAs: string }>('recovery.rebuild');

    expect(value.archivedAs).toBe(path.join(userData, 'pulse.db.rota-2027-03-01-100000'));
    expect(archived()).toEqual(['pulse.db.rota-2027-03-01-100000']);
    expect(readFileSync(value.archivedAs).equals(before)).toBe(true);
    expect(existsSync(path.join(userData, 'pulse.db'))).toBe(true);
    expect(await ok('setup.getState')).toMatchObject({ dbState: 'ok', teamFolder: team });
    expect(await ok('projects.list')).toEqual([]);
    expect(await ok('recovery.scan')).toMatchObject({ found: [expect.objectContaining({ id: 'P-001' })] });
    expect(await ok('recovery.apply', ['P-001'], [])).toBe(1);
    expect(await ok('projects.list')).toEqual([expect.objectContaining({ id: 'P-001' })]);
  });

  it('si la persona cancela la carpeta, no se mueve nada', async () => {
    folderChoice = null;
    expect(await app.handle('recovery.rebuild', [])).toMatchObject({ ok: false, code: 'Cancelled' });
    expect(archived()).toEqual([]);
    expect(await ok('setup.getState')).toMatchObject({ dbState: 'MigrationFailed' });
  });

  it('una ruta que no es carpeta no mueve nada', async () => {
    folderChoice = path.join(dir, 'no-existe');
    expect(await app.handle('recovery.rebuild', [])).toMatchObject({ ok: false, code: 'NotAFolder' });
    expect(archived()).toEqual([]);
  });

  it('si la base nueva tampoco se puede crear, la rota queda apartada y se avisa', async () => {
    const result = await app.handle('recovery.rebuild', []);
    expect(result).toMatchObject({ ok: false, code: 'RebuildFailed' });
    expect(archived()).toEqual(['pulse.db.rota-2027-03-01-100000']);
    expect(await ok('setup.getState')).toMatchObject({ dbState: 'MigrationFailed' });
  });

  it('dos recuperaciones en el mismo segundo no se pisan', async () => {
    breakIt = false;
    await ok('recovery.rebuild');
    app.close();
    writeFileSync(path.join(userData, 'pulse.db'), 'esto no es una base de datos');
    app = start(flaky());
    expect(await ok('setup.getState')).toMatchObject({ dbState: 'MigrationFailed' });
    await ok('recovery.rebuild');
    expect(archived().sort()).toEqual([
      'pulse.db.rota-2027-03-01-100000',
      'pulse.db.rota-2027-03-01-100000-2',
    ]);
  });

  it('con la base sana no hay nada que reconstruir', async () => {
    restart(false);
    expect(await app.handle('recovery.rebuild', [])).toMatchObject({ ok: false, code: 'DatabaseOk' });
    expect(archived()).toEqual([]);
  });
});

describe('T032: reconstruir restaura la subcarpeta de T021', () => {
  const publish = (sub: string[], id: string, author = 'ana.perez') => {
    const folder = path.join(team, ...sub, 'pmo-proyecto');
    mkdirSync(folder, { recursive: true });
    writeFileSync(
      path.join(folder, `${id}.json`),
      JSON.stringify({ ...COPY, meta: { ...COPY.meta, projectId: id, author } }),
    );
  };
  const rebuildBroken = async () => {
    app.close();
    writeFileSync(path.join(userData, 'pulse.db'), 'esto no es una base de datos');
    app = start();
    await ok('recovery.rebuild');
  };
  const jsonFiles = (...sub: string[]) => {
    const folder = path.join(team, ...sub, 'pmo-proyecto');
    return existsSync(folder) ? readdirSync(folder).sort() : [];
  };

  it('toma la subcarpeta de las copias propias y las publicaciones siguientes van ahí (sin ID duplicado)', async () => {
    publish(['ana'], 'P-001');
    publish(['luis'], 'P-002', 'luis.mora');

    await rebuildBroken();

    const state = await ok('setup.getState');
    expect(state).toMatchObject({ dbState: 'ok', teamFolder: team, subfolder: 'ana' });
    expect(state).not.toHaveProperty('subfolderMissing');
    expect(await ok('recovery.apply', ['P-001'], [])).toBe(1);
    await ok('projects.update', 'P-001', 'general', {
      ...COPY.data.general,
      statusComment: 'tras recuperar',
    });
    expect(jsonFiles('ana')).toEqual(['P-001.json']);
    expect(jsonFiles()).toEqual([]);
    expect(await ok('teamFolder.problems')).toEqual([]);
  });

  it('la subcarpeta restaurada persiste al reabrir la app', async () => {
    publish(['ana'], 'P-001');
    await rebuildBroken();
    app.close();
    app = start();
    expect(await ok('setup.getState')).toMatchObject({ subfolder: 'ana' });
  });

  it('copias propias en la raíz: se guarda la raíz y no falta nada', async () => {
    publish([], 'P-001');
    await rebuildBroken();

    const state = await ok('setup.getState');
    expect(state).not.toHaveProperty('subfolder');
    expect(state).not.toHaveProperty('subfolderMissing');
    await ok('recovery.apply', ['P-001'], []);
    await ok('projects.update', 'P-001', 'general', COPY.data.general);
    expect(jsonFiles()).toEqual(['P-001.json']);
  });

  it.each([
    ['sin copias propias', () => publish(['luis'], 'P-002', 'luis.mora')],
    [
      'copias propias en dos subcarpetas distintas',
      () => {
        publish(['ana'], 'P-001');
        publish(['ana-vieja'], 'P-003');
      },
    ],
    [
      'copias propias en la raíz y en una subcarpeta',
      () => {
        publish([], 'P-001');
        publish(['ana'], 'P-003');
      },
    ],
    [
      'copias propias en una carpeta anidada (no es una subcarpeta de T021)',
      () => publish(['a', 'b'], 'P-001'),
    ],
  ])('%s: el estado dice que falta la subcarpeta y no se publica hasta elegirla', async (_label, arrange) => {
    arrange();
    await rebuildBroken();

    const state = await ok('setup.getState');
    expect(state).toMatchObject({ dbState: 'ok', teamFolder: team, subfolderMissing: true });
    expect(state).not.toHaveProperty('subfolder');

    await ok('projects.create', 'P-010', COPY.data.general);
    expect(await ok('projects.get', 'P-010')).toMatchObject({ publicationStatus: 'Pendiente de publicar' });
    expect(existsSync(path.join(team, 'pmo-proyecto', 'P-010.json'))).toBe(false);
    expect(app.retryPending()).toEqual({ published: [], pending: ['P-010'] });

    await ok('setup.setSubfolder', 'ana');
    const after = await ok('setup.getState');
    expect(after).toMatchObject({ subfolder: 'ana' });
    expect(after).not.toHaveProperty('subfolderMissing');
    expect(await ok('projects.get', 'P-010')).toMatchObject({ publicationStatus: 'Publicado' });
    expect(jsonFiles('ana')).toContain('P-010.json');
  });

  it('elegir la raíz también resuelve la subcarpeta que falta', async () => {
    await rebuildBroken();
    expect(await ok('setup.getState')).toMatchObject({ subfolderMissing: true });
    await ok('setup.setSubfolder', '');
    expect(await ok('setup.getState')).not.toHaveProperty('subfolderMissing');
  });
});

describe('T031: «Recuperar» solo con una base realmente rota', () => {
  const dbPath = () => path.join(userData, 'pulse.db');
  const archived = () => readdirSync(userData).filter((f) => f.includes('.rota-'));
  let asked: number;
  const counting = (extra: Partial<AppOptions> = {}): Partial<AppOptions> => ({
    dialogs: {
      chooseFolder: () => {
        asked += 1;
        return Promise.resolve(folderChoice);
      },
      chooseSavePath: () => Promise.resolve(null),
      choosePdfPath: () => Promise.resolve(null),
    },
    ...extra,
  });
  beforeEach(() => {
    asked = 0;
  });

  it('una base que no es una base de datos es «corrupt» y se puede reconstruir', async () => {
    app.close();
    writeFileSync(dbPath(), 'esto no es una base de datos');
    app = start(undefined, counting());

    expect(await ok('setup.getState')).toMatchObject({ dbState: 'MigrationFailed', dbCause: 'corrupt' });
    expect(await app.handle('recovery.rebuild', [])).toMatchObject({ ok: true });
  });

  it('base de una versión más nueva: dice «Actualiza la app», no pide carpeta y no aparta nada', async () => {
    app.close();
    const holder = new DatabaseSync(dbPath());
    holder.exec('UPDATE schema_version SET version = 99 WHERE id = 1');
    holder.close();
    const before = readFileSync(dbPath());
    app = start(undefined, counting());

    const state = await ok<{ dbState: string; dbCause: string; dbError: string }>('setup.getState');
    expect(state).toMatchObject({ dbState: 'MigrationFailed', dbCause: 'newerVersion' });
    expect(state.dbError).toMatch(/Actualiza la app/);

    const result = await app.handle('recovery.rebuild', []);
    expect(result).toMatchObject({ ok: false, code: 'NewerDatabase' });
    expect((result as { message: string }).message).toMatch(/Actualiza/);
    expect((result as { message: string }).message).toMatch(/No se movió ni se borró nada/);
    expect(asked).toBe(0);
    expect(archived()).toEqual([]);
    expect(readFileSync(dbPath()).equals(before)).toBe(true);
  });

  it('fallo pasajero (base bloqueada): no se reconstruye, y reintentar la abre sin apartar nada', async () => {
    app.close();
    const holder = new DatabaseSync(dbPath());
    holder.exec('BEGIN IMMEDIATE');
    // Una migración pendiente obliga a escribir: con otra conexión escribiendo, SQLite responde «locked».
    const pending = [
      ...pmoMigrations,
      { version: pmoMigrations.length + 1, description: 'pendiente', up: () => undefined },
    ];
    app = start(pending, counting());

    expect(await ok('setup.getState')).toMatchObject({ dbState: 'MigrationFailed', dbCause: 'transient' });
    const result = await app.handle('recovery.rebuild', []);
    expect(result).toMatchObject({ ok: false, code: 'TransientDatabase' });
    expect((result as { message: string }).message).toMatch(/No se movió ni se borró nada/);
    expect(asked).toBe(0);
    expect(archived()).toEqual([]);
    // Sigue bloqueada: reintentar (volver a leer el estado) aún no la abre, y tampoco aparta nada.
    expect(await ok('setup.getState')).toMatchObject({ dbCause: 'transient' });

    holder.exec('ROLLBACK');
    holder.close();
    expect(await ok('setup.getState')).toMatchObject({ dbState: 'ok' });
    expect(await ok('projects.list')).toEqual([]);
    expect(archived()).toEqual([]);
  });
});

describe('recorrido completo por window.pulse', () => {
  it('primera vez: sin carpeta, tema oscuro y autor de la sesión', async () => {
    expect(await ok('setup.getState')).toEqual({
      teamFolderAvailable: false,
      theme: 'dark',
      sidebarCollapsed: false,
      author: 'ana.perez',
      dbState: 'ok',
    });
  });

  it('elegir carpeta, crear, leer, actualizar, exportar y listar', async () => {
    expect(await ok('setup.chooseTeamFolder')).toBe(team);
    expect(await ok('setup.getState')).toMatchObject({ teamFolder: team, teamFolderAvailable: true });
    expect(await ok('projects.proposeId')).toBe('P-001');

    await ok('projects.create', 'P-001', COPY.data.general);
    // La copia de ejemplo es vieja (sin lista): se lee con el esquema, que le pone sus valores de siempre.
    await ok(
      'projects.update',
      'P-001',
      'classification',
      publishedCopyV1Schema.parse(COPY).data.classification,
    );
    const project = await ok<{ general: { name: string }; publicationStatus: string; notices: string[] }>(
      'projects.get',
      'P-001',
    );
    expect(project.general.name).toBe(COPY.data.general.name);
    expect(project.publicationStatus).toBe('Publicado');
    expect(existsSync(path.join(team, 'pmo-proyecto', 'P-001.json'))).toBe(true);

    expect(await ok('export.toExcel', 'P-001')).toBe(saveChoice);
    expect(saveChoice !== null && existsSync(saveChoice)).toBe(true);

    expect(await ok('projects.list')).toEqual([
      expect.objectContaining({ id: 'P-001', level: 'Estratégico', publicationStatus: 'Publicado' }),
    ]);
  });

  it('T021: la subcarpeta propia se guarda, se publica ahí y vacía vuelve a la raíz', async () => {
    await ok('setup.chooseTeamFolder');
    await ok('setup.setSubfolder', 'ana');
    expect(await ok('setup.getState')).toMatchObject({ subfolder: 'ana' });
    await ok('projects.create', 'P-001', COPY.data.general);
    expect(existsSync(path.join(team, 'ana', 'pmo-proyecto', 'P-001.json'))).toBe(true);
    await ok('setup.setSubfolder', '');
    expect(await ok('setup.getState')).not.toHaveProperty('subfolder');
  });

  it('T021: sin carpeta del equipo no se guarda una subcarpeta', async () => {
    const result = await app.handle('setup.setSubfolder', ['ana']);
    expect(result).toMatchObject({ ok: false, code: 'NoTeamFolder' });
    expect(await ok('setup.getState')).not.toHaveProperty('subfolder');
  });

  it('T021: la subcarpeta persiste al reabrir la app', async () => {
    await ok('setup.chooseTeamFolder');
    await ok('setup.setSubfolder', 'ana');
    app.close();
    app = start();
    expect(await ok('setup.getState')).toMatchObject({ subfolder: 'ana' });
  });

  describe('bloque 8: carpeta inicial del «Guardar como» al exportar', () => {
    /** Reabre la app con un diálogo que anota con qué carpeta inicial se pidió la ruta de exportación. */
    const startRecording = () => {
      const calls: [string, string | undefined][] = [];
      app.close();
      app = start(undefined, {
        dialogs: {
          chooseFolder: () => Promise.resolve(folderChoice),
          chooseSavePath: (name, folder) => {
            calls.push([name, folder]);
            return Promise.resolve(saveChoice);
          },
          choosePdfPath: () => Promise.resolve(null),
        },
      });
      return calls;
    };

    it('abre en la carpeta del equipo con su subcarpeta y sugiere el nombre del archivo', async () => {
      const calls = startRecording();
      await ok('setup.chooseTeamFolder');
      await ok('setup.setSubfolder', 'ana');
      await ok('projects.create', 'P-001', COPY.data.general);
      await ok('export.toExcel', 'P-001');
      expect(calls).toEqual([['P-001.xlsx', path.join(team, 'ana')]]);
    });

    it('sin subcarpeta (la raíz) abre en la carpeta del equipo', async () => {
      const calls = startRecording();
      await ok('setup.chooseTeamFolder');
      await ok('projects.create', 'P-001', COPY.data.general);
      await ok('export.toExcel', 'P-001');
      expect(calls).toEqual([['P-001.xlsx', team]]);
    });

    it('si la carpeta no está disponible cae al comportamiento actual (sin carpeta inicial)', async () => {
      const calls = startRecording();
      await ok('setup.chooseTeamFolder');
      await ok('setup.setSubfolder', 'ana');
      await ok('projects.create', 'P-001', COPY.data.general);
      rmSync(team, { recursive: true, force: true });
      await ok('export.toExcel', 'P-001');
      expect(calls).toEqual([['P-001.xlsx', undefined]]);
    });

    it('si la subcarpeta aún no existe en disco, abre en la carpeta del equipo', async () => {
      const calls = startRecording();
      await ok('setup.chooseTeamFolder');
      await ok('projects.create', 'P-001', COPY.data.general);
      await ok('setup.setSubfolder', 'nueva');
      await ok('export.toExcel', 'P-001');
      expect(calls).toEqual([['P-001.xlsx', path.resolve(team)]]);
    });
  });

  it('cancelar un diálogo → Err Cancelled, sin cambios', async () => {
    folderChoice = null;
    expect(await app.handle('setup.chooseTeamFolder', [])).toEqual({
      ok: false,
      code: 'Cancelled',
      message: 'Cancelado.',
    });
    folderChoice = team;
    await ok('setup.chooseTeamFolder');
    await ok('projects.create', 'P-001', COPY.data.general);
    saveChoice = null;
    expect(await app.handle('export.toExcel', ['P-001'])).toMatchObject({ ok: false, code: 'Cancelled' });
  });

  it('errores del servicio llegan con código y mensaje en español', async () => {
    expect(await app.handle('projects.create', ['P-001', COPY.data.general])).toMatchObject({
      ok: false,
      code: 'NoTeamFolder',
      message: 'La carpeta del equipo no está disponible. Elígela o vuelve a conectar OneDrive.',
    });
    await ok('setup.chooseTeamFolder');
    const invalid = await app.handle('projects.create', [
      'P-001',
      { ...COPY.data.general, approvedBudgetUsd: -1 },
    ]);
    expect(invalid).toEqual({
      ok: false,
      code: 'Validation',
      message: 'Hay datos que corregir antes de guardar.',
      issues: [
        { field: 'general.approvedBudgetUsd', message: 'Presupuesto aprobado (USD): no puede ser negativo.' },
      ],
    });
    expect(await app.handle('projects.get', ['P-404'])).toMatchObject({ ok: false, code: 'NotFound' });
  });

  it('el tema y los borradores persisten al reabrir la app', async () => {
    await ok('setup.setTheme', 'light');
    await ok('drafts.save', 'P-001:general', { name: 'a medio escribir' });
    await ok('drafts.save', 'nuevo:general', { name: 'proyecto nuevo' });
    app.close();
    app = start();

    expect(await ok('setup.getState')).toMatchObject({ theme: 'light' });
    expect(await ok('drafts.get', 'P-001:general')).toEqual({ name: 'a medio escribir' });
    expect(await ok('drafts.get', 'nuevo:general')).toEqual({ name: 'proyecto nuevo' });
    await ok('drafts.discard', 'P-001:general');
    expect(await ok('drafts.get', 'P-001:general')).toBeNull();
  });

  it('la barra lateral: nace visible, se esconde, y el estado persiste al reabrir la app', async () => {
    expect(await ok('setup.getState')).toMatchObject({ sidebarCollapsed: false });
    expect(await ok('setup.setSidebar', true)).toBeNull();
    expect(await ok('setup.getState')).toMatchObject({ sidebarCollapsed: true });
    app.close();
    app = start();
    expect(await ok('setup.getState')).toMatchObject({ sidebarCollapsed: true });
    await ok('setup.setSidebar', false);
    app.close();
    app = start();
    expect(await ok('setup.getState')).toMatchObject({ sidebarCollapsed: false });
  });

  it('parámetros: por defecto con aviso; guardar pesos que no suman 100 → WeightsNot100', async () => {
    await ok('setup.chooseTeamFolder');
    expect(await ok('params.get')).toMatchObject({ source: 'por defecto (Anexo A)' });
    const bad = { ...COPY.paramsUsed, weights: { ...COPY.paramsUsed.weights, businessImpact: 50 } };
    expect(await app.handle('params.save', [bad])).toMatchObject({ ok: false, code: 'WeightsNot100' });
    await ok('params.save', COPY.paramsUsed);
    expect(await ok('params.get')).toMatchObject({ source: 'equipo' });
  });

  it('recuperar y problemas de la carpeta', async () => {
    await ok('setup.chooseTeamFolder');
    mkdirSync(path.join(team, 'ana', 'pmo-proyecto'), { recursive: true });
    writeFileSync(path.join(team, 'ana', 'pmo-proyecto', 'P-001.json'), JSON.stringify(COPY));
    mkdirSync(path.join(team, 'luis', 'pmo-proyecto'), { recursive: true });
    writeFileSync(path.join(team, 'luis', 'pmo-proyecto', 'P-009.json'), '{');

    expect(await ok('recovery.scan')).toMatchObject({ found: [expect.objectContaining({ id: 'P-001' })] });
    expect(await ok('recovery.apply', ['P-001'], [])).toBe(1);
    expect(await ok('teamFolder.problems')).toEqual([
      {
        file: path.join(team, 'luis', 'pmo-proyecto', 'P-009.json'),
        reason: 'El archivo no es un JSON válido.',
      },
    ]);
  });

  it('IDs duplicados en la carpeta salen en los problemas', async () => {
    await ok('setup.chooseTeamFolder');
    for (const [who, author] of [
      ['ana', 'ana.perez'],
      ['luis', 'luis.mora'],
    ] as const) {
      mkdirSync(path.join(team, who, 'pmo-proyecto'), { recursive: true });
      writeFileSync(
        path.join(team, who, 'pmo-proyecto', 'P-001.json'),
        JSON.stringify({ ...COPY, meta: { ...COPY.meta, author } }),
      );
    }

    expect(await ok('teamFolder.problems')).toEqual([
      {
        file: path.join(team, 'ana', 'pmo-proyecto', 'P-001.json'),
        reason: 'El ID P-001 está repetido en la carpeta del equipo (ana.perez, luis.mora).',
        duplicateId: 'P-001',
      },
      {
        file: path.join(team, 'luis', 'pmo-proyecto', 'P-001.json'),
        reason: 'El ID P-001 está repetido en la carpeta del equipo (ana.perez, luis.mora).',
        duplicateId: 'P-001',
      },
    ]);
  });

  it('retryPending publica lo que quedó pendiente cuando vuelve la carpeta (CA-17)', async () => {
    await ok('setup.chooseTeamFolder');
    await ok('projects.create', 'P-001', COPY.data.general);
    rmSync(team, { recursive: true, force: true });
    await ok('projects.update', 'P-001', 'general', { ...COPY.data.general, statusComment: 'sin carpeta' });
    expect(await ok('projects.get', 'P-001')).toMatchObject({ publicationStatus: 'Pendiente de publicar' });

    mkdirSync(team);
    expect(app.retryPending()).toEqual({ published: ['P-001'], pending: [] });
  });
});

describe('endurecimiento (revisión de seguridad de T019)', () => {
  it('un borrador de más de 256 KB se rechaza sin guardarse', async () => {
    const huge = { notes: 'x'.repeat(300 * 1024) };
    expect(await app.handle('drafts.save', ['P-001:general', huge])).toEqual({
      ok: false,
      code: 'DraftTooLarge',
      message: 'El borrador es demasiado grande para guardarse (más de 256 KB).',
    });
    expect(await ok('drafts.get', 'P-001:general')).toBeNull();
  });

  it('getState y retryPending nunca lanzan, aunque la base falle', async () => {
    app.close();
    const state = await app.handle('setup.getState', []);
    expect(state).toMatchObject({ ok: false, code: 'Unexpected' });
    expect(app.retryPending()).toEqual({ published: [], pending: [] });
  });
});

describe('portfolio.load (T109; AC1, AC3, AC11)', () => {
  const load = () => app.handle('portfolio.load', []);

  it('sin carpeta del equipo configurada → NoTeamFolder', async () => {
    expect(await load()).toEqual({
      ok: false,
      code: 'NoTeamFolder',
      message: 'La carpeta del equipo no está disponible. Elígela o vuelve a conectar OneDrive.',
    });
  });

  it('con la carpeta configurada que ya no existe → Unavailable, sin la ruta en el mensaje', async () => {
    await ok('setup.chooseTeamFolder');
    rmSync(team, { recursive: true, force: true });
    const result = await load();
    expect(result).toMatchObject({ ok: false, code: 'Unavailable' });
    expect(JSON.stringify(result)).not.toContain(team);
    expect((result as { message: string }).message).toMatch(/OneDrive/);
  });

  it('carpeta sin proyectos → resultado vacío, no error (AC11)', async () => {
    await ok('setup.chooseTeamFolder');
    expect(await ok<LoadResult>('portfolio.load')).toEqual({
      projects: [],
      files: [],
      problems: [],
      warnings: [],
    });
  });

  it('libro original + libro exportado + copia JSON + libro dañado: lista todo y el dañado con motivo (AC1, AC3)', async () => {
    await ok('setup.chooseTeamFolder');
    const put = (rel: string, content: Uint8Array | string) => {
      const full = path.join(team, ...rel.split('/'));
      mkdirSync(path.dirname(full), { recursive: true });
      writeFileSync(full, content);
    };
    put(
      'luis/Herramienta de Proyectos/PULSE_Datos_Luis.xlsx',
      await buildWorkbook({
        layout: 'original',
        author: 'Luis Mora',
        projects: [sampleProject('P-201'), sampleProject('P-202')],
      }),
    );
    put(
      'marta/P-301.xlsx',
      await buildWorkbook({ layout: 'app', author: 'Marta Ruiz', projects: [sampleProject('P-301')] }),
    );
    put('ana/pmo-proyecto/P-001.json', JSON.stringify(COPY));
    put('pedro/roto.xlsx', await buildWorkbook({ layout: 'broken', projects: [sampleProject('P-900')] }));

    const result = await ok<LoadResult>('portfolio.load');

    expect(result.projects.map((p) => p.key).sort()).toEqual(['P-001', 'P-201', 'P-202', 'P-301']);
    expect(result.files.map((f) => f.file).sort()).toEqual([
      'ana/pmo-proyecto/P-001.json',
      'luis/Herramienta de Proyectos/PULSE_Datos_Luis.xlsx',
      'marta/P-301.xlsx',
    ]);
    expect(result.problems).toEqual([{ file: 'pedro/roto.xlsx', reason: expect.any(String) as string }]);
    expect(JSON.stringify(result)).not.toContain(team);
    // No escribió nada en la carpeta del equipo (solo lectura).
    expect(readdirSync(team).sort()).toEqual(['ana', 'luis', 'marta', 'pedro']);
  });

  it('un error inesperado del cargador no expone rutas ni la traza', async () => {
    app.close();
    app = start(undefined, {
      loadPortfolio: () =>
        Promise.reject(
          new Error(`ENOENT: no such file ${team}/secreto.xlsx
    at stack`),
        ),
    });
    await ok('setup.chooseTeamFolder');
    const result = await load();
    expect(result).toEqual({
      ok: false,
      code: 'Unexpected',
      message: 'Ocurrió un error inesperado. Lo ya guardado no se perdió.',
    });
  });
});

describe('portfolio.exportPdf (T119; AC14)', () => {
  const exportPdf = (request: unknown = PDF_REQUEST) => app.handle('portfolio.exportPdf', [request]);

  it('con la ruta elegida escribe el PDF que genera la ventana y responde saved: true', async () => {
    expect(await exportPdf()).toEqual({ ok: true, value: { saved: true } });
    expect(pdfRenders).toBe(1);
    expect(readFileSync(pdfChoice ?? '', 'utf8')).toBe('%PDF-1.4 prueba');
  });

  it('propone «Tablero-<pestaña>-<corte>.pdf» como nombre', async () => {
    await exportPdf();
    await exportPdf({ ...PDF_REQUEST, tab: 'hitos', cutoff: '2027-01-31' });
    expect(pdfNames).toEqual([
      'Tablero-Portafolio-2026-12-06.pdf',
      'Tablero-Hitos-y-beneficios-2027-01-31.pdf',
    ]);
  });

  it('acepta cada pestaña del Tablero', async () => {
    for (const tab of ['portafolio', 'proyecto', 'riesgos', 'hitos', 'datos']) {
      expect(await exportPdf({ ...PDF_REQUEST, tab })).toEqual({ ok: true, value: { saved: true } });
    }
  });

  it('cancelar el cuadro responde ok con saved: false, sin generar ni escribir nada', async () => {
    pdfChoice = null;
    expect(await exportPdf()).toEqual({ ok: true, value: { saved: false } });
    expect(pdfRenders).toBe(0);
    expect(readdirSync(dir).sort()).toEqual(['datos', 'equipo']);
  });

  it('un fallo al generar responde un error en español sin ruta técnica ni pila', async () => {
    pdfRender = () => Promise.reject(new Error(`boom en ${dir}/secreto.pdf\n    at render (C:/x/y.ts:1:1)`));
    const result = await exportPdf();
    expect(result).toMatchObject({ ok: false, code: 'PdfFailed' });
    const text = JSON.stringify(result);
    expect(text).not.toContain(path.basename(dir));
    expect(text).not.toMatch(/secreto|boom|at render|\.ts:/);
    expect((result as { message: string }).message).toMatch(/PDF/);
    expect(existsSync(pdfChoice ?? '')).toBe(false);
  });

  it('si no se puede escribir el archivo, error en español sin la ruta', async () => {
    pdfChoice = path.join(dir, 'no-existe', 'tablero.pdf');
    const result = await exportPdf();
    expect(result).toMatchObject({ ok: false, code: 'PdfFailed' });
    expect(JSON.stringify(result)).not.toContain('no-existe');
  });

  it('un PDF vacío cuenta como fallo y no deja un archivo de 0 bytes', async () => {
    pdfRender = () => Promise.resolve(new Uint8Array(0));
    expect(await exportPdf()).toMatchObject({ ok: false, code: 'PdfFailed' });
    expect(existsSync(pdfChoice ?? '')).toBe(false);
  });

  it('no necesita carpeta del equipo (solo imprime lo que la ventana ya muestra)', async () => {
    expect(await exportPdf()).toMatchObject({ ok: true });
  });
});
