import { statSync } from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { WEIGHTED_FACTORS, type TeamParams } from '../modules/pmo/domain/types';
import { exportProjectToXlsx } from '../modules/pmo/export/xlsx';
import { createIdService, PROJECT_ID_PATTERN, readPublishedIds } from '../modules/pmo/main/ids';
import { readTeamParams, saveTeamParams } from '../modules/pmo/main/params';
import { COPY_MODULE, publishedCopyV1Schema } from '../modules/pmo/main/published-copy';
import { createPublisher, type Publisher } from '../modules/pmo/main/publisher';
import { createRecovery } from '../modules/pmo/main/recovery';
import { createProjectRepository, type ProjectRepository } from '../modules/pmo/main/repository';
import { pmoMigrations } from '../modules/pmo/main/schema';
import { createProjectService, makeBuildCopy, type ProjectService } from '../modules/pmo/main/service';
import { SECTIONS } from '../modules/pmo/model';
import { openDatabase } from '../shared/db/connection';
import { migrate, type Migration } from '../shared/db/migrations';
import { OPERATIONS, type IpcResult, type Operation } from '../shared/ipc/channels';
import { readTeamFolder, type TeamFolderProblem } from '../shared/team-folder/read';

// Manejadores de `window.pulse` (T019, plan §3.2). Cada operación valida sus argumentos antes de actuar
// (constitución 16) y responde `Ok | Err { code, message }` con el mensaje en español. Sin Electron: los
// diálogos llegan inyectados, para probar todo con Vitest.

export interface Dialogs {
  /** Carpeta elegida, o `null` si la persona canceló. */
  chooseFolder(): Promise<string | null>;
  /** Ruta donde guardar, o `null` si la persona canceló. */
  chooseSavePath(defaultName: string): Promise<string | null>;
}

export interface AppOptions {
  /** Carpeta de datos de la app. Solo se abre `<userDataDir>/pulse.db` (nota T010 → T019). */
  userDataDir: string;
  author: string;
  appVersion: string;
  now(): string;
  dialogs: Dialogs;
  /** Solo para pruebas: forzar una migración que falla. */
  migrations?: readonly Migration[];
}

export interface App {
  handle(operation: string, args: unknown[]): Promise<IpcResult<unknown>>;
  /** Publica lo pendiente si la carpeta volvió (al enfocar la app y cada 60 s, CA-17). */
  retryPending(): { published: string[]; pending: string[] };
  close(): void;
}

const MESSAGES: Record<string, string> = {
  InvalidId: 'El ID debe tener la forma P-### (por ejemplo, P-018).',
  DuplicateId: 'Ese ID ya lo usa otro proyecto, en la app o en la carpeta del equipo.',
  NotFound: 'El proyecto no existe.',
  NoTeamFolder: 'La carpeta del equipo no está disponible. Elígela o vuelve a conectar OneDrive.',
  NoConflict: 'Ese ID no tiene un choque que resolver.',
  NotOwnConflict:
    'El choque es entre copias de otras personas: no se resuelve cambiando el ID de tu proyecto. Avisa a quienes lo publicaron.',
  NoIdsLeft: 'No quedan IDs libres: se llegó a P-999.',
  Validation: 'Hay datos que corregir antes de guardar.',
  WeightsNot100: 'Los pesos deben sumar 100 %.',
  OutOfRange:
    'Hay un valor fuera de rango en los parámetros: los pesos van de 0 a 100 y los rangos deben crecer.',
  CannotWrite: 'No se pudo guardar el archivo. Si está abierto en Excel, ciérralo y vuelve a intentarlo.',
  NotAFolder: 'La ruta elegida no es una carpeta.',
  Cancelled: 'Cancelado.',
  DraftTooLarge: 'El borrador es demasiado grande para guardarse (más de 256 KB).',
  Unexpected: 'Ocurrió un error inesperado. Lo ya guardado no se perdió.',
};

type Result = IpcResult<unknown>;
const success = (value: unknown): Result => ({ ok: true, value });
const failure = (code: string, message = MESSAGES[code] ?? MESSAGES.Unexpected ?? ''): Result => ({
  ok: false,
  code,
  message,
});

// --- Esquemas de los argumentos -----------------------------------------------------------------------------

const projectId = z.string().regex(PROJECT_ID_PATTERN);
const section = z.enum(SECTIONS as readonly [string, ...string[]]);
/** Borrador de un formulario: `<ID o «nuevo»>:<sección>` (CA-16). */
const formKey = z.string().regex(new RegExp(`^(P-\\d{3}|nuevo):(${SECTIONS.join('|')})$`));
const fieldValues = z.record(z.string(), z.unknown());
/** Lo que la interfaz manda para una sección: un objeto o una lista de filas. El servicio valida el detalle. */
const rows = z.union([fieldValues, z.array(z.unknown())]);
const limits = z.tuple([z.number(), z.number(), z.number(), z.number()]);
const teamParams = z.strictObject({
  weights: z.strictObject(
    Object.fromEntries(WEIGHTED_FACTORS.map((f) => [f, z.number()])) as Record<
      (typeof WEIGHTED_FACTORS)[number],
      z.ZodNumber
    >,
  ),
  budgetRanges: limits,
  durationRanges: limits,
});

