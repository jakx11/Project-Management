import { useEffect, useRef, useState } from 'react';
import type { Client } from '../../../renderer/api';
import { Dialog } from '../../../renderer/ui/Dialog';
import { StateIcon } from '../../../renderer/ui/icons';
import { Pill } from '../../../renderer/ui/Pill';

// Eliminar un proyecto (CA-03): dos confirmaciones seguidas. La segunda ofrece guardar antes en Excel. El foco
// inicial va siempre en el botón seguro («No» / «Cancelar»), nunca en el destructivo.

export const DELETE_ASK = '¿Está seguro que desea eliminar el proyecto?';

export const deleteWarning = (label: string): string =>
  `Usted está eliminando el proyecto ${label}, si realiza esta eliminación, no podrá recuperar el proyecto. Si no está seguro de eliminarlo por completo, se recomienda que haga una exportación a Excel para recuperarlo en el futuro. ¿Cómo procedo?`;

/** Foco en el botón seguro al abrir (corre después del foco inicial del `Dialog`). */
function useFocusOnMount() {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return ref;
}

export function DeleteProjectDialogs({
  client,
  id,
  name,
  onClose,
  onDeleted,
}: {
  client: Client;
  id: string;
  name: string;
  onClose: () => void;
  /** El proyecto ya se eliminó: quien llama recarga la lista. */
  onDeleted: () => void;
}) {
  const [step, setStep] = useState<'ask' | 'confirm'>('ask');
  return step === 'ask' ? (
    <AskDialog onNo={onClose} onYes={() => setStep('confirm')} />
  ) : (
    <ConfirmDialog
      client={client}
      id={id}
      label={`${id} · ${name}`}
      onCancel={onClose}
      onDeleted={onDeleted}
    />
  );
}

function AskDialog({ onNo, onYes }: { onNo: () => void; onYes: () => void }) {
  const safe = useFocusOnMount();
  return (
    <Dialog
      title="Eliminar proyecto"
      onClose={onNo}
      describedBy="t-eliminar-1"
      foot={
        <>
          <button className="btn" type="button" onClick={onYes}>
            Sí
          </button>
          <button className="btn primary" type="button" ref={safe} onClick={onNo}>
            No
          </button>
        </>
      }
    >
      <p id="t-eliminar-1">{DELETE_ASK}</p>
    </Dialog>
  );
}

function ConfirmDialog({
  client,
  id,
  label,
  onCancel,
  onDeleted,
}: {
  client: Client;
  id: string;
  label: string;
  onCancel: () => void;
  onDeleted: () => void;
}) {
  const safe = useFocusOnMount();
  const [busy, setBusy] = useState(false);
  const [exported, setExported] = useState<
    { kind: 'ok'; path: string } | { kind: 'error'; message: string } | null
  >(null);
  const [cancelledSave, setCancelledSave] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    setExported(null);
    setCancelledSave(false);
    setFailure(null);
    try {
      const result = await client.export.toExcel(id);
      if (result.ok) setExported({ kind: 'ok', path: result.value });
      else if (result.code === 'Cancelled') setCancelledSave(true);
      else setExported({ kind: 'error', message: result.message });
    } catch {
      setExported({ kind: 'error', message: 'No se pudo guardar en Excel. Vuelve a intentarlo.' });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      const result = await client.projects.delete(id);
      if (result.ok) {
        onDeleted();
        return;
      }
      setFailure(result.message);
    } catch {
      setFailure('No se pudo eliminar el proyecto. Vuelve a intentarlo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      title="Eliminar proyecto"
      onClose={onCancel}
      describedBy="t-eliminar-2"
      foot={
        <>
          <button className="btn" type="button" disabled={busy} onClick={() => void save()}>
            Guardar en Excel
          </button>
          <button className="btn" type="button" disabled={busy} onClick={() => void remove()}>
            Eliminar Por Completo
          </button>
          <button className="btn primary" type="button" ref={safe} onClick={onCancel}>
            Cancelar
          </button>
        </>
      }
    >
      <p id="t-eliminar-2">{deleteWarning(label)}</p>
      {exported?.kind === 'ok' ? (
        <div className="notice" role="status" aria-label="Resultado de la exportación">
          <Pill tone="good">Guardado en Excel</Pill>
          <p>
            El libro se guardó en <span className="mono">{exported.path}</span>. El proyecto sigue sin
            eliminar.
          </p>
        </div>
      ) : null}
      {cancelledSave ? (
        <div className="notice" role="status" aria-label="Resultado de la exportación">
          <p>Se canceló el guardado en Excel. El proyecto sigue sin eliminar.</p>
        </div>
      ) : null}
      {exported?.kind === 'error' ? (
        <div className="notice" role="alert">
          <Pill tone="crit">No se guardó</Pill>
          <p>{exported.message}</p>
        </div>
      ) : null}
      {failure === null ? null : (
        <span className="err" role="alert">
          <StateIcon glyph="crit" />
          {failure}
        </span>
      )}
    </Dialog>
  );
}
