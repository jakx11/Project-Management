import type { HealthStatus } from '../../domain/types';
import type { ProjectRow, ScatterPoint, Summary } from '../../portfolio/aggregate-types';
import { dec } from './portfolio-tab-format';
import { ProjectChip } from './PortfolioTabParts';

// Dispersión avance contra presupuesto ejecutado, en SVG a mano (sin librería de gráficos). La forma del punto repite
// la salud (círculo, triángulo, rombo) para que el estado no dependa del color.

const X = (v: number) => 52 + v * 4.8;
const Y = (v: number) => 312 - v * 2.9;
const ticks = [0, 20, 40, 60, 80, 100];

function Shape({ health, x, y }: { health: HealthStatus; x: number; y: number }) {
  const common = { stroke: 'var(--surface)', strokeWidth: 1.5, className: 'shape' } as const;
  if (health === 'Saludable') return <circle cx={x} cy={y} r={6.5} fill="var(--good)" {...common} />;
  if (health === 'Atención')
    return (
      <path
        d={`M${String(x)} ${String(y - 8)} L${String(x + 8)} ${String(y + 6)} L${String(x - 8)} ${String(y + 6)} Z`}
        fill="var(--warn)"
        strokeLinejoin="round"
        {...common}
      />
    );
  return (
    <rect
      x={x - 6.5}
      y={y - 6.5}
      width={13}
      height={13}
      transform={`rotate(45 ${String(x)} ${String(y)})`}
      fill="var(--crit)"
      {...common}
    />
  );
}

function missingReason(row: ProjectRow | undefined): string {
  if (row === undefined || row.progressPct === null) return 'sin avance del cronograma';
  if (row.approvedBudgetUsd === null || row.approvedBudgetUsd <= 0) return 'sin presupuesto aprobado';
  return 'sin presupuesto ejecutado';
}

const points = (list: [number, number][]) =>
  list.map(([a, b]) => `${String(X(a))},${String(Y(b))}`).join(' ');

export function Scatter({ summary, openProject }: { summary: Summary; openProject: (key: string) => void }) {
  const { points: dots, missing } = summary.scatter;
  const rows = new Map(summary.rows.map((r) => [r.key, r]));
  const describe = (p: ScatterPoint) =>
    `${p.key}: ${dec(p.progressPct, 0)} % de avance, ${dec(p.executedPct, 0)} % de presupuesto, ${p.health}`;
  return (
    <section className="panel" aria-labelledby="ptab-h-disp">
      <div className="panel-h">
        <h2 id="ptab-h-disp">Avance frente a presupuesto ejecutado</h2>
        <span className="meta">
          {dots.length} de {dots.length + missing.length} con datos
        </span>
      </div>
      <svg
        className="ptab-scatter"
        viewBox="0 0 560 366"
        role="img"
        aria-label={`Dispersión de avance del cronograma contra presupuesto ejecutado. ${
          dots.length === 0 ? 'Ningún proyecto tiene datos.' : dots.map(describe).join('; ')
        }.`}
      >
        <defs>
          <pattern
            id="ptab-hatch"
            width="7"
            height="7"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="7" height="7" fill="color-mix(in srgb, var(--crit) 9%, transparent)" />
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="7"
              stroke="color-mix(in srgb, var(--crit) 45%, transparent)"
              strokeWidth="1.4"
            />
          </pattern>
        </defs>
        {ticks.map((v) => (
          <g key={v}>
            <line className="grid" x1={X(0)} x2={X(100)} y1={Y(v)} y2={Y(v)} />
            <text x={X(0) - 8} y={Y(v) + 4} textAnchor="end">
              {v}
            </text>
            <text x={X(v)} y={Y(0) + 18} textAnchor="middle">
              {v}
            </text>
          </g>
        ))}
        <polygon
          className="zc"
          points={points([
            [0, 25],
            [75, 100],
            [0, 100],
          ])}
        />
        <polygon
          className="za"
          points={points([
            [0, 12],
            [88, 100],
            [75, 100],
            [0, 25],
          ])}
        />
        <line className="axis" x1={X(0)} x2={X(0)} y1={Y(0)} y2={Y(100)} />
        <line className="axis" x1={X(0)} x2={X(100)} y1={Y(0)} y2={Y(0)} />
        <line className="ref" x1={X(0)} y1={Y(0)} x2={X(100)} y2={Y(100)} />
        <text className="zlab" x={X(3)} y={Y(94)}>
          {'Crítica: gasto > avance + 25 pts'}
        </text>
        <text className="zlab" x={X(98)} y={Y(8)} textAnchor="end">
          Diagonal: gasto = avance
        </text>
        <text x={X(50)} y={Y(0) + 36} textAnchor="middle" style={{ fontWeight: 600 }}>
          Avance del cronograma (%)
        </text>
        <text
          transform={`translate(12 ${String(Y(50))}) rotate(-90)`}
          textAnchor="middle"
          style={{ fontWeight: 600 }}
        >
          Presupuesto ejecutado (%)
        </text>
        {dots.map((p) => {
          const cx = X(p.x);
          const cy = Y(p.y);
          const left = p.x >= 85;
          return (
            <g key={p.key}>
              <title>{`${p.key} ${p.name}: avance ${dec(p.progressPct, 0)} %, presupuesto ejecutado ${dec(p.executedPct, 0)} %, salud ${p.health}`}</title>
              <Shape health={p.health} x={cx} y={cy} />
              <text className="pt" x={cx + (left ? -10 : 10)} y={cy + 4} textAnchor={left ? 'end' : 'start'}>
                {p.key}
              </text>
            </g>
          );
        })}
      </svg>
      <ul className="ptab-legend" aria-label="Leyenda">
        <li>
          <svg width="14" height="14" viewBox="-8 -8 16 16" aria-hidden="true">
            <circle r="6" fill="var(--good)" />
          </svg>
          Saludable
        </li>
        <li>
          <svg width="14" height="14" viewBox="-8 -8 16 16" aria-hidden="true">
            <path d="M0 -7 L7 6 L-7 6 Z" fill="var(--warn)" />
          </svg>
          Atención
        </li>
        <li>
          <svg width="14" height="14" viewBox="-8 -8 16 16" aria-hidden="true">
            <rect x="-5.5" y="-5.5" width="11" height="11" transform="rotate(45)" fill="var(--crit)" />
          </svg>
          Crítico
        </li>
        <li>Zona rayada: gasto supera el avance en más de 25 puntos · zona tenue: entre 12 y 25</li>
      </ul>
      {missing.length > 0 ? (
        <div className="ptab-nodata">
          <h3>Sin datos para la dispersión ({missing.length})</h3>
          <ul>
            {missing.map((m) => {
              const row = rows.get(m.key);
              return (
                <li key={m.key}>
                  {row === undefined ? (
                    <span className="mono id">{m.key}</span>
                  ) : (
                    <ProjectChip projectKey={m.key} name={m.name} health={row.health} onOpen={openProject} />
                  )}{' '}
                  <span>
                    {m.name} — {missingReason(row)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
