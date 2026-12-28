import { describe, expect, it } from 'vitest';
import { highRisk, portfolioProject } from '../ui/portfolio/test-fixtures';
import { buildProjectReportData } from './project-data';

// Datos del reporte de Proyecto (spec reportes-gerencia, CR-12, CR-17). Todo inventado.

const opts = { cutoff: '2027-03-01', generatedLabel: '2027-03-01 09:30' };

describe('datos del reporte de Proyecto', () => {
  it('trae salud con sus señales, presupuesto, riesgos altos vigentes e hitos al corte', () => {
    const data = buildProjectReportData(
      portfolioProject('P-001', {
        general: { approvedBudgetUsd: 1000, executedBudgetUsd: 610, scheduleProgressPct: 46 },
        raid: [highRisk('R-1'), { ...highRisk('R-2'), status: 'Cerrado' }],
        milestones: [
          {
            milestoneId: 'H1',
            name: 'Arranque',
            owner: null,
            date: '2027-02-01',
            acceptanceCriteria: null,
            status: 'En riesgo',
          },
        ],
      }),
      opts,
    );
    expect([data.progressPct, data.executedPct, data.highRisks]).toEqual([46, 61, 1]);
    expect(data.signals).toHaveLength(4);
    expect(data.risks.map((r) => r.id)).toEqual(['R-1']);
    expect(data.milestones).toEqual([
      { name: 'Arranque', date: '2027-02-01', status: 'En riesgo', overdue: true },
    ]);
    expect(data.matrix).toEqual([{ p: 5, i: 4, n: 1, z: 'Alto' }]);
  });

  it('cada Punto de Control dice lo de su registro, como la pestaña', () => {
    const pc = (n: 1 | 3 | 4, decision: 'Aprobar' | 'Pendiente', veto = false) => ({
      n,
      plannedDate: null,
      actualDate: null,
      decision,
      approver: null,
      cyberOtConformity: veto ? ('Veto' as const) : ('No aplica' as const),
      notes: null,
    });
    const source = portfolioProject('P-003');
    const data = buildProjectReportData(
      { ...source, controlPoints: [pc(1, 'Aprobar'), pc(3, 'Aprobar'), pc(4, 'Pendiente', true)] },
      opts,
    );
    expect(data.points?.map((p) => p.label).slice(0, 4)).toEqual([
      'Aprobado',
      'Pendiente',
      'Aprobado',
      'Bloqueado por veto Ciber/OT',
    ]);
  });

  it('un proyecto cerrado también tiene su reporte', () => {
    const data = buildProjectReportData(portfolioProject('P-002', { general: { status: 'Cerrado' } }), opts);
    expect([data.key, data.closed]).toEqual(['P-002', true]);
  });
});
