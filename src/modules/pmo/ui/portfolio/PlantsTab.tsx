import { useMemo } from 'react';
import { longDate } from '../../../../renderer/ui/format';
import { Tip } from '../../../../renderer/ui/Tip';
import { plantsView, type PlantRow, type PlantsView, type UnreadablePlant } from '../../portfolio/plants';
import { PlantSheets, PortfolioReading } from './PlantsTabPrint';
import { Jump, PlantViews } from './PlantsTabViews';
import { codText, pctText, PlantLink, StatusPill } from './PlantsTabParts';
import { dec, plural } from './portfolio-tab-format';
import type { TabProps } from './tab-types';
import './PlantsTab.css';

/**
 * Pestaña «Plantas» (spec plantas-reporte; boceto aprobado 2026-12-24): compara las plantas publicadas. De solo
 * lectura. Todo sale de `plantsView` (puro) con el corte, el gerente, «Incluir cerrados» y sus dos filtros propios; los
 * filtros de archivo, tipo de proyecto, nivel y salud de las otras pestañas no le afectan.
 */
export function PlantsTab({ projects, cutoff, filters, includeClosed, plantFilters, openProject }: TabProps) {
  const view = useMemo(
    () =>
      plantsView(projects, {
        cutoff,
        includeClosed,
        filters: {
          manager: filters.manager,
          type: plantFilters?.type ?? null,
          status: plantFilters?.status ?? null,
        },
      }),
    [projects, cutoff, includeClosed, filters.manager, plantFilters?.type, plantFilters?.status],
  );

  if (!view.any) {
    return (
      <section className="panel" aria-labelledby="plt-h-empty">
        <div className="panel-h">
          <h2 id="plt-h-empty">Plantas</h2>
        </div>
        <div className="empty">
          <p>No hay plantas publicadas en la carpeta del equipo.</p>
        </div>
      </section>
    );
  }

  return (
    <div className="plt">
      {view.rows.length > 0 ? <Jump /> : null}
      {view.unreadable.length > 0 ? <Unreadable plants={view.unreadable} /> : null}
      {view.rows.length === 0 ? (
        // Si lo que hay en alcance es ilegible, su aviso ya lo explica.
        view.unreadable.length === 0 && <p className="plt-none">Ninguna planta cumple los filtros.</p>
      ) : (
        <>
          <Kpis view={view} />
          <PortfolioReading view={view} />
          <StatusTable rows={view.rows} openProject={openProject} />
          <Attention rows={view.rows} openProject={openProject} />
          <PlantViews view={view} openProject={openProject} />
          <PlantSheets view={view} />
        </>
      )}
    </div>
  );
}

/** Las seis cifras de resumen: solo de las plantas visibles. */
export function Kpis({ view }: { view: PlantsView }) {
  const t = view.totals;
  return (
    <ul className="kpis plt-k6" aria-label="Indicadores de las plantas">
      <li className="kpi">
        <p className="kl">Plantas</p>
        <div className="kv num">{t.plants}</div>
        <p className="ks">
          {dec(t.mw, t.mw % 1 === 0 ? 0 : 1)} MW
          {t.withoutMw > 0 ? ` · ${String(t.withoutMw)} sin dato de MW` : ''}
        </p>
      </li>
      <li className="kpi">
        <p className="kl">Estatus</p>
        <div className="kv num" aria-hidden="true">
          <span style={{ color: 'var(--crit)' }}>{t.red}</span>
          <span className="sl">/</span>
          <span style={{ color: 'var(--warn)' }}>{t.amber}</span>
          <span className="sl">/</span>
          <span style={{ color: 'var(--good)' }}>{t.green}</span>
        </div>
        <p className="ks">
          {t.red} rojo · {t.amber} ámbar · {t.green} verde
        </p>
      </li>
      <li className="kpi">
        <p className="kl">Avance promedio del Checklist</p>
        <div className="kv num">{t.avgPct === null ? '—' : pctText(t.avgPct)}</div>
        <p className="ks">
          {t.gatesReady} de {t.gates} compuertas
        </p>
      </li>
      <li className="kpi">
        <p className="kl">Puntos atrasados</p>
        <div className={t.late > 0 ? 'kv num crit' : 'kv num'}>{t.late}</div>
        <p className={t.undated > 0 ? 'ks warn' : 'ks'}>
          {plural(t.undated, 'pendiente sin fecha', 'pendientes sin fecha')}
        </p>
      </li>
      <li className="kpi">
        <p className="kl">Requerimientos Alta</p>
        <div className="kv num">{t.pendingHigh}</div>
        <p className="ks">de prioridad Alta por confirmar</p>
      </li>
      <li className="kpi">
        <p className="kl">Tickets abiertos</p>
        <div className="kv num">{t.openTickets}</div>
        <p className="ks">{plural(t.incompleteTickets, 'incompleto', 'incompletos')}</p>
      </li>
    </ul>
  );
}

