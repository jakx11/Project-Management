// Contratos de los agregados del Tablero (plan §3.4, T110). Solo tipos: los usan `aggregate.ts` y, después, la
// interfaz de las pestañas. `Summary` es extensible: T111 agrega los datos derivados de cada pestaña.
import type { PlantDigest } from '../../../shared/plant/types';
import type { BenefitType } from '../domain/benefits';
import type { ControlPointNumber, Decision } from '../domain/control-points';
import type { MilestoneStatus, SignalName } from '../domain/health';
import type { RaidStatus, RaidType, RiskLevel } from '../domain/risk';
import type { AnchorName, HealthStatus, Level, Phase } from '../domain/types';
import type { ProjectStatus } from '../model';
import type { Verdict } from '../transfer/types';

/** Nivel mostrado: el del dominio o «Sin clasificar» cuando `classify` no pudo calcularlo. */
export type LevelFilter = Level | 'Sin clasificar';

/** Cada filtro vale `null` cuando no filtra. «Sin gerente» y «Sin tipo» filtran a los proyectos sin ese dato. */
export interface Filters {
  /** `PortfolioProject.source.file`. */
  file: string | null;
  manager: string | null;
  projectType: string | null;
  level: LevelFilter | null;
  health: HealthStatus | null;
  /** Solo los proyectos con el veredicto de Transferencia o el Final en «SÍ» (T441). */
  readyToSign: boolean;
}

export const NO_FILTERS: Filters = {
  file: null,
  manager: null,
  projectType: null,
  level: null,
  health: null,
  readyToSign: false,
};
export const NO_MANAGER = 'Sin gerente';
export const NO_TYPE = 'Sin tipo';

/** Lo que toda función de agregado recibe además de los proyectos. Puras: el corte entra como dato. */
export interface AggregateOptions {
  /** Fecha de corte `AAAA-MM-DD`; entra como dato, nunca se lee el reloj. */
  cutoff: string;
  filters: Filters;
  includeClosed: boolean;
}

export interface SummaryOptions extends AggregateOptions {
  /** Orden de las filas; por omisión, peor salud primero. */
  sort?: SortSpec;
}

export type SortColumn =
  'name' | 'level' | 'phase' | 'health' | 'progress' | 'budget' | 'nextControlPoint' | 'highRisks';

/** `asc` ordena por el valor natural (salud: Saludable a Crítico; nivel: Simple a Estratégico). Vacíos siempre al final. */
export interface SortSpec {
  column: SortColumn;
  direction: 'asc' | 'desc';
}

export interface NextControlPointView {
  /** `none`: sin clasificar, así que no hay matriz de Puntos de Control (como en «Mis proyectos»). */
  kind: 'next' | 'allApproved' | 'none';
  n: ControlPointNumber | null;
  name: string;
  plannedDate: string | null;
  blockedByVeto: boolean;
  /** Cuántos PC tienen decisión Aprobar o Aprobar con condiciones. */
  approvedCount: number;
  /** Cuántos PC aplican a este proyecto (mismo criterio que `approvedCount`): «3 de 7 que aplican». 0 sin clasificar. */
  applicableCount: number;
}

export interface SignalView {
  name: SignalName;
  /** `null` si la señal no se pudo calcular (falta un dato). */
  status: HealthStatus | null;
  reason: string;
}

/** Lo que el Tablero cuenta de la transferencia de un proyecto, con el corte del Tablero; no cambia salud ni nivel. */
export interface TransferRow {
  packagePct: number;
  criticalPending: number;
  openHigh: number;
  dueSoon: number;
  expired: number;
  verdictTransfer: Verdict;
  verdictFinal: Verdict;
  /** El veredicto de Transferencia o el Final está en «SÍ». */
  ready: boolean;
}

export interface ProjectRow {
  key: string;
  sourceId: string;
  name: string;
  file: string;
  manager: string | null;
  projectType: string | null;
  /** `null` = sin clasificar. */
  level: Level | null;
  /** Planta nueva: sin Clasificación ni Puntos de Control, así que no cuenta como «sin clasificar» (CA-22). */
  isPlant: boolean;
  /** Resumen del Levantamiento; `null` si no es planta o si es ilegible. */
  plant: PlantDigest | null;
  /** Motivo de «Sin clasificar», del dominio. */
  unclassifiedReason: string | null;
  phase: Phase | null;
  status: ProjectStatus | null;
  closed: boolean;
  health: HealthStatus;
  healthCause: SignalName | null;
  signals: SignalView[];
  progressPct: number | null;
  approvedBudgetUsd: number | null;
  executedBudgetUsd: number | null;
  /** Ejecutado ÷ aprobado × 100; `null` sin presupuesto aprobado. */
  executedPct: number | null;
  nextControlPoint: NextControlPointView;
  highRisks: number;
  overdueMilestones: number;
  pendingDecision: string | null;
  /** `null` sin transferencia o con una ilegible (el motivo va en `transferIssue`). */
  transfer: TransferRow | null;
  /** Motivo en español de una transferencia ilegible; el proyecto se muestra igual. */
  transferIssue: string | null;
  /** Avisos del lector más los de este cálculo (sin fechas, sin clasificar). */
  warnings: string[];
}

