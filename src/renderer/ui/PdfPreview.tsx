import { useCallback, useEffect, useRef, useState } from 'react';
import type { Client, PdfDocument } from '../api';
import { Dialog } from './Dialog';
import { StateIcon } from './icons';
import { renderPdfPages } from './pdf-pages';

// Vista previa de un PDF antes de guardarlo (spec cambios-2-4, CR-09 y CR-10). El principal ya lo generó y lo tiene
// en memoria: «Guardar PDF» escribe esos mismos bytes y «Cerrar» no escribe nada.

export const PREVIEW_FAILED = 'No se pudo mostrar la vista previa. Cierre y vuelva a intentarlo.';
export const SAVE_FAILED = 'No se pudo guardar el PDF. Vuelva a intentarlo.';

function PdfPreview({
  client,
  doc,
  onClose,
  onSaved,
}: {
  client: Client;
  doc: PdfDocument;
  onClose: () => void;
  onSaved: () => void;
}) {
  const pages = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'broken'>('loading');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    const box = pages.current;
    if (box === null) return;
    let live = true;
    box.replaceChildren();
    renderPdfPages(doc.pdf, box, () => live).then(
      () => {
        if (live) setState('ready');
      },
      () => {
        if (live) setState('broken');
      },
    );
    return () => {
      live = false;
    };
  }, [doc]);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      const result = await client.pdf.save({ id: doc.id });
      if (!result.ok) setFailure(result.message);
      else if (result.value.saved) onSaved();
    } catch {
      setFailure(SAVE_FAILED);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      title="Vista previa del PDF"
      className="pdf-dlg"
      onClose={onClose}
      foot={
        <>
          <button className="btn" type="button" onClick={onClose}>
            Cerrar
          </button>
          <button className="btn primary" type="button" disabled={busy} onClick={() => void save()}>
            Guardar PDF
          </button>
        </>
      }
    >
      <p className="sub">
        Revise las páginas. Se guardan tal como se ven, con el nombre sugerido <b>{doc.name}</b>.
      </p>
      {state === 'loading' ? <p role="status">Preparando la vista previa…</p> : null}
      {state === 'broken' ? (
        <p className="err" role="alert">
          <StateIcon glyph="crit" />
          {PREVIEW_FAILED}
        </p>
      ) : null}
      {failure === null ? null : (
        <p className="err" role="alert">
          <StateIcon glyph="crit" />
          {failure}
        </p>
      )}
      <div className="pdf-pages" ref={pages} tabIndex={0} role="group" aria-label="Páginas del PDF" />
    </Dialog>
  );
}

/** Abre la vista previa del documento que llegue a `show` y la suelta en el principal al cerrarla. */
export function usePdfPreview(client: Client, onSaved: () => void) {
  const [doc, setDoc] = useState<PdfDocument | null>(null);
  const show = useCallback((next: PdfDocument) => setDoc(next), []);
  const close = () => {
    if (doc !== null) client.pdf.discard({ id: doc.id }).catch(() => undefined);
    setDoc(null);
  };
  const dialog =
    doc === null ? null : (
      <div className="noprint">
        <PdfPreview
          client={client}
          doc={doc}
          onClose={close}
          onSaved={() => {
            setDoc(null);
            onSaved();
          }}
        />
      </div>
    );
  return { show, dialog };
}
