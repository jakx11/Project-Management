import type { ScheduleIssue } from '../../schedule/validate';
import type { Baseline, KeyDate, ScheduleData, Task } from '../../schedule/types';
import { taskKey } from '../../schedule/compute';
import type { KeyDateForm } from './key-date-form';
import type { TaskForm } from './task-form';

// Estado de la pestaña Cronograma (T332): el borrador es el cronograma entero, con los mismos campos que se guardan,
// más la fila que se está editando (`editing`): lo que se escribe en un editor se guarda solo como borrador, y si la
// app se cierra se ofrece seguir o descartar (boceto 09, CR-48). NO lleva `scheduleProgressPct` ni hitos: eso es
// referencia de solo lectura (D-6, T338).

/** La fila abierta en su editor: una tarea o una fecha clave (`at` = su posición, o `'new'`) y su texto de formulario. */
export type Editing =
  | { kind: 'task'; at: number | 'new'; form: TaskForm }
  | { kind: 'keyDate'; at: number | 'new'; form: KeyDateForm };

export type ScheduleDraft = {
  cutoffDate: string | null;
  baseline: Baseline | null;
  tasks: Task[];
  keyDates: KeyDate[];
  editing: Editing | null;
};

export const draftOf = (s: ScheduleData): ScheduleDraft => ({
  cutoffDate: s.cutoffDate,
  baseline: s.baseline,
  tasks: s.tasks,
  keyDates: s.keyDates,
  editing: null,
});

/** Lo que se calcula y se guarda: el borrador sin la fila en edición. */
export const scheduleOf = (d: ScheduleDraft): ScheduleData => ({
  cutoffDate: d.cutoffDate,
  baseline: d.baseline,
  tasks: d.tasks,
  keyDates: d.keyDates,
});

export type ScheduleErrors = Record<string, string>;

/**
 * Ruta del dominio o del servicio → clave de campo de la pantalla:
 * `schedule.cutoffDate` → `cutoffDate`, `schedule.tasks[3].plannedEnd` → `tasks.3.plannedEnd`.
 */
export function errorKey(path: string): string {
  return path
    .replace(/^schedule\.?/, '')
    .replace(/\[(\d+)\]/g, '.$1')
    .replace(/^\./, '');
}

export function issuesToErrors(
  issues: readonly (ScheduleIssue | { field: string; message: string })[],
): ScheduleErrors {
  const errors: ScheduleErrors = {};
  for (const issue of issues) {
    const path = 'path' in issue ? issue.path : issue.field;
    errors[errorKey(path)] ??= issue.message;
  }
  return errors;
}

/** Cambios entre dos cronogramas: la fecha de corte y la línea base cuentan 1 cada una; las tareas y las fechas clave,
 *  una por cada agregada, quitada o distinta (se comparan por ID y por nombre, no por posición). */
export function countScheduleChanges(a: ScheduleData, b: ScheduleData): number {
  let n = 0;
  if (a.cutoffDate !== b.cutoffDate) n++;
  if (JSON.stringify(a.baseline) !== JSON.stringify(b.baseline)) n++;
  const diff = <T>(xs: readonly T[], ys: readonly T[], key: (x: T) => string): number => {
    const byKey = new Map(ys.map((y) => [key(y), JSON.stringify(y)]));
    let count = 0;
    const seen = new Set<string>();
    for (const x of xs) {
      const k = key(x);
      seen.add(k);
      if (byKey.get(k) !== JSON.stringify(x)) count++;
    }
    for (const k of byKey.keys()) if (!seen.has(k)) count++;
    return count;
  };
  n += diff(a.tasks, b.tasks, (t) => taskKey(t.id));
  n += diff(a.keyDates, b.keyDates, (k) => k.name.trim().toLowerCase());
  return n;
}
