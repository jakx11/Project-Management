import { localDay } from '../../shared/day';
import { formatDecimal } from '../../modules/pmo/domain/format';

// Formato en pantalla (plan §0): miles con punto, decimales con coma, fechas ISO en tablas.

export const fmtInt = (n: number): string => formatDecimal(n, 0);
export const fmt1 = (n: number): string => formatDecimal(n, 1);
export const fmt2 = (n: number): string => formatDecimal(n, 2);

/** Texto de un campo numérico de la pantalla (`420.000`, `31,5`) → número, o `null` si está vacío; `NaN` si no es válido. */
export function parseNumber(text: string): number | null {
  const clean = text.trim();
  if (clean === '') return null;
  if (!/^-?\d{1,3}(\.\d{3})*(,\d+)?$|^-?\d+(,\d+)?$/.test(clean)) return Number.NaN;
  return Number(clean.replace(/\./g, '').replace(',', '.'));
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** `2026-12-15` → `15 dic 2026`. */
export function longDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${String(Number(d))} ${MONTHS[Number(m) - 1] ?? ''} ${y ?? ''}`;
}

const two = (n: number): string => String(n).padStart(2, '0');

/** Días enteros de `from` a `to` (ISO `AAAA-MM-DD`). */
export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** Hoy en fecha local (no UTC: de noche en Colombia UTC ya es mañana); el mismo «hoy» que el principal (D-12). */
export function todayIso(now: Date = new Date()): string {
  return localDay(now);
}

/** Instante ISO → `hoy 14:32` si es de hoy, si no `2026-12-02 14:32` (hora local). */
export function when(iso: string, now: Date = new Date()): string {
  const at = new Date(iso);
  const day = `${String(at.getFullYear())}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
  const today = `${String(now.getFullYear())}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  const clock = `${two(at.getHours())}:${two(at.getMinutes())}`;
  return day === today ? `hoy ${clock}` : `${day} ${clock}`;
}