const Unreadable = ({ plants }: { plants: UnreadablePlant[] }) => (
  <section className="panel plt-bad" aria-labelledby="plt-h-bad">
    <div className="panel-h">
      <h2 id="plt-h-bad">Plantas que no se pudieron leer</h2>
      <span className="meta">No entran en las cifras</span>
    </div>
    <ul>
      {plants.map((p) => (
        <li key={p.key}>
          <b>{p.name}</b> ({p.manager ?? 'Sin gerente'}): {p.issue}
        </li>
      ))}
    </ul>
  </section>
);

interface RowsProps {
  rows: PlantRow[];
  openProject: (key: string) => void;
}

const identity = (r: PlantRow): string =>
  [
    r.report.code ?? r.key,
    r.report.types.join(' + '),
    r.report.capacityMw === null ? '' : `${String(r.report.capacityMw).replace('.', ',')} MW`,
    r.closed ? 'Cerrada' : '',
  ]
    .filter((s) => s !== '')
    .join(' · ');

export function StatusTable({ rows, openProject }: RowsProps) {
  return (
    <section className="panel sec" id="plt-estatus" aria-labelledby="plt-h-status">
      <div className="panel-h">
        <h2 id="plt-h-status">Estatus por planta</h2>
        <Tip
          label="Cómo se decide el estatus"
          text="Rojo: 3 o más puntos atrasados, o COD a 30 días o menos con compuertas sin cerrar. Ámbar: 1 o 2 atrasados, o COD a 90 días o menos con avance menor a 70 %. Verde: lo demás."
        />
        <span className="meta plt-hint">Un clic en la planta abre su ficha</span>
      </div>
      <div className="tablewrap">
        <table className="data" aria-label="Estatus por planta">
          <thead>
            <tr>
              <th scope="col">Estatus</th>
              <th scope="col">Planta</th>
              <th scope="col">Gerente</th>
              <th scope="col">Paso actual</th>
              <th scope="col" className="r">
                Avance
              </th>
              <th scope="col" className="r">
                Comp.
              </th>
              <th scope="col" className="r">
                Atrasos
              </th>
              <th scope="col" className="r">
                Sin fecha
              </th>
              <th scope="col" className="r">
                Req. Alta
              </th>
              <th scope="col">COD</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>
                  <StatusPill status={r.status} />
                </td>
                <td className="plt-name">
                  <PlantLink id={r.key} name={r.name} openProject={openProject} />
                  <small>{identity(r)}</small>
                </td>
                <td>{r.manager ?? 'Sin gerente'}</td>
                <td>{r.current === null ? 'Las 12 listas' : `${String(r.current.n)} · ${r.current.name}`}</td>
                <td className="r">{pctText(r.pct)}</td>
                <td className="r">
                  {r.gatesReady}/{r.gates}
                </td>
                <td className="r">
                  <span className={r.late.length > 0 ? 'late' : undefined}>{r.late.length}</span>
                </td>
                <td className="r">
                  <span className={r.undated > 0 ? 'plt-warn' : undefined}>{r.undated}</span>
                </td>
                <td className="r">{r.report.requirements.pendingHigh.length}</td>
                <td className="nowrap">
                  {r.cod === null ? (
                    'sin fecha'
                  ) : (
                    <>
                      {longDate(r.cod)}
                      <small>{codText(r.codDays ?? 0)}</small>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const alertsOf = (r: PlantRow): string =>
  [
    r.report.requirements.pendingHigh.length > 0
      ? `${String(r.report.requirements.pendingHigh.length)} req. Alta`
      : '',
    r.report.tickets.incomplete > 0
      ? plural(r.report.tickets.incomplete, 'ticket incompleto', 'tickets incompletos')
      : '',
    r.undated > 0 ? plural(r.undated, 'punto sin fecha', 'puntos sin fecha') : '',
  ]
    .filter((s) => s !== '')
    .join(' · ') || '—';

export function Attention({ rows, openProject }: RowsProps) {
  const flagged = rows.filter((r) => r.status !== 'Verde');
  return (
    <section className="panel sec" aria-labelledby="plt-h-att">
      <div className="panel-h">
        <h2 id="plt-h-att">Requieren atención</h2>
      </div>
      {flagged.length === 0 ? (
        <p className="mini-empty">Ninguna planta en rojo ni en ámbar.</p>
      ) : (
        <div className="tablewrap">
          <table className="data" aria-label="Requieren atención">
            <thead>
              <tr>
                <th scope="col">Planta</th>
                <th scope="col">Motivo</th>
                <th scope="col">Pendiente de cerrar</th>
                <th scope="col">Otras alertas</th>
              </tr>
            </thead>
            <tbody>
              {flagged.map((r) => (
                <tr key={r.key}>
                  <td>
                    <PlantLink id={r.key} name={r.name} openProject={openProject} />
                    <small>En {r.status.toLowerCase()}</small>
                  </td>
                  <td>{r.reasons.join('; ')}</td>
                  <td>{r.current === null ? 'Nada' : `Paso ${String(r.current.n)} · ${r.current.name}`}</td>
                  <td>{alertsOf(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
