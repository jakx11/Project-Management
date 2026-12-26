import { PHASE_NAMES, type ScheduleComputed } from './compute';
import { daysBetween } from './dates';
import { levelsOf, rootPhases } from './tree';
import { PHASE_NUMBERS, type IsoDay, type PhaseNumber, type ScheduleData, type TaskStatus } from './types';

// Modelo del Gantt (spec pmo-cronograma CR-23, CR-26; plan §3.1). Puro y de solo lectura: la interfaz lo dibuja con
// SVG propio. Offsets en días desde `range.from`; una barra va de `from` (su primer día) a `to` (el día siguiente a su
// último día), así que su ancho es `to − from` días y un hito de un día mide 1.

export interface Span {
  from: number;
  to: number;
}

export interface GanttRow {
  taskId: string;
  label: string;
  /** Nivel en el árbol: 1 principal. */
  level: number;
  status: TaskStatus;
  isMilestone: boolean;
  /** `null` si falta el inicio o el fin planificado (CR-23). */
  bar: Span | null;
  /** `null` si falta el inicio o el fin base. */
  baseline: Span | null;
}

export interface GanttGroup {
  phase: PhaseNumber;
  phaseName: string;
  rows: GanttRow[];
}

export interface GanttModel {
  /** Primer y último día (incluidos); abarca el corte. `null` si ninguna tarea tiene fecha plan ni base. */
  range: { from: IsoDay; to: IsoDay } | null;
  /** Offset del día de corte; `null` sin rango. */
  cutoffOffset: number | null;
  /** Fases 1 a 7 que tienen tareas, en orden; dentro de cada una, el orden de la tabla. */
  groups: GanttGroup[];
}

/** Modelo del Gantt con los estados de `computed` (calculado con el mismo cronograma y corte). */
export function model(s: ScheduleData, computed: ScheduleComputed, cutoff: IsoDay): GanttModel {
  let from: IsoDay | null = null;
  let to: IsoDay | null = null;
  for (const t of s.tasks)
    for (const d of [t.plannedStart, t.plannedEnd, t.baselineStart, t.baselineEnd]) {
      if (d === null) continue;
      if (from === null || d < from) from = d;
      if (to === null || d > to) to = d;
    }
  const range =
    from === null || to === null
      ? null
      : { from: cutoff < from ? cutoff : from, to: cutoff > to ? cutoff : to };

  const span = (start: IsoDay | null, end: IsoDay | null): Span | null =>
    range === null || start === null || end === null
      ? null
      : { from: daysBetween(range.from, start), to: daysBetween(range.from, end) + 1 };

  const rowsByPhase = new Map<PhaseNumber, GanttRow[]>();
  const levels = levelsOf(s.tasks);
  const phases = rootPhases(s.tasks);
  s.tasks.forEach((t, i) => {
    const phase = phases[i] as PhaseNumber;
    const rows = rowsByPhase.get(phase) ?? [];
    rows.push({
      taskId: t.id,
      label: t.activity,
      level: levels[i] as number,
      status: computed.tasks[i]?.status ?? 'No iniciada',
      isMilestone: t.isMilestone,
      bar: span(t.plannedStart, t.plannedEnd),
      baseline: span(t.baselineStart, t.baselineEnd),
    });
    rowsByPhase.set(phase, rows);
  });

  return {
    range,
    cutoffOffset: range === null ? null : daysBetween(range.from, cutoff),
    groups: PHASE_NUMBERS.flatMap((phase) => {
      const rows = rowsByPhase.get(phase);
      return rows === undefined ? [] : [{ phase, phaseName: PHASE_NAMES[phase], rows }];
    }),
  };
}
