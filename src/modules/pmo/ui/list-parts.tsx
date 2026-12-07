import type { ReactNode } from 'react';
import { SortIcon } from '../../../renderer/ui/icons';
import './capture.css';

// Piezas de las listas de captura (hitos, RAID, pruebas, beneficios): raya con nombre accesible, columna ordenable,
// nombre de fila que abre su editor y pie con la acción de agregar.

export const Dash = () => (
  <span className="dash" role="img" aria-label="Sin dato">
    —
  </span>
);

export function SortTh({
  label,
  order,
  onToggle,
  right,
}: {
  label: string;
  order: 'asc' | 'desc';
  onToggle: () => void;
  right?: boolean;
}) {
  return (
    <th className={right ? 'r' : undefined} aria-sort={order === 'asc' ? 'ascending' : 'descending'}>
      <button type="button" onClick={onToggle}>
        {label}
        <SortIcon />
      </button>
    </th>
  );
}

export function RowLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="rowlink" onClick={onClick}>
      {children}
    </button>
  );
}

export function AddBar({ message, label, onAdd }: { message: string; label: string; onAdd: () => void }) {
  return (
    <div className="savebar">
      <span className="msg">{message}</span>
      <button className="btn" type="button" onClick={onAdd}>
        {label}
      </button>
    </div>
  );
}

export function EmptyList({ text, label, onAdd }: { text: string; label: string; onAdd: () => void }) {
  return (
    <div className="empty">
      <p>{text}</p>
      <button className="btn" type="button" onClick={onAdd}>
        {label}
      </button>
    </div>
  );
}

/** Resultado en vivo junto a la captura. */
export function Live({ children }: { children: ReactNode }) {
  return (
    <div className="field wide">
      <div className="live" role="status">
        {children}
      </div>
    </div>
  );
}

export const plural = (n: number, one: string, many: string): string =>
  `${String(n)} ${n === 1 ? one : many}`;
