import { DataTab } from './DataTab';
import { MilestonesTab } from './MilestonesTab';
import { PortfolioTab } from './PortfolioTab';
import { ProjectTab } from './ProjectTab';
import { RisksTab } from './RisksTab';
import type { TabDefinition } from './tab-types';

/** Las cinco pestañas del Tablero en su orden. Un componente y un CSS por pestaña: se reemplazan sin tocarse entre sí. */
export const TABS: TabDefinition[] = [
  { key: 'portafolio', label: 'Portafolio', Component: PortfolioTab },
  { key: 'proyecto', label: 'Proyecto', Component: ProjectTab },
  { key: 'riesgos', label: 'Riesgos', Component: RisksTab },
  { key: 'hitos', label: 'Hitos y beneficios', Component: MilestonesTab },
  { key: 'datos', label: 'Datos', Component: DataTab },
];