export interface TopRisk {
  projectKey: string;
  projectName: string;
  itemId: string | null;
  type: string;
  description: string | null;
  /** Probabilidad por impacto; `null` si es Alto solo por el ancla afectada. */
  score: number | null;
  level: RiskLevel;
  owner: string | null;
  status: string;
  reviewDate: string | null;
  reviewOverdue: boolean;
}

export interface Kpis {
  /** 1. Proyectos visibles y reparto por nivel (los sin clasificar van aparte y no entran en el nivel). */
  projects: { total: number; byLevel: Record<Level, number>; unclassified: number; plants?: number };
  /** 2. Salud del portafolio. */
  health: Record<HealthStatus, number>;
  /** 3. Presupuesto ejecutado frente al aprobado (suma de los visibles). */
  budget: { approvedUsd: number; executedUsd: number; executedPct: number | null };
  /** 4. Riesgos Altos vigentes y en cuántos proyectos. */
  highRisks: { count: number; projects: number };
  /** 5. Hitos pendientes con fecha anterior al corte. */
  overdueMilestones: { count: number };
  /** 6. Promedio (0 a 100) del avance de beneficios de los proyectos que lo tienen; `null` si ninguno. */
  benefits: { averageProgressPct: number | null; projects: number };
}

/** Titular: se calcula sobre los proyectos no cerrados que cumplen el filtro de gerente (como el Tablero). */
export interface Headline {
  active: number;
  critical: number;
  attention: number;
  healthy: number;
  highRisks: number;
  overdueMilestones: number;
  /** Puntos de Control con fecha entre el corte y 14 días después. */
  controlPointsNext14Days: number;
  text: string;
}

export interface Summary {
  cutoff: string;
  kpis: Kpis;
  headline: Headline;
  rows: ProjectRow[];
  /** Riesgos Altos vigentes de los proyectos visibles, mayor puntaje primero. */
  topRisks: TopRisk[];
  /** Avance contra presupuesto ejecutado (T111). */
  scatter: ScatterResult;
  /** Proyectos por fase PULSE (T111). */
  lifecycle: Lifecycle;
  /** Próximos Puntos de Control por fecha (T111). */
  nextControlPoints: NextControlPointItem[];
}

// --- T111: datos derivados de cada pestaña ---------------------------------------------------------------------

export interface ProjectRef {
  key: string;
  name: string;
}

export interface ScatterPoint extends ProjectRef {
  health: HealthStatus;
  level: Level | null;
  /** Avance del cronograma (0 a 100 o más, tal como viene). */
  progressPct: number;
  /** Ejecutado ÷ aprobado × 100, sin acotar. */
  executedPct: number;
  /** `progressPct` acotado a 0–100: la posición horizontal. */
  x: number;
  /** `executedPct` acotado a 0–100: la posición vertical. */
  y: number;
}

/** Sin avance o sin presupuesto aprobado y ejecutado no hay punto: el proyecto va en `missing`. */
export interface ScatterResult {
  points: ScatterPoint[];
  missing: ProjectRef[];
}

export interface LifecycleProject extends ProjectRef {
  health: HealthStatus;
  level: Level | null;
}

export interface LifecyclePhase {
  phase: Phase;
  count: number;
  projects: LifecycleProject[];
}

export interface Lifecycle {
  /** Las siete fases en el orden PULSE, aunque estén vacías. */
  phases: LifecyclePhase[];
  withoutPhase: LifecycleProject[];
}

export interface NextControlPointItem {
  projectKey: string;
  projectName: string;
  health: HealthStatus;
  level: Level | null;
  n: ControlPointNumber;
  name: string;
  plannedDate: string;
  /** Días del corte a la fecha prevista; negativo = vencido. */
  daysFromCutoff: number;
  overdue: boolean;
  blockedByVeto: boolean;
  /** Decisión capturada de ese PC, o `null` si no hay fila. */
  decision: Decision | null;
}

