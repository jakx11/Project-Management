import { taskKey } from './compute';
import { branchRename, descendantIndexes, indexOfId, normalizeSchedule, parentIndexes } from './tree';
import type { IsoDay, KeyDate, ScheduleData, Task } from './types';

// Operaciones de edición del cronograma (spec pmo-cronograma CR-20, CR-24; plan §3.1, decisión D-3). Puras: devuelven
// un cronograma nuevo; el de entrada no cambia, así que «cancelar» es no usar el resultado.

/**
 * La primera subtarea hereda las fechas (planificadas, reales y de línea base), la duración y el avance que tenía su
 * tarea; lo que la persona escribió manda, y nunca se hereda una fecha que contradiga a una escrita.
 */
export function inheritFromParent(tasks: readonly Task[], child: Task): Task {
  const parents = parentIndexes([...tasks, child]);
  const at = parents[tasks.length] as number;
  if (at === -1 || parents.some((p, i) => p === at && i !== tasks.length)) return child;
  const parent = tasks[at] as Task;
  const pair = (start: IsoDay | null, end: IsoDay | null, from: IsoDay | null, to: IsoDay | null) => {
    const first = start ?? (from !== null && end !== null && from > end ? null : from);
    return [first, end ?? (to !== null && first !== null && to < first ? null : to)] as const;
  };
  const [plannedStart, plannedEnd] = pair(
    child.plannedStart,
    child.plannedEnd,
    parent.plannedStart,
    parent.plannedEnd,
  );
  const [actualStart, actualEnd] = pair(
    child.actualStart,
    child.actualEnd,
    parent.actualStart,
    parent.actualEnd,
  );
  return {
    ...child,
    plannedStart,
    plannedEnd,
    actualStart,
    actualEnd,
    baselineStart: child.baselineStart ?? parent.baselineStart,
    baselineEnd: child.baselineEnd ?? parent.baselineEnd,
    durationDays: child.durationDays ?? parent.durationDays,
    progressPct: child.progressPct ?? parent.progressPct,
  };
}

/**
 * Agrega una tarea nueva (principal o subtarea, según su código) en la posición `at` (al final, sin ella): el árbol
 * manda sobre las subtareas; en las principales importa (p. ej. al final de su paso en una planta).
 */
export function insertTask(s: ScheduleData, task: Task, at: number = s.tasks.length): ScheduleData {
  const tasks = [...s.tasks.slice(0, at), inheritFromParent(s.tasks, task), ...s.tasks.slice(at)];
  return normalizeSchedule({ ...s, tasks });
}

/**
 * Cambia la tarea en `index`. Si cambió su código, toda su rama cambia con ella, y las «Dependencia» y las
 * «Actividad ligada» que apuntaban a la rama la siguen.
 */
export function replaceTask(s: ScheduleData, index: number, task: Task): ScheduleData {
  const before = s.tasks[index];
  if (before === undefined) return s;
  if (taskKey(before.id) === taskKey(task.id))
    return normalizeSchedule({ ...s, tasks: s.tasks.map((t, i) => (i === index ? task : t)) });
  const renames = branchRename(s.tasks, index, task.id);
  const follow = (ref: string | null): string | null =>
    ref === null ? null : (renames.get(taskKey(ref)) ?? ref);
  const tasks = s.tasks.map((t, i) => {
    const row = i === index ? task : t;
    const id = i === index ? task.id : (renames.get(taskKey(t.id)) ?? t.id);
    return { ...row, id, dependsOn: follow(row.dependsOn) };
  });
  return normalizeSchedule({
    ...s,
    tasks,
    keyDates: s.keyDates.map((k) => ({ ...k, linkedTaskId: follow(k.linkedTaskId) })),
  });
}

export interface RemoveEffects {
  /** Subtareas que se quitan con ella, a cualquier nivel. */
  subtasks: Task[];
  /** Tareas fuera de la rama cuya «Dependencia» apunta a una de las que se quitan. */
  dependents: Task[];
  /** Fechas clave ligadas a una de las que se quitan. */
  keyDates: KeyDate[];
  /** Alguna de las que se quitan es hito. */
  isMilestone: boolean;
}

/** La tarea (la primera con ese código) y todas sus subtareas, por posición; vacío si no está. */
function branchOf(tasks: readonly Task[], taskId: string): number[] {
  const index = indexOfId(tasks, taskId);
  return index === -1 ? [] : [index, ...descendantIndexes(tasks, index)];
}

const pointsInto = (ref: string | null, keys: ReadonlySet<string>): boolean =>
  ref !== null && keys.has(taskKey(ref));

/** Qué se afecta al quitar la tarea, para nombrarlo antes de pedir confirmación (CR-24). */
export function removeEffects(s: ScheduleData, taskId: string): RemoveEffects {
  const branch = new Set(branchOf(s.tasks, taskId));
  const gone = s.tasks.filter((_, i) => branch.has(i));
  const keys = new Set(gone.map((t) => taskKey(t.id)));
  const [, ...subtasks] = branchOf(s.tasks, taskId).map((i) => s.tasks[i] as Task);
  return {
    subtasks,
    dependents: s.tasks.filter((t, i) => !branch.has(i) && pointsInto(t.dependsOn, keys)),
    keyDates: s.keyDates.filter((k) => pointsInto(k.linkedTaskId, keys)),
    isMilestone: gone.some((t) => t.isMilestone),
  };
}

/**
 * Quita la tarea con toda su rama y deja vacías las «Dependencia» y «Actividad ligada» que apuntaban a ella. La
 * tarea que se queda sin subtareas conserva sus últimos valores calculados.
 */
export function removeTask(s: ScheduleData, taskId: string): ScheduleData {
  const branch = new Set(branchOf(s.tasks, taskId));
  if (branch.size === 0) return s;
  const keys = new Set(s.tasks.filter((_, i) => branch.has(i)).map((t) => taskKey(t.id)));
  return normalizeSchedule({
    ...s,
    tasks: s.tasks
      .filter((_, i) => !branch.has(i))
      .map((t) => (pointsInto(t.dependsOn, keys) ? { ...t, dependsOn: null } : t)),
    keyDates: s.keyDates.map((k) => (pointsInto(k.linkedTaskId, keys) ? { ...k, linkedTaskId: null } : k)),
  });
}

/** Fija o reemplaza la línea base: inicio y fin base = plan en cada tarea, con versión y fecha (CR-20). */
export function fixBaseline(s: ScheduleData, version: string, date: IsoDay): ScheduleData {
  return {
    ...s,
    baseline: { version, date },
    tasks: s.tasks.map((t) => ({ ...t, baselineStart: t.plannedStart, baselineEnd: t.plannedEnd })),
  };
}
