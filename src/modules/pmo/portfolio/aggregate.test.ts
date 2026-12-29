import { DEFAULT_SCHEDULE_FIELDS } from '../model';
import { describe, expect, it } from 'vitest';
import {
  benefitsByProject,
  benefitsByType,
  calendarEntries,
  lifecycleCounts,
  milestoneAlerts,
  nextControlPoints,
  resolveVigentes,
  riskMatrix,
  scatterPoints,
  summarize,
  topRisks,
} from './aggregate';
import { NO_FILTERS, type Filters, type SummaryOptions } from './aggregate-types';
import type { PortfolioProject } from './model';
import type { ScheduleDigest } from '../schedule/vigentes';
import { standardRanges, standardWeights } from './team-params';
import { digest as transferDigestOf } from '../transfer/digest';
import { newTransfer } from '../transfer/template';
import type { TransferDigest, Verdict } from '../transfer/types';

// Proyectos construidos con el modelo real; el dominio no se simula. Todo es inventado.

type Patch = {
  general?: Partial<PortfolioProject['general']>;
  classification?: Partial<PortfolioProject['classification']>;
  source?: Partial<PortfolioProject['source']>;
} & Partial<Omit<PortfolioProject, 'general' | 'classification' | 'source'>>;

function proj(id: string, patch: Patch = {}): PortfolioProject {
  const { general, classification, source, ...rest } = patch;
  return {
    key: id,
    sourceId: id,
    source: {
      file: 'equipo-a.xlsx',
      label: 'Equipo A',
      author: 'Autor Uno',
      updatedAt: '2027-03-01T10:00:00.000Z',
      format: 'xlsx',
      ...source,
    },
    general: {
      ...DEFAULT_SCHEDULE_FIELDS,
      name: `Proyecto ${id}`,
      businessOwner: 'Área Uno',
      itBusinessPartner: null,
      projectManager: 'Gerente Uno',
      sponsor: null,
      location: null,
      phase: 'Ejecución',
      status: 'Activo',
      startDate: '2027-01-04',
      plannedEndDate: '2027-07-03',
      approvedBudgetUsd: 400_000,
      executedBudgetUsd: 100_000,
      scheduleProgressPct: 30,
      pendingDecision: null,
      statusComment: null,
      projectType: 'Aplicaciones',
      ...general,
    },
    classification: {
      factors: {
        businessImpact: 3,
        techComplexity: 3,
        implementationComplexity: 3,
        dependencies: 3,
        operationalCriticality: 3,
        areasInvolved: 3,
        vendorCount: 3,
        residualRisk: 3,
      },
      techChecklist: null,
      techForced: true,
      anchors: { cyber: 1, ot: 1, regulatory: 1, continuity: 1 },
      ...classification,
    },
    weights: standardWeights(),
    weightsSource: 'estándar',
    ranges: standardRanges(),
    rangesSource: 'estándar',
    controlPoints: [],
    milestones: [],
    raid: [],
    tests: [],
    benefits: [],
    scheduleDigest: null,
    transferDigest: null,
    transferIssue: null,
    warnings: [],
    ...rest,
  };
}

const highRisk = (itemId: string, over: Partial<PortfolioProject['raid'][number]> = {}) => ({
  itemId,
  type: 'Riesgo' as const,
  description: `Riesgo ${itemId}`,
  probability: 5 as const,
  impact: 4 as const,
  affectedAnchor: null,
  owner: 'Dueño Uno',
  mitigation: null,
  triggerEvent: null,
  contingency: null,
  reviewDate: null,
  status: 'Abierto' as const,
  ...over,
});

const milestone = (
  milestoneId: string,
  date: string | null,
  status: 'Atención' | 'Completado' | 'Saludable',
) => ({
  milestoneId,
  name: `Hito ${milestoneId}`,
  owner: null,
  date,
  acceptanceCriteria: null,
  status,
});

const controlPoint = (n: 1 | 2, plannedDate: string | null, decision: 'Aprobar' | 'Pendiente') => ({
  n,
  plannedDate,
  actualDate: null,
  decision,
  approver: null,
  cyberOtConformity: 'No aplica' as const,
  notes: null,
});

const benefit = (actual: number) => ({
  name: `Beneficio ${actual}`,
  type: 'Ahorro de costos' as const,
  kpi: null,
  baseline: 0,
  target: 100,
  measurementDate: null,
  actual,
  status: null,
});

const opts = (
  over: Partial<Omit<SummaryOptions, 'filters'>> & { filters?: Partial<Filters> } = {},
): SummaryOptions => ({
  cutoff: '2027-03-01',
  includeClosed: false,
  ...over,
  filters: { ...NO_FILTERS, ...over.filters },
});

const keys = (projects: PortfolioProject[], o: SummaryOptions) =>
  summarize(projects, o).rows.map((r) => r.key);

describe('summarize: base', () => {
  it('sin proyectos devuelve estructuras vacías, no error', () => {
    const s = summarize([], opts());
    expect(s.rows).toEqual([]);
    expect(s.topRisks).toEqual([]);
    expect(s.kpis.projects).toEqual({
      total: 0,
      byLevel: { Simple: 0, Estándar: 0, Estratégico: 0 },
      unclassified: 0,
    });
    expect(s.kpis.health).toEqual({ Saludable: 0, Atención: 0, Crítico: 0 });
    expect(s.kpis.budget).toEqual({ approvedUsd: 0, executedUsd: 0, executedPct: null });
    expect(s.kpis.benefits).toEqual({ averageProgressPct: null, projects: 0 });
    expect(s.headline.active).toBe(0);
    expect(s.headline.text).toContain('Aún no hay proyectos');
  });

  it('una fila trae nivel, salud, avance, presupuesto y próximo PC calculados por el dominio', () => {
    const p = proj('P-1', {
      controlPoints: [controlPoint(1, '2027-01-04', 'Aprobar'), controlPoint(2, '2027-03-10', 'Pendiente')],
    });
    const [row] = summarize([p], opts()).rows;
    expect(row).toMatchObject({
      key: 'P-1',
      name: 'Proyecto P-1',
      manager: 'Gerente Uno',
      file: 'equipo-a.xlsx',
      level: 'Estándar',
      health: 'Saludable',
      healthCause: null,
      progressPct: 30,
      approvedBudgetUsd: 400_000,
      executedBudgetUsd: 100_000,
      executedPct: 25,
      highRisks: 0,
      overdueMilestones: 0,
    });
    expect(row?.nextControlPoint).toMatchObject({
      kind: 'next',
      n: 2,
      plannedDate: '2027-03-10',
      blockedByVeto: false,
      approvedCount: 1,
    });
    expect(row?.signals.map((s) => s.name)).toEqual(['Riesgos', 'Hitos', 'Calidad', 'Presupuesto']);
  });

  it('los seis indicadores suman sobre los proyectos visibles', () => {
    const a = proj('A', {
      raid: [highRisk('R1')],
      milestones: [milestone('H1', '2027-02-01', 'Atención')],
      benefits: [benefit(40), benefit(60)],
    });
    const b = proj('B', { general: { approvedBudgetUsd: 100_000, executedBudgetUsd: 50_000 } });
    const c = proj('C', { general: { startDate: null } });
    const k = summarize([a, b, c], opts()).kpis;
    expect(k.projects).toEqual({
      total: 3,
      byLevel: { Simple: 0, Estándar: 2, Estratégico: 0 },
      unclassified: 1,
    });
    expect(k.health).toEqual({ Saludable: 1, Atención: 1, Crítico: 1 });
    expect(k.budget).toEqual({
      approvedUsd: 900_000,
      executedUsd: 250_000,
      executedPct: (250_000 / 900_000) * 100,
    });
    expect(k.highRisks).toEqual({ count: 1, projects: 1 });
    expect(k.overdueMilestones).toEqual({ count: 1 });
    expect(k.benefits).toEqual({ averageProgressPct: 50, projects: 1 });
  });
});

