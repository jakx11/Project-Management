import type { ReactNode } from 'react';
import type { ProjectView } from '../../../renderer/api';
import { fmt1 } from '../../../renderer/ui/format';
import { riskLevel } from '../domain/risk';
import type { HealthStatus } from '../domain/types';
import { NO_PROGRESS, ORIGIN_TEXT } from './origin';

// Tarjetas KPI de una planta: en lugar de Puntos de Control y beneficios, avance y compuertas del Levantamiento.

type Tone = 'good' | 'warn' | 'crit';
const GLYPH: Record<Tone, string> = { good: '✓', warn: '▲', crit: '✕' };
const HEALTH_TONE: Record<HealthStatus, Tone> = { Saludable: 'good', Atención: 'warn', Crítico: 'crit' };

function Card({
  label,
  tone,
  value,
  note,
  text = false,
}: {
  label: string;
  tone?: Tone;
  value: ReactNode;
  note: ReactNode;
  text?: boolean;
}) {
  const state = tone === undefined ? '' : ` ${tone}`;
  return (
    <li className="kpi">
      <p className="kl">{label}</p>
      <div className={`kv${text ? ' txt' : ''}${state}`}>
        {tone === undefined ? null : <span aria-hidden="true">{GLYPH[tone]} </span>}
        {value}
      </div>
      <p className={`ks${state}`}>{note}</p>
    </li>
  );
}

export function PlantKpis({ view, today }: { view: ProjectView; today: string }) {
  const { health, vigentes, plant } = view.computed;
  if (plant === null) return null;
  const cause = health.signals.find((s) => s.name === health.cause);
  const overdue = plant.keyDates.filter((k) => k.date !== null && k.date < today && !k.stepsReady).length;
  const risks = view.raid.filter(
    (r) => (r.status ?? 'Abierto') !== 'Cerrado' && riskLevel(r, null).level === 'Alto',
  ).length;
  return (
    <ul className="kpis" aria-label="Indicadores de la planta">
      <Card
        label="Salud del proyecto"
        tone={HEALTH_TONE[health.status]}
        text
        value={health.status}
        note={cause?.reason ?? 'Las cuatro señales están bien'}
      />
      <Card
        label="Avance"
        value={
          vigentes.progressPct === null ? (
            <span className="dash" role="img" aria-label="Sin dato">
              —
            </span>
          ) : (
            <>
              {fmt1(vigentes.progressPct)}
              <small>%</small>
            </>
          )
        }
        note={
          vigentes.progressPct === null ? NO_PROGRESS : ORIGIN_TEXT[vigentes.progressSource ?? 'referencia']
        }
      />
      <Card
        label="Compuertas listas"
        value={
          <>
            {plant.gatesReady}
            <small>de 12</small>
          </>
        }
        note={
          plant.nextStep === null ? 'Las 12 están listas' : `Sigue la del paso ${String(plant.nextStep.n)}`
        }
      />
      <Card
        label="Fechas clave vencidas"
        tone={overdue > 0 ? 'warn' : 'good'}
        value={overdue}
        note={overdue > 0 ? 'Vencidas y sin sus compuertas listas' : 'Ninguna vencida sin su compuerta'}
      />
      <Card
        label="Riesgos altos vigentes"
        tone={risks > 0 ? 'crit' : 'good'}
        value={risks}
        note={risks > 0 ? 'Sin cerrar, de nivel Alto' : 'Ninguno sin cerrar'}
      />
    </ul>
  );
}
