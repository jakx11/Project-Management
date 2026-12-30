import { useMemo, useState } from 'react';
import { SortIcon, StateIcon } from '../../../../renderer/ui/icons';
import { summarize } from '../../portfolio/aggregate';
import type { ProjectRow, SortColumn, SortSpec } from '../../portfolio/aggregate-types';
import { dec, musd, pcTitle, plural, shortDate } from './portfolio-tab-format';
import { LevelTag, RowHealth } from './PortfolioTabParts';
import { gapPoints, routeMarks } from './route-model';
import type { TabProps } from './tab-types';

// Tabla «Estatus por proyecto»: ordenable por columnas (encabezado botón con aria-sort) y con avisos por fila.

interface Column {
  /** `null`: columna de lectura que no se ordena (Diferencia y Recorrido). */
  key: SortColumn | null;
  label: string;
  /** Nombre corto para «orden: …». */
  short: string;
  right?: boolean;
}

const COLUMNS: Column[] = [
  { key: 'name', label: 'Proyecto', short: 'proyecto' },
  { key: 'level', label: 'Nivel', short: 'nivel' },
  { key: 'phase', label: 'Fase', short: 'fase' },
  { key: 'health', label: 'Salud', short: 'salud' },
  { key: 'progress', label: 'Avance', short: 'avance', right: true },
  { key: null, label: 'Diferencia', short: 'diferencia', right: true },
  { key: 'budget', label: 'Presup.', short: 'presupuesto', right: true },
  { key: null, label: 'Recorrido', short: 'recorrido' },
  { key: 'nextControlPoint', label: 'Próximo PC', short: 'próximo PC' },
  { key: 'highRisks', label: 'Altos', short: 'riesgos Altos', right: true },
];

/** Orden por omisión del dominio: peor salud primero (de mayor a menor gravedad). */
const DEFAULT_SORT: SortSpec = { column: 'health', direction: 'desc' };

const Dash = () => <span className="dash">—</span>;

/** Diferencia ejecutado − avance, con signo y en puntos: «+23 pts» (se ejecuta más de lo que se avanza). */
const gapText = (gap: number): string =>
  `${gap >= 0 ? '+' : '−'}${Math.abs(gap).toLocaleString('es', { maximumFractionDigits: 1 })} pts`;

function Gap({ row }: { row: ProjectRow }) {
  const gap = gapPoints(row);
  if (gap === null) return <Dash />;
  return <span className={`gap-pts${gap > 0 ? ' over' : ''}`}>{gapText(gap)}</span>;
}

function Route({ row }: { row: ProjectRow }) {
  const marks = routeMarks(row);
  if (marks === null) return <Dash />;
  const total = marks.length;
  return (
    <span
      className="route-marks"
      role="img"
      aria-label={`${String(row.nextControlPoint.approvedCount)} de ${String(total)} Puntos de Control aprobados`}
    >
      {marks.map((m, i) => (
        <i key={i} className={m === 'off' ? undefined : m} />
      ))}
    </span>
  );
}

/** En una planta, la siguiente compuerta ocupa el lugar del próximo PC (CA-22). */
function NextGate({ row }: { row: ProjectRow }) {
  const { plant } = row;
  if (plant === null)
    return (
      <>
        <Dash />
        <span className="sub1">Levantamiento ilegible</span>
      </>
    );
  const step = plant.nextStep;
  if (step === null) return <span className="muted">Las 12 compuertas listas</span>;
  return (
    <>
      Compuerta paso {step.n}
      <span className="sub1">{step.name}</span>
      <span className="sub1">
        Faltan {step.gatePending} de {step.gateTotal} puntos
      </span>
    </>
  );
}

function NextControlPoint({ row }: { row: ProjectRow }) {
  const next = row.nextControlPoint;
  const count =
    next.applicableCount > 0
      ? `${String(next.approvedCount)} de ${String(next.applicableCount)} que aplican, aprobados`
      : null;
  if (row.isPlant) return <NextGate row={row} />;
  if (next.kind === 'next') {
    return (
      <>
        <span className="mono">PC{next.n}</span> ·{' '}
        {next.plannedDate === null ? 'sin fecha' : shortDate(next.plannedDate)}
        <span className="sub1">{pcTitle(next.name)}</span>
        {count === null ? null : <span className="sub1">{count}</span>}
        {next.blockedByVeto ? (
          <span className="veto">
            <StateIcon glyph="crit" size={10} />
            Bloqueado por veto Ciber/OT
          </span>
        ) : null}
      </>
    );
  }
  if (next.kind === 'allApproved') {
    return (
      <>
        <span className="muted">Todos aprobados</span>
        {count === null ? null : <span className="sub1">{count}</span>}
      </>
    );
  }
  return (
    <>
      <Dash />
      <span className="sub1">
        {row.level === null ? 'Sin clasificar: sin matriz de PC' : 'Sin Punto de Control próximo'}
      </span>
    </>
  );
}

type Props = Pick<TabProps, 'summary' | 'projects' | 'cutoff' | 'filters' | 'includeClosed' | 'openProject'>;

