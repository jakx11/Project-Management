import { PHASES } from '../domain/types';
import { addDays, daysBetween } from './dates';
import { leafFlags } from './tree';
import {
  PHASE_NUMBERS,
  TASK_STATUSES,
  type IsoDay,
  type KeyDateStatus,
  type PhaseNumber,
  type ScheduleData,
  type Task,
  type TaskStatus,
} from './types';

// Cálculos del cronograma (spec pmo-cronograma, *Cálculos*; paquete §4.5 y §4.6; plan §3.1). Puros: la fecha de corte
// entra como argumento y nada lee el reloj. Los % salen exactos; `roundPct` es solo para mostrar (CR-12).

/** Nombre de cada fase PULSE por su número. */
export const PHASE_NAMES: Readonly<Record<PhaseNumber, string>> = {
  1: PHASES[0],
  2: PHASES[1],
  3: PHASES[2],
  4: PHASES[3],
  5: PHASES[4],
  6: PHASES[5],
  7: PHASES[6],
};

/** Los 17 responsables sugeridos (paquete §3.2, en su orden); el campo acepta otro texto (CR-25). */
export const OWNERS: readonly string[] = [
  'Arquitecto de Ciberseguridad',
  'Arquitectura',
  'Calidad y pruebas',
  'Comité Directivo',
  'Compras',
  'Dueño del Negocio',
  'Equipo del proyecto',
  'Finanzas',
  'Gerente de proyecto',
  'Legal',
  'Líder de OT',
  'Operaciones',
  'Patrocinador',
  'PMO',
  'Proveedor',
  'Socio de Negocio de TI',
  'Soporte y mesa de ayuda',
];

/** Umbral de «En riesgo» por cercanía del fin planificado: avance efectivo menor que esto (90 % exacto no lo es). */
const AT_RISK_PCT = 90;
/** Días que abarcan los hitos próximos después del corte, ambos extremos incluidos. */
const UPCOMING_DAYS = 14;

export interface ComputedTask {
  id: string;
  phaseName: string;
  status: TaskStatus;
  weight: number;
  effectivePct: number;
}

export interface UpcomingMilestone {
  id: string;
  activity: string;
  owner: string | null;
  plannedEnd: IsoDay;
  status: TaskStatus;
}

export interface ComputedKeyDate {
  name: string;
  phaseName: string | null;
  activityEnd: IsoDay | null;
  marginDays: number | null;
  status: KeyDateStatus;
}

export interface ScheduleComputed {
  /** Mismo orden que `s.tasks`. */
  tasks: ComputedTask[];
  /** Exacto; `null` sin tareas (CR-01, CR-11). */
  globalPct: number | null;
  /** `null` si la fase no tiene tareas (CR-03). */
  phasePct: Record<PhaseNumber, number | null>;
  projectEnd: IsoDay | null;
  baselineEnd: IsoDay | null;
  deviationDays: number | null;
  deviationReason: 'sinLineaBase' | 'sinFin' | null;
  /** Por fin planificado y luego por ID (CR-08). */
  upcomingMilestones: UpcomingMilestone[];
  keyDates: ComputedKeyDate[];
  nextKeyDate: { name: string; plannedDate: IsoDay } | null;
  counts: Record<TaskStatus, number>;
}

/** Fecha de corte de la pestaña Cronograma: la capturada o, vacía, hoy (CR-06). */
export function cutoffOf(s: ScheduleData, today: IsoDay): IsoDay {
  return s.cutoffDate ?? today;
}

/** % para mostrar: entero con 0,5 hacia arriba (CR-12). Tolera el error de coma flotante (28,499…96 → 29). */
export function roundPct(x: number): number {
  return Math.floor(x + 0.5 + 1e-9);
}

/** Peso = duración en días con mínimo 1 (vacía o 0 pesa 1). */
export function weightOf(t: Pick<Task, 'durationDays'>): number {
  return Math.max(1, t.durationDays ?? 0);
}

/** 100 si el % es 100 (o más) o si hay fin real con % vacío; si no, el % (vacío = 0). */
export function effectivePctOf(t: Pick<Task, 'progressPct' | 'actualEnd'>): number {
  if (t.progressPct !== null && t.progressPct >= 100) return 100;
  if (t.progressPct === null && t.actualEnd !== null) return 100;
  return t.progressPct ?? 0;
}

/** Lo que necesita el estado de una tarea (también lo lleva el digest de un hito, `vigentes.ts`). */
export interface StatusInput {
  plannedStart: IsoDay | null;
  plannedEnd: IsoDay | null;
  actualStart: IsoDay | null;
  effectivePct: number;
}

/**
 * Estado en este orden: Completada → Atrasada → En riesgo → En curso → No iniciada. «Anterior» es estricto (inicio
 * plan = corte no es anterior); 90 % exacto no es «menor a 90»; una regla que necesita una fecha vacía no se cumple.
 */
export function statusAt(t: StatusInput, cutoff: IsoDay): TaskStatus {
  if (t.effectivePct >= 100) return 'Completada';
  if (t.plannedEnd !== null && t.plannedEnd < cutoff) return 'Atrasada';
  const startedLate =
    t.plannedStart !== null && t.plannedStart < cutoff && t.actualStart === null && t.effectivePct === 0;
  const endsSoon =
    t.plannedEnd !== null && daysBetween(cutoff, t.plannedEnd) <= 1 && t.effectivePct < AT_RISK_PCT;
  if (startedLate || endsSoon) return 'En riesgo';
  if (t.actualStart !== null || t.effectivePct > 0) return 'En curso';
  return 'No iniciada';
}

