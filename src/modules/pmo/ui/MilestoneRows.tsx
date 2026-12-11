import { Pill } from '../../../renderer/ui/Pill';
import type { MilestoneRecord } from '../model';

// Tabla de hitos de solo lectura (boceto pmo-cronograma, `msTable`): la usan los vigentes y el bloque de referencia.

function StatusCell({ status, muted }: { status: MilestoneRecord['status']; muted: boolean }) {
  if (muted || status === null) return <span className="muted">{status ?? 'Sin estado'}</span>;
  if (status === 'Completado') return <Pill tone="good">Completado</Pill>;
  if (status === 'Atención' || status === 'En riesgo') return <Pill tone="warn">{status}</Pill>;
  if (status === 'Crítico') return <Pill tone="crit">Crítico</Pill>;
  return <Pill tone="good">{status}</Pill>;
}

export function MilestoneRows({
  rows,
  label,
  muted = false,
}: {
  rows: readonly MilestoneRecord[];
  label: string;
  /** Los de referencia que no cuentan se ven apagados. */
  muted?: boolean;
}) {
  return (
    <div className="tablewrap">
      <table className="data stackable" aria-label={label}>
        <thead>
          <tr>
            <th>ID</th>
            <th>Hito</th>
            <th>Responsable</th>
            <th className="r">Fecha</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m, i) => (
            <tr key={`${m.milestoneId}-${String(i)}`}>
              <td style={{ width: 64 }}>
                <span className="mono">{m.milestoneId}</span>
              </td>
              <td className="cut">
                <span>{m.name}</span>
                {m.acceptanceCriteria === null ? null : <small>{m.acceptanceCriteria}</small>}
              </td>
              <td className="l2" data-label="Responsable">
                {m.owner}
              </td>
              <td className="r l2" data-label="Fecha">
                {m.date}
              </td>
              <td>
                <StatusCell status={m.status} muted={muted} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
