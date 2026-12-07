import { Pill } from '../../../../renderer/ui/Pill';
import { riskLevel } from '../../domain/risk';
import type { ProjectRow, RiskItem } from '../../portfolio/aggregate-types';
import { ProjectChip } from './PortfolioTabParts';
import { LEVEL_TONE, STATUS_TONE, itemLabel } from './RisksTabModel';

// Panel «Detalle del riesgo»: lo que dice la fila elegida, con el escalamiento que fija el dominio para su nivel.

const NO_DATA = 'Sin dato';

interface Props {
  item: RiskItem | null;
  row: ProjectRow | undefined;
  openProject: (key: string) => void;
}

export function RiskDetail({ item, row, openProject }: Props) {
  return (
    <section className="panel" aria-labelledby="rtab-h-det">
      <div className="panel-h">
        <h2 id="rtab-h-det">Detalle del riesgo</h2>
        <span className="meta">elige uno en la lista</span>
      </div>
      <div aria-live="polite">
        {item === null ? (
          <p className="mini-empty">No hay un riesgo para mostrar con estos filtros.</p>
        ) : (
          <Body item={item} row={row} openProject={openProject} />
        )}
      </div>
    </section>
  );
}

function Body({ item, row, openProject }: Props & { item: RiskItem }) {
  const escalation =
    item.level === null
      ? []
      : riskLevel(
          { probability: item.probability, impact: item.impact, affectedAnchor: item.affectedAnchor },
          row?.level ?? null,
        ).escalation;
  return (
    <>
      <div className="rtab-dh">
        <span className="mono id">{itemLabel(item)}</span>
        {row === undefined ? (
          <span>{item.projectName}</span>
        ) : (
          <ProjectChip projectKey={row.key} name={row.name} health={row.health} onOpen={openProject} />
        )}
        {item.level === null ? null : <Pill tone={LEVEL_TONE[item.level]}>{`Nivel ${item.level}`}</Pill>}
        <span className="t">{item.description ?? 'Sin descripción'}</span>
      </div>
      <div className="rtab-detail">
        <div>
          <h3>Mitigación</h3>
          <p>{item.mitigation ?? NO_DATA}</p>
        </div>
        <div>
          <h3>Disparador</h3>
          <p>{item.triggerEvent ?? NO_DATA}</p>
        </div>
        <div>
          <h3>Contingencia</h3>
          <p>{item.contingency ?? NO_DATA}</p>
        </div>
      </div>
      {escalation.length > 0 ? (
        <p className="rtab-escal">
          <b>Escalamiento:</b> {escalation.join(' y ')}.
        </p>
      ) : null}
      <p className="rtab-who">
        <span>Responsable: {item.owner ?? NO_DATA}</span>
        <span>
          Estado: <Pill tone={STATUS_TONE[item.status]}>{item.status}</Pill>
        </span>
      </p>
    </>
  );
}