describe('AC5: riesgo Alto vigente', () => {
  const withRisk = proj('R', { raid: [highRisk('R1')] });
  const calm = proj('Q');

  it('aparece al filtrar por salud Crítico y figura en topRisks', () => {
    const s = summarize([withRisk, calm], opts({ filters: { health: 'Crítico' } }));
    expect(s.rows.map((r) => r.key)).toEqual(['R']);
    expect(s.rows[0]?.health).toBe('Crítico');
    expect(s.rows[0]?.healthCause).toBe('Riesgos');
    expect(s.rows[0]?.highRisks).toBe(1);
    expect(s.topRisks).toHaveLength(1);
    expect(s.topRisks[0]).toMatchObject({
      projectKey: 'R',
      projectName: 'Proyecto R',
      itemId: 'R1',
      score: 20,
      level: 'Alto',
      status: 'Abierto',
    });
  });

  it('un riesgo cerrado no es vigente; el ancla afectada lo vuelve Alto sin puntaje', () => {
    const closed = proj('C', { raid: [highRisk('R2', { status: 'Cerrado' })] });
    const anchor = proj('N', {
      raid: [highRisk('R3', { probability: null, impact: null, affectedAnchor: 'cyber' })],
    });
    const s = summarize([closed, anchor], opts());
    expect(s.topRisks.map((r) => r.itemId)).toEqual(['R3']);
    expect(s.topRisks[0]?.score).toBeNull();
    expect(s.kpis.highRisks).toEqual({ count: 1, projects: 1 });
  });

  it('un elemento RAID sin estado cuenta como vigente', () => {
    const p = proj('S', { raid: [highRisk('R7', { status: null })] });
    const s = summarize([p], opts());
    expect(s.topRisks[0]).toMatchObject({ itemId: 'R7', status: 'Abierto' });
  });

  it('ordena por puntaje descendente y marca la revisión vencida con el corte', () => {
    const p = proj('X', {
      raid: [
        highRisk('R4', { probability: 4, impact: 4, reviewDate: '2027-02-20' }),
        highRisk('R5', { probability: 5, impact: 5, reviewDate: '2027-04-01' }),
        highRisk('R6', { probability: 1, impact: 1 }),
        highRisk('R8', { probability: null, impact: null, affectedAnchor: 'ot' }),
      ],
    });
    const s = summarize([p], opts());
    expect(s.topRisks.map((r) => [r.itemId, r.score, r.reviewOverdue])).toEqual([
      ['R5', 25, false],
      ['R4', 16, true],
      ['R8', null, false],
    ]);
  });

  it('un proyecto filtrado fuera no aporta riesgos', () => {
    expect(summarize([withRisk, calm], opts({ filters: { health: 'Saludable' } })).topRisks).toEqual([]);
  });
});

describe('AC6: fecha de corte', () => {
  const p = proj('M', { milestones: [milestone('H1', '2027-03-15', 'Saludable')] });

  it('cambiar el corte vuelve vencido el hito pendiente y recalcula la salud', () => {
    const before = summarize([p], opts({ cutoff: '2027-03-01' }));
    expect(before.rows[0]?.overdueMilestones).toBe(0);
    expect(before.rows[0]?.health).toBe('Saludable');
    expect(before.kpis.overdueMilestones.count).toBe(0);

    const after = summarize([p], opts({ cutoff: '2027-03-16' }));
    expect(after.rows[0]?.overdueMilestones).toBe(1);
    expect(after.rows[0]?.health).toBe('Atención');
    expect(after.rows[0]?.healthCause).toBe('Hitos');
    expect(after.kpis.overdueMilestones.count).toBe(1);
  });

  it('el día del corte no está vencido; completado o sin fecha nunca vence', () => {
    const q = proj('Q', {
      milestones: [
        milestone('H1', '2027-03-15', 'Saludable'),
        milestone('H2', '2027-01-01', 'Completado'),
        milestone('H3', null, 'Saludable'),
      ],
    });
    expect(summarize([q], opts({ cutoff: '2027-03-15' })).rows[0]?.overdueMilestones).toBe(0);
    expect(summarize([q], opts({ cutoff: '2027-03-16' })).rows[0]?.overdueMilestones).toBe(1);
  });
});

describe('AC7: proyectos cerrados', () => {
  const open = proj('A');
  const closed = proj('Z', { general: { status: 'Cerrado' } });

  it('ocultos por omisión', () => {
    expect(keys([open, closed], opts())).toEqual(['A']);
    expect(summarize([open, closed], opts()).kpis.projects.total).toBe(1);
  });

  it('visibles con includeClosed y marcados', () => {
    const s = summarize([open, closed], opts({ includeClosed: true }));
    expect(s.rows.map((r) => [r.key, r.closed])).toEqual([
      ['A', false],
      ['Z', true],
    ]);
    expect(s.kpis.projects.total).toBe(2);
  });

  it('un proyecto en pausa no es cerrado', () => {
    expect(keys([proj('P', { general: { status: 'En pausa' } })], opts())).toEqual(['P']);
  });
});

describe('filtros', () => {
  const a = proj('A', {
    source: { file: 'a.xlsx' },
    general: { projectManager: 'Ana', projectType: 'Aplicaciones' },
  });
  const b = proj('B', {
    source: { file: 'b.json', format: 'json' },
    general: { projectManager: 'Beto', projectType: 'Infraestructura' },
    classification: { anchors: { cyber: 5, ot: 1, regulatory: 1, continuity: 1 } },
  });
  const c = proj('C', {
    general: { projectManager: null, projectType: null, startDate: null },
    source: { file: 'a.xlsx' },
  });
  const all = [a, b, c];

  it('por archivo', () => {
    expect(keys(all, opts({ filters: { file: 'a.xlsx' } }))).toEqual(['A', 'C']);
  });
  it('por gerente, incluido «Sin gerente»', () => {
    expect(keys(all, opts({ filters: { manager: 'Beto' } }))).toEqual(['B']);
    expect(keys(all, opts({ filters: { manager: 'Sin gerente' } }))).toEqual(['C']);
  });
  it('por tipo de proyecto, incluido «Sin tipo»', () => {
    expect(keys(all, opts({ filters: { projectType: 'Infraestructura' } }))).toEqual(['B']);
    expect(keys(all, opts({ filters: { projectType: 'Sin tipo' } }))).toEqual(['C']);
  });
  it('por nivel, incluido «Sin clasificar»', () => {
    expect(keys(all, opts({ filters: { level: 'Estratégico' } }))).toEqual(['B']);
    expect(keys(all, opts({ filters: { level: 'Estándar' } }))).toEqual(['A']);
    expect(keys(all, opts({ filters: { level: 'Sin clasificar' } }))).toEqual(['C']);
  });
  it('por salud', () => {
    const risky = proj('D', { raid: [highRisk('R1')] });
    expect(keys([...all, risky], opts({ filters: { health: 'Crítico' } }))).toEqual(['D']);
    expect(keys([...all, risky], opts({ filters: { health: 'Saludable' } }))).toEqual(['A', 'B', 'C']);
  });
  it('los filtros se combinan con Y', () => {
    expect(keys(all, opts({ filters: { file: 'a.xlsx', manager: 'Ana' } }))).toEqual(['A']);
    expect(keys(all, opts({ filters: { file: 'b.json', manager: 'Ana' } }))).toEqual([]);
  });
});

describe('orden de la tabla', () => {
  const crit = proj('C', {
    raid: [highRisk('R1')],
    general: { name: 'Beta', phase: 'Cierre', scheduleProgressPct: 90 },
  });
  const warn = proj('W', {
    milestones: [milestone('H1', '2027-02-01', 'Atención')],
    general: {
      name: 'Alfa',
      phase: 'Inicio',
      scheduleProgressPct: 10,
      approvedBudgetUsd: 100_000,
      executedBudgetUsd: 20_000,
    },
  });
  const good = proj('G', { general: { name: 'Gamma', phase: null, scheduleProgressPct: null } });
  const all = [good, warn, crit];
  const sorted = (column: NonNullable<SummaryOptions['sort']>['column'], direction: 'asc' | 'desc') =>
    keys(all, opts({ sort: { column, direction } }));

  it('por omisión: peor salud primero', () => {
    expect(keys(all, opts())).toEqual(['C', 'W', 'G']);
  });
  it('salud ascendente y descendente', () => {
    expect(sorted('health', 'asc')).toEqual(['G', 'W', 'C']);
    expect(sorted('health', 'desc')).toEqual(['C', 'W', 'G']);
  });
  it('por nombre', () => {
    expect(sorted('name', 'asc')).toEqual(['W', 'C', 'G']);
    expect(sorted('name', 'desc')).toEqual(['G', 'C', 'W']);
  });
  it('por avance, con vacíos siempre al final', () => {
    expect(sorted('progress', 'asc')).toEqual(['W', 'C', 'G']);
    expect(sorted('progress', 'desc')).toEqual(['C', 'W', 'G']);
  });
  it('por fase en el orden PULSE, sin fase al final', () => {
    expect(sorted('phase', 'asc')).toEqual(['W', 'C', 'G']);
    expect(sorted('phase', 'desc')).toEqual(['C', 'W', 'G']);
  });
  it('por presupuesto ejecutado (porcentaje del aprobado)', () => {
    // C y G: 100 000 / 400 000 = 25 %; W: 20 %.
    expect(sorted('budget', 'asc')).toEqual(['W', 'G', 'C']);
    expect(sorted('budget', 'desc')).toEqual(['G', 'C', 'W']);
  });
  it('por riesgos Altos', () => {
    expect(sorted('highRisks', 'desc')[0]).toBe('C');
    expect(sorted('highRisks', 'asc')[2]).toBe('C');
  });
  it('por nivel con los sin clasificar al final', () => {
    const strategic = proj('S', {
      classification: { anchors: { cyber: 5, ot: 1, regulatory: 1, continuity: 1 } },
    });
    const none = proj('N', { general: { startDate: null } });
    const list = [none, proj('E'), strategic];
    expect(keys(list, opts({ sort: { column: 'level', direction: 'asc' } }))).toEqual(['E', 'S', 'N']);
    expect(keys(list, opts({ sort: { column: 'level', direction: 'desc' } }))).toEqual(['S', 'E', 'N']);
  });
  it('por próximo PC, sin fecha al final', () => {
    const late = proj('L', { controlPoints: [controlPoint(1, '2027-05-01', 'Pendiente')] });
    const soon = proj('S', { controlPoints: [controlPoint(1, '2027-03-05', 'Pendiente')] });
    const none = proj('N', { controlPoints: [controlPoint(1, null, 'Pendiente')] });
    const list = [none, late, soon];
    expect(keys(list, opts({ sort: { column: 'nextControlPoint', direction: 'asc' } }))).toEqual([
      'S',
      'L',
      'N',
    ]);
    expect(keys(list, opts({ sort: { column: 'nextControlPoint', direction: 'desc' } }))).toEqual([
      'L',
      'S',
      'N',
    ]);
  });
  it('es estable: los empates conservan el orden de entrada en ambos sentidos', () => {
    const same = ['X1', 'X2', 'X3'].map((id) => proj(id, { general: { phase: 'Inicio' } }));
    expect(keys(same, opts({ sort: { column: 'phase', direction: 'asc' } }))).toEqual(['X1', 'X2', 'X3']);
    expect(keys(same, opts({ sort: { column: 'phase', direction: 'desc' } }))).toEqual(['X1', 'X2', 'X3']);
  });
});

