import { weightedPct, weightOf } from './compute';
import { daysBetween } from './dates';
import { leafFlags } from './tree';
import type { IsoDay, ProgressRecord, Task } from './types';

// Historial del avance (spec reportes-gerencia, CR-05; plan D-5). Puro: el día entra como argumento.

/** Las tareas sin subtareas: las que cuentan en los totales. */
export function leavesOf(tasks: readonly Task[]): Task[] {
  const isLeaf = leafFlags(tasks);
  return tasks.filter((_, i) => isLeaf[i]);
}

/**
 * Parte de una tarea que tocaba tener hecha al cierre del día `day`, de 0 a 1: reparte sus días (ambos incluidos)
 * por igual entre su inicio y su fin.
 */
export function fractionAt(start: IsoDay, end: IsoDay, day: IsoDay): number {
  if (day >= end) return 1;
  if (day < start) return 0;
  return (daysBetween(start, day) + 1) / (daysBetween(start, end) + 1);
}

/** Qué par de fechas se usa: la línea base o el plan vigente. */
export type PlanKind = 'baseline' | 'planned';

export const datesOf = (t: Task, kind: PlanKind): [IsoDay, IsoDay] | null => {
  const start = kind === 'baseline' ? t.baselineStart : t.plannedStart;
  const end = kind === 'baseline' ? t.baselineEnd : t.plannedEnd;
  return start === null || end === null ? null : [start, end];
};

/** % planificado al día `day`, pesado por duración; `null` si ninguna tarea tiene las dos fechas. */
export function plannedPctAt(leaves: readonly Task[], day: IsoDay, kind: PlanKind): number | null {
  let num = 0;
  let den = 0;
  for (const t of leaves) {
    const dates = datesOf(t, kind);
    if (dates === null) continue;
    const w = weightOf(t);
    num += w * fractionAt(dates[0], dates[1], day);
    den += w;
  }
  return den === 0 ? null : (num / den) * 100;
}

/** Lo que se registra al guardar el cronograma; `null` sin tareas. */
export function progressRecord(tasks: readonly Task[], day: IsoDay): ProgressRecord | null {
  const leaves = leavesOf(tasks);
  const actualPct = weightedPct(leaves);
  if (actualPct === null) return null;
  return { day, plannedPct: plannedPctAt(leaves, day, 'baseline'), actualPct };
}
