import type { ProjectRow } from '../../portfolio/aggregate-types';

// Columnas nuevas de la tabla del Tablero (rediseño «sala de control»). Solo dan forma a lo que ya trae la fila.

/** Lo ejecutado menos el avance, en puntos con un decimal; `null` si falta alguno (nunca un 0 falso). */
export function gapPoints(row: ProjectRow): number | null {
  if (row.progressPct === null || row.executedPct === null) return null;
  return Math.round((row.executedPct - row.progressPct) * 10) / 10;
}

export type RouteMark = 'on' | 'cur' | 'off';

/** Recorrido de 7 marcas: aprobados, el punto actual y los que faltan. `null` en una planta (no tiene matriz de PC). */
export function routeMarks(row: ProjectRow): RouteMark[] | null {
  if (row.isPlant) return null;
  const { kind, approvedCount } = row.nextControlPoint;
  return Array.from({ length: 7 }, (_, i) =>
    kind === 'allApproved' || i < approvedCount
      ? 'on'
      : kind === 'next' && i === approvedCount
        ? 'cur'
        : 'off',
  );
}