describe('titular', () => {
  const crit = proj('C', { raid: [highRisk('R1')], milestones: [milestone('H1', '2027-02-01', 'Atención')] });
  const warn = proj('W', {
    milestones: [milestone('H1', '2027-02-01', 'Atención')],
    general: { projectManager: 'Ana' },
  });
  const good = proj('G', { general: { projectManager: 'Ana' } });
  const closed = proj('Z', { raid: [highRisk('R9')], general: { status: 'Cerrado' } });

  it('cuenta críticos, en atención y saludables de los proyectos no cerrados', () => {
    const h = summarize([crit, warn, good, closed], opts({ includeClosed: true })).headline;
    expect(h).toMatchObject({
      active: 3,
      critical: 1,
      attention: 1,
      healthy: 1,
      highRisks: 1,
      overdueMilestones: 2,
    });
    expect(h.text).toBe(
      '3 proyectos activos: 1 en estado crítico, 1 en atención y 1 saludables. 1 riesgo Alto vigente; 2 hitos vencidos.',
    );
  });
  it('solo el filtro de gerente lo afecta; los demás filtros no', () => {
    const byManager = summarize([crit, warn, good], opts({ filters: { manager: 'Ana' } })).headline;
    expect(byManager).toMatchObject({ active: 2, critical: 0 });
    expect(byManager.text.startsWith('Ana: 2 proyectos activos')).toBe(true);
    const byHealth = summarize([crit, warn, good], opts({ filters: { health: 'Crítico' } })).headline;
    expect(byHealth.active).toBe(3);
  });
  it('un solo proyecto va en singular y avisa los PC de los próximos 14 días', () => {
    const p = proj('P', { controlPoints: [controlPoint(1, '2027-03-15', 'Pendiente')] });
    const h = summarize([p], opts()).headline;
    expect(h.controlPointsNext14Days).toBe(1);
    expect(h.text).toBe(
      '1 proyecto activo: 0 en estado crítico, 0 en atención y 1 saludables. 0 riesgos Altos vigentes; 1 Punto de Control en los próximos 14 días.',
    );
    expect(summarize([p], opts({ cutoff: '2027-02-28' })).headline.controlPointsNext14Days).toBe(0);
    expect(summarize([p], opts({ cutoff: '2027-03-01' })).headline.controlPointsNext14Days).toBe(1);
    expect(summarize([p], opts({ cutoff: '2027-03-16' })).headline.controlPointsNext14Days).toBe(0);
  });
});

describe('EDGE-1: sin fechas o sin clasificar', () => {
  it('se lista con aviso, sin nivel, y no entra en el reparto por nivel', () => {
    const p = proj('N', { general: { startDate: null }, warnings: ['aviso del lector'] });
    const s = summarize([p, proj('E')], opts());
    const row = s.rows.find((r) => r.key === 'N');
    expect(row?.level).toBeNull();
    expect(row?.unclassifiedReason).toMatch(/^Sin clasificar: falta/);
    expect(row?.warnings).toContain('aviso del lector');
    expect(row?.warnings.some((w) => w.startsWith('Sin clasificar'))).toBe(true);
    expect(row?.warnings.some((w) => /sin inicio planificado o fin planificado del proyecto/i.test(w))).toBe(
      true,
    );
    expect(s.kpis.projects).toEqual({
      total: 2,
      byLevel: { Simple: 0, Estándar: 1, Estratégico: 0 },
      unclassified: 1,
    });
  });
  it('sin clasificar no hay matriz de Puntos de Control (como «Mis proyectos»): no hay próximo PC ni fecha', () => {
    // El dominio solo arma la matriz con nivel (`computeProject`: `controlPoints: null`); no se inventa una con Simple.
    const p = proj('N', {
      general: { startDate: null },
      controlPoints: [controlPoint(1, '2027-03-05', 'Pendiente')],
    });
    const row = summarize([p], opts()).rows[0];
    expect(row?.level).toBeNull();
    expect(row?.nextControlPoint).toEqual({
      kind: 'none',
      n: null,
      name: 'Sin matriz de Puntos de Control: el proyecto no está clasificado',
      plannedDate: null,
      blockedByVeto: false,
      approvedCount: 0,
      applicableCount: 0,
    });
    // No cuenta en «Puntos de Control de los próximos 14 días» del titular.
    expect(summarize([p], opts()).headline.controlPointsNext14Days).toBe(0);
  });
  it('un proyecto clasificado con fechas no lleva avisos nuevos', () => {
    expect(summarize([proj('E')], opts()).rows[0]?.warnings).toEqual([]);
  });
  it('sin calificaciones queda sin clasificar pero su salud sí se calcula', () => {
    const p = proj('U', {
      classification: { factors: { ...proj('x').classification.factors, businessImpact: null } },
      raid: [highRisk('R1')],
    });
    const row = summarize([p], opts()).rows[0];
    expect(row?.level).toBeNull();
    expect(row?.warnings.some((w) => /sin inicio planificado o fin planificado del proyecto/i.test(w))).toBe(
      false,
    );
    expect(row?.health).toBe('Crítico');
  });
  it('señales sin datos de presupuesto no calculan y no rompen', () => {
    const p = proj('B', {
      general: { approvedBudgetUsd: null, executedBudgetUsd: null, scheduleProgressPct: null },
    });
    const row = summarize([p], opts()).rows[0];
    expect(row?.signals.find((s) => s.name === 'Presupuesto')?.status).toBeNull();
    expect(row?.executedPct).toBeNull();
  });
});

