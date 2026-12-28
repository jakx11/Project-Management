import { describe, expect, it } from 'vitest';
import { NO_FILTERS } from '../modules/pmo/portfolio/aggregate-types';
import type { PortfolioProject } from '../modules/pmo/portfolio/model';
import { buildMilestonesReportData } from '../modules/pmo/report/milestones-data';
import { portfolioProject } from '../modules/pmo/ui/portfolio/test-fixtures';
import { buildMilestonesReport, MILESTONES_REPORT_CSP } from './milestones-report';

// HTML del reporte de Hitos y beneficios (spec reportes-gerencia, CR-14, CR-18). Todo inventado.

const html = (over: Partial<PortfolioProject>) =>
  buildMilestonesReport(
    buildMilestonesReportData(
      [
        portfolioProject('P-001', {
          general: { startDate: '2026-10-01', plannedEndDate: '2027-03-31' },
          ...over,
        }),
      ],
      {
        cutoff: '2026-12-06',
        generatedLabel: '2026-12-06 09:30',
        filters: NO_FILTERS,
        includeClosed: false,
        benefitType: null,
      },
    ),
  );

const benefit = {
  name: '<b>Cultura</b>',
  type: null,
  kpi: null,
  baseline: null,
  target: null,
  measurementDate: null,
  actual: null,
  status: 'En curso',
};

describe('reporte HTML de Hitos y beneficios', () => {
  it('trae cifras, línea de tiempo, listas y beneficios; lo no numérico va en texto, sin red', () => {
    const out = html({
      milestones: [
        {
          milestoneId: null,
          name: 'Tarde',
          owner: null,
          date: '2026-11-20',
          acceptanceCriteria: null,
          status: 'Saludable',
        },
      ],
      benefits: [benefit],
    });
    for (const text of [
      'Hitos cumplidos',
      '0 de 1',
      'Línea de tiempo',
      'Vencidos',
      'Próximos 30 días',
      'En curso',
    ])
      expect(out).toContain(text);
    expect(out).toContain('<circle class="late"');
    expect(out).toContain('&lt;b&gt;Cultura&lt;/b&gt;');
    expect(out).toContain(MILESTONES_REPORT_CSP);
    expect(out).toContain('id="theme"');
    expect(out).not.toMatch(/ style=|https?:\/\/(?!www\.w3\.org)/);
  });

  it('sin hitos ni beneficios lo dice y no dibuja la línea', () => {
    const out = html({ milestones: [], benefits: [] });
    expect(out).toContain('Sin hitos con fecha.');
    expect(out).toContain('Sin beneficios registrados.');
    expect(out).not.toContain('<circle');
  });
});

it('un beneficio con valores numéricos dibuja su avance frente a la meta (CR-14)', () => {
  const out = html({ benefits: [{ ...benefit, baseline: 100, target: 0, actual: 75 }] });
  expect(out).toContain('<rect class="r-bar" width="25" height="10"/>');
  expect(out).toContain('25 %');
});
