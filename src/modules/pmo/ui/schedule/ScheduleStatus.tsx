import { useMemo } from 'react';
import { buildScheduleReportData, type Breakdown } from '../../report/schedule-data';
import {
  breakdownNote,
  CURVE_ARIA,
  curveLegend,
  curveMarks,
  curveNote,
  LIGHT_ICON,
  lightLabel,
  NO_CURVE,
  pctText,
  saidSentence,
  scheduleFigures,
  type CurveMarks,
} from '../../report/schedule-view';
import type { ViewProps } from './ScheduleTab';

// Lo que abre el reporte del cronograma, en pantalla (reportes-pantallas, CR-04 a CR-06): mismo cálculo y textos.

const TONE = { '': '', mid: ' warn', bad: ' crit' } as const;

function CurveChart({ m }: { m: CurveMarks }) {
  return (
    <svg viewBox={`0 0 ${String(m.width)} ${String(m.height)}`} role="img" aria-label={CURVE_ARIA}>
      {m.grid.map((g) => (
        <g key={g.v}>
          <line className="grid" x1={m.left} y1={g.y} x2={m.width - m.right} y2={g.y} />
          <text className="axis" x={m.left - 8} y={g.labelY} textAnchor="end">
            {g.v}%
          </text>
        </g>
      ))}
      {m.ticks.map((t, i) => (
        <text key={i} className="axis" x={t.x} y={m.height - 8} textAnchor={t.anchor}>
          {t.label}
        </text>
      ))}
      <line className="cut" x1={m.cut.x} y1={m.top} x2={m.cut.x} y2={m.height - m.bottom} />
      <text className="axis" x={m.cut.labelX} y={m.top + 10} textAnchor={m.cut.anchor}>
        corte
      </text>
      {m.lines.map((l) => (
        <path key={l.cls} className={l.cls} d={l.d} />
      ))}
      {m.points.map((p) => (
        <circle key={p.title} className={p.cls} cx={p.x} cy={p.y} r={p.r}>
          <title>{p.title}</title>
        </circle>
      ))}
    </svg>
  );
}

function Progress({ id, title, list }: { id: string; title: string; list: readonly Breakdown[] }) {
  return (
    <section className="panel" aria-labelledby={id}>
      <div className="panel-h">
        <h2 id={id}>{title}</h2>
        <span className="meta">la marca es el planificado</span>
      </div>
      <ul className="cr-phase" aria-label={title}>
        {list.map((b) => (
          <li key={b.name} title={breakdownNote(b)}>
            <span>
              {b.name}
              <span className="cr-note">{breakdownNote(b)}</span>
            </span>
            <span className="meter" aria-hidden="true">
              <i style={{ width: `${String(b.pct ?? 0)}%` }} />
              {b.planned === null ? null : <b style={{ left: `${String(Math.min(99, b.planned))}%` }} />}
            </span>
            <span className="pc">{pctText(b.pct)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ScheduleStatus({ schedule, cutoff, view }: ViewProps) {
  const plant = view.computed.plant;
  const data = useMemo(
    () =>
      buildScheduleReportData({
        schedule,
        history: view.history ?? [],
        cutoff,
        steps: plant === null ? null : plant.steps.map(({ n, name }) => ({ n, name })),
      }),
    [schedule, view.history, cutoff, plant],
  );
  const curve = data.curve;
  return (
    <>
      <section className={`panel cr-light ${data.light}`} aria-label="Estado del cronograma">
        <span className="pill">
          {LIGHT_ICON[data.light]} {lightLabel(data)}
        </span>
        <b>{saidSentence(data)}</b>
      </section>
      <ul className="kpis cr-kpis cr-four" aria-label="Indicadores del cronograma">
        {scheduleFigures(data).map((f) => (
          <li className="kpi" key={f.label}>
            <p className="kl">{f.label}</p>
            <div className={`kv txt${TONE[f.tone]}`}>{f.value}</div>
            <p className="ks">{f.note}</p>
          </li>
        ))}
      </ul>
      <section className="panel section-gap cr-curve" aria-labelledby="h-curva">
        <div className="panel-h">
          <h2 id="h-curva">Curva S de avance</h2>
        </div>
        {curve === null ? (
          <p className="muted">{NO_CURVE}</p>
        ) : (
          <>
            <div className="cr-legend">
              {curveLegend(data, curve).map((l) => (
                <span key={l.cls}>
                  <i className={l.cls} />
                  {l.label}
                </span>
              ))}
            </div>
            <div className="cr-scroll" tabIndex={0} role="group" aria-label="Gráfico de la curva S">
              <CurveChart m={curveMarks(curve, data.cutoff)} />
            </div>
            <p className="muted">{curveNote(data, curve)}</p>
          </>
        )}
      </section>
      <div className="cr-two">
        <Progress id="h-fases" title={`Avance por ${data.groupKind}`} list={data.byPhase} />
        <Progress id="h-resp" title="Avance por responsable" list={data.byOwner} />
      </div>
    </>
  );
}
