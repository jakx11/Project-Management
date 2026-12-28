import ExcelJS from 'exceljs';
import type { ScheduleData } from '../modules/pmo/schedule/types';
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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initialDocument } from '../modules/energy-plants/domain/initial';
import { publishedCopyV1Schema, type PublishedCopyV1 } from '../modules/pmo/main/published-copy';
import { pmoMigrations } from '../modules/pmo/main/schema';
import { dumpAll, seedBaseV2 } from '../modules/pmo/main/test-base-v2';
import { seedBaseV4 } from '../modules/pmo/main/test-base-v4';
import { seedBaseV3 } from '../modules/pmo/main/test-base-v3';
import type { GeneralData } from '../modules/pmo/model';
import type { LoadResult } from '../modules/pmo/portfolio/model';
import { newTransfer } from '../modules/pmo/transfer/template';
import { buildWorkbook, sampleProject } from '../modules/pmo/portfolio/test-fixtures';
import {
  buildScheduleBook,
  manyTasks,
  SAMPLE_KEY_DATES,
  SAMPLE_TASKS,
} from '../modules/pmo/schedule-import/test-book';
import { ERROR_TEXTS } from '../modules/pmo/import/reasons';
import { backupName } from '../shared/db/backup';
import { openDatabase } from '../shared/db/connection';
import { migrate } from '../shared/db/migrations';
import { DATA_CHANGING_OPERATIONS, OPERATIONS, type IpcResult, type Operation } from '../shared/ipc/channels';
import { todayIso } from '../renderer/ui/format';
import { createApp, MESSAGES, type App, type AppOptions } from './api';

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
/** Libro que devuelve el cuadro «Importar desde Excel» (o `null` = cancelar) y cuántas veces se abrió. */
let workbookChoice: string | null;
let workbookAsks: number;
let app: App;

let clock: string;

/** Un error como los que lanza `node:sqlite` con una base dañada (SQLITE_CORRUPT = 11). */
const corruptError = (): Error =>
  Object.assign(new Error('database disk image is malformed'), {
    code: 'ERR_SQLITE_ERROR',
    errcode: 11,
    errstr: 'database disk image is malformed',
  });

/** El HTML que se mandó a convertir en PDF. */
const renderedHtml: string[] = [];

