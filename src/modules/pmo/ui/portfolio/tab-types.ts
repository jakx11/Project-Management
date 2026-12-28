import type { ReactElement } from 'react';
import type { RiskLevel } from '../../domain/risk';
import type { Filters, RiskStatusFilter, Summary } from '../../portfolio/aggregate-types';
import type { LoadResult, PortfolioProject } from '../../portfolio/model';
import type { PlantFilters } from '../../portfolio/plants';

// Contrato entre la pantalla del Tablero (T115) y cada pestaña. Solo tipos: lo importan la pantalla y las cinco
// pestañas, y ninguna pestaña lo edita.

export type TabKey = 'portafolio' | 'proyecto' | 'riesgos' | 'hitos' | 'plantas' | 'datos';

/** Los filtros propios de la pestaña Riesgos. */
export interface RiskView {
  status: RiskStatusFilter;
  level: RiskLevel | null;
}

export interface TabProps {
  riskView?: RiskView;
  onRiskView?: (view: RiskView) => void;
  /** El tipo de beneficio elegido en Hitos y beneficios. */
  benefitType?: string | null;
  onBenefitType?: (type: string | null) => void;
  /** Indicadores, filas, titular y demás agregados de T110/T111 con el corte y los filtros activos. */
  summary: Summary;
  /** TODOS los proyectos leídos: las funciones de agregado (`aggregate.ts`) aplican corte y filtros ellas mismas. */
  projects: PortfolioProject[];
  /** La última lectura buena completa (archivos, problemas y avisos). */
  load: LoadResult;
  /** Fecha de corte `AAAA-MM-DD`. */
  cutoff: string;
  filters: Filters;
  /** «Incluir cerrados». Va junto a `filters` en la entrada de los agregados (`AggregateOptions`). */
  includeClosed: boolean;
  /** Los dos filtros propios de la pestaña Plantas; sin ellos, no filtran. */
  plantFilters?: Pick<PlantFilters, 'type' | 'status'>;
  /** Proyecto elegido en el selector de la pestaña Proyecto (`PortfolioProject.key`); `null` si no hay proyectos. */
  projectKey: string | null;
  /** Abre la pestaña Proyecto con ese proyecto (por ejemplo, desde una fila de la tabla). */
  openProject: (key: string) => void;
  /** Cambia de pestaña (por ejemplo, «Ver matriz» o «Ver en Datos»). */
  goTab: (tab: TabKey) => void;
}

export interface TabDefinition {
  key: TabKey;
  label: string;
  Component: (props: TabProps) => ReactElement;
}