export type RiskStatusFilter = 'vigentes' | 'cerrados' | 'todos';

export interface RiskMatrixOptions extends AggregateOptions {
  /** Por omisión, `vigentes` (todo lo que no está Cerrado). */
  status?: RiskStatusFilter;
  /** Nivel del riesgo (dominio); `null` o ausente = todos. */
  level?: RiskLevel | null;
}

export type Scale = 1 | 2 | 3 | 4 | 5;

/** Un elemento del RAID con su nivel calculado por el dominio. */
export interface RiskItem {
  projectKey: string;
  projectName: string;
  itemId: string | null;
  type: RaidType;
  description: string | null;
  probability: Scale | null;
  impact: Scale | null;
  affectedAnchor: AnchorName | null;
  /** Probabilidad por impacto; `null` si falta alguno. */
  score: number | null;
  /** `null` si no hay puntaje ni ancla afectada. */
  level: RiskLevel | null;
  owner: string | null;
  mitigation: string | null;
  triggerEvent: string | null;
  contingency: string | null;
  /** Sin estado = Abierto. */
  status: RaidStatus;
  reviewDate: string | null;
  /** Revisión anterior al corte en un riesgo que no está Cerrado. */
  reviewOverdue: boolean;
}

export interface RiskCell {
  probability: Scale;
  impact: Scale;
  score: number;
  /** Zona de color de la celda: el nivel del dominio para ese puntaje (sin ancla). */
  zone: RiskLevel;
  count: number;
  items: RiskItem[];
}

export interface RiskMatrix {
  /** 25 celdas: impacto de 5 a 1 y, dentro de cada uno, probabilidad de 1 a 5. */
  cells: RiskCell[];
  /** Todo lo que cumple los filtros, mayor puntaje primero y sin puntaje al final. */
  items: RiskItem[];
  /** Sin probabilidad o sin impacto: no caben en la matriz. */
  unplaced: RiskItem[];
  total: number;
}

export interface CalendarMilestone {
  milestoneId: string | null;
  name: string;
  owner: string | null;
  date: string;
  status: MilestoneStatus | null;
  /** Pendiente con fecha anterior al corte. */
  overdue: boolean;
}

export interface CalendarEntry extends ProjectRef {
  health: HealthStatus;
  level: Level | null;
  phase: Phase | null;
  startDate: string;
  endDate: string;
  progressPct: number | null;
  /** Solo los hitos con fecha, en el orden capturado. */
  milestones: CalendarMilestone[];
}

export interface CalendarResult {
  cutoff: string;
  /** Eje del calendario: de la fecha más temprana a la más tardía (con la de corte) con 8 días de margen. */
  range: { from: string; to: string } | null;
  entries: CalendarEntry[];
  /** Proyectos sin fecha de inicio o de fin: no entran en el calendario (EDGE-1). */
  withoutDates: ProjectRef[];
}

export interface MilestoneAlert {
  projectKey: string;
  projectName: string;
  milestoneId: string | null;
  name: string;
  owner: string | null;
  acceptanceCriteria: string | null;
  status: MilestoneStatus | null;
  date: string;
  /** Días del corte al hito; negativo = vencido. */
  daysFromCutoff: number;
}

export interface MilestoneAlerts {
  /** Pendientes con fecha anterior al corte, el más antiguo primero. */
  overdue: MilestoneAlert[];
  /** Pendientes del día del corte a 30 días después, el más próximo primero. */
  upcoming: MilestoneAlert[];
}

export interface BenefitTypeRow {
  /** Uno de los siete tipos de la lista PULSE, o «Sin tipo» (solo si algún beneficio no tiene tipo). */
  type: string;
  count: number;
  projects: number;
  /** Promedio (0 a 100) del avance de los beneficios medibles; `null` si ninguno. */
  averageProgressPct: number | null;
}

export interface BenefitLine {
  name: string;
  type: BenefitType | null;
  kpi: string | null;
  baseline: number | null;
  target: number | null;
  actual: number | null;
  measurementDate: string | null;
  status: string | null;
  /** (real − línea base) ÷ (meta − línea base), de 0 a 100; `null` si no se puede medir. */
  progressPct: number | null;
}

export interface ProjectBenefits extends ProjectRef {
  averageProgressPct: number | null;
  benefits: BenefitLine[];
}

export interface BenefitsByProjectOptions extends AggregateOptions {
  /** Un tipo de beneficio o «Sin tipo»; `null` o ausente = todos. */
  benefitType?: string | null;
}
