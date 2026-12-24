import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  MAX_COPY_BYTES,
  parseCopyText,
  readErrorReason,
  type TeamFolderProblem,
} from '../../../shared/team-folder/read';
import type { PlantPort } from '../../../shared/plant/types';
import { COPY_MODULE, createCopySchemas } from '../main/published-copy';
import { mergeProjects } from './merge';
import type { FileInfo, LoadResult, PortfolioProject } from './model';
import { fromPublishedCopy, fromWorkbook, type Normalized } from './normalize';
import { LIMITS, readWorkbook } from './read-workbook';
import { scanTeamFolder, type ScanCandidate, type ScanResult } from './scan';

// Carga del Portafolio en el proceso principal (T108; plan §2 `cache`, §4 «Flujo de carga»).
// Escanea la carpeta del equipo, lee cada candidato (`.xlsx` con `readWorkbook`, `.json` con el lector de copias),
// normaliza, fusiona y arma el `LoadResult`. Solo lectura (constitución 4c).
//
// - Caché por archivo: clave ruta + `mtimeMs` + `size`. Se guarda lo leído con éxito y lo ilegible por contenido
//   (un libro dañado sigue dañado mientras no cambie). NO se guarda un fallo de lectura del disco (OneDrive sin
//   descargar, permiso): al descargarse el archivo conserva fecha y tamaño y debe poder releerse.
// - Carga única en vuelo: una llamada para la misma carpeta mientras otra está en curso espera y comparte su resultado.
// - Memoria acotada: se leen como máximo `READ_CONCURRENCY` (3) archivos a la vez; con el tope de 10 MB por libro
//   son unos 30 MB de bytes en vuelo. Un archivo que ya excede su tope por tamaño ni se abre.
// - Si ningún archivo se pudo leer pero hubo una lectura buena antes, se conserva esa y se añade un aviso.

/** Lectura simultánea máxima de archivos (cota de memoria; documentada arriba). */
export const READ_CONCURRENCY = 3;

const STALE_WARNING = 'No se pudo leer ningún archivo de la carpeta; se muestra la última lectura correcta.';
const XLSX_TOO_BIG = `El archivo es demasiado grande para ser un libro PULSE (más de ${String(LIMITS.bytes / (1024 * 1024))} MB).`;

/** Acceso al disco, inyectable en las pruebas. */
export interface LoaderIo {
  readBytes(file: string): Promise<Uint8Array>;
}

const defaultIo: LoaderIo = { readBytes: (file) => readFile(file) };

type Outcome = { ok: true; normalized: Normalized; fileWarnings: string[] } | { ok: false; reason: string };

interface CacheEntry {
  mtimeMs: number;
  size: number;
  outcome: Outcome;
}

interface RootState {
  cache: Map<string, CacheEntry>;
  inFlight: Promise<LoadResult> | null;
  lastGood: LoadResult | null;
}

/** Lo que recuerda el cargador entre llamadas: caché, carga en vuelo y última lectura buena, por carpeta. */
export interface LoaderState {
  roots: Map<string, RootState>;
}

export const createLoaderState = (): LoaderState => ({ roots: new Map() });

const sharedState = createLoaderState();

export interface LoaderDeps {
  scan?: (root: string) => Promise<ScanResult>;
  io?: LoaderIo;
  /** Por omisión, el estado del proceso; las pruebas pasan uno propio. */
  state?: LoaderState;
  /** El módulo de Plantas Nuevas: sin él, el Levantamiento de una copia no se lee. */
  plant?: PlantPort | undefined;
}

/**
 * Carga el portafolio de la carpeta del equipo. Nunca rechaza por un archivo: lo ilegible va a `problems`.
 * Una carpeta inexistente o vacía da un resultado vacío (AC11). Los objetos devueltos se comparten con la caché:
 * no se deben mutar.
 */
export function loadPortfolio(root: string, deps: LoaderDeps = {}): Promise<LoadResult> {
  const state = deps.state ?? sharedState;
  let entry = state.roots.get(root);
  if (entry === undefined) {
    entry = { cache: new Map(), inFlight: null, lastGood: null };
    state.roots.set(root, entry);
  }
  if (entry.inFlight !== null) return entry.inFlight;

  const rootState = entry;
  const run = doLoad(root, rootState, deps.scan ?? scanTeamFolder, deps.io ?? defaultIo, deps.plant).finally(
    () => {
      rootState.inFlight = null;
    },
  );
  rootState.inFlight = run;
  return run;
}

const relativeOf = (root: string, file: string): string =>
  path.relative(root, file).split(path.sep).join('/');

