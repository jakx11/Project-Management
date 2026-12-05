import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PublishedCopyV1 } from '../modules/pmo/main/published-copy';
import { pmoMigrations } from '../modules/pmo/main/schema';
import { OPERATIONS, type IpcResult, type Operation } from '../shared/ipc/channels';
import { createApp, type App } from './api';

const ROOT = path.resolve(__dirname, '../..');
const COPY = JSON.parse(
  readFileSync(path.join(ROOT, 'fixtures/copia-publicada-v1/ana/pmo-proyecto/P-001.json'), 'utf8'),
) as PublishedCopyV1;

let dir: string;
let userData: string;
let team: string;
let folderChoice: string | null;
let saveChoice: string | null;
let app: App;

const start = (migrations?: Parameters<typeof createApp>[0]['migrations']) =>
  createApp({
    userDataDir: userData,
    author: 'ana.perez',
    appVersion: '0.1.0',
    now: () => '2027-03-01T10:00:00.000Z',
    dialogs: {
      chooseFolder: () => Promise.resolve(folderChoice),
      chooseSavePath: () => Promise.resolve(saveChoice),
    },
    ...(migrations === undefined ? {} : { migrations }),
  });

const ok = async <T>(operation: Operation, ...args: unknown[]): Promise<T> => {
  const result = (await app.handle(operation, args)) as IpcResult<T>;
  if (!result.ok) throw new Error(`${operation}: ${JSON.stringify(result)}`);
  return result.value;
};

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-api-'));
  userData = path.join(dir, 'datos');
  mkdirSync(userData);
  team = path.join(dir, 'equipo');
  mkdirSync(team);
  folderChoice = team;
  saveChoice = path.join(dir, 'P-001.xlsx');
  app = start();
});
afterEach(() => {
  app.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('cada operación rechaza argumentos inválidos (const. 16)', () => {
  const BAD: Record<Operation, unknown[][]> = {
    'setup.getState': [['sobra']],
    'setup.chooseTeamFolder': [['C:/otra']],
    'setup.setTheme': [[], ['azul'], [1]],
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
    'teamFolder.problems': [['x']],
  };

  it('la tabla cubre las 18 operaciones del contrato', () => {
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
        version: 2,
        description: 'rota',
        up: () => {
          throw new Error('SQLITE_CORRUPT: database disk image is malformed');
        },
      },
    ]);

    const state = await ok<{ dbState: string; dbError: string }>('setup.getState');

    expect(state.dbState).toBe('MigrationFailed');
    expect(state.dbError).toBe('No se pudo actualizar la base de datos a la versión 2 (rota).');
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

describe('recorrido completo por window.pulse', () => {
  it('primera vez: sin carpeta, tema oscuro y autor de la sesión', async () => {
    expect(await ok('setup.getState')).toEqual({
      teamFolderAvailable: false,
      theme: 'dark',
      author: 'ana.perez',
      dbState: 'ok',
    });
  });

  it('elegir carpeta, crear, leer, actualizar, exportar y listar', async () => {
    expect(await ok('setup.chooseTeamFolder')).toBe(team);
    expect(await ok('setup.getState')).toMatchObject({ teamFolder: team, teamFolderAvailable: true });
    expect(await ok('projects.proposeId')).toBe('P-001');

    await ok('projects.create', 'P-001', COPY.data.general);
    await ok('projects.update', 'P-001', 'classification', COPY.data.classification);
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
      },
      {
        file: path.join(team, 'luis', 'pmo-proyecto', 'P-001.json'),
        reason: 'El ID P-001 está repetido en la carpeta del equipo (ana.perez, luis.mora).',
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
