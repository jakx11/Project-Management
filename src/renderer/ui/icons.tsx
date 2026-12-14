import type { ReactNode } from 'react';

// Íconos de línea y de estado de los bocetos aprobados (shell común). Todos decorativos: el significado va en texto.

export type Glyph = 'ok' | 'warn' | 'crit' | 'wait' | 'plus' | 'neq' | 'fill' | 'prog' | 'dia' | 'up';

const GLYPHS: Record<Glyph, ReactNode> = {
  ok: (
    <path
      d="M2.5 6.3 5 8.8 9.6 3.6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  warn: (
    <>
      <path d="M6 2.2v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="6" cy="9.6" r="1.1" fill="currentColor" />
    </>
  ),
  crit: <path d="M3 3l6 6M9 3 3 9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />,
  wait: <circle cx="6" cy="6" r="3.8" fill="none" stroke="currentColor" strokeWidth="1.4" />,
  // Cronograma (boceto pmo-cronograma): «En curso» (medio círculo), hito (rombo) y desviación de atraso (triángulo).
  prog: (
    <>
      <circle cx="6" cy="6" r="3.8" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M6 2.2a3.8 3.8 0 0 1 0 7.6z" fill="currentColor" />
    </>
  ),
  dia: <path d="M6 1.4 10.6 6 6 10.6 1.4 6z" fill="currentColor" />,
  up: <path d="M6 2.4 10 9H2z" fill="currentColor" />,
  // Importación (boceto pmo-importacion, D6 y D9): «Nuevo» / «Se agregará», «Distinto en el Excel», «Se llenará».
  plus: <path d="M6 2.3v7.4M2.3 6h7.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />,
  neq: (
    <path
      d="M2.3 4.6h7.4M2.3 7.6h7.4M7.8 2.2 4.2 9.9"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  ),
  fill: (
    <>
      <rect
        x="2.4"
        y="2.4"
        width="7.2"
        height="7.2"
        rx="1.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <rect x="2.4" y="6" width="7.2" height="3.6" rx="1" fill="currentColor" />
    </>
  ),
};

export function StateIcon({ glyph, size = 11 }: { glyph: Glyph; size?: number }) {
  return (
    <svg className="ico" width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
      {GLYPHS[glyph]}
    </svg>
  );
}

export function SortIcon() {
  return (
    <svg className="ico" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <path
        d="M2.5 4 5 6.5 7.5 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function FolderIcon() {
  return (
    <svg
      className="ico"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="M2 4.5h4l1.5 1.5H14v6.5H2z" />
    </svg>
  );
}

export function NavIcon({ kind }: { kind: 'proyectos' | 'portafolio' | 'parametros' | 'recuperar' }) {
  const paths: Record<typeof kind, ReactNode> = {
    proyectos: <path d="M2 4.5h4l1.5 1.5H14v6.5H2z" />,
    portafolio: <path d="M2.5 13.5h11M4.5 13V8M8 13V3.5M11.5 13V6" />,
    parametros: (
      <>
        <path d="M3 4h10M3 8h10M3 12h10" />
        <circle cx="6" cy="4" r="1.3" fill="currentColor" />
        <circle cx="10" cy="8" r="1.3" fill="currentColor" />
        <circle cx="5" cy="12" r="1.3" fill="currentColor" />
      </>
    ),
    recuperar: <path d="M3 8a5 5 0 1 0 1.5-3.5M3 2.5v3h3" />,
  };
  return (
    <svg
      className="ico"
      width="20"
      height="20"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      aria-hidden="true"
    >
      {paths[kind]}
    </svg>
  );
}

export function ThemeIcon({ dark }: { dark: boolean }) {
  return dark ? (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="3" />
      <path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1" />
    </svg>
  ) : (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="M13 9.5A5.5 5.5 0 0 1 6.5 3a5.5 5.5 0 1 0 6.5 6.5z" />
    </svg>
  );
}

/** Ícono estándar de panel lateral: la franja izquierda se rellena cuando la barra se ve y se vacía cuando se esconde. */
export function PanelIcon() {
  return (
    <svg
      className="ico"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4.5" width="18" height="15" rx="3.5" />
      <path
        className="fillbar"
        stroke="none"
        d="M6.5 4.5H9v15H6.5A3.5 3.5 0 0 1 3 16V8a3.5 3.5 0 0 1 3.5-3.5z"
      />
      <path d="M9 4.5v15" />
    </svg>
  );
}

export function TrashIcon() {
  return (
    <svg
      className="ico"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.8 6.5v4.5M9.2 6.5v4.5" />
    </svg>
  );
}

export function PencilIcon() {
  return (
    <svg
      className="ico"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.5 13.5 3 10.5 10.8 2.7a1.4 1.4 0 0 1 2 0l.5.5a1.4 1.4 0 0 1 0 2L5.5 13z" />
      <path d="M9.5 4 12 6.5" />
    </svg>
  );
}
