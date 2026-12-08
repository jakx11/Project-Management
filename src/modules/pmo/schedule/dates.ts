import type { IsoDay } from './types';

// Aritmética de días ISO (`AAAA-MM-DD`) del cronograma (plan pmo-cronograma §3.1). Pura: sin reloj y con aritmética
// UTC, así que da lo mismo en cualquier zona horaria y no la afectan los cambios de horario.

const DAY_MS = 86_400_000;

/** Medianoche UTC del día, en milisegundos. `setUTCFullYear` y no `Date.UTC`, que lleva los años 0–99 a 1900–1999. */
function utcOf(day: IsoDay): number {
  const y = Number(day.slice(0, 4));
  const m = Number(day.slice(5, 7));
  const d = Number(day.slice(8, 10));
  const date = new Date(0);
  date.setUTCFullYear(y, m - 1, d);
  return date.getTime();
}

/** `b − a` en días de calendario (positivo si `b` es posterior). */
export function daysBetween(a: IsoDay, b: IsoDay): number {
  return Math.round((utcOf(b) - utcOf(a)) / DAY_MS);
}

/** El día `n` días después de `a` (`n` negativo va hacia atrás). */
export function addDays(a: IsoDay, n: number): IsoDay {
  return new Date(utcOf(a) + n * DAY_MS).toISOString().slice(0, 10);
}
