import { Lifecycle, HighRisks, NextControlPoints } from './PortfolioTabLists';
import { InstrumentStrip } from '../InstrumentStrip';
import { stripModel } from '../strip-model';
import { Scatter } from './PortfolioTabScatter';
import { ProjectTable } from './PortfolioTabTable';
import { TransferPanel } from './TransferPanel';
import type { TabProps } from './tab-types';
import './PortfolioTab.css';

/**
 * Pestaña Portafolio (T116, boceto aprobado 2026-12-06). Orden: indicadores, tabla, (próximos PC y riesgos Altos),
 * (dispersión y ciclo de vida). Todo sale de `summary` (ya con corte y filtros); la tabla recalcula solo para ordenar.
 * El `h1` y los avisos son de la cabecera de la pantalla: aquí cada sección empieza en `h2`.
 */
export function PortfolioTab({
  summary,
  projects,
  cutoff,
  filters,
  includeClosed,
  openProject,
  goTab,
}: TabProps) {
  return (
    <>
      <InstrumentStrip label="Indicadores del portafolio" model={stripModel('portfolio', summary.kpis)} />
      <div className="sec">
        <ProjectTable
          summary={summary}
          projects={projects}
          cutoff={cutoff}
          filters={filters}
          includeClosed={includeClosed}
          openProject={openProject}
        />
      </div>
      <div className="sec">
        <TransferPanel summary={summary} openProject={openProject} />
      </div>
      <div className="grid2">
        <NextControlPoints summary={summary} openProject={openProject} />
        <HighRisks summary={summary} openProject={openProject} goTab={goTab} />
      </div>
      <div className="grid2 wl">
        <Scatter summary={summary} openProject={openProject} />
        <Lifecycle summary={summary} openProject={openProject} />
      </div>
    </>
  );
}
