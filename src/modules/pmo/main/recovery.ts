import path from 'node:path';
import type { PlantPort } from '../../../shared/plant/types';
import { subfolderProblem } from '../../../shared/ipc/subfolder';
import { readTeamFolder, type TeamFolderProblem } from '../../../shared/team-folder/read';
import { COPY_SECTIONS } from '../model';
import { COPY_MODULE, COPY_SCHEMAS, createCopySchemas, type PublishedCopy } from './published-copy';
import type { ProjectRepository } from './repository';
import { validateSection } from './validation';

// Recuperación (T016, CA-18): reconstruye la base local desde las copias publicadas por la persona. `data` es
// la fuente; `computed` se ignora. Un proyecto que ya existe en la app no se reemplaza sin permiso explícito.
// Lo recuperado cumple las mismas reglas que un guardado (`validateSection`): una copia que no las cumple no se
// recupera, sale en `invalid` con el campo que falla y el archivo publicado queda como estaba.

export interface ProjectRef {
  id: string;
  name: string;
  publishedAt: string;
  file: string;
  /** Motivo en español si la copia trae una transferencia que no se puede leer: el proyecto se recupera sin ella. */
  transferIssue: string | null;
  /** Igual para el Levantamiento de una planta: se recupera sin él. */
  plantIssue?: string;
}

export interface ScanResult {
  found: ProjectRef[];
  conflicts: string[];
  invalid: TeamFolderProblem[];
}

export type RecoveryResult<T> = { ok: true; value: T } | { ok: false; code: 'NoTeamFolder' };

/** Un proyecto elegido que no se recuperó, con el motivo en español (sin rutas ni texto técnico). */
export interface RecoveryFailure {
  id: string;
  reason: string;
}

/** Qué pasó con lo elegido: lo recuperado y lo que falló. Un conflicto sin permiso para reemplazar no está en
 * ninguna de las dos listas: se mantuvo a propósito. */
export interface ApplyResult {
  restored: string[];
  failed: RecoveryFailure[];
  /** Proyectos recuperados **sin** su transferencia porque la copia la traía ilegible (T421, CT-25). */
  transferIssues: RecoveryFailure[];
  /** Plantas recuperadas **sin** su Levantamiento porque la copia lo traía ilegible; ausente si no hay ninguna. */
  plantIssues?: RecoveryFailure[];
}

export interface Recovery {
  scan(): RecoveryResult<ScanResult>;
  apply(ids: readonly string[], replaceConflicts: readonly string[]): RecoveryResult<ApplyResult>;
}

export interface RecoveryDeps {
  repo: Pick<ProjectRepository, 'listIds' | 'hasPlant' | 'restore'>;
  /** Usuario de la sesión: solo se recuperan sus copias. */
  author: string;
  teamFolder(): string | null;
  plant?: PlantPort | undefined;
}

interface OwnCopy {
  file: string;
  copy: PublishedCopy;
}

