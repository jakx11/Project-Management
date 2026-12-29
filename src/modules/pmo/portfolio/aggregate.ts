// Agregados puros del Tablero del portafolio (plan §3.4, T110): indicadores, titular y tabla de proyectos.
// No lee reloj ni disco: la fecha de corte entra como dato. Ninguna regla vive aquí; el nivel, la salud, el
// riesgo, el próximo Punto de Control y el avance de beneficios los calcula `src/modules/pmo/domain/`.
import { BENEFIT_TYPES, benefitProgress } from '../domain/benefits';
import { classify } from '../domain/classify';
import { ALL_APPROVED_MESSAGE, controlPoints, nextControlPoint } from '../domain/control-points';
import { health, type HealthInput } from '../domain/health';
import { riskLevel } from '../domain/risk';
import { levelRank, PHASES, type HealthStatus, type Level } from '../domain/types';
import { manualDatesOf, overdueKeyDates, resolve, withPlant } from '../schedule/vigentes';
import { resolveTransfer } from '../transfer/digest';
import {
  NO_MANAGER,
  NO_TYPE,
  type AggregateOptions,
  type BenefitLine,
  type BenefitsByProjectOptions,
  type BenefitTypeRow,
  type CalendarEntry,
  type CalendarResult,
  type Filters,
  type Headline,
  type Kpis,
  type Lifecycle,
  type LifecyclePhase,
  type LifecycleProject,
  type MilestoneAlert,
  type MilestoneAlerts,
  type NextControlPointItem,
  type NextControlPointView,
  type ProjectBenefits,
  type ProjectRef,
  type ProjectRow,
  type RiskCell,
  type RiskItem,
  type RiskMatrix,
  type RiskMatrixOptions,
  type Scale,
  type ScatterPoint,
  type ScatterResult,
  type SignalView,
  type SortColumn,
  type SortSpec,
  type Summary,
  type SummaryOptions,
  type TopRisk,
  type TransferRow,
} from './aggregate-types';
import type { PortfolioProject } from './model';
import { classificationInputOf, teamParamsOf } from './team-params';

export type * from './aggregate-types';

const DAY_MS = 86_400_000;
const HEALTH_RANK: Record<HealthStatus, number> = { Saludable: 0, Atención: 1, Crítico: 2 };
const HEADLINE_PC_DAYS = 14;
const APPROVED_DECISIONS = new Set(['Aprobar', 'Aprobar con condiciones']);

const isoDay = (iso: string): number => {
  const [y = 0, m = 1, d = 1] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / DAY_MS;
};

/**
 * Próximo Punto de Control como lo calcula «Mis proyectos» (`computeProject`): sin nivel no hay matriz de PC, así que
 * no hay próximo (`none`); con nivel, lo da el dominio.
 */
function nextControlPointView(project: PortfolioProject, level: Level | null): NextControlPointView {
  if (level === null) {
    return {
      kind: 'none',
      n: null,
      name: 'Sin matriz de Puntos de Control: el proyecto no está clasificado',
      plannedDate: null,
      blockedByVeto: false,
      approvedCount: 0,
      applicableCount: 0,
    };
  }
  const points = controlPoints(
    level,
    project.classification.anchors,
    project.benefits.flatMap((b) => (b.type === null ? [] : [{ type: b.type }])),
  );
  // Como «Mis proyectos» (`kpiFigures`): solo cuentan los aprobados entre los PC que aplican a este nivel.
  const applicable = points.filter((point) => point.applies);
  const approvedCount = applicable.filter((point) => {
    const record = project.controlPoints.find((c) => c.n === point.n);
    return record !== undefined && APPROVED_DECISIONS.has(record.decision);
  }).length;
  const applicableCount = applicable.length;
  const next = nextControlPoint(points, project.controlPoints);
  return next.kind === 'next'
    ? {
        kind: 'next',
        n: next.n,
        name: next.name,
        plannedDate: next.plannedDate,
        blockedByVeto: next.blockedByVeto,
        approvedCount,
        applicableCount,
      }
    : {
        kind: 'allApproved',
        n: null,
        name: ALL_APPROVED_MESSAGE,
        plannedDate: null,
        blockedByVeto: false,
        approvedCount,
        applicableCount,
      };
}

