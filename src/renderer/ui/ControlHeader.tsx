import type { ReactNode } from 'react';
import { LogoPlate, SidebarToggle, ThemeButton } from './header-parts';

/**
 * Cabecera del rediseño «sala de control» (solo Resumen y Tablero; el resto de pantallas sigue con `PageHeader`): sin
 * eyebrow, título entero en color de texto y una línea fina por debajo. Es el único `h1` de la pantalla.
 */
export function ControlHeader({ title, id, meta }: { title: string; id?: string; meta?: ReactNode }) {
  return (
    <header className="top ctl-top">
      <div className="hd-lead">
        <div className="ctl-row">
          <SidebarToggle variant="header" />
          <h1>
            {id === undefined ? null : (
              <>
                <span className="id">{id}</span>{' '}
              </>
            )}
            {title}
          </h1>
        </div>
        {meta === undefined ? null : <div className="meta">{meta}</div>}
      </div>
      <div className="tools">
        <ThemeButton />
        <LogoPlate />
      </div>
    </header>
  );
}
