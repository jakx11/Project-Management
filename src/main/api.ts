import { existsSync, renameSync, statSync } from 'node:fs';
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
import { subfolderProblem } from '../shared/ipc/subfolder';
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
  /** Solo para pruebas: forzar que apartar un archivo falle (por defecto, `fs.renameSync`). */
  rename?: (from: string, to: string) => void;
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
  DatabaseOk: 'La base de datos local funciona: no hay nada que reconstruir.',
  RebuildFailed:
    'Se apartó la base dañada, pero no se pudo crear una nueva. Tus datos no se borraron: la base dañada quedó guardada con la fecha en su nombre.',
  ArchiveFailed:
    'No se pudo apartar la base dañada: puede que otro programa la tenga abierta. No se movió ni se borró nada. Cierra ese programa y vuelve a intentarlo.',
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

/** Nombre de una sola carpeta dentro de la del equipo (`subfolderProblem`); vacío = la raíz. */
const subfolderName = z.string().refine((name) => subfolderProblem(name) === null);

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
  'setup.setSubfolder': z.tuple([subfolderName]),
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
  'recovery.rebuild': z.tuple([]),
  'teamFolder.problems': z.tuple([]),
} as Record<Operation, z.ZodType<unknown[]>>;

/** Tope de un borrador: un formulario de una sección cabe de sobra; evita llenar memoria o disco. */
const MAX_DRAFT_CHARS = 256 * 1024;

const isOperation = (value: string): value is Operation => (OPERATIONS as readonly string[]).includes(value);

const two = (n: number): string => String(n).padStart(2, '0');

/**
 * Instante ISO → `AAAA-MM-DD-HHMMSS` en hora local (como `when()` de la interfaz): la fecha que lleva el nombre
 * de la base apartada, la que la persona reconoce en su reloj.
 */
const stampOf = (iso: string): string => {
  const at = new Date(iso);
  const day = `${String(at.getFullYear())}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
  return `${day}-${two(at.getHours())}${two(at.getMinutes())}${two(at.getSeconds())}`;
};

/** La base y sus acompañantes de SQLite: se apartan siempre juntos y con el mismo nombre. */
const DB_FILES = ['', '-wal', '-shm'] as const;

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
  const problemsOf = (folder: string): (TeamFolderProblem & { duplicateId?: string })[] => {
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
          duplicateId: id,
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

  const handlers: Record<Exclude<Operation, 'setup.getState' | 'recovery.rebuild'>, Handler> = {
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
    'setup.setSubfolder': (r, [name]: [string]) => {
      if (r.repo.getPreference('teamFolder') === null) return failure('NoTeamFolder');
      r.repo.setPreference('subfolder', name);
      r.publisher.retryPending();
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

  /**
   * Base dañada (T026): aparta `pulse.db` con la fecha en el nombre (nunca se borra), crea una nueva y guarda la
   * carpeta del equipo. La carpeta se pide antes de mover nada: si la persona cancela, todo queda como estaba.
   * Después, `recovery.scan`/`recovery.apply` traen los proyectos desde las copias publicadas.
   */
  const rename = options.rename ?? renameSync;

  /**
   * Aparta `pulse.db`, `-wal` y `-shm` con un nombre fechado libre para los tres (en Windows renombrar sobrescribe).
   * Todo o nada: si un renombrado falla, lo ya movido vuelve a su nombre en orden inverso. Un `-wal` separado de su
   * base se descartaría al abrir una base nueva, y con él las últimas transacciones.
   */
  const archive = (dbPath: string): { ok: true; name: string } | { ok: false; result: Result } => {
    const base = `${dbPath}.rota-${stampOf(now())}`;
    const taken = (name: string) => DB_FILES.some((suffix) => existsSync(name + suffix));
    let name = base;
    for (let n = 2; taken(name); n += 1) name = `${base}-${String(n)}`;

    const moved: [from: string, to: string][] = [];
    try {
      for (const suffix of DB_FILES) {
        if (!existsSync(dbPath + suffix)) continue;
        rename(dbPath + suffix, name + suffix);
        moved.push([dbPath + suffix, name + suffix]);
      }
      return { ok: true, name };
    } catch {
      const stuck: string[] = [];
      for (const [from, to] of moved.reverse()) {
        try {
          rename(to, from);
        } catch {
          stuck.push(path.basename(to));
        }
      }
      return {
        ok: false,
        result:
          stuck.length === 0
            ? failure('ArchiveFailed')
            : failure(
                'ArchiveFailed',
                `No se pudo apartar la base dañada por completo y no se pudo deshacer: ${stuck.join(', ')} quedó en la carpeta de datos con la fecha en el nombre. No se borró nada. Cierra los programas que puedan tener la base abierta y vuelve a intentarlo.`,
              ),
      };
    }
  };

  /**
   * Nombre con el que se apartó la base dañada cuando el intento anterior creó una base nueva pero no pudo
   * actualizarla: esa `pulse.db` es nuestra y está vacía (nunca llegó a usarse), así que el reintento no la aparta.
   */
  let archivedBefore: string | null = null;

  /**
   * Base dañada (T026): aparta `pulse.db` con la fecha en el nombre (nunca se borra), crea una nueva y guarda la
   * carpeta del equipo. La carpeta se pide antes de mover nada: si la persona cancela, todo queda como estaba.
   * Después, `recovery.scan`/`recovery.apply` traen los proyectos desde las copias publicadas.
   */
  const rebuild = async (): Promise<Result> => {
    const chosen = await dialogs.chooseFolder();
    // Mientras el diálogo estaba abierto, otro «Recuperar» pudo terminar: no se aparta la base nueva.
    if (ready !== null) return failure('DatabaseOk');
    if (chosen === null) return failure('Cancelled');
    if (!isDirectory(chosen)) return failure('NotAFolder');

    const dbPath = path.join(options.userDataDir, 'pulse.db');
    let archivedAs: string;
    if (archivedBefore !== null) {
      archivedAs = archivedBefore;
    } else {
      const archived = archive(dbPath);
      if (!archived.ok) return archived.result;
      archivedAs = archived.name;
    }

    let db: DatabaseSync | null = null;
    try {
      db = openDatabase(dbPath);
      const migrated = migrate(db, options.migrations ?? pmoMigrations);
      if (!migrated.ok) {
        db.close();
        archivedBefore = archivedAs;
        dbError = migrated.message;
        return failure('RebuildFailed');
      }
      ready = wire(db);
    } catch {
      if (db?.isOpen) db.close();
      dbError = 'No se pudo crear la base de datos nueva.';
      return failure('RebuildFailed');
    }
    archivedBefore = null;
    ready.repo.setPreference('teamFolder', chosen);
    dbError = null;
    return success({ archivedAs });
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
    const subfolder = ready.repo.getPreference('subfolder');
    return success({
      ...(folder === null ? {} : { teamFolder: folder }),
      ...(subfolder === null || subfolder === '' ? {} : { subfolder }),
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
        if (operation === 'recovery.rebuild') return ready === null ? await rebuild() : failure('DatabaseOk');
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
