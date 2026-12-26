import { useCallback, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Client } from '../../../../renderer/api';
import { usePdfPreview } from '../../../../renderer/ui/PdfPreview';
import { Pill } from '../../../../renderer/ui/Pill';
import { TEXTS } from '../../transfer/texts';
import { EXTRA_TEXTS } from '../../transfer/texts-extra';
import { looksTechnical } from '../portfolio/DataTabModel';

// T436/T437 · «Exportar a Excel (libro 27)» e «Imprimir» cada acta. El renderer solo manda el ID (y qué acta): el
// principal lee el proyecto de la base, pide el destino con el cuadro nativo y escribe. Exportar no cambia nada
// en la app. Una sola operación a la vez; «Preparando…» con el botón aún enfocable (`aria-disabled`).

export type Act = 'transferencia' | 'final';
type Job = 'excel' | Act;

export const NOT_SAVED = 'Guarde la transferencia para exportarla o imprimirla.';
export const EXPORT_FAILED = EXTRA_TEXTS.exportFailed;
export const PDF_FAILED = 'No se pudo guardar el PDF. Vuelva a intentarlo.';
const PDF_SAVED = EXTRA_TEXTS.pdfSaved;

const safe = (message: string, fallback: string): string => {
  const text = message.trim();
  return text === '' || looksTechnical(text) ? fallback : text;
};

type Note = { kind: 'saved' | 'error'; text: string; job: Job } | null;

/** Deja que el navegador pinte el acta montada antes de pedir el PDF. */
const painted = (): Promise<void> =>
  new Promise((resolve) => {
    // Con la ventana minimizada no hay cuadros: el tope evita dejar los botones en «Preparando…».
    setTimeout(resolve, 500);
    if (typeof requestAnimationFrame === 'function')
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          resolve();
        });
      });
    else setTimeout(resolve, 0);
  });

export function useTransferExport(client: Client, projectId: string) {
  const [job, setJob] = useState<Job | null>(null);
  const [printing, setPrinting] = useState<Act | null>(null);
  const [note, setNote] = useState<Note>(null);
  const busy = useRef(false);
  const { show, dialog } = usePdfPreview(client, () =>
    setNote({ kind: 'saved', text: PDF_SAVED, job: 'transferencia' }),
  );

  const run = useCallback(
    async (which: Job) => {
      if (busy.current) return;
      busy.current = true;
      setJob(which);
      setNote(null);
      const fallback = which === 'excel' ? EXPORT_FAILED : PDF_FAILED;
      try {
        if (which !== 'excel') {
          flushSync(() => {
            setPrinting(which);
          });
          await painted();
        }
        if (which === 'excel') {
          const result = await client.transfer.exportExcel(projectId);
          if (!result.ok) setNote({ kind: 'error', text: safe(result.message, fallback), job: which });
          else if (result.value.saved) setNote({ kind: 'saved', text: TEXTS.t200, job: which });
        } else {
          const result = await client.transfer.exportPdf({ projectId, act: which });
          if (!result.ok) setNote({ kind: 'error', text: safe(result.message, fallback), job: which });
          else show(result.value);
        }
      } catch {
        setNote({ kind: 'error', text: fallback, job: which });
      } finally {
        setPrinting(null);
        busy.current = false;
        setJob(null);
      }
    },
    [client, projectId, show],
  );
  return { job, printing, note, run, preview: dialog };
}

export function ExportBar({
  enabled,
  job,
  note,
  run,
}: {
  /** La transferencia está guardada y no hay cambios nuevos. */
  enabled: boolean;
  job: Job | null;
  note: Note;
  run: (job: Job) => void;
}) {
  const button = (which: Job, label: string) => (
    <button
      className="btn"
      type="button"
      disabled={!enabled}
      aria-disabled={job !== null ? true : undefined}
      aria-describedby={enabled ? undefined : 'tc-export-why'}
      onClick={() => {
        if (job === null) run(which);
      }}
    >
      {job === which ? TEXTS.t175 : label}
    </button>
  );
  return (
    <div className="tc-export noprint">
      <div className="tc-export-row">
        {button('excel', TEXTS.t007)}
        {button('transferencia', TEXTS.t008)}
        {button('final', TEXTS.t009)}
      </div>
      {enabled ? null : (
        <p className="hint" id="tc-export-why">
          {NOT_SAVED}
        </p>
      )}
      {note?.kind === 'saved' ? (
        <div className="notice" role="status">
          <Pill tone="good">{note.text}</Pill>
          {note.job === 'excel' ? <p>{EXTRA_TEXTS.exportChangesNothing}</p> : null}
        </div>
      ) : null}
      {note?.kind === 'error' ? (
        <div className="notice crit-edge" role="alert">
          <p>{note.text}</p>
          {enabled ? (
            <div className="act">
              <button
                className="btn"
                type="button"
                onClick={() => {
                  run(note.job);
                }}
              >
                Reintentar
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
