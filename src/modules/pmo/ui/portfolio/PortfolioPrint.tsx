import { useCallback, useRef, useState, type ReactNode } from 'react';
import type { Client, PdfRequest } from '../../../../renderer/api';
import { useExecutiveReport, useHtmlReport } from '../../../../renderer/ui/ReportButton';
import { usePdfPreview } from '../../../../renderer/ui/PdfPreview';
import logo from '../../../../renderer/assets/somoscmi.png';
import { looksTechnical } from './DataTabModel';
import './PortfolioPrint.css';

// «Imprimir o guardar como PDF» (T119; boceto T114): el botón pide `portfolio.exportPdf` y el proceso principal
// imprime la ventana con la maquetación `@media print` (`PortfolioPrint.css`). Aquí viven el estado del botón y el
// encabezado propio de la hoja, que solo se ve en papel.

export const PRINT_FAILED = 'No se pudo guardar el PDF. Vuelva a intentarlo.';

/** El mensaje del principal si es una frase para personas; si trae una ruta o un error crudo, el genérico. */
const safePdfMessage = (message: string): string => {
  const text = message.trim();
  return text === '' || looksTechnical(text) ? PRINT_FAILED : text;
};

export type PrintNote = { kind: 'saved' | 'error'; text: string } | null;

export interface PrintState {
  printing: boolean;
  note: PrintNote;
  print: (request: PdfRequest) => Promise<void>;
  /** El diálogo de vista previa, para ponerlo en la pantalla. */
  preview: ReactNode;
  /** Guarda la pestaña visible como HTML: nombre del archivo y título. */
  saveHtml: (name: string, title: string) => Promise<void>;
  /** Guarda el reporte ejecutivo del equipo (pestaña Portafolio). */
  saveExecutive: () => Promise<void>;
  /** Reporte del proyecto elegido (pestaña Proyecto): a un archivo HTML o a la vista previa en PDF. */
  projectReport: (key: string, cutoff: string, format: 'html' | 'pdf') => Promise<void>;
}

/** Estado del botón: ocupado mientras trabaja (una sola petición a la vez) y el resultado para mostrarlo. */
export function usePrintPdf(client: Client): PrintState {
  const [printing, setPrinting] = useState(false);
  const [note, setNote] = useState<PrintNote>(null);
  const busy = useRef(false);
  const { show, dialog } = usePdfPreview(client, () => setNote({ kind: 'saved', text: 'PDF guardado.' }));

  const saveHtml = useHtmlReport(client, setNote);
  const saveExecutive = useExecutiveReport(client, setNote);

  const print = useCallback(
    async (request: PdfRequest) => {
      if (busy.current) return;
      busy.current = true;
      setPrinting(true);
      setNote(null);
      try {
        const result = await client.portfolio.exportPdf(request);
        if (!result.ok) setNote({ kind: 'error', text: safePdfMessage(result.message) });
        else show(result.value);
      } catch {
        setNote({ kind: 'error', text: PRINT_FAILED });
      } finally {
        busy.current = false;
        setPrinting(false);
      }
    },
    [client, show],
  );
  const projectReport = useCallback(
    async (key: string, cutoff: string, format: 'html' | 'pdf') => {
      if (busy.current) return;
      busy.current = true;
      setPrinting(true);
      setNote(null);
      try {
        if (format === 'pdf') {
          const result = await client.report.project({ key, cutoff, format });
          if (!result.ok) setNote({ kind: 'error', text: safePdfMessage(result.message) });
          else show(result.value);
        } else {
          const result = await client.report.project({ key, cutoff, format });
          if (!result.ok) setNote({ kind: 'error', text: safePdfMessage(result.message) });
          else if (result.value.saved) setNote({ kind: 'saved', text: 'Reporte HTML guardado.' });
        }
      } catch {
        setNote({ kind: 'error', text: PRINT_FAILED });
      } finally {
        busy.current = false;
        setPrinting(false);
      }
    },
    [client, show],
  );
  return { printing, note, print, preview: dialog, saveHtml, saveExecutive, projectReport };
}

/** Resultado de la última impresión: la confirmación en una región de estado y el fallo como aviso visible. */
export function PrintNotice({ note }: { note: PrintNote }) {
  return (
    <div className="print-note noprint">
      {note?.kind === 'saved' ? (
        <p role="status" className="ok">
          {note.text}
        </p>
      ) : null}
      {note?.kind === 'error' ? (
        <p role="alert" className="err">
          {note.text}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Encabezado de la hoja impresa: logo, pestaña, corte, filtros activos y lectura. En pantalla está oculto. Con
 * `plants` es la portada del reporte de plantas, sin logotipo corporativo (spec plantas-reporte, CR-11).
 */
export function PrintHeader({
  tabLabel,
  cutoffText,
  filtersText,
  readText,
  plants = null,
}: {
  tabLabel: string;
  cutoffText: string;
  filtersText: string;
  readText: string | null;
  /** «3 plantas · 450 MW». */
  plants?: string | null;
}) {
  return (
    <header className="print-head" aria-hidden="true">
      <div>
        <div className="org">
          {plants === null ? 'PULSE · PMO TI Energía' : 'PULSE · Integración Tecnológica'}
        </div>
        <p className="ttl">
          {plants === null ? (
            <>
              Tablero del <span className="acc">portafolio</span> · <span>{tabLabel}</span>
            </>
          ) : (
            <>
              Reporte de <span className="acc">plantas nuevas</span>
            </>
          )}
        </p>
        <dl>
          <dt>Fecha de corte</dt>
          <dd>{cutoffText}</dd>
          {plants === null ? null : (
            <>
              <dt>Plantas</dt>
              <dd>{plants}</dd>
            </>
          )}
          <dt>Filtros</dt>
          <dd>{filtersText}</dd>
          {readText === null ? null : (
            <>
              <dt>Lectura</dt>
              <dd>{readText}</dd>
            </>
          )}
        </dl>
      </div>
      {plants === null ? <img src={logo} alt="" /> : null}
    </header>
  );
}