const ARGS: Record<Operation, z.ZodType<unknown[]>> = {
  'setup.getState': z.tuple([]),
  'setup.chooseTeamFolder': z.tuple([]),
  'setup.setTheme': z.tuple([z.enum(['dark', 'light'])]),
  'projects.list': z.tuple([]),
  'projects.proposeId': z.tuple([]),
  'projects.create': z.tuple([projectId, fieldValues]),
  'projects.get': z.tuple([projectId]),
  'projects.update': z.tuple([projectId, section, rows]),
  'projects.reassignId': z.tuple([projectId, projectId]),
  'drafts.save': z.tuple([formKey, fieldValues]),
  'drafts.get': z.tuple([formKey]),
  'drafts.discard': z.tuple([formKey]),
  'params.get': z.tuple([]),
  'params.save': z.tuple([teamParams]),
  'export.toExcel': z.tuple([projectId]),
  'recovery.scan': z.tuple([]),
  'recovery.apply': z.tuple([z.array(projectId), z.array(projectId)]),
  'teamFolder.problems': z.tuple([]),
} as Record<Operation, z.ZodType<unknown[]>>;

/** Tope de un borrador: un formulario de una sección cabe de sobra; evita llenar memoria o disco. */
const MAX_DRAFT_CHARS = 256 * 1024;

const isOperation = (value: string): value is Operation => (OPERATIONS as readonly string[]).includes(value);

const isDirectory = (dir: string): boolean => {
  try {
    return statSync(dir).isDirectory();
  } catch {
    return false;
  }
};

// --- La app -------------------------------------------------------------------------------------------------

interface Ready {
  db: DatabaseSync;
  repo: ProjectRepository;
  service: ProjectService;
  publisher: Publisher;
}

