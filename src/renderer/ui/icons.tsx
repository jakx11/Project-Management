import type { ReactNode } from 'react';

// Íconos de línea y de estado de los bocetos aprobados (shell común). Todos decorativos: el significado va en texto.

type Glyph = 'ok' | 'warn' | 'crit' | 'wait';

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
};

export function StateIcon({ glyph }: { glyph: Glyph }) {
  return (
    <svg className="ico" width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">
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

export function Mark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="1" y="1" width="22" height="22" rx="6" fill="none" stroke="var(--accent)" strokeWidth="1.5" />
      <path
        d="M5 13h3l2-5 3 9 2-6 1 2h3"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function NavIcon({ kind }: { kind: 'proyectos' | 'parametros' | 'recuperar' }) {
  const paths: Record<typeof kind, ReactNode> = {
    proyectos: <path d="M2 4.5h4l1.5 1.5H14v6.5H2z" />,
    parametros: (
      <>
        <path d="M3 4h10M3 8h10M3 12h10" />
        <circle cx="6" cy="4" r="1.3" fill="var(--ground)" />
        <circle cx="10" cy="8" r="1.3" fill="var(--ground)" />
        <circle cx="5" cy="12" r="1.3" fill="var(--ground)" />
      </>
    ),
    recuperar: <path d="M3 8a5 5 0 1 0 1.5-3.5M3 2.5v3h3" />,
  };
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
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
