// Datos del reporte de Riesgos (spec reportes-gerencia, CR-13): puros. Salen de `riskMatrix` con los mismos filtros
// que la pestaña, así que las cifras coinciden con lo que se ve.
import type { RiskLevel } from '../domain/risk';
import { riskMatrix } from '../portfolio/aggregate';
import type { Filters, RiskItem, RiskStatusFilter } from '../portfolio/aggregate-types';
import type { PortfolioProject } from '../portfolio/model';

export interface RisksReportOptions {
  cutoff: string;
  generatedLabel: string;
  filters: Filters;
  includeClosed: boolean;
  status: RiskStatusFilter;
  level: RiskLevel | null;
}

export interface RisksReportData {
  cutoff: string;
  generatedLabel: string;
  filtersText: string;
  status: RiskStatusFilter;
  total: number;
  high: number;
  /** No cerrados sin mitigación escrita. */
  unmitigated: number;
  /** Proyectos con riesgos altos, de más a menos. */
  byProject: { key: string; name: string; high: number }[];
  /** No cerrados que piden algo: materializados, altos sin mitigación o con la revisión vencida. */
  action: (RiskItem & { why: string })[];
  items: RiskItem[];
}

const STATUS_TEXT: Record<RiskStatusFilter, string> = {
  vigentes: 'Vigentes',
  cerrados: 'Cerrados',
  todos: 'Todos',
};

const noPlan = (r: RiskItem): boolean => (r.mitigation ?? '').trim() === '';

function filtersText({ filters, includeClosed, status, level }: RisksReportOptions): string {
  return [
    `Estado: ${STATUS_TEXT[status]}`,
    level === null ? null : `Nivel: ${level}`,
    filters.file === null ? null : `Archivo: ${filters.file}`,
    filters.manager === null ? null : `Gerente: ${filters.manager}`,
    filters.projectType === null ? null : `Tipo: ${filters.projectType}`,
    filters.level === null ? null : `Gobierno: ${filters.level}`,
    filters.health === null ? null : `Salud: ${filters.health}`,
    includeClosed ? 'con proyectos cerrados' : null,
  ]
    .filter((x) => x !== null)
    .join(' · ');
}

export function buildRisksReportData(
  projects: PortfolioProject[],
  options: RisksReportOptions,
): RisksReportData {
  const { cutoff, generatedLabel, filters, includeClosed, status, level } = options;
  const items = riskMatrix(projects, { cutoff, filters, includeClosed, status, level }).items;
  const byProject = new Map<string, { key: string; name: string; high: number }>();
  for (const r of items) {
    if (r.level !== 'Alto') continue;
    const row = byProject.get(r.projectKey) ?? { key: r.projectKey, name: r.projectName, high: 0 };
    row.high += 1;
    byProject.set(r.projectKey, row);
  }
  const action = items.flatMap((r) => {
    if (r.status === 'Cerrado') return [];
    const why = [
      r.status === 'Materializado' ? 'Materializado' : null,
      r.level === 'Alto' && noPlan(r) ? 'Alto sin mitigación' : null,
      r.reviewOverdue ? 'Revisión vencida' : null,
    ].filter((x) => x !== null);
    return why.length === 0 ? [] : [{ ...r, why: why.join(' · ') }];
  });
  return {
    cutoff,
    generatedLabel,
    filtersText: filtersText(options),
    status,
    total: items.length,
    high: items.filter((r) => r.level === 'Alto').length,
    unmitigated: items.filter((r) => r.status !== 'Cerrado' && noPlan(r)).length,
    byProject: [...byProject.values()].sort((a, b) => b.high - a.high || a.key.localeCompare(b.key)),
    action: action.sort((a, b) => (b.score ?? -1) - (a.score ?? -1)),
    items: [...items].sort((a, b) => (b.score ?? -1) - (a.score ?? -1)),
  };
}
