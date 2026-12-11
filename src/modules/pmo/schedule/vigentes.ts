import type { MilestoneStatus } from '../domain/health';
import type { MilestoneRecord } from '../model';
import { effectivePctOf, statusAt, weightedPct } from './compute';
import type { IsoDay, ScheduleData, TaskStatus } from './types';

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

export type VigenteSource = 'cronograma' | 'referencia';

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
  milestones: DigestMilestone[];
}

export interface Reference {
  milestones: MilestoneRecord[];
  progressPct: number | null;
}

export type VigenteMilestone = MilestoneRecord & { source: VigenteSource };

export interface Vigentes {
  progressPct: number | null;
  progressSource: VigenteSource | null;
  milestones: VigenteMilestone[];
  milestonesSource: VigenteSource;
}

/** Reduce el cronograma a su digest: % global exacto y las tareas hito con lo que su estado necesita. */
export function digest(s: ScheduleData): ScheduleDigest {
  return {
    taskCount: s.tasks.length,
    globalPct: weightedPct(s.tasks),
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
    return {
      progressPct: ref.progressPct,
      progressSource: ref.progressPct === null ? null : 'referencia',
      milestones: ref.milestones.map((m) => ({ ...m, source: 'referencia' })),
      milestonesSource: 'referencia',
    };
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
