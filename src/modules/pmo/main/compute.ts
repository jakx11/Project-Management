import type { PlantDigest, PlantPort } from '../../../shared/plant/types';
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
import { digest, manualDatesOf, resolve, withPlant, type Vigentes } from '../schedule/vigentes';
import { summarize } from '../transfer/summary';
import type { TransferSummary } from '../transfer/types';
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
  /** Hitos y % de avance vigentes: los del cronograma si lo hay, y si no los capturados a mano (referencia). */
  vigentes: Vigentes;
  /**
   * Resumen de la transferencia y sus dos veredictos (plan pmo-transferencia-cierre T419); `null` si el proyecto no
   * la tiene. Se calcula con el presupuesto aprobado y el cronograma **del proyecto**: nada de eso se copia dentro de
   * la transferencia. No entra en la salud, el nivel ni el PC6.
   */
  transfer: TransferSummary | null;
  /** Aviso (CT-21): el veredicto final es «SÍ» y el proyecto no está «Cerrado». Solo avisa: el cierre es del gerente. */
  finalReadyNotClosed: boolean;
  /** Resumen del Levantamiento; `null` si el proyecto no es planta (o no se inyectó su módulo). */
  plant: PlantDigest | null;
}

export function computeProject(
  project: Project,
  params: TeamParams,
  today: string,
  plantPort?: PlantPort,
): ProjectComputed {
  const classification = classify(toClassificationInput(project), params);
  const points =
    classification.kind === 'classified'
      ? controlPoints(
          classification.level,
          project.classification.anchors,
          project.benefits.flatMap((b) => (b.type === null ? [] : [{ type: b.type }])),
        )
      : null;

  // Hitos y % vigentes (una sola regla, con el corte como argumento): sin cronograma valen los capturados a mano.
  const plant =
    project.plant === null || plantPort === undefined
      ? null
      : plantPort.digest(project.plant, { location: project.general.location });
  const scheduleDigest = digest(project.schedule);
  const vigentes = withPlant(
    resolve(
      scheduleDigest,
      {
        milestones: project.milestones,
        progressPct: project.general.scheduleProgressPct,
        // CA-19: en modo «sin» las fechas manuales alimentan el hito de fin planificado y el % por plazo.
        manualDates: manualDatesOf(project.general),
      },
      today,
    ),
    plant,
    scheduleDigest.started,
  );

  // Una fila sin estado o sin resultado cuenta como no terminada: riesgo abierto, hito sin completar, prueba
  // pendiente.
  const projectHealth = health(
    {
      phase: project.general.phase,
      risks: project.raid.map((r) => ({ ...r, status: r.status ?? 'Abierto' })),
      milestones: vigentes.milestones.map((m) => ({ date: m.date, status: m.status ?? 'Saludable' })),
      tests: project.tests.map((t) => ({ result: t.result ?? 'Pendiente', severity: t.severity })),
      approvedBudgetUsd: project.general.approvedBudgetUsd,
      executedBudgetUsd: project.general.executedBudgetUsd,
      scheduleProgressPct: vigentes.progressPct,
    },
    today,
  );

  const transfer =
    project.transfer === null
      ? null
      : summarize(project.transfer, {
          today,
          approvedBudgetUsd: project.general.approvedBudgetUsd,
          schedule: project.schedule,
        });

  return {
    classification,
    controlPoints: points,
    nextControlPoint: points === null ? null : nextControlPoint(points, project.controlPoints),
    health: projectHealth,
    vigentes,
    plant,
    transfer,
    finalReadyNotClosed: transfer?.verdictFinal.ok === true && project.general.status !== 'Cerrado',
  };
}

/** Lo calculado que viaja, informativo, en la copia publicada (v2). */
export function toCopyComputed(computed: ProjectComputed): CopyComputed {
  const c = computed.classification;
  const next = computed.nextControlPoint;
  const t = computed.transfer;
  return {
    level: c.kind === 'classified' ? c.level : null,
    weightedScore: c.kind === 'classified' ? c.weightedScore : null,
    health: computed.health.status,
    nextControlPoint: next === null ? null : next.kind === 'next' ? next.name : ALL_APPROVED_MESSAGE,
    scheduleProgressPct: computed.vigentes.progressPct,
    progressSource: computed.vigentes.progressSource,
    milestonesSource: computed.vigentes.milestonesSource,
    // Solo en una planta: la copia de cualquier otro proyecto no cambia.
    ...(computed.plant === null ? {} : { plant: { ...computed.plant } }),
    // Sin transferencia no hay clave: la copia v2 de un proyecto así queda byte a byte como antes (T420).
    ...(t === null
      ? {}
      : {
          transfer: {
            started: true,
            packagePct: t.packagePct,
            criticalPending: t.critical.pending,
            openHigh: t.open.high,
            contractsDueSoon: t.contracts.dueSoon,
            contractsExpired: t.contracts.expired,
            verdictTransfer: t.verdictTransfer.text,
            verdictFinal: t.verdictFinal.text,
          },
        }),
  };
}
