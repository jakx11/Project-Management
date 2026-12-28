import type { Filters } from '../portfolio/aggregate-types';

/** Los filtros activos del Tablero, para el encabezado de un reporte. */
export function boardFiltersText(filters: Filters, includeClosed: boolean): (string | null)[] {
  return [
    filters.file === null ? null : `Archivo: ${filters.file}`,
    filters.manager === null ? null : `Gerente: ${filters.manager}`,
    filters.projectType === null ? null : `Tipo: ${filters.projectType}`,
    filters.level === null ? null : `Gobierno: ${filters.level}`,
    filters.health === null ? null : `Salud: ${filters.health}`,
    includeClosed ? 'con proyectos cerrados' : null,
  ];
}
