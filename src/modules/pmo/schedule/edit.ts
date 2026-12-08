import { taskKey } from './compute';
import type { IsoDay, KeyDate, ScheduleData, Task } from './types';

// Operaciones de edición del cronograma (spec pmo-cronograma CR-20, CR-24; plan §3.1, decisión D-3). Puras: devuelven
// un cronograma nuevo; el de entrada no cambia, así que «cancelar» es no usar el resultado.

/**
 * Siguiente ID que propone la app: el mayor ID numérico + 1; si no hay numéricos, «1». En `BigInt`: un ID de 16 o más
 * dígitos no pierde precisión ni sale en notación científica (decisión de la revisión de cierre B1, N1).
 */
export function nextTaskId(tasks: readonly Pick<Task, 'id'>[]): string {
  let max = 0n;
  for (const t of tasks) {
    const id = t.id.trim();
    if (/^\d+$/.test(id)) {
      const value = BigInt(id);
      if (value > max) max = value;
    }
  }
  return (max + 1n).toString();
}

export interface RemoveEffects {
  /** Tareas cuya «Depende de» apunta a la que se quita. */
  dependents: Task[];
  /** Fechas clave ligadas a la que se quita. */
  keyDates: KeyDate[];
  isMilestone: boolean;
}

const pointsTo = (ref: string | null, key: string): boolean => ref !== null && taskKey(ref) === key;

/** Qué se afecta al quitar la tarea, para nombrarlo antes de pedir confirmación (CR-24). */
export function removeEffects(s: ScheduleData, taskId: string): RemoveEffects {
  const key = taskKey(taskId);
  const target = s.tasks.find((t) => taskKey(t.id) === key);
  if (target === undefined) return { dependents: [], keyDates: [], isMilestone: false };
  return {
    dependents: s.tasks.filter((t) => t !== target && pointsTo(t.dependsOn, key)),
    keyDates: s.keyDates.filter((k) => pointsTo(k.linkedTaskId, key)),
    isMilestone: target.isMilestone,
  };
}

/** Quita la tarea (la primera con ese ID) y deja vacías las «Depende de» y «Actividad ligada» que apuntaban a ella. */
export function removeTask(s: ScheduleData, taskId: string): ScheduleData {
  const key = taskKey(taskId);
  const index = s.tasks.findIndex((t) => taskKey(t.id) === key);
  if (index === -1) return s;
  return {
    ...s,
    tasks: s.tasks
      .filter((_, i) => i !== index)
      .map((t) => (pointsTo(t.dependsOn, key) ? { ...t, dependsOn: null } : t)),
    keyDates: s.keyDates.map((k) => (pointsTo(k.linkedTaskId, key) ? { ...k, linkedTaskId: null } : k)),
  };
}

/** Fija o reemplaza la línea base: inicio y fin base = plan en cada tarea, con versión y fecha (CR-20). */
export function fixBaseline(s: ScheduleData, version: string, date: IsoDay): ScheduleData {
  return {
    ...s,
    baseline: { version, date },
    tasks: s.tasks.map((t) => ({ ...t, baselineStart: t.plannedStart, baselineEnd: t.plannedEnd })),
  };
}