/** Todo lo calculado de un proyecto; las filas y los riesgos salen de aquí. */
interface Computed {
  project: PortfolioProject;
  row: ProjectRow;
  /** Todo el RAID del proyecto con su nivel (los vigentes y los cerrados). */
  risks: RiskItem[];
  /** Promedio (0 a 100) del avance de sus beneficios; `null` si ninguno se puede medir. */
  benefitProgressPct: number | null;
}

function transferRowOf(project: PortfolioProject, cutoff: string): TransferRow | null {
  const d = project.transferDigest;
  if (d === null) return null;
  const { dueSoon, expired } = resolveTransfer(d, cutoff);
  return {
    packagePct: d.packagePct,
    criticalPending: d.critical.pending,
    openHigh: d.open.high,
    dueSoon,
    expired,
    verdictTransfer: d.verdictTransfer,
    verdictFinal: d.verdictFinal,
    ready: d.verdictTransfer.ok || d.verdictFinal.ok,
  };
}

function computeProject(project: PortfolioProject, cutoff: string): Computed {
  const { general } = project;
  const classification = classify(classificationInputOf(project), teamParamsOf(project));
  const isPlant = project.plantDigest !== undefined || project.plantIssue !== undefined;
  const level: Level | null = !isPlant && classification.kind === 'classified' ? classification.level : null;

  const healthInput: HealthInput = {
    phase: general.phase,
    // Los cuatro tipos del RAID cuentan; sin estado se toma como abierto.
    risks: project.raid.map((r) => ({
      probability: r.probability,
      impact: r.impact,
      affectedAnchor: r.affectedAnchor,
      status: r.status ?? 'Abierto',
    })),
    milestones: project.milestones.map((m) => ({ status: m.status ?? 'Saludable', date: m.date })),
    tests: project.tests.map((t) => ({ result: t.result ?? 'Pendiente', severity: t.severity })),
    approvedBudgetUsd: general.approvedBudgetUsd,
    executedBudgetUsd: general.executedBudgetUsd,
    scheduleProgressPct: general.scheduleProgressPct,
  };
  const result = health(healthInput, cutoff);
  const signals: SignalView[] = result.signals.map((s) => ({
    name: s.name,
    status: s.computed ? s.status : null,
    reason: s.reason,
  }));

  const risks: RiskItem[] = project.raid.map((r) => {
    const status = r.status ?? 'Abierto';
    const assessment = riskLevel(r, level);
    return {
      projectKey: project.key,
      projectName: general.name,
      itemId: r.itemId,
      type: r.type,
      description: r.description,
      probability: r.probability,
      impact: r.impact,
      affectedAnchor: r.affectedAnchor,
      score: assessment.score,
      level: assessment.level,
      owner: r.owner,
      mitigation: r.mitigation,
      triggerEvent: r.triggerEvent,
      contingency: r.contingency,
      status,
      reviewDate: r.reviewDate,
      reviewOverdue: status !== 'Cerrado' && r.reviewDate !== null && r.reviewDate < cutoff,
    };
  });

  const overdueMilestones =
    project.milestones.filter((m) => m.status !== 'Completado' && m.date !== null && m.date < cutoff).length +
    lateKeyDates(project, cutoff).length;

  const nextView = nextControlPointView(project, level);

  const warnings = [...project.warnings];
  if (!isPlant && classification.kind === 'unclassified') warnings.push(classification.reason);
  if (general.startDate === null || general.plannedEndDate === null) {
    warnings.push(
      'Sin inicio planificado o fin planificado del proyecto: no entra en el calendario del portafolio',
    );
  }

  const progresses = project.benefits
    .map((b) => benefitProgress(b.baseline, b.target, b.actual))
    .filter((v): v is number => v !== null);

  const approved = general.approvedBudgetUsd;
  const row: ProjectRow = {
    key: project.key,
    sourceId: project.sourceId,
    name: general.name,
    file: project.source.file,
    manager: general.projectManager,
    projectType: general.projectType,
    level,
    isPlant,
    plant: project.plantDigest ?? null,
    unclassifiedReason: !isPlant && classification.kind === 'unclassified' ? classification.reason : null,
    phase: general.phase,
    status: general.status,
    closed: general.status === 'Cerrado',
    health: result.status,
    healthCause: result.cause ?? null,
    signals,
    progressPct: general.scheduleProgressPct,
    approvedBudgetUsd: approved,
    executedBudgetUsd: general.executedBudgetUsd,
    executedPct:
      approved !== null && approved > 0 && general.executedBudgetUsd !== null
        ? (general.executedBudgetUsd / approved) * 100
        : null,
    nextControlPoint: nextView,
    highRisks: risks.filter((r) => isVigente(r) && r.level === 'Alto').length,
    overdueMilestones,
    pendingDecision: general.pendingDecision,
    transfer: transferRowOf(project, cutoff),
    transferIssue: project.transferIssue,
    warnings,
  };
  return {
    project,
    row,
    risks,
    benefitProgressPct:
      progresses.length === 0 ? null : progresses.reduce((a, b) => a + b, 0) / progresses.length,
  };
}

