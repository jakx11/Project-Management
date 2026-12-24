import { mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { MAX_COPY_BYTES } from '../../../shared/team-folder/read';
import type { Project, PublicationStatus } from '../model';
import { PROJECT_ID_PATTERN } from './ids';
import { COPY_MODULE, COPY_SCHEMAS, type createCopySchemas, type PublishedCopyFile } from './published-copy';
import { PlantUnreadableError, TransferUnreadableError, type ProjectRepository } from './repository';

// Publicador (T015; escribe la copia v2, pmo-cronograma T325): cada guardado deja una copia de solo lectura en la carpeta del equipo. Si la carpeta
// no está, el proyecto queda «Pendiente de publicar» y `retryPending` lo publica cuando vuelve (CA-17).
// Quien llama decide cuándo reintentar (al enfocar la app y cada 60 s, T019).

export interface Destination {
  teamFolder: string;
  /** Subcarpeta propia dentro de la carpeta del equipo, o `null` para la raíz. */
  subfolder: string | null;
}

export interface PublisherDeps {
  /** `getPreference`/`setPreference` guardan lo que falta retirar de una subcarpeta anterior (hallazgo (b)). */
  repo: Pick<
    ProjectRepository,
    'get' | 'getIgnoringTransfer' | 'listIds' | 'setPublication' | 'getPreference' | 'setPreference'
  >;
  /** `null` si no hay carpeta del equipo elegida. */
  destination(): Destination | null;
  /** Arma la copia con lo calculado (lo provee el servicio, T018). */
  buildCopy(project: Project): PublishedCopyFile;
  /** La tabla de versiones con la que se comprueba lo escrito; la de plantas trae su puerto. */
  schemas?: ReturnType<typeof createCopySchemas>;
  now(): string;
  /**
   * Usuario de la sesión: `unpublish` solo borra copias suyas (decisión 2026-12-11). Sin él (pruebas de otros
   * módulos que no lo necesitan) `unpublish` borra la copia del sitio propio como antes.
   */
  author?: string;
}

export interface Publisher {
  publish(id: string): PublicationStatus;
  retryPending(): { published: string[]; pending: string[] };
  /**
   * Borra la copia propia de `id` (al reasignar un ID, CA-26), también la que quedó en una subcarpeta anterior sin
   * retirar. Nunca la de otra persona. `false` si la carpeta no está o no se pudo.
   */
  unpublish(id: string): boolean;
  /**
   * La subcarpeta de publicación cambió (la de `destination()` ya es la nueva); `previous` es la anterior, con su
   * carpeta del equipo (subcarpeta `null` o `''` = la raíz). Vuelve a publicar en la nueva los proyectos ya publicados y, después de escribir cada uno con
   * éxito, retira de la anterior solo la copia propia de ese ID. Lo que falla queda «Pendiente de publicar» y lo
   * que falta retirar se guarda en la base: `retryPending` lo termina (hallazgo (b), decisión 2026-12-11).
   */
  moveFrom(previous: Destination): { published: string[]; pending: string[] };
}

/**
 * Lo que falta retirar, en la preferencia `publishMovesPending` (JSON). Cada entrada dice de qué carpeta del equipo
 * y subcarpeta (`""` = la raíz) hay que retirar la copia propia de un ID: solo se retira de esa misma carpeta del
 * equipo (revisión 1). `tries` cuenta los intentos en que no se pudo probar que la copia fuera propia.
 * `retireOnly`: IDs cuya copia nueva ya está escrita y solo falta retirar la anterior (el reintento no la reescribe).
 */
const PENDING_MOVES = 'publishMovesPending';
/** Intentos antes de dejar de esperar una copia anterior ilegible o sin autor (margen para que OneDrive la baje). */
const UNPROVEN_TRIES = 5;
interface PendingMove {
  teamFolder: string;
  subfolder: string;
  id: string;
  tries: number;
}
interface MovesState {
  moves: PendingMove[];
  retireOnly: string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function parseMoves(text: string | null): MovesState {
  const empty: MovesState = { moves: [], retireOnly: [] };
  if (text === null || text === '') return empty;
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return empty;
  }
  if (!isRecord(json)) return empty;
  const validId = (id: unknown): id is string => typeof id === 'string' && PROJECT_ID_PATTERN.test(id);
  const moves = (Array.isArray(json.moves) ? json.moves : []).filter(
    (m): m is PendingMove =>
      isRecord(m) &&
      typeof m.teamFolder === 'string' &&
      typeof m.subfolder === 'string' &&
      validId(m.id) &&
      typeof m.tries === 'number',
  );
  const retireOnly = (Array.isArray(json.retireOnly) ? json.retireOnly : []).filter(validId);
  return { moves, retireOnly };
}

/** Windows no distingue mayúsculas en las rutas: «Ana» y «ana» son la misma carpeta. */
const samePath = (a: string, b: string): boolean => {
  const [x, y] = [path.resolve(a), path.resolve(b)];
  return process.platform === 'win32' ? x.toLowerCase() === y.toLowerCase() : x === y;
};

/** ¿Los dos archivos son el mismo en disco? (Defensa extra: nunca borrar lo que se acaba de escribir.) */
function sameFile(a: string, b: string): boolean {
  try {
    const [x, y] = [statSync(a, { bigint: true }), statSync(b, { bigint: true })];
    return x.ino !== 0n && x.ino === y.ino && x.dev === y.dev;
  } catch {
    return false;
  }
}

/**
 * Borra `file` solo si es una copia de `author`. `true` si ya no queda una copia suya ahí (no había, era de otra
 * persona, o se borró); `false` si no se pudo leer o borrar, o si no dice su autor (no se puede probar que sea
 * propia: no se borra).
 */
function removeOwnCopy(file: string, author: string | undefined): boolean {
  if (author !== undefined) {
    const owner = ownerOf(file);
    if (owner.kind === 'absent') return true;
    if (owner.kind === 'unreadable' || owner.kind === 'unknown') return false;
    if (owner.author !== author) return true;
  }
  try {
    rmSync(file, { force: true });
    return true;
  } catch {
    return false;
  }
}

const isDirectory = (dir: string): boolean => {
  try {
    return statSync(dir).isDirectory();
  } catch {
    return false;
  }
};

/** Carpeta de copias, o `null` si la carpeta del equipo no está o la subcarpeta se sale de ella. */
function copiesFolder(destination: Destination | null): string | null {
  if (destination === null || !isDirectory(destination.teamFolder)) return null;
  const root = path.resolve(destination.teamFolder);
  const own = path.resolve(root, destination.subfolder ?? '.');
  const relative = path.relative(root, own);
  if (relative.startsWith('..') || path.isAbsolute(relative)) return null;
  return path.join(own, COPY_MODULE);
}

/**
 * ¿De quién es la copia que ya está en `file`? (Hallazgo (a), decisión 2026-12-11.) La copia es entrada no
 * confiable: solo se mira `meta.author`.
 * - `absent`: no hay archivo.
 * - `unreadable`: hay archivo pero no se pudo leer (sin descargar de OneDrive, sin permiso, demasiado grande):
 *   no se sabe de quién es, así que no se toca.
 * - `unknown`: se leyó pero no dice su autor (dañado a mano): la spec dice que la siguiente publicación lo
 *   reemplaza.
 * - el autor, si lo dice.
 */
type Owner =
  { kind: 'absent' } | { kind: 'unreadable' } | { kind: 'unknown' } | { kind: 'author'; author: string };

function ownerOf(file: string): Owner {
  let text: string;
  try {
    if (statSync(file).size > MAX_COPY_BYTES) return { kind: 'unreadable' };
    text = readFileSync(file, 'utf8');
  } catch (error) {
    const code = (error as { code?: unknown } | null)?.code;
    return code === 'ENOENT' ? { kind: 'absent' } : { kind: 'unreadable' };
  }
  try {
    const json = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text) as unknown;
    const meta = (json as { meta?: unknown } | null)?.meta;
    const author = (meta as { author?: unknown } | null | undefined)?.author;
    return typeof author === 'string' ? { kind: 'author', author } : { kind: 'unknown' };
  } catch {
    return { kind: 'unknown' };
  }
}

