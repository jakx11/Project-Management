import { Pill } from '../../../../renderer/ui/Pill';
import type { LoadResult } from '../../portfolio/model';
import { TEXTS } from '../../transfer/texts';
import { duplicateIds, joinKeys, plural } from './portfolio-state';
import type { TabKey } from './tab-types';

// Avisos en línea del Tablero (boceto T114): ID repetido y archivos que no se pudieron leer, sobre el contenido de
// Portafolio; y «Última lectura», sobre cualquier pestaña, cuando la lectura de ahora falló.

/** La lectura de ahora falló y lo que se ve es la última buena. No muestra el error técnico. */
export function StaleNotice({ readText, onRetry }: { readText: string | null; onRetry: () => void }) {
  return (
    <div className="notices" role="status">
      <div className="notice">
        <Pill tone="warn">Última lectura</Pill>
        <p>
          <b>No se pudo leer la carpeta ahora.</b> Se muestran los datos de la última lectura buena
          {readText === null ? '' : ` (${readText})`}, que pueden estar desactualizados. Lo capturado no se
          perdió.
        </p>
        <span className="act">
          <button className="btn small" type="button" onClick={onRetry}>
            Reintentar
          </button>
        </span>
      </div>
    </div>
  );
}

/** Avisos de calidad de la lectura que merecen estar a la vista; el detalle completo vive en la pestaña Datos. */
export function DataNotices({ load, goTab }: { load: LoadResult; goTab: (tab: TabKey) => void }) {
  const duplicates = duplicateIds(load.projects);
  const unreadable = load.projects.filter((p) => p.transferIssue !== null);
  if (duplicates.length === 0 && load.problems.length === 0 && unreadable.length === 0) return null;
  return (
    <section className="notices" aria-label="Avisos del Tablero">
      {duplicates.map((d) => (
        <div className="notice" key={d.id}>
          <Pill tone="warn">ID repetido</Pill>
          <p>
            <b>{d.id}</b> está en {d.keys.length} archivos de autores distintos. Se conservan los{' '}
            {d.keys.length === 2 ? 'dos' : String(d.keys.length)} como <b>{joinKeys(d.keys)}</b>. Confirma con
            las personas cuál mantiene el ID.
          </p>
          <span className="act">
            <button className="link-btn" type="button" onClick={() => goTab('datos')}>
              Ver en Datos
            </button>
          </span>
        </div>
      ))}
      {unreadable.map((p) => (
        <div className="notice" key={p.key}>
          <Pill tone="warn">{TEXTS.t187}</Pill>
          <p>{TEXTS.t188.replace('P-030', () => p.key)}</p>
          <span className="act">
            <button className="link-btn" type="button" onClick={() => goTab('datos')}>
              {TEXTS.t189}
            </button>
          </span>
        </div>
      ))}
      {load.problems.length === 0 ? null : (
        <div className="notice">
          <Pill tone="neutral">No se pudo leer</Pill>
          <p>
            <b>
              {plural(load.problems.length, 'archivo', 'archivos')} de la carpeta{' '}
              {load.problems.length === 1 ? 'no se leyó' : 'no se leyeron'}
            </b>
            ; el resto del portafolio se muestra completo.
          </p>
          <span className="act">
            <button className="link-btn" type="button" onClick={() => goTab('datos')}>
              Ver motivos
            </button>
          </span>
        </div>
      )}
    </section>
  );
}
