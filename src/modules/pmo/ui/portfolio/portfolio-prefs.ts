import { TABS } from './tabs';
import type { TabKey } from './tab-types';

// Lo único que el Tablero recuerda entre aperturas es la última pestaña (el tema ya lo guarda la app por persona en
// sus preferencias). No hay operación de preferencias para esto (el contrato IPC tiene 27 operaciones y ninguna lo
// guarda), así que se guarda en el almacenamiento local del renderer; si no está disponible, no se recuerda y la
// pantalla sigue igual.

const KEY = 'pulse.portfolio.tab';
const DEFAULT_TAB: TabKey = 'portafolio';

export function readLastTab(): TabKey {
  try {
    const saved = window.localStorage.getItem(KEY);
    return TABS.find((t) => t.key === saved)?.key ?? DEFAULT_TAB;
  } catch {
    return DEFAULT_TAB;
  }
}

export function saveLastTab(tab: TabKey): void {
  try {
    window.localStorage.setItem(KEY, tab);
  } catch {
    // Sin almacenamiento: se abre en Portafolio la próxima vez.
  }
}