/** Escritura atómica: temporal + renombrar, para que un lector nunca vea una copia a medias. */
function writeCopy(folder: string, copy: PublishedCopyFile): void {
  // Solo se crean la subcarpeta propia y `pmo-proyecto`; la carpeta del equipo ya se comprobó que existe.
  mkdirSync(folder, { recursive: true });
  const target = path.join(folder, `${copy.meta.projectId}.json`);
  const temp = `${target}.${String(process.pid)}.tmp`;
  try {
    writeFileSync(temp, `${JSON.stringify(copy, null, 2)}\n`, 'utf8');
    renameSync(temp, target);
  } catch (error) {
    rmSync(temp, { force: true });
    throw error;
  }
}

/** Un documento guardado que no se puede leer: no se publica, la copia perdería esa sección. */
const isUnreadable = (error: unknown): boolean =>
  error instanceof TransferUnreadableError || error instanceof PlantUnreadableError;

export function createPublisher({
  repo,
  destination,
  buildCopy,
  schemas = COPY_SCHEMAS,
  now,
  author,
}: PublisherDeps): Publisher {
  const readMoves = (): MovesState => parseMoves(repo.getPreference(PENDING_MOVES));
  const writeMoves = ({ moves, retireOnly }: MovesState): void => {
    const only = [...new Set(retireOnly)];
    repo.setPreference(
      PENDING_MOVES,
      moves.length === 0 && only.length === 0 ? '' : JSON.stringify({ moves, retireOnly: only }),
    );
  };
  /**
   * Los proyectos **sin leer su transferencia**: para decidir qué publicar o mover basta lo capturado en el
   * proyecto. Un documento de transferencia dañado (T416) no debe tumbar la cola de todos los demás.
   */
  const listMeta = (): Project[] =>
    repo.listIds().flatMap((id) => {
      const project = repo.getIgnoringTransfer(id);
      return project === null ? [] : [project];
    });

  /** Olvida lo pendiente de IDs que ya no están en la app (revisión 1). */
  const purge = (): void => {
    const ids = new Set(repo.listIds());
    const state = readMoves();
    writeMoves({
      moves: state.moves.filter((m) => ids.has(m.id)),
      retireOnly: state.retireOnly.filter((id) => ids.has(id)),
    });
  };
  const setRetireOnly = (id: string, on: boolean): void => {
    const state = readMoves();
    const rest = state.retireOnly.filter((x) => x !== id);
    writeMoves({ ...state, retireOnly: on ? [...rest, id] : rest });
  };

  /**
   * Retira la copia de `id` que dice `move`. `done`: ya no queda nada que retirar ahí (no había copia, era de otra
   * persona, es el mismo sitio que el actual, o se borró). `unproven`: hay un archivo que no se puede leer o no dice
   * su autor: no se puede probar que sea propio, así que no se borra. `failed`: la carpeta no está o no se pudo
   * borrar una copia propia.
   */
  const retireMove = (
    move: PendingMove,
    current: string,
    owner: string | undefined,
  ): 'done' | 'unproven' | 'failed' => {
    const old = copiesFolder({ teamFolder: move.teamFolder, subfolder: move.subfolder });
    if (old === null) return 'failed';
    const oldFile = path.join(old, `${move.id}.json`);
    // Volver a la de antes, otra mayúscula en Windows o el mismo archivo en disco: no se toca.
    if (samePath(old, current) || sameFile(oldFile, path.join(current, `${move.id}.json`))) return 'done';
    if (owner !== undefined) {
      const found = ownerOf(oldFile);
      if (found.kind === 'absent') return 'done';
      if (found.kind === 'unreadable' || found.kind === 'unknown') return 'unproven';
      if (found.author !== owner) return 'done';
    }
    try {
      rmSync(oldFile, { force: true });
      return 'done';
    } catch {
      return 'failed';
    }
  };

  /**
   * Retira la copia propia de `id` de cada subcarpeta anterior anotada en la carpeta del equipo actual. Lo anotado en
   * otra carpeta del equipo queda como está y no cuenta (revisión 1). Una copia que no se puede probar propia no se
   * borra: tras `UNPROVEN_TRIES` intentos se deja de esperar (revisión 3). `true` si no queda nada por retirar aquí.
   */
  const retireOld = (id: string, current: string, owner: string | undefined): boolean => {
    const state = readMoves();
    const team = destination()?.teamFolder;
    let clean = true;
    const moves: PendingMove[] = [];
    for (const move of state.moves) {
      if (move.id !== id || team === undefined || !samePath(move.teamFolder, team)) {
        moves.push(move);
        continue;
      }
      const outcome = retireMove(move, current, owner);
      if (outcome === 'done' || (outcome === 'unproven' && move.tries + 1 >= UNPROVEN_TRIES)) continue;
      moves.push(outcome === 'unproven' ? { ...move, tries: move.tries + 1 } : move);
      clean = false;
    }
    writeMoves({ ...state, moves });
    return clean;
  };

  const publishProject = (project: Project): PublicationStatus => {
    // Cualquier cambio del proyecto se vuelve a escribir antes de «solo retirar»: si no, el reintento lo daría por
    // publicado sin escribir la edición (CA-17). Se vuelve a anotar abajo si, tras escribir, el retiro sigue pendiente.
    setRetireOnly(project.id, false);
    const pending = (): PublicationStatus => {
      repo.setPublication(project.id, 'Pendiente de publicar', project.lastPublishedAt);
      return 'Pendiente de publicar';
    };

    const folder = copiesFolder(destination());
    if (folder === null) return pending();

    let copy: PublishedCopyFile;
    try {
      copy = buildCopy(project);
    } catch {
      return pending();
    }
    // Se valida con el esquema de la versión que se acaba de escribir, tomado de la tabla única (T305, T421). Una v3
    // cuya transferencia no se lee de vuelta (`transferIssue`) tampoco se publica: sería una copia que pierde datos.
    const check = schemas[copy.meta.schemaVersion]?.safeParse(copy);
    if (
      check?.success !== true ||
      check.data.transferIssue !== null ||
      check.data.plantIssue !== null ||
      copy.meta.projectId !== project.id
    )
      return pending();

    // Nunca se pisa la copia de otra persona con el mismo ID (choque de ID, CA-26): el proyecto queda pendiente y
    // la app muestra el choque para que la persona reasigne el ID. Tampoco una copia que no se pudo leer.
    const owner = ownerOf(path.join(folder, `${copy.meta.projectId}.json`));
    if (owner.kind === 'unreadable' || (owner.kind === 'author' && owner.author !== copy.meta.author))
      return pending();

    try {
      writeCopy(folder, copy);
    } catch {
      return pending();
    }
    // Solo después de escribir con éxito en la nueva se retira la copia propia de una subcarpeta anterior. Si eso
    // falla, la copia nueva ya está pero el proyecto queda pendiente: el reintento solo termina de retirarla.
    const publishedAt = now();
    const clean = retireOld(project.id, folder, copy.meta.author);
    setRetireOnly(project.id, !clean);
    if (!clean) {
      repo.setPublication(project.id, 'Pendiente de publicar', publishedAt);
      return 'Pendiente de publicar';
    }
    repo.setPublication(project.id, 'Publicado', publishedAt);
    return 'Publicado';
  };

  /** Solo falta retirar la copia anterior: no se reescribe la nueva ni cambia la fecha de publicación (revisión 3). */
  const finishRetire = (project: Project, me: string): PublicationStatus => {
    const folder = copiesFolder(destination());
    if (folder === null || !retireOld(project.id, folder, me)) return 'Pendiente de publicar';
    setRetireOnly(project.id, false);
    repo.setPublication(project.id, 'Publicado', project.lastPublishedAt);
    return 'Publicado';
  };

  const retryPending = (): { published: string[]; pending: string[] } => {
    purge();
    const retireOnly = new Set(readMoves().retireOnly);
    const published: string[] = [];
    const pending: string[] = [];
    for (const meta of listMeta()) {
      if (meta.publicationStatus !== 'Pendiente de publicar') continue;
      let project: Project;
      try {
        project = repo.get(meta.id) ?? meta;
      } catch (error) {
        // Sin poder leer un documento no se publica: la copia perdería esa sección y es la que se recupera.
        // Queda pendiente hasta que se repare o se recupere el proyecto.
        if (!isUnreadable(error)) throw error;
        pending.push(meta.id);
        continue;
      }
      const status =
        author !== undefined && retireOnly.has(project.id)
          ? finishRetire(project, author)
          : publishProject(project);
      (status === 'Publicado' ? published : pending).push(project.id);
    }
    return { published, pending };
  };

  return {
    publish(id) {
      let project: Project | null;
      try {
        project = repo.get(id);
      } catch (error) {
        // Misma regla que al reintentar: sin poder leer un documento no se publica; queda pendiente.
        if (!isUnreadable(error)) throw error;
        const meta = repo.getIgnoringTransfer(id);
        if (meta === null) throw new Error(`El proyecto ${id} no existe.`, { cause: error });
        repo.setPublication(id, 'Pendiente de publicar', meta.lastPublishedAt);
        return 'Pendiente de publicar';
      }
      if (project === null) throw new Error(`El proyecto ${id} no existe.`);
      return publishProject(project);
    },

    retryPending,

    unpublish(id) {
      const folder = copiesFolder(destination());
      // Solo un ID válido llega a armar la ruta: nada de `..` ni separadores.
      if (folder === null || !PROJECT_ID_PATTERN.test(id)) return false;
      const here = removeOwnCopy(path.join(folder, `${id}.json`), author);
      // También la copia del ID que quedó en una subcarpeta anterior sin retirar: si no, queda una copia fantasma.
      const before = retireOld(id, folder, author);
      return here && before;
    },

    moveFrom(previous) {
      const target = destination();
      const current = copiesFolder(target);
      const old = copiesFolder(previous);
      // Una subcarpeta anterior que se sale de la carpeta del equipo (no debería pasar: se valida al elegirla) no se
      // anota: nunca se podría retirar nada de ahí y el proyecto quedaría pendiente para siempre.
      const invalidPrevious = isDirectory(previous.teamFolder) && old === null;
      const moved = !invalidPrevious && (old === null || current === null || !samePath(old, current));
      if (moved) {
        purge();
        const ids = listMeta()
          .filter((p) => p.lastPublishedAt !== null)
          .map((p) => p.id);
        const state = readMoves();
        const from = { teamFolder: path.resolve(previous.teamFolder), subfolder: previous.subfolder ?? '' };
        const known = (id: string) =>
          state.moves.some(
            (m) => m.id === id && m.subfolder === from.subfolder && samePath(m.teamFolder, from.teamFolder),
          );
        writeMoves({
          moves: [...state.moves, ...ids.filter((id) => !known(id)).map((id) => ({ ...from, id, tries: 0 }))],
          // Hay que escribir la copia en el sitio nuevo: ya no basta con retirar.
          retireOnly: state.retireOnly.filter((id) => !ids.includes(id)),
        });
        // Quedan pendientes: si la carpeta no está ahora, se mueven cuando vuelva.
        for (const project of listMeta())
          if (project.lastPublishedAt !== null)
            repo.setPublication(project.id, 'Pendiente de publicar', project.lastPublishedAt);
      }
      return retryPending();
    },
  };
}
