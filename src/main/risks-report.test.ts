import { describe, expect, it } from 'vitest';
import { NO_FILTERS } from '../modules/pmo/portfolio/aggregate-types';
import { buildRisksReportData } from '../modules/pmo/report/risks-data';
import { highRisk, portfolioProject } from '../modules/pmo/ui/portfolio/test-fixtures';
import { buildRisksReport, RISKS_REPORT_CSP } from './risks-report';

// HTML del reporte de Riesgos (spec reportes-gerencia, CR-13, CR-18). Todo inventado.

const html = (raid: ReturnType<typeof highRisk>[]) =>
  buildRisksReport(
    buildRisksReportData([portfolioProject('P-001', { raid })], {
      cutoff: '2027-03-01',
      generatedLabel: '2027-03-01 09:30',
      filters: NO_FILTERS,
      includeClosed: false,
      status: 'vigentes',
      level: null,
    }),
  );

describe('reporte HTML de Riesgos', () => {
  it('trae cifras, altos por proyecto, los que piden acción, detalle plegado y tema, sin red', () => {
    const out = html([highRisk('R-1')]);
    for (const text of [
      'Abiertos',
      'Altos',
      'Sin mitigación',
      'Altos por proyecto',
      'Piden acción',
      '01/03/2027',
    ])
      expect(out).toContain(text);
    expect(out).toContain('<details');
    expect(out).toContain('id="theme"');
    expect(out).toContain(RISKS_REPORT_CSP);
    expect(out).not.toMatch(/ style=|https?:\/\//);
  });

  it('sin elementos lo dice y no dibuja barras; el texto capturado se ve como texto', () => {
    expect(html([])).toContain('No hay elementos con estos filtros.');
    expect(html([])).not.toContain('<svg');
    const bad = html([{ ...highRisk('R-1'), description: '<script>x()</script>' }]);
    expect(bad).toContain('&lt;script&gt;x()&lt;/script&gt;');
    expect(bad).not.toContain('<script>x()');
  });
});
