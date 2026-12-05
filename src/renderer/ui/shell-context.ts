import { createContext, useContext } from 'react';

/** Lo que el Shell pone a disposición de la cabecera de cada pantalla: botón de panel, tema y aviso de «ya hay cabecera». */
export interface ShellTools {
  /** Id de la barra lateral: `aria-controls` de los dos botones de panel. */
  sidebarId: string;
  collapsed: boolean;
  toggleSidebar(): void;
  dark: boolean;
  toggleTheme(): void;
  /** Una cabecera de pantalla se monta; devuelve cómo avisar que se desmonta. Sin cabecera, el Shell dibuja una mínima. */
  registerHeader(): () => void;
}

export const ShellToolsContext = createContext<ShellTools | null>(null);

export const useShellTools = (): ShellTools | null => useContext(ShellToolsContext);
