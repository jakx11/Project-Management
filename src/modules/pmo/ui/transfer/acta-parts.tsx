import type { ReactNode } from 'react';
import logo from '../../../../renderer/assets/somoscmi.png';
import { TEXTS } from '../../transfer/texts';
import type { Verdict } from '../../transfer/types';
import type { Checkbox, Row, SignatureLine } from './acta-model';
import './acta.css';

// Piezas compartidas de las dos actas (T435): encabezado con la identidad de CMI (el logo va incluido en la app,
// sin ninguna petición a internet), pares rótulo-valor, casillas, veredicto y firmas en blanco.

export function ActaSheet({
  orientation,
  titleId,
  children,
}: {
  orientation: 'landscape' | 'portrait';
  titleId: string;
  children: ReactNode;
}) {
  return (
    <article
      className="acta-sheet"
      data-orientation={orientation}
      data-theme="light"
      aria-labelledby={titleId}
    >
      {children}
    </article>
  );
}

export function ActaHead({
  org,
  title,
  titleId,
  id,
  name,
}: {
  org: string;
  title: string;
  titleId: string;
  id: string;
  name: string;
}) {
  return (
    <header className="acta-head">
      <div>
        <div className="org">{org}</div>
        <h1 id={titleId}>{title}</h1>
        <p className="proj">
          <span className="id">{id}</span> {name}
        </p>
      </div>
      <img src={logo} alt="" />
    </header>
  );
}

export function Pairs({ rows }: { rows: Row[] }) {
  return (
    <dl className="acta-pairs">
      {rows.map((r) => (
        <div key={r.label}>
          <dt>{r.label}</dt>
          <dd>{r.value === '' ? <span className="blank" /> : r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Boxes({ boxes }: { boxes: Checkbox[] }) {
  return (
    <ul className="acta-boxes">
      {boxes.map((b) => (
        <li key={b.label}>
          <span className="box" aria-hidden="true">
            {b.checked ? '☑' : '☐'}
          </span>{' '}
          {b.label}
        </li>
      ))}
    </ul>
  );
}

export function VerdictLine({ verdict }: { verdict: Verdict }) {
  return (
    <p className={`acta-verdict ${verdict.ok ? 'ok' : 'no'}`}>
      <b>{TEXTS.t151}</b> <span>{verdict.text}</span>
    </p>
  );
}

export function Signatures({ lines }: { lines: SignatureLine[] }) {
  return (
    <div className="acta-signs">
      {lines.map((s) => (
        <div className="acta-sign" key={s.role}>
          <span className="line" />
          <span className="role">{s.role}</span>
          <span className="meta">Nombre y fecha</span>
        </div>
      ))}
    </div>
  );
}