const managerOf = (row: ProjectRow): string => row.manager ?? NO_MANAGER;
const typeOf = (row: ProjectRow): string => row.projectType ?? NO_TYPE;

function matches(row: ProjectRow, f: Filters): boolean {
  return (
    (f.file === null || row.file === f.file) &&
    (f.manager === null || managerOf(row) === f.manager) &&
    (f.projectType === null || typeOf(row) === f.projectType) &&
    (f.level === null || (!row.isPlant && (row.level ?? 'Sin clasificar') === f.level)) &&
    (f.health === null || row.health === f.health) &&
    (!f.readyToSign || row.transfer?.ready === true)
  );
}

type SortKey = number | string | null;

const SORT_KEYS: Record<SortColumn, (row: ProjectRow) => SortKey> = {
  name: (r) => r.name,
  level: (r) => (r.level === null ? null : levelRank(r.level)),
  phase: (r) => (r.phase === null ? null : PHASES.indexOf(r.phase)),
  health: (r) => HEALTH_RANK[r.health],
  progress: (r) => r.progressPct,
  budget: (r) => r.executedPct,
  nextControlPoint: (r) => r.nextControlPoint.plannedDate,
  highRisks: (r) => r.highRisks,
};

/** Vacíos al final en ambos sentidos; el empate devuelve 0 para que el orden estable conserve el de entrada. */
function compareBy(column: SortColumn, direction: 'asc' | 'desc') {
  const key = SORT_KEYS[column];
  const sign = direction === 'asc' ? 1 : -1;
  return (a: ProjectRow, b: ProjectRow): number => {
    const x = key(a);
    const y = key(b);
    if (x === null && y === null) return 0;
    if (x === null) return 1;
    if (y === null) return -1;
    const order =
      typeof x === 'string' && typeof y === 'string' ? x.localeCompare(y, 'es') : Number(x) - Number(y);
    return sign * order;
  };
}

/** Orden por omisión del Tablero: peor salud, más riesgos Altos y nombre. */
const defaultOrder = (a: ProjectRow, b: ProjectRow): number =>
  HEALTH_RANK[b.health] - HEALTH_RANK[a.health] ||
  b.highRisks - a.highRisks ||
  a.name.localeCompare(b.name, 'es');

