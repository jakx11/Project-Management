import { addDays } from '../schedule/dates';
import type { ScheduleData } from '../schedule/types';
import { scheduleCompliance } from './compliance';
import type { IsoDay, Modality, ProgressBucket, TransferData, TransferSummary, Verdict } from './types';

// T406 · la única función que calcula el resumen y los dos veredictos (plan §0, «Una sola regla»). Pura:
// «hoy» y el presupuesto llegan como dato; nada de lo calculado se guarda.

/** Contratos «por vencer»: el fin cae en [hoy, hoy + 90], ambos incluidos. */
export const DUE_SOON_DAYS = 90;

export interface SummaryContext {
  today: IsoDay;
  approvedBudgetUsd: number | null;
  schedule: ScheduleData | null;
}

export const MODALITY_LABELS: Readonly<Record<Modality | 'none', string>> = {
  none: 'Modalidad por definir',
  Parcial: 'Entrega parcial',
  Definitiva: 'Entrega definitiva (one-shot)',
};

/** Un contrato sin fin no cuenta; antes de hoy está vencido; en [hoy, hoy + 90] está por vencer. */
export function classifyEnd(end: IsoDay | null, today: IsoDay): 'dueSoon' | 'expired' | null {
  if (end === null) return null;
  if (end < today) return 'expired';
  return end <= addDays(today, DUE_SOON_DAYS) ? 'dueSoon' : null;
}

const pct = (done: number, active: number): number => (active === 0 ? 0 : Math.round((done / active) * 100));

function bucket(id: string, name: string, points: TransferData['points']): ProgressBucket {
  const active = points.filter((p) => p.status !== 'na');
  const done = active.filter((p) => p.status === 'cumplido').length;
  return { id, name, active: active.length, done, pct: pct(done, active.length) };
}

const SIGN_OK = 'SÍ: se puede firmar';
const NOT_YET = 'NO todavía';

export interface Verdicts {
  verdictTransfer: Verdict;
  verdictFinal: Verdict;
}

/** Los dos veredictos; no dependen de «hoy». */
export function verdicts(t: TransferData): Verdicts {
  const active = t.points.filter((p) => p.status !== 'na');
  const critical = active.filter((p) => p.critical);
  const criticalPending = critical.filter((p) => p.status !== 'cumplido').length;
  const criticalPendingExcludingFinal = critical.filter(
    (p) => p.status !== 'cumplido' && !p.isFinalActPoint,
  ).length;
  const openItems = t.punchList.filter((i) => i.status !== 'Cerrado');
  const high = openItems.filter((i) => i.severity === 'Alta').length;

  const noCritical = 'no hay puntos críticos activos';
  const highReason = `pendientes de severidad Alta abiertos: ${String(high)}`;

  const transferOk = critical.length > 0 && criticalPending === 0 && high === 0;
  const transferReasons = [
    critical.length === 0 ? noCritical : `puntos críticos sin cumplir: ${String(criticalPending)}`,
    highReason,
  ];
  const verdictTransfer: Verdict = transferOk
    ? {
        ok: true,
        text: openItems.length > 0 ? `${SIGN_OK} (con pendientes registrados)` : SIGN_OK,
        reasons: [],
      }
    : { ok: false, text: `${NOT_YET} · ${transferReasons.join(' · ')}`, reasons: transferReasons };

  const unsignedPhases = t.phases.filter((f) => !f.transferActSigned).length;
  const finalReasons: string[] = [];
  if (t.phases.length === 0) finalReasons.push('sin fases o módulos definidos');
  if (unsignedPhases > 0) finalReasons.push(`actas de transferencia sin firmar: ${String(unsignedPhases)}`);
  if (critical.length === 0) finalReasons.push(noCritical);
  if (criticalPendingExcludingFinal > 0)
    finalReasons.push(`puntos críticos sin cumplir: ${String(criticalPendingExcludingFinal)}`);
  if (high > 0) finalReasons.push(highReason);
  const verdictFinal: Verdict =
    finalReasons.length === 0
      ? {
          ok: true,
          text: openItems.length > 0 ? `${SIGN_OK} (con observaciones menores registradas)` : SIGN_OK,
          reasons: [],
        }
      : { ok: false, text: `${NOT_YET} · ${finalReasons.join(' · ')}`, reasons: finalReasons };

  return { verdictTransfer, verdictFinal };
}

/** Variación del costo en % con un decimal; `null` si falta el costo real o el presupuesto falta o es 0. */
function costVariation(actualCost: number | null, budget: number | null): number | null {
  if (actualCost === null || budget === null || budget === 0) return null;
  return Math.round((actualCost / budget - 1) * 1000) / 10 + 0;
}

export function summarize(t: TransferData, ctx: SummaryContext): TransferSummary {
  const active = t.points.filter((p) => p.status !== 'na');
  const donePoints = active.filter((p) => p.status === 'cumplido').length;
  const critical = active.filter((p) => p.critical);
  const criticalDone = critical.filter((p) => p.status === 'cumplido').length;

  const open = t.punchList.filter((i) => i.status !== 'Cerrado');
  let dueSoon = 0;
  let expired = 0;
  for (const c of t.contracts) {
    const kind = classifyEnd(c.end, ctx.today);
    if (kind === 'expired') expired += 1;
    else if (kind === 'dueSoon') dueSoon += 1;
  }

  const delivered = t.contracts.filter(
    (c) => c.type === 'Servicio con monitoreo' && c.deliveryDate !== null && c.monitored !== 'N/A',
  );
  const monitored = delivered.filter((c) => c.monitored === 'Sí').length;

  return {
    activePoints: active.length,
    donePoints,
    packagePct: pct(donePoints, active.length),
    critical: { active: critical.length, done: criticalDone, pending: critical.length - criticalDone },
    open: {
      total: open.length,
      high: open.filter((i) => i.severity === 'Alta').length,
      medium: open.filter((i) => i.severity === 'Media').length,
      low: open.filter((i) => i.severity === 'Baja').length,
    },
    closedPunch: t.punchList.length - open.length,
    contracts: { total: t.contracts.length, dueSoon, expired },
    services: { delivered: delivered.length, monitored, unmonitored: delivered.length - monitored },
    modalityLabel: MODALITY_LABELS[t.delivery.modality ?? 'none'],
    phasesSigned: t.phases.filter((f) => f.transferActSigned).length,
    phases: t.phases.length,
    signaturesDone: t.signatures.filter((s) => s.signed).length,
    byGroup: t.groups.map((g) =>
      bucket(
        g.groupId,
        g.name,
        t.points.filter((p) => p.groupId === g.groupId),
      ),
    ),
    byPhase: t.phases.map((f) =>
      bucket(
        f.phaseId,
        f.name,
        t.points.filter((p) => p.phaseId === f.phaseId),
      ),
    ),
    costVariationPct: costVariation(t.indicators.actualCost, ctx.approvedBudgetUsd),
    scheduleCompliance: scheduleCompliance(ctx.schedule, ctx.today),
    ...verdicts(t),
  };
}
