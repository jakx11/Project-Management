// Datos del reporte de Hitos y beneficios (spec reportes-gerencia, CR-14): puros, con los mismos agregados que la
// pestaña.
import {
  benefitsByProject,
  benefitsByType,
  milestoneAlerts,
  resolveVigentes,
  summarize,
} from '../portfolio/aggregate';
import type { Filters, MilestoneAlert, ProjectBenefits } from '../portfolio/aggregate-types';
import type { PortfolioProject } from '../portfolio/model';
import { boardFiltersText } from './filters-text';

export interface MilestonesReportOptions {
  cutoff: string;
  generatedLabel: string;
  filters: Filters;
  includeClosed: boolean;
  /** El tipo elegido en la pestaña; `null` = todos. */
  benefitType: string | null;
}

export interface TimelineRow {
  key: string;
  name: string;
  /** Posición (0 a 100) en el eje común. */
  marks: { pct: number; state: 'done' | 'late' | 'due'; label: string }[];
}

export interface MilestonesReportData {
  cutoff: string;
  generatedLabel: string;
  filtersText: string;
  done: number;
  total: number;
  overdue: MilestoneAlert[];
  upcoming: MilestoneAlert[];
  range: { from: string; to: string } | null;
  todayPct: number;
  timeline: TimelineRow[];
  benefits: ProjectBenefits[];
}

const addDays = (iso: string, days: number): string =>
  new Date(Date.parse(iso) + days * 86_400_000).toISOString().slice(0, 10);

export function buildMilestonesReportData(
  projects: PortfolioProject[],
  options: MilestonesReportOptions,
): MilestonesReportData {
  const { cutoff, generatedLabel, filters, includeClosed } = options;
  const opts = { cutoff, filters, includeClosed };
  const visible = new Set(summarize(projects, opts).rows.map((r) => r.key));
  const shown = resolveVigentes(projects, cutoff).filter((p) => visible.has(p.key));
  const all = shown.flatMap((p) => p.milestones);
  const alerts = milestoneAlerts(projects, opts);
  // El eje sale de los hitos, no de las fechas del proyecto: un proyecto sin ellas no pierde sus hitos.
  const dates = [cutoff, ...all.flatMap((m) => (m.date === null ? [] : [m.date]))].sort();
  const range =
    dates.length === 1
      ? null
      : { from: addDays(dates[0] ?? cutoff, -8), to: addDays(dates.at(-1) ?? cutoff, 8) };
  const at = (iso: string): number => {
    if (range === null) return 0;
    const span = Date.parse(range.to) - Date.parse(range.from);
    return Math.min(100, Math.max(0, ((Date.parse(iso) - Date.parse(range.from)) / span) * 100));
  };
  const picked = benefitsByType(projects, opts).some((t) => t.type === options.benefitType && t.count > 0)
    ? options.benefitType
    : null;
  return {
    cutoff,
    generatedLabel,
    filtersText: [
      ...boardFiltersText(filters, includeClosed),
      picked === null ? null : `Beneficios: ${picked}`,
    ]
      .filter((x) => x !== null)
      .join(' · '),
    done: all.filter((m) => m.status === 'Completado').length,
    total: all.length,
    overdue: alerts.overdue,
    upcoming: alerts.upcoming,
    range,
    todayPct: at(cutoff),
    timeline: shown.flatMap((p) => {
      const dated = p.milestones.flatMap((m) => (m.date === null ? [] : [{ ...m, date: m.date }]));
      if (dated.length === 0) return [];
      return [
        {
          key: p.key,
          name: p.general.name ?? p.key,
          marks: dated
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((m) => ({
              pct: at(m.date),
              state:
                m.status === 'Completado'
                  ? ('done' as const)
                  : m.date < cutoff
                    ? ('late' as const)
                    : ('due' as const),
              label: `${m.date.split('-').reverse().join('/')} ${m.name}`,
            })),
        },
      ];
    }),
    benefits: benefitsByProject(projects, { ...opts, benefitType: picked }),
  };
}