export function createApp(options: AppOptions): App {
  const { author, now, dialogs } = options;
  const today = () => now().slice(0, 10);

  let ready: Ready | null = null;
  let dbError: string | null = null;
  try {
    const db = openDatabase(path.join(options.userDataDir, 'pulse.db'));
    const migrated = migrate(db, options.migrations ?? pmoMigrations);
    if (migrated.ok) {
      ready = wire(db);
    } else {
      db.close();
      // Solo `message` (español); `detail` es texto técnico del motor (nota T010 → T019).
      dbError = migrated.message;
    }
  } catch {
    dbError = 'No se pudo abrir el archivo de la base de datos.';
  }

  function wire(db: DatabaseSync): Ready {
    const repo = createProjectRepository(db, now);
    const teamFolder = (): string | null => {
      const folder = repo.getPreference('teamFolder');
      return folder !== null && isDirectory(folder) ? folder : null;
    };
    const currentParams = (): TeamParams => readTeamParams(teamFolder()).params;
    const publisher = createPublisher({
      repo,
      destination: () => {
        const folder = teamFolder();
        return folder === null ? null : { teamFolder: folder, subfolder: repo.getPreference('subfolder') };
      },
      buildCopy: makeBuildCopy({ currentParams, author, appVersion: options.appVersion, now, today }),
      now,
    });
    const ids = createIdService({
      repo,
      readCopies: () => {
        const folder = teamFolder();
        return folder === null ? null : readPublishedIds(folder);
      },
    });
    const service = createProjectService({
      repo,
      ids,
      publisher,
      teamParams: () => readTeamParams(teamFolder()),
      author,
      today,
    });
    return { db, repo, service, publisher };
  }

  const teamFolderOf = (r: Ready): string | null => {
    const folder = r.repo.getPreference('teamFolder');
    return folder !== null && isDirectory(folder) ? folder : null;
  };

  /** Copias ilegibles, de otro módulo o de otra versión, e IDs repetidos (principio 11). */
  const problemsOf = (folder: string): TeamFolderProblem[] => {
    const content = readTeamFolder(folder, { module: COPY_MODULE, schemas: { 1: publishedCopyV1Schema } });
    const byId = new Map<string, { files: string[]; authors: Set<string> }>();
    for (const { file, copy } of content.copies) {
      const entry = byId.get(copy.meta.projectId) ?? { files: [], authors: new Set<string>() };
      entry.files.push(file);
      entry.authors.add(copy.meta.author);
      byId.set(copy.meta.projectId, entry);
    }
    const duplicates = [...byId.entries()]
      .filter(([, e]) => e.files.length > 1)
      .flatMap(([id, e]) =>
        e.files.map((file) => ({
          file,
          reason: `El ID ${id} está repetido en la carpeta del equipo (${[...e.authors].sort().join(', ')}).`,
        })),
      );
    return [...content.problems, ...duplicates].sort((a, b) =>
      a.file < b.file ? -1 : a.file > b.file ? 1 : 0,
    );
  };

  // Los argumentos ya pasaron por el esquema de `ARGS`: cada manejador declara su tupla exacta.
  type Handler = (r: Ready, args: never) => Promise<Result> | Result;

  const fromService = (result: { ok: boolean; value?: unknown; code?: string; issues?: unknown }): Result => {
    if (result.ok) return success(result.value);
    const code = result.code ?? 'Unexpected';
    return code === 'Validation'
      ? { ok: false, code, message: MESSAGES.Validation ?? '', issues: result.issues as never }
      : failure(code);
  };

  const handlers: Record<Exclude<Operation, 'setup.getState'>, Handler> = {
    'setup.chooseTeamFolder': async (r) => {
      const chosen = await dialogs.chooseFolder();
      if (chosen === null) return failure('Cancelled');
      if (!isDirectory(chosen)) return failure('NotAFolder');
      r.repo.setPreference('teamFolder', chosen);
      r.publisher.retryPending();
      return success(chosen);
    },
    'setup.setTheme': (r, [theme]: [string]) => {
      r.repo.setPreference('theme', theme);
      return success(null);
    },
    'projects.list': (r) => success(r.service.list()),
    'projects.proposeId': (r) => {
      const folder = teamFolderOf(r);
      if (folder === null) return failure('NoTeamFolder');
      const ids = createIdService({ repo: r.repo, readCopies: () => readPublishedIds(folder) });
      return fromService(ids.proposeId());
    },
    'projects.create': (r, [id, general]: [string, unknown]) => fromService(r.service.create(id, general)),
    'projects.get': (r, [id]: [string]) => {
      const project = r.service.get(id);
      return project === null ? failure('NotFound') : success(project);
    },
    'projects.update': (r, [id, sec, rows]: [string, never, unknown]) =>
      fromService(r.service.update(id, sec, rows)),
    'projects.reassignId': (r, [oldId, newId]: [string, string]) =>
      fromService(r.service.reassignId(oldId, newId)),
    'drafts.save': (r, [key, values]: [string, Record<string, unknown>]) => {
      if (JSON.stringify(values).length > MAX_DRAFT_CHARS) return failure('DraftTooLarge');
      r.repo.saveDraft(key, values);
      return success(null);
    },
    'drafts.get': (r, [key]: [string]) => success(r.repo.getDraft(key)),
    'drafts.discard': (r, [key]: [string]) => {
      r.repo.discardDraft(key);
      return success(null);
    },
    'params.get': (r) => success(readTeamParams(teamFolderOf(r))),
    'params.save': (r, [params]: [TeamParams]) =>
      fromService(saveTeamParams(teamFolderOf(r), params, author, now())),
    'export.toExcel': async (r, [id]: [string]) => {
      const project = r.repo.get(id);
      if (project === null) return failure('NotFound');
      const destination = await dialogs.chooseSavePath(`${id}.xlsx`);
      if (destination === null) return failure('Cancelled');
      const read = readTeamParams(teamFolderOf(r));
      return fromService(
        await exportProjectToXlsx(
          project,
          { currentParams: read.params, paramsSource: read.source, author, generatedAt: now() },
          destination,
        ),
      );
    },
    'recovery.scan': (r) => fromService(recoveryOf(r).scan()),
    'recovery.apply': (r, [ids, replace]: [string[], string[]]) =>
      fromService(recoveryOf(r).apply(ids, replace)),
    'teamFolder.problems': (r) => {
      const folder = teamFolderOf(r);
      return folder === null ? failure('NoTeamFolder') : success(problemsOf(folder));
    },
  };

  const recoveryOf = (r: Ready) =>
    createRecovery({ repo: r.repo, author, teamFolder: () => teamFolderOf(r) });

  const getState = (): Result => {
    if (ready === null)
      return success({
        teamFolderAvailable: false,
        theme: 'dark',
        author,
        dbState: 'MigrationFailed',
        dbError: dbError ?? MESSAGES.Unexpected,
      });
    const folder = ready.repo.getPreference('teamFolder');
    return success({
      ...(folder === null ? {} : { teamFolder: folder }),
      teamFolderAvailable: folder !== null && isDirectory(folder),
      theme: ready.repo.getPreference('theme') === 'light' ? 'light' : 'dark',
      author,
      dbState: 'ok',
    });
  };

  return {
    async handle(operation, args) {
      if (!isOperation(operation))
        return failure('UnknownOperation', `La operación «${operation}» no existe.`);
      const parsed = ARGS[operation].safeParse(args);
      if (!parsed.success)
        return failure('InvalidArgs', `Datos no válidos para «${operation}». No se hizo ningún cambio.`);
      try {
        if (operation === 'setup.getState') return getState();
        if (ready === null)
          return failure('DatabaseUnavailable', `La base de datos local no se pudo abrir: ${dbError ?? ''}`);
        return await handlers[operation](ready, parsed.data as never);
      } catch {
        return failure('Unexpected');
      }
    },

    retryPending() {
      // Corre en un temporizador del proceso principal: nunca debe lanzar.
      try {
        return ready === null ? { published: [], pending: [] } : ready.publisher.retryPending();
      } catch {
        return { published: [], pending: [] };
      }
    },

    close() {
      if (ready?.db.isOpen) ready.db.close();
    },
  };
}