export function ProjectTable({ summary, projects, cutoff, filters, includeClosed, openProject }: Props) {
  const [sort, setSort] = useState<SortSpec | null>(null);
  const active = sort ?? DEFAULT_SORT;

  const rows = useMemo(
    () => (sort === null ? summary.rows : summarize(projects, { cutoff, filters, includeClosed, sort }).rows),
    [sort, summary, projects, cutoff, filters, includeClosed],
  );

  const hidden = useMemo(() => {
    if (includeClosed) return 0;
    const all = summarize(projects, { cutoff, filters, includeClosed: true }).rows;
    return all.filter((r) => r.closed).length - summary.rows.filter((r) => r.closed).length;
  }, [includeClosed, projects, cutoff, filters, summary]);

  const choose = (column: SortColumn) => {
    setSort(
      active.column === column
        ? { column, direction: active.direction === 'asc' ? 'desc' : 'asc' }
        : { column, direction: column === 'name' ? 'asc' : 'desc' },
    );
  };

  const current = COLUMNS.find((c) => c.key === active.column);
  const ascending = active.direction === 'asc';
  return (
    <section className="panel" aria-labelledby="ptab-h-tabla">
      <div className="panel-h">
        <h2 id="ptab-h-tabla">Estatus por proyecto</h2>
        <span className="meta">
          {plural(rows.length, 'proyecto', 'proyectos')}
          {hidden > 0 ? ` · ${plural(hidden, 'cerrado oculto', 'cerrados ocultos')}` : ''}
          {` · orden: ${current?.short ?? ''} ${ascending ? '↑' : '↓'}`}
        </span>
      </div>
      <div className="tablewrap free">
        <table className="data" aria-labelledby="ptab-h-tabla">
          <caption className="ptab-sr">
            Estatus de los proyectos del portafolio. Los encabezados se pueden ordenar.
          </caption>
          <thead>
            <tr>
              {COLUMNS.map((c) => {
                if (c.key === null)
                  return (
                    <th key={c.label} scope="col" className={c.right ? 'r' : undefined}>
                      {c.label}
                    </th>
                  );
                const key = c.key;
                const on = active.column === key;
                return (
                  <th
                    key={key}
                    scope="col"
                    className={c.right ? 'r' : undefined}
                    aria-sort={on ? (ascending ? 'ascending' : 'descending') : undefined}
                  >
                    <button
                      type="button"
                      aria-label={`Ordenar por ${c.label}${on ? (ascending ? ', ascendente' : ', descendente') : ''}`}
                      onClick={() => {
                        choose(key);
                      }}
                    >
                      {c.label}
                      <span className={`ptab-si${on && ascending ? ' up' : ''}`}>
                        <SortIcon />
                      </span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS.length}>
                  <div className="empty">
                    <p>
                      {projects.length === 0
                        ? 'No hay proyectos que mostrar.'
                        : 'Ningún proyecto cumple los filtros.'}
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.key} className={r.closed ? 'dim' : undefined}>
                  <td>
                    <button
                      type="button"
                      className="ptab-rowlink"
                      onClick={() => {
                        openProject(r.key);
                      }}
                    >
                      <span className="mono id">{r.key}</span> <span className="nm">{r.name}</span>
                    </button>
                    <span className="sub1">
                      {r.projectType ?? 'Sin tipo'} · {r.manager ?? 'Sin gerente'}
                    </span>
                    {r.warnings.map((w) => (
                      <span className="warnline" key={w}>
                        <StateIcon glyph="warn" size={10} />
                        {w}
                      </span>
                    ))}
                  </td>
                  <td className="nowrap">
                    <LevelTag level={r.level} plant={r.isPlant} />
                  </td>
                  <td>{r.phase ?? <Dash />}</td>
                  <td>
                    <RowHealth row={r} />
                    {r.healthCause !== null && !r.closed ? (
                      <span className="sub1">Señal: {r.healthCause}</span>
                    ) : null}
                  </td>
                  <td className="r">
                    {r.progressPct === null ? (
                      <Dash />
                    ) : (
                      <>
                        {dec(r.progressPct, 0)} %
                        <span className="pctbar" aria-hidden="true">
                          <i style={{ width: `${String(Math.min(100, Math.max(0, r.progressPct)))}%` }} />
                        </span>
                      </>
                    )}
                  </td>
                  <td className="r">
                    <Gap row={r} />
                  </td>
                  <td className="r">
                    {r.executedPct === null ? (
                      <Dash />
                    ) : (
                      <>
                        {dec(r.executedPct, 0)} %<small>USD {musd(r.executedBudgetUsd ?? 0)}</small>
                      </>
                    )}
                  </td>
                  <td>
                    <Route row={r} />
                  </td>
                  <td>
                    <NextControlPoint row={r} />
                  </td>
                  <td className="r">
                    {r.highRisks > 0 ? (
                      <b style={{ color: 'var(--crit)' }}>{r.highRisks}</b>
                    ) : (
                      <span className="dash">0</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
