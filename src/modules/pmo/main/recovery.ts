import path from 'node:path';
import { subfolderProblem } from '../../../shared/ipc/subfolder';
import { readTeamFolder, type TeamFolderProblem } from '../../../shared/team-folder/read';
import { COPY_MODULE, COPY_SCHEMAS, type PublishedCopy } from './published-copy';
import type { ProjectRepository } from './repository';

// Recuperación (T016, CA-18): reconstruye la base local desde las copias publicadas por la persona. `data` es
// la fuente; `computed` se ignora. Un proyecto que ya existe en la app no se reemplaza sin permiso explícito.

export interface ProjectRef {
  id: string;
  name: string;
  publishedAt: string;
  file: string;
}

export interface ScanResult {
  found: ProjectRef[];
  conflicts: string[];
  invalid: TeamFolderProblem[];
}

export type RecoveryResult<T> = { ok: true; value: T } | { ok: false; code: 'NoTeamFolder' };

export interface Recovery {
  scan(): RecoveryResult<ScanResult>;
  apply(ids: readonly string[], replaceConflicts: readonly string[]): RecoveryResult<number>;
}

export interface RecoveryDeps {
  repo: Pick<ProjectRepository, 'listIds' | 'restore'>;
  /** Usuario de la sesión: solo se recuperan sus copias. */
  author: string;
  teamFolder(): string | null;
}

interface OwnCopy {
  file: string;
  copy: PublishedCopy;
}

export function createRecovery({ repo, author, teamFolder }: RecoveryDeps): Recovery {
  /** Copias propias y válidas, una por ID (la más reciente si hay varias). */
  const readOwn = (): { own: Map<string, OwnCopy>; invalid: TeamFolderProblem[] } | null => {
    const folder = teamFolder();
    if (folder === null) return null;
    const content = readTeamFolder(folder, { module: COPY_MODULE, schemas: COPY_SCHEMAS });
    const own = new Map<string, OwnCopy>();
    for (const found of content.copies) {
      if (found.copy.meta.author !== author) continue;
      const id = found.copy.meta.projectId;
      const current = own.get(id);
      if (current === undefined || found.copy.meta.publishedAt > current.copy.meta.publishedAt)
        own.set(id, found);
    }
    return { own, invalid: content.problems };
  };

  return {
    scan() {
      const read = readOwn();
      if (read === null) return { ok: false, code: 'NoTeamFolder' };
      const local = new Set(repo.listIds());
      const found = [...read.own.values()]
        .map(({ file, copy }) => ({
          id: copy.meta.projectId,
          name: copy.data.general.name,
          publishedAt: copy.meta.publishedAt,
          file,
        }))
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      return {
        ok: true,
        value: {
          found,
          conflicts: found.filter((f) => local.has(f.id)).map((f) => f.id),
          invalid: read.invalid,
        },
      };
    },

    apply(ids, replaceConflicts) {
      // Se vuelve a leer la carpeta: no se confía en lo que mostró `scan`.
      const read = readOwn();
      if (read === null) return { ok: false, code: 'NoTeamFolder' };
      const local = new Set(repo.listIds());
      let restored = 0;
      for (const id of new Set(ids)) {
        const own = read.own.get(id);
        if (own === undefined) continue;
        if (local.has(id) && !replaceConflicts.includes(id)) continue;
        try {
          // `restore` es una transacción: si falla, ese proyecto queda como estaba y se sigue con los demás.
          const result = repo.restore(
            id,
            own.copy.data,
            own.copy.paramsUsed,
            own.copy.meta.publishedAt,
            own.copy.computed.level,
          );
          if (result.ok) restored += 1;
        } catch {
          continue;
        }
      }
      return { ok: true, value: restored };
    },
  };
}

/**
 * Subcarpeta propia (T021) en la que `author` publicó sus copias, leída de la carpeta del equipo (T032): `''` si
 * publicaba en la raíz. `null` si no se puede saber: no hay copias suyas, están en más de un sitio, o en un sitio que
 * no es una subcarpeta de T021 (p. ej. anidada). Ante la duda no se adivina: quien llama pide elegirla.
 */
export function findOwnSubfolder(folder: string, author: string): string | null {
  const root = path.resolve(folder);
  const content = readTeamFolder(root, { module: COPY_MODULE, schemas: COPY_SCHEMAS });
  const places = new Set(
    content.copies
      .filter(({ copy }) => copy.meta.author === author)
      // `<equipo>/<subcarpeta>/pmo-proyecto/P-###.json` → `<subcarpeta>`.
      .map(({ file }) => path.relative(root, path.dirname(path.dirname(path.resolve(file))))),
  );
  const [only] = places;
  if (places.size !== 1 || only === undefined) return null;
  return only === '' || subfolderProblem(only) === null ? only : null;
}
