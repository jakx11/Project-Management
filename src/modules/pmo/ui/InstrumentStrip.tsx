import { StateMark, StateGlyph } from '../../../renderer/ui/StateMark';
import type { Cell, Strip } from './strip-model';

// Franja de instrumentos del rediseño «sala de control»: una celda protagonista (la salud) mayor que las demás y celdas
// de lectura en monoespaciada. Recibe celdas ya calculadas (`stripModel`); no calcula nada. El estado de una celda va en
// forma decorativa + su nota en texto; el de la protagonista, en `StateMark` (forma + nombre).

const Value = ({ cell }: { cell: Cell }) =>
  cell.value === '—' ? (
    <span className="strip-value dash" role="img" aria-label={cell.dashLabel ?? 'Sin dato'}>
      —
    </span>
  ) : (
    <span className="strip-value">
      {cell.value}
      {cell.unit === undefined ? null : <small>{cell.unit}</small>}
    </span>
  );

function Hero({ cell }: { cell: Cell }) {
  return (
    <li className="strip-hero">
      <p className="strip-label">{cell.label}</p>
      <div className="strip-hero-value">
        {cell.state === undefined ? <Value cell={cell} /> : <StateMark state={cell.state} size={30} />}
      </div>
      {cell.note === undefined ? null : <p className="strip-note">{cell.note}</p>}
    </li>
  );
}

function ReadCell({ cell }: { cell: Cell }) {
  return (
    <li className="strip-cell" data-state={cell.state}>
      <p className="strip-label">{cell.label}</p>
      <div className="strip-reading">
        {cell.state === undefined ? null : <StateGlyph state={cell.state} size={12} />}
        <Value cell={cell} />
      </div>
      {cell.note === undefined ? null : <p className="strip-note">{cell.note}</p>}
    </li>
  );
}

export function InstrumentStrip({ label, model }: { label: string; model: Strip }) {
  return (
    <ul className="strip" aria-label={label}>
      <Hero cell={model.hero} />
      {model.cells.map((c) => (
        <ReadCell key={c.label} cell={c} />
      ))}
    </ul>
  );
}
