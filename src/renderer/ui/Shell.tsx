import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { Route } from '../route';
import { hrefOf } from '../route';
import type { SetupState } from '../api';
import { LogoPlate, SidebarToggle, ThemeButton } from './header-parts';
import { NavIcon } from './icons';
import { Pill } from './Pill';
import { ShellToolsContext, type ShellTools } from './shell-context';

type NavKey = 'proyectos' | 'parametros' | 'recuperar';

const NAV: { key: NavKey; label: string; href: string; group: 'Trabajo' | 'Ajustes' }[] = [
  { key: 'proyectos', label: 'Mis proyectos', href: hrefOf.projects, group: 'Trabajo' },
  { key: 'parametros', label: 'Parámetros del equipo', href: hrefOf.params, group: 'Ajustes' },
  { key: 'recuperar', label: 'Recuperar mis proyectos', href: hrefOf.recover, group: 'Ajustes' },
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

/** Por debajo de este ancho la barra lateral pasa a barra superior con «Menú» y el botón de panel no aplica. */
const NARROW = '(max-width: 1100px)';
const subscribeNarrow = (notify: () => void): (() => void) => {
  if (typeof window.matchMedia !== 'function') return () => undefined;
  const query = window.matchMedia(NARROW);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};
const isNarrow = (): boolean => typeof window.matchMedia === 'function' && window.matchMedia(NARROW).matches;

/**
 * Barra lateral tonal (variante A) con botón para esconderla; barra superior con «Menú» en tableta y teléfono.
 * El estado escondida/visible lo guarda la app por persona (igual que el tema); aquí solo se dibuja y se mueve el foco.
 */
export function Shell({
  state,
  route,
  onToggleTheme,
  onToggleSidebar,
  children,
}: {
  state: SetupState;
  route: Route;
  onToggleTheme: () => void;
  onToggleSidebar: () => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [headers, setHeaders] = useState(0);
  const narrow = useSyncExternalStore(subscribeNarrow, isNarrow, () => false);
  const appRef = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);
  const dark = state.theme === 'dark';
  const collapsed = state.sidebarCollapsed;
  const current = activeNav(route);
  const initials = state.author.slice(0, 2).toUpperCase();

  // Tras conmutar, el foco pasa al otro botón: el de la cabecera si la barra se escondió, el de la barra si se mostró.
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    if (narrow) return;
    const which = collapsed ? 'header' : 'side';
    appRef.current?.querySelector<HTMLElement>(`[data-sidebar-toggle="${which}"]`)?.focus();
  }, [collapsed, narrow]);

  const toggleSidebar = useCallback(() => {
    moveFocus.current = true;
    onToggleSidebar();
  }, [onToggleSidebar]);
  const registerHeader = useCallback(() => {
    setHeaders((n) => n + 1);
    return () => setHeaders((n) => n - 1);
  }, []);
  const tools = useMemo<ShellTools>(
    () => ({ sidebarId: 'side', collapsed, toggleSidebar, dark, toggleTheme: onToggleTheme, registerHeader }),
    [collapsed, toggleSidebar, dark, onToggleTheme, registerHeader],
  );

  return (
    <ShellToolsContext.Provider value={tools}>
      <div className={`app${collapsed ? ' collapsed' : ''}`} ref={appRef}>
        <aside
          className={`sb${open ? ' open' : ''}`}
          id="side"
          aria-label="Navegación"
          inert={collapsed && !narrow}
        >
          <div className="brand">
            <div className="wm">
              <i aria-hidden="true" />
              <span>
                PULSE
                <small>PMO · TI Energía</small>
              </span>
            </div>
            <SidebarToggle variant="side" />
            <button
              className="menu-btn"
              type="button"
              aria-expanded={open}
              aria-controls="side-nav"
              onClick={() => setOpen((o) => !o)}
            >
              Menú
            </button>
          </div>
          <nav id="side-nav" aria-label="Pantallas">
            {NAV.map((n, i) => (
              <Fragment key={n.key}>
                {i === 0 || NAV[i - 1]?.group !== n.group ? <div className="nav-h">{n.group}</div> : null}
                <a
                  className="item"
                  href={n.href}
                  aria-current={n.key === current ? 'page' : undefined}
                  onClick={() => setOpen(false)}
                >
                  <NavIcon kind={n.key} />
                  <span>{n.label}</span>
                </a>
              </Fragment>
            ))}
          </nav>
          <div className="spacer" />
          <div className="folder">
            <FolderStatus state={state} />
          </div>
          <div className="who">
            <span className="av" aria-hidden="true">
              {initials}
            </span>
            <span>
              {state.author}
              <small>Sesión de Windows</small>
            </span>
          </div>
        </aside>
        <main className="canvas">
          {headers === 0 ? (
            <div className="top-lite">
              <SidebarToggle variant="header" />
              <ThemeButton />
              <LogoPlate />
            </div>
          ) : null}
          {children}
        </main>
      </div>
    </ShellToolsContext.Provider>
  );
}