describe('pureza', () => {
  it('no muta la entrada y da el mismo resultado dos veces', () => {
    const list = [
      proj('B', { raid: [highRisk('R1')] }),
      proj('A', { general: { status: 'Cerrado' } }),
      proj('C'),
    ];
    const snapshot = structuredClone(list);
    const o = opts({ includeClosed: true, sort: { column: 'name', direction: 'asc' } });
    const first = summarize(list, o);
    const second = summarize(list, o);
    expect(list).toEqual(snapshot);
    expect(second).toEqual(first);
  });
  it('el corte viene siempre del argumento: el resultado lo refleja', () => {
    const p = proj('M', { milestones: [milestone('H1', '2027-03-15', 'Saludable')] });
    const s = summarize([p], opts({ cutoff: '2027-03-20' }));
    expect(s.cutoff).toBe('2027-03-20');
    expect(s.rows[0]?.overdueMilestones).toBe(1);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// T111: agregados de cada pestaña. Las reglas (umbrales, nivel, salud) las pone el dominio; aquí solo se comprueba
// que se usan, no que se reimplementan.

const closed = (id: string, patch: Patch = {}) =>
  proj(id, { ...patch, general: { status: 'Cerrado', ...patch.general } });
const ids = (list: { key?: string; projectKey?: string }[]) => list.map((x) => x.key ?? x.projectKey);

describe('scatterPoints (avance contra presupuesto ejecutado)', () => {
  it('un punto por proyecto con avance, ejecutado, salud y nivel; posición acotada a 0–100', () => {
    const a = proj('A'); // 30 % de avance, 100 000 de 400 000 = 25 %
    const b = proj('B', { general: { scheduleProgressPct: 140, executedBudgetUsd: 600_000 } }); // 150 %
    const { points, missing } = scatterPoints([a, b], opts());
    expect(missing).toEqual([]);
    expect(points[0]).toEqual({
      key: 'A',
      name: 'Proyecto A',
      health: 'Saludable',
      level: 'Estándar',
      progressPct: 30,
      executedPct: 25,
      x: 30,
      y: 25,
    });
    expect(points[1]).toMatchObject({ progressPct: 140, executedPct: 150, x: 100, y: 100 });
  });
  it('lo que se sale por abajo también se acota (valores negativos)', () => {
    const p = proj('N', { general: { scheduleProgressPct: -5, executedBudgetUsd: -1 } });
    expect(scatterPoints([p], opts()).points[0]).toMatchObject({ x: 0, y: 0 });
  });
  it('sin avance, sin presupuesto aprobado o sin ejecutado no se dibuja y se lista aparte', () => {
    const noProgress = proj('A', { general: { scheduleProgressPct: null } });
    const noBudget = proj('B', { general: { approvedBudgetUsd: null } });
    const zeroBudget = proj('C', { general: { approvedBudgetUsd: 0 } });
    const noExec = proj('D', { general: { executedBudgetUsd: null } });
    const { points, missing } = scatterPoints([noProgress, noBudget, zeroBudget, noExec, proj('E')], opts());
    expect(ids(points)).toEqual(['E']);
    expect(missing).toEqual([
      { key: 'A', name: 'Proyecto A' },
      { key: 'B', name: 'Proyecto B' },
      { key: 'C', name: 'Proyecto C' },
      { key: 'D', name: 'Proyecto D' },
    ]);
  });
  it('sin datos devuelve listas vacías', () => {
    expect(scatterPoints([], opts())).toEqual({ points: [], missing: [] });
  });
  it('respeta cerrados y filtros', () => {
    const list = [proj('A'), closed('C'), proj('B', { general: { projectManager: 'Otra' } })];
    expect(ids(scatterPoints(list, opts()).points)).toEqual(['A', 'B']);
    expect(ids(scatterPoints(list, opts({ includeClosed: true })).points)).toEqual(['A', 'C', 'B']);
    expect(ids(scatterPoints(list, opts({ filters: { manager: 'Otra' } })).points)).toEqual(['B']);
  });
  it('la salud sale del dominio con el corte', () => {
    const p = proj('M', { milestones: [milestone('H1', '2027-02-01', 'Saludable')] });
    expect(scatterPoints([p], opts({ cutoff: '2027-02-01' })).points[0]?.health).toBe('Saludable');
    expect(scatterPoints([p], opts({ cutoff: '2027-02-02' })).points[0]?.health).toBe('Atención');
  });
});

describe('lifecycleCounts (ciclo de vida)', () => {
  it('siete fases en el orden PULSE con cuántos y cuáles proyectos tiene cada una', () => {
    const list = [
      proj('A', { general: { phase: 'Ejecución' } }),
      proj('B', { general: { phase: 'Inicio' } }),
      proj('C', { general: { phase: 'Ejecución' } }),
    ];
    const { phases, withoutPhase } = lifecycleCounts(list, opts());
    expect(phases.map((f) => f.phase)).toEqual([
      'Descubrimiento',
      'Inicio',
      'Planificación',
      'Ejecución',
      'Despliegue',
      'Cierre',
      'Realización de Beneficios',
    ]);
    expect(phases.map((f) => f.count)).toEqual([0, 1, 0, 2, 0, 0, 0]);
    expect(phases[3]?.projects).toEqual([
      { key: 'A', name: 'Proyecto A', health: 'Saludable', level: 'Estándar' },
      { key: 'C', name: 'Proyecto C', health: 'Saludable', level: 'Estándar' },
    ]);
    expect(withoutPhase).toEqual([]);
  });
  it('un proyecto sin fase va aparte y sin nivel conserva su salud', () => {
    const p = proj('S', { general: { phase: null, startDate: null } });
    const { phases, withoutPhase } = lifecycleCounts([p], opts());
    expect(phases.every((f) => f.count === 0)).toBe(true);
    expect(withoutPhase).toEqual([{ key: 'S', name: 'Proyecto S', health: 'Saludable', level: null }]);
  });
  it('sin proyectos: siete fases en cero', () => {
    const { phases, withoutPhase } = lifecycleCounts([], opts());
    expect(phases).toHaveLength(7);
    expect(phases.every((f) => f.count === 0 && f.projects.length === 0)).toBe(true);
    expect(withoutPhase).toEqual([]);
  });
  it('cerrados y filtros', () => {
    const list = [proj('A'), closed('C'), proj('B', { general: { projectType: 'Datos' } })];
    expect(lifecycleCounts(list, opts()).phases[3]?.count).toBe(2);
    expect(lifecycleCounts(list, opts({ includeClosed: true })).phases[3]?.count).toBe(3);
    expect(lifecycleCounts(list, opts({ filters: { projectType: 'Datos' } })).phases[3]?.count).toBe(1);
  });
});

describe('nextControlPoints (próximos Puntos de Control)', () => {
  const withPc = (id: string, date: string | null, extra: Patch = {}) =>
    proj(id, { controlPoints: [controlPoint(1, date, 'Pendiente')], ...extra });

  it('los que tienen fecha, de la más próxima a la más lejana, con días al corte y vencidos', () => {
    const list = [
      withPc('L', '2027-04-10'),
      withPc('V', '2027-02-20'), // vencido: el original también lo lista
      withPc('S', '2027-03-05'),
      withPc('N', null),
    ];
    const next = nextControlPoints(list, opts());
    expect(ids(next)).toEqual(['V', 'S', 'L']);
    expect(next[0]).toMatchObject({
      projectName: 'Proyecto V',
      n: 1,
      name: 'PC1 Listo para el kickoff',
      plannedDate: '2027-02-20',
      daysFromCutoff: -9,
      overdue: true,
      blockedByVeto: false,
      decision: 'Pendiente',
      health: 'Saludable',
      level: 'Estándar',
    });
    expect(next[1]).toMatchObject({ daysFromCutoff: 4, overdue: false });
  });
  it('el día del corte no está vencido', () => {
    expect(nextControlPoints([withPc('H', '2027-03-01')], opts())[0]).toMatchObject({
      daysFromCutoff: 0,
      overdue: false,
    });
  });
  it('un proyecto sin clasificar o sin fecha en su próximo PC no aparece', () => {
    const none = proj('N', {
      general: { startDate: null },
      controlPoints: [controlPoint(1, '2027-03-05', 'Pendiente')],
    });
    const noRecord = proj('R'); // sin fila capturada: el PC1 está pendiente pero sin fecha
    expect(nextControlPoints([none, noRecord], opts())).toEqual([]);
  });
  it('un proyecto con todos los PC aprobados no aparece', () => {
    const all = proj('T', {
      general: { phase: 'Realización de Beneficios' },
      controlPoints: ([1, 2, 3, 4, 5, 6, 7] as const).map((n) => ({
        ...controlPoint(1, '2027-03-05', 'Aprobar'),
        n,
      })),
    });
    expect(summarize([all], opts()).rows[0]?.nextControlPoint.kind).toBe('allApproved');
    expect(nextControlPoints([all], opts())).toEqual([]);
  });
  it('los cerrados no aparecen ni con includeClosed (como el original)', () => {
    const c = closed('C', { controlPoints: [controlPoint(1, '2027-03-05', 'Pendiente')] });
    expect(ids(nextControlPoints([c, withPc('A', '2027-03-06')], opts({ includeClosed: true })))).toEqual([
      'A',
    ]);
  });
  it('a lo sumo siete, los más próximos', () => {
    const list = Array.from({ length: 9 }, (_, i) =>
      withPc(`P${String(i)}`, `2027-03-${String(20 - i).padStart(2, '0')}`),
    );
    const next = nextControlPoints(list, opts());
    expect(next).toHaveLength(7);
    expect(next[0]?.projectKey).toBe('P8');
  });
  it('empate de fecha: conserva el orden de entrada', () => {
    const list = [withPc('B', '2027-03-05'), withPc('A', '2027-03-05')];
    expect(ids(nextControlPoints(list, opts()))).toEqual(['B', 'A']);
  });
  it('respeta los filtros y el veto Ciber/OT', () => {
    const vetoed = proj('V', {
      classification: { anchors: { cyber: 4, ot: 1, regulatory: 1, continuity: 1 } },
      controlPoints: [{ ...controlPoint(1, '2027-03-05', 'Pendiente'), cyberOtConformity: 'Veto' as const }],
    });
    const other = withPc('O', '2027-03-06', { general: { projectManager: 'Otra' } });
    expect(nextControlPoints([vetoed, other], opts())[0]).toMatchObject({
      projectKey: 'V',
      blockedByVeto: true,
    });
    expect(ids(nextControlPoints([vetoed, other], opts({ filters: { manager: 'Otra' } })))).toEqual(['O']);
  });
  it('sin proyectos: vacío', () => {
    expect(nextControlPoints([], opts())).toEqual([]);
  });
});

describe('topRisks (riesgos Altos vigentes)', () => {
  it('es la misma lista que `summarize` y respeta filtros y cerrados', () => {
    const list = [
      proj('A', { raid: [highRisk('R1'), highRisk('R2', { probability: 3, impact: 5 })] }),
      closed('C', { raid: [highRisk('R3')] }),
    ];
    expect(topRisks(list, opts())).toEqual(summarize(list, opts()).topRisks);
    expect(topRisks(list, opts()).map((r) => r.itemId)).toEqual(['R1', 'R2']);
    expect(topRisks(list, opts({ includeClosed: true })).map((r) => r.itemId)).toEqual(['R1', 'R3', 'R2']);
    expect(topRisks(list, opts({ filters: { health: 'Saludable' } }))).toEqual([]);
  });
});

describe('riskMatrix (matriz 5×5)', () => {
  const cellOf = (m: ReturnType<typeof riskMatrix>, probability: number, impact: number) =>
    m.cells.find((c) => c.probability === probability && c.impact === impact);

  it('25 celdas, de impacto 5 a 1 y probabilidad 1 a 5; cada celda con su zona del dominio', () => {
    const m = riskMatrix([], opts());
    expect(m.cells).toHaveLength(25);
    expect(m.cells[0]).toMatchObject({
      probability: 1,
      impact: 5,
      score: 5,
      zone: 'Bajo',
      count: 0,
      items: [],
    });
    expect(m.cells[4]).toMatchObject({ probability: 5, impact: 5, score: 25, zone: 'Alto' });
    expect(m.cells[24]).toMatchObject({ probability: 5, impact: 1, score: 5, zone: 'Bajo' });
    expect(cellOf(m, 2, 4)?.zone).toBe('Medio'); // 8
    expect(cellOf(m, 3, 5)?.zone).toBe('Alto'); // 15
    expect(cellOf(m, 2, 3)?.zone).toBe('Bajo'); // 6
    expect(cellOf(m, 1, 5)?.zone).toBe('Bajo'); // 5
    expect(cellOf(m, 3, 3)?.zone).toBe('Medio'); // 9
    expect(m.total).toBe(0);
  });
  it('coloca cada riesgo vigente en su celda con la ficha completa', () => {
    const p = proj('A', {
      raid: [
        highRisk('R1', {
          mitigation: 'Mitigar',
          triggerEvent: 'Se retrasa',
          contingency: 'Plan B',
          reviewDate: '2027-02-01',
        }),
      ],
    });
    const m = riskMatrix([p], opts());
    const cell = cellOf(m, 5, 4);
    expect(cell?.count).toBe(1);
    expect(cell?.items[0]).toMatchObject({
      projectKey: 'A',
      projectName: 'Proyecto A',
      itemId: 'R1',
      type: 'Riesgo',
      probability: 5,
      impact: 4,
      score: 20,
      level: 'Alto',
      mitigation: 'Mitigar',
      triggerEvent: 'Se retrasa',
      contingency: 'Plan B',
      reviewOverdue: true,
      status: 'Abierto',
    });
    expect(m.total).toBe(1);
    expect(m.items).toHaveLength(1);
    expect(m.unplaced).toEqual([]);
  });
  it('por omisión solo vigentes; «cerrados» y «todos» cambian el conjunto', () => {
    const p = proj('A', {
      raid: [highRisk('V'), highRisk('C', { status: 'Cerrado' }), highRisk('S', { status: null })],
    });
    expect(riskMatrix([p], opts()).items.map((r) => r.itemId)).toEqual(['V', 'S']);
    expect(riskMatrix([p], { ...opts(), status: 'vigentes' }).total).toBe(2);
    expect(riskMatrix([p], { ...opts(), status: 'cerrados' }).items.map((r) => r.itemId)).toEqual(['C']);
    expect(riskMatrix([p], { ...opts(), status: 'todos' }).total).toBe(3);
  });
  it('un riesgo Materializado sigue vigente', () => {
    const p = proj('A', { raid: [highRisk('M', { status: 'Materializado' })] });
    expect(riskMatrix([p], opts()).total).toBe(1);
  });
  it('filtra por nivel del dominio, también el Alto por ancla afectada con puntaje bajo', () => {
    const p = proj('A', {
      raid: [
        highRisk('ALTO'),
        highRisk('MEDIO', { probability: 2, impact: 4 }),
        highRisk('BAJO', { probability: 1, impact: 2 }),
        highRisk('ANCLA', { probability: 1, impact: 1, affectedAnchor: 'cyber' }),
      ],
    });
    const only = (level: 'Alto' | 'Medio' | 'Bajo') =>
      riskMatrix([p], { ...opts(), level }).items.map((r) => r.itemId);
    expect(only('Alto')).toEqual(['ALTO', 'ANCLA']);
    expect(only('Medio')).toEqual(['MEDIO']);
    expect(only('Bajo')).toEqual(['BAJO']);
    const m = riskMatrix([p], { ...opts(), level: 'Alto' });
    expect(cellOf(m, 1, 1)?.items.map((r) => r.itemId)).toEqual(['ANCLA']);
    expect(cellOf(m, 1, 1)?.zone).toBe('Bajo'); // la zona de la celda es por puntaje; el nivel del riesgo, por ancla
  });
  it('un riesgo sin probabilidad o impacto no cabe en la matriz: va a «sin ubicar» y cuenta en el total', () => {
    const p = proj('A', {
      raid: [highRisk('X', { probability: null }), highRisk('Y', { impact: null }), highRisk('Z')],
    });
    const m = riskMatrix([p], opts());
    expect(m.unplaced.map((r) => r.itemId)).toEqual(['X', 'Y']);
    expect(m.cells.reduce((n, c) => n + c.count, 0)).toBe(1);
    expect(m.total).toBe(3);
    expect(m.items.map((r) => r.itemId)).toEqual(['Z', 'X', 'Y']); // por puntaje, sin puntaje al final
  });
  it('sin puntaje: con ancla afectada es Alto; sin ancla no tiene nivel y el filtro de nivel lo oculta', () => {
    const p = proj('A', {
      raid: [
        highRisk('N', { probability: null, impact: null }),
        highRisk('A', { probability: null, impact: null, affectedAnchor: 'ot' }),
      ],
    });
    expect(riskMatrix([p], opts()).items.map((r) => [r.itemId, r.level])).toEqual([
      ['N', null],
      ['A', 'Alto'],
    ]);
    expect(riskMatrix([p], { ...opts(), level: 'Alto' }).items.map((r) => r.itemId)).toEqual(['A']);
  });
  it('ordena por puntaje descendente y conserva el orden de entrada en empates', () => {
    const p = proj('A', {
      raid: [
        highRisk('B', { probability: 3, impact: 3 }),
        highRisk('A', { probability: 5, impact: 5 }),
        highRisk('C', { probability: 3, impact: 3 }),
      ],
    });
    expect(riskMatrix([p], opts()).items.map((r) => r.itemId)).toEqual(['A', 'B', 'C']);
  });
  it('agrupa varios riesgos en la misma celda, de proyectos distintos', () => {
    const a = proj('A', { raid: [highRisk('R1')] });
    const b = proj('B', { raid: [highRisk('R2')] });
    const cell = cellOf(riskMatrix([a, b], opts()), 5, 4);
    expect(cell?.count).toBe(2);
    expect(cell?.items.map((r) => r.projectKey)).toEqual(['A', 'B']);
  });
  it('solo los proyectos visibles: cerrados y filtros', () => {
    const list = [proj('A', { raid: [highRisk('R1')] }), closed('C', { raid: [highRisk('R2')] })];
    expect(riskMatrix(list, opts()).total).toBe(1);
    expect(riskMatrix(list, opts({ includeClosed: true })).total).toBe(2);
    expect(riskMatrix(list, opts({ filters: { health: 'Saludable' } })).total).toBe(0);
  });
  it('la revisión vencida depende del corte; un riesgo cerrado nunca la marca', () => {
    const p = proj('A', {
      raid: [
        highRisk('R1', { reviewDate: '2027-03-01' }),
        highRisk('R2', { reviewDate: '2027-01-01', status: 'Cerrado' }),
      ],
    });
    const at = (cutoff: string) =>
      riskMatrix([p], { ...opts({ cutoff }), status: 'todos' }).items.map((r) => r.reviewOverdue);
    expect(at('2027-03-01')).toEqual([false, false]);
    expect(at('2027-03-02')).toEqual([true, false]);
  });
});

describe('calendarEntries (calendario del portafolio)', () => {
  it('proyectos con inicio y fin, ordenados por inicio, con avance, hitos con fecha y vencidos al corte', () => {
    const late = proj('L', { general: { startDate: '2027-03-01', plannedEndDate: '2027-09-01' } });
    const early = proj('E', {
      general: { startDate: '2027-01-04', plannedEndDate: '2027-07-03', scheduleProgressPct: 45 },
      milestones: [
        milestone('H1', '2027-02-10', 'Atención'),
        milestone('H2', '2027-03-01', 'Saludable'),
        milestone('H3', null, 'Saludable'),
        milestone('H4', '2027-02-01', 'Completado'),
      ],
    });
    const { entries } = calendarEntries([late, early], opts());
    expect(ids(entries)).toEqual(['E', 'L']);
    expect(entries[0]).toMatchObject({
      name: 'Proyecto E',
      phase: 'Ejecución',
      startDate: '2027-01-04',
      endDate: '2027-07-03',
      progressPct: 45,
      health: 'Atención',
      level: 'Estándar',
    });
    expect(entries[0]?.milestones.map((m) => [m.milestoneId, m.date, m.overdue])).toEqual([
      ['H1', '2027-02-10', true],
      ['H2', '2027-03-01', false],
      ['H4', '2027-02-01', false],
    ]);
    expect(entries[0]?.milestones[0]).toMatchObject({ name: 'Hito H1', status: 'Atención' });
  });
  it('un proyecto sin fecha de inicio o de fin NO entra y se lista aparte (EDGE-1)', () => {
    const noStart = proj('A', { general: { startDate: null } });
    const noEnd = proj('B', { general: { plannedEndDate: null } });
    const ok = proj('C');
    const r = calendarEntries([noStart, noEnd, ok], opts());
    expect(ids(r.entries)).toEqual(['C']);
    expect(r.withoutDates).toEqual([
      { key: 'A', name: 'Proyecto A' },
      { key: 'B', name: 'Proyecto B' },
    ]);
  });
  it('el rango del eje cubre inicios, fines, hitos y la línea de corte, con 8 días de margen', () => {
    const p = proj('A', {
      general: { startDate: '2027-02-01', plannedEndDate: '2027-04-01' },
      milestones: [milestone('H1', '2027-01-20', 'Saludable')],
    });
    expect(calendarEntries([p], opts({ cutoff: '2027-03-01' })).range).toEqual({
      from: '2027-01-12',
      to: '2027-04-09',
    });
    // El corte fuera del rango lo amplía.
    expect(calendarEntries([p], opts({ cutoff: '2027-06-01' })).range).toEqual({
      from: '2027-01-12',
      to: '2027-06-09',
    });
    expect(calendarEntries([p], opts({ cutoff: '2026-12-01' })).range).toEqual({
      from: '2026-11-23',
      to: '2027-04-09',
    });
  });
  it('la línea de corte es el corte; mover el corte vuelve vencido un hito', () => {
    const p = proj('A', { milestones: [milestone('H1', '2027-03-10', 'Saludable')] });
    const before = calendarEntries([p], opts({ cutoff: '2027-03-01' }));
    expect(before.cutoff).toBe('2027-03-01');
    expect(before.entries[0]?.milestones[0]?.overdue).toBe(false);
    const moved = calendarEntries([p], opts({ cutoff: '2027-03-11' }));
    expect(moved.cutoff).toBe('2027-03-11');
    expect(moved.entries[0]?.milestones[0]?.overdue).toBe(true);
  });
  it('sin proyectos con fechas no hay rango', () => {
    expect(calendarEntries([], opts())).toEqual({
      cutoff: '2027-03-01',
      range: null,
      entries: [],
      withoutDates: [],
    });
  });
  it('respeta cerrados y filtros también en la lista de los que no tienen fechas', () => {
    const list = [
      closed('C'),
      closed('D', { general: { startDate: null } }),
      proj('A', { general: { startDate: null } }),
    ];
    const r = calendarEntries(list, opts());
    expect(r.entries).toEqual([]);
    expect(r.withoutDates.map((x) => x.key)).toEqual(['A']);
    const all = calendarEntries(list, opts({ includeClosed: true }));
    expect(ids(all.entries)).toEqual(['C']);
    expect(all.withoutDates.map((x) => x.key)).toEqual(['D', 'A']);
    expect(
      calendarEntries(list, opts({ includeClosed: true, filters: { manager: 'Nadie' } })).entries,
    ).toEqual([]);
  });
});

describe('milestoneAlerts (vencidos y a 30 días)', () => {
  const withMilestones = (id: string, ...ms: PortfolioProject['milestones']) => proj(id, { milestones: ms });

  it('separa vencidos (antes del corte) de próximos (del corte a 30 días) y ordena por fecha', () => {
    const a = withMilestones(
      'A',
      milestone('H1', '2027-03-20', 'Saludable'),
      milestone('H2', '2027-02-10', 'Atención'),
      milestone('H3', '2027-04-30', 'Saludable'),
    );
    const b = withMilestones(
      'B',
      milestone('H4', '2027-02-01', 'Atención'),
      milestone('H5', '2027-03-05', 'Saludable'),
    );
    const r = milestoneAlerts([a, b], opts());
    expect(r.overdue.map((x) => x.milestoneId)).toEqual(['H4', 'H2']);
    expect(r.upcoming.map((x) => x.milestoneId)).toEqual(['H5', 'H1']);
    expect(r.overdue[0]).toMatchObject({
      projectKey: 'B',
      projectName: 'Proyecto B',
      name: 'Hito H4',
      date: '2027-02-01',
      status: 'Atención',
      daysFromCutoff: -28,
    });
    expect(r.upcoming[0]).toMatchObject({ daysFromCutoff: 4 });
  });
  it('límites: el día del corte es próximo (no vencido); el día 30 entra; el 31 no', () => {
    const p = withMilestones(
      'A',
      milestone('HOY', '2027-03-01', 'Saludable'),
      milestone('AYER', '2027-02-28', 'Saludable'),
      milestone('D30', '2027-03-31', 'Saludable'),
      milestone('D31', '2027-04-01', 'Saludable'),
    );
    const r = milestoneAlerts([p], opts());
    expect(r.overdue.map((x) => x.milestoneId)).toEqual(['AYER']);
    expect(r.upcoming.map((x) => x.milestoneId)).toEqual(['HOY', 'D30']);
  });
  it('completados y sin fecha no son alertas; sin estado cuenta como pendiente', () => {
    const p = withMilestones(
      'A',
      milestone('OK', '2027-02-01', 'Completado'),
      milestone('SIN', null, 'Atención'),
      { ...milestone('NULO', '2027-02-02', 'Saludable'), status: null },
    );
    const r = milestoneAlerts([p], opts());
    expect(r.overdue.map((x) => x.milestoneId)).toEqual(['NULO']);
    expect(r.overdue[0]?.status).toBeNull();
    expect(r.upcoming).toEqual([]);
  });
  it('coincide con el indicador de hitos vencidos de `summarize`', () => {
    const list = [
      withMilestones(
        'A',
        milestone('H1', '2027-02-01', 'Atención'),
        milestone('H2', '2027-01-01', 'Saludable'),
      ),
      withMilestones('B', milestone('H3', '2027-02-15', 'Atención')),
    ];
    expect(milestoneAlerts(list, opts()).overdue).toHaveLength(
      summarize(list, opts()).kpis.overdueMilestones.count,
    );
  });
  it('mover el corte cambia lo vencido (AC6)', () => {
    const p = withMilestones('A', milestone('H1', '2027-03-10', 'Saludable'));
    expect(milestoneAlerts([p], opts({ cutoff: '2027-03-01' })).overdue).toEqual([]);
    expect(milestoneAlerts([p], opts({ cutoff: '2027-03-11' })).overdue).toHaveLength(1);
  });
  it('cerrados, filtros y sin datos', () => {
    const list = [
      closed('C', { milestones: [milestone('H1', '2027-02-01', 'Atención')] }),
      withMilestones('A', milestone('H2', '2027-02-01', 'Atención')),
    ];
    expect(milestoneAlerts(list, opts()).overdue.map((x) => x.milestoneId)).toEqual(['H2']);
    expect(milestoneAlerts(list, opts({ includeClosed: true })).overdue).toHaveLength(2);
    expect(milestoneAlerts(list, opts({ filters: { manager: 'Nadie' } }))).toEqual({
      overdue: [],
      upcoming: [],
    });
    expect(milestoneAlerts([], opts())).toEqual({ overdue: [], upcoming: [] });
  });
});

describe('benefitsByType y benefitsByProject', () => {
  const ben = (
    name: string,
    type: string | null,
    baseline: number | null,
    target: number | null,
    actual: number | null,
  ) => ({
    name,
    type: type as 'Ahorro de costos' | null,
    kpi: 'KPI',
    baseline,
    target,
    measurementDate: '2027-02-01',
    actual,
    status: null,
  });

  it('lista los siete tipos aunque no tengan beneficios, con cantidad, proyectos y avance promedio', () => {
    const a = proj('A', {
      benefits: [ben('b1', 'Ahorro de costos', 0, 100, 50), ben('b2', 'Ahorro de costos', 0, 10, 10)],
    });
    const b = proj('B', {
      benefits: [ben('b3', 'Ahorro de costos', 0, 100, 30), ben('b4', 'Incremento de margen', 0, 100, null)],
    });
    const rows = benefitsByType([a, b], opts());
    expect(rows.map((r) => r.type)).toEqual([
      'Reducción de ineficiencias',
      'Incremento de margen',
      'Ahorro de costos',
      'Prevención de pérdidas',
      'Cumplimiento normativo',
      'Mejora del servicio y la experiencia',
      'Mejor información y decisiones',
    ]);
    expect(rows[2]).toEqual({
      type: 'Ahorro de costos',
      count: 3,
      projects: 2,
      averageProgressPct: (50 + 100 + 30) / 3,
    });
    expect(rows[1]).toEqual({
      type: 'Incremento de margen',
      count: 1,
      projects: 1,
      averageProgressPct: null,
    });
    expect(rows[0]).toEqual({
      type: 'Reducción de ineficiencias',
      count: 0,
      projects: 0,
      averageProgressPct: null,
    });
  });
  it('un beneficio sin tipo aparece como «Sin tipo» solo si existe', () => {
    expect(benefitsByType([proj('A')], opts()).map((r) => r.type)).not.toContain('Sin tipo');
    const rows = benefitsByType([proj('A', { benefits: [ben('x', null, 0, 10, 5)] })], opts());
    expect(rows.at(-1)).toEqual({ type: 'Sin tipo', count: 1, projects: 1, averageProgressPct: 50 });
  });
  it('cerrados y filtros', () => {
    const list = [
      proj('A', { benefits: [ben('x', 'Ahorro de costos', 0, 10, 5)] }),
      closed('C', { benefits: [ben('y', 'Ahorro de costos', 0, 10, 5)] }),
    ];
    const count = (o: SummaryOptions) =>
      benefitsByType(list, o).find((r) => r.type === 'Ahorro de costos')?.count;
    expect(count(opts())).toBe(1);
    expect(count(opts({ includeClosed: true }))).toBe(2);
    expect(count(opts({ filters: { manager: 'Nadie' } }))).toBe(0);
  });
  it('por proyecto: cada proyecto con beneficios, su avance promedio y cada beneficio con su avance', () => {
    const a = proj('A', {
      benefits: [ben('b1', 'Ahorro de costos', 0, 100, 50), ben('b2', 'Incremento de margen', 10, 10, 10)],
    });
    const sin = proj('S');
    const r = benefitsByProject([a, sin], opts());
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ key: 'A', name: 'Proyecto A', averageProgressPct: 50 });
    expect(r[0]?.benefits).toEqual([
      {
        name: 'b1',
        type: 'Ahorro de costos',
        kpi: 'KPI',
        baseline: 0,
        target: 100,
        actual: 50,
        measurementDate: '2027-02-01',
        status: null,
        progressPct: 50,
      },
      {
        name: 'b2',
        type: 'Incremento de margen',
        kpi: 'KPI',
        baseline: 10,
        target: 10,
        actual: 10,
        measurementDate: '2027-02-01',
        status: null,
        progressPct: null,
      },
    ]);
  });
  it('por proyecto: filtro por tipo (incluido «Sin tipo») recalcula el promedio con lo que queda', () => {
    const a = proj('A', {
      benefits: [
        ben('b1', 'Ahorro de costos', 0, 100, 40),
        ben('b2', 'Incremento de margen', 0, 100, 80),
        ben('b3', null, 0, 100, 10),
      ],
    });
    const b = proj('B', { benefits: [ben('b4', 'Incremento de margen', 0, 100, 20)] });
    const only = benefitsByProject([a, b], { ...opts(), benefitType: 'Incremento de margen' });
    expect(only.map((p) => [p.key, p.averageProgressPct, p.benefits.length])).toEqual([
      ['A', 80, 1],
      ['B', 20, 1],
    ]);
    expect(
      benefitsByProject([a, b], { ...opts(), benefitType: 'Ahorro de costos' }).map((p) => p.key),
    ).toEqual(['A']);
    expect(
      benefitsByProject([a, b], { ...opts(), benefitType: 'Sin tipo' }).map((p) =>
        p.benefits.map((x) => x.name),
      ),
    ).toEqual([['b3']]);
  });
  it('por proyecto: respeta cerrados y filtros; sin beneficios medibles el promedio es nulo', () => {
    const list = [
      proj('A', { benefits: [ben('x', 'Ahorro de costos', null, null, null)] }),
      closed('C', { benefits: [ben('y', 'Ahorro de costos', 0, 10, 5)] }),
    ];
    expect(benefitsByProject(list, opts()).map((p) => [p.key, p.averageProgressPct])).toEqual([['A', null]]);
    expect(benefitsByProject(list, opts({ includeClosed: true }))).toHaveLength(2);
    expect(benefitsByProject(list, opts({ filters: { manager: 'Nadie' } }))).toEqual([]);
  });
});

describe('Summary trae la dispersión, el ciclo de vida y los próximos PC', () => {
  it('son los mismos datos que las funciones por separado', () => {
    const list = [proj('A', { controlPoints: [controlPoint(1, '2027-03-05', 'Pendiente')] }), proj('B')];
    const s = summarize(list, opts());
    expect(s.scatter).toEqual(scatterPoints(list, opts()));
    expect(s.lifecycle).toEqual(lifecycleCounts(list, opts()));
    expect(s.nextControlPoints).toEqual(nextControlPoints(list, opts()));
  });
});

describe('pureza de los agregados de T111', () => {
  it('ninguno muta la entrada y todos dan el mismo resultado dos veces', () => {
    const list = [
      proj('A', {
        raid: [highRisk('R1')],
        milestones: [milestone('H1', '2027-02-01', 'Atención')],
        benefits: [benefit(40)],
        controlPoints: [controlPoint(1, '2027-03-05', 'Pendiente')],
      }),
      closed('C'),
      proj('N', { general: { startDate: null } }),
    ];
    const snapshot = structuredClone(list);
    const o = opts({ includeClosed: true });
    const all = () => [
      scatterPoints(list, o),
      lifecycleCounts(list, o),
      nextControlPoints(list, o),
      topRisks(list, o),
      riskMatrix(list, { ...o, status: 'todos' }),
      calendarEntries(list, o),
      milestoneAlerts(list, o),
      benefitsByType(list, o),
      benefitsByProject(list, o),
    ];
    const first = all();
    expect(all()).toEqual(first);
    expect(list).toEqual(snapshot);
  });
});

// T357 (CR-14, CR-15, CR-16): hitos y % vigentes al entrar en los agregados, con el corte del Tablero.
describe('resolveVigentes y agregados (CR-14, CR-16)', () => {
  const digestOf = (over: Partial<ScheduleDigest> = {}): ScheduleDigest => ({
    taskCount: 3,
    globalPct: 5,
    started: true,
    milestones: [
      {
        id: 'H1',
        activity: 'Entrega del piloto',
        owner: 'Dueño Uno',
        plannedStart: '2027-03-01',
        plannedEnd: '2027-03-15',
        actualStart: null,
        effectivePct: 40,
        acceptanceCriteria: 'Piloto aceptado',
      },
    ],
    ...over,
  });
  const withSchedule = proj('S', {
    scheduleDigest: digestOf(),
    milestones: [milestone('REF', '2027-01-10', 'Saludable')], // referencia: se ignora con cronograma
  });

  it('CR-14: corte 2027-03-10 → hito no vencido; 2027-03-20 → vencido y salud recalculada', () => {
    const before = summarize([withSchedule], opts({ cutoff: '2027-03-10' }));
    expect(before.rows[0]?.overdueMilestones).toBe(0);
    expect(before.kpis.overdueMilestones.count).toBe(0);
    const after = summarize([withSchedule], opts({ cutoff: '2027-03-20' }));
    expect(after.rows[0]?.overdueMilestones).toBe(1);
    expect(after.kpis.overdueMilestones.count).toBe(1);
    expect(after.rows[0]?.health).toBe('Atención');
    // El hito de referencia (vencido desde enero) no cuenta: manda el cronograma.
    const alerts = milestoneAlerts([withSchedule], opts({ cutoff: '2027-03-20' }));
    expect(alerts.overdue.map((a) => a.milestoneId)).toEqual(['H1']);
    const calendar = calendarEntries([withSchedule], opts({ cutoff: '2027-03-20' }));
    expect(calendar.entries[0]?.milestones.map((m) => m.milestoneId)).toEqual(['H1']);
  });

  it('CR-16: el % del cronograma (5) entra en la salud: Atención con 20 puntos, no el de referencia (30)', () => {
    const row = summarize([withSchedule], opts({ cutoff: '2027-03-10' })).rows[0];
    expect(row?.progressPct).toBe(5);
    expect(row?.signals.find((x) => x.reason.includes('20,0 puntos'))?.status).toBe('Atención');
    // Sin cronograma (digest nulo), vale el de referencia.
    const ref = summarize([proj('R')], opts({ cutoff: '2027-03-10' })).rows[0];
    expect(ref?.progressPct).toBe(30);
  });

  it('un cronograma sin tareas (taskCount 0) deja los de referencia', () => {
    const empty = proj('E', {
      scheduleDigest: digestOf({ taskCount: 0, globalPct: null, milestones: [] }),
      milestones: [milestone('REF', '2027-01-10', 'Saludable')],
    });
    const row = summarize([empty], opts({ cutoff: '2027-03-10' })).rows[0];
    expect(row?.progressPct).toBe(30);
    expect(row?.overdueMilestones).toBe(1);
  });

  it('resolveVigentes: reemplaza hitos y % y dice su origen; no muta y es idempotente por corte', () => {
    const before = JSON.stringify(withSchedule);
    const [r] = resolveVigentes([withSchedule], '2027-03-20');
    expect(JSON.stringify(withSchedule)).toBe(before);
    expect(r?.general.scheduleProgressPct).toBe(5);
    expect(r?.milestones.map((m) => [m.milestoneId, m.status])).toEqual([['H1', 'Atención']]);
    expect(r?.vigentesSource).toEqual({
      cutoff: '2027-03-20',
      milestones: 'cronograma',
      progress: 'cronograma',
    });
    const [again] = resolveVigentes(r ? [r] : [], '2027-03-20');
    expect(again).toBe(r);
    const [other] = resolveVigentes(r ? [r] : [], '2027-03-10');
    expect(other?.milestones.map((m) => m.status)).toEqual(['Saludable']);
  });

  it('CP-07: en una planta el Tablero muestra el Checklist hasta que una tarea tenga avance', () => {
    const plantDigest = { checklistPct: 40, keyDates: [] } as unknown as NonNullable<
      PortfolioProject['plantDigest']
    >;
    const of = (started: boolean) =>
      resolveVigentes([proj('P', { plantDigest, scheduleDigest: digestOf({ started }) })], '2027-03-10')[0];
    expect(of(false)?.general.scheduleProgressPct).toBe(40);
    expect(of(false)?.vigentesSource?.progress).toBe('levantamiento');
    expect(of(true)?.general.scheduleProgressPct).toBe(5);
    expect(of(true)?.vigentesSource?.progress).toBe('cronograma');
  });

  it('sin cronograma: origen «referencia» y los valores tal cual', () => {
    const [r] = resolveVigentes([proj('R')], '2027-03-10');
    expect(r?.general.scheduleProgressPct).toBe(30);
    expect(r?.vigentesSource).toEqual({
      cutoff: '2027-03-10',
      milestones: 'referencia',
      progress: 'referencia',
    });
  });
});

// T441 (CT-22, CT-07): fila de transferencia, filtro «listos para firmar» y salud intacta.
describe('transferencia en el Tablero (CT-22, CT-07, T441)', () => {
  const OK: Verdict = { ok: true, text: 'SÍ, listo para firmar', reasons: [] };
  const NO: Verdict = { ok: false, text: 'NO, faltan requisitos', reasons: ['Faltan críticos'] };
  const digestWith = (over: Partial<TransferDigest> = {}): TransferDigest => ({
    ...transferDigestOf(newTransfer()),
    verdictTransfer: NO,
    verdictFinal: NO,
    ...over,
  });
  const opts = (filters: Partial<Filters> = {}, cutoff = '2027-03-01'): SummaryOptions => ({
    cutoff,
    filters: { ...NO_FILTERS, ...filters },
    includeClosed: true,
  });
  const three = (): PortfolioProject[] => [
    proj('P-001', { transferDigest: digestWith({ verdictTransfer: OK }) }),
    proj('P-002', { transferDigest: digestWith() }),
    proj('P-003'),
  ];

  it('CT-22: tres proyectos y uno listo: el filtro «listos para firmar» deja solo ese', () => {
    const all = summarize(three(), opts());
    expect(all.rows.map((r) => r.key).sort()).toEqual(['P-001', 'P-002', 'P-003']);
    const ready = summarize(three(), opts({ readyToSign: true }));
    expect(ready.rows.map((r) => r.key)).toEqual(['P-001']);
    expect(ready.rows[0]?.transfer?.ready).toBe(true);
  });

  it('«listo» es el veredicto de Transferencia o el Final en «SÍ»', () => {
    const list = [
      proj('P-001', { transferDigest: digestWith({ verdictFinal: OK }) }),
      proj('P-002', { transferDigest: digestWith({ verdictTransfer: OK, verdictFinal: OK }) }),
    ];
    const rows = summarize(list, opts({ readyToSign: true })).rows;
    expect(rows.map((r) => r.key).sort()).toEqual(['P-001', 'P-002']);
  });

  it('la fila trae avance, críticos pendientes, pendientes Altos y los dos veredictos; sin transferencia, null', () => {
    const d = digestWith({
      packagePct: 63,
      critical: { active: 20, done: 14, pending: 6 },
      open: { total: 5, high: 2, medium: 2, low: 1 },
    });
    const rows = summarize([proj('P-001', { transferDigest: d }), proj('P-002')], opts()).rows;
    const byKey = new Map(rows.map((r) => [r.key, r]));
    expect(byKey.get('P-001')?.transfer).toMatchObject({
      packagePct: 63,
      criticalPending: 6,
      openHigh: 2,
      verdictTransfer: NO,
      verdictFinal: NO,
      ready: false,
    });
    expect(byKey.get('P-002')?.transfer).toBeNull();
  });

  it('CT-07: contratos por vencer y vencidos se resuelven con el corte del Tablero', () => {
    const d = digestWith({ contractEnds: ['2027-02-20', '2027-03-15', '2027-09-01'], contractsTotal: 3 });
    const at = (cutoff: string) =>
      summarize([proj('P-001', { transferDigest: d })], opts({}, cutoff)).rows[0]?.transfer;
    expect(at('2027-03-01')).toMatchObject({ expired: 1, dueSoon: 1 });
    expect(at('2027-04-01')).toMatchObject({ expired: 2, dueSoon: 0 });
    expect(at('2027-06-15')).toMatchObject({ expired: 2, dueSoon: 1 });
  });

  it('la salud y el nivel de cada proyecto son idénticos con y sin transferencia', () => {
    const base = [proj('P-001'), proj('P-002', { milestones: [] })];
    const withTransfer = [
      proj('P-001', { transferDigest: digestWith({ verdictTransfer: OK }) }),
      proj('P-002', { milestones: [], transferDigest: digestWith(), transferIssue: null }),
    ];
    const a = summarize(base, opts()).rows;
    const b = summarize(withTransfer, opts()).rows;
    expect(b.map((r) => [r.key, r.health, r.healthCause, r.level, r.signals])).toEqual(
      a.map((r) => [r.key, r.health, r.healthCause, r.level, r.signals]),
    );
  });

  it('una transferencia ilegible no tiene fila de transferencia y el proyecto sigue en el Tablero', () => {
    const rows = summarize(
      [proj('P-001', { transferIssue: 'La transferencia no se puede leer.' })],
      opts(),
    ).rows;
    expect(rows).toHaveLength(1);
    expect(rows[0]?.transfer).toBeNull();
  });
});

describe('fechas clave vencidas del cronograma en el Tablero (reportes-pantallas, CR-09)', () => {
  const keyDates = [
    { name: 'Visita', plannedDate: '2027-01-10', actualDate: null, linkedTaskId: null },
    { name: 'Cumplida', plannedDate: '2027-01-10', actualDate: '2027-01-12', linkedTaskId: null },
    { name: 'Futura', plannedDate: '2029-01-10', actualDate: null, linkedTaskId: null },
  ];
  const late = proj('P-1', { keyDates });

  it('cuentan como hitos vencidos, sin cambiar la salud, y salen en la lista', () => {
    const summary = summarize([late], opts());
    expect(summary.rows[0]?.overdueMilestones).toBe(1);
    expect(summary.rows[0]?.health).toBe(summarize([proj('P-1')], opts()).rows[0]?.health);
    expect(summary.kpis.overdueMilestones.count).toBe(1);
    const alerts = milestoneAlerts([late], opts());
    expect(alerts.overdue.map((a) => a.name)).toEqual(['Fecha clave: Visita']);
    expect(alerts.upcoming).toEqual([]);
  });

  it('en una planta no se suman: ya cuenta las de su Levantamiento', () => {
    const plant = proj('P-2', {
      keyDates,
      plantDigest: { checklistPct: 0, keyDates: [], steps: [] } as never,
    });
    expect(milestoneAlerts([plant], opts()).overdue).toEqual([]);
  });
});

describe('fechas clave vencidas: borde y días (CR-09)', () => {
  const on = (plannedDate: string) =>
    proj('P-1', { keyDates: [{ name: 'Visita', plannedDate, actualDate: null, linkedTaskId: null }] });

  it('la que vence el día del corte todavía no cuenta; la de la víspera sí, con un día de atraso', () => {
    const cut = { cutoff: '2027-03-10' };
    expect(milestoneAlerts([on('2027-03-10')], opts(cut)).overdue).toEqual([]);
    expect(milestoneAlerts([on('2027-03-09')], opts(cut)).overdue.map((a) => a.daysFromCutoff)).toEqual([-1]);
  });
});
