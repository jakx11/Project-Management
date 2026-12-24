import { useEffect, useRef, useState } from 'react';
import type { DeliveryList } from '../../../../shared/delivery-list';
import type { Client, ProjectView } from '../../../../renderer/api';
import { Dialog } from '../../../../renderer/ui/Dialog';
import { Pill } from '../../../../renderer/ui/Pill';
import { countChanges } from '../../../../renderer/ui/useDraft';
import { applyList, isUntouchedGeneric } from '../../transfer/delivery';
import { SAVE_FAILED } from '../section-kit';

// T703 · un proyecto con lista de entrega propia que ya guardó la genérica. Sin ningún punto tocado se cambia y se
// guarda al abrir (LE-04); con algo capturado se conserva y se ofrece cambiar, con confirmación (LE-05).

export interface Swap {
  view: ProjectView;
  /** Se cambió y se guardó al abrir. */
  swapped: boolean;
  /** El cambio automático no se pudo guardar. */
  failure: string | null;
}

async function swapUntouched(client: Client, view: ProjectView, list: DeliveryList): Promise<Swap> {
  const kept: Swap = { view, swapped: false, failure: null };
  const stored = view.transfer;
  if (stored === null || !isUntouchedGeneric(stored)) return kept;
  try {
    // Un borrador con cambios es trabajo sin guardar: no se pisa.
    const draft = await client.drafts.get(`${view.id}:transfer`);
    if (!draft.ok) return kept;
    if (draft.value !== null && countChanges({ ...stored, ...draft.value }, { ...stored }) > 0) return kept;
    const result = await client.projects.update(view.id, 'transfer', applyList(stored, list));
    return result.ok
      ? { view: result.value, swapped: true, failure: null }
      : { ...kept, failure: result.message };
  } catch {
    return { ...kept, failure: SAVE_FAILED };
  }
}

/** `null` mientras se decide; la pestaña no monta el editor hasta entonces, para que parta de lo ya cambiado. */
export function useListSwap(
  client: Client,
  view: ProjectView,
  list: DeliveryList | undefined,
  readOnly: boolean,
  onSwapped: (view: ProjectView) => void,
): Swap | null {
  // Se decide una sola vez, al abrir la pestaña (LE-04): un guardado posterior no vuelve a disparar el cambio.
  const [needed] = useState(
    () => !readOnly && list !== undefined && view.transfer !== null && isUntouchedGeneric(view.transfer),
  );
  const [done, setDone] = useState<Swap | null>(null);
  const started = useRef<Promise<Swap> | null>(null);
  const notify = useRef(onSwapped);
  useEffect(() => {
    notify.current = onSwapped;
  });

  useEffect(() => {
    if (!needed || done !== null || list === undefined) return;
    let live = true;
    started.current ??= swapUntouched(client, view, list);
    void started.current.then((swap) => {
      if (!live) return;
      setDone(swap);
      if (swap.swapped) notify.current(swap.view);
    });
    return () => {
      live = false;
    };
  }, [needed, done, client, view, list]);

  if (done !== null) return { ...done, view };
  return needed ? null : { view, swapped: false, failure: null };
}

export function SwapNotices({ swapped, failure }: { swapped: boolean; failure: string | null }) {
  return (
    <>
      {swapped ? (
        <div className="notice" style={{ marginBottom: 16 }} role="status">
          <Pill tone="acc">Lista de plantas</Pill>
          <p>
            Se cambió a la lista de plantas y se guardó. No había puntos capturados; lo demás se conserva.
          </p>
        </div>
      ) : null}
      {failure !== null ? (
        <div className="notice" style={{ marginBottom: 16 }} role="alert">
          <Pill tone="crit">Sin cambiar la lista</Pill>
          <p>{failure}</p>
        </div>
      ) : null}
    </>
  );
}

const SWITCH = 'Cambiar a la lista de plantas';

const lost = (n: number): string => {
  if (n === 0) return 'No hay puntos capturados que se pierdan.';
  return n === 1 ? 'Se pierde 1 punto capturado.' : `Se pierden ${String(n)} puntos capturados.`;
};

const dropped = (n: number): string => {
  if (n === 0) return '';
  return n === 1
    ? ' Se descarta 1 grupo renombrado o añadido.'
    : ` Se descartan ${String(n)} grupos renombrados o añadidos.`;
};

/** El aviso de LE-05, con su confirmación. */
export function SwapOffer({
  captured,
  groups,
  total,
  onConfirm,
}: {
  captured: number;
  /** Grupos renombrados o añadidos, que se descartan. */
  groups: number;
  total: number;
  onConfirm: () => void;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <div className="notice" style={{ marginBottom: 16 }} role="status">
        <Pill tone="warn">Lista genérica</Pill>
        <p>Esta planta usa la lista genérica de puntos, no la de Operaciones.</p>
        <div className="act">
          <button className="btn" type="button" onClick={() => setAsking(true)}>
            {SWITCH}
          </button>
        </div>
      </div>
      {asking ? (
        <Dialog
          title={SWITCH}
          onClose={() => setAsking(false)}
          describedBy="tc-swap-text"
          foot={
            <>
              <button className="btn" type="button" onClick={() => setAsking(false)}>
                Cancelar
              </button>
              <button
                className="btn primary"
                type="button"
                onClick={() => {
                  setAsking(false);
                  onConfirm();
                }}
              >
                Cambiar la lista
              </button>
            </>
          }
        >
          <p id="tc-swap-text">
            Los puntos se reemplazan por los {String(total)} de la lista de plantas. {lost(captured)}
            {dropped(groups)} Los pendientes, contratos, firmas y fases se conservan.
          </p>
        </Dialog>
      ) : null}
    </>
  );
}
