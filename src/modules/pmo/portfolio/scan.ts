import type { Dirent } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';

// Escáner de la carpeta del equipo para el Portafolio (T107; plan §2 `scan`, constitución 4c y 17).
// Solo lista candidatos: no abre ni interpreta su contenido. Solo lectura. Nunca lanza: lo que no se puede
// listar sale en `problems` con su motivo en español y sin ruta técnica (página formato-lectura §1 y §10.1).

export interface ScanCandidate {
  path: string;
  kind: 'xlsx' | 'json';
  mtimeMs: number;
  size: number;
}

export interface ScanProblem {
  /** Ruta relativa a la carpeta del equipo, con «/» (Q8): sin ruta técnica de la máquina. */
  file: string;
  reason: string;
}

export interface ScanResult {
  candidates: ScanCandidate[];
  problems: ScanProblem[];
}

/** Acceso al disco, inyectable para probar fallos que el sistema de archivos real no deja provocar. */
export interface ScanIo {
  readdir(dir: string): Promise<Dirent[]>;
  stat(file: string): Promise<{ size: number; mtimeMs: number; isDirectory(): boolean }>;
}

const defaultIo: ScanIo = {
  readdir: (dir) => readdir(dir, { withFileTypes: true }),
  stat: (file) => stat(file),
};

/** Niveles de subcarpetas bajo la raíz que se recorren (la raíz es el nivel 0). */
export const MAX_DEPTH = 4;

const PRIORITY_FOLDER = 'herramienta de proyectos';
const COPY_FOLDER = 'pmo-proyecto';

const REASONS = {
  notDownloaded:
    'El archivo no está descargado en este equipo o no se pudo leer. Ábrelo en el Explorador para que OneDrive lo descargue.',
  noPermission: 'No hay permiso para leer el archivo.',
  folderUnreadable: 'No se pudo leer esta carpeta.',
  link: 'Es un acceso directo o enlace; no se sigue. Copia los archivos a una carpeta real.',
  tooDeep: `Está a más de ${String(MAX_DEPTH)} carpetas de profundidad: muévelo más arriba.`,
  xlsm: 'Este formato (.xlsm, con macros) no se admite. Guarda el libro como .xlsx.',
  xls: 'Este formato (.xls, Excel antiguo) no se admite. Guarda el libro como .xlsx.',
} as const;

interface Found {
  candidate: ScanCandidate;
  rel: string;
  priority: boolean;
}

/**
 * Recorre `root` hasta 4 niveles y devuelve los `.xlsx` y las copias `.json` de `pmo-proyecto/`.
 * Orden determinista: primero lo de «Herramienta de Proyectos», luego el resto, cada grupo por ruta relativa.
 * Una carpeta inexistente o vacía no es un error (el llamador distingue «sin carpeta» antes).
 */
export async function scanTeamFolder(root: string, io: ScanIo = defaultIo): Promise<ScanResult> {
  const found: Found[] = [];
  const problems: ScanProblem[] = [];

  try {
    if (!(await io.stat(root)).isDirectory()) return { candidates: [], problems };
  } catch {
    return { candidates: [], problems };
  }

  await walk(root, [], io, found, problems);

  found.sort((a, b) => Number(b.priority) - Number(a.priority) || compare(a.rel, b.rel));
  problems.sort((a, b) => compare(a.file, b.file));
  return { candidates: found.map((f) => f.candidate), problems };
}

async function walk(
  root: string,
  segments: string[],
  io: ScanIo,
  found: Found[],
  problems: ScanProblem[],
): Promise<void> {
  const dir = path.join(root, ...segments);
  let entries: Dirent[];
  try {
    entries = await io.readdir(dir);
  } catch {
    problems.push({
      file: segments.length === 0 ? path.basename(root) : relative(segments),
      reason: REASONS.folderUnreadable,
    });
    return;
  }

  // Windows no distingue mayúsculas en los nombres de carpeta.
  const folders = segments.map((s) => s.toLowerCase());
  const priority = folders.includes(PRIORITY_FOLDER);
  const inCopyFolder = folders[folders.length - 1] === COPY_FOLDER;

  for (const entry of entries) {
    const name = entry.name;
    const rel = relative([...segments, name]);
    if (name.startsWith('~$')) continue; // temporal de Excel
    if (entry.isSymbolicLink()) {
      if (!name.startsWith('.') && !name.startsWith('_')) problems.push({ file: rel, reason: REASONS.link });
    } else if (entry.isDirectory()) {
      if (name.startsWith('.') || name.startsWith('_')) continue;
      if (segments.length < MAX_DEPTH) await walk(root, [...segments, name], io, found, problems);
      else await probeTooDeep(root, [...segments, name], io, problems);
    } else if (entry.isFile()) {
      await visitFile(path.join(dir, name), rel, name, { priority, inCopyFolder }, io, found, problems);
    }
  }
}

/**
 * Carpeta justo por debajo del límite: no se lee nada de ella, pero se avisa de los libros (.xlsx) y las copias
 * (.json de `pmo-proyecto/`) que contiene para que el usuario sepa que hay que moverlos. No desciende más:
 * lo que esté dos o más niveles por debajo del límite no se detecta.
 */
async function probeTooDeep(
  root: string,
  segments: string[],
  io: ScanIo,
  problems: ScanProblem[],
): Promise<void> {
  let entries: Dirent[];
  try {
    entries = await io.readdir(path.join(root, ...segments));
  } catch {
    return; // no se pudo mirar: sigue sin leerse, y no se inventa un aviso
  }
  const inCopyFolder = segments[segments.length - 1]?.toLowerCase() === COPY_FOLDER;
  for (const entry of entries) {
    const name = entry.name;
    if (name.startsWith('~$') || !entry.isFile()) continue;
    const ext = path.extname(name).toLowerCase();
    if (ext === '.xlsx' || (ext === '.json' && inCopyFolder)) {
      problems.push({ file: relative([...segments, name]), reason: REASONS.tooDeep });
    }
  }
}

async function visitFile(
  full: string,
  rel: string,
  name: string,
  where: { priority: boolean; inCopyFolder: boolean },
  io: ScanIo,
  found: Found[],
  problems: ScanProblem[],
): Promise<void> {
  const ext = path.extname(name).toLowerCase();
  let kind: ScanCandidate['kind'];
  if (ext === '.xlsx') kind = 'xlsx';
  else if (ext === '.json') {
    if (!where.inCopyFolder) return; // JSON ajeno suelto: no es una copia publicada
    kind = 'json';
  } else if (ext === '.xlsm') {
    problems.push({ file: rel, reason: REASONS.xlsm });
    return;
  } else if (ext === '.xls') {
    problems.push({ file: rel, reason: REASONS.xls });
    return;
  } else {
    if (where.priority && ext !== '') {
      problems.push({
        file: rel,
        reason: `Solo se leen libros .xlsx; la extensión «${path.extname(name)}» no se admite.`,
      });
    }
    return;
  }

  try {
    const info = await io.stat(full);
    found.push({
      candidate: { path: full, kind, mtimeMs: info.mtimeMs, size: info.size },
      rel,
      priority: where.priority,
    });
  } catch (error) {
    problems.push({ file: rel, reason: statErrorReason(error) });
  }
}

function statErrorReason(error: unknown): string {
  const code = typeof error === 'object' && error !== null ? (error as { code?: unknown }).code : undefined;
  return code === 'EACCES' || code === 'EPERM' ? REASONS.noPermission : REASONS.notDownloaded;
}

function relative(segments: string[]): string {
  return segments.join('/');
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
