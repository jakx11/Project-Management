import type { Rating } from '../domain/types';
import type { CellValue } from '../export/read';

// Tipos esperados de cada celda al leer un libro PULSE (formato de lectura §4). Todo valor de un libro es entrada
// no confiable: aquí nunca se evalúa nada, un texto sigue siendo texto y lo que no cumple el tipo sale como
// «inesperado» (`null` más un problema), que el lector agrupa en un aviso.

/** Una celda con error de Excel (`#N/A`, `#DIV/0!`…): no es un valor, y se avisa. */
export const ERROR_CELL: unique symbol = Symbol('celda con error');
export type Raw = CellValue | typeof ERROR_CELL;

export type Problem = 'unexpected' | 'unknown' | 'truncated';
export interface Parsed<T> {
  value: T | null;
  problem?: Problem;
}

/** Longitud máxima de un texto de celda (tope del formato de lectura §1). */
export const MAX_TEXT_LENGTH = 5000;
const MAX_USD = 1_000_000_000_000;
const SERIAL_MIN = 20_000;
const SERIAL_MAX = 90_000;
const FIRST_YEAR = 1900;
const LAST_YEAR = 2999;
const DAY_MS = 86_400_000;
const EXCEL_EPOCH = Date.UTC(1899, 11, 30);

const ok = <T>(value: T): Parsed<T> => ({ value });
const empty = <T>(): Parsed<T> => ({ value: null });
const bad = <T>(problem: Problem = 'unexpected'): Parsed<T> => ({ value: null, problem });

/** Clave tolerante: sin tildes, en minúsculas y sin nada que no sea letra o dígito (como `norm` del original). */
export const tolerantKey = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');

/** La celda no trae nada: vacía, o texto en blanco. Un error de Excel **no** está vacío. */
export const isBlank = (raw: Raw): boolean => raw === null || (typeof raw === 'string' && raw.trim() === '');

export function parseText(raw: Raw): Parsed<string> {
  if (isBlank(raw)) return empty();
  if (raw === ERROR_CELL || raw instanceof Date || (typeof raw === 'number' && !Number.isFinite(raw)))
    return bad();
  const text = String(raw).trim();
  if (text.length > MAX_TEXT_LENGTH) return { value: text.slice(0, MAX_TEXT_LENGTH), problem: 'truncated' };
  return ok(text);
}

/** Entero de 1 a 5, también `3.0` y el texto «3». */
export function parseRating(raw: Raw): Parsed<Exclude<Rating, null>> {
  if (isBlank(raw)) return empty();
  let n: number;
  if (typeof raw === 'number') n = raw;
  else if (typeof raw === 'string' && /^\s*[1-5](\.0+)?\s*$/.test(raw)) n = Number(raw);
  else return bad();
  return Number.isInteger(n) && n >= 1 && n <= 5 ? ok(n as Exclude<Rating, null>) : bad();
}

/** Número de un texto como «$1,250.50»: sin `$`, comas ni espacios, y solo dígitos con punto decimal opcional. */
function numericText(text: string, allowNegative: boolean): number | null {
  const stripped = text.replace(/[$,\s]/g, '');
  const pattern = allowNegative ? /^-?\d+(\.\d+)?$/ : /^\d+(\.\d+)?$/;
  return pattern.test(stripped) ? Number(stripped) : null;
}

function numeric(raw: Raw, allowNegative: boolean): number | null | 'bad' {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 'bad';
  if (typeof raw === 'string') return numericText(raw, allowNegative) ?? 'bad';
  return 'bad';
}

export function parseUsd(raw: Raw): Parsed<number> {
  if (isBlank(raw)) return empty();
  const n = numeric(raw, false);
  return n === 'bad' || n === null || n < 0 || n > MAX_USD ? bad() : ok(n);
}

export function parseNumber(raw: Raw): Parsed<number> {
  if (isBlank(raw)) return empty();
  const n = numeric(raw, true);
  return n === 'bad' || n === null ? bad() : ok(n);
}

const round9 = (n: number): number => Math.round(n * 1e9) / 1e9;

/**
 * % avance a 0-100. Con valor ≤ 1 es fracción (0,3 = 30 %), con 1 < valor ≤ 100 son puntos; un texto que termina
 * en «%» siempre son puntos. El valor exacto 1 se lee como 100 %.
 */
