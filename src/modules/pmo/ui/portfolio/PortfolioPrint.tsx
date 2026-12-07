import { useCallback, useRef, useState } from 'react';
import type { Client, PdfRequest } from '../../../../renderer/api';
import logo from '../../../../renderer/assets/somoscmi.png';
import { looksTechnical } from './DataTabModel';
import './PortfolioPrint.css';

// «Imprimir o guardar como PDF» (T119; boceto T114): el botón pide `portfolio.exportPdf` y el proceso principal
// imprime la ventana con la maquetación `@media print` (`PortfolioPrint.css`). Aquí viven el estado del botón y el
// encabezado propio de la hoja, que solo se ve en papel.

export const PRINT_FAILED = 'No se pudo guardar el PDF. Vuelve a intentarlo.';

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
}

/** Estado del botón: ocupado mientras trabaja (una sola petición a la vez) y el resultado para mostrarlo. */
export function usePrintPdf(client: Client): PrintState {
  const [printing, setPrinting] = useState(false);
  const [note, setNote] = useState<PrintNote>(null);
  const busy = useRef(false);

  const print = useCallback(
    async (request: PdfRequest) => {
      if (busy.current) return;
      busy.current = true;
      setPrinting(true);
      setNote(null);
      try {
        const result = await client.portfolio.exportPdf(request);
        if (!result.ok) setNote({ kind: 'error', text: safePdfMessage(result.message) });
        else if (result.value.saved) setNote({ kind: 'saved', text: 'PDF guardado.' });
      } catch {
        setNote({ kind: 'error', text: PRINT_FAILED });
      } finally {
        busy.current = false;
        setPrinting(false);
      }
    },
    [client],
  );
  return { printing, note, print };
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

/** Encabezado de la hoja impresa: logo, pestaña, corte, filtros activos y lectura. En pantalla está oculto. */
export function PrintHeader({
  tabLabel,
  cutoffText,
  filtersText,
  readText,
}: {
  tabLabel: string;
  cutoffText: string;
  filtersText: string;
  readText: string | null;
}) {
  return (
    <header className="print-head" aria-hidden="true">
      <div>
        <div className="org">PULSE · PMO TI Energía</div>
        <p className="ttl">
          Tablero del <span className="acc">portafolio</span> · <span>{tabLabel}</span>
        </p>
        <dl>
          <dt>Fecha de corte</dt>
          <dd>{cutoffText}</dd>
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
      <img src={logo} alt="" />
    </header>
  );
}
