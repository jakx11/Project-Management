import { Pill } from '../../../../renderer/ui/Pill';
import type { LoadResult } from '../../portfolio/model';
import { safeFileName, safeReason } from './DataTabModel';

// Tabla «No se pudo leer»: cada archivo ilegible con su estado (texto, no solo color) y su motivo en español.
// La comparten la pestaña Datos y la vista de carpeta sin proyectos (spec pmo-portafolio, AC3).

export function UnreadableFilesTable({
  problems,
  headingId,
}: {
  problems: LoadResult['problems'];
  /** Id del encabezado que da nombre a la tabla. */
  headingId: string;
}) {
  return (
    <div className="tablewrap free">
      <table className="data" aria-labelledby={headingId}>
        <thead>
          <tr>
            <th scope="col">Archivo</th>
            <th scope="col">Estado</th>
            <th scope="col">Motivo</th>
          </tr>
        </thead>
        <tbody>
          {problems.map((p, i) => (
            <tr key={`${p.file}-${String(i)}`} data-notice="">
              <td>
                <span className="nm">{safeFileName(p.file)}</span>
              </td>
              <td>
                <Pill tone="neutral">No se pudo leer</Pill>
              </td>
              <td>{safeReason(p.reason)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
