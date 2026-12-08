// «Hoy» local único (D-12, plan pmo-cronograma §4.6): la fecha local del equipo, `AAAA-MM-DD`. La usan el proceso
// principal (`createApp`) y la interfaz (`todayIso`), para que de 18:00 a 24:00 en UTC−6 no difieran.

const two = (n: number): string => String(n).padStart(2, '0');

/** La fecha local de `at` como `AAAA-MM-DD` (no la UTC: de noche en Honduras UTC ya es mañana). */
export function localDay(at: Date): string {
  return `${String(at.getFullYear())}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
}
