import { describe, expect, it } from 'vitest';
import { highRisk, portfolioProject } from '../modules/pmo/ui/portfolio/test-fixtures';
import { buildProjectReportData } from '../modules/pmo/report/project-data';
import { buildProjectReport, PROJECT_REPORT_CSP } from './project-report';

// HTML del reporte de Proyecto (spec reportes-gerencia, CR-12, CR-18). Todo inventado.

const html = (over = {}) =>
  buildProjectReport(
    buildProjectReportData(portfolioProject('P-001', over), {
      cutoff: '2027-03-01',
      generatedLabel: '2027-03-01 09:30',
    }),
  );

describe('reporte HTML de Proyecto', () => {
  it('trae salud, avance, presupuesto, riesgos altos, ruta, matriz, detalle plegado y tema', () => {
    const out = html({ raid: [highRisk('R-1')] });
    for (const text of [
      'Salud',
      'Avance',
      'Presupuesto',
      'Riesgos altos',
      'Puntos de Control',
      'probabilidad',
    ])
      expect(out).toContain(text);
    expect(out).toContain('<details');
    expect(out).toContain('id="theme"');
    expect(out).toContain('01/03/2027');
    expect(out).toContain(PROJECT_REPORT_CSP);
    expect(out).not.toMatch(/ style=|https?:\/\//);
  });

  it('el texto capturado se ve como texto', () => {
    const out = html({ general: { name: '<img src=x onerror=1>' } });
    expect(out).toContain('&lt;img src=x onerror=1&gt;');
    expect(out).not.toContain('<img src=x');
  });
});

it('las cifras y la matriz salen de los datos (CR-12)', () => {
  const data = buildProjectReportData(portfolioProject('P-001', { raid: [highRisk('R-1')] }), {
    cutoff: '2027-03-01',
    generatedLabel: '2027-03-01 09:30',
  });
  const out = buildProjectReport({
    ...data,
    progressPct: 41,
    executedPct: 63,
    approvedUsd: 1000,
    executedUsd: 630,
  });
  expect(out).toContain('41 %');
  expect(out).toContain('63 %');
  expect(out).toContain('USD 630 de USD 1,000');
  expect(out).toMatch(/<div class="alto" title="Probabilidad \d, impacto \d">1<\/div>/);
});
