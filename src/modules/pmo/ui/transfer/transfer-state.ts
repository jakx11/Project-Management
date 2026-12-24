import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Client, ProjectView } from '../../../../renderer/api';
import { applyList, isUntouchedGeneric } from '../../transfer/delivery';
import { summarize } from '../../transfer/summary';
import { seedTransfer, type TransferSeed } from '../../transfer/seed';
import { newTransfer } from '../../transfer/template';
import type { TransferData, TransferSummary } from '../../transfer/types';
import { transferIssues } from '../../transfer/validate';
import { SAVE_FAILED } from '../section-kit';
import { countChanges, useDraft } from '../../../../renderer/ui/useDraft';

// T426 · estado de la pestaña «Transferencia y cierre». Dos ganchos:
// - `useTransferView` abre el proyecto (`projects.get`): cargando, error al abrir (también con la transferencia
//   dañada: se dice, no se muestra una transferencia vacía) o listo.
// - `useTransfer` sostiene la transferencia que se edita: la plantilla **sin guardar** cuando el proyecto no la
//   tiene (abrir no escribe nada, plan D-6), el documento guardado, el borrador `P-###:transfer` (principio 20), el
//   resumen en vivo con «hoy» local y el guardado del documento entero.

/** El borrador es la transferencia entera: los mismos campos que se guardan. */
export type TransferDraft = { [K in keyof TransferData]: TransferData[K] };

/** Errores por campo: la ruta del dominio con índices como puntos (`contracts[3].end` → `contracts.3.end`). */
export type TransferErrors = Record<string, string>;

export function errorKey(path: string): string {
  return path.replace(/\[(\d+)\]/g, '.$1').replace(/^\./, '');
}

export function issuesToErrors(
  issues: readonly { path?: string; field?: string; message: string }[],
): TransferErrors {
  const errors: TransferErrors = {};
  for (const issue of issues) errors[errorKey(issue.path ?? issue.field ?? '')] ??= issue.message;
  return errors;
}

export type SaveResult = { ok: true; view: ProjectView } | { ok: false };

export type TransferViewState =
  | { state: 'loading'; view: null; message: null }
  | { state: 'error'; view: null; message: string }
  | { state: 'ready'; view: ProjectView; message: null };

export const OPEN_FAILED = 'No se pudo abrir la transferencia. Vuelve a intentarlo.';

export function useTransferView(
  client: Client,
  projectId: string,
): TransferViewState & { retry: () => void; setView: (view: ProjectView) => void } {
  const [load, setLoad] = useState<TransferViewState>({ state: 'loading', view: null, message: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const result = await client.projects.get(projectId);
        if (!live) return;
        setLoad(
          result.ok
            ? { state: 'ready', view: result.value, message: null }
            : { state: 'error', view: null, message: result.message },
        );
      } catch {
        if (live) setLoad({ state: 'error', view: null, message: OPEN_FAILED });
      }
    })();
    return () => {
      live = false;
    };
  }, [client, projectId, tick]);

  const retry = useCallback(() => {
    setLoad({ state: 'loading', view: null, message: null });
    setTick((n) => n + 1);
  }, []);
  const setView = useCallback((view: ProjectView) => setLoad({ state: 'ready', view, message: null }), []);
  return { ...load, retry, setView };
}

export interface UseTransfer {
  transfer: TransferData;
  /** El documento existe en la base: se guardó al menos una vez (plan D-6). */
  started: boolean;
  /** Está guardada y no hay cambios nuevos. */
  saved: boolean;
  readOnly: boolean;
  summary: TransferSummary;
  /** Cambios sin guardar frente a lo guardado (o frente a la plantilla). */
  changes: number;
  /** Hora del último borrador guardado, `HH:MM`. */
  stamp: string | null;
  /** Se recuperó un borrador de una sesión anterior. */
  restored: boolean;
  /** El borrador recuperado traía la lista genérica sin tocar y pasó a la lista propia. */
  listed: boolean;
  /** Fallo del guardado o del borrador, en español. */
  failure: string | null;
  errors: TransferErrors;
  busy: boolean;
  /** Se acaba de guardar (hasta la siguiente edición). */
  justSaved: boolean;
  /** Cambia la transferencia del borrador (se guarda sola como borrador). Sin efecto en solo lectura. */
  edit: (fn: (t: TransferData) => TransferData) => void;
  save: () => Promise<SaveResult>;
  discard: () => Promise<void>;
  /** Guarda ya el borrador pendiente (al salir de un campo). */
  flush: () => Promise<void>;
  clearErrors: () => void;
}