export function createRecovery({ repo, author, teamFolder, plant }: RecoveryDeps): Recovery {
  const schemas = createCopySchemas(plant);
  /**
   * Copias propias y válidas, una por ID (la más reciente si hay varias). Si la más reciente no cumple las reglas,
   * ese ID no se recupera: tomar una copia más vieja traería datos atrasados sin que la persona lo sepa.
   */
  const readOwn = (): {
    own: Map<string, OwnCopy>;
    invalid: TeamFolderProblem[];
    /** Motivo de cada ID propio cuya copia más reciente no cumple las reglas. */
    rejected: Map<string, string>;
  } | null => {
    const folder = teamFolder();
    if (folder === null) return null;
    const content = readTeamFolder(folder, { module: COPY_MODULE, schemas });
    const own = new Map<string, OwnCopy>();
    for (const found of content.copies) {
      if (found.copy.meta.author !== author) continue;
      const id = found.copy.meta.projectId;
      const current = own.get(id);
      if (current === undefined || found.copy.meta.publishedAt > current.copy.meta.publishedAt)
        own.set(id, found);
    }
    const invalid = [...content.problems];
    const rejected = new Map<string, string>();
    for (const [id, found] of own) {
      const reason = ruleProblem(found.copy);
      if (reason === null) continue;
      own.delete(id);
      invalid.push({ file: found.file, reason });
      rejected.set(id, reason);
    }
    return { own, invalid, rejected };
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
          transferIssue: copy.transferIssue,
          ...(copy.plantIssue === null ? {} : { plantIssue: copy.plantIssue }),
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
      const restored: string[] = [];
      const failed: RecoveryFailure[] = [];
      const transferIssues: RecoveryFailure[] = [];
      const plantIssues: RecoveryFailure[] = [];
      for (const id of new Set(ids)) {
        const own = read.own.get(id);
        if (own === undefined) {
          failed.push({ id, reason: read.rejected.get(id) ?? notFound(id) });
          continue;
        }
        if (local.has(id) && !replaceConflicts.includes(id)) continue;
        const unreadable = own.copy.plantIssue !== null;
        const keepsPlant = unreadable && repo.hasPlant(id);
        let saved: boolean;
        try {
          // `restore` es una transacción: si falla, ese proyecto queda como estaba y se sigue con los demás.
          saved = repo.restore(
            id,
            {
              ...own.copy.data,
              transfer: own.copy.transfer,
              plant: own.copy.plant,
              plantUnreadable: unreadable,
              history: own.copy.history,
            },
            own.copy.paramsUsed,
            own.copy.meta.publishedAt,
            own.copy.computed.level,
          ).ok;
        } catch {
          // El error crudo no sale: trae rutas y texto técnico. El motivo va en español.
          saved = false;
        }
        if (saved) {
          restored.push(id);
          if (own.copy.transferIssue !== null) transferIssues.push({ id, reason: own.copy.transferIssue });
          if (own.copy.plantIssue !== null)
            plantIssues.push({
              id,
              reason: keepsPlant
                ? `${own.copy.plantIssue} Se conservó el Levantamiento que ya tenía en la app.`
                : own.copy.plantIssue,
            });
        } else failed.push({ id, reason: notSaved(id) });
      }
      return {
        ok: true,
        value: { restored, failed, transferIssues, ...(plantIssues.length === 0 ? {} : { plantIssues }) },
      };
    },
  };
}

const notFound = (id: string): string =>
  `No se encontró una copia suya de ${id} en la carpeta del equipo. Pulse «Buscar otra vez»: quizá OneDrive aún no la descargó o se movió.`;

const notSaved = (id: string): string =>
  `No se pudo guardar ${id} en la base de datos; lo que ya estaba en su app no cambió. Vuelva a intentarlo.`;

/**
 * Reglas de negocio de un guardado (fechas reales, fin ≥ inicio, montos ≥ 0, % de 0 a 100, nombre no vacío),
 * sección por sección. Lo guardado es la propia copia (`stored`): sus filas viejas quedan exentas de la regla de ID
 * y de los topes de texto nuevos, igual que al abrir un proyecto con datos viejos. `null` si cumple.
 */
function ruleProblem(copy: PublishedCopy): string | null {
  const messages = COPY_SECTIONS.flatMap((section) => {
    const validated = validateSection(section, copy.data[section], copy.data[section]);
    return validated.ok ? [] : validated.issues.map((issue) => issue.message);
  });
  if (messages.length === 0) return null;
  return `No se puede recuperar ${copy.meta.projectId} porque su copia no cumple las reglas de la app: ${messages.join(' ')} La copia publicada queda como estaba.`;
}

/**
 * Subcarpeta propia (T021) en la que `author` publicó sus copias, leída de la carpeta del equipo (T032): `''` si
 * publicaba en la raíz. `null` si no se puede saber: no hay copias suyas, están en más de un sitio, en un sitio que
 * no es una subcarpeta de T021 (p. ej. anidada), o hay algo que no se pudo leer (una copia ilegible puede ser suya y
 * estar en otro sitio: elegir mal deja copias fantasma al reasignar un ID). Ante la duda no se adivina: quien llama
 * pide elegirla.
 */
export function findOwnSubfolder(folder: string, author: string): string | null {
  const root = path.resolve(folder);
  const content = readTeamFolder(root, { module: COPY_MODULE, schemas: COPY_SCHEMAS });
  if (content.problems.length > 0) return null;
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