export function parsePercent(raw: Raw): Parsed<number> {
  if (isBlank(raw)) return empty();
  if (typeof raw === 'string' && raw.trim().endsWith('%')) {
    const points = numericText(raw.trim().slice(0, -1), false);
    return points === null || points > 100 ? bad() : ok(points);
  }
  const n = numeric(raw, true);
  if (n === 'bad' || n === null || n < 0 || n > 100) return bad();
  return ok(n <= 1 ? round9(n * 100) : n);
}

/** % leído del libro del cronograma: `clamped` si pasaba de 100 y entra con 100; `bad` si no se pudo usar. */
export interface ParsedPercentCell {
  value: number | null;
  mark?: 'clamped' | 'bad';
}

/**
 * % avance del libro del cronograma (formato-libro-cronograma §4, C-3): con formato de porcentaje en la celda el
 * número es fracción (0,5 = 50 %; 1,2 = 120 %); sin formato, la regla de `parsePercent` (≤ 1 es fracción, si no
 * puntos); un texto que termina en «%» son puntos. Más de 100 entra con 100 (`clamped`); negativo o no numérico
 * queda vacío (`bad`).
 */
export function parsePercentCell(raw: Raw, percentFormatted: boolean): ParsedPercentCell {
  if (isBlank(raw)) return { value: null };
  const pct = percentPoints(raw, percentFormatted);
  if (pct === null || pct < 0) return { value: null, mark: 'bad' };
  return pct > 100 ? { value: 100, mark: 'clamped' } : { value: pct };
}

/**
 * Puntos de % (0 a más de 100) de una celda no vacía del libro del cronograma, sin recortar, o `null` si no son
 * un número. Un texto con «%» admite coma decimal es-ES («50,5 %»): una sola coma con dígitos a los dos lados es
 * el decimal, no un separador de miles.
 */
export function percentPoints(raw: Raw, percentFormatted: boolean): number | null {
  if (typeof raw === 'string' && raw.trim().endsWith('%')) {
    const body = raw.trim().slice(0, -1).trim();
    const decimalComma = /^\d+,\d+$/.test(body) ? body.replace(',', '.') : body;
    return numericText(decimalComma, false);
  }
  // Texto «50,5» sin «%»: la coma con dígitos a los dos lados es el decimal es-ES (no un separador de miles).
  const source = typeof raw === 'string' && /^\d+,\d+$/.test(raw.trim()) ? raw.trim().replace(',', '.') : raw;
  const n = numeric(source, true);
  return n === 'bad' || n === null ? null : percentFormatted || n <= 1 ? round9(n * 100) : n;
}

const iso = (y: number, m: number, d: number): string =>
  `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/** La fecha como `AAAA-MM-DD` si existe en el calendario y su año es razonable; si no, `null`. */
function calendarDay(y: number, m: number, d: number): string | null {
  if (y < FIRST_YEAR || y > LAST_YEAR) return null;
  const probe = new Date(Date.UTC(y, m - 1, d));
  const valid = probe.getUTCFullYear() === y && probe.getUTCMonth() === m - 1 && probe.getUTCDate() === d;
  return valid ? iso(y, m, d) : null;
}

const fromDate = (date: Date): string | null =>
  Number.isNaN(date.getTime())
    ? null
    : calendarDay(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());

/** Fecha: valor de fecha, número de serie de 20 000 a 90 000, `aaaa-mm-dd` o `dd/mm/aaaa` (día primero). */
export function parseDate(raw: Raw): Parsed<string> {
  if (isBlank(raw)) return empty();
  let day: string | null = null;
  if (raw instanceof Date) day = fromDate(raw);
  else if (typeof raw === 'number') {
    if (Number.isFinite(raw) && raw >= SERIAL_MIN && raw <= SERIAL_MAX) {
      day = fromDate(new Date(EXCEL_EPOCH + Math.floor(raw) * DAY_MS));
    }
  } else if (typeof raw === 'string') {
    const text = raw.trim();
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/.exec(text);
    const dmyMatch = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text);
    if (isoMatch) day = calendarDay(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
    else if (dmyMatch) day = calendarDay(Number(dmyMatch[3]), Number(dmyMatch[2]), Number(dmyMatch[1]));
  }
  return day === null ? bad() : ok(day);
}

/** Lista cerrada: se compara por clave tolerante y devuelve el texto canónico de la lista. */
export function matchList<T extends string>(raw: Raw, vocabulary: readonly T[]): Parsed<T> {
  if (isBlank(raw)) return empty();
  if (raw === ERROR_CELL || raw instanceof Date) return bad();
  const key = tolerantKey(String(raw));
  const found = vocabulary.find((candidate) => tolerantKey(candidate) === key);
  return found === undefined ? bad('unknown') : ok(found);
}
