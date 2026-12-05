import { useEffect, type ReactNode } from 'react';
import { LogoPlate, SidebarToggle, ThemeButton } from './header-parts';
import { useShellTools } from './shell-context';

/**
 * Cabecera de cada pantalla (look and feel de CMI): eyebrow en pastilla naranja suave, título con parte naranja,
 * línea naranja de 3 px debajo y, a la derecha, el botón de tema y el logo SomosCMI. Con la barra lateral escondida,
 * el botón para mostrarla aparece junto al eyebrow. Es el único `h1` de la pantalla.
 */
export function PageHeader({
  eyebrow,
  lead,
  accent,
  id,
  meta,
}: {
  eyebrow: string;
  /** Primera parte del título, en el color de texto. */
  lead?: string;
  /** Parte del título en naranja. */
  accent: string;
  /** ID del proyecto (P-014): va en mono, antes del título. */
  id?: string;
  /** Fila de datos bajo el título: píldoras de estado, gerente, fecha de corte. */
  meta?: ReactNode;
}) {
  const tools = useShellTools();
  const register = tools?.registerHeader;
  useEffect(() => register?.(), [register]);
  return (
    <header className="top">
      <div className="lead">
        <div className="eyebrow-row">
          <SidebarToggle variant="header" />
          <span className="eyebrow">{eyebrow}</span>
        </div>
        <h1>
          {id === undefined ? null : (
            <>
              <span className="id">{id}</span>{' '}
            </>
          )}
          {lead}
          <span className="acc">{accent}</span>
        </h1>
        {meta === undefined ? null : <div className="meta">{meta}</div>}
      </div>
      <div className="tools">
        <ThemeButton />
        <LogoPlate />
      </div>
    </header>
  );
}
