import { DataTab } from './DataTab';
import { MilestonesTab } from './MilestonesTab';
import { PlantsTab } from './PlantsTab';
import { PortfolioTab } from './PortfolioTab';
import { ProjectTab } from './ProjectTab';
import { RisksTab } from './RisksTab';
import type { TabDefinition } from './tab-types';

/** Las seis pestañas del Tablero en su orden. Un componente y un CSS por pestaña: se reemplazan sin tocarse entre sí. */
export const TABS: TabDefinition[] = [
  { key: 'portafolio', label: 'Portafolio', Component: PortfolioTab },
  { key: 'proyecto', label: 'Proyecto', Component: ProjectTab },
  { key: 'riesgos', label: 'Riesgos', Component: RisksTab },
  { key: 'hitos', label: 'Hitos y beneficios', Component: MilestonesTab },
  { key: 'plantas', label: 'Plantas', Component: PlantsTab },
  { key: 'datos', label: 'Datos', Component: DataTab },
];
