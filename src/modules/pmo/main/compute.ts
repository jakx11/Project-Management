import { classify, type Classification } from '../domain/classify';
import {
  ALL_APPROVED_MESSAGE,
  controlPoints,
  nextControlPoint,
  type ControlPoint,
  type NextControlPoint,
} from '../domain/control-points';
import { health, type Health } from '../domain/health';
import type { TeamParams } from '../domain/types';
import type { Project } from '../model';
import { toClassificationInput } from './params';
import type { CopyComputed } from './published-copy';

// Todo lo calculado de un proyecto, desde el dominio puro. Nada de esto se guarda (plan §2): se recalcula al
// leer, con los parámetros que se indiquen.

export interface ProjectComputed {
  classification: Classification;
  /** `null` mientras el proyecto no tiene nivel: la matriz de PC no se muestra (spec, *Casos borde*). */
  controlPoints: ControlPoint[] | null;
  nextControlPoint: NextControlPoint | null;
  health: Health;
}

export function computeProject(project: Project, params: TeamParams, today: string): ProjectComputed {
  const classification = classify(toClassificationInput(project), params);
  const points =
    classification.kind === 'classified'
      ? controlPoints(
          classification.level,
          project.classification.anchors,
          project.benefits.flatMap((b) => (b.type === null ? [] : [{ type: b.type }])),
        )
      : null;

  // Una fila sin estado o sin resultado cuenta como no terminada: riesgo abierto, hito sin completar, prueba
  // pendiente.
  const projectHealth = health(
    {
      phase: project.general.phase,
      risks: project.raid.map((r) => ({ ...r, status: r.status ?? 'Abierto' })),
      milestones: project.milestones.map((m) => ({ date: m.date, status: m.status ?? 'Saludable' })),
      tests: project.tests.map((t) => ({ result: t.result ?? 'Pendiente', severity: t.severity })),
      approvedBudgetUsd: project.general.approvedBudgetUsd,
      executedBudgetUsd: project.general.executedBudgetUsd,
      scheduleProgressPct: project.general.scheduleProgressPct,
    },
    today,
  );

  return {
    classification,
    controlPoints: points,
    nextControlPoint: points === null ? null : nextControlPoint(points, project.controlPoints),
    health: projectHealth,
  };
}

/** Lo calculado que viaja, informativo, en la copia publicada v1. */
export function toCopyComputed(computed: ProjectComputed): CopyComputed {
  const c = computed.classification;
  const next = computed.nextControlPoint;
  return {
    level: c.kind === 'classified' ? c.level : null,
    weightedScore: c.kind === 'classified' ? c.weightedScore : null,
    health: computed.health.status,
    nextControlPoint: next === null ? null : next.kind === 'next' ? next.name : ALL_APPROVED_MESSAGE,
  };
}
