import path from 'node:path';
import { z } from 'zod';
import { readTeamFolder, type TeamFolderContent } from '../../../shared/team-folder/read';
import type { ProjectRepository } from './repository';

// IDs de proyecto (T013): propuesta (CA-25), choques entre copias publicadas y reasignación (CA-26).
// El ID de un proyecto creado solo cambia para resolver un choque.

export const PROJECT_ID_PATTERN = /^P-\d{3}$/;
const MAX_ID_NUMBER = 999;

/** Lo único que hace falta de una copia para hablar de IDs. Más laxo que el esquema v1 completo (T015) a
 * propósito: una copia con datos dañados sigue ocupando su ID. */
const copyIdentitySchema = z.object({
  meta: z.object({ projectId: z.string().regex(PROJECT_ID_PATTERN), author: z.string() }),
});
export type CopyIdentity = z.infer<typeof copyIdentitySchema>;

/** La identidad es igual en la copia v1 y en la v2 (la del cronograma, C-2): las dos ocupan su ID. */
export function readPublishedIds(teamFolder: string): TeamFolderContent<CopyIdentity> {
  return readTeamFolder(teamFolder, {
    module: 'pmo-proyecto',
    schemas: { 1: copyIdentitySchema, 2: copyIdentitySchema },
  });
}

export interface IdConflict {
  id: string;
  files: string[];
  authors: string[];
}

export type IdErrorCode =
  'InvalidId' | 'DuplicateId' | 'NoConflict' | 'NotFound' | 'NoIdsLeft' | 'NoTeamFolder';
export type IdResult<T> = { ok: true; value: T } | { ok: false; code: IdErrorCode };

export interface IdService {
  proposeId(): IdResult<string>;
  findIdConflicts(): IdResult<IdConflict[]>;
  reassignId(oldId: string, newId: string): IdResult<null>;
  /** `true` si el ID no está en la app ni en la carpeta del equipo (CA-25). */
  isAvailable(id: string): IdResult<boolean>;
  /** IDs que ocupa la carpeta del equipo, con una sola lectura de la carpeta (T239). */
  folderIds(): IdResult<ReadonlySet<string>>;
}

const idNumber = (id: string): number => Number(id.slice(2));
const formatId = (n: number): string => `P-${String(n).padStart(3, '0')}`;

/** El siguiente ID libre (T239): el máximo `P-###` de `used` más uno. Ignora los textos sin ese formato;
 * `used` puede traer IDs reservados además de los de la carpeta y la app. */
export function nextFreeId(used: Iterable<string>): IdResult<string> {
  let max = 0;
  for (const id of used) if (PROJECT_ID_PATTERN.test(id)) max = Math.max(max, idNumber(id));
  const next = max + 1;
  return next > MAX_ID_NUMBER ? { ok: false, code: 'NoIdsLeft' } : { ok: true, value: formatId(next) };
}

export interface IdServiceDeps {
  repo: Pick<ProjectRepository, 'listIds' | 'renameId'>;
  /** `null` si no hay carpeta del equipo elegida o no está disponible. */
  readCopies(): TeamFolderContent<CopyIdentity> | null;
}

/** IDs que la carpeta ocupa: los de las copias legibles y los que se leen en el nombre de una ilegible. */
function publishedIds(content: TeamFolderContent<CopyIdentity>): Set<string> {
  const used = new Set(content.copies.map((c) => c.copy.meta.projectId));
  for (const problem of content.problems) {
    const name = path.basename(problem.file, '.json');
    if (PROJECT_ID_PATTERN.test(name)) used.add(name);
  }
  return used;
}

function conflicts(content: TeamFolderContent<CopyIdentity>): IdConflict[] {
  const byId = new Map<string, { files: string[]; authors: Set<string> }>();
  for (const { file, copy } of content.copies) {
    const entry = byId.get(copy.meta.projectId) ?? { files: [], authors: new Set<string>() };
    entry.files.push(file);
    entry.authors.add(copy.meta.author);
    byId.set(copy.meta.projectId, entry);
  }
  return [...byId.entries()]
    .filter(([, entry]) => entry.files.length > 1)
    .map(([id, entry]) => ({ id, files: [...entry.files].sort(), authors: [...entry.authors].sort() }))
    .sort((a, b) => idNumber(a.id) - idNumber(b.id));
}

export function createIdService({ repo, readCopies }: IdServiceDeps): IdService {
  const noFolder = { ok: false, code: 'NoTeamFolder' } as const;

  return {
    proposeId() {
      const content = readCopies();
      if (content === null) return noFolder;
      return nextFreeId([...publishedIds(content), ...repo.listIds()]);
    },

    findIdConflicts() {
      const content = readCopies();
      return content === null ? noFolder : { ok: true, value: conflicts(content) };
    },

    reassignId(oldId, newId) {
      if (!PROJECT_ID_PATTERN.test(newId)) return { ok: false, code: 'InvalidId' };
      const content = readCopies();
      if (content === null) return noFolder;
      if (!conflicts(content).some((c) => c.id === oldId)) return { ok: false, code: 'NoConflict' };
      if (newId === oldId || publishedIds(content).has(newId)) return { ok: false, code: 'DuplicateId' };
      const renamed = repo.renameId(oldId, newId);
      return renamed.ok ? { ok: true, value: null } : { ok: false, code: renamed.code };
    },

    isAvailable(id) {
      const content = readCopies();
      if (content === null) return noFolder;
      return { ok: true, value: !publishedIds(content).has(id) && !repo.listIds().includes(id) };
    },

    folderIds() {
      const content = readCopies();
      return content === null ? noFolder : { ok: true, value: publishedIds(content) };
    },
  };
}
