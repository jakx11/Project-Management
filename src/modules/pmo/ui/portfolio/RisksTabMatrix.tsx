import { useRef, useState, type KeyboardEvent } from 'react';
import type { RiskCell, RiskMatrix } from '../../portfolio/aggregate-types';
import { plural } from './portfolio-tab-format';
import { LEVELS, itemLabel, zoneLegend, type CellRef } from './RisksTabModel';

// Matriz 5×5 de probabilidad por impacto. Una sola parada de tabulación (tabindex itinerante) y flechas entre
// celdas; el nombre de cada celda dice probabilidad, impacto, cuántos riesgos y su nivel. La zona va en texto.

const SIDE = 5;
const AXIS = [1, 2, 3, 4, 5] as const;

interface Props {
  matrix: RiskMatrix;
  selected: CellRef | null;
  onSelect: (cell: CellRef) => void;
  onClear: () => void;
}

const isSame = (a: CellRef | null, b: CellRef): boolean =>
  a !== null && a.probability === b.probability && a.impact === b.impact;

/** Celda de la parada de tabulación: la elegida o, si no hay, la de mayor puntaje con riesgos (o la primera). */
function defaultStop(matrix: RiskMatrix, selected: CellRef | null): number {
  const chosen = matrix.cells.findIndex((c) => isSame(selected, c));
  if (chosen >= 0) return chosen;
  let best = 0;
  let bestScore = 0;
  matrix.cells.forEach((c, i) => {
    if (c.count > 0 && c.score > bestScore) {
      best = i;
      bestScore = c.score;
    }
  });
  return best;
}

/** Celda a la que lleva la tecla (la fila de arriba es el impacto 5); `null` si la tecla no mueve. */
function target(index: number, key: string): number | null {
  const row = Math.floor(index / SIDE);
  const col = index % SIDE;
  switch (key) {
    case 'ArrowLeft':
      return row * SIDE + Math.max(col - 1, 0);
    case 'ArrowRight':
      return row * SIDE + Math.min(col + 1, SIDE - 1);
    case 'ArrowUp':
      return Math.max(row - 1, 0) * SIDE + col;
    case 'ArrowDown':
      return Math.min(row + 1, SIDE - 1) * SIDE + col;
    case 'Home':
      return row * SIDE;
    case 'End':
      return row * SIDE + SIDE - 1;
    default:
      return null;
  }
}

export function RiskMatrixPanel({ matrix, selected, onSelect, onClear }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const stop = active ?? defaultStop(matrix, selected);
  const legend = zoneLegend(matrix.cells);

  const move = (event: KeyboardEvent, index: number) => {
    const next = target(index, event.key);
    if (next === null) return;
    event.preventDefault();
    setActive(next);
    refs.current[next]?.focus();
  };

  return (
    <section className="panel" aria-labelledby="rtab-h-mx" data-no-html>
      <div className="panel-h">
        <h2 id="rtab-h-mx">Matriz de probabilidad e impacto</h2>
        <span className="meta">
          {plural(matrix.total, 'riesgo', 'riesgos')}
          {selected === null ? null : (
            <>
              {' · '}
              <button type="button" className="link-btn" onClick={onClear}>
                Ver todos
              </button>
            </>
          )}
        </span>
      </div>
      <div className="rtab-wrap">
        <div className="rtab-y" aria-hidden="true">
          Impacto
        </div>
        <div>
          <div
            className="rtab-grid"
            role="group"
            aria-label="Matriz de 5 por 5; elija una celda para filtrar la lista"
          >
            {matrix.cells.map((c, i) => (
              <Cell
                key={`${String(c.probability)}-${String(c.impact)}`}
                index={i}
                cell={c}
                pressed={isSame(selected, c)}
                tabStop={i === stop}
                setRef={(el) => {
                  refs.current[i] = el;
                }}
                onKeyDown={(e) => {
                  move(e, i);
                }}
                onClick={() => {
                  setActive(i);
                  onSelect(c);
                }}
              />
            ))}
            <div />
            {AXIS.map((p) => (
              <div key={p} className="rtab-ax" aria-hidden="true">
                {p}
              </div>
            ))}
          </div>
          <div className="rtab-x" aria-hidden="true">
            Probabilidad
          </div>
        </div>
      </div>
      <ul className="rtab-legend" aria-label="Zonas de la matriz">
        {LEVELS.map((level) => (
          <li key={level}>
            <b className={`rtab-z-${level}`}>{level}</b> {legend[level]}
          </li>
        ))}
      </ul>
      <p className="note">El número pequeño es el puntaje de la celda.</p>
      {matrix.unplaced.length > 0 ? (
        <p className="note">
          Fuera de la matriz (sin probabilidad o impacto):{' '}
          {matrix.unplaced
            .map((r) => `${itemLabel(r)} (${r.level === null ? 'sin nivel' : `${r.level} por ancla`})`)
            .join(', ')}
          .
        </p>
      ) : null}
    </section>
  );
}

interface CellProps {
  index: number;
  cell: RiskCell;
  pressed: boolean;
  tabStop: boolean;
  setRef: (el: HTMLButtonElement | null) => void;
  onKeyDown: (event: KeyboardEvent) => void;
  onClick: () => void;
}

function Cell({ index, cell, pressed, tabStop, setRef, onKeyDown, onClick }: CellProps) {
  const label = `Probabilidad ${String(cell.probability)}, impacto ${String(cell.impact)}: ${plural(cell.count, 'riesgo', 'riesgos')}, nivel ${cell.zone}`;
  return (
    <>
      {index % SIDE === 0 ? (
        <div className="rtab-ax" aria-hidden="true">
          {cell.impact}
        </div>
      ) : null}
      <button
        ref={setRef}
        type="button"
        className={`rtab-cell rtab-z-${cell.zone}${cell.count === 0 ? ' none' : ''}`}
        aria-pressed={pressed}
        aria-label={label}
        tabIndex={tabStop ? 0 : -1}
        onKeyDown={onKeyDown}
        onClick={onClick}
      >
        <span className="sc" aria-hidden="true">
          {cell.score}
        </span>
        <span className="cnt" aria-hidden="true">
          {cell.count > 0 ? cell.count : '·'}
        </span>
        <span className="zl" aria-hidden="true">
          {cell.zone}
        </span>
      </button>
    </>
  );
}
