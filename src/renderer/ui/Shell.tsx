import { useState, type ReactNode } from 'react';
import type { Route } from '../route';
import { hrefOf } from '../route';
import type { SetupState } from '../api';
import { Mark, NavIcon, ThemeIcon } from './icons';
import { Pill } from './Pill';

type NavKey = 'proyectos' | 'parametros' | 'recuperar';

const NAV: { key: NavKey; label: string; href: string }[] = [
  { key: 'proyectos', label: 'Mis proyectos', href: hrefOf.projects },
  { key: 'parametros', label: 'Parámetros del equipo', href: hrefOf.params },
  { key: 'recuperar', label: 'Recuperar mis proyectos', href: hrefOf.recover },
];

const activeNav = (route: Route): NavKey | null =>
  route.name === 'params' ? 'parametros' : route.name === 'recover' ? 'recuperar' : 'proyectos';

function FolderStatus({ state }: { state: SetupState }) {
  if (state.teamFolder === undefined) {
    return (
      <>
        <div className="k">Carpeta del equipo</div>
        <div className="v">
          <Pill tone="neutral">Sin elegir</Pill>
        </div>
      </>
    );
  }
  if (!state.teamFolderAvailable) {
    return (
      <>
        <div className="k">Carpeta del equipo</div>
        <div className="v">
          <Pill tone="warn">No disponible</Pill>
        </div>
        <div className="k" style={{ marginTop: 6 }}>
          Lo capturado está guardado en la app. Se publica cuando vuelva.
        </div>
      </>
    );
  }
  const name = state.teamFolder.split(/[\\/]/).filter(Boolean).pop() ?? state.teamFolder;
  return (
    <>
      <div className="k">Carpeta del equipo</div>
      <div className="v">
        <Pill tone="good">Conectada</Pill>
        <span title={state.teamFolder}>{name}</span>
      </div>
    </>
  );
}

/** Barra lateral (barra superior con «Menú» en tableta y teléfono), tema y quién es la persona. */
export function Shell({
  state,
  route,
  onToggleTheme,
  children,
}: {
  state: SetupState;
  route: Route;
  onToggleTheme: () => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const dark = state.theme === 'dark';
  const current = activeNav(route);
  const title = NAV.find((n) => n.key === current)?.label ?? 'PULSE · PMO';
  const initials = state.author.slice(0, 2).toUpperCase();
  return (
    <div className="app">
      <header className="topbar">
        <Mark size={22} />
        <b>{title}</b>
        <button
          className="btn small"
          type="button"
          aria-expanded={open}
          aria-controls="side"
          onClick={() => setOpen((o) => !o)}
        >
          Menú
        </button>
      </header>
      <aside className={`side${open ? ' open' : ''}`} id="side" aria-label="Navegación">
        <div className="brand">
          <Mark size={28} />
          <div>
            <b>PULSE · PMO</b>
            <small>TI Energía</small>
          </div>
        </div>
        <nav className="nav" aria-label="Pantallas">
          {NAV.map((n) => (
            <a
              key={n.key}
              href={n.href}
              aria-current={n.key === current ? 'page' : undefined}
              onClick={() => setOpen(false)}
            >
              <NavIcon kind={n.key} />
              <span>{n.label}</span>
            </a>
          ))}
        </nav>
        <div className="side-foot">
          <div className="folder">
            <FolderStatus state={state} />
          </div>
          <button
            className="btn ghost theme"
            type="button"
            onClick={onToggleTheme}
            aria-label={dark ? 'Cambiar a fondo claro' : 'Cambiar a fondo oscuro'}
          >
            <ThemeIcon dark={dark} />
            {dark ? 'Fondo claro' : 'Fondo oscuro'}
          </button>
          <div className="who">
            <span className="av" aria-hidden="true">
              {initials}
            </span>
            <div>
              {state.author}
              <small>Sesión de Windows</small>
            </div>
          </div>
        </div>
      </aside>
      <main className="canvas">{children}</main>
    </div>
  );
}