const EMPTY_REPORT = { title: 'Reporte', meta: [], figures: [], blocks: [] };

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
      chooseHtmlPath: (defaultName) => {
        pdfNames.push(defaultName);
        return Promise.resolve(pdfChoice);
      },
      chooseWorkbook: () => {
        workbookAsks += 1;
        return Promise.resolve(workbookChoice);
      },
    },
    renderPdf: (html) => {
      renderedHtml.push(html);
      return pdfRender();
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
  workbookChoice = null;
  workbookAsks = 0;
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

const selection = (i: number) => ({ sourceId: `P-${String(i).padStart(3, '0')}`, action: 'create' });
const APPLY_ARGS = { token: 'token-1', selections: [selection(1)], continueOnFailure: false };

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
    'setup.setExecutiveReport': [[], ['x'], [1], [null], ['true'], [true, false]],
    'projects.list': [[1]],
    'projects.proposeId': [['P-001']],
    'projects.create': [[], ['P-1', {}], [null, {}], ['P-001']],
    'projects.get': [[], ['../P-001'], [7]],
    'projects.update': [['P-001'], ['P-001', 'otra', []], ['x', 'general', {}]],
    'projects.reassignId': [['P-001'], ['P-001', 'P-1']],
    'projects.delete': [[], ['P-1'], ['../P-001'], [7], ['P-001', 'sobra']],
    'drafts.save': [
      ['P-001:general'],
      ['C:/x', {}],
      ['P-001:general', 'texto'],
      ['P-001:general', []],
      // El diálogo «Nuevo proyecto» no guarda borrador (decisión del responsable, 2026-12-10).
      ['nuevo:general', {}],
    ],
    'drafts.get': [[], ['P-001:otra'], ['nuevo:general']],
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
    'import.inspect': [
      [],
      [null],
      ['P-001'],
      [{}],
      [{ target: 'P-1' }],
      [{ target: '../P-001' }],
      [{ target: 'p-001' }],
      [{ target: 'P-001 ' }],
      [{ target: 'P-0011' }],
      [{ target: 7 }],
      [{ target: 'C:/libros/P-001.xlsx' }],
      [{ target: null, path: 'C:/libros/a.xlsx' }],
      [{ target: null }, 'sobra'],
    ],
    'import.apply': [
      [],
      [null],
      [{ ...APPLY_ARGS, selections: [] }],
      [{ ...APPLY_ARGS, selections: Array.from({ length: 201 }, (_, i) => selection(i)) }],
      [{ ...APPLY_ARGS, selections: [{ sourceId: 'P-001', action: 'borrar' }] }],
      [{ ...APPLY_ARGS, selections: [{ sourceId: 'P-001', action: 'create', values: {} }] }],
      [{ ...APPLY_ARGS, selections: [{ sourceId: '', action: 'create' }] }],
      [{ ...APPLY_ARGS, selections: [{ sourceId: 'x'.repeat(51), action: 'create' }] }],
      [{ ...APPLY_ARGS, selections: [{ sourceId: 1, action: 'create' }] }],
      [{ ...APPLY_ARGS, selections: [{ action: 'create' }] }],
      [{ ...APPLY_ARGS, selections: 'P-001' }],
      [{ ...APPLY_ARGS, token: 5 }],
      [{ ...APPLY_ARGS, token: '' }],
      [{ ...APPLY_ARGS, token: 'x'.repeat(101) }],
      [{ ...APPLY_ARGS, continueOnFailure: 'no' }],
      [{ token: APPLY_ARGS.token, selections: APPLY_ARGS.selections }],
      [{ ...APPLY_ARGS, content: [{ sourceId: 'P-001' }] }],
      [APPLY_ARGS, 'sobra'],
    ],
    'import.undo': [['x'], [{}], [null], [{ token: 't' }]],
    'import.status': [['x'], [{}], [null]],
    'scheduleImport.inspect': [[], ['P-001'], [{}], [{ projectId: 'x' }], [{ projectId: 'P-001', extra: 1 }]],
    'scheduleImport.apply': [
      [],
      ['t'],
      [{ token: '', confirmed: true }],
      [{ token: 't' }],
      [{ token: 't', confirmed: 'si' }],
      [{ token: 'x'.repeat(101), confirmed: true }],
    ],
    'schedule.exportExcel': [[], [{}], ['x'], ['P-1'], ['P-001', 'sobra']],
    'plant.exportExcel': [[], [{}], ['x'], ['P-1'], ['P-001', 'sobra']],
    'schedule.report': [
      [],
      ['P-001'],
      [{ projectId: 'P-001' }],
      [{ projectId: 'P-001', format: 'otro', comment: '' }],
      [{ projectId: 'x', format: 'pdf', comment: '' }],
      [{ projectId: 'P-001', format: 'pdf', comment: 'a'.repeat(2001) }],
      [{ projectId: 'P-001', format: 'pdf', comment: '', extra: 1 }],
    ],
    'transfer.exportExcel': [
      [],
      [{}],
      [{ projectId: 'P-001' }],
      ['x'],
      ['P-1'],
      ['C:\\Users\\ana\\P-001-transferencia.xlsx'],
      ['../P-001'],
      ['P-001', 'sobra'],
      ['P-001', 'C:\\ruta\\salida.xlsx'],
    ],
    'transfer.exportPdf': [
      [],
      ['P-001'],
      [{ projectId: 'P-001' }],
      [{ act: 'final' }],
      [{ projectId: 'P-001', act: 'otra' }],
      [{ projectId: 'P-001', act: 'cronograma' }],
      [{ projectId: 'P-001', act: 'Final' }],
      [{ projectId: 'x', act: 'final' }],
      [{ projectId: 'P-1', act: 'transferencia' }],
      [{ projectId: 'P-001', act: 'final', extra: 1 }],
      [{ projectId: 'P-001', act: 'final', path: 'C:\\salida.pdf' }],
      [{ projectId: 'P-001', act: 'final' }, 'sobra'],
    ],
    'pdf.save': [[], ['x'], [{}], [{ id: '' }], [{ id: 'a', path: 'C:\\salida.pdf' }]],
    'pdf.discard': [[], ['x'], [{}], [{ id: '' }]],
    'report.portfolio': [[], [{}], [{ cutoff: '2027-02-30', format: 'pdf', filters: {} }]],
    'report.plants': [[], ['plantas'], [{ cutoff: '2027-03-01', format: 'pdf' }]],
    'report.milestones': [[], ['hitos'], [{ cutoff: '2027-03-01', format: 'pdf' }]],
    'report.risks': [
      [],
      ['riesgos'],
      [{ cutoff: '2027-03-01', format: 'pdf' }],
      [{ cutoff: '2027-03-01', format: 'pdf', filters: {}, status: 'vigentes', level: null }],
    ],
    'report.project': [
      [],
      ['P-001'],
      [{ key: 'P-001' }],
      [{ key: '', cutoff: '2027-03-01', format: 'pdf' }],
      [{ key: 'P-001', cutoff: '2027-02-30', format: 'pdf' }],
      [{ key: 'P-001', cutoff: '2027-03-01', format: 'otro' }],
      [{ key: 'P-001', cutoff: '2027-03-01', format: 'pdf', extra: 1 }],
    ],
    'report.saveHtml': [
      [],
      [{}],
      [{ name: '../x', content: EMPTY_REPORT }],
      [{ name: 'C:\\x', content: EMPTY_REPORT }],
      [{ name: 'x', content: { ...EMPTY_REPORT, extra: 1 } }],
      [{ name: 'x', content: { ...EMPTY_REPORT, blocks: [{ kind: 'html', text: 'a' }] } }],
    ],
  };

  it('la tabla cubre las 44 operaciones del contrato', () => {
    expect(OPERATIONS).toHaveLength(44);
    expect(Object.keys(BAD).sort()).toEqual([...OPERATIONS].sort());
  });

  it('las operaciones de importación aceptan sus argumentos válidos (no responden InvalidArgs)', async () => {
    const valid: [Operation, unknown[]][] = [
      ['import.inspect', [{ target: null }]],
      ['import.inspect', [{ target: 'P-001' }]],
      ['import.apply', [APPLY_ARGS]],
      [
        'import.apply',
        [
          {
            token: 'x'.repeat(100),
            selections: Array.from({ length: 200 }, (_, i) => selection(i)),
            continueOnFailure: true,
          },
        ],
      ],
      ['import.apply', [{ ...APPLY_ARGS, selections: [{ sourceId: 'x'.repeat(50), action: 'newId' }] }]],
      ['import.undo', []],
      ['import.status', []],
    ];
    for (const [operation, args] of valid) {
      const result = await app.handle(operation, args);
      const code = result.ok ? 'ok' : result.code;
      expect(
        ['InvalidArgs', 'UnknownOperation'],
        `${operation} ${JSON.stringify(args).slice(0, 80)}`,
      ).not.toContain(code);
    }
  });

  it('DATA_CHANGING_OPERATIONS: las nueve que cambian datos (plan §3.1 y pmo-cronograma §3.2), todas del contrato', () => {
    expect([...DATA_CHANGING_OPERATIONS].sort()).toEqual(
      [
        'projects.create',
        'projects.update',
        'projects.reassignId',
        'projects.delete',
        'recovery.apply',
        'recovery.rebuild',
        'import.apply',
        'import.undo',
        'scheduleImport.apply',
      ].sort(),
    );
    for (const op of DATA_CHANGING_OPERATIONS) expect(OPERATIONS).toContain(op);
  });

  it('la importación responde con ERROR_TEXTS: solo lleva marcadores lo que el servicio arma con su valor', () => {
    // `fromImport` usa `message` del servicio o `ERROR_TEXTS[code]`; los cuatro con marcador siempre traen `message`.
    const filledByService = ['Unreadable', 'TargetNotInBook', 'TargetNotInApp', 'CannotUnpublish'];
    for (const [code, text] of Object.entries(ERROR_TEXTS)) {
      expect(text.length, code).toBeGreaterThan(10);
      expect(/[{}]/.test(text), code).toBe(filledByService.includes(code));
    }
    // Sin letra muerta: MESSAGES solo guarda los códigos que también responden otras operaciones.
    const sharedWithOthers = ['NoTeamFolder', 'Unexpected'];
    for (const code of Object.keys(ERROR_TEXTS).filter((c) => !sharedWithOthers.includes(c)))
      expect(MESSAGES[code], code).toBeUndefined();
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
    expect((result as { message: string }).message).toMatch(/no se movió ni se borró nada/i);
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
        chooseHtmlPath: () => Promise.resolve(null),
        chooseWorkbook: () => Promise.resolve(null),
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
    expect(await ok('recovery.apply', ['P-001'], [])).toEqual({
      restored: ['P-001'],
      failed: [],
      transferIssues: [],
    });
    expect(await ok('projects.list')).toEqual([expect.objectContaining({ id: 'P-001' })]);
  });

  it('T226: tras recovery.rebuild la importación arranca vacía (sin deshacer) y funciona sobre la base nueva', async () => {
    breakIt = false;
    expect((await app.handle('import.status', [])).ok).toBe(false); // sin base: DatabaseUnavailable
    await ok('recovery.rebuild');

    expect(await ok('import.status')).toEqual({ undo: null });
    expect(await app.handle('import.undo', [])).toMatchObject({ ok: false, code: 'NothingToUndo' });
    const books = path.join(dir, 'libros');
    mkdirSync(books, { recursive: true });
    workbookChoice = path.join(books, 'libro.xlsx');
    writeFileSync(
      workbookChoice,
      await buildWorkbook({ layout: 'original', projects: [sampleProject('P-010')], idRange: [1, 99] }),
    );
    const preview = await ok<{ token: string }>('import.inspect', { target: null });
    await ok('import.apply', {
      token: preview.token,
      selections: [{ sourceId: 'P-010', action: 'create' }],
      continueOnFailure: false,
    });
    expect(await ok('import.status')).toEqual({
      undo: { created: ['P-010'], completed: [], source: 'portafolio' },
    });
    expect(await ok('import.undo')).toMatchObject({ removed: ['P-010'] });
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
    expect(await ok('recovery.apply', ['P-001'], [])).toEqual({
      restored: ['P-001'],
      failed: [],
      transferIssues: [],
    });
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

  it('subcarpeta desconocida (subfolderMissing): elegir una no mueve lo ya publicado ni borra copias', async () => {
    publish(['ana'], 'P-001');
    publish(['ana-vieja'], 'P-003');
    await rebuildBroken();
    expect(await ok('setup.getState')).toMatchObject({ subfolderMissing: true });
    expect(await ok('recovery.apply', ['P-001', 'P-003'], [])).toEqual({
      restored: ['P-001', 'P-003'],
      failed: [],
      transferIssues: [],
    });

    await ok('setup.setSubfolder', 'nueva');

    // Sin saber dónde estaban, moverlas dejaría un choque consigo mismas: se quedan donde estaban.
    expect(jsonFiles('nueva')).toEqual([]);
    expect(jsonFiles('ana')).toEqual(['P-001.json']);
    expect(jsonFiles('ana-vieja')).toEqual(['P-003.json']);
    expect(await ok('projects.get', 'P-001')).toMatchObject({ publicationStatus: 'Publicado' });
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
      chooseHtmlPath: () => Promise.resolve(null),
      chooseWorkbook: () => Promise.resolve(null),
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

  it('base de una versión más nueva: dice «Actualice la app», no pide carpeta y no aparta nada', async () => {
    app.close();
    const holder = new DatabaseSync(dbPath());
    holder.exec('UPDATE schema_version SET version = 99 WHERE id = 1');
    holder.close();
    const before = readFileSync(dbPath());
    app = start(undefined, counting());

    const state = await ok<{ dbState: string; dbCause: string; dbError: string }>('setup.getState');
    expect(state).toMatchObject({ dbState: 'MigrationFailed', dbCause: 'newerVersion' });
    expect(state.dbError).toMatch(/Actualice la app/);

    const result = await app.handle('recovery.rebuild', []);
    expect(result).toMatchObject({ ok: false, code: 'NewerDatabase' });
    expect((result as { message: string }).message).toMatch(/Actualice/);
    expect((result as { message: string }).message).toMatch(/no se movió ni se borró nada/i);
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
    expect((result as { message: string }).message).toMatch(/no se movió ni se borró nada/i);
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
      executiveReport: false,
      executiveReportFailed: false,
      author: 'ana.perez',
      appVersion: '0.1.0',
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
          chooseHtmlPath: () => Promise.resolve(null),
          chooseWorkbook: () => Promise.resolve(null),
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
      // Cambiar de subcarpeta mueve la copia ahí (decisión 2026-12-11); se quita para que no exista en disco.
      rmSync(path.join(team, 'nueva'), { recursive: true, force: true });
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
      message: 'La carpeta del equipo no está disponible. Elíjala o vuelva a conectar OneDrive.',
    });
    await ok('setup.chooseTeamFolder');
    const invalid = await app.handle('projects.create', [
      'P-001',
      { ...COPY.data.general, approvedBudgetUsd: -1 },
    ]);
    expect(invalid).toEqual({
      ok: false,
      code: 'Validation',
      message: 'Corrija los datos para guardar.',
      issues: [
        { field: 'general.approvedBudgetUsd', message: 'Presupuesto aprobado (USD): no puede ser negativo.' },
      ],
    });
    expect(await app.handle('projects.get', ['P-404'])).toMatchObject({ ok: false, code: 'NotFound' });
  });

  it('el tema y los borradores persisten al reabrir la app', async () => {
    await ok('setup.setTheme', 'light');
    await ok('drafts.save', 'P-001:general', { name: 'a medio escribir' });
    app.close();
    app = start();

    expect(await ok('setup.getState')).toMatchObject({ theme: 'light' });
    expect(await ok('drafts.get', 'P-001:general')).toEqual({ name: 'a medio escribir' });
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
    expect(await ok('recovery.apply', ['P-001'], [])).toEqual({
      restored: ['P-001'],
      failed: [],
      transferIssues: [],
    });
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

describe('publicación y choques de ID (hallazgos (a) y (b), decisiones del 2026-12-11)', () => {
  const copyFile = (sub: string[], id: string) => path.join(team, ...sub, 'pmo-proyecto', `${id}.json`);
  const writeCopyOf = (sub: string[], id: string, author: string) => {
    mkdirSync(path.dirname(copyFile(sub, id)), { recursive: true });
    const text = JSON.stringify({ ...COPY, meta: { ...COPY.meta, projectId: id, author } });
    writeFileSync(copyFile(sub, id), text);
    return text;
  };
  const authorOf = (sub: string[], id: string) =>
    (JSON.parse(readFileSync(copyFile(sub, id), 'utf8')) as PublishedCopyV1).meta.author;

  it('(a) guardar no pisa la copia de otro autor en el mismo sitio: pendiente, choque visible y se resuelve reasignando', async () => {
    await ok('setup.chooseTeamFolder');
    await ok('projects.create', 'P-001', COPY.data.general);
    // OneDrive trae la copia de luis.mora con el mismo ID al mismo sitio (la raíz).
    const theirs = writeCopyOf([], 'P-001', 'luis.mora');

    await ok('projects.update', 'P-001', 'general', { ...COPY.data.general, name: 'Cambio de ana' });

    expect(readFileSync(copyFile([], 'P-001'), 'utf8')).toBe(theirs);
    expect(await ok('projects.get', 'P-001')).toMatchObject({ publicationStatus: 'Pendiente de publicar' });
    expect(await ok('teamFolder.problems')).toEqual([
      {
        file: copyFile([], 'P-001'),
        reason:
          'El ID P-001 ya lo usa una copia publicada de luis.mora. Su proyecto P-001 queda pendiente de publicar para no reemplazarla: reasigne su ID.',
        duplicateId: 'P-001',
      },
    ]);

    await ok('projects.reassignId', 'P-001', 'P-002');

    expect(readFileSync(copyFile([], 'P-001'), 'utf8')).toBe(theirs);
    expect(authorOf([], 'P-002')).toBe('ana.perez');
    expect(await ok('projects.get', 'P-002')).toMatchObject({ publicationStatus: 'Publicado' });
    expect(await ok('teamFolder.problems')).toEqual([]);
  });

  it('(b) cambiar de subcarpeta mueve las copias propias y no deja un choque consigo misma', async () => {
    await ok('setup.chooseTeamFolder');
    await ok('setup.setSubfolder', 'ana');
    await ok('projects.create', 'P-001', COPY.data.general);
    const theirs = writeCopyOf(['ana'], 'P-002', 'luis.mora');

    await ok('setup.setSubfolder', 'ana-2027');

    expect(existsSync(copyFile(['ana'], 'P-001'))).toBe(false);
    expect(authorOf(['ana-2027'], 'P-001')).toBe('ana.perez');
    expect(readFileSync(copyFile(['ana'], 'P-002'), 'utf8')).toBe(theirs);
    expect(await ok('projects.get', 'P-001')).toMatchObject({ publicationStatus: 'Publicado' });
    expect(await ok('teamFolder.problems')).toEqual([]);
  });

  it('(a) una copia de otro autor en OTRO sitio no bloquea: es el choque de siempre (dos copias)', async () => {
    await ok('setup.chooseTeamFolder');
    await ok('setup.setSubfolder', 'ana');
    await ok('projects.create', 'P-001', COPY.data.general);
    writeCopyOf(['luis'], 'P-001', 'luis.mora');

    await ok('projects.update', 'P-001', 'general', { ...COPY.data.general, name: 'Cambio de ana' });

    expect(await ok('projects.get', 'P-001')).toMatchObject({ publicationStatus: 'Publicado' });
    const problems = await ok<{ duplicateId?: string }[]>('teamFolder.problems');
    expect(problems.map((p) => p.duplicateId)).toEqual(['P-001', 'P-001']);
  });

  it('CA-03: projects.delete borra el proyecto y su copia propia, deja la ajena, y el ID vuelve a estar libre', async () => {
    await ok('setup.chooseTeamFolder');
    await ok('projects.create', 'P-001', COPY.data.general);
    const mine = copyFile([], 'P-001');
    const theirs = writeCopyOf(['luis'], 'P-001', 'luis.mora');
    expect(existsSync(mine)).toBe(true);

    await ok('projects.delete', 'P-001');

    expect(existsSync(mine)).toBe(false);
    expect(readFileSync(copyFile(['luis'], 'P-001'), 'utf8')).toBe(theirs);
    expect(await ok<{ id: string }[]>('projects.list')).toEqual([]);
    expect(await app.handle('projects.get', ['P-001'])).toMatchObject({ ok: false, code: 'NotFound' });
    expect(await app.handle('projects.delete', ['P-001'])).toMatchObject({ ok: false, code: 'NotFound' });
    // El ID de la copia ajena sigue ocupado; uno propio borrado se libera.
    await ok('projects.create', 'P-002', COPY.data.general);
    await ok('projects.delete', 'P-002');
    await ok('projects.create', 'P-002', COPY.data.general);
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
      message: 'La carpeta del equipo no está disponible. Elíjala o vuelva a conectar OneDrive.',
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

/** Exportar y guardar lo que se ve: genera (`*.exportPdf`) y, si salió bien, escribe (`pdf.save`). */
const exportAndSave = async (operation: Operation, args: unknown) => {
  const made = await app.handle(operation, [args]);
  if (!made.ok) return made;
  return app.handle('pdf.save', [{ id: (made.value as { id: string }).id }]);
};

describe('CR-12: report.saveHtml', () => {
  const save = () =>
    app.handle('report.saveHtml', [{ name: 'Tablero-Portafolio-2027-03-01', content: EMPTY_REPORT }]);

  it('pide dónde guardar, con extensión .html, y escribe el archivo armado', async () => {
    pdfChoice = path.join(dir, 'reporte.html');
    expect(await save()).toEqual({ ok: true, value: { saved: true } });
    expect(pdfNames).toEqual(['Tablero-Portafolio-2027-03-01.html']);
    expect(readFileSync(pdfChoice, 'utf8')).toMatch(/^<!DOCTYPE html>/);
  });

  it('cancelar no escribe; un destino imposible responde sin la ruta', async () => {
    pdfChoice = null;
    expect(await save()).toEqual({ ok: true, value: { saved: false } });
    pdfChoice = path.join(dir, 'no-existe', 'r.html');
    const failed = await save();
    expect(failed).toMatchObject({ ok: false, code: 'ReportNotSaved' });
    expect(JSON.stringify(failed)).not.toContain('no-existe');
  });
});

describe('portfolio.exportPdf (T119; AC14)', () => {
  const exportPdf = (request: unknown = PDF_REQUEST) => exportAndSave('portfolio.exportPdf', request);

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

  it('CR-09: exportar solo genera: no pide destino ni escribe hasta «Guardar PDF»', async () => {
    const made = await ok<{ id: string; name: string; pdf: Uint8Array }>('portfolio.exportPdf', PDF_REQUEST);
    expect(Buffer.from(made.pdf).toString()).toBe('%PDF-1.4 prueba');
    expect(made.name).toBe('Tablero-Portafolio-2026-12-06.pdf');
    expect(pdfNames).toEqual([]);
    expect(readdirSync(dir).sort()).toEqual(['datos', 'equipo']);
  });

  it('CR-10: se guardan los bytes que se vieron, sin volver a generar, y el ID sirve una vez', async () => {
    const { id } = await ok<{ id: string }>('portfolio.exportPdf', PDF_REQUEST);
    pdfRender = () => Promise.resolve(Buffer.from('otra cosa'));
    expect(await ok('pdf.save', { id })).toEqual({ saved: true });
    expect(readFileSync(pdfChoice ?? '', 'utf8')).toBe('%PDF-1.4 prueba');
    expect(pdfRenders).toBe(1);
    expect(await app.handle('pdf.save', [{ id }])).toMatchObject({ ok: false, code: 'PdfGone' });
  });

  it('CR-10: descartar (cerrar) deja de poder guardarse; un ID ajeno no toca el vigente', async () => {
    const { id } = await ok<{ id: string }>('portfolio.exportPdf', PDF_REQUEST);
    await ok('pdf.discard', { id: 'otro' });
    await ok('pdf.discard', { id });
    expect(await app.handle('pdf.save', [{ id }])).toMatchObject({ ok: false, code: 'PdfGone' });
    expect(pdfNames).toEqual([]);
  });

  it('cancelar el cuadro responde ok con saved: false, sin escribir nada', async () => {
    pdfChoice = null;
    expect(await exportPdf()).toEqual({ ok: true, value: { saved: false } });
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
    expect(result).toMatchObject({ ok: false, code: 'PdfNotSaved' });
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

describe('T226: importar por window.pulse (revisión de datos de handle; AC1, AC6, AC7, AC11, AC12)', () => {
  interface Preview {
    token: string;
    file: string;
    projects: { sourceId: string; state: string; choices: string[] }[];
  }
  interface ApplyResult {
    applied: { sourceId: string; id: string; kind: string }[];
    failed: { sourceId: string; reason: string }[];
    notApplied: string[];
    undoAvailable: boolean;
  }
  interface Status {
    undo: { created: string[]; completed: string[]; source: string } | null;
  }

  /** Escribe el libro en una carpeta temporal y lo deja listo para que el cuadro sustituido lo «elija». */
  const chooseBook = async (name: string, ids: string[]): Promise<string> => {
    const books = path.join(dir, 'libros');
    mkdirSync(books, { recursive: true });
    const file = path.join(books, name);
    writeFileSync(
      file,
      await buildWorkbook({
        layout: 'original',
        projects: ids.map((id) => sampleProject(id)),
        author: 'Responsable Uno',
        idRange: [1, 99],
      }),
    );
    workbookChoice = file;
    return file;
  };
  const inspect = async (ids: string[], target: string | null = null): Promise<Preview> => {
    await chooseBook('PULSE_Importacion.xlsx', ids);
    return ok<Preview>('import.inspect', { target });
  };
  const create = (token: string, sourceIds: string[], continueOnFailure = false) =>
    ok<ApplyResult>('import.apply', {
      token,
      selections: sourceIds.map((sourceId) => ({ sourceId, action: 'create' })),
      continueOnFailure,
    });
  const status = () => ok<Status>('import.status');
  const listIds = async () => (await ok<{ id: string }[]>('projects.list')).map((p) => p.id);
  const errorOf = async (operation: Operation, ...args: unknown[]) => {
    const result = await app.handle(operation, args);
    if (result.ok) throw new Error(`${operation} debía fallar: ${JSON.stringify(result)}`);
    return { code: result.code, message: result.message };
  };
  /** Un proyecto de la app que no viene en el libro: para cambiar datos «en medio». */
  const otherProject = async () => {
    await ok('projects.create', 'P-001', { ...sampleProject('P-001').general, name: 'De la app' });
  };
  const touchOther = () =>
    ok('projects.update', 'P-001', 'general', { ...sampleProject('P-001').general, name: 'Cambiado' });

  beforeEach(async () => {
    await ok('setup.chooseTeamFolder');
  });

  it('una transferencia dañada en otro proyecto no bloquea importar un libro de portafolio (T416)', async () => {
    await otherProject();
    const db = new DatabaseSync(path.join(userData, 'pulse.db'));
    db.prepare('INSERT INTO transfer (project_id, document, updated_at) VALUES (?, ?, ?)').run(
      'P-001',
      '{dañado',
      clock,
    );
    db.close();

    const preview = await inspect(['P-010']);
    const applied = await create(preview.token, ['P-010']);

    expect(applied.applied.map((a) => a.id)).toEqual(['P-010']);
    expect(await listIds()).toEqual(['P-001', 'P-010']);
    expect(await ok('import.undo')).toMatchObject({ removed: ['P-010'] });
  });

  it('inspect → apply → status (ofrece) → undo sin nada en medio funciona: el registro no nace obsoleto', async () => {
    const preview = await inspect(['P-010', 'P-011']);
    expect(workbookAsks).toBe(1);
    expect(preview.token).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(preview.file).toBe('PULSE_Importacion.xlsx');
    expect(preview.projects.map((p) => [p.sourceId, p.state])).toEqual([
      ['P-010', 'new'],
      ['P-011', 'new'],
    ]);

    const result = await create(preview.token, ['P-010']);
    expect(result.applied.map((a) => [a.id, a.kind])).toEqual([['P-010', 'created']]);
    expect(result.undoAvailable).toBe(true);
    expect(await listIds()).toEqual(['P-010']);
    expect(existsSync(path.join(team, 'pmo-proyecto', 'P-010.json'))).toBe(true);

    expect(await status()).toEqual({ undo: { created: ['P-010'], completed: [], source: 'portafolio' } });
    expect(await ok('import.undo')).toEqual({ restored: [], removed: ['P-010'], pending: [] });
    expect(await listIds()).toEqual([]);
    expect(existsSync(path.join(team, 'pmo-proyecto', 'P-010.json'))).toBe(false);
    expect(await status()).toEqual({ undo: null });
    expect(await errorOf('import.undo')).toEqual({
      code: 'NothingToUndo',
      message: ERROR_TEXTS.NothingToUndo,
    });
  });

  it('un projects.update entre inspect y apply → PreviewStale y no se escribe nada', async () => {
    await otherProject();
    const preview = await inspect(['P-010']);
    await touchOther();
    expect(
      await errorOf('import.apply', {
        token: preview.token,
        selections: [{ sourceId: 'P-010', action: 'create' }],
        continueOnFailure: false,
      }),
    ).toEqual({ code: 'PreviewStale', message: ERROR_TEXTS.PreviewStale });
    expect(await listIds()).toEqual(['P-001']);
  });

  it('un projects.update entre apply y undo → status deja de ofrecer y undo da UndoStale', async () => {
    await otherProject();
    const preview = await inspect(['P-010']);
    await create(preview.token, ['P-010']);
    await touchOther();
    expect(await status()).toEqual({ undo: null });
    expect(await errorOf('import.undo')).toEqual({ code: 'UndoStale', message: ERROR_TEXTS.UndoStale });
    expect(await listIds()).toEqual(['P-001', 'P-010']);
  });

  it('un import.undo sube la revisión: un inspect abierto entre apply y undo da PreviewStale tras el undo', async () => {
    const first = await inspect(['P-010']);
    await create(first.token, ['P-010']);
    const second = await inspect(['P-011']);
    expect(await ok('import.undo')).toMatchObject({ removed: ['P-010'] });
    expect(
      await errorOf('import.apply', {
        token: second.token,
        selections: [{ sourceId: 'P-011', action: 'create' }],
        continueOnFailure: false,
      }),
    ).toEqual({ code: 'PreviewStale', message: ERROR_TEXTS.PreviewStale });
    expect(await listIds()).toEqual([]);
  });

  /** Una copia de P-001 de otra persona: con el P-001 de la app, un choque que `projects.reassignId` resuelve. */
  const foreignCopy = () => {
    mkdirSync(path.join(team, 'luis', 'pmo-proyecto'), { recursive: true });
    writeFileSync(
      path.join(team, 'luis', 'pmo-proyecto', 'P-001.json'),
      JSON.stringify({ ...COPY, meta: { ...COPY.meta, author: 'luis.mora' } }),
    );
  };
  /** Copia publicada propia de P-001 que la app no tiene: lo que `recovery.apply` trae. */
  const ownCopyToRecover = () => {
    mkdirSync(path.join(team, 'ana', 'pmo-proyecto'), { recursive: true });
    writeFileSync(path.join(team, 'ana', 'pmo-proyecto', 'P-001.json'), JSON.stringify(COPY));
  };

  // Cada operación de DATA_CHANGING_OPERATIONS invalida lo abierto antes de ella. `recovery.rebuild` no está:
  // solo corre sin base, cuando no hay importación abierta, y `wire` crea un importador nuevo sin ranura ni deshacer.
  const CHANGES: [string, () => Promise<void>, () => Promise<unknown>][] = [
    ['projects.create', () => Promise.resolve(), () => otherProject()],
    [
      'projects.reassignId',
      async () => {
        await otherProject();
        foreignCopy();
      },
      () => ok('projects.reassignId', 'P-001', 'P-002'),
    ],
    ['recovery.apply', () => Promise.resolve(ownCopyToRecover()), () => ok('recovery.apply', ['P-001'], [])],
  ];

  it.each(CHANGES)(
    'un %s entre inspect y apply → PreviewStale y no se escribe nada',
    async (_op, prepare, change) => {
      await prepare();
      const preview = await inspect(['P-010']);
      const before = await listIds();
      await change();
      const after = await listIds();
      expect(after).not.toEqual(before); // la operación cambió datos de verdad
      expect(
        await errorOf('import.apply', {
          token: preview.token,
          selections: [{ sourceId: 'P-010', action: 'create' }],
          continueOnFailure: false,
        }),
      ).toEqual({ code: 'PreviewStale', message: ERROR_TEXTS.PreviewStale });
      expect(await listIds()).toEqual(after);
    },
  );

  it.each(CHANGES)(
    'un %s entre apply y undo → status deja de ofrecer y undo da UndoStale',
    async (_op, prepare, change) => {
      await prepare();
      const preview = await inspect(['P-010']);
      await create(preview.token, ['P-010']);
      await change();
      expect(await status()).toEqual({ undo: null });
      expect(await errorOf('import.undo')).toEqual({ code: 'UndoStale', message: ERROR_TEXTS.UndoStale });
      expect(await listIds()).toContain('P-010');
    },
  );

  describe('una operación de datos que lanza tras escribir (Unexpected) también sube la revisión', () => {
    /** Llamadas a `now` que faltan para lanzar: `1` deja pasar la de `repo.create` (antes del commit) y lanza en la siguiente. */
    let trap = -1;
    beforeEach(() => {
      app.close();
      trap = -1;
      app = start(undefined, {
        now: () => {
          if (trap >= 0 && trap-- === 0) throw new Error('fallo tras escribir');
          return clock;
        },
      });
    });
    const createThatThrowsAfterWriting = async () => {
      trap = 1;
      const result = await app.handle('projects.create', ['P-001', sampleProject('P-001').general]);
      expect(result).toMatchObject({ ok: false, code: 'Unexpected' });
      expect(await listIds()).toContain('P-001'); // lanzó DESPUÉS del commit: el dato quedó escrito
    };

    it('entre inspect y apply → PreviewStale', async () => {
      const preview = await inspect(['P-010']);
      await createThatThrowsAfterWriting();
      expect(
        await errorOf('import.apply', {
          token: preview.token,
          selections: [{ sourceId: 'P-010', action: 'create' }],
          continueOnFailure: false,
        }),
      ).toEqual({ code: 'PreviewStale', message: ERROR_TEXTS.PreviewStale });
      expect(await listIds()).toEqual(['P-001']);
    });

    it('entre apply y undo → status deja de ofrecer y undo da UndoStale', async () => {
      const preview = await inspect(['P-010']);
      await create(preview.token, ['P-010']);
      await createThatThrowsAfterWriting();
      expect(await status()).toEqual({ undo: null });
      expect(await errorOf('import.undo')).toEqual({ code: 'UndoStale', message: ERROR_TEXTS.UndoStale });
      expect(await listIds()).toEqual(['P-001', 'P-010']);
    });
  });

  describe('una operación de LECTURA que lanza (Unexpected) no sube la revisión', () => {
    let trap = -1;
    beforeEach(() => {
      app.close();
      trap = -1;
      app = start(undefined, {
        now: () => {
          if (trap >= 0 && trap-- === 0) throw new Error('fallo al leer');
          return clock;
        },
      });
    });
    /** `projects.get` calcula la salud con «hoy» (`now`): lanza en la primera llamada. */
    const getThatThrows = async (id: string) => {
      trap = 0;
      expect(await app.handle('projects.get', [id])).toMatchObject({ ok: false, code: 'Unexpected' });
      expect(trap).toBe(-1); // la trampa saltó: la lectura lanzó de verdad
    };

    it('entre inspect y apply → la vista previa sigue valiendo (sin PreviewStale)', async () => {
      await otherProject();
      const preview = await inspect(['P-010']);
      await getThatThrows('P-001');
      await create(preview.token, ['P-010']);
      expect(await listIds()).toEqual(['P-001', 'P-010']);
    });

    it('entre apply y undo → deshacer sigue disponible (sin UndoStale)', async () => {
      const preview = await inspect(['P-010']);
      await create(preview.token, ['P-010']);
      await getThatThrows('P-010');
      expect((await status()).undo).not.toBeNull();
      await ok('import.undo');
      expect(await listIds()).toEqual([]);
    });
  });

  it('un apply con fallo y applied vacío no sube la revisión: la segunda llamada con el mismo token aplica los demás', async () => {
    await otherProject();
    const preview = await inspect(['P-001', 'P-010']);
    const selections = [
      { sourceId: 'P-001', action: 'create' }, // existe en la app: no admite «crear»
      { sourceId: 'P-010', action: 'create' },
    ];
    const first = await ok<ApplyResult>('import.apply', {
      token: preview.token,
      selections,
      continueOnFailure: false,
    });
    expect(first).toMatchObject({ applied: [], notApplied: ['P-010'], undoAvailable: false });
    expect(first.failed.map((f) => f.sourceId)).toEqual(['P-001']);
    expect(await status()).toEqual({ undo: null });

    const second = await ok<ApplyResult>('import.apply', {
      token: preview.token,
      selections,
      continueOnFailure: true,
    });
    expect(second.applied.map((a) => a.id)).toEqual(['P-010']);
    // Una sola subida (la del segundo apply): el registro de deshacer coincide con la revisión.
    expect(await status()).toEqual({ undo: { created: ['P-010'], completed: [], source: 'portafolio' } });
    expect(await ok('import.undo')).toMatchObject({ removed: ['P-010'] });
    expect(await listIds()).toEqual(['P-001']);
  });

  it('params.save, borradores, publicación, import.inspect, import.status y los errores no suben la revisión', async () => {
    await otherProject();
    const preview = await inspect(['P-010']);
    await create(preview.token, ['P-010']);

    const params = await ok<{ params: unknown }>('params.get');
    await ok('params.save', params.params);
    await ok('drafts.save', 'P-001:general', { name: 'borrador' });
    await ok('drafts.discard', 'P-001:general');
    await ok('setup.chooseTeamFolder'); // republica lo pendiente
    await ok('setup.setSubfolder', '');
    await inspect(['P-011']);
    workbookChoice = null;
    expect(await ok('import.inspect', { target: null })).toEqual({ canceled: true });
    await status();
    await status();
    // Operaciones que cambian datos pero responden error: tampoco suben.
    expect((await errorOf('projects.create', 'P-001', sampleProject('P-001').general)).code).toBe(
      'DuplicateId',
    );
    expect((await errorOf('projects.update', 'P-404', 'general', sampleProject('P-404').general)).code).toBe(
      'NotFound',
    );
    expect((await errorOf('recovery.rebuild')).code).toBe('DatabaseOk');

    expect(await status()).toEqual({ undo: { created: ['P-010'], completed: [], source: 'portafolio' } });
    expect(await ok('import.undo')).toMatchObject({ removed: ['P-010'] });
  });

  it('completar un proyecto de la app y deshacer lo deja como estaba (AC7)', async () => {
    await ok('projects.create', 'P-010', { ...sampleProject('P-010').general, projectManager: null });
    const before = await ok<{ general: unknown }>('projects.get', 'P-010');
    const preview = await inspect(['P-010'], 'P-010');
    expect(preview.projects.map((p) => [p.sourceId, p.state, p.choices])).toEqual([
      ['P-010', 'exists', ['complete']],
    ]);
    const result = await ok<ApplyResult>('import.apply', {
      token: preview.token,
      selections: [{ sourceId: 'P-010', action: 'complete' }],
      continueOnFailure: false,
    });
    expect(result.applied.map((a) => a.kind)).toEqual(['completed']);
    expect(await status()).toEqual({ undo: { created: [], completed: ['P-010'], source: 'portafolio' } });
    expect(await ok('import.undo')).toEqual({ restored: ['P-010'], removed: [], pending: [] });
    expect((await ok<{ general: unknown }>('projects.get', 'P-010')).general).toEqual(before.general);
  });

  it('errores con código y mensaje en español, sin rutas ni contenido del libro (AC11)', async () => {
    const xlsm = path.join(dir, 'libros', 'macro.xlsm');
    mkdirSync(path.dirname(xlsm), { recursive: true });
    writeFileSync(xlsm, 'no es un libro');
    workbookChoice = xlsm;
    expect(await errorOf('import.inspect', { target: null })).toEqual({
      code: 'NotXlsx',
      message: ERROR_TEXTS.NotXlsx,
    });

    const broken = path.join(dir, 'libros', 'roto.xlsx');
    writeFileSync(broken, 'esto no es un zip');
    workbookChoice = broken;
    const unreadable = await errorOf('import.inspect', { target: null });
    expect(unreadable.code).toBe('Unreadable');
    expect(unreadable.message).toMatch(/^No se pudo leer el libro: /);
    expect(unreadable.message).not.toContain(dir);

    expect(await errorOf('import.inspect', { target: 'P-404' })).toEqual({
      code: 'TargetNotInApp',
      message: 'El proyecto P-404 no está en la app.',
    });
    expect(await errorOf('import.apply', APPLY_ARGS)).toEqual({
      code: 'PreviewExpired',
      message: ERROR_TEXTS.PreviewExpired,
    });

    const file = await chooseBook('secreto.xlsx', ['P-010']);
    const preview = await app.handle('import.inspect', [{ target: null }]);
    expect(preview.ok).toBe(true);
    const text = JSON.stringify(preview);
    expect(text).not.toContain(JSON.stringify(dir).slice(1, -1));
    expect(text).not.toContain(path.basename(dir));
    expect(text).toContain('"file":"secreto.xlsx"');
    // La vista previa es texto: no trae las filas del libro (por ejemplo, los hitos con su ID de fila).
    expect(text).not.toContain('"milestoneId"');
    expect(file.endsWith('secreto.xlsx')).toBe(true);
  });

  it('sin carpeta del equipo: «Nuevo proyecto → Importar» responde NoTeamFolder sin abrir el cuadro', async () => {
    app.close();
    rmSync(userData, { recursive: true, force: true });
    mkdirSync(userData);
    app = start();
    await chooseBook('libro.xlsx', ['P-010']);
    expect(await errorOf('import.inspect', { target: null })).toEqual({
      code: 'NoTeamFolder',
      message: ERROR_TEXTS.NoTeamFolder,
    });
    expect(workbookAsks).toBe(0);
  });
});

describe('«hoy» local único en el proceso principal (D-12, pmo-cronograma §4.6)', () => {
  let tz: string | undefined;
  beforeEach(() => {
    tz = process.env.TZ;
    process.env.TZ = 'America/Tegucigalpa';
  });
  afterEach(() => {
    if (tz === undefined) delete process.env.TZ;
    else process.env.TZ = tz;
  });

  const milestone = (date: string) => ({
    milestoneId: 'H-01',
    name: 'Hito',
    owner: null,
    date,
    acceptanceCriteria: null,
    status: 'Saludable',
  });
  const milestonesSignal = async () => {
    const project = await ok<{ computed: { health: { signals: { name: string; status: string }[] } } }>(
      'projects.get',
      'P-001',
    );
    return project.computed.health.signals.find((s) => s.name === 'Hitos')?.status;
  };

  it('a las 19:30 del 9 local (01:30 UTC del 10) hoy es el 9: un hito del 9 no está vencido, uno del 8 sí', async () => {
    clock = '2027-03-10T01:30:00.000Z';
    expect(todayIso(new Date(clock))).toBe('2027-03-09');
    await ok('setup.chooseTeamFolder');
    await ok('projects.create', 'P-001', COPY.data.general);
    // Un proyecto nuevo trae las 4 macro (T518); aquí se parte de un cronograma vacío.
    await ok('projects.update', 'P-001', 'schedule', {
      cutoffDate: null,
      baseline: null,
      tasks: [],
      keyDates: [],
    });

    // D-6: los hitos a mano solo se escriben con un borrador viejo de esa sección.
    await ok('drafts.save', 'P-001:milestones', {});
    await ok('projects.update', 'P-001', 'milestones', [milestone('2027-03-09')]);
    expect(await milestonesSignal()).toBe('Saludable');

    await ok('drafts.save', 'P-001:milestones', {});
    await ok('projects.update', 'P-001', 'milestones', [milestone('2027-03-08')]);
    expect(await milestonesSignal()).toBe('Atención');
  });
});

describe('CR-18, CT-19: respaldo previo a migrar a la v8 (D-7)', () => {
  const dbPath = () => path.join(userData, 'pulse.db');
  const backups = () => readdirSync(userData).filter((f) => f.startsWith('pulse.antes-'));

  /** Deja en la carpeta de datos una base v2 con datos, como la que dejó la versión anterior de la app. */
  function writeBaseV2() {
    app.close();
    rmSync(dbPath(), { force: true });
    rmSync(`${dbPath()}-wal`, { force: true });
    rmSync(`${dbPath()}-shm`, { force: true });
    const db = openDatabase(dbPath());
    expect(migrate(db, pmoMigrations.slice(0, 2)).ok).toBe(true);
    seedBaseV2(db);
    const dump = dumpAll(db);
    db.close();
    return dump;
  }

  /** Deja en la carpeta de datos una base v3 con datos (cronograma incluido), como la que dejó la versión anterior. */
  function writeBaseV3() {
    app.close();
    rmSync(dbPath(), { force: true });
    rmSync(`${dbPath()}-wal`, { force: true });
    rmSync(`${dbPath()}-shm`, { force: true });
    const db = openDatabase(dbPath());
    expect(migrate(db, pmoMigrations.slice(0, 3)).ok).toBe(true);
    seedBaseV3(db);
    const dump = dumpAll(db);
    db.close();
    return dump;
  }

  it('CT-19: base v3 → existe el respaldo «antes-v8» idéntico al original y la base queda en v8', async () => {
    const original = writeBaseV3();

    app = start();

    expect(await ok('setup.getState')).toMatchObject({ dbState: 'ok' });
    expect(backups()).toEqual([backupName(new Date(clock))]);
    expect(backups()[0]).toMatch(/^pulse\.antes-v8-\d{4}-\d{2}-\d{2}-\d{6}\.db$/);
    const copy = new DatabaseSync(path.join(userData, backups()[0] as string), { readOnly: true });
    expect(dumpAll(copy)).toEqual(original);
    copy.close();
    const db = new DatabaseSync(dbPath(), { readOnly: true });
    expect(db.prepare('SELECT version FROM schema_version WHERE id = 1').get()).toEqual({ version: 8 });
    db.close();
    expect(await ok('projects.list')).toHaveLength(2);
  });

  it('T509: base v4 → existe el respaldo «antes-v8» idéntico al original y la base queda en v8 con los proyectos «con»', async () => {
    app.close();
    for (const f of ['', '-wal', '-shm']) rmSync(`${dbPath()}${f}`, { force: true });
    const seeded = openDatabase(dbPath());
    expect(migrate(seeded, pmoMigrations.slice(0, 4)).ok).toBe(true);
    seedBaseV4(seeded);
    const original = dumpAll(seeded);
    seeded.close();

    app = start();

    expect(await ok('setup.getState')).toMatchObject({ dbState: 'ok' });
    expect(backups()).toEqual([backupName(new Date(clock))]);
    const copy = new DatabaseSync(path.join(userData, backups()[0] as string), { readOnly: true });
    expect(dumpAll(copy)).toEqual(original);
    copy.close();
    const db = new DatabaseSync(dbPath(), { readOnly: true });
    expect(db.prepare('SELECT version FROM schema_version WHERE id = 1').get()).toEqual({ version: 8 });
    db.close();
    expect(await ok('projects.list')).toHaveLength(2);
  });

  it('CT-19: base v3 con el disco lleno (copia que falla) → no se migra y el mensaje va en español sin ruta', async () => {
    const original = writeBaseV3();

    app = start(undefined, {
      copyFile: () => {
        throw Object.assign(new Error(`ENOSPC: no space left on device, copyfile '${dbPath()}'`), {
          code: 'ENOSPC',
        });
      },
    });

    const state = await ok<{ dbState: string; dbCause: string; dbError: string }>('setup.getState');
    expect(state).toMatchObject({ dbState: 'MigrationFailed', dbCause: 'transient' });
    expect(state.dbError).toMatch(/copia de seguridad/);
    expect(state.dbError).not.toContain(userData);
    expect(state.dbError).not.toMatch(/ENOSPC/);
    expect(backups()).toEqual([]);
    app.close();
    const db = openDatabase(dbPath());
    expect(db.prepare('SELECT version FROM schema_version WHERE id = 1').get()).toEqual({ version: 3 });
    expect(dumpAll(db)).toEqual(original);
    db.close();
  });

  it('CT-19: base ya en v7 → no se crea ningún respaldo al volver a abrir', async () => {
    writeBaseV3();
    app = start();
    expect(await ok('setup.getState')).toMatchObject({ dbState: 'ok' });
    app.close();
    for (const f of backups()) rmSync(path.join(userData, f));
    app = start();
    expect(await ok('setup.getState')).toMatchObject({ dbState: 'ok' });
    expect(backups()).toEqual([]);
  });

  it('base v2 → existe el respaldo con el contenido del original y la base queda en v8', async () => {
    const original = writeBaseV2();

    app = start();

    expect(await ok('setup.getState')).toMatchObject({ dbState: 'ok' });
    expect(backups()).toEqual([backupName(new Date(clock))]);
    const copy = new DatabaseSync(path.join(userData, backups()[0] as string), { readOnly: true });
    expect(dumpAll(copy)).toEqual(original);
    copy.close();
    const db = new DatabaseSync(dbPath(), { readOnly: true });
    expect(db.prepare('SELECT version FROM schema_version WHERE id = 1').get()).toEqual({ version: 8 });
    db.close();
    expect(await ok('projects.list')).toHaveLength(2);
  });

  it('base recién creada → no se crea respaldo', async () => {
    app.close();
    app = start();
    expect(await ok('setup.getState')).toMatchObject({ dbState: 'ok' });
    app.close();
    app = start();
    expect(await ok('setup.getState')).toMatchObject({ dbState: 'ok' });
    expect(backups()).toEqual([]);
  });

  it('copia que falla → la base sigue en v2, causa «transient» y mensaje en español sin ruta', async () => {
    const original = writeBaseV2();

    app = start(undefined, {
      copyFile: () => {
        throw Object.assign(new Error(`EBUSY: resource busy or locked, copyfile '${dbPath()}'`), {
          code: 'EBUSY',
        });
      },
    });

    const state = await ok<{ dbState: string; dbCause: string; dbError: string }>('setup.getState');
    expect(state).toMatchObject({ dbState: 'MigrationFailed', dbCause: 'transient' });
    expect(state.dbError).toMatch(/copia de seguridad/);
    expect(state.dbError).not.toContain(userData);
    expect(backups()).toEqual([]);
    app.close();
    const db = openDatabase(dbPath());
    expect(db.prepare('SELECT version FROM schema_version WHERE id = 1').get()).toEqual({ version: 2 });
    expect(dumpAll(db)).toEqual(original);
    db.close();

    // Reintentar sin el fallo: respalda y migra.
    app = start();
    expect(await ok('setup.getState')).toMatchObject({ dbState: 'ok' });
    expect(backups()).toHaveLength(1);
  });
});

// T327 (pmo-cronograma): publicar y recuperar con cronograma y referencia (CR-28) y leer copias de la versión anterior
// (CR-47), con una carpeta temporal real y la tabla de versiones única.
describe('CR-28, CR-47: la copia publicada lleva cronograma y referencia, y se recupera', () => {
  const scheduleData = {
    cutoffDate: '2027-02-15',
    baseline: { version: 'LB-1', date: '2027-01-04' },
    tasks: [
      {
        id: 'H-1',
        phase: 2,
        activity: 'Diseño aprobado',
        owner: 'Ana Pérez',
        front: null,
        isMilestone: true,
        dependsOn: null,
        durationDays: 5,
        plannedStart: '2027-02-01',
        plannedEnd: '2027-02-05',
        actualStart: null,
        actualEnd: null,
        baselineStart: '2027-02-01',
        baselineEnd: '2027-02-05',
        progressPct: 40,
        notes: null,
        acceptanceCriteria: 'Acta firmada',
      },
    ],
    keyDates: [{ name: 'Fin de diseño', plannedDate: '2027-02-05', actualDate: null, linkedTaskId: 'H-1' }],
  };

  const findCopy = (id: string): string | null => {
    const walk = (folder: string): string | null => {
      for (const entry of readdirSync(folder, { withFileTypes: true })) {
        const full = path.join(folder, entry.name);
        if (entry.isDirectory()) {
          const found = walk(full);
          if (found !== null) return found;
        } else if (entry.name === `${id}.json`) return full;
      }
      return null;
    };
    return walk(team);
  };
  const readCopyFile = (id: string) => {
    const file = findCopy(id);
    if (file === null) throw new Error(`sin copia de ${id}`);
    return JSON.parse(readFileSync(file, 'utf8')) as {
      meta: { schemaVersion: number };
      data: { schedule: unknown; milestones: unknown; general: { scheduleProgressPct: number | null } };
    };
  };

  /** Un proyecto con cronograma y con los hitos y el % de referencia de la versión anterior (por borrador viejo). */
  async function projectWithBoth() {
    await ok('setup.chooseTeamFolder');
    await ok('projects.create', 'P-001', COPY.data.general);
    await ok('drafts.save', 'P-001:milestones', {});
    await ok('projects.update', 'P-001', 'milestones', COPY.data.milestones);
    await ok('drafts.save', 'P-001:general', { scheduleProgressPct: 40 });
    await ok('projects.update', 'P-001', 'general', { ...COPY.data.general, scheduleProgressPct: 40 });
    await ok('projects.update', 'P-001', 'schedule', scheduleData);
  }

  it('CR-28: guardar publica una copia v6 con el cronograma y la referencia', async () => {
    await projectWithBoth();

    const copy = readCopyFile('P-001');

    expect(copy.meta.schemaVersion).toBe(6);
    expect(copy.data.schedule).toEqual(scheduleData);
    expect(copy.data.milestones).toEqual(COPY.data.milestones);
    expect(copy.data.general.scheduleProgressPct).toBe(40);
  });

  it('CR-28: con la carpeta no disponible queda «Pendiente de publicar» y se publica al volver', async () => {
    await projectWithBoth();
    rmSync(team, { recursive: true, force: true });

    await ok('projects.update', 'P-001', 'schedule', { ...scheduleData, cutoffDate: '2027-02-20' });
    expect(await ok('projects.get', 'P-001')).toMatchObject({ publicationStatus: 'Pendiente de publicar' });

    mkdirSync(team);
    await ok('setup.chooseTeamFolder');

    expect(await ok('projects.get', 'P-001')).toMatchObject({ publicationStatus: 'Publicado' });
    expect((readCopyFile('P-001').data.schedule as { cutoffDate: string }).cutoffDate).toBe('2027-02-20');
  });

  it('CR-28: con la base vacía, «Recuperar» restaura el mismo cronograma y los mismos valores de referencia', async () => {
    await projectWithBoth();
    const before = await ok<{ schedule: unknown; milestones: unknown; general: unknown }>(
      'projects.get',
      'P-001',
    );

    // Base vacía: se borra el archivo y la app arranca de nuevo (las preferencias, la carpeta, se vuelven a elegir).
    app.close();
    for (const suffix of ['', '-wal', '-shm'])
      rmSync(path.join(userData, `pulse.db${suffix}`), { force: true });
    app = start();
    await ok('setup.chooseTeamFolder');
    expect(await ok('projects.list')).toEqual([]);
    await ok('recovery.apply', ['P-001'], []);

    const after = await ok<{ schedule: unknown; milestones: unknown; general: unknown }>(
      'projects.get',
      'P-001',
    );
    expect(after.schedule).toEqual(before.schedule);
    expect(after.milestones).toEqual(before.milestones);
    expect(after.general).toEqual(before.general);
  });

  it('CR-47: una copia v1 de la versión anterior se recupera con el cronograma vacío y la referencia intacta', async () => {
    await ok('setup.chooseTeamFolder');
    const folder = path.join(team, 'ana', 'pmo-proyecto');
    mkdirSync(folder, { recursive: true });
    writeFileSync(path.join(folder, 'P-001.json'), JSON.stringify(COPY));

    expect(await ok('recovery.scan')).toMatchObject({ found: [expect.objectContaining({ id: 'P-001' })] });
    expect(await ok('recovery.apply', ['P-001'], [])).toEqual({
      restored: ['P-001'],
      failed: [],
      transferIssues: [],
    });

    const project = await ok<{
      schedule: unknown;
      milestones: unknown;
      general: { scheduleProgressPct: number | null };
      computed: { vigentes: { milestonesSource: string; progressSource: string | null } };
    }>('projects.get', 'P-001');
    expect(project.schedule).toEqual({ cutoffDate: null, baseline: null, tasks: [], keyDates: [] });
    expect(project.milestones).toEqual(COPY.data.milestones);
    expect(project.general.scheduleProgressPct).toBe(COPY.data.general.scheduleProgressPct);
    expect(project.computed.vigentes).toMatchObject({
      milestonesSource: 'referencia',
      progressSource: 'referencia',
    });
  });
});

// T328/T329 (pmo-cronograma): el PDF del cronograma, el tope del borrador y lo que aún no está conectado.
describe('reportes-gerencia: schedule.report', () => {
  const create = async () => {
    await ok('setup.chooseTeamFolder');
    await ok('projects.create', 'P-001', COPY.data.general);
  };
  const report = (format: 'html' | 'pdf', comment = '') => ({ projectId: 'P-001', format, comment });
  const pdf = () => exportAndSave('schedule.report', report('pdf', 'Para el comité <b>'));

  beforeEach(() => {
    renderedHtml.length = 0;
  });

  it('CR-01: el HTML se guarda con el nombre {ID}-cronograma-{corte} y lleva el comentario escapado', async () => {
    await create();
    pdfChoice = path.join(dir, 'reporte.html');

    expect(await app.handle('schedule.report', [report('html', 'Para el comité <b>')])).toEqual({
      ok: true,
      value: { saved: true },
    });
    expect(pdfNames).toEqual(['P-001-cronograma-2027-03-01.html']);
    const html = readFileSync(pdfChoice, 'utf8');
    expect(html).toContain('Reporte de cronograma · P-001');
    expect(html).toContain('Para el comité &lt;b&gt;');
  });

  it('CR-10: el PDF sale del mismo HTML, pasa por la vista previa y el comentario no se guarda', async () => {
    await create();
    const before = await ok('projects.get', 'P-001');

    expect(await pdf()).toEqual({ ok: true, value: { saved: true } });

    expect(pdfNames).toEqual(['P-001-cronograma-2027-03-01.pdf']);
    expect(renderedHtml).toHaveLength(1);
    expect(renderedHtml[0]).toContain('Para el comité &lt;b&gt;');
    expect(await ok('projects.get', 'P-001')).toEqual(before);
  });

  it('CR-04: el historial guardado y los pasos de una planta llegan al reporte', async () => {
    await ok('setup.chooseTeamFolder');
    await ok('projects.create', 'P-002', COPY.data.general, true);
    const { schedule } = (await ok('projects.get', 'P-002')) as { schedule: ScheduleData };
    const tasks = schedule.tasks.map((t, i) => ({
      ...t,
      plannedStart: '2027-02-01',
      plannedEnd: '2027-02-20',
      progressPct: i === 0 ? 50 : t.progressPct,
    }));
    await ok('projects.update', 'P-002', 'schedule', { ...schedule, tasks });
    pdfChoice = path.join(dir, 'planta.html');

    await app.handle('schedule.report', [{ projectId: 'P-002', format: 'html', comment: '' }]);

    const html = readFileSync(pdfChoice, 'utf8');
    expect(html).toContain('Real registrado');
    expect(html).toContain('Paso 1 ·');
  });

  it('cancelar el cuadro responde { saved: false }; un proyecto que no existe, NotFound', async () => {
    await create();
    pdfChoice = null;
    expect(await app.handle('schedule.report', [report('html')])).toEqual({
      ok: true,
      value: { saved: false },
    });
    expect(await app.handle('schedule.report', [{ ...report('pdf'), projectId: 'P-002' }])).toMatchObject({
      ok: false,
      code: 'NotFound',
    });
  });

  it('un fallo al generar el PDF o al escribir el HTML no muestra el error crudo', async () => {
    await create();
    pdfRender = () => Promise.reject(new Error(`falló en ${dir}`));
    const failed = await app.handle('schedule.report', [report('pdf')]);
    expect(failed).toMatchObject({ ok: false, code: 'PdfFailed', message: MESSAGES.PdfFailed });
    expect(JSON.stringify(failed)).not.toContain('falló');
    pdfRender = () => Promise.resolve(new Uint8Array());
    expect(await app.handle('schedule.report', [report('pdf')])).toMatchObject({ code: 'PdfFailed' });
    pdfChoice = path.join(dir, 'no-existe', 'reporte.html');
    expect(await app.handle('schedule.report', [report('html')])).toMatchObject({ code: 'ReportNotSaved' });
  });
});

describe('T328: tope del borrador del cronograma y operaciones nuevas', () => {
  const draftOf = (chars: number) => ({ text: 'x'.repeat(chars) });

  it('un borrador del cronograma de 1,5 MiB se acepta; uno de 2,1 MiB no, y el de otra sección sigue en 256 KB', async () => {
    expect(await app.handle('drafts.save', ['P-001:schedule', draftOf(1.5 * 1024 * 1024)])).toEqual({
      ok: true,
      value: null,
    });
    expect(await app.handle('drafts.save', ['P-001:schedule', draftOf(2.1 * 1024 * 1024)])).toMatchObject({
      ok: false,
      code: 'DraftTooLarge',
    });
    expect(await app.handle('drafts.save', ['P-001:raid', draftOf(300 * 1024)])).toMatchObject({
      ok: false,
      code: 'DraftTooLarge',
      message: MESSAGES.DraftTooLarge,
    });
  });

  it('los textos nuevos de la importación del cronograma son los de la página G1 y están todos en español', () => {
    expect(MESSAGES.DraftPending).toBe('Guarde o descarte los cambios del cronograma y vuelva a importar.');
    expect(MESSAGES.ConfirmationRequired).toBe('Confirme la importación para continuar.');
    for (const code of ['ProjectsBook', 'NewerScheduleBook', 'TooManyTasks', 'TooManyKeyDates'])
      expect(MESSAGES[code], code).toMatch(/[a-záéíóúñ]{4,}/i);
  });
});

describe('T348: importar el cronograma por window.pulse (CR-34, CR-35, CR-36)', () => {
  interface Preview {
    token: string;
    file: string;
    projectId: string;
    adds: { label: string }[];
    confirmations: string[];
  }
  interface Result {
    applied: boolean;
    tasksAdded: number;
    keyDatesAdded: number;
    undoAvailable: boolean;
  }
  type Failure = { code: string; message: string };

  const scheduleOf = async (id = 'P-001') =>
    (await ok<{ schedule: { tasks: { id: string }[]; keyDates: unknown[] } }>('projects.get', id)).schedule;
  const publishedTasks = (): number =>
    (
      JSON.parse(readFileSync(path.join(team, 'pmo-proyecto', 'P-001.json'), 'utf8')) as {
        data: { schedule: { tasks: unknown[] } };
      }
    ).data.schedule.tasks.length;
  const errorOf = async (operation: Operation, ...args: unknown[]): Promise<Failure> => {
    const result = await app.handle(operation, args);
    if (result.ok) throw new Error(`${operation} debía fallar: ${JSON.stringify(result)}`);
    return { code: result.code, message: result.message };
  };
  const chooseScheduleBook = async (
    spec: Parameters<typeof buildScheduleBook>[0] = { tasks: SAMPLE_TASKS, keyDates: SAMPLE_KEY_DATES },
    name = 'cronograma.xlsx',
  ): Promise<string> => {
    const books = path.join(dir, 'libros');
    mkdirSync(books, { recursive: true });
    const file = path.join(books, name);
    writeFileSync(file, await buildScheduleBook(spec));
    workbookChoice = file;
    return file;
  };
  const inspect = () => ok<Preview>('scheduleImport.inspect', { projectId: 'P-001' });
  const apply = (token: string) => ok<Result>('scheduleImport.apply', { token, confirmed: true });

  beforeEach(async () => {
    await ok('setup.chooseTeamFolder');
    await ok('projects.create', 'P-001', COPY.data.general);
    // Un proyecto nuevo trae las 4 macro (T518); aquí se parte de un cronograma vacío.
    await ok('projects.update', 'P-001', 'schedule', {
      cutoffDate: null,
      baseline: null,
      tasks: [],
      keyDates: [],
    });
  });

  it('CR-34: inspect → apply → import.status (source cronograma) → import.undo restaura el cronograma y la copia', async () => {
    await chooseScheduleBook();
    const preview = await inspect();
    expect(preview.file).toBe('cronograma.xlsx');
    expect(preview.adds.length).toBeGreaterThan(0);
    expect(await scheduleOf()).toMatchObject({ tasks: [], keyDates: [] }); // la vista previa no escribe (CR-32)

    const result = await apply(preview.token);
    expect(result).toMatchObject({ applied: true, undoAvailable: true });
    expect(result.tasksAdded).toBe(SAMPLE_TASKS.length);
    expect((await scheduleOf()).tasks).toHaveLength(SAMPLE_TASKS.length);
    expect(publishedTasks()).toBe(SAMPLE_TASKS.length);

    expect(await ok('import.status')).toEqual({
      undo: { created: [], completed: ['P-001'], source: 'cronograma' },
    });
    expect(await ok('import.undo')).toMatchObject({ restored: ['P-001'], removed: [] });
    expect((await scheduleOf()).tasks).toEqual([]);
    expect(publishedTasks()).toBe(0);
    expect(await ok('import.status')).toEqual({ undo: null });
  });

  it('CR-34: un projects.update de la sección schedule entre apply y undo → UndoStale y status null', async () => {
    await chooseScheduleBook();
    await apply((await inspect()).token);
    const current = await scheduleOf();
    await ok('projects.update', 'P-001', 'schedule', { ...current, cutoffDate: '2027-02-20' });

    expect(await ok('import.status')).toEqual({ undo: null });
    expect(await errorOf('import.undo')).toEqual({ code: 'UndoStale', message: ERROR_TEXTS.UndoStale });
    expect((await scheduleOf()).tasks).toHaveLength(SAMPLE_TASKS.length);
  });

  it('CR-34: una importación de portafolio posterior reemplaza el registro de deshacer (un solo registro en la app)', async () => {
    await chooseScheduleBook();
    await apply((await inspect()).token);
    expect(await ok('import.status')).toMatchObject({ undo: { source: 'cronograma' } });

    const books = path.join(dir, 'libros');
    const file = path.join(books, 'portafolio.xlsx');
    writeFileSync(
      file,
      await buildWorkbook({
        layout: 'original',
        projects: [sampleProject('P-010')],
        author: 'Responsable Uno',
        idRange: [1, 99],
      }),
    );
    workbookChoice = file;
    const preview = await ok<{ token: string }>('import.inspect', { target: null });
    await ok('import.apply', {
      token: preview.token,
      selections: [{ sourceId: 'P-010', action: 'create' }],
      continueOnFailure: false,
    });

    expect(await ok('import.status')).toEqual({
      undo: { created: ['P-010'], completed: [], source: 'portafolio' },
    });
    expect(await ok('import.undo')).toMatchObject({ removed: ['P-010'] });
    expect((await scheduleOf()).tasks).toHaveLength(SAMPLE_TASKS.length); // el de cronograma ya no se podía deshacer
  });

  it('un apply que no aplica nada (Nada que importar) no sube la revisión ni deja registro de deshacer', async () => {
    await chooseScheduleBook();
    await apply((await inspect()).token);
    await ok('import.undo');
    await apply((await inspect()).token);
    // Mismo libro otra vez: nada que importar.
    const again = await inspect();
    const result = await apply(again.token);
    expect(result).toMatchObject({ applied: false, undoAvailable: false });
    expect(await ok('import.status')).toMatchObject({ undo: { source: 'cronograma' } }); // el de la segunda importación sigue
  });

  it.each([
    ['una extensión .xlsm', 'libro.xlsm', 'NotXlsx'],
    ['una extensión .xls', 'libro.xls', 'NotXlsx'],
  ])('CR-35: %s → texto sin ruta y nada cambia', async (_name, file, code) => {
    const books = path.join(dir, 'libros');
    mkdirSync(books, { recursive: true });
    workbookChoice = path.join(books, file);
    writeFileSync(workbookChoice, 'x');
    const failure = await errorOf('scheduleImport.inspect', { projectId: 'P-001' });
    expect(failure.code).toBe(code);
    expect(failure.message).not.toContain(dir);
    expect(failure.message).toBe(ERROR_TEXTS.NotXlsx);
    expect((await scheduleOf()).tasks).toEqual([]);
  });

  it('CR-35: un libro dañado → Unreadable sin la ruta', async () => {
    const books = path.join(dir, 'libros');
    mkdirSync(books, { recursive: true });
    workbookChoice = path.join(books, 'danado.xlsx');
    writeFileSync(workbookChoice, 'esto no es un zip');
    const failure = await errorOf('scheduleImport.inspect', { projectId: 'P-001' });
    expect(failure.code).toBe('Unreadable');
    expect(failure.message).not.toContain(dir);
    expect(failure.message).not.toContain('danado');
    expect((await scheduleOf()).tasks).toEqual([]);
  });

  it('CR-35: un archivo de más de 10 MB → FileTooBig sin ruta', async () => {
    const books = path.join(dir, 'libros');
    mkdirSync(books, { recursive: true });
    workbookChoice = path.join(books, 'grande.xlsx');
    writeFileSync(workbookChoice, Buffer.alloc(10 * 1024 * 1024 + 1));
    const failure = await errorOf('scheduleImport.inspect', { projectId: 'P-001' });
    expect(failure).toEqual({ code: 'FileTooBig', message: ERROR_TEXTS.FileTooBig });
  });

  it('CR-35: un libro sin hoja Cronograma → Unreadable con su motivo y sin ruta', async () => {
    await chooseScheduleBook({ omitSheets: ['Cronograma'] }, 'sin-cronograma.xlsx');
    const failure = await errorOf('scheduleImport.inspect', { projectId: 'P-001' });
    expect(failure.code).toBe('Unreadable');
    expect(failure.message).toContain('Cronograma');
    expect(failure.message).not.toContain(dir);
    expect((await scheduleOf()).tasks).toEqual([]);
  });

  it('CR-35: un libro de proyectos → ProjectsBook con el texto de la página y sin cambiar nada', async () => {
    const file = path.join(dir, 'libros');
    mkdirSync(file, { recursive: true });
    workbookChoice = path.join(file, 'proyectos.xlsx');
    writeFileSync(
      workbookChoice,
      await buildWorkbook({
        layout: 'original',
        projects: [sampleProject('P-010')],
        author: 'Responsable Uno',
        idRange: [1, 99],
      }),
    );
    expect(await errorOf('scheduleImport.inspect', { projectId: 'P-001' })).toEqual({
      code: 'ProjectsBook',
      message: MESSAGES.ProjectsBook,
    });
  });

  it('CR-36: 200 tareas y un libro con 60 nuevas → TooManyTasks con las cifras, sin cambiar nada', async () => {
    await chooseScheduleBook({ tasks: manyTasks(200, 'A') }, 'a.xlsx');
    await apply((await inspect()).token);
    expect((await scheduleOf()).tasks).toHaveLength(200);

    await chooseScheduleBook({ tasks: manyTasks(60, 'B') }, 'b.xlsx');
    const failure = await errorOf('scheduleImport.inspect', { projectId: 'P-001' });
    expect(failure.code).toBe('TooManyTasks');
    expect(failure.message).toContain('200');
    expect(failure.message).toContain('60');
    expect(failure.message).toContain('250');
    expect((await scheduleOf()).tasks).toHaveLength(200);
  });

  it('un borrador abierto del cronograma → DraftPending antes de abrir el cuadro de archivos', async () => {
    await ok('drafts.save', 'P-001:schedule', { text: 'a medias' });
    workbookAsks = 0;
    expect(await errorOf('scheduleImport.inspect', { projectId: 'P-001' })).toEqual({
      code: 'DraftPending',
      message: MESSAGES.DraftPending,
    });
    expect(workbookAsks).toBe(0);
  });

  it('cancelar el cuadro → { canceled: true } y no abre ranura; el token inventado → PreviewExpired', async () => {
    workbookChoice = null;
    expect(await ok('scheduleImport.inspect', { projectId: 'P-001' })).toEqual({ canceled: true });
    expect(await errorOf('scheduleImport.apply', { token: 'inventado', confirmed: true })).toEqual({
      code: 'PreviewExpired',
      message: ERROR_TEXTS.PreviewExpired,
    });
  });

  it('un projects.update entre inspect y apply → PreviewStale y no se escribe nada', async () => {
    await chooseScheduleBook();
    const preview = await inspect();
    await ok('projects.update', 'P-001', 'general', { ...COPY.data.general, name: 'Cambiado' });
    expect(await errorOf('scheduleImport.apply', { token: preview.token, confirmed: true })).toEqual({
      code: 'PreviewStale',
      message: ERROR_TEXTS.PreviewStale,
    });
    expect((await scheduleOf()).tasks).toEqual([]);
  });

  it('el renderer nunca recibe la ruta ni el contenido del libro: la vista previa solo lleva el nombre', async () => {
    const file = await chooseScheduleBook();
    const preview = await inspect();
    expect(JSON.stringify(preview)).not.toContain(path.dirname(file));
    expect(JSON.stringify(await ok('import.status'))).not.toContain(dir);
  });
});

describe('T350: schedule.exportExcel (CR-30)', () => {
  const exportExcel = (id = 'P-001') => app.handle('schedule.exportExcel', [id]);
  let startFolders: (string | undefined)[];
  let names: string[];

  beforeEach(async () => {
    startFolders = [];
    names = [];
    app.close();
    app = start(undefined, {
      dialogs: {
        chooseFolder: () => Promise.resolve(folderChoice),
        chooseSavePath: (name, startFolder) => {
          names.push(name);
          startFolders.push(startFolder);
          return Promise.resolve(saveChoice);
        },
        choosePdfPath: () => Promise.resolve(null),
        chooseHtmlPath: () => Promise.resolve(null),
        chooseWorkbook: () => Promise.resolve(null),
      },
    });
    await ok('setup.chooseTeamFolder');
    await ok('projects.create', 'P-001', COPY.data.general);
    saveChoice = path.join(dir, 'P-001-cronograma.xlsx');
  });

  it('exportExcel cronograma: guarda {ID}-cronograma.xlsx con «Guardar como» en la carpeta del equipo', async () => {
    expect(await exportExcel()).toEqual({ ok: true, value: { saved: true } });
    expect(names).toEqual(['P-001-cronograma.xlsx']);
    expect(startFolders).toEqual([team]);
    expect(existsSync(saveChoice as string)).toBe(true);
  });

  it('exportExcel cronograma: cancelar → { saved: false } y no escribe nada', async () => {
    saveChoice = null;
    expect(await exportExcel()).toEqual({ ok: true, value: { saved: false } });
  });

  it('exportExcel cronograma: un proyecto que no existe → NotFound y no abre el cuadro', async () => {
    expect(await exportExcel('P-999')).toMatchObject({ ok: false, code: 'NotFound' });
    expect(names).toEqual([]);
  });

  it('exportExcel cronograma: destino bloqueado → CannotWrite con el texto aprobado y sin ruta', async () => {
    saveChoice = path.join(dir, 'no-existe', 'x.xlsx');
    const result = (await exportExcel()) as { ok: false; code: string; message: string };
    expect(result).toMatchObject({ ok: false, code: 'CannotWrite', message: MESSAGES.CannotWrite });
    expect(result.message).not.toContain(dir);
  });

  it('exportExcel cronograma: no cambia la base ni la revisión de datos (una vista previa abierta sigue vigente)', async () => {
    const before = await app.handle('projects.get', ['P-001']);
    await exportExcel();
    expect(await app.handle('projects.get', ['P-001'])).toEqual(before);
    // Si la exportación hubiera subido la revisión, este inspect → apply daría PreviewStale.
    const books = path.join(dir, 'libros');
    mkdirSync(books, { recursive: true });
    const file = path.join(books, 'c.xlsx');
    writeFileSync(file, await buildScheduleBook({ tasks: SAMPLE_TASKS }));
    workbookChoice = file;
    app.close();
    app = start();
    await ok('setup.chooseTeamFolder');
    const preview = await ok<{ token: string }>('scheduleImport.inspect', { projectId: 'P-001' });
    await exportExcel();
    expect(await ok('scheduleImport.apply', { token: preview.token, confirmed: true })).toMatchObject({
      applied: true,
    });
  });
});

describe('T402: transfer.exportExcel y transfer.exportPdf (provisionales, plan pmo-transferencia-cierre §3.3)', () => {
  const NOT_STARTED = {
    ok: false,
    code: 'NotStarted',
    message: 'Guarde la transferencia para exportarla o imprimirla.',
  };
  let dialogCalls: string[];

  beforeEach(async () => {
    dialogCalls = [];
    app.close();
    app = start(undefined, {
      dialogs: {
        chooseFolder: () => Promise.resolve(folderChoice),
        chooseSavePath: (name) => {
          dialogCalls.push(name);
          return Promise.resolve(saveChoice);
        },
        chooseHtmlPath: () => Promise.resolve(null),
        choosePdfPath: (name) => {
          dialogCalls.push(name);
          return Promise.resolve(saveChoice);
        },
        chooseWorkbook: () => Promise.resolve(null),
      },
    });
    await ok('setup.chooseTeamFolder');
    await ok('projects.create', 'P-001', COPY.data.general);
  });

  it('un proyecto sin transferencia guardada responde NotStarted con el texto aprobado, sin abrir ningún cuadro', async () => {
    expect(await app.handle('transfer.exportExcel', ['P-001'])).toEqual(NOT_STARTED);
    for (const act of ['transferencia', 'final'])
      expect(await app.handle('transfer.exportPdf', [{ projectId: 'P-001', act }])).toEqual(NOT_STARTED);
    expect(dialogCalls).toEqual([]);
  });

  it('un proyecto que no existe responde NotFound', async () => {
    expect(await app.handle('transfer.exportExcel', ['P-099'])).toMatchObject({
      ok: false,
      code: 'NotFound',
    });
    expect(await app.handle('transfer.exportPdf', [{ projectId: 'P-099', act: 'final' }])).toMatchObject({
      ok: false,
      code: 'NotFound',
    });
  });

  it('no escriben datos: no suben la revisión (no están en DATA_CHANGING_OPERATIONS)', () => {
    expect(DATA_CHANGING_OPERATIONS).not.toContain('transfer.exportExcel');
    expect(DATA_CHANGING_OPERATIONS).not.toContain('transfer.exportPdf');
  });
});

describe('CT-23, T436: transfer.exportPdf', () => {
  let landscapes: boolean[];

  beforeEach(async () => {
    landscapes = [];
    app.close();
    app = start(undefined, {
      printPdf: (opts) => {
        landscapes.push(opts.landscape);
        pdfRenders += 1;
        return pdfRender();
      },
    });
    await ok('setup.chooseTeamFolder');
    await ok('projects.create', 'P-001', COPY.data.general);
  });
  const exportPdf = (act: string) => exportAndSave('transfer.exportPdf', { projectId: 'P-001', act });
  const start1 = () => ok('projects.update', 'P-001', 'transfer', newTransfer());

  it('CT-23: sin transferencia guardada responde NotStarted y no pide destino ni imprime', async () => {
    expect(await exportPdf('transferencia')).toMatchObject({ ok: false, code: 'NotStarted' });
    expect(pdfNames).toEqual([]);
    expect(pdfRenders).toBe(0);
  });

  it('CT-23: la Transferencia sale horizontal y la Final vertical, con su nombre de archivo', async () => {
    await start1();
    expect(await exportPdf('transferencia')).toEqual({ ok: true, value: { saved: true } });
    expect(await exportPdf('final')).toEqual({ ok: true, value: { saved: true } });
    expect(pdfNames).toEqual(['P-001-acta-transferencia.pdf', 'P-001-acta-aceptacion-final.pdf']);
    expect(landscapes).toEqual([true, false]);
    expect(readFileSync(pdfChoice as string, 'utf8')).toContain('%PDF');
  });

  it('CT-23: cancelar el cuadro responde { saved: false } sin escribir', async () => {
    await start1();
    pdfChoice = null;
    expect(await exportPdf('final')).toEqual({ ok: true, value: { saved: false } });
  });

  it('CT-23: destino que no se puede escribir → CannotWrite; generación fallida o vacía → PdfFailed', async () => {
    await start1();
    pdfChoice = dir; // una carpeta: no se puede escribir como archivo
    expect(await exportPdf('final')).toMatchObject({ ok: false, code: 'PdfNotSaved' });
    pdfChoice = path.join(dir, 'acta.pdf');
    pdfRender = () => Promise.reject(new Error('C:\\secreto\\pila'));
    const failed = await exportPdf('final');
    expect(failed).toMatchObject({ ok: false, code: 'PdfFailed' });
    expect(JSON.stringify(failed)).not.toContain('secreto');
    pdfRender = () => Promise.resolve(new Uint8Array(0));
    expect(await exportPdf('transferencia')).toMatchObject({ ok: false, code: 'PdfFailed' });
  });

  it('CT-23: el PDF del Tablero sigue saliendo horizontales', async () => {
    await ok('portfolio.exportPdf', PDF_REQUEST);
    expect(landscapes).toEqual([true]);
  });

  it('CT-23: exportar no cambia nada en la base', async () => {
    await start1();
    const before = await ok('projects.get', 'P-001');
    await exportPdf('final');
    expect(await ok('projects.get', 'P-001')).toEqual(before);
  });
});

describe('CT-24, T437: transfer.exportExcel', () => {
  let names: string[];
  beforeEach(async () => {
    names = [];
    app.close();
    app = start(undefined, {
      dialogs: {
        chooseFolder: () => Promise.resolve(folderChoice),
        chooseSavePath: (name) => {
          names.push(name);
          return Promise.resolve(saveChoice);
        },
        choosePdfPath: () => Promise.resolve(null),
        chooseHtmlPath: () => Promise.resolve(null),
        chooseWorkbook: () => Promise.resolve(null),
      },
    });
    await ok('setup.chooseTeamFolder');
    await ok('projects.create', 'P-001', COPY.data.general);
    saveChoice = path.join(dir, 'P-001-transferencia.xlsx');
  });

  it('CT-24: sin transferencia guardada responde NotStarted y no abre el cuadro', async () => {
    expect(await app.handle('transfer.exportExcel', ['P-001'])).toMatchObject({
      ok: false,
      code: 'NotStarted',
    });
    expect(names).toEqual([]);
  });

  it('CT-24: con transferencia escribe {ID}-transferencia.xlsx y el libro abre con exceljs con las hojas del libro 27', async () => {
    await ok('projects.update', 'P-001', 'transfer', newTransfer());
    expect(await app.handle('transfer.exportExcel', ['P-001'])).toEqual({ ok: true, value: { saved: true } });
    expect(names).toEqual(['P-001-transferencia.xlsx']);
    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(saveChoice as string);
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      'Instrucciones',
      'Resumen',
      'Entrega',
      'Fases',
      'Verificación',
      'Pendientes',
      'Contratos y servicios',
      'Cierre y firmas',
      'Listas',
      '_meta',
    ]);
    expect(wb.getWorksheet('_meta')?.getCell('B3').value).toBe('pmo-transferencia');
    expect(wb.getWorksheet('Resumen')?.getCell('A28').value).toBe('Fecha de corte usada');
    expect(wb.getWorksheet('Resumen')?.getCell('B28').value).toEqual(new Date('2027-03-01T00:00:00.000Z'));
    expect(wb.getWorksheet('Verificación')?.getCell('A5').value).toBe('ID');
    expect(wb.getWorksheet('Cierre y firmas')?.getCell('A5').value).toBe('Indicador');
  });

  it('CT-24: cancelar → { saved: false }; destino abierto → CannotWrite; no cambia la base', async () => {
    await ok('projects.update', 'P-001', 'transfer', newTransfer());
    const before = await ok('projects.get', 'P-001');
    saveChoice = null;
    expect(await app.handle('transfer.exportExcel', ['P-001'])).toEqual({
      ok: true,
      value: { saved: false },
    });
    saveChoice = dir;
    expect(await app.handle('transfer.exportExcel', ['P-001'])).toMatchObject({
      ok: false,
      code: 'CannotWrite',
    });
    expect(await ok('projects.get', 'P-001')).toEqual(before);
  });
});

describe('T418: tope del borrador de la transferencia (D-8, CT-27)', () => {
  const draftOf = (kib: number) => ({ text: 'x'.repeat(kib * 1024) });
  const bytes = (v: unknown) => JSON.stringify(v).length;

  it('un borrador de `:transfer` de 900 KiB se guarda; uno de 1 MiB + 1 se rechaza con su mensaje', async () => {
    expect(bytes(draftOf(900))).toBeLessThan(1024 * 1024);
    expect(await app.handle('drafts.save', ['P-001:transfer', draftOf(900)])).toEqual({
      ok: true,
      value: null,
    });
    const tooBig = { text: 'x'.repeat(1024 * 1024 - 11 + 1) };
    expect(bytes(tooBig)).toBe(1024 * 1024 + 1);
    expect(await app.handle('drafts.save', ['P-001:transfer', tooBig])).toEqual({
      ok: false,
      code: 'DraftTooLarge',
      message: 'El borrador es demasiado grande para guardarse (más de 1 MB).',
    });
  });

  it('justo 1 MiB entra; el de otro formulario de 300 KiB se rechaza con el mensaje de siempre', async () => {
    const exact = { text: 'x'.repeat(1024 * 1024 - 11) };
    expect(bytes(exact)).toBe(1024 * 1024);
    expect(await app.handle('drafts.save', ['P-001:transfer', exact])).toEqual({ ok: true, value: null });
    expect(await app.handle('drafts.save', ['P-001:raid', draftOf(300)])).toMatchObject({
      ok: false,
      code: 'DraftTooLarge',
      message: MESSAGES.DraftTooLarge,
    });
    expect(await app.handle('drafts.save', ['P-001:general', draftOf(300)])).toMatchObject({
      ok: false,
      code: 'DraftTooLarge',
    });
  });

  it('el borrador del cronograma sigue en 2 MiB y no se confunde con el de la transferencia', async () => {
    expect(await app.handle('drafts.save', ['P-001:schedule', draftOf(1500)])).toEqual({
      ok: true,
      value: null,
    });
    expect(await app.handle('drafts.save', ['P-001:transfer', draftOf(1500)])).toMatchObject({
      ok: false,
      code: 'DraftTooLarge',
    });
  });
});

describe('T416: una transferencia ilegible en la base es un error visible, nunca un proyecto vacío', () => {
  const general = (): GeneralData => COPY.data.general;
  const corrupt = (id: string) => {
    const db = new DatabaseSync(path.join(userData, 'pulse.db'));
    try {
      db.prepare('INSERT INTO transfer (project_id, document, updated_at) VALUES (?, ?, ?)').run(
        id,
        '{dañado',
        clock,
      );
    } finally {
      db.close();
    }
  };

  beforeEach(async () => {
    await ok('setup.chooseTeamFolder');
    await ok('projects.create', 'P-001', general());
    await ok('projects.create', 'P-002', general());
  });

  it('abrir el proyecto responde TransferUnreadable con el motivo en español; el otro proyecto se abre', async () => {
    corrupt('P-001');

    const bad = await app.handle('projects.get', ['P-001']);
    expect(bad).toMatchObject({ ok: false, code: 'TransferUnreadable' });
    expect((bad as { message: string }).message).toMatch(/transferencia de P-001/);
    expect((bad as { message: string }).message).not.toMatch(/JSON|SyntaxError/);
    expect(await app.handle('projects.get', ['P-002'])).toMatchObject({ ok: true });
  });

  it('la lista sigue mostrando los dos proyectos y la publicación pendiente no se cae', async () => {
    corrupt('P-001');

    const list = (await app.handle('projects.list', [])) as { ok: true; value: { id: string }[] };
    expect(list.value.map((p) => p.id)).toEqual(['P-001', 'P-002']);
    expect(() => app.retryPending()).not.toThrow();
  });

  it('guardar una transferencia nueva repara el documento dañado', async () => {
    corrupt('P-001');
    const fixed = await app.handle('projects.update', ['P-001', 'transfer', newTransfer()]);
    expect(fixed).toMatchObject({ ok: true });
    expect(await app.handle('projects.get', ['P-001'])).toMatchObject({ ok: true });
  });
});

describe('CT-18, CT-25: la copia v3 por window.pulse (publicar, choques y recuperar)', () => {
  const V3 = path.join(ROOT, 'fixtures/copia-publicada-v3/ana/pmo-proyecto');
  const putV3 = (id: string, who = 'ana'): string => {
    const folder = path.join(team, who, 'pmo-proyecto');
    mkdirSync(folder, { recursive: true });
    const file = path.join(folder, `${id}.json`);
    writeFileSync(file, readFileSync(path.join(V3, `${id}.json`), 'utf8'));
    return file;
  };
  const copyFile = (id: string) => path.join(team, 'pmo-proyecto', `${id}.json`);

  it('CT-18: guardar la transferencia publica una v3 con el documento; sin transferencia sigue la v2', async () => {
    await ok('setup.chooseTeamFolder');
    await ok('projects.create', 'P-001', COPY.data.general);
    const v2 = JSON.parse(readFileSync(copyFile('P-001'), 'utf8')) as { meta: { schemaVersion: number } };
    expect(v2.meta.schemaVersion).toBe(2);

    const saved = (await app.handle('projects.update', ['P-001', 'transfer', newTransfer()])) as {
      ok: true;
      value: { publicationStatus: string };
    };
    expect(saved.ok).toBe(true);
    expect(saved.value.publicationStatus).toBe('Publicado');

    const v3 = JSON.parse(readFileSync(copyFile('P-001'), 'utf8')) as {
      meta: { schemaVersion: number };
      data: { transfer: unknown };
      computed: { transfer: { started: boolean } };
    };
    expect(v3.meta.schemaVersion).toBe(3);
    expect(v3.data.transfer).toEqual(newTransfer());
    expect(v3.computed.transfer.started).toBe(true);
    expect(await ok('teamFolder.problems')).toEqual([]);
  });

  it('CT-18: una copia v3 ajena ocupa su ID: el choque con un proyecto de la app se detecta', async () => {
    await ok('setup.chooseTeamFolder');
    putV3('P-001', 'luis');
    const other = path.join(team, 'luis', 'pmo-proyecto', 'P-001.json');
    const luis = JSON.parse(readFileSync(other, 'utf8')) as { meta: { author: string } };
    luis.meta.author = 'luis.mora';
    writeFileSync(other, JSON.stringify(luis));

    expect(await app.handle('projects.create', ['P-001', COPY.data.general])).toMatchObject({
      ok: false,
      code: 'DuplicateId',
    });
    expect(await app.handle('projects.proposeId', [])).toEqual({ ok: true, value: 'P-002' });
  });

  it('CT-25: una v3 con la transferencia ilegible no es un problema de carpeta (el proyecto se lee); con otro campo roto sí', async () => {
    await ok('setup.chooseTeamFolder');
    putV3('P-002');
    const bad = putV3('P-003');
    const broken = JSON.parse(readFileSync(bad, 'utf8')) as { data: { general: { startDate: string } } };
    broken.data.general.startDate = 'ayer';
    writeFileSync(bad, JSON.stringify(broken));

    const problems = (await ok('teamFolder.problems')) as { file: string; reason: string }[];

    expect(problems.map((p) => path.basename(p.file))).toEqual(['P-003.json']);
    expect(problems[0]?.reason).toMatch(/versión 3/);
  });

  it('CT-25: recuperar una v3 con la transferencia ilegible deja el proyecto sin ella y lo dice', async () => {
    await ok('setup.chooseTeamFolder');
    const file = putV3('P-002');
    const before = readFileSync(file, 'utf8');

    const scan = await ok<{ found: { id: string; transferIssue: string | null }[] }>('recovery.scan');
    expect(scan.found.map((f) => [f.id, f.transferIssue !== null])).toEqual([['P-002', true]]);

    const applied = await ok<{ restored: string[]; transferIssues: { id: string }[] }>(
      'recovery.apply',
      ['P-002'],
      [],
    );
    expect(applied.restored).toEqual(['P-002']);
    expect(applied.transferIssues.map((t) => t.id)).toEqual(['P-002']);
    expect(await app.handle('projects.get', ['P-002'])).toMatchObject({
      ok: true,
      value: { transfer: null },
    });
    expect(readFileSync(file, 'utf8')).toBe(before);
  });
});

describe('PDF del reporte de plantas (plantas-reporte, T906)', () => {
  const request = (plants: unknown) => ({
    tab: 'plantas',
    filters: {
      file: null,
      manager: null,
      projectType: null,
      level: null,
      health: null,
      includeClosed: false,
    },
    plants,
    cutoff: '2027-03-01',
  });

  it('acepta la pestaña con sus filtros y nombra el archivo con el corte', async () => {
    expect(await exportAndSave('portfolio.exportPdf', request({ type: 'Solar', status: 'Rojo' }))).toEqual({
      ok: true,
      value: { saved: true },
    });
    expect(pdfNames).toEqual(['Tablero-Plantas-2027-03-01.pdf']);
  });

  it('acepta un tipo de planta tan largo como los que admite la copia', async () => {
    expect(
      await exportAndSave('portfolio.exportPdf', request({ type: 'x'.repeat(2000), status: null })),
    ).toEqual({ ok: true, value: { saved: true } });
  });

  it('rechaza un estatus desconocido o un campo de más, sin abrir el cuadro', async () => {
    for (const bad of [
      { type: null, status: 'Azul' },
      { type: null, status: null, sobra: 1 },
    ]) {
      expect(await app.handle('portfolio.exportPdf', [request(bad)])).toMatchObject({
        ok: false,
        code: 'InvalidArgs',
      });
    }
    expect(pdfNames).toEqual([]);
  });
});

// T604 (plantas-levantamiento): la composición inyecta el módulo de Plantas Nuevas en todo lo que lee o escribe.
describe('plantas por window.pulse (CA-01, CA-14, CA-15, CA-22)', () => {
  interface View {
    plant: unknown;
    computed: { plant: { nextStep: { n: number } | null } | null };
  }

  const createPlant = async () => {
    await ok('setup.chooseTeamFolder');
    return ok<View>('projects.create', 'P-001', COPY.data.general, true);
  };

  const copyText = (): string => {
    const file = readdirSync(team, { recursive: true, encoding: 'utf8' }).find((f) =>
      f.endsWith('P-001.json'),
    );
    if (file === undefined) throw new Error('sin copia');
    return readFileSync(path.join(team, file), 'utf8');
  };

  it('crea una planta con su Levantamiento inicial; sin la marca, un proyecto como siempre', async () => {
    const view = await createPlant();
    expect(view.plant).toEqual(initialDocument());
    expect(view.computed.plant?.nextStep?.n).toBe(1);

    const other = await ok<View>('projects.create', 'P-002', COPY.data.general);
    expect([other.plant, other.computed.plant]).toEqual([null, null]);
  });

  it('CP-07: el Excel del proyecto dice el mismo avance que la ficha mientras no haya avance', async () => {
    await createPlant();
    const origin = async (): Promise<unknown> => {
      await ok('export.toExcel', 'P-001');
      const book = new ExcelJS.Workbook();
      await book.xlsx.readFile(saveChoice as string);
      const sheet = book.getWorksheet('Proyectos');
      const headers = sheet?.getRow(4).values as unknown[];
      return sheet?.getRow(5).getCell(headers.indexOf('Origen del % de avance')).value;
    };
    expect(await origin()).toBe('Del Levantamiento');
  });

  it('guardar el Levantamiento publica la planta, se ve en la lista y el Tablero y se recupera', async () => {
    await createPlant();
    const doc = initialDocument();
    const info = { ...doc.info, plantName: 'Planta de ejemplo' };
    await ok('projects.update', 'P-001', 'plant', { ...doc, info });

    expect(JSON.parse(copyText())).toMatchObject({
      meta: { schemaVersion: 6 },
      data: { plant: { info: { plantName: 'Planta de ejemplo' } } },
    });
    expect(await ok('projects.list')).toEqual([expect.objectContaining({ isPlant: true })]);
    expect(await ok('teamFolder.problems')).toEqual([]);
    const loaded = await ok<LoadResult>('portfolio.load');
    expect(loaded.projects[0]?.plantDigest?.plantName).toBe('Planta de ejemplo');

    // Base local perdida: se recupera la planta completa desde la carpeta del equipo.
    app.close();
    for (const f of ['', '-wal', '-shm']) rmSync(path.join(userData, `pulse.db${f}`), { force: true });
    app = start();
    await ok('setup.chooseTeamFolder');
    await ok('recovery.apply', ['P-001'], []);
    expect((await ok<View>('projects.get', 'P-001')).plant).toEqual({ ...doc, info });
  });

  it('el borrador del Levantamiento admite hasta 1 MiB', async () => {
    const draft = (chars: number) => ({ text: 'x'.repeat(chars) });
    expect(await app.handle('drafts.save', ['P-001:plant', draft(900 * 1024)])).toMatchObject({ ok: true });
    expect(await app.handle('drafts.save', ['P-001:plant', draft(1100 * 1024)])).toMatchObject({
      ok: false,
      code: 'DraftTooLarge',
      message: 'El borrador es demasiado grande para guardarse (más de 1 MB).',
    });
  });

  it('un Levantamiento dañado en la base da un error claro, no «Unexpected»', async () => {
    await createPlant();
    app.close();
    const db = openDatabase(path.join(userData, 'pulse.db'));
    db.prepare('UPDATE plant SET document = ? WHERE project_id = ?').run('{', 'P-001');
    db.close();
    app = start();

    expect(await app.handle('projects.get', ['P-001'])).toMatchObject({
      ok: false,
      code: 'PlantUnreadable',
    });
  });

  it('plant.exportExcel guarda {ID}-levantamiento.xlsx con las hojas de la plantilla y _meta (CA-18)', async () => {
    const names: string[] = [];
    let saveTo: string | null = null;
    app.close();
    app = start(undefined, {
      dialogs: {
        chooseFolder: () => Promise.resolve(folderChoice),
        chooseSavePath: (name) => {
          names.push(name);
          return Promise.resolve(saveTo);
        },
        choosePdfPath: () => Promise.resolve(null),
        chooseHtmlPath: () => Promise.resolve(null),
        chooseWorkbook: () => Promise.resolve(null),
      },
    });
    await createPlant();
    await ok('projects.create', 'P-002', COPY.data.general);

    expect(await app.handle('plant.exportExcel', ['P-099'])).toMatchObject({ ok: false, code: 'NotFound' });
    expect(await app.handle('plant.exportExcel', ['P-002'])).toMatchObject({ ok: false, code: 'NotAPlant' });
    expect(names).toEqual([]);

    expect(await ok('plant.exportExcel', 'P-001')).toEqual({ saved: false });
    saveTo = path.join(dir, 'P-001-levantamiento.xlsx');
    expect(await ok('plant.exportExcel', 'P-001')).toEqual({ saved: true });
    expect(names).toEqual(['P-001-levantamiento.xlsx', 'P-001-levantamiento.xlsx']);

    const book = new ExcelJS.Workbook();
    await book.xlsx.readFile(saveTo);
    expect(book.worksheets).toHaveLength(15);
    expect(book.getWorksheet('_meta')?.getCell('B3').text).toBe('plantas-levantamiento');

    // CA-19: en la carpeta del equipo se lista con su motivo y la planta se cuenta una vez, por su copia.
    mkdirSync(path.join(team, 'ana'), { recursive: true });
    writeFileSync(path.join(team, 'ana', 'levantamiento.xlsx'), readFileSync(saveTo));
    const loaded = await ok<LoadResult>('portfolio.load');
    expect(loaded.problems).toEqual([
      {
        file: 'ana/levantamiento.xlsx',
        reason: 'Es un Levantamiento de Plantas Nuevas; el Tablero usa la copia publicada.',
      },
    ]);
    expect(loaded.projects).toHaveLength(2); // P-001 (planta) y P-002, ninguno por el libro
    expect(loaded.projects.filter((p) => p.plantDigest)).toHaveLength(1);

    saveTo = path.join(dir, 'no-existe', 'x.xlsx');
    expect(await app.handle('plant.exportExcel', ['P-001'])).toMatchObject({
      ok: false,
      code: 'CannotWrite',
    });
    expect(DATA_CHANGING_OPERATIONS).not.toContain('plant.exportExcel');
  });
});

describe('reporte ejecutivo (spec reporte-ejecutivo, criterios 7, 8 y 9)', () => {
  const file = () => path.join(team, 'Reporte ejecutivo.html');
  const publishOne = async () => {
    await ok('setup.chooseTeamFolder');
    await ok('projects.create', 'P-001', COPY.data.general);
  };

  it('viene apagado al instalar: no escribe nada aunque haya proyectos publicados', async () => {
    await publishOne();
    expect(await ok('setup.getState')).toMatchObject({
      executiveReport: false,
      executiveReportFailed: false,
    });
    app.retryPending();
    await new Promise((r) => setTimeout(r, 150));
    expect(existsSync(file())).toBe(false);
  });

  it('al encenderlo escribe «Reporte ejecutivo.html» en la carpeta del equipo y lo recuerda', async () => {
    await publishOne();
    await ok('setup.setExecutiveReport', true);
    expect(readFileSync(file(), 'utf8')).toContain('P-001');
    expect(await ok('setup.getState')).toMatchObject({ executiveReport: true });
  });

  it('se actualiza tras publicar otro proyecto', async () => {
    await publishOne();
    await ok('setup.setExecutiveReport', true);
    await ok('projects.create', 'P-002', COPY.data.general);
    await vi.waitFor(() => expect(readFileSync(file(), 'utf8')).toContain('P-002'));
  });

  it('apagado, un cambio no lo toca', async () => {
    await publishOne();
    await ok('setup.setExecutiveReport', true);
    await ok('setup.setExecutiveReport', false);
    const before = readFileSync(file(), 'utf8');
    await ok('projects.create', 'P-002', COPY.data.general);
    await new Promise((r) => setTimeout(r, 150));
    expect(readFileSync(file(), 'utf8')).toBe(before);
  });

  it('si la escritura falla, el estado avisa y el ciclo de reintento lo arregla', async () => {
    await publishOne();
    mkdirSync(file()); // una carpeta con ese nombre impide el renombrado
    await ok('setup.setExecutiveReport', true);
    expect(await ok('setup.getState')).toMatchObject({ executiveReport: true, executiveReportFailed: true });
    expect(readdirSync(team).filter((n) => n.startsWith('~$'))).toEqual([]);
    rmSync(file(), { recursive: true });
    app.retryPending();
    await vi.waitFor(async () =>
      expect(await ok('setup.getState')).toMatchObject({ executiveReportFailed: false }),
    );
    expect(readFileSync(file(), 'utf8')).toContain('P-001');
  });

  it('reportes-gerencia CR-17: el reporte de Proyecto sale de la carpeta del equipo con el corte pedido', async () => {
    await publishOne();
    const args = { key: 'P-001', cutoff: '2027-04-30', format: 'html' };
    pdfChoice = path.join(dir, 'proyecto.html');
    expect(await ok('report.project', args)).toEqual({ saved: true });
    expect(pdfNames).toContain('P-001-proyecto-2027-04-30.html');
    expect(readFileSync(pdfChoice, 'utf8')).toContain('Corte 30/04/2027');
    renderedHtml.length = 0;
    await ok('report.project', { ...args, format: 'pdf' });
    expect(renderedHtml[0]).toContain('Reporte de proyecto · P-001');
    expect(await app.handle('report.project', [{ ...args, key: 'P-999' }])).toMatchObject({
      code: 'NotFound',
    });
  });

  it('reportes-gerencia CR-13: el reporte de Riesgos aplica los filtros pedidos', async () => {
    await publishOne();
    const filters = {
      file: null,
      manager: 'Nadie',
      projectType: null,
      level: null,
      health: null,
      includeClosed: false,
    };
    const args = { cutoff: '2027-04-30', format: 'pdf', filters, status: 'todos', level: 'Alto' };
    renderedHtml.length = 0;
    await ok('report.risks', args);
    expect(renderedHtml[0]).toContain('Estado: Todos · Nivel: Alto · Gerente: Nadie');
    expect(renderedHtml[0]).toContain('No hay elementos con estos filtros.');
  });

  it('reportes-gerencia CR-14: el reporte de Hitos aplica los filtros pedidos', async () => {
    await publishOne();
    const filters = {
      file: null,
      manager: 'Nadie',
      projectType: null,
      level: null,
      health: null,
      includeClosed: false,
    };
    renderedHtml.length = 0;
    await ok('report.milestones', { cutoff: '2027-04-30', format: 'pdf', filters, benefitType: null });
    expect(renderedHtml[0]).toContain('Gerente: Nadie');
    expect(renderedHtml[0]).toContain('Sin beneficios registrados.');
  });

  it('reportes-gerencia CR-15, CR-17: el reporte de Plantas sale de la carpeta del equipo y filtra de verdad', async () => {
    await publishOne();
    await ok('projects.create', 'P-002', { ...COPY.data.general, name: 'Planta de ejemplo' }, true);
    const filters = {
      file: null,
      manager: null as string | null,
      projectType: null,
      level: null,
      health: null,
      includeClosed: false,
    };
    const ask = async (manager: string | null) => {
      renderedHtml.length = 0;
      await ok('report.plants', {
        cutoff: '2027-04-30',
        format: 'pdf',
        filters: { ...filters, manager },
        plants: { type: null, status: null },
      });
      return renderedHtml[0];
    };
    await vi.waitFor(async () => {
      expect(await ask(null)).toContain('Ficha de Planta de ejemplo');
    });
    // En PDF las fichas salen abiertas: cerradas, la impresión las esconde.
    expect(renderedHtml[0]).toMatch(/<details[^>]* open/);
    expect(await ask('Nadie')).toContain('Gerente: Nadie');
    expect(renderedHtml[0]).not.toContain('Planta de ejemplo');
    for (const plants of [
      { type: 'BESS', status: null },
      { type: null, status: 'Rojo' },
    ]) {
      renderedHtml.length = 0;
      await ok('report.plants', { cutoff: '2027-04-30', format: 'pdf', filters, plants });
      expect(renderedHtml[0]).not.toContain('Ficha de Planta de ejemplo');
    }
  });

  const SAVE = {
    cutoff: '2027-03-01',
    format: 'html',
    filters: {
      file: null,
      manager: null,
      projectType: null,
      level: null,
      health: null,
      includeClosed: false,
    },
  };

  it('una copia filtrada no se ofrece con el nombre del reporte publicado', async () => {
    await publishOne();
    pdfChoice = path.join(dir, 'filtrado.html');
    await ok('report.portfolio', { ...SAVE, filters: { ...SAVE.filters, includeClosed: true } });
    expect(pdfNames.at(-1)).toBe('Reporte ejecutivo (filtrado).html');
  });

  it('con un corte que no es hoy, tampoco se ofrece con el nombre del publicado', async () => {
    await publishOne();
    pdfChoice = path.join(dir, 'corte.html');
    await ok('report.portfolio', { ...SAVE, cutoff: '2026-01-31' });
    expect(pdfNames.at(-1)).toBe('Reporte ejecutivo (corte 2026-01-31).html');
  });

  it('CR-16, CR-17: en PDF sale la versión fija, con el corte y los filtros de la pestaña', async () => {
    await publishOne();
    const filters = { ...SAVE.filters, manager: 'Nadie Así' };
    await ok('report.portfolio', { ...SAVE, format: 'pdf', filters });
    expect(renderedHtml.at(-1)).toContain('Corte 01/03/2027');
    expect(renderedHtml.at(-1)).toContain('Filtros: Gerente: Nadie Así');
    expect(renderedHtml.at(-1)).toContain('No hay proyectos con estos filtros.');
    expect(renderedHtml.at(-1)).not.toContain('P-001');
  });

  it('guardar a mano: pide dónde, escribe el mismo reporte y no depende del interruptor', async () => {
    await publishOne();
    pdfChoice = path.join(dir, 'a-mano.html');
    expect(await ok('report.portfolio', SAVE)).toEqual({ saved: true });
    expect(pdfNames).toContain('Reporte ejecutivo.html');
    expect(readFileSync(pdfChoice, 'utf8')).toContain('P-001');
    expect(existsSync(file())).toBe(false);
  });

  it('guardar a mano: cancelar no escribe; sin carpeta o con destino imposible responde sin rutas', async () => {
    pdfChoice = path.join(dir, 'a-mano.html');
    expect(await app.handle('report.portfolio', [SAVE])).toMatchObject({
      ok: false,
      code: 'NoTeamFolder',
    });
    await publishOne();
    pdfChoice = null;
    expect(await ok('report.portfolio', SAVE)).toEqual({ saved: false });
    pdfChoice = path.join(dir, 'no-existe', 'r.html');
    const failed = await app.handle('report.portfolio', [SAVE]);
    expect(failed).toMatchObject({ ok: false, code: 'ReportNotSaved' });
    expect(JSON.stringify(failed)).not.toContain('no-existe');
  });
});
