import { describe, expect, it } from 'vitest';
import { NO_FILTERS } from '../portfolio/aggregate-types';
import { highRisk, portfolioProject } from '../ui/portfolio/test-fixtures';
import { buildRisksReportData, type RisksReportOptions } from './risks-data';

// Datos del reporte de Riesgos (spec reportes-gerencia, CR-13, CR-17). Todo inventado.

const opts: RisksReportOptions = {
  cutoff: '2027-03-01',
  generatedLabel: '2027-03-01 09:30',
  filters: NO_FILTERS,
  includeClosed: false,
  status: 'vigentes',
  level: null,
};

const low = { ...highRisk('R-9'), probability: 1 as const, impact: 1 as const, mitigation: 'Vigilar' };
const projects = [
  portfolioProject('P-001', {
    general: { projectManager: 'Gerente Uno' },
    raid: [highRisk('R-1'), { ...highRisk('R-2'), status: 'Cerrado' }, low],
  }),
  portfolioProject('P-002', {
    general: { projectManager: 'Gerente Dos' },
    raid: [
      { ...highRisk('R-3'), mitigation: 'Segundo proveedor' },
      highRisk('R-4'),
      { ...low, itemId: 'R-5', reviewDate: '2027-02-01' },
    ],
  }),
];

describe('datos del reporte de Riesgos', () => {
  it('cuenta abiertos, altos y sin mitigación; agrupa los altos y separa los que piden acción', () => {
    const data = buildRisksReportData(projects, opts);
    expect([data.total, data.high, data.unmitigated]).toEqual([5, 3, 2]);
    expect(data.byProject.map((p) => [p.key, p.high])).toEqual([
      ['P-002', 2],
      ['P-001', 1],
    ]);
    expect(data.action.map((a) => a.itemId).sort()).toEqual(['R-1', 'R-4', 'R-5']);
    expect(data.items).toHaveLength(5);
  });

  it('respeta los filtros del Tablero y los de la pestaña, y los dice', () => {
    const data = buildRisksReportData(projects, {
      ...opts,
      filters: { ...NO_FILTERS, manager: 'Gerente Dos' },
      level: 'Alto',
    });
    expect([data.total, data.high]).toEqual([2, 2]);
    expect(data.filtersText).toBe('Estado: Vigentes · Nivel: Alto · Gerente: Gerente Dos');
  });
});