export function useTransfer(
  client: Client,
  view: ProjectView,
  today: string,
  opts: { readOnly?: boolean; onSaved?: (view: ProjectView) => void; seed?: TransferSeed } = {},
): UseTransfer {
  const readOnly = opts.readOnly === true;
  const [template] = useState(() =>
    opts.seed === undefined ? newTransfer() : seedTransfer(newTransfer(), opts.seed),
  );
  const [stored, setStored] = useState<TransferData | null>(view.transfer);
  const base = stored ?? template;
  const [listed, setListed] = useState(false);
  // Un borrador de la 2.0.0 en una planta nunca guardada trae los 44 puntos genéricos: la misma regla que las
  // guardadas (LE-04/LE-05). Sin tocar pasa a la lista propia, con lo demás que se escribió; tocado se queda y la
  // pestaña ofrece cambiar.
  const upgrade = (recovered: TransferDraft): TransferDraft => {
    const list = opts.seed?.list;
    if (view.transfer !== null || list === undefined || !isUntouchedGeneric(recovered)) return recovered;
    setListed(true);
    return applyList(recovered, list);
  };
  const draft = useDraft<TransferDraft>(client, view.id, 'transfer', base, undefined, upgrade);
  const [errors, setErrors] = useState<TransferErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const transfer: TransferData = readOnly ? base : draft.values;
  const latest = useRef<TransferData>(transfer);
  useEffect(() => {
    latest.current = transfer;
  });

  const summary = useMemo(
    () =>
      summarize(transfer, {
        today,
        approvedBudgetUsd: view.general.approvedBudgetUsd,
        schedule: view.schedule,
      }),
    [transfer, today, view.general.approvedBudgetUsd, view.schedule],
  );

  const edit = (fn: (t: TransferData) => TransferData) => {
    if (readOnly) return;
    const next = fn(latest.current);
    latest.current = next;
    setJustSaved(false);
    setErrors({});
    // Sin cambios reales frente a lo guardado no se deja un borrador fantasma.
    // `replace` deja el valor revertido en pantalla ya; el descarte borra el borrador cuando responda el IPC.
    draft.replace(next);
    if (countChanges(next as TransferDraft, base as TransferDraft) === 0)
      draft.discard().catch(() => undefined);
  };

  const save = async (): Promise<SaveResult> => {
    if (readOnly || busy) return { ok: false };
    setFailure(null);
    const sent = latest.current;
    const issues = transferIssues(sent);
    if (issues.length > 0) {
      setErrors(issuesToErrors(issues));
      return { ok: false };
    }
    setBusy(true);
    try {
      const result = await client.projects.update(view.id, 'transfer', sent);
      if (result.ok) {
        const next = result.value.transfer ?? sent;
        setErrors({});
        setStored(next);
        draft.markSaved(next, sent);
        setJustSaved(true);
        opts.onSaved?.(result.value);
        return { ok: true, view: result.value };
      }
      if (result.code === 'Validation' && result.issues !== undefined)
        setErrors(issuesToErrors(result.issues));
      else setFailure(result.message);
      return { ok: false };
    } catch {
      setFailure(SAVE_FAILED);
      return { ok: false };
    } finally {
      setBusy(false);
    }
  };

  const discard = async () => {
    await draft.discard();
    setErrors({});
    setFailure(null);
    setJustSaved(false);
  };

  const started = stored !== null;
  const changes = readOnly ? 0 : draft.changes;
  return {
    transfer,
    started,
    saved: started && changes === 0,
    readOnly,
    summary,
    changes,
    stamp: draft.stamp,
    restored: draft.restored,
    listed,
    failure: failure ?? draft.failure,
    errors,
    busy,
    justSaved,
    edit,
    save,
    discard,
    flush: draft.flush,
    clearErrors: () => setErrors({}),
  };
}
