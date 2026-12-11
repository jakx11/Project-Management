// DTO de la importación y la exportación del cronograma que cruzan el IPC (plan pmo-cronograma §3.2 y §3.3). Solo
// tipos: el renderer los importa, nunca el lector ni el plan (§3.7). El renderer no recibe el libro: solo este texto.

/** Los grupos de la vista previa traen a lo más 200 líneas cada uno (`truncated` dice cuántas faltan). */
export type ScheduleImportConfirmation = 'projectIdMismatch' | 'firstTaskWithReference';

export interface ScheduleLine {
  /** «Tarea {id} · {actividad}», «Tarea {id} · {campo}», «Fecha de corte»… */
  label: string;
}

export interface ScheduleDiffLine {
  label: string;
  /** Lo que tiene la app, con el formato es-ES. */
  app: string;
  /** Lo que trae el libro, como texto, recortado a 200 con «…». */
  book: string;
}

export interface ScheduleSkippedLine {
  /** «Fila {n} del Excel · Tarea {id}: {motivo}». */
  label: string;
  reason: string;
}

export interface ScheduleImportPreview {
  token: string;
  /** Solo el nombre del archivo, nunca la ruta. */
  file: string;
  projectId: string;
  nothingToImport: boolean;
  confirmations: ScheduleImportConfirmation[];
  bookProjectId: string | null;
  adds: ScheduleLine[];
  fills: ScheduleLine[];
  differs: ScheduleDiffLine[];
  skipped: ScheduleSkippedLine[];
  notices: string[];
  /** Líneas que no caben en la vista (tope 200 por grupo), por grupo. */
  truncated: { adds: number; fills: number; differs: number; skipped: number; notices: number };
}

export interface ScheduleImportResult {
  applied: boolean;
  projectId: string;
  tasksAdded: number;
  keyDatesAdded: number;
  filled: number;
  publication: 'Publicado' | 'Pendiente de publicar';
  undoAvailable: boolean;
}

/** Vistas del cronograma que se pueden imprimir (`schedule.exportPdf`). */
export const SCHEDULE_VIEWS = ['tabla', 'resumen', 'fechas', 'gantt'] as const;
export type ScheduleView = (typeof SCHEDULE_VIEWS)[number];
