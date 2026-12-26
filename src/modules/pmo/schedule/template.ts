import type { ScheduleTemplate } from '../../../shared/plant/schedule-template';
import { taskKey } from './compute';
import { addDays } from './dates';
import { phaseNumberOfStep, stepOf } from './steps';
import { descendantIndexes, rollUp } from './tree';
import type { IsoDay, KeyDate, ScheduleData, Task } from './types';
import { keyDateKey } from './validate';

// Cronograma precargado de una planta (spec plantas-cronograma): de la plantilla a tareas, fechas en días calendario y
// fechas clave ligadas. Puro; nada lee el reloj.

export { stepOf };

/** Las actividades como tareas nuevas, sin fechas ni avance. */
export function templateTasks(template: ScheduleTemplate): Task[] {
  return template.activities.map((a) => ({
    id: a.id,
    phase: phaseNumberOfStep(stepOf(a.id)),
    activity: a.activity,
    owner: a.owner,
    front: null,
    isMilestone: a.isMilestone,
    dependsOn: a.dependsOn,
    durationDays: a.durationDays,
    plannedStart: null,
    plannedEnd: null,
    actualStart: null,
    actualEnd: null,
    baselineStart: null,
    baselineEnd: null,
    progressPct: null,
    notes: null,
    acceptanceCriteria: null,
  }));
}

/**
 * Llena solo los campos vacíos de inicio y fin planificado: sin dependencia empieza en `startDate`; con dependencia, el día
 * siguiente al fin de la anterior; el fin es inicio + duración − 1. Lo que no se puede calcular (sin fecha de inicio,
 * ciclo, dependencia sin fin, sin duración) queda vacío. Nunca escribe algo que contradiga una fecha ya escrita.
 */
export function fillDates(tasks: readonly Task[], startDate: IsoDay | null): Task[] {
  const byKey = new Map<string, Task>();
  for (const t of tasks) if (!byKey.has(taskKey(t.id))) byKey.set(taskKey(t.id), t);
  const done = new Map<Task, Task>();
  const visiting = new Set<Task>();
  const descendantsOf = new Map<Task, Task[]>();
  tasks.forEach((t, i) => {
    const under = descendantIndexes(tasks, i).map((j) => tasks[j] as Task);
    if (under.length > 0) descendantsOf.set(t, under);
  });

  const fill = (t: Task): Task => {
    const known = done.get(t);
    if (known !== undefined) return known;
    visiting.add(t);
    const under = descendantsOf.get(t);
    if (under !== undefined) {
      // Con subtareas, sus fechas salen de ellas: mandan sobre las que llenaría su dependencia.
      const rolled = rollUp([t, ...under.map((c) => (visiting.has(c) ? c : fill(c)))])[0] as Task;
      visiting.delete(t);
      done.set(t, rolled);
      return rolled;
    }
    let start = t.plannedStart;
    if (start === null) {
      const computed = startOf(t);
      if (computed !== null && (t.plannedEnd === null || computed <= t.plannedEnd)) start = computed;
    }
    const end =
      t.plannedEnd ??
      (start === null || t.durationDays === null ? null : addDays(start, Math.max(1, t.durationDays) - 1));
    visiting.delete(t);
    const filled = { ...t, plannedStart: start, plannedEnd: end };
    done.set(t, filled);
    return filled;
  };

  /** El inicio que le toca a una tarea que no lo tiene escrito. */
  const startOf = (t: Task): IsoDay | null => {
    const dep = t.dependsOn === null ? '' : t.dependsOn.trim();
    if (dep === '') return startDate;
    const previous = byKey.get(taskKey(dep));
    if (previous === undefined) return null;
    // Un fin escrito sirve aunque la anterior esté en un ciclo; calculado, solo fuera de él.
    const end = previous.plannedEnd ?? (visiting.has(previous) ? null : fill(previous).plannedEnd);
    return end === null ? null : addDays(end, 1);
  };

  return tasks.map(fill);
}

/** Liga cada fecha clave oficial con su actividad si no tenía otra y la actividad está en el cronograma. */
export function linkKeyDates(
  keyDates: readonly KeyDate[],
  names: readonly { key: string; name: string }[],
  links: ScheduleTemplate['keyDateLinks'],
  tasks: readonly Task[],
): KeyDate[] {
  const ids = new Map(tasks.map((t) => [taskKey(t.id), t.id]));
  const linkOf = new Map(
    names.flatMap(({ key, name }) => {
      const id = ids.get(taskKey(links[key] ?? ''));
      return id === undefined ? [] : [[keyDateKey(name), id] as const];
    }),
  );
  return keyDates.map((k) => {
    const id = linkOf.get(keyDateKey(k.name));
    return k.linkedTaskId !== null || id === undefined ? k : { ...k, linkedTaskId: id };
  });
}

/** El cronograma con las actividades de la plantilla, fechadas y con sus fechas clave ligadas. */
export function loadTemplate(
  schedule: ScheduleData,
  template: ScheduleTemplate,
  startDate: IsoDay | null,
  names: readonly { key: string; name: string }[],
): ScheduleData {
  const tasks = fillDates(templateTasks(template), startDate);
  return {
    ...schedule,
    tasks,
    keyDates: linkKeyDates(schedule.keyDates, names, template.keyDateLinks, tasks),
  };
}
