import { weightedPct } from './compute';
import { PLANT_STEPS, stepOf } from './steps';
import { leafFlags } from './tree';
import type { Task } from './types';

// El cronograma de una planta agrupado por los 12 pasos (spec plantas-cronograma, CP-06): lo usan la Tabla, el Gantt y
// la impresión. Puro.

export interface StepGroup {
  /** `null` = «Sin paso». */
  step: number | null;
  title: string;
  /** Posiciones de sus tareas en el cronograma, en el orden de la tabla. */
  indexes: number[];
  /** Cuántas cuentan: las que no tienen subtareas. */
  count: number;
  /** `null` sin tareas. */
  pct: number | null;
}

export function stepGroups(
  tasks: readonly Task[],
  names: readonly { n: number; name: string }[],
): StepGroup[] {
  const nameOf = new Map(names.map((s) => [s.n, s.name]));
  const byStep = new Map<number | null, number[]>();
  tasks.forEach((t, i) => {
    const step = stepOf(t.id);
    byStep.set(step, [...(byStep.get(step) ?? []), i]);
  });
  const isLeaf = leafFlags(tasks);
  const group = (step: number | null, title: string): StepGroup => {
    const indexes = byStep.get(step) ?? [];
    const leaves = indexes.filter((i) => isLeaf[i]).map((i) => tasks[i] as Task);
    return { step, title, indexes, count: leaves.length, pct: weightedPct(leaves) };
  };
  const groups = Array.from({ length: PLANT_STEPS }, (_, i) => {
    const n = i + 1;
    const name = nameOf.get(n);
    return group(n, name === undefined ? `Paso ${String(n)}` : `Paso ${String(n)} · ${name}`);
  });
  return byStep.has(null) ? [...groups, group(null, 'Sin paso')] : groups;
}

/** `P8-09`: el número siguiente al mayor de ese paso, con dos cifras como el libro. */
export function nextStepTaskId(tasks: readonly Pick<Task, 'id'>[], step: number): string {
  let max = 0;
  for (const t of tasks)
    if (stepOf(t.id) === step) max = Math.max(max, parseInt(t.id.trim().split('-')[1] as string, 10));
  return `P${String(step)}-${String(max + 1).padStart(2, '0')}`;
}

/** Dónde entra una tarea nueva de un paso: tras la última suya o, sin ninguna, antes del primer paso posterior. */
export function insertIndexFor(tasks: readonly Pick<Task, 'id'>[], step: number): number {
  const steps = tasks.map((t) => stepOf(t.id));
  const last = steps.lastIndexOf(step);
  if (last !== -1) return last + 1;
  const later = steps.findIndex((s) => s !== null && s > step);
  return later === -1 ? tasks.length : later;
}
