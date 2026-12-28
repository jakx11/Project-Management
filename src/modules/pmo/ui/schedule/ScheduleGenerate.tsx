import { useCallback, useRef, useState } from 'react';
import type { Client } from '../../../../renderer/api';
import { Dialog } from '../../../../renderer/ui/Dialog';
import { usePdfPreview } from '../../../../renderer/ui/PdfPreview';
import { looksTechnical } from '../portfolio/DataTabModel';

// «Generar…» del cronograma (spec reportes-gerencia, CR-01 y CR-10): reporte HTML, reporte PDF o archivo Excel. El
// principal arma los reportes con lo guardado; el comentario viaja con el pedido y no se guarda en ninguna parte.

export const GENERATE_LABEL = 'Generar…';
export const HTML_SAVED = 'Reporte HTML guardado.';
export const PDF_SAVED = 'PDF guardado.';
export const REPORT_FAILED = 'No se pudo generar el reporte. Vuelva a intentarlo.';
export const PENDING_NOTE =
  'Hay cambios sin guardar: se generará con el cronograma guardado. Guarde primero para incluirlos.';
const MAX_COMMENT = 2000;

const safeMessage = (message: string): string => {
  const text = message.trim();
  return text === '' || looksTechnical(text) ? REPORT_FAILED : text;
};

export type ReportNote = { kind: 'saved' | 'error'; text: string } | null;

export function useScheduleReport(client: Client, projectId: string) {
  const [working, setWorking] = useState(false);
  const [note, setNote] = useState<ReportNote>(null);
  const busy = useRef(false);
  const { show, dialog } = usePdfPreview(client, () => setNote({ kind: 'saved', text: PDF_SAVED }));
  const run = useCallback(
    async (format: 'html' | 'pdf', comment: string) => {
      if (busy.current) return;
      busy.current = true;
      setWorking(true);
      setNote(null);
      try {
        if (format === 'pdf') {
          const result = await client.schedule.report({ projectId, format, comment });
          if (!result.ok) setNote({ kind: 'error', text: safeMessage(result.message) });
          else show(result.value);
        } else {
          const result = await client.schedule.report({ projectId, format, comment });
          if (!result.ok) setNote({ kind: 'error', text: safeMessage(result.message) });
          else if (result.value.saved) setNote({ kind: 'saved', text: HTML_SAVED });
        }
      } catch {
        setNote({ kind: 'error', text: REPORT_FAILED });
      } finally {
        busy.current = false;
        setWorking(false);
      }
    },
    [client, projectId, show],
  );
  return { working, note, run, preview: dialog };
}

export function GenerateButton({
  working,
  empty,
  pending,
  onReport,
  onExcel,
}: {
  working: boolean;
  /** Sin tareas no hay nada que llevar a Excel; el reporte sí sale y lo dice. */
  empty: boolean;
  /** Hay cambios sin guardar. */
  pending: boolean;
  onReport: (format: 'html' | 'pdf', comment: string) => void;
  onExcel: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const [comment, setComment] = useState('');
  const close = () => {
    setAsking(false);
    setComment('');
  };
  const choose = (run: () => void) => {
    close();
    run();
  };
  return (
    <>
      <button
        type="button"
        className="btn"
        aria-busy={working || undefined}
        aria-disabled={working || undefined}
        aria-haspopup="dialog"
        onClick={() => {
          if (!working) setAsking(true);
        }}
      >
        {working ? 'Preparando…' : GENERATE_LABEL}
      </button>
      {asking ? (
        <div className="noprint">
          <Dialog
            title="¿Qué desea generar?"
            onClose={close}
            foot={
              <>
                <button type="button" className="btn" onClick={close}>
                  Cancelar
                </button>
                <button type="button" className="btn" disabled={empty} onClick={() => choose(onExcel)}>
                  Archivo Excel
                </button>
                <button type="button" className="btn" onClick={() => choose(() => onReport('html', comment))}>
                  Reporte HTML
                </button>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => choose(() => onReport('pdf', comment))}
                >
                  Reporte PDF
                </button>
              </>
            }
          >
            <p>
              <b>Reporte HTML</b>: interactivo, para abrir en un navegador. <b>Reporte PDF</b>: para imprimir
              o enviar; verá las páginas antes de guardar. <b>Archivo Excel</b>: los datos del cronograma.
            </p>
            {pending ? <p role="status">{PENDING_NOTE}</p> : null}
            <label htmlFor="comite">Comentario para el comité (opcional, solo en los reportes)</label>
            <textarea
              id="comite"
              className="input"
              rows={4}
              maxLength={MAX_COMMENT}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </Dialog>
        </div>
      ) : null}
    </>
  );
}

export function ReportNotice({ note }: { note: ReportNote }) {
  return (
    <div className="noprint">
      {note?.kind === 'saved' ? (
        <p role="status" className="cr-pdfnote">
          {note.text}
        </p>
      ) : null}
      {note?.kind === 'error' ? (
        <div className="notice crit-edge" style={{ marginBottom: 16 }} role="alert">
          <p>{note.text}</p>
        </div>
      ) : null}
    </div>
  );
}
