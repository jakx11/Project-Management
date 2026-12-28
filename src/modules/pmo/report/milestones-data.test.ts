import { describe, expect, it } from 'vitest';
import { NO_FILTERS } from '../portfolio/aggregate-types';
import type { PortfolioProject } from '../portfolio/model';
import { portfolioProject } from '../ui/portfolio/test-fixtures';
import { buildMilestonesReportData, type MilestonesReportOptions } from './milestones-data';

// Datos del reporte de Hitos y beneficios (spec reportes-gerencia, CR-14, CR-17). Todo inventado.

const opts: MilestonesReportOptions = {
  cutoff: '2026-12-06',
  generatedLabel: '2026-12-06 09:30',
  filters: NO_FILTERS,
  includeClosed: false,
  benefitType: null,
};

const ms = (name: string, date: string | null, status: 'Saludable' | 'Completado') => ({
  milestoneId: null,
  name,
  owner: null,
  date,
  acceptanceCriteria: null,
  status,
});
const ben = (
  name: string,
  type: PortfolioProject['benefits'][number]['type'],
  actual: number | null,
  status: string | null = null,
) => ({ name, type, kpi: null, baseline: 0, target: 100, measurementDate: null, actual, status });

const projects = [
  portfolioProject('P-001', {
    general: { startDate: '2026-10-01', plannedEndDate: '2027-03-31' },
    milestones: [
      ms('Hecho', '2026-11-01', 'Completado'),
      ms('Tarde', '2026-11-20', 'Saludable'),
      ms('Pronto', '2026-12-10', 'Saludable'),
      ms('Sin fecha', null, 'Saludable'),
    ],
    benefits: [ben('Ahorro', 'Ahorro de costos', 25), ben('Cultura', null, null, 'En curso')],
  }),
];

describe('datos del reporte de Hitos y beneficios', () => {
  it('cuenta cumplidos, vencidos y próximos, sitúa la línea de tiempo y mide los beneficios', () => {
    const data = buildMilestonesReportData(projects, opts);
    expect([data.done, data.total]).toEqual([1, 4]);
    expect(data.overdue.map((m) => m.name)).toEqual(['Tarde']);
    expect(data.upcoming.map((m) => m.name)).toEqual(['Pronto']);
    expect(data.timeline[0]?.marks.map((m) => m.state)).toEqual(['done', 'late', 'due']);
    expect(data.todayPct).toBeGreaterThan(0);
    expect(data.todayPct).toBeLessThan(100);
    expect(data.benefits[0]?.benefits.map((b) => b.progressPct)).toEqual([25, null]);
  });

  it('un proyecto sin fecha de inicio ni fin también sale en la línea de tiempo', () => {
    const data = buildMilestonesReportData(
      [
        portfolioProject('P-009', {
          general: { startDate: null, plannedEndDate: null },
          milestones: [ms('Suelto', '2026-11-20', 'Saludable')],
        }),
      ],
      opts,
    );
    expect(data.timeline[0]?.marks.map((m) => m.label)).toEqual(['20/11/2026 Suelto']);
  });

  it('los filtros del Tablero quitan de verdad cifras, línea y beneficios', () => {
    const data = buildMilestonesReportData(projects, {
      ...opts,
      filters: { ...NO_FILTERS, manager: 'Nadie' },
    });
    expect([data.total, data.overdue.length, data.timeline.length, data.benefits.length]).toEqual([
      0, 0, 0, 0,
    ]);
  });

  it('respeta el tipo de beneficio elegido; uno que no existe deja de filtrar, como la pestaña', () => {
    const picked = buildMilestonesReportData(projects, { ...opts, benefitType: 'Ahorro de costos' });
    expect(picked.benefits[0]?.benefits.map((b) => b.name)).toEqual(['Ahorro']);
    expect(picked.filtersText).toBe('Beneficios: Ahorro de costos');
    const gone = buildMilestonesReportData(projects, { ...opts, benefitType: 'Cumplimiento normativo' });
    expect(gone.benefits[0]?.benefits).toHaveLength(2);
    expect(gone.filtersText).toBe('');
  });
});
