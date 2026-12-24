/** Cifra con coma decimal y a lo sumo un decimal: `12,5`. */
export const formatDecimalEs = (n: number): string => n.toLocaleString('es-ES', { maximumFractionDigits: 1 });
