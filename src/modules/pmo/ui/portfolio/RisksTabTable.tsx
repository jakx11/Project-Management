import { Pill } from '../../../../renderer/ui/Pill';
import { ANCHOR_LABELS } from '../../domain/types';
import type { ProjectRow, RiskItem } from '../../portfolio/aggregate-types';
import { shortDate } from './portfolio-tab-format';
import { ProjectChip } from './PortfolioTabParts';
import { LEVEL_TONE, STATUS_TONE, itemLabel } from './RisksTabModel';

// Tabla «Riesgos y otros elementos del RAID»: por puntaje. Elegir una fila (el botón con su ID, o un clic en la fila)
// la muestra en el detalle; el proyecto abre su pestaña.

interface Props {
  items: RiskItem[];
  keyOf: Map<RiskItem, string>;
  rowOf: Map<string, ProjectRow>;
  selectedKey: string | null;
  cellLabel: string | null;
  onSelect: (key: string) => void;
  openProject: (key: string) => void;
}

export function RiskTable({ items, keyOf, rowOf, selectedKey, cellLabel, onSelect, openProject }: Props) {
  return (
    <section className="panel sec" aria-labelledby="rtab-h-rl">
      <div className="panel-h">
        <h2 id="rtab-h-rl">Riesgos y otros elementos del RAID</h2>
        <span className="meta">
          {cellLabel === null ? '' : `${cellLabel} · `}
          {items.length}
        </span>
      </div>
      {items.length === 0 ? (
        <div className="empty">
          <p>Ningún elemento cumple los filtros.</p>
        </div>
      ) : (
        <div className="tablewrap free">
          <table className="data rtab-rows">
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Proyecto</th>
                <th scope="col">Tipo</th>
                <th scope="col">Descripción</th>
                <th scope="col" className="r">
                  Puntaje
                </th>
                <th scope="col">Nivel</th>
                <th scope="col">Estado</th>
                <th scope="col">Responsable</th>
                <th scope="col">Revisión</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const key = keyOf.get(item) ?? '';
                const row = rowOf.get(item.projectKey);
                const selected = key === selectedKey;
                return (
                  // El clic en la fila es comodidad con el ratón; el camino con teclado es el botón del ID.
                  <tr
                    key={key}
                    className={selected ? 'sel' : undefined}
                    onClick={() => {
                      onSelect(key);
                    }}
                  >
                    <td>
                      <button
                        type="button"
                        className="rtab-rowbtn"
                        aria-pressed={selected}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelect(key);
                        }}
                      >
                        {itemLabel(item)}
                      </button>
                    </td>
                    <td>
                      {row === undefined ? (
                        item.projectName
                      ) : (
                        <ProjectChip
                          projectKey={row.key}
                          name={row.name}
                          health={row.health}
                          onOpen={openProject}
                        />
                      )}
                    </td>
                    <td>{item.type}</td>
                    <td>
                      {item.description ?? 'Sin descripción'}
                      {item.affectedAnchor === null ? null : (
                        <span className="sub1">Ancla afectada: {ANCHOR_LABELS[item.affectedAnchor]}</span>
                      )}
                    </td>
                    <td className="r">
                      {item.score ?? '—'}
                      {item.probability !== null && item.impact !== null ? (
                        <small>{`${String(item.probability)} × ${String(item.impact)}`}</small>
                      ) : null}
                    </td>
                    <td>
                      {item.level === null ? (
                        <span className="dash">
                          —<span className="rtab-sr"> Sin nivel</span>
                        </span>
                      ) : (
                        <Pill tone={LEVEL_TONE[item.level]}>{item.level}</Pill>
                      )}
                    </td>
                    <td>
                      <Pill tone={STATUS_TONE[item.status]}>{item.status}</Pill>
                    </td>
                    <td>{item.owner ?? '—'}</td>
                    <td className="nowrap">
                      {item.reviewDate === null ? '—' : shortDate(item.reviewDate)}
                      {item.reviewOverdue ? <span className="sub1 late">vencida</span> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
