import { PageHeader } from '../../../../renderer/ui/PageHeader';
import { StateIcon } from '../../../../renderer/ui/icons';
import type { Summary } from '../../portfolio/aggregate-types';
import type { LoadResult } from '../../portfolio/model';
import type { PlantTotals } from '../../portfolio/plants';
import { dec } from './portfolio-tab-format';
import { longDate, when } from '../../../../renderer/ui/format';
import { plural, type ScreenView } from './portfolio-state';

// Cabecera del Tablero (boceto T114): título con logo y tema, y la fila de datos; más el titular con las acciones.

interface HeaderProps {
  view: ScreenView;
  load: LoadResult | null;
  summary: Summary | null;
  cutoff: string;
  readAt: Date | null;
  /** La última lectura falló: lo que se ve es la última buena. */
  stale: boolean;
  /** En la pestaña Plantas la cabecera cuenta plantas y MW, no proyectos. */
  plants: Pick<PlantTotals, 'plants' | 'mw'> | null;
}

export function PortfolioHeader({ view, load, summary, cutoff, readAt, stale, plants }: HeaderProps) {
  const readText = readAt === null ? null : when(readAt.toISOString());
  return (
    <PageHeader
      eyebrow="PULSE · PMO TI Energía"
      lead="Tablero del "
      accent="portafolio"
      meta={
        view === 'noFolder' ? (
          <span>Sin carpeta del equipo</span>
        ) : view === 'unavailable' ? (
          <span>Sin lectura</span>
        ) : view === 'empty' ? (
          <>
            <span>
              <b>0</b> proyectos
            </span>
            <span>
              Fecha de corte: <b>{longDate(cutoff)}</b>
            </span>
          </>
        ) : view === 'data' && load !== null && summary !== null ? (
          <>
            {plants === null ? (
              <span>
                <b>{summary.kpis.projects.total}</b>{' '}
                {summary.kpis.projects.total === 1 ? 'proyecto visible' : 'proyectos visibles'} de{' '}
                {load.projects.length}
              </span>
            ) : (
              <span>
                <b>{plants.plants}</b> {plants.plants === 1 ? 'planta' : 'plantas'} ·{' '}
                <b>{dec(plants.mw, plants.mw % 1 === 0 ? 0 : 1)}</b> MW
              </span>
            )}
            <span>
              Fecha de corte: <b>{longDate(cutoff)}</b>
            </span>
            {readText === null ? null : (
              <span>
                {stale ? 'Última lectura buena ' : 'Leído '}
                <b>{readText}</b>
              </span>
            )}
            <span>{plural(load.files.length, 'archivo', 'archivos')}</span>
          </>
        ) : undefined
      }
    />
  );
}

interface TitleRowProps {
  summary: Summary;
  readAt: Date | null;
  stale: boolean;
  onRefresh: () => void;
  refreshing: boolean;
  /** «Imprimir o guardar como PDF» (T119): pide el PDF; `printing` = trabajando. */
  onPrint: () => void;
  printing: boolean;
  /** Pestaña Plantas: sin el titular de salud de los proyectos, y el botón dice «Guardar en PDF». */
  plants: boolean;
}

/** Titular («3 críticos, 4 en atención y 4 saludables»), lo que hay que atender, y las dos acciones de la pantalla. */
export function PortfolioTitleRow({
  summary,
  readAt,
  stale,
  onRefresh,
  refreshing,
  onPrint,
  printing,
  plants,
}: TitleRowProps) {
  const h = summary.headline;
  return (
    <div className="titlerow">
      <div>
        {plants ? null : h.active === 0 ? (
          <h2 className="hl">{h.text}</h2>
        ) : (
          <>
            <h2 className="hl">
              <span className="h crit">
                <StateIcon glyph="crit" size={16} />
                {h.critical} {h.critical === 1 ? 'crítico' : 'críticos'}
              </span>
              <span className="sep">,</span>{' '}
              <span className="h warn">
                <StateIcon glyph="warn" size={16} />
                {h.attention} en atención
              </span>{' '}
              <span className="sep">y</span>{' '}
              <span className="h good">
                <StateIcon glyph="ok" size={16} />
                {h.healthy} {h.healthy === 1 ? 'saludable' : 'saludables'}
              </span>
            </h2>
            <p className="hl-sub">
              <b>{plural(h.highRisks, 'riesgo Alto vigente', 'riesgos Altos vigentes')}</b> ·{' '}
              <b>{plural(h.overdueMilestones, 'hito vencido', 'hitos vencidos')}</b> ·{' '}
              <b>{plural(h.controlPointsNext14Days, 'Punto de Control', 'Puntos de Control')}</b> en los
              próximos 14 días
            </p>
          </>
        )}
      </div>
      <div className="actions">
        {readAt === null ? null : (
          <span className="stamp">
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <circle cx="8" cy="8" r="6" />
              <path d="M8 4.5V8l2.2 1.5" />
            </svg>
            {stale ? 'Última lectura' : 'Leído'} {when(readAt.toISOString())} · se actualiza cada 3 min
          </span>
        )}
        <button className="btn small" type="button" onClick={onRefresh} aria-busy={refreshing}>
          <svg
            width="15"
            height="15"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M13 8a5 5 0 1 1-1.5-3.5M13 2.5v3h-3" />
          </svg>
          Actualizar
        </button>
        {/* `aria-disabled` y no `disabled`: un botón deshabilitado pierde el foco y el teclado quedaría sin lugar. */}
        <button
          className="btn small primary"
          type="button"
          aria-disabled={printing ? 'true' : undefined}
          aria-busy={printing}
          onClick={() => {
            if (!printing) onPrint();
          }}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4.5 6V2.5h7V6M4.5 11.5h-2V6h11v5.5h-2M4.5 9.5h7v4h-7z" />
          </svg>
          {printing ? 'Preparando…' : plants ? 'Guardar en PDF' : 'Imprimir o guardar como PDF'}
        </button>
      </div>
    </div>
  );
}
