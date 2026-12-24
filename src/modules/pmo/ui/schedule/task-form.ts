import { parseNumber } from '../../../../renderer/ui/format';
import type { IsoDay, PhaseNumber, Task } from '../../schedule/types';

// Una tarea como texto de formulario: lo que la persona escribe en el editor (fechas `AAAA-MM-DD`, números con coma).
// Vacío = sin dato. `formToTask` no valida reglas del cronograma (eso es `scheduleIssues`): solo convierte, y dice
// cuándo un texto no es un número.

export interface TaskForm {
  id: string;
  phase: string;
  activity: string;
  owner: string;
  front: string;
  isMilestone: boolean;
  dependsOn: string;
  durationDays: string;
  progressPct: string;
  plannedStart: string;
  plannedEnd: string;
  actualStart: string;
  actualEnd: string;
  notes: string;
  acceptanceCriteria: string;
}

const num = (n: number | null): string =>
  n === null ? '' : n.toLocaleString('es-ES', { useGrouping: false, maximumFractionDigits: 6 });

export function taskToForm(t: Task): TaskForm {
  return {
    id: t.id,
    phase: String(t.phase),
    activity: t.activity,
    owner: t.owner ?? '',
    front: t.front ?? '',
    isMilestone: t.isMilestone,
    dependsOn: t.dependsOn ?? '',
    durationDays: num(t.durationDays),
    progressPct: num(t.progressPct),
    plannedStart: t.plannedStart ?? '',
    plannedEnd: t.plannedEnd ?? '',
    actualStart: t.actualStart ?? '',
    actualEnd: t.actualEnd ?? '',
    notes: t.notes ?? '',
    acceptanceCriteria: t.acceptanceCriteria ?? '',
  };
}

const text = (value: string): string | null => (value.trim() === '' ? null : value);
const day = (value: string): IsoDay | null => (value === '' ? null : value);

export interface TaskFormResult {
  task: Task;
  /** Textos que no son número, por campo del formulario (`durationDays`, `progressPct`). */
  parseErrors: Partial<Record<'durationDays' | 'progressPct', string>>;
}

/** `base` aporta lo que el editor no toca (fechas base). Un texto no numérico queda como `NaN` en el resultado. */
export function formToTask(form: TaskForm, base: Task): TaskFormResult {
  const parseErrors: TaskFormResult['parseErrors'] = {};
  const read = (field: 'durationDays' | 'progressPct'): number | null => {
    const value = parseNumber(form[field]);
    if (value !== null && Number.isNaN(value)) {
      parseErrors[field] = 'escribe un número, por ejemplo 12 o 31,5.';
      return null;
    }
    return value;
  };
  const task: Task = {
    ...base,
    id: form.id.trim(),
    phase: Number(form.phase) as PhaseNumber,
    activity: form.activity,
    owner: text(form.owner),
    front: text(form.front),
    isMilestone: form.isMilestone,
    dependsOn: text(form.dependsOn),
    durationDays: read('durationDays'),
    progressPct: read('progressPct'),
    plannedStart: day(form.plannedStart),
    plannedEnd: day(form.plannedEnd),
    actualStart: day(form.actualStart),
    actualEnd: day(form.actualEnd),
    notes: text(form.notes),
    // El criterio solo se guarda en una tarea hito; si deja de serlo, el texto sigue en el editor pero no se guarda.
    acceptanceCriteria: form.isMilestone ? text(form.acceptanceCriteria) : null,
  };
  return { task, parseErrors };
}

/** Una tarea nueva: ID propuesto, fase 1 y Hito = No (CR del boceto 04). */
export const blankTask = (id: string): Task => ({
  id,
  phase: 1,
  activity: '',
  owner: null,
  front: null,
  isMilestone: false,
  dependsOn: null,
  durationDays: null,
  plannedStart: null,
  plannedEnd: null,
  actualStart: null,
  actualEnd: null,
  baselineStart: null,
  baselineEnd: null,
  progressPct: null,
  notes: null,
  acceptanceCriteria: null,
});
