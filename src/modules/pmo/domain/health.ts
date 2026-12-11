import { formatDecimal } from './format';
import { riskLevel, type RaidStatus, type RiskInput } from './risk';
import type { HealthStatus, Phase } from './types';

// Salud del proyecto (spec, *Comportamiento* §Salud; Tablero 21): la peor de cuatro señales.

export type MilestoneStatus = 'Saludable' | 'Atención' | 'En riesgo' | 'Crítico' | 'Completado';
export type TestResult = 'Pasa' | 'No pasa' | 'Pendiente';
export type Severity = 'Crítica' | 'Alta' | 'Media' | 'Baja' | 'N-A';
export type SignalName = 'Riesgos' | 'Hitos' | 'Calidad' | 'Presupuesto';

export interface HealthInput {
  phase: Phase | null;
  risks: readonly (RiskInput & { status: RaidStatus })[];
  milestones: readonly { status: MilestoneStatus; date: string | null }[];
  tests: readonly { result: TestResult; severity: Severity | null }[];
  approvedBudgetUsd: number | null;
  executedBudgetUsd: number | null;
  /** % de avance del cronograma, 0 a 100. */
  scheduleProgressPct: number | null;
}

export type Signal =
  | { name: SignalName; computed: true; status: HealthStatus; reason: string }
  | { name: SignalName; computed: false; missing: string[]; reason: string };

export interface Health {
  status: HealthStatus;
  cause?: SignalName;
  signals: Signal[];
}

const RANK: Record<HealthStatus, number> = { Saludable: 0, Atención: 1, Crítico: 2 };
const LATE_PHASES = new Set<Phase>(['Despliegue', 'Cierre', 'Realización de Beneficios']);
const BUDGET_CUT_ATTENTION = 12;
const BUDGET_CUT_CRITICAL = 25;

const computed = (name: SignalName, status: HealthStatus, reason: string): Signal => ({
  name,
  computed: true,
  status,
  reason,
});

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function risksSignal(risks: HealthInput['risks']): Signal {
  const open = risks.filter((r) => r.status !== 'Cerrado').map((r) => riskLevel(r, null).level);
  const high = open.filter((l) => l === 'Alto').length;
  const medium = open.filter((l) => l === 'Medio').length;
  if (high > 0)
    return computed('Riesgos', 'Crítico', `${plural(high, 'riesgo Alto', 'riesgos Altos')} sin cerrar`);
  if (medium > 0)
    return computed('Riesgos', 'Atención', `${plural(medium, 'riesgo Medio', 'riesgos Medios')} sin cerrar`);
  return computed('Riesgos', 'Saludable', 'Sin riesgos Altos ni Medios sin cerrar');
}

function milestonesSignal(milestones: HealthInput['milestones'], today: string): Signal {
  const pending = milestones.filter((m) => m.status !== 'Completado');
  const critical = pending.filter((m) => m.status === 'Crítico').length;
  if (critical > 0)
    return computed('Hitos', 'Crítico', `${plural(critical, 'hito Crítico', 'hitos Críticos')}`);
  const atRisk = pending.filter((m) => m.status === 'En riesgo' || m.status === 'Atención').length;
  // Fechas ISO `AAAA-MM-DD`: el orden de texto es el orden de fechas.
  const late = pending.filter((m) => m.date !== null && m.date < today).length;
  if (atRisk > 0 || late > 0) {
    const parts = [
      atRisk > 0 ? `${plural(atRisk, 'hito', 'hitos')} en riesgo o atención` : '',
      late > 0 ? `${plural(late, 'hito', 'hitos')} con fecha pasada sin completar` : '',
    ].filter(Boolean);
    return computed('Hitos', 'Atención', parts.join('; '));
  }
  return computed('Hitos', 'Saludable', 'Hitos al día');
}

function qualitySignal(tests: HealthInput['tests'], phase: Phase | null): Signal {
  const failing = tests.filter((t) => t.result === 'No pasa');
  const severe = failing.filter((t) => t.severity === 'Crítica' || t.severity === 'Alta').length;
  if (severe > 0) {
    return computed(
      'Calidad',
      'Crítico',
      `${plural(severe, 'prueba', 'pruebas')} «No pasa» de severidad Crítica o Alta`,
    );
  }
  if (failing.length > 0) {
    return computed(
      'Calidad',
      'Atención',
      `${plural(failing.length, 'prueba', 'pruebas')} «No pasa» de menor severidad`,
    );
  }
  const pending = tests.filter((t) => t.result === 'Pendiente').length;
  if (pending > 0 && phase !== null && LATE_PHASES.has(phase)) {
    return computed('Calidad', 'Atención', `${plural(pending, 'prueba', 'pruebas')} «Pendiente» en ${phase}`);
  }
  return computed('Calidad', 'Saludable', 'Sin pruebas fallidas');
}

function budgetSignal(p: HealthInput): Signal {
  const missing = [
    p.approvedBudgetUsd === null || p.approvedBudgetUsd <= 0 ? 'presupuesto aprobado' : '',
    p.executedBudgetUsd === null ? 'presupuesto ejecutado' : '',
    // Sin cronograma ni % de referencia no hay de dónde sacar el avance (enmienda de CA-23, pmo-cronograma).
    p.scheduleProgressPct === null ? 'el cronograma' : '',
  ].filter(Boolean);
  if (
    missing.length > 0 ||
    p.approvedBudgetUsd === null ||
    p.executedBudgetUsd === null ||
    p.scheduleProgressPct === null
  ) {
    return {
      name: 'Presupuesto',
      computed: false,
      missing,
      reason: `no calculada: falta ${missing.join(' y ')}`,
    };
  }
  const executedPct = (p.executedBudgetUsd / p.approvedBudgetUsd) * 100;
  // Redondeo a 6 decimales: 0,42 × 100 da 42,00000000000001 en coma flotante y rompería el corte.
  const gap = Math.round((executedPct - p.scheduleProgressPct) * 1e6) / 1e6;
  const reason = `Ejecutado ${formatDecimal(executedPct, 1)} % con ${formatDecimal(p.scheduleProgressPct, 1)} % de avance: ${formatDecimal(gap, 1)} puntos de diferencia`;
  const status: HealthStatus =
    gap > BUDGET_CUT_CRITICAL ? 'Crítico' : gap > BUDGET_CUT_ATTENTION ? 'Atención' : 'Saludable';
  return computed('Presupuesto', status, reason);
}

/** `today` en ISO `AAAA-MM-DD`: el dominio nunca lee la fecha del sistema. */
export function health(project: HealthInput, today: string): Health {
  const signals = [
    risksSignal(project.risks),
    milestonesSignal(project.milestones, today),
    qualitySignal(project.tests, project.phase),
    budgetSignal(project),
  ];
  let worst: (Signal & { computed: true }) | null = null;
  for (const s of signals) {
    if (s.computed && s.status !== 'Saludable' && (worst === null || RANK[s.status] > RANK[worst.status]))
      worst = s;
  }
  return worst === null
    ? { status: 'Saludable', signals }
    : { status: worst.status, cause: worst.name, signals };
}
