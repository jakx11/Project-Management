import { shortDate } from './portfolio-tab-format';

// Cuentas de presentación de la pestaña Hitos y beneficios: posición en el eje del calendario y marcas de mes.
// Las reglas (vencido, ventana de 30 días, eje) las dan los agregados; aquí solo se convierte fecha en posición.

const DAY_MS = 86_400_000;
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const dayOf = (iso: string): number => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / DAY_MS;

export interface Range {
  from: string;
  to: string;
}

/** Posición (0 a 100) de una fecha en el eje; fuera del eje se acota. */
export function percentAt(date: string, range: Range): number {
  const span = dayOf(range.to) - dayOf(range.from);
  if (span <= 0) return 0;
  return Math.min(100, Math.max(0, ((dayOf(date) - dayOf(range.from)) / span) * 100));
}

export const cssPercent = (value: number): string => `${value.toFixed(2)}%`;

export interface MonthTick {
  iso: string;
  left: number;
  label: string;
  /** El año se rotula en enero y en la primera marca. */
  year: string | null;
}

/** Primer día de cada mes dentro del eje. */
export function monthTicks(range: Range): MonthTick[] {
  const ticks: MonthTick[] = [];
  const start = new Date(`${range.from.slice(0, 10)}T00:00:00Z`);
  let y = start.getUTCFullYear();
  let m = start.getUTCMonth();
  for (;;) {
    const iso = `${String(y)}-${String(m + 1).padStart(2, '0')}-01`;
    if (iso > range.to) break;
    if (iso >= range.from) {
      ticks.push({
        iso,
        left: percentAt(iso, range),
        label: MONTHS[m] ?? '',
        year: m === 0 || ticks.length === 0 ? String(y) : null,
      });
    }
    m += 1;
    if (m > 11) {
      m = 0;
      y += 1;
    }
  }
  return ticks;
}

/** «6 dic 2026». */
export const longDate = (iso: string): string => `${shortDate(iso)} ${iso.slice(0, 4)}`;
