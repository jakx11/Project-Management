import { describe, expect, it } from 'vitest';
import { summarize } from '../portfolio/aggregate';
import { NO_FILTERS } from '../portfolio/aggregate-types';
import type { PlantDigest } from '../../../shared/plant/types';
import { highRisk, portfolioProject } from '../ui/portfolio/test-fixtures';
import type { PortfolioProject } from '../portfolio/model';
import { buildExecutiveData } from './executive-data';

// Datos del reporte ejecutivo (spec reporte-ejecutivo, tabla de datos y criterio 2). Todo inventado.
// Las cifras deben coincidir con las del Tablero: se comparan con `summarize`.

const CUT = '2027-03-01';
const GENERATED = '2027-03-01 09:30';

const decision = (n: 1 | 2 | 3, decision: 'Aprobar' | 'Pendiente', plannedDate: string | null) => ({
  n,
  plannedDate,
  actualDate: null,
  decision,
  approver: null,
  cyberOtConformity: 'No aplica' as const,
  notes: null,
});

const digest = (over: Partial<PlantDigest> = {}): PlantDigest => ({
  plantName: 'Planta inventada',
  modality: null,
  sections: null,
  opsRep: null,
  checklistPct: 40,
  done: 4,
  pending: 6,
  gatesReady: 1,
  nextStep: null,
  keyDates: [],
  cod: null,
  answered: 0,
  steps: [
    { n: 1, name: 'Paso uno', done: 3, active: 3, gateReady: true },
    { n: 2, name: 'Paso dos', done: 1, active: 7, gateReady: false },
  ],
  ...over,
});

const projects = () => [
  portfolioProject('P-001', {
    general: {
      name: 'Centro de datos',
      scheduleProgressPct: 60,
      approvedBudgetUsd: 1000,
      executedBudgetUsd: 500,
    },
    controlPoints: [decision(1, 'Aprobar', '2027-01-10'), decision(2, 'Pendiente', '2027-03-11')],
  }),
  portfolioProject('P-002', {
    general: { name: 'Red', scheduleProgressPct: null, approvedBudgetUsd: 1000, executedBudgetUsd: 1000 },
    raid: [highRisk('R1'), highRisk('R2')],
  }),
  portfolioProject('P-003', {
    general: { name: 'Cerrado', status: 'Cerrado', phase: 'Cierre', scheduleProgressPct: 100 },
  }),
  portfolioProject('P-004', { general: { name: 'Planta Sol' }, plantDigest: digest() }),
];

const build = () => buildExecutiveData(projects(), { cutoff: CUT, generatedLabel: GENERATED });
const tablero = () => summarize(projects(), { cutoff: CUT, filters: NO_FILTERS, includeClosed: false });

describe('buildExecutiveData', () => {
  it('trae los mismos proyectos, salud y riesgos altos que el Tablero', () => {
    const data = build();
    const s = tablero();
    expect(data.projects.map((p) => p.key)).toEqual(s.rows.map((r) => r.key).sort());
    for (const row of s.rows) {
      const p = data.projects.find((x) => x.key === row.key);
      expect(p?.health).toBe(row.health);
      expect(p?.highRisks).toBe(row.highRisks);
      expect(p?.progressPct).toBe(row.progressPct);
      expect(p?.executedPct).toBe(row.executedPct);
    }
  });

  it('no incluye los proyectos cerrados', () => {
    expect(build().projects.map((p) => p.key)).not.toContain('P-003');
  });

  it('lleva el corte y la hora de generación', () => {
    const data = build();
    expect(data.cutoff).toBe(CUT);
    expect(data.generatedLabel).toBe(GENERATED);
  });

  it('da el avance a un proyecto sin dato como null (no entra en el promedio)', () => {
    expect(build().projects.find((p) => p.key === 'P-002')?.progressPct).toBeNull();
  });

  it('suma el presupuesto en USD', () => {
    const p = build().projects.find((x) => x.key === 'P-001');
    expect(p?.approvedUsd).toBe(1000);
    expect(p?.executedUsd).toBe(500);
  });

  it('da la ruta de Puntos de Control: aprobado, próximo y sin llegar', () => {
    const p = build().projects.find((x) => x.key === 'P-001');
    expect(p?.route?.slice(0, 3)).toEqual(['A', 'P', '']);
    expect(p?.nextPc).toEqual({ n: 2, date: '2027-03-11', days: 10 });
  });

  it('un PC que no aplica (Simple sin beneficio en dinero) sale como N, no como aprobado', () => {
    const all: PortfolioProject['controlPoints'] = ([1, 2, 3, 4, 5, 6, 7] as const).map((n) => ({
      n,
      plannedDate: null,
      actualDate: null,
      decision: 'Aprobar' as const,
      approver: null,
      cyberOtConformity: 'No aplica' as const,
      notes: null,
    }));
    const base = portfolioProject('P-009');
    const one: typeof base.classification.factors = {
      ...base.classification.factors,
      businessImpact: 1 as const,
      techComplexity: 1 as const,
      implementationComplexity: 1 as const,
      dependencies: 1 as const,
      operationalCriticality: 1 as const,
      areasInvolved: 1 as const,
      vendorCount: 1 as const,
      residualRisk: 1 as const,
    };
    const simple = { ...base, classification: { ...base.classification, factors: one }, controlPoints: all };
    const p = buildExecutiveData([simple], { cutoff: CUT, generatedLabel: GENERATED }).projects[0];
    expect(p?.route).toEqual(['A', 'A', 'A', 'A', 'A', 'A', 'N']);
  });

  it('deja el próximo PC sin fecha como fecha null', () => {
    const p = build().projects.find((x) => x.key === 'P-002');
    expect(p?.nextPc?.date).toBeNull();
    expect(p?.nextPc?.days).toBeNull();
  });

  it('la matriz cuenta los riesgos vigentes por probabilidad e impacto', () => {
    const p = build().projects.find((x) => x.key === 'P-002');
    expect(p?.matrix.reduce((n, c) => n + c.n, 0)).toBe(2);
    expect(p?.matrix[0]).toMatchObject({ p: 5, i: 4, n: 2, z: 'Alto' });
  });

  it('una planta lleva sus 12 pasos y no la ruta PC', () => {
    const p = build().projects.find((x) => x.key === 'P-004');
    expect(p?.route).toBeNull();
    expect(p?.nextPc).toBeNull();
    expect(p?.plant?.steps).toEqual([
      { n: 1, name: 'Paso uno', done: 3, active: 3, gateReady: true },
      { n: 2, name: 'Paso dos', done: 1, active: 7, gateReady: false },
    ]);
  });

  it('los datos de un proyecto sin planta no traen planta', () => {
    expect(build().projects.find((p) => p.key === 'P-001')?.plant).toBeNull();
  });

  it('con otro corte cambian los días al próximo PC', () => {
    const data = buildExecutiveData(projects(), { cutoff: '2027-03-06', generatedLabel: GENERATED });
    expect(data.projects.find((p) => p.key === 'P-001')?.nextPc?.days).toBe(5);
  });
});
