import type { Classification } from './classify';
import type { Level, TeamParams } from './types';

/** Lo que el proyecto guardó la última vez que se calculó (instantánea, T014). */
export interface LevelSnapshot {
  paramsUsed: TeamParams;
  lastLevel: Level | null;
  weightedScore: number | null;
}

/**
 * Aviso de CA-27. Quien llama (T014) lo pide solo cuando los parámetros del equipo difieren de `paramsUsed`;
 * aquí se compara el nivel guardado con el recién calculado.
 */
export function levelChangeNotice(previous: LevelSnapshot, current: Classification): string | null {
  if (previous.lastLevel === null) return null;
  const now = current.kind === 'classified' ? current.level : 'Sin clasificar';
  if (now === previous.lastLevel) return null;
  return `El nivel pasó de ${previous.lastLevel} a ${now} por cambio de parámetros`;
}
