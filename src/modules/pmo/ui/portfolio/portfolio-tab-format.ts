// Formato de cifras y fechas de la pestaña Portafolio (como el boceto aprobado: miles con punto, decimales con coma).

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** Número con `digits` decimales, miles con punto y coma decimal. */
export function dec(value: number, digits = 1): string {
  const [int = '0', frac] = Math.abs(value).toFixed(digits).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${value < 0 ? '-' : ''}${grouped}${frac === undefined ? '' : `,${frac}`}`;
}

/** Millones de dólares: «0,30 M». */
export const musd = (value: number): string => `${dec(value / 1e6, 2)} M`;

/** `2026-12-06` a «6 dic». */
export function shortDate(iso: string): string {
  const month = MONTHS[Number(iso.slice(5, 7)) - 1] ?? '';
  return `${String(Number(iso.slice(8, 10)))} ${month}`;
}

export const plural = (n: number, one: string, many: string): string =>
  `${String(n)} ${n === 1 ? one : many}`;

/** Días desde el corte: 0 «hoy», positivo «en 3 d», negativo «hace 5 d». */
export const relativeDays = (n: number): string =>
  n === 0 ? 'hoy' : n > 0 ? `en ${String(n)} d` : `hace ${String(-n)} d`;

/** El dominio nombra el Punto de Control con su número («PC1 Listo para el kickoff»): quita el prefijo para no repetirlo. */
export const pcTitle = (name: string): string => name.replace(/^PC\d+\s*/, '');
