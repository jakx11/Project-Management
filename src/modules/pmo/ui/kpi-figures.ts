import type { ProjectView } from '../../../renderer/api';
import { benefitProgress } from '../domain/benefits';
import { riskLevel } from '../domain/risk';
import type { HealthStatus } from '../domain/types';
import { overdueKeyDates } from '../schedule/vigentes';

// Cifras de lectura del proyecto (las cinco de la franja del Resumen). Todo se deriva de la vista; sin cambios de cálculo.

const APPROVED = new Set(['Aprobar', 'Aprobar con condiciones']);

export interface KpiFigures {
  health: { status: HealthStatus; reason: string };
  /** `null` mientras el proyecto no tiene nivel (sin matriz de Puntos de Control). */
  controlPoints: { approved: number; total: number } | null;
  overdueMilestones: number;
  highRisks: number;
  /** Promedio del avance de los beneficios que ya tienen valor real; `null` si ninguno. */
  benefits: { average: number; measured: number } | null;
}

export function kpiFigures(view: ProjectView, today: string): KpiFigures {
  const h = view.computed.health;
  const cause = h.cause === undefined ? undefined : h.signals.find((s) => s.name === h.cause);
  const points = view.computed.controlPoints;
  const applicable = points?.filter((p) => p.applies) ?? [];
  const approved = applicable.filter((p) => {
    const record = view.controlPoints.find((r) => r.n === p.n);
    return record !== undefined && APPROVED.has(record.decision);
  }).length;
  const progress = view.benefits
    .map((b) => benefitProgress(b.baseline, b.target, b.actual))
    .filter((p): p is number => p !== null);
  return {
    health: { status: h.status, reason: cause?.reason ?? 'Las cuatro señales están bien' },
    controlPoints: points === null ? null : { approved, total: applicable.length },
    // Se cuenta como en el Tablero: los hitos vigentes (los del cronograma si lo hay) y las fechas clave vencidas.
    // En una planta las fechas clave ya vienen entre los hitos vigentes. Fechas ISO: el orden de texto es el de fechas.
    overdueMilestones:
      view.computed.vigentes.milestones.filter(
        (m) => m.status !== 'Completado' && m.date !== null && m.date < today,
      ).length + (view.computed.plant ? 0 : overdueKeyDates(view.schedule.keyDates, today).length),
    highRisks: view.raid.filter(
      (r) => (r.status ?? 'Abierto') !== 'Cerrado' && riskLevel(r, null).level === 'Alto',
    ).length,
    benefits:
      progress.length === 0
        ? null
        : { average: progress.reduce((a, b) => a + b, 0) / progress.length, measured: progress.length },
  };
}