/** Suma de (peso × avance efectivo) ÷ suma de pesos; `null` sin tareas. */
export function weightedPct(
  tasks: readonly Pick<Task, 'durationDays' | 'progressPct' | 'actualEnd'>[],
): number | null {
  if (tasks.length === 0) return null;
  let num = 0;
  let den = 0;
  for (const t of tasks) {
    const w = weightOf(t);
    num += w * effectivePctOf(t);
    den += w;
  }
  return num / den;
}

/** ID recortado y sin distinguir mayúsculas: así se reconocen dependencias, ligas y repetidos. */
export const taskKey = (id: string): string => id.trim().toLowerCase();

/**
 * Orden de IDs: numéricos por valor y antes que los de texto; los de texto por su código. Los numéricos en `BigInt`:
 * un ID de 16 o más dígitos se ordena por su valor exacto.
 */
export function compareIds(a: string, b: string): number {
  const na = /^\d+$/.test(a.trim()) ? BigInt(a.trim()) : null;
  const nb = /^\d+$/.test(b.trim()) ? BigInt(b.trim()) : null;
  if (na !== null && nb !== null) return na < nb ? -1 : na > nb ? 1 : 0;
  if (na !== null) return -1;
  if (nb !== null) return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

const maxDay = (days: readonly (IsoDay | null)[]): IsoDay | null =>
  days.reduce<IsoDay | null>((max, d) => (d !== null && (max === null || d > max) ? d : max), null);

/** Todos los cálculos del cronograma con la fecha de corte dada. Total y determinista; O(n) salvo ordenar próximos. */
export function computeSchedule(s: ScheduleData, cutoff: IsoDay): ScheduleComputed {
  const counts = Object.fromEntries(TASK_STATUSES.map((st) => [st, 0])) as Record<TaskStatus, number>;
  // Las tareas con subtareas tienen su estado, pero no cuentan en totales: sus valores salen de las otras.
  const isLeaf = leafFlags(s.tasks);
  const leaves = s.tasks.filter((_, i) => isLeaf[i]);
  const tasks = s.tasks.map((t, i): ComputedTask => {
    const effectivePct = effectivePctOf(t);
    const status = statusAt({ ...t, effectivePct }, cutoff);
    if (isLeaf[i]) counts[status] += 1;
    return { id: t.id, phaseName: PHASE_NAMES[t.phase], status, weight: weightOf(t), effectivePct };
  });

  const phasePct = Object.fromEntries(
    PHASE_NUMBERS.map((p) => [p, weightedPct(leaves.filter((t) => t.phase === p))]),
  ) as Record<PhaseNumber, number | null>;

  const projectEnd = maxDay(leaves.map((t) => t.plannedEnd));
  const baselineEnd = maxDay(leaves.map((t) => t.baselineEnd));
  const deviationReason = baselineEnd === null ? 'sinLineaBase' : projectEnd === null ? 'sinFin' : null;
  const deviationDays =
    baselineEnd !== null && projectEnd !== null ? daysBetween(baselineEnd, projectEnd) : null;

  const lastUpcoming = addDays(cutoff, UPCOMING_DAYS);
  const upcomingMilestones: UpcomingMilestone[] = [];
  s.tasks.forEach((t, i) => {
    const status = tasks[i]?.status;
    const end = t.plannedEnd;
    if (!t.isMilestone || status === undefined || status === 'Completada' || end === null) return;
    if (end < cutoff || end > lastUpcoming) return;
    upcomingMilestones.push({ id: t.id, activity: t.activity, owner: t.owner, plannedEnd: end, status });
  });
  upcomingMilestones.sort((a, b) =>
    a.plannedEnd === b.plannedEnd ? compareIds(a.id, b.id) : a.plannedEnd < b.plannedEnd ? -1 : 1,
  );

  const byKey = new Map<string, Task>();
  for (const t of s.tasks) if (!byKey.has(taskKey(t.id))) byKey.set(taskKey(t.id), t);
  const keyDates = s.keyDates.map((k): ComputedKeyDate => {
    const linked = k.linkedTaskId === null ? undefined : byKey.get(taskKey(k.linkedTaskId));
    const phaseName = linked === undefined ? null : PHASE_NAMES[linked.phase];
    const activityEnd = linked?.plannedEnd ?? null;
    const considered = k.actualDate ?? k.plannedDate;
    const base = { name: k.name, phaseName, activityEnd };
    if (considered === null) return { ...base, marginDays: null, status: 'Sin fecha' };
    if (activityEnd === null) return { ...base, marginDays: null, status: 'Sin actividad ligada' };
    const marginDays = daysBetween(activityEnd, considered);
    return { ...base, marginDays, status: marginDays >= 0 ? 'En fecha' : 'Choque' };
  });

  let nextKeyDate: ScheduleComputed['nextKeyDate'] = null;
  for (const k of s.keyDates) {
    const d = k.plannedDate;
    if (d === null || d < cutoff) continue;
    if (nextKeyDate === null || d < nextKeyDate.plannedDate) nextKeyDate = { name: k.name, plannedDate: d };
  }

  return {
    tasks,
    globalPct: weightedPct(leaves),
    phasePct,
    projectEnd,
    baselineEnd,
    deviationDays,
    deviationReason,
    upcomingMilestones,
    keyDates,
    nextKeyDate,
    counts,
  };
}
