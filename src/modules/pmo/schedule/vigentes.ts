import type { PlantDigest } from '../../../shared/plant/types';
import type { MilestoneStatus } from '../domain/health';
import type { MilestoneRecord } from '../model';
import { addDays, daysBetween } from './dates';
import { effectivePctOf, statusAt, weightedPct } from './compute';
import { leavesOf } from './tree';
import type { IsoDay, KeyDate, ScheduleData, TaskStatus } from './types';

// Hitos y % de avance vigentes del proyecto (spec pmo-cronograma, *Hitos y % de avance del proyecto*; plan §2,
// segunda decisión, y §3.1). Una sola regla, con la fecha de corte como argumento: la usan la pantalla del proyecto,
// «Mis proyectos», la copia (`computed`), el Excel del proyecto y el Tablero. Pura.

/** Correspondencia de estados (decisión 7 del 2026-12-07): ningún hito del cronograma es «Crítico». */
export const STATUS_TO_MILESTONE: Readonly<Record<TaskStatus, MilestoneStatus>> = {
  Completada: 'Completado',
  Atrasada: 'Atención',
  'En riesgo': 'En riesgo',
  'En curso': 'Saludable',
  'No iniciada': 'Saludable',
};

export type VigenteSource = 'cronograma' | 'referencia' | 'fechas' | 'levantamiento';

export interface DigestMilestone {
  id: string;
  activity: string;
  owner: string | null;
  plannedStart: IsoDay | null;
  plannedEnd: IsoDay | null;
  actualStart: IsoDay | null;
  effectivePct: number;
  acceptanceCriteria: string | null;
}

/** Lo que el estado de los hitos y el % necesitan, sin fecha de corte (viaja al Tablero en lugar de las tareas). */
export interface ScheduleDigest {
  taskCount: number;
  globalPct: number | null;
  /** Alguna tarea tiene % mayor que 0 o fin real. */
  started: boolean;
  milestones: DigestMilestone[];
}

/** Fechas manuales del proyecto; solo se pasan en modo «sin cronograma» (CA-19). */
export interface ManualDates {
  startDate: string | null;
  plannedEndDate: string | null;
  actualEndDate: string | null;
}

export interface Reference {
  milestones: MilestoneRecord[];
  progressPct: number | null;
  /** Presente solo en modo «sin cronograma»: sus fechas alimentan un hito de fin planificado y el % de avance. */
  manualDates?: ManualDates | null | undefined;
}

/** Las fechas manuales del proyecto si está en modo «sin cronograma»; `null` en modo «con». */
export function manualDatesOf(g: {
  scheduleMode: 'con' | 'sin';
  startDate: string | null;
  plannedEndDate: string | null;
  actualEndDate: string | null;
}): ManualDates | null {
  return g.scheduleMode === 'sin'
    ? { startDate: g.startDate, plannedEndDate: g.plannedEndDate, actualEndDate: g.actualEndDate }
    : null;
}

export const PLANNED_END_MILESTONE_ID = 'FIN-PLAN';
export const PLANNED_END_MILESTONE_NAME = 'Fin planificado del proyecto';

