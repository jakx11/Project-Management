import type { Tone } from '../../../../renderer/ui/Pill';
import type { RaidStatus, RiskLevel } from '../../domain/risk';
import type { RiskCell, RiskItem, Scale } from '../../portfolio/aggregate-types';

// Lo común de la pestaña Riesgos (T121): tonos de nivel y estado, clave estable de cada elemento y texto de la
// leyenda. Los umbrales no se repiten aquí: salen de las zonas que el dominio ya puso en cada celda de la matriz.

export const LEVEL_TONE: Record<RiskLevel, Tone> = { Alto: 'crit', Medio: 'warn', Bajo: 'good' };
export const STATUS_TONE: Record<RaidStatus, Tone> = {
  Abierto: 'neutral',
  'En mitigación': 'warn',
  Cerrado: 'good',
  Materializado: 'crit',
};

export const LEVELS: readonly RiskLevel[] = ['Alto', 'Medio', 'Bajo'];

export interface CellRef {
  probability: Scale;
  impact: Scale;
}

/** Clave estable entre renders: proyecto, ID y, si el ID se repite o falta, el orden de aparición. */
export function itemKeys(items: RiskItem[]): Map<RiskItem, string> {
  const seen = new Map<string, number>();
  const keys = new Map<RiskItem, string>();
  for (const item of items) {
    const base = `${item.projectKey}/${item.itemId ?? ''}`;
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    keys.set(item, `${base}/${String(n)}`);
  }
  return keys;
}

export const itemLabel = (item: RiskItem): string => item.itemId ?? 'Sin ID';

const scoresOf = (cells: RiskCell[], zone: RiskLevel): number[] =>
  cells.filter((c) => c.zone === zone).map((c) => c.score);

/** «puntaje 15 o más», «de 7 a 14», «menos de 7»: deducidos de la zona de cada celda, no escritos aparte. */
export function zoneLegend(cells: RiskCell[]): Record<RiskLevel, string> {
  const highFrom = Math.min(...scoresOf(cells, 'Alto'));
  const mediumFrom = Math.max(...scoresOf(cells, 'Bajo')) + 1;
  return {
    Alto: `puntaje ${String(highFrom)} o más`,
    Medio: `de ${String(mediumFrom)} a ${String(highFrom - 1)}`,
    Bajo: `menos de ${String(mediumFrom)}`,
  };
}
