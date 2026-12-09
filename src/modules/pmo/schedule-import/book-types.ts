import type { IsoDay, PhaseNumber } from '../schedule/types';

// Lo que entrega el lector del libro de cronograma al plan de importación (plan pmo-cronograma §3.4; formato-libro-
// cronograma §4). Solo tipos: son del proceso principal; el renderer nunca recibe el libro (usa `types.ts`).
// El lector **lee y marca**; decidir qué se importa, qué se corrige con aviso y qué se omite es del plan (T346).

/** Una fila de la hoja Cronograma con valores ya leídos por tipo (G1 §4.1). `row` es el número de fila del Excel. */
export interface BookTaskRow {
  row: number;
  /** ID recortado; `null` = sin ID (la fila no se importa). */
  id: string | null;
  /** Fase 1 a 7, o `null` si estaba vacía o fuera de rango. */
  phase: PhaseNumber | null;
  /** Texto de la celda de fase cuando no es una fase válida (para el motivo «la fase «{valor}»…»). */
  phaseRaw: string | null;
  activity: string | null;
  owner: string | null;
  front: string | null;
  /** Hito vacío o no reconocido se lee como `false`; `milestoneMark` dice cuál fue el caso. */
  isMilestone: boolean;
  milestoneMark?: 'empty' | 'unrecognized';
  milestoneRaw: string | null;
  dependsOn: string | null;
  /** Entero ≥ 0 o `null`. Con decimales se redondeó (0,5 hacia arriba) y `durationMark` es `rounded`. */
  durationDays: number | null;
  durationMark?: 'rounded' | 'invalid';
  /** Lo que traía la celda, cuando `durationMark` está presente. */
  durationRaw: string | null;
  plannedStart: IsoDay | null;
  plannedEnd: IsoDay | null;
  actualStart: IsoDay | null;
  actualEnd: IsoDay | null;
  /** 0 a 100. */
  progressPct: number | null;
  /** `clamped`: la celda traía más de 100 y entra con 100; `progressOriginal` es lo que traía (en puntos). */
  progressMark?: 'clamped';
  progressOriginal: number | null;
  baselineStart: IsoDay | null;
  baselineEnd: IsoDay | null;
  notes: string | null;
  /** Tal como viene; el plan lo descarta con aviso si la tarea no es hito. */
  acceptanceCriteria: string | null;
}

/** Una fila de la hoja Fechas clave (G1 §4.2). */
export interface BookKeyDateRow {
  row: number;
  /** `null` = sin nombre (la fila no se importa). */
  name: string | null;
  plannedDate: IsoDay | null;
  actualDate: IsoDay | null;
  linkedTaskId: string | null;
}

/** Hoja Proyecto (G1 §4.3): los datos del proyecto solo se comparan; fecha de corte y línea base sí se importan. */
export interface BookProjectData {
  /** El libro trae la hoja Proyecto. */
  present: boolean;
  name: string | null;
  /** «ID en el portafolio». */
  bookProjectId: string | null;
  businessOwner: string | null;
  itBusinessPartner: string | null;
  projectManager: string | null;
  sponsor: string | null;
  governanceLevel: string | null;
  startDate: IsoDay | null;
  cutoffDate: IsoDay | null;
  baselineVersion: string | null;
  baselineDate: IsoDay | null;
}

/** `_meta` de un libro exportado por la app (`type` = `pmo-cronograma`); `null` en un libro heredado. */
export interface BookMeta {
  type: string;
  schemaVersion: string;
  projectId: string | null;
}

export interface ScheduleBookRead {
  meta: BookMeta | null;
  project: BookProjectData;
  rows: BookTaskRow[];
  keyDateRows: BookKeyDateRow[];
  /** Avisos del archivo (columnas que faltan, repetidas, valores no reconocidos…), con los textos de G1 §8.3. */
  warnings: string[];
}

export interface ScheduleBookUnreadable {
  /** Motivo en español, sin rutas técnicas. */
  unreadable: string;
  code?: 'ProjectsBook' | 'NewerScheduleBook';
}

export type ScheduleBookResult = ScheduleBookRead | ScheduleBookUnreadable;