const isRealDay = (d: string | null): d is string => {
  if (d === null || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  return addDays(d, 0) === d;
};

/** Avance estimado por el plazo planificado transcurrido al corte (0 a 100, un decimal); `null` si las fechas no sirven. */
export function progressByDates(start: string | null, end: string | null, cutoff: IsoDay): number | null {
  if (!isRealDay(start) || !isRealDay(end) || daysBetween(start, end) <= 0) return null;
  const elapsed = daysBetween(start, cutoff);
  if (elapsed <= 0) return 0;
  const total = daysBetween(start, end);
  if (elapsed >= total) return 100;
  return Math.round((elapsed / total) * 1000) / 10;
}

function withManualDates(base: Vigentes, m: ManualDates, cutoff: IsoDay): Vigentes {
  const milestones: VigenteMilestone[] = [...base.milestones];
  if (isRealDay(m.plannedEndDate)) {
    milestones.push({
      milestoneId: PLANNED_END_MILESTONE_ID,
      name: PLANNED_END_MILESTONE_NAME,
      owner: null,
      date: m.plannedEndDate,
      acceptanceCriteria: null,
      status: isRealDay(m.actualEndDate) ? 'Completado' : 'Saludable',
      source: 'fechas',
    });
  }
  if (isRealDay(m.actualEndDate)) return { ...base, milestones, progressPct: 100, progressSource: 'fechas' };
  if (base.progressPct !== null) return { ...base, milestones };
  const estimate = progressByDates(m.startDate, m.plannedEndDate, cutoff);
  return estimate === null
    ? { ...base, milestones }
    : { ...base, milestones, progressPct: estimate, progressSource: 'fechas' };
}

export type VigenteMilestone = MilestoneRecord & { source: VigenteSource };

export interface Vigentes {
  progressPct: number | null;
  progressSource: VigenteSource | null;
  milestones: VigenteMilestone[];
  milestonesSource: 'cronograma' | 'referencia';
}

/**
 * La regla de una planta (plan plantas-levantamiento §3), la misma en la ficha, la lista y el Tablero: sus fechas
 * clave se suman a los hitos («Completado» con las compuertas de sus pasos listas) y, mientras ninguna tarea del
 * cronograma tenga avance ni fin real (`scheduleStarted`), el avance es el del Checklist: precargar las actividades
 * no hace parecer que la planta perdió avance. Sin `digest` (no es planta) no cambia nada.
 */
export function withPlant(base: Vigentes, digest: PlantDigest | null, scheduleStarted: boolean): Vigentes {
  if (digest === null) return base;
  const milestones: VigenteMilestone[] = [
    ...base.milestones,
    ...digest.keyDates.flatMap((k): VigenteMilestone[] =>
      k.date === null
        ? []
        : [
            {
              milestoneId: `LEV-${k.key}`,
              name: k.name,
              owner: null,
              date: k.date,
              acceptanceCriteria: null,
              status: k.stepsReady ? 'Completado' : 'Saludable',
              source: 'levantamiento',
            },
          ],
    ),
  ];
  return base.milestonesSource === 'cronograma' && scheduleStarted
    ? { ...base, milestones }
    : { ...base, milestones, progressPct: digest.checklistPct, progressSource: 'levantamiento' };
}

/** Reduce el cronograma a su digest: % global exacto y las tareas hito con lo que su estado necesita. */
export function digest(s: ScheduleData): ScheduleDigest {
  const leaves = leavesOf(s.tasks);
  return {
    taskCount: leaves.length,
    globalPct: weightedPct(leaves),
    started: leaves.some((t) => (t.progressPct ?? 0) > 0 || t.actualEnd !== null),
    milestones: s.tasks
      .filter((t) => t.isMilestone)
      .map((t) => ({
        id: t.id,
        activity: t.activity,
        owner: t.owner,
        plannedStart: t.plannedStart,
        plannedEnd: t.plannedEnd,
        actualStart: t.actualStart,
        effectivePct: effectivePctOf(t),
        acceptanceCriteria: t.acceptanceCriteria,
      })),
  };
}

/**
 * Con al menos una tarea: % = avance global y hitos = tareas hito con su estado al corte (CR-13 a CR-15). Sin tareas
 * o sin digest (copia v1, libro): los de referencia tal cual; sin % de referencia, % vacío (CR-17).
 */
export function resolve(d: ScheduleDigest | null, ref: Reference, cutoff: IsoDay): Vigentes {
  if (d === null || d.taskCount === 0) {
    const base: Vigentes = {
      progressPct: ref.progressPct,
      progressSource: ref.progressPct === null ? null : 'referencia',
      milestones: ref.milestones.map((m) => ({ ...m, source: 'referencia' })),
      milestonesSource: 'referencia',
    };
    return ref.manualDates ? withManualDates(base, ref.manualDates, cutoff) : base;
  }
  return {
    progressPct: d.globalPct,
    progressSource: 'cronograma',
    milestones: d.milestones.map((m) => ({
      milestoneId: m.id,
      name: m.activity,
      owner: m.owner,
      date: m.plannedEnd,
      acceptanceCriteria: m.acceptanceCriteria,
      status: STATUS_TO_MILESTONE[statusAt(m, cutoff)],
      source: 'cronograma',
    })),
    milestonesSource: 'cronograma',
  };
}

/** Atajo para el proceso principal: `resolve(digest(s), ref, cutoff)`. */
export function of(s: ScheduleData, ref: Reference, cutoff: IsoDay): Vigentes {
  return resolve(digest(s), ref, cutoff);
}

/** Fechas clave comprometidas antes de `day` y sin fecha real: la ficha y el Tablero las cuentan como hitos vencidos. */
export const overdueKeyDates = (keyDates: readonly KeyDate[], day: IsoDay): KeyDate[] =>
  keyDates.filter((k) => k.plannedDate !== null && k.plannedDate < day && k.actualDate === null);
