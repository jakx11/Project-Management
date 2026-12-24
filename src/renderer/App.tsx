import { useCallback, useEffect, useState } from 'react';
import type { Client, Result, SetupState } from './api';
import { go, hrefOf, useRoute } from './route';
import { ParamsScreen } from '../modules/pmo/ui/ParamsScreen';
import { PortfolioScreen } from '../modules/pmo/ui/portfolio/PortfolioScreen';
import { ProjectScreen } from '../modules/pmo/ui/ProjectScreen';
import { ProjectsList } from '../modules/pmo/ui/ProjectsList';
import { ImportScreen } from '../modules/pmo/ui/import/ImportScreen';
import { RecoverScreen } from '../modules/pmo/ui/RecoverScreen';
import { plantScreens } from './plant-screens';
import { FirstRun } from './screens/FirstRun';
import { PageHeader } from './ui/PageHeader';
import { LoadingScreen } from './ui/LoadingScreen';
import { Shell } from './ui/Shell';

// Raíz de la interfaz: lee el estado de la app, aplica el tema y elige la pantalla por ruta.

export function App({ client }: { client: Client }) {
  const route = useRoute();
  const [state, setState] = useState<SetupState | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const apply = useCallback((result: Result<SetupState>) => {
    if (result.ok) setState(result.value);
    else setFailure(result.message);
  }, []);

  const reload = useCallback(async () => {
    apply(await client.setup.getState());
  }, [client, apply]);

  useEffect(() => {
    let live = true;
    void client.setup.getState().then((result) => {
      if (live) apply(result);
    });
    return () => {
      live = false;
    };
  }, [client, apply]);

  const theme = state?.theme ?? 'dark';
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = () => {
    if (state === null) return;
    const next = state.theme === 'dark' ? 'light' : 'dark';
    setState({ ...state, theme: next });
    void client.setup.setTheme(next).then((result) => {
      if (!result.ok) void reload();
    });
  };

  const toggleSidebar = () => {
    if (state === null) return;
    const collapsed = !state.sidebarCollapsed;
    setState({ ...state, sidebarCollapsed: collapsed });
    void client.setup.setSidebar(collapsed).then((result) => {
      if (!result.ok) void reload();
    });
  };

  if (failure !== null) {
    return (
      <main className="canvas">
        <PageHeader eyebrow="PULSE · PMO TI Energía" lead="No se pudo abrir " accent="PULSE PMO" />
        <p className="sub" role="alert">
          {failure}
        </p>
      </main>
    );
  }
  if (state === null) {
    return <LoadingScreen />;
  }

  const needsFolder =
    state.dbState === 'ok' &&
    route.name !== 'recover' &&
    (state.teamFolder === undefined || route.name === 'folder' || state.subfolderMissing === true);
  return (
    <Shell state={state} route={route} onToggleTheme={toggleTheme} onToggleSidebar={toggleSidebar}>
      {needsFolder ? (
        <FirstRun client={client} state={state} onChanged={reload} />
      ) : route.name === 'projects' ? (
        <ProjectsList client={client} state={state} onChanged={reload} />
      ) : route.name === 'project' ? (
        <ProjectScreen
          key={route.id}
          client={client}
          id={route.id}
          tab={route.tab}
          sub={route.sub}
          plantScreens={plantScreens}
        />
      ) : route.name === 'import' ? (
        <ImportScreen
          key={route.target ?? 'nuevo'}
          client={client}
          target={route.target}
          onDone={() => {
            go(hrefOf.projects);
            void reload();
          }}
        />
      ) : route.name === 'portfolio' ? (
        <PortfolioScreen client={client} onChanged={reload} />
      ) : route.name === 'params' ? (
        <ParamsScreen client={client} state={state} />
      ) : route.name === 'recover' ? (
        <RecoverScreen client={client} state={state} onChanged={reload} />
      ) : (
        <PageHeader eyebrow="PULSE · PMO TI Energía" lead="Mis " accent="proyectos" />
      )}
    </Shell>
  );
}
