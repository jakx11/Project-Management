import { useCallback, useRef, useState } from 'react';
import type { Client } from '../api';
import { Dialog } from './Dialog';
import { collectReport } from './report-content';

// «Exportar reporte» (spec cambios-2-4, CR-11): pregunta PDF o HTML. El PDF pasa por la vista previa; el HTML se
// arma con lo que la hoja impresa llevaría y se pide dónde guardarlo.

export const REPORT_LABEL = 'Exportar reporte';
export const HTML_SAVED = 'Reporte HTML guardado.';
export const HTML_FAILED = 'No se pudo guardar el reporte HTML. Vuelva a intentarlo.';

export function ReportButton({
  busy,
  onPdf,
  onHtml,
  className = 'btn',
}: {
  busy: boolean;
  onPdf: () => void;
  onHtml: () => void;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  const choose = (run: () => void) => {
    setAsking(false);
    run();
  };
  return (
    <>
      <button
        type="button"
        className={className}
        aria-busy={busy || undefined}
        aria-disabled={busy || undefined}
        aria-haspopup="dialog"
        onClick={() => {
          if (!busy) setAsking(true);
        }}
      >
        {busy ? 'Preparando…' : REPORT_LABEL}
      </button>
      {asking ? (
        <div className="noprint">
          <Dialog
            title="Exportar reporte"
            onClose={() => setAsking(false)}
            foot={
              <>
                <button type="button" className="btn" onClick={() => setAsking(false)}>
                  Cancelar
                </button>
                <button type="button" className="btn" onClick={() => choose(onHtml)}>
                  HTML
                </button>
                <button type="button" className="btn primary" onClick={() => choose(onPdf)}>
                  PDF
                </button>
              </>
            }
          >
            <p>
              <b>PDF</b>: para imprimir o enviar; verá las páginas antes de guardar.
            </p>
            <p>
              <b>HTML</b>: se abre en el navegador, sin internet, y permite buscar, filtrar y ordenar las
              tablas.
            </p>
          </Dialog>
        </div>
      ) : null}
    </>
  );
}

/** Guarda el reporte ejecutivo del equipo (el que el principal arma con los datos del Tablero). */
export function useExecutiveReport(
  client: Client,
  notify: (note: { kind: 'saved' | 'error'; text: string } | null) => void,
) {
  const busy = useRef(false);
  return useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    notify(null);
    try {
      const result = await client.report.saveExecutiveHtml();
      if (!result.ok) notify({ kind: 'error', text: HTML_FAILED });
      else if (result.value.saved) notify({ kind: 'saved', text: HTML_SAVED });
    } catch {
      notify({ kind: 'error', text: HTML_FAILED });
    } finally {
      busy.current = false;
    }
  }, [client, notify]);
}

/** Recoge la hoja de la ventana y pide al principal que la guarde como HTML. `saved: false` = se canceló. */
export function useHtmlReport(
  client: Client,
  notify: (note: { kind: 'saved' | 'error'; text: string } | null) => void,
) {
  const busy = useRef(false);
  return useCallback(
    async (name: string, title: string) => {
      const root = document.querySelector('main');
      if (busy.current || root === null) return;
      busy.current = true;
      notify(null);
      try {
        const result = await client.report.saveHtml({ name, content: collectReport(root, title) });
        if (!result.ok) notify({ kind: 'error', text: HTML_FAILED });
        else if (result.value.saved) notify({ kind: 'saved', text: HTML_SAVED });
      } catch {
        notify({ kind: 'error', text: HTML_FAILED });
      } finally {
        busy.current = false;
      }
    },
    [client, notify],
  );
}
