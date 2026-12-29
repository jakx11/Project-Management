import type { ReactNode } from 'react';
import type { ProjectView } from '../../../renderer/api';
import { benefitProgress } from '../domain/benefits';
import { riskLevel } from '../domain/risk';
import { overdueKeyDates } from '../schedule/vigentes';
import type { HealthStatus } from '../domain/types';
import { fmt1, fmtInt } from '../../../renderer/ui/format';

// Tarjetas KPI de la pantalla del proyecto (look and feel de CMI): borde superior naranja, cifra grande en Archivo
// con el color de su estado. Todo se deriva de la vista del proyecto; el estado va siempre en glifo + texto.

type Tone = 'good' | 'warn' | 'crit';
const GLYPH: Record<Tone, string> = { good: '✓', warn: '▲', crit: '✕' };
const HEALTH_TONE: Record<HealthStatus, Tone> = { Saludable: 'good', Atención: 'warn', Crítico: 'crit' };
const APPROVED = new Set(['Aprobar', 'Aprobar con condiciones']);

export interface KpiFigures {
  health: { status: HealthStatus; reason: string };
  /** `null` mientras el proyecto no tiene nivel (sin matriz de Puntos de Control). */
  controlPoints: { approved: number; total: number } | null;
  overdueMilestones: number;
  highRisks: number;
  /** Promedio del avance de los beneficios que ya tienen valor real; `null` si ninguno. */
  benefits: { average: number; measured: number } | null;
}

export function kpiFigures(view: ProjectView, today: string): KpiFigures {
  const h = view.computed.health;
  const cause = h.cause === undefined ? undefined : h.signals.find((s) => s.name === h.cause);
  const points = view.computed.controlPoints;
  const applicable = points?.filter((p) => p.applies) ?? [];
  const approved = applicable.filter((p) => {
    const record = view.controlPoints.find((r) => r.n === p.n);
    return record !== undefined && APPROVED.has(record.decision);
  }).length;
  const progress = view.benefits
    .map((b) => benefitProgress(b.baseline, b.target, b.actual))
    .filter((p): p is number => p !== null);
  return {
    health: { status: h.status, reason: cause?.reason ?? 'Las cuatro señales están bien' },
    controlPoints: points === null ? null : { approved, total: applicable.length },
    // Se cuenta como en el Tablero: los hitos vigentes (los del cronograma si lo hay) y las fechas clave vencidas.
    // En una planta las fechas clave ya vienen entre los hitos vigentes. Fechas ISO: el orden de texto es el de fechas.
    overdueMilestones:
      view.computed.vigentes.milestones.filter(
        (m) => m.status !== 'Completado' && m.date !== null && m.date < today,
      ).length + (view.computed.plant ? 0 : overdueKeyDates(view.schedule.keyDates, today).length),
    highRisks: view.raid.filter(
      (r) => (r.status ?? 'Abierto') !== 'Cerrado' && riskLevel(r, null).level === 'Alto',
    ).length,
    benefits:
      progress.length === 0
        ? null
        : { average: progress.reduce((a, b) => a + b, 0) / progress.length, measured: progress.length },
  };
}

const plural = (n: number, one: string, many: string) => `${String(n)} ${n === 1 ? one : many}`;

function Card({
  label,
  tone,
  value,
  note,
  meter,
  text = false,
}: {
  label: string;
  tone?: Tone;
  value: ReactNode;
  note: ReactNode;
  meter?: { pct: number; label: string };
  text?: boolean;
}) {
  return (
    <li className="kpi">
      <p className="kl">{label}</p>
      <div className={`kv${text ? ' txt' : ''}${tone === undefined ? '' : ` ${tone}`}`}>{value}</div>
      {meter === undefined ? null : (
        <div className="meter" role="img" aria-label={meter.label}>
          <i style={{ width: `${String(Math.round(meter.pct))}%` }} />
        </div>
      )}
      <p className={`ks${tone === undefined ? '' : ` ${tone}`}`}>{note}</p>
    </li>
  );
}

export function Kpis({ view, today }: { view: ProjectView; today: string }) {
  const k = kpiFigures(view, today);
  const healthTone = HEALTH_TONE[k.health.status];
  const cp = k.controlPoints;
  const cpPct = cp === null || cp.total === 0 ? 0 : (cp.approved / cp.total) * 100;
  const lateTone: Tone = k.overdueMilestones > 0 ? 'warn' : 'good';
  const riskTone: Tone = k.highRisks > 0 ? 'crit' : 'good';
  return (
    <ul className="kpis" aria-label="Indicadores del proyecto">
      <Card
        label="Salud del proyecto"
        tone={healthTone}
        text
        value={
          <>
            <span aria-hidden="true">{GLYPH[healthTone]}</span> {k.health.status}
          </>
        }
        note={k.health.reason}
      />
      <Card
        label="Puntos de Control aprobados"
        value={
          cp === null ? (
            <span className="dash" role="img" aria-label="Sin calcular">
              —
            </span>
          ) : (
            <>
              {cp.approved}
              <small>de {cp.total}</small>
            </>
          )
        }
        {...(cp === null
          ? {}
          : { meter: { pct: cpPct, label: `${fmtInt(Math.round(cpPct))} por ciento del recorrido` } })}
        note={cp === null ? 'Falta la clasificación' : `${fmtInt(Math.round(cpPct))} % del recorrido`}
      />
      <Card
        label="Hitos vencidos"
        tone={lateTone}
        value={
          <>
            <span aria-hidden="true">{GLYPH[lateTone]}</span> {k.overdueMilestones}
          </>
        }
        note={
          k.overdueMilestones > 0
            ? `${plural(k.overdueMilestones, 'pendiente', 'pendientes')} con fecha anterior a hoy`
            : 'Ningún pendiente con fecha pasada'
        }
      />
      <Card
        label="Riesgos altos vigentes"
        tone={riskTone}
        value={
          <>
            <span aria-hidden="true">{GLYPH[riskTone]}</span> {k.highRisks}
          </>
        }
        note={k.highRisks > 0 ? 'Sin cerrar, de nivel Alto' : 'Ninguno sin cerrar'}
      />
      <Card
        label="Avance de beneficios"
        value={
          k.benefits === null ? (
            <span className="dash" role="img" aria-label="Sin datos">
              —
            </span>
          ) : (
            <>
              {fmt1(k.benefits.average)}
              <small>%</small>
            </>
          )
        }
        {...(k.benefits === null
          ? {}
          : {
              meter: {
                pct: k.benefits.average,
                label: `${fmt1(k.benefits.average)} por ciento`,
              },
            })}
        note={
          k.benefits === null
            ? 'Sin valor real todavía'
            : `Promedio de ${plural(k.benefits.measured, 'beneficio medido', 'beneficios medidos')}`
        }
      />
    </ul>
  );
}
