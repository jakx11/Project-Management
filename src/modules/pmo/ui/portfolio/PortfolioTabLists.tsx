import { StateIcon } from '../../../../renderer/ui/icons';
import type { Summary } from '../../portfolio/aggregate-types';
import { pcTitle, plural, relativeDays, shortDate } from './portfolio-tab-format';
import { ProjectChip } from './PortfolioTabParts';
import type { TabKey } from './tab-types';

// Las tres listas de la pestaña Portafolio: próximos Puntos de Control, riesgos Altos vigentes y ciclo de vida.

const MAX_NEXT_CONTROL_POINTS = 7;

interface Open {
  openProject: (key: string) => void;
}

export function NextControlPoints({ summary, openProject }: Open & { summary: Summary }) {
  const items = summary.nextControlPoints.slice(0, MAX_NEXT_CONTROL_POINTS);
  return (
    <section className="panel" aria-labelledby="ptab-h-pc">
      <div className="panel-h">
        <h2 id="ptab-h-pc">Próximos Puntos de Control</h2>
        <span className="meta">{items.length} por fecha</span>
      </div>
      {items.length > 0 ? (
        <div className="tablewrap free">
          <table className="data">
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Proyecto</th>
                <th scope="col">Punto de Control</th>
              </tr>
            </thead>
            <tbody>
              {items.map((x) => (
                <tr key={`${x.projectKey}-${String(x.n)}`}>
                  <td className="nowrap">
                    {shortDate(x.plannedDate)}
                    <span className={`sub1${x.overdue ? ' late' : ''}`}>
                      {x.overdue ? 'vencido ' : ''}
                      {relativeDays(x.daysFromCutoff)}
                    </span>
                  </td>
                  <td>
                    <ProjectChip
                      projectKey={x.projectKey}
                      name={x.projectName}
                      health={x.health}
                      onOpen={openProject}
                    />
                    <span className="sub1">{x.projectName}</span>
                  </td>
                  <td>
                    <span className="mono">PC{x.n}</span> {pcTitle(x.name)}
                    {x.blockedByVeto ? (
                      <span className="veto">
                        <StateIcon glyph="crit" size={10} />
                        Bloqueado por veto Ciber/OT
                      </span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">
          <p>No hay Puntos de Control con fecha.</p>
        </div>
      )}
      <p className="note">Los Puntos de Control no entran en la salud; el veto Ciber/OT solo se muestra.</p>
    </section>
  );
}

export function HighRisks({
  summary,
  openProject,
  goTab,
}: Open & { summary: Summary; goTab: (tab: TabKey) => void }) {
  const health = new Map(summary.rows.map((r) => [r.key, r.health]));
  const risks = summary.topRisks;
  return (
    <section className="panel" aria-labelledby="ptab-h-top">
      <div className="panel-h">
        <h2 id="ptab-h-top">Riesgos Altos vigentes</h2>
        <span className="meta">
          {risks.length} ·{' '}
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              goTab('riesgos');
            }}
          >
            Ver matriz
          </button>
        </span>
      </div>
      {risks.length > 0 ? (
        <div className="tablewrap free">
          <table className="data">
            <thead>
              <tr>
                <th scope="col">Proyecto</th>
                <th scope="col">Riesgo</th>
                <th scope="col" className="r">
                  P × I
                </th>
                <th scope="col">Responsable</th>
              </tr>
            </thead>
            <tbody>
              {risks.map((r) => (
                <tr key={`${r.projectKey}-${r.itemId ?? r.description ?? ''}`}>
                  <td>
                    <ProjectChip
                      projectKey={r.projectKey}
                      name={r.projectName}
                      health={health.get(r.projectKey) ?? 'Crítico'}
                      onOpen={openProject}
                    />
                    <span className="sub1">
                      {r.itemId ?? 'Sin ID'} · {r.type}
                    </span>
                  </td>
                  <td>{r.description ?? <span className="dash">—</span>}</td>
                  <td className="r">{r.score ?? <span title="Alto por ancla afectada">ancla</span>}</td>
                  <td>
                    {r.owner ?? <span className="dash">—</span>}
                    {r.reviewDate === null ? null : (
                      <span className={`sub1${r.reviewOverdue ? ' late' : ''}`}>
                        Revisión {shortDate(r.reviewDate)}
                        {r.reviewOverdue ? ' · vencida' : ''}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">
          <p>No hay riesgos Altos vigentes en los proyectos visibles.</p>
        </div>
      )}
    </section>
  );
}

export function Lifecycle({ summary, openProject }: Open & { summary: Summary }) {
  const { phases, withoutPhase } = summary.lifecycle;
  return (
    <section className="panel" aria-labelledby="ptab-h-ciclo">
      <div className="panel-h">
        <h2 id="ptab-h-ciclo">Ciclo de vida PULSE</h2>
        <span className="meta">7 fases</span>
      </div>
      <ol className="ptab-life">
        {phases.map((ph, i) => (
          <li key={ph.phase} className={ph.count === 0 ? 'zero' : undefined}>
            <span className="ph">
              {i + 1}. {ph.phase}
            </span>
            <span className="n num" aria-label={plural(ph.count, 'proyecto', 'proyectos')}>
              {ph.count}
            </span>
            <span className="ps">
              {ph.projects.length > 0 ? (
                ph.projects.map((p) => (
                  <ProjectChip
                    key={p.key}
                    projectKey={p.key}
                    name={p.name}
                    health={p.health}
                    onOpen={openProject}
                  />
                ))
              ) : (
                <span className="none">Sin proyectos</span>
              )}
            </span>
          </li>
        ))}
      </ol>
      {withoutPhase.length > 0 ? (
        <p className="note">
          Sin fase:{' '}
          {withoutPhase.map((p) => (
            <ProjectChip
              key={p.key}
              projectKey={p.key}
              name={p.name}
              health={p.health}
              onOpen={openProject}
            />
          ))}
        </p>
      ) : null}
    </section>
  );
}
