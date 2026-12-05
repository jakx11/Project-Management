/** Número con coma decimal y punto de miles, como pide el spec (`3,37`, `420.000`). */
export function formatDecimal(value: number, decimals: number): string {
  const [int = '0', frac] = Math.abs(value).toFixed(decimals).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sign = value < 0 && Number(value.toFixed(decimals)) !== 0 ? '-' : '';
  return frac === undefined ? `${sign}${grouped}` : `${sign}${grouped},${frac}`;
}