async function doLoad(
  root: string,
  state: RootState,
  scan: (root: string) => Promise<ScanResult>,
  io: LoaderIo,
  plant: PlantPort | undefined,
): Promise<LoadResult> {
  const scanned = await scan(root);

  // Lo que ya no está en la carpeta sale de la caché.
  const present = new Set(scanned.candidates.map((c) => c.path));
  for (const key of state.cache.keys()) if (!present.has(key)) state.cache.delete(key);

  const outcomes = await mapLimited(scanned.candidates, READ_CONCURRENCY, (c) =>
    readCandidate(root, c, state.cache, io, plant),
  );

  const problems: TeamFolderProblem[] = [...scanned.problems];
  const readable: Extract<Outcome, { ok: true }>[] = [];
  outcomes.forEach((outcome, i) => {
    const candidate = scanned.candidates[i];
    if (candidate === undefined) return;
    if (outcome.ok) readable.push(outcome);
    else problems.push({ file: relativeOf(root, candidate.path), reason: outcome.reason });
  });
  const uniqueProblems = dedupeProblems(problems);

  // Un libro de cronograma no cuenta como lectura válida (decisión del responsable, 2026-12-10): solo una lectura con
  // algún libro o copia de proyectos reemplaza la última buena. Con archivos ilegibles y sin ninguno de proyectos se
  // conserva lo último leído y los dañados siguen listados.
  const hasProjectSource = readable.some((o) => o.normalized.info.kind === 'proyectos');
  if (!hasProjectSource && uniqueProblems.length > 0 && state.lastGood !== null) {
    return {
      ...state.lastGood,
      problems: uniqueProblems,
      warnings: [...state.lastGood.warnings, STALE_WARNING],
    };
  }
  if (readable.length === 0) {
    const nothingThere = scanned.candidates.length === 0 && uniqueProblems.length === 0;
    const empty: LoadResult = { projects: [], files: [], problems: uniqueProblems, warnings: [] };
    state.lastGood = nothingThere ? empty : state.lastGood;
    return empty;
  }

  const files: FileInfo[] = readable.map((o) => o.normalized.info);
  const prefix = (label: string): string => (readable.length > 1 ? `[${label}] ` : '');
  // Cada hecho se cuenta una vez: `warnings` lleva solo los avisos de la lectura de cada archivo (con su etiqueta si hay
  // varios). Los avisos de calidad de un proyecto y los de la fusión (ID repetido) viven solo en `project.warnings`.
  const fileWarnings = readable.flatMap((o) =>
    o.fileWarnings.map((w) => `${prefix(o.normalized.info.label)}${w}`),
  );

  const merged = mergeProjects(readable.flatMap((o) => o.normalized.projects));
  const result: LoadResult = {
    projects: merged.projects,
    files,
    problems: uniqueProblems,
    warnings: fileWarnings,
  };
  // Cronograma + ilegibles y nada de proyectos no es una lectura buena: no pisa la última.
  if (hasProjectSource || uniqueProblems.length === 0) state.lastGood = result;
  return result;
}

/** Lee un candidato, o lo toma de la caché si su ruta, fecha y tamaño no cambiaron. */
async function readCandidate(
  root: string,
  candidate: ScanCandidate,
  cache: Map<string, CacheEntry>,
  io: LoaderIo,
  plant: PlantPort | undefined,
): Promise<Outcome> {
  const cached = cache.get(candidate.path);
  if (cached?.mtimeMs === candidate.mtimeMs && cached.size === candidate.size) return cached.outcome;

  const { outcome, cacheable } = await readFresh(root, candidate, io, plant);
  if (cacheable) cache.set(candidate.path, { mtimeMs: candidate.mtimeMs, size: candidate.size, outcome });
  else cache.delete(candidate.path);
  return outcome;
}

async function readFresh(
  root: string,
  candidate: ScanCandidate,
  io: LoaderIo,
  plant: PlantPort | undefined,
): Promise<{ outcome: Outcome; cacheable: boolean }> {
  const file = relativeOf(root, candidate.path);
  const modifiedAt = new Date(candidate.mtimeMs).toISOString();
  const bad = (reason: string, cacheable: boolean) => ({
    outcome: { ok: false, reason } as const,
    cacheable,
  });

  const limit = candidate.kind === 'xlsx' ? LIMITS.bytes : MAX_COPY_BYTES;
  if (candidate.size > limit) {
    return bad(candidate.kind === 'xlsx' ? XLSX_TOO_BIG : readErrorReason({ code: 'ETOOBIG' }), true);
  }

  try {
    const bytes = await io.readBytes(candidate.path);
    if (candidate.kind === 'xlsx') {
      const read = await readWorkbook(bytes, file);
      if ('unreadable' in read) return bad(read.unreadable, true);
      const normalized = fromWorkbook(read, { file, modifiedAt });
      return { outcome: { ok: true, normalized, fileWarnings: read.warnings }, cacheable: true };
    }
    if (bytes.length > MAX_COPY_BYTES) return bad(readErrorReason({ code: 'ETOOBIG' }), false);
    const parsed = parseCopyText(new TextDecoder('utf-8').decode(bytes), candidate.path, {
      module: COPY_MODULE,
      schemas: createCopySchemas(plant),
    });
    if ('reason' in parsed) return bad(parsed.reason, true);
    return {
      outcome: { ok: true, normalized: fromPublishedCopy(parsed.copy, file, plant), fileWarnings: [] },
      cacheable: true,
    };
  } catch (error) {
    // Fallo del disco (OneDrive, permiso): no se guarda, el siguiente intento vuelve a leer.
    return bad(readErrorReason(error), false);
  }
}

function dedupeProblems(problems: TeamFolderProblem[]): TeamFolderProblem[] {
  const seen = new Set<string>();
  const out: TeamFolderProblem[] = [];
  for (const p of problems) {
    const key = `${p.file}\u0000${p.reason}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
  }
  return out.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
}

/** `map` asíncrono con a lo sumo `limit` tareas a la vez; conserva el orden de la entrada. */
async function mapLimited<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const i = next;
      next += 1;
      results[i] = await fn(items[i] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

export type { PortfolioProject };
