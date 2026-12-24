/** Cifra con coma decimal y a lo sumo un decimal: `12,5`. */
export const formatDecimalEs = (n: number): string => n.toLocaleString('es-ES', { maximumFractionDigits: 1 });

/** Número como se escribe en pantalla: `1.250,5`. */
export const esNumber = (n: number): string =>
  n.toLocaleString('es-ES', { useGrouping: 'always', maximumFractionDigits: 2 });

/** `1.250,5` → 1250.5; vacío → `null`; mal escrito → `NaN`. */
export function parseEsNumber(text: string): number | null {
  const clean = text.trim();
  if (clean === '') return null;
  if (!/^\d{1,3}(\.\d{3})*(,\d+)?$|^\d+(,\d+)?$/.test(clean)) return Number.NaN;
  return Number(clean.replace(/\./g, '').replace(',', '.'));
}

/** Texto de un campo → dato del documento: vacío es «sin dato». */
export const orNull = (value: string): string | null => (value === '' ? null : value);
