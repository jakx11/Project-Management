// Tipos del cronograma del proyecto (plan pmo-cronograma §3.1; spec *Comportamiento*, *Campos de una tarea*).
// Solo tipos y constantes: los comparten el proceso principal y la interfaz. Lo calculado (estado, peso, avance)
// no vive aquí: lo deriva `compute.ts` con la fecha de corte como argumento.

/** Día de calendario `AAAA-MM-DD`. */
export type IsoDay = string;

/** Fase PULSE de una tarea, 1 a 7. */
export type PhaseNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const PHASE_NUMBERS: readonly PhaseNumber[] = [1, 2, 3, 4, 5, 6, 7];

export interface Task {
  /** Único en el cronograma (recortado, sin distinguir mayúsculas). */
  id: string;
  phase: PhaseNumber;
  activity: string;
  owner: string | null;
  front: string | null;
  isMilestone: boolean;
  /** Un solo ID; no mueve fechas. */
  dependsOn: string | null;
  /** Días enteros, 0 o más. */
  durationDays: number | null;
  plannedStart: IsoDay | null;
  plannedEnd: IsoDay | null;
  actualStart: IsoDay | null;
  actualEnd: IsoDay | null;
  baselineStart: IsoDay | null;
  baselineEnd: IsoDay | null;
  /** 0 a 100; vacío no es 0 en la captura (sí en el cálculo). */
  progressPct: number | null;
  notes: string | null;
  /** Solo en tareas hito. */
  acceptanceCriteria: string | null;
}

export interface KeyDate {
  name: string;
  plannedDate: IsoDay | null;
  /** Real o confirmada. */
  actualDate: IsoDay | null;
  linkedTaskId: string | null;
}

export interface Baseline {
  version: string | null;
  date: IsoDay | null;
}

export interface ScheduleData {
  /** Vacía = hoy (CR-06). */
  cutoffDate: IsoDay | null;
  /** `null` = sin línea base. */
  baseline: Baseline | null;
  /** ≤ 250, en el orden de la tabla. */
  tasks: Task[];
  /** ≤ 12. */
  keyDates: KeyDate[];
}

/** En el orden en que se evalúan (spec, *Estado*). */
export const TASK_STATUSES = ['Completada', 'Atrasada', 'En riesgo', 'En curso', 'No iniciada'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** En el orden en que se evalúan (spec, *Fechas clave*). */
export const KEY_DATE_STATUSES = ['Sin fecha', 'Sin actividad ligada', 'En fecha', 'Choque'] as const;
export type KeyDateStatus = (typeof KEY_DATE_STATUSES)[number];

/** Un punto del historial del avance: uno por día en que se guardó el cronograma (reportes-gerencia, CR-05). */
export interface ProgressRecord {
  day: IsoDay;
  /** % de la línea base a ese día; `null` sin línea base. */
  plannedPct: number | null;
  actualPct: number;
}

/** Cronograma de un proyecto que aún no tiene ninguno. */
export const EMPTY_SCHEDULE: Readonly<ScheduleData> = Object.freeze({
  cutoffDate: null,
  baseline: null,
  tasks: [],
  keyDates: [],
});

/** Un cronograma vacío nuevo (no compartido): lo que tiene todo proyecto sin tareas, ni corte, ni línea base. */
export function emptySchedule(): ScheduleData {
  return { cutoffDate: null, baseline: null, tasks: [], keyDates: [] };
}
