import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import type { ZodType } from 'zod';

// Lector de la carpeta del equipo (T012). Las copias publicadas son entrada no confiable (constitución 11,
// 17): cada archivo se valida y lo que no sirve sale en `problems` con su motivo en español, nunca se ignora
// en silencio. El lector es genérico: el esquema de cada versión lo da el módulo dueño de las copias.

export interface TeamFolderProblem {
  file: string;
  reason: string;
}

export interface FoundCopy<T> {
  file: string;
  copy: T;
}

export interface TeamFolderContent<T> {
  copies: FoundCopy<T>[];
  problems: TeamFolderProblem[];
}

export interface ReadTeamFolderOptions<T> {
  /** Nombre de la carpeta de copias y valor esperado de `meta.module` (p. ej. `pmo-proyecto`). */
  module: string;
  /** Esquema de cada versión de formato que esta app entiende. */
  schemas: Readonly<Record<number, ZodType<T>>>;
}

export interface TeamFolderIo {
  /** Lee el archivo como texto; lanza un error con `code` si no puede. */
  readText(file: string): string;
}

/** Tope de tamaño: una copia v1 real pesa decenas de KB. */
export const MAX_COPY_BYTES = 5 * 1024 * 1024;

const REASONS = {
  folderMissing: 'La carpeta del equipo no está disponible.',
  invalidJson: 'El archivo no es un JSON válido.',
  noMeta: 'No tiene la sección «meta» con módulo y versión.',
  notDownloaded:
    'El archivo no está descargado en este equipo o no se pudo leer. Ábrelo en el Explorador para que OneDrive lo descargue.',
  noPermission: 'No hay permiso para leer el archivo.',
  tooBig: 'El archivo es demasiado grande para ser una copia publicada (más de 5 MB).',
  folderUnreadable: 'No se pudo leer esta carpeta.',
  link: 'Es un acceso directo o enlace; no se sigue. Copia los archivos a una carpeta real.',
} as const;

class TooBigError extends Error {
  readonly code = 'ETOOBIG';
}

const defaultIo: TeamFolderIo = {
  readText(file) {
    if (statSync(file).size > MAX_COPY_BYTES) throw new TooBigError(file);
    return readFileSync(file, 'utf8');
  },
};

/**
 * Recorre `root` y sus subcarpetas; lee cada `<module>/*.json`. No sigue enlaces simbólicos (evita ciclos).
 * Nunca lanza: una carpeta inexistente o ilegible es un problema más.
 */
export function readTeamFolder<T>(
  root: string,
  options: ReadTeamFolderOptions<T>,
  io: TeamFolderIo = defaultIo,
): TeamFolderContent<T> {
  const copies: FoundCopy<T>[] = [];
  const problems: TeamFolderProblem[] = [];

  if (!isDirectory(root)) {
    return { copies, problems: [{ file: root, reason: REASONS.folderMissing }] };
  }

  for (const file of findCopyFiles(root, options.module, problems)) {
    const outcome = readCopy(file, options, io);
    if ('reason' in outcome) problems.push({ file, reason: outcome.reason });
    else copies.push({ file, copy: outcome.copy });
  }

  copies.sort((a, b) => compare(a.file, b.file));
  problems.sort((a, b) => compare(a.file, b.file));
  return { copies, problems };
}

function isDirectory(dir: string): boolean {
  try {
    return statSync(dir).isDirectory();
  } catch {
    return false;
  }
}

function findCopyFiles(root: string, module: string, problems: TeamFolderProblem[]): string[] {
  const found: string[] = [];
  const pending = [root];
  while (pending.length > 0) {
    const dir = pending.pop() as string;
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      problems.push({ file: dir, reason: REASONS.folderUnreadable });
      continue;
    }
    // Windows no distingue mayúsculas en los nombres de carpeta.
    const isCopyFolder = path.basename(dir).toLowerCase() === module.toLowerCase();
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) {
        // No se siguen (evita ciclos), pero tampoco se ignoran en silencio.
        problems.push({ file: full, reason: REASONS.link });
      } else if (entry.isDirectory()) pending.push(full);
      else if (isCopyFolder && entry.isFile() && entry.name.toLowerCase().endsWith('.json')) found.push(full);
    }
  }
  return found;
}

function readCopy<T>(
  file: string,
  options: ReadTeamFolderOptions<T>,
  io: TeamFolderIo,
): { copy: T } | { reason: string } {
  let text: string;
  try {
    text = io.readText(file);
  } catch (error) {
    return { reason: readErrorReason(error) };
  }
  return parseCopyText(text, file, options);
}

/**
 * Valida el texto de una copia ya leída (JSON, `meta`, versión, esquema y nombre = ID). Lo usa también el Portafolio
 * (T108), que lee los archivos por su cuenta para poder guardarlos en caché.
 */
export function parseCopyText<T>(
  text: string,
  file: string,
  options: ReadTeamFolderOptions<T>,
): { copy: T } | { reason: string } {
  let json: unknown;
  try {
    // Un archivo guardado con BOM (Bloc de notas, Out-File) sigue siendo un JSON válido.
    json = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
  } catch {
    return { reason: REASONS.invalidJson };
  }

  const meta = isRecord(json) && isRecord(json.meta) ? json.meta : null;
  if (meta === null || !('module' in meta) || !('schemaVersion' in meta)) return { reason: REASONS.noMeta };

  if (meta.module !== options.module) {
    return { reason: `Es una copia de otro módulo (${String(meta.module)}), no de ${options.module}.` };
  }

  const version = meta.schemaVersion;
  const schema =
    typeof version === 'number' && Number.isInteger(version) ? options.schemas[version] : undefined;
  if (schema === undefined) {
    return {
      reason: `Versión de formato desconocida (${String(version)}). Esta app entiende ${knownVersions(options)}. Actualiza la app.`,
    };
  }

  let parsed;
  try {
    parsed = schema.safeParse(json);
  } catch {
    return { reason: `Los datos no cumplen el formato de la versión ${String(version)}.` };
  }
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue === undefined || issue.path.length === 0 ? 'raíz' : issue.path.map(String).join('.');
    return {
      reason: `Los datos no cumplen el formato de la versión ${String(version)}: el campo «${field}» no es válido.`,
    };
  }

  const projectId = meta.projectId;
  const expectedName = `${String(projectId)}.json`;
  if (path.basename(file) !== expectedName) {
    return {
      reason: `El nombre del archivo (${path.basename(file)}) no coincide con el ID del proyecto (${String(projectId)}).`,
    };
  }

  return { copy: parsed.data };
}

/** Motivo en español de un fallo al leer el archivo (`code` del error de Node o `ETOOBIG`). */
export function readErrorReason(error: unknown): string {
  const code = isRecord(error) ? error.code : undefined;
  if (code === 'ETOOBIG') return REASONS.tooBig;
  if (code === 'EACCES' || code === 'EPERM') return REASONS.noPermission;
  return REASONS.notDownloaded;
}

function knownVersions<T>(options: ReadTeamFolderOptions<T>): string {
  const versions = Object.keys(options.schemas)
    .map(Number)
    .sort((a, b) => a - b);
  return versions.length === 1 ? `la versión ${String(versions[0])}` : `las versiones ${versions.join(', ')}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
