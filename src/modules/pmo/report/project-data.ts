// Datos del reporte de Proyecto (spec reportes-gerencia, CR-12): puros. Parten de los del reporte ejecutivo y agregan
// lo que la pestaña Proyecto muestra de uno solo; ninguna regla es nueva.
import { classify } from '../domain/classify';
import { controlPoints } from '../domain/control-points';
import { pcState, type PcState } from '../portfolio/pc-state';
import { classificationInputOf, teamParamsOf } from '../portfolio/team-params';
import { resolveVigentes, riskMatrix, summarize } from '../portfolio/aggregate';
import { NO_FILTERS } from '../portfolio/aggregate-types';
import type { PortfolioProject } from '../portfolio/model';
import type { SignalName } from '../domain/health';
import type { HealthStatus } from '../domain/types';
import { buildExecutiveData, type ExecutiveOptions, type ExecutiveProject } from './executive-data';

export interface ProjectReportData extends ExecutiveProject {
  cutoff: string;
  generatedLabel: string;
  closed: boolean;
  manager: string | null;
  level: string | null;
  cause: SignalName | null;
  signals: { name: SignalName; status: HealthStatus | null; reason: string }[];
  /** Riesgos altos vigentes, de mayor a menor puntaje. */
  risks: {
    id: string | null;
    description: string | null;
    score: number | null;
    owner: string | null;
    reviewDate: string | null;
    reviewOverdue: boolean;
  }[];
  milestones: { name: string; date: string | null; status: string; overdue: boolean }[];
  /** Los siete Puntos de Control con lo de su registro; `null` en una planta o sin clasificar. */
  points: { n: number; state: PcState; label: string }[] | null;
}

export function buildProjectReportData(
  project: PortfolioProject,
  { cutoff, generatedLabel }: ExecutiveOptions,
): ProjectReportData {
  const only = [project];
  const opts = { cutoff, filters: NO_FILTERS, includeClosed: true };
  const base = buildExecutiveData(only, { cutoff, generatedLabel, includeClosed: true }).projects[0];
  const row = summarize(only, opts).rows[0];
  if (base === undefined || row === undefined) throw new Error('El resumen no listó el proyecto');
  const vigente = resolveVigentes(only, cutoff)[0] ?? project;
  const classification = classify(classificationInputOf(project), teamParamsOf(project));
  const points =
    row.isPlant || classification.kind !== 'classified'
      ? null
      : controlPoints(
          classification.level,
          project.classification.anchors,
          project.benefits.flatMap((b) => (b.type === null ? [] : [{ type: b.type }])),
        ).map((point) => ({ n: point.n, ...pcState(point, project) }));
  return {
    points,
    ...base,
    cutoff,
    generatedLabel,
    closed: row.closed,
    manager: row.manager,
    level: row.level,
    cause: row.healthCause,
    signals: row.signals.map(({ name, status, reason }) => ({ name, status, reason })),
    risks: riskMatrix(only, opts)
      .items.filter((r) => r.level === 'Alto')
      .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
      .map((r) => ({
        id: r.itemId,
        description: r.description,
        score: r.score,
        owner: r.owner,
        reviewDate: r.reviewDate,
        reviewOverdue: r.reviewOverdue,
      })),
    milestones: vigente.milestones
      .map((m) => ({
        name: m.name ?? m.milestoneId ?? 'Hito sin nombre',
        date: m.date,
        status: m.status ?? 'Sin estado',
        overdue: m.status !== 'Completado' && m.date !== null && m.date < cutoff,
      }))
      .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999')),
  };
}