function sortRows(rows: ProjectRow[], sort: SortSpec | undefined): ProjectRow[] {
  return [...rows].sort(sort === undefined ? defaultOrder : compareBy(sort.column, sort.direction));
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function buildKpis(visible: Computed[]): Kpis {
  const byLevel: Record<Level, number> = { Simple: 0, Estándar: 0, Estratégico: 0 };
  const healthCount: Record<HealthStatus, number> = { Saludable: 0, Atención: 0, Crítico: 0 };
  let unclassified = 0;
  let plants = 0;
  let approved = 0;
  let executed = 0;
  let highRisks = 0;
  let projectsWithHigh = 0;
  let overdue = 0;
  const benefitValues: number[] = [];
  for (const { row, benefitProgressPct } of visible) {
    if (row.isPlant) plants++;
    else if (row.level === null) unclassified++;
    else byLevel[row.level]++;
    healthCount[row.health]++;
    approved += row.approvedBudgetUsd ?? 0;
    executed += row.executedBudgetUsd ?? 0;
    highRisks += row.highRisks;
    if (row.highRisks > 0) projectsWithHigh++;
    overdue += row.overdueMilestones;
    if (benefitProgressPct !== null) benefitValues.push(benefitProgressPct);
  }
  return {
    projects: { total: visible.length, byLevel, unclassified, ...(plants > 0 ? { plants } : {}) },
    health: healthCount,
    budget: {
      approvedUsd: approved,
      executedUsd: executed,
      executedPct: approved > 0 ? (executed / approved) * 100 : null,
    },
    highRisks: { count: highRisks, projects: projectsWithHigh },
    overdueMilestones: { count: overdue },
    benefits: {
      averageProgressPct:
        benefitValues.length === 0 ? null : benefitValues.reduce((a, b) => a + b, 0) / benefitValues.length,
      projects: benefitValues.length,
    },
  };
}

function buildHeadline(all: ProjectRow[], filters: Filters, cutoff: string): Headline {
  const active = all.filter(
    (r) => !r.closed && (filters.manager === null || managerOf(r) === filters.manager),
  );
  const count = (s: HealthStatus) => active.filter((r) => r.health === s).length;
  const highRisks = active.reduce((sum, r) => sum + r.highRisks, 0);
  const overdue = active.reduce((sum, r) => sum + r.overdueMilestones, 0);
  const cutoffDay = isoDay(cutoff);
  const controlPointsNext14Days = active.filter((r) => {
    const date = r.nextControlPoint.plannedDate;
    return date !== null && date >= cutoff && isoDay(date) - cutoffDay <= HEADLINE_PC_DAYS;
  }).length;
  const base = {
    active: active.length,
    critical: count('Crítico'),
    attention: count('Atención'),
    healthy: count('Saludable'),
    highRisks,
    overdueMilestones: overdue,
    controlPointsNext14Days,
  };
  if (active.length === 0) {
    return {
      ...base,
      text: 'Aún no hay proyectos. Cargue la carpeta del equipo para ver el estado del portafolio.',
    };
  }
  const parts = [
    `${plural(active.length, 'proyecto activo', 'proyectos activos')}: ${base.critical} en estado crítico, ${base.attention} en atención y ${base.healthy} saludables.`,
    plural(highRisks, 'riesgo Alto vigente', 'riesgos Altos vigentes'),
  ];
  if (overdue > 0) parts.push(plural(overdue, 'hito vencido', 'hitos vencidos'));
  if (controlPointsNext14Days > 0) {
    parts.push(
      `${plural(controlPointsNext14Days, 'Punto de Control', 'Puntos de Control')} en los próximos ${HEADLINE_PC_DAYS} días`,
    );
  }
  const who = filters.manager === null ? '' : `${filters.manager}: `;
  return { ...base, text: `${who}${parts[0]} ${parts.slice(1).join('; ')}.` };
}

// --- Selección común ---------------------------------------------------------------------------------------------

/**
 * Hitos y % de avance vigentes de cada proyecto al corte del Tablero (CR-14 a CR-16): con cronograma valen los suyos;
 * sin él, los capturados a mano (referencia). Reemplaza `milestones` y `general.scheduleProgressPct` y anota su origen
 * en `vigentesSource`. Pura: no muta la entrada; un proyecto ya resuelto con el mismo corte vuelve tal cual.
 */
export function resolveVigentes(projects: PortfolioProject[], cutoff: string): PortfolioProject[] {
  return projects.map((p) => {
    if (p.vigentesSource?.cutoff === cutoff) return p;
    const v = withPlant(
      resolve(
        p.scheduleDigest,
        {
          milestones: p.milestones,
          progressPct: p.general.scheduleProgressPct,
          manualDates: manualDatesOf(p.general),
        },
        cutoff,
      ),
      p.plantDigest ?? null,
      p.scheduleDigest?.started ?? false,
    );
    return {
      ...p,
      general: { ...p.general, scheduleProgressPct: v.progressPct },
      milestones: v.milestones,
      vigentesSource: { cutoff, milestones: v.milestonesSource, progress: v.progressSource },
    };
  });
}

const computeAll = (projects: PortfolioProject[], cutoff: string): Computed[] =>
  resolveVigentes(projects, cutoff).map((p) => computeProject(p, cutoff));

/** Los proyectos que se ven: cerrados fuera salvo `includeClosed`, y los filtros combinados con Y. */
const visibleOf = (computed: Computed[], opts: AggregateOptions): Computed[] =>
  computed.filter((c) => (opts.includeClosed || !c.row.closed) && matches(c.row, opts.filters));

const visibleProjects = (projects: PortfolioProject[], opts: AggregateOptions): Computed[] =>
  visibleOf(computeAll(projects, opts.cutoff), opts);

const refOf = (row: ProjectRow): ProjectRef => ({ key: row.key, name: row.name });

const compareText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Mayor puntaje primero; sin puntaje al final. El orden estable respeta el de entrada en los empates. */
const byScoreDesc = <T extends { score: number | null }>(items: T[]): T[] =>
  [...items].sort((a, b) => (b.score ?? -1) - (a.score ?? -1));

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

const addDays = (iso: string, days: number): string =>
  new Date((isoDay(iso) + days) * DAY_MS).toISOString().slice(0, 10);

const isVigente = (r: RiskItem): boolean => r.status !== 'Cerrado';

// --- Pestaña Portafolio ------------------------------------------------------------------------------------------

function scatterOf(visible: Computed[]): ScatterResult {
  const points: ScatterPoint[] = [];
  const missing: ProjectRef[] = [];
  for (const { row } of visible) {
    if (row.progressPct === null || row.executedPct === null) {
      missing.push(refOf(row));
      continue;
    }
    points.push({
      ...refOf(row),
      health: row.health,
      level: row.level,
      progressPct: row.progressPct,
      executedPct: row.executedPct,
      x: clamp(row.progressPct, 0, 100),
      y: clamp(row.executedPct, 0, 100),
    });
  }
  return { points, missing };
}

/** Avance del cronograma contra presupuesto ejecutado, un punto por proyecto visible. */
export function scatterPoints(projects: PortfolioProject[], opts: AggregateOptions): ScatterResult {
  return scatterOf(visibleProjects(projects, opts));
}

function lifecycleOf(visible: Computed[]): Lifecycle {
  const view = (row: ProjectRow): LifecycleProject => ({
    ...refOf(row),
    health: row.health,
    level: row.level,
  });
  const phases: LifecyclePhase[] = PHASES.map((phase) => {
    const projects = visible.filter((c) => c.row.phase === phase).map((c) => view(c.row));
    return { phase, count: projects.length, projects };
  });
  return { phases, withoutPhase: visible.filter((c) => c.row.phase === null).map((c) => view(c.row)) };
}

/** Proyectos visibles por fase PULSE (las siete, aunque estén vacías). */
export function lifecycleCounts(projects: PortfolioProject[], opts: AggregateOptions): Lifecycle {
  return lifecycleOf(visibleProjects(projects, opts));
}

function nextControlPointsOf(visible: Computed[], cutoff: string): NextControlPointItem[] {
  const items: NextControlPointItem[] = [];
  for (const { project, row } of visible) {
    const next = row.nextControlPoint;
    // Como el original: no se muestran los cerrados, ni los sin PC pendiente, ni los sin fecha prevista.
    if (row.closed || next.kind !== 'next' || next.n === null || next.plannedDate === null) continue;
    const days = isoDay(next.plannedDate) - isoDay(cutoff);
    items.push({
      projectKey: row.key,
      projectName: row.name,
      health: row.health,
      level: row.level,
      n: next.n,
      name: next.name,
      plannedDate: next.plannedDate,
      daysFromCutoff: days,
      overdue: days < 0,
      blockedByVeto: next.blockedByVeto,
      decision: project.controlPoints.find((c) => c.n === next.n)?.decision ?? null,
    });
  }
  return items.sort((a, b) => compareText(a.plannedDate, b.plannedDate)).slice(0, NEXT_CONTROL_POINTS_LIMIT);
}

/** Los próximos Puntos de Control por fecha (vencidos incluidos), a lo sumo siete, sin cerrados. */
export function nextControlPoints(
  projects: PortfolioProject[],
  opts: AggregateOptions,
): NextControlPointItem[] {
  return nextControlPointsOf(visibleProjects(projects, opts), opts.cutoff);
}

const toTopRisk = (r: RiskItem): TopRisk => ({
  projectKey: r.projectKey,
  projectName: r.projectName,
  itemId: r.itemId,
  type: r.type,
  description: r.description,
  score: r.score,
  level: 'Alto',
  owner: r.owner,
  status: r.status,
  reviewDate: r.reviewDate,
  reviewOverdue: r.reviewOverdue,
});

function topRisksOf(visible: Computed[]): TopRisk[] {
  return byScoreDesc(
    visible.flatMap((c) => c.risks.filter((r) => isVigente(r) && r.level === 'Alto').map(toTopRisk)),
  );
}

/** Riesgos Altos vigentes de los proyectos visibles, mayor puntaje primero. */
export function topRisks(projects: PortfolioProject[], opts: AggregateOptions): TopRisk[] {
  return topRisksOf(visibleProjects(projects, opts));
}

// --- Pestaña Riesgos ---------------------------------------------------------------------------------------------

const SCALE: readonly Scale[] = [1, 2, 3, 4, 5];

/**
 * Matriz 5×5 de probabilidad por impacto con el RAID de los proyectos visibles. Por omisión, solo lo vigente;
 * `status` y `level` filtran como en el Tablero original. El nivel de cada riesgo y la zona de cada celda salen del
 * dominio (`riskLevel`).
 */
export function riskMatrix(projects: PortfolioProject[], opts: RiskMatrixOptions): RiskMatrix {
  const status = opts.status ?? 'vigentes';
  const level = opts.level ?? null;
  const items = byScoreDesc(
    visibleProjects(projects, opts)
      .flatMap((c) => c.risks)
      .filter(
        (r) =>
          (status === 'todos' || (status === 'vigentes') === isVigente(r)) &&
          (level === null || r.level === level),
      ),
  );
  const cells: RiskCell[] = [];
  for (const impact of [...SCALE].reverse()) {
    for (const probability of SCALE) {
      const inCell = items.filter((r) => r.probability === probability && r.impact === impact);
      const zone = riskLevel({ probability, impact, affectedAnchor: null }, null).level;
      cells.push({
        probability,
        impact,
        score: probability * impact,
        // Con probabilidad e impacto presentes el dominio siempre da nivel.
        zone: zone ?? 'Bajo',
        count: inCell.length,
        items: inCell,
      });
    }
  }
  return {
    cells,
    items,
    unplaced: items.filter((r) => r.probability === null || r.impact === null),
    total: items.length,
  };
}

// --- Pestaña Hitos y beneficios ----------------------------------------------------------------------------------

/** Distancia del eje del calendario a la fecha más temprana y a la más tardía. */
const CALENDAR_MARGIN_DAYS = 8;
const ALERT_WINDOW_DAYS = 30;
const NEXT_CONTROL_POINTS_LIMIT = 7;

/**
 * Calendario del portafolio: proyectos con inicio y fin (por inicio), sus hitos con fecha y el eje que los cubre
 * junto con la línea de corte. Un proyecto sin fechas NO entra: va en `withoutDates` (EDGE-1).
 */
export function calendarEntries(projects: PortfolioProject[], opts: AggregateOptions): CalendarResult {
  const entries: CalendarEntry[] = [];
  const withoutDates: ProjectRef[] = [];
  for (const { project, row } of visibleProjects(projects, opts)) {
    const { startDate, plannedEndDate } = project.general;
    if (startDate === null || plannedEndDate === null) {
      withoutDates.push(refOf(row));
      continue;
    }
    entries.push({
      ...refOf(row),
      health: row.health,
      level: row.level,
      phase: row.phase,
      startDate,
      endDate: plannedEndDate,
      progressPct: row.progressPct,
      milestones: project.milestones.flatMap((m) =>
        m.date === null
          ? []
          : [
              {
                milestoneId: m.milestoneId,
                name: m.name,
                owner: m.owner,
                date: m.date,
                status: m.status,
                overdue: m.status !== 'Completado' && m.date < opts.cutoff,
              },
            ],
      ),
    });
  }
  entries.sort((a, b) => compareText(a.startDate, b.startDate));

  const dates = [
    opts.cutoff,
    ...entries.flatMap((e) => [e.startDate, e.endDate, ...e.milestones.map((m) => m.date)]),
  ].sort(compareText);
  const first = dates[0];
  const last = dates[dates.length - 1];
  const range =
    entries.length === 0 || first === undefined || last === undefined
      ? null
      : { from: addDays(first, -CALENDAR_MARGIN_DAYS), to: addDays(last, CALENDAR_MARGIN_DAYS) };
  return { cutoff: opts.cutoff, range, entries, withoutDates };
}

/** Una planta no: sus fechas clave ya llegan como hitos desde su Levantamiento. */
function lateKeyDates(project: PortfolioProject, cutoff: string) {
  return project.plantDigest == null ? overdueKeyDates(project.keyDates ?? [], cutoff) : [];
}

/**
 * Hitos pendientes vencidos (antes del corte) y los de los próximos 30 días (del día del corte en adelante). Un hito
 * sin fecha o Completado no es alerta; sin estado cuenta como pendiente.
 */
export function milestoneAlerts(projects: PortfolioProject[], opts: AggregateOptions): MilestoneAlerts {
  const overdue: MilestoneAlert[] = [];
  const upcoming: MilestoneAlert[] = [];
  const cutoffDay = isoDay(opts.cutoff);
  for (const { project, row } of visibleProjects(projects, opts)) {
    for (const m of project.milestones) {
      if (m.status === 'Completado' || m.date === null) continue;
      const days = isoDay(m.date) - cutoffDay;
      if (days > ALERT_WINDOW_DAYS) continue;
      const alert: MilestoneAlert = {
        projectKey: row.key,
        projectName: row.name,
        milestoneId: m.milestoneId,
        name: m.name,
        owner: m.owner,
        acceptanceCriteria: m.acceptanceCriteria,
        status: m.status,
        date: m.date,
        daysFromCutoff: days,
      };
      (days < 0 ? overdue : upcoming).push(alert);
    }
    for (const k of lateKeyDates(project, opts.cutoff)) {
      const date = k.plannedDate as string;
      overdue.push({
        projectKey: row.key,
        projectName: row.name,
        milestoneId: null,
        name: `Fecha clave: ${k.name}`,
        owner: null,
        acceptanceCriteria: null,
        status: null,
        date,
        daysFromCutoff: isoDay(date) - cutoffDay,
      });
    }
  }
  const byDate = (a: MilestoneAlert, b: MilestoneAlert) => compareText(a.date, b.date);
  return { overdue: overdue.sort(byDate), upcoming: upcoming.sort(byDate) };
}

const average = (values: number[]): number | null =>
  values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;

const benefitLines = (project: PortfolioProject): BenefitLine[] =>
  project.benefits.map((b) => ({
    name: b.name,
    type: b.type,
    kpi: b.kpi,
    baseline: b.baseline,
    target: b.target,
    actual: b.actual,
    measurementDate: b.measurementDate,
    status: b.status,
    progressPct: benefitProgress(b.baseline, b.target, b.actual),
  }));

const measurable = (lines: BenefitLine[]): number[] =>
  lines.flatMap((l) => (l.progressPct === null ? [] : [l.progressPct]));

/**
 * Beneficios por tipo (los siete de la lista PULSE aunque no tengan; «Sin tipo» solo si existe): cuántos, en cuántos
 * proyectos y el avance promedio de los medibles.
 */
export function benefitsByType(projects: PortfolioProject[], opts: AggregateOptions): BenefitTypeRow[] {
  const all = visibleProjects(projects, opts).flatMap(({ project, row }) =>
    benefitLines(project).map((line) => ({ key: row.key, line })),
  );
  const names: string[] = [...BENEFIT_TYPES];
  if (all.some(({ line }) => line.type === null)) names.push(NO_TYPE);
  return names.map((type) => {
    const rows = all.filter(({ line }) => (line.type ?? NO_TYPE) === type);
    return {
      type,
      count: rows.length,
      projects: new Set(rows.map((r) => r.key)).size,
      averageProgressPct: average(measurable(rows.map((r) => r.line))),
    };
  });
}

/** Beneficios de cada proyecto visible que tiene alguno (tras el filtro opcional por tipo), con su avance. */
export function benefitsByProject(
  projects: PortfolioProject[],
  opts: BenefitsByProjectOptions,
): ProjectBenefits[] {
  const wanted = opts.benefitType ?? null;
  const out: ProjectBenefits[] = [];
  for (const { project, row } of visibleProjects(projects, opts)) {
    const benefits = benefitLines(project).filter((b) => wanted === null || (b.type ?? NO_TYPE) === wanted);
    if (benefits.length === 0) continue;
    out.push({ ...refOf(row), averageProgressPct: average(measurable(benefits)), benefits });
  }
  return out;
}

// --- Resumen -----------------------------------------------------------------------------------------------------

/**
 * Indicadores, titular, filas ordenables, riesgos Altos, dispersión, ciclo de vida y próximos PC del portafolio a la
 * fecha de corte. Pura: no muta la entrada, no lee reloj ni disco. Los cerrados quedan fuera salvo `includeClosed`.
 */
export function summarize(projects: PortfolioProject[], opts: SummaryOptions): Summary {
  const computed = computeAll(projects, opts.cutoff);
  const visible = visibleOf(computed, opts);
  return {
    cutoff: opts.cutoff,
    kpis: buildKpis(visible),
    headline: buildHeadline(
      computed.map((c) => c.row),
      opts.filters,
      opts.cutoff,
    ),
    rows: sortRows(
      visible.map((c) => c.row),
      opts.sort,
    ),
    topRisks: topRisksOf(visible),
    scatter: scatterOf(visible),
    lifecycle: lifecycleOf(visible),
    nextControlPoints: nextControlPointsOf(visible, opts.cutoff),
  };
}
