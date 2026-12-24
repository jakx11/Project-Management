import { useCallback, useEffect, useRef, useState } from 'react';
import type { Client } from '../api';
import type { Section } from '../../modules/pmo/model';

// Borrador por campo (CA-16, plan R-5): cada cambio se guarda solo, con una espera corta y al salir del campo,
// para que un cierre inesperado pierda como máximo el último campo editado. «Guardar» de la vista valida y
// guarda la sección; entonces el servicio borra el borrador en la misma transacción.

export type FormValues = Record<string, unknown>;

export const DRAFT_DELAY_MS = 400;

/** Cambios sin guardar: campos cuyo valor difiere del guardado (las listas, fila a fila). */
export function countChanges(current: FormValues, saved: FormValues): number {
  const keys = new Set([...Object.keys(current), ...Object.keys(saved)]);
  let changes = 0;
  for (const key of keys) {
    const a = current[key];
    const b = saved[key];
    if (Array.isArray(a) && Array.isArray(b)) {
      for (let i = 0; i < Math.max(a.length, b.length); i++) {
        if (JSON.stringify(a[i]) !== JSON.stringify(b[i])) changes++;
      }
    } else if (JSON.stringify(a) !== JSON.stringify(b)) changes++;
  }
  return changes;
}

const clock = (date: Date): string =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

export interface Draft<V extends FormValues> {
  values: V;
  /** Cambia un campo y programa el guardado del borrador. */
  set: (key: keyof V & string, value: V[keyof V & string]) => void;
  /** Reemplaza todos los valores (filas de una lista) y programa el guardado. */
  replace: (next: V) => void;
  changes: number;
  /** Hora del último borrador guardado, `HH:MM`. */
  stamp: string | null;
  /** Había un borrador de una sesión anterior y se recuperó. */
  restored: boolean;
  /** El borrador no se pudo guardar (se dice, no se esconde). */
  failure: string | null;
  /** Guarda ya el borrador pendiente (al salir de un campo). */
  flush: () => Promise<void>;
  /** Descarta el borrador y vuelve a lo guardado. */
  discard: () => Promise<void>;
  /** Lo guardado cambió (se guardó la sección): parte de ahí, sin cambios. `sent` son los valores enviados:
   *  lo que se escribió después de enviarlos se conserva como borrador. */
  markSaved: (saved: V, sent?: V) => void;
}

export function useDraft<V extends FormValues>(
  client: Client,
  projectId: string,
  section: Section,
  saved: V,
  delay: number = DRAFT_DELAY_MS,
  /** Pone al día un borrador viejo en el momento de recuperarlo (solo entonces). */
  upgrade?: (recovered: V) => V,
): Draft<V> {
  const key = `${projectId}:${section}`;
  const [values, setValues] = useState<V>(saved);
  const [base, setBase] = useState<V>(saved);
  const [stamp, setStamp] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const latest = useRef<V>(saved);
  const timer = useRef<number | null>(null);
  const dirty = useRef(false);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const inFlight = useRef(0);
  // Sube con cada cambio: un descarte que vuelve tarde no pisa lo tecleado mientras estaba en vuelo.
  const edits = useRef(0);
  const upgradeRef = useRef(upgrade);
  useEffect(() => {
    upgradeRef.current = upgrade;
  });

  const persist = useCallback(async () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    if (!dirty.current) return;
    dirty.current = false;
    const values = latest.current;
    // Los guardados van en cola: uno no pisa a otro ni a un descarte posterior. Con la cola libre se
    // ejecuta ya, sin pasar por un `.then`: `drafts.save` (el `invoke` del IPC) se despacha dentro del mismo
    // tick que lo pidió, lo que importa al cerrar la ventana, donde no hay promesa que esperar.
    const exec = async () => {
      try {
        const result = await client.drafts.save(key, values);
        if (result.ok) {
          setStamp(clock(new Date()));
          setFailure(null);
        } else {
          dirty.current = true; // se reintenta al salir del campo o de la pantalla
          setFailure(result.message);
        }
      } catch {
        dirty.current = true;
        setFailure('No se pudo guardar el borrador. Se reintentará.');
      }
    };
    const run = inFlight.current > 0 ? queue.current.then(exec) : exec();
    inFlight.current++;
    queue.current = run.finally(() => {
      inFlight.current--;
    });
    await run;
  }, [client, key]);

  const schedule = useCallback(() => {
    dirty.current = true;
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void persist(), delay);
  }, [persist, delay]);

  // Al abrir: si quedó un borrador de una sesión anterior, se recupera encima de lo guardado.
  useEffect(() => {
    let live = true;
    void client.drafts.get(key).then((result) => {
      if (!live || !result.ok || result.value === null) return;
      // Lo que ya se tecleó mientras llegaba el borrador manda sobre el borrador viejo.
      if (dirty.current) return;
      const known = new Set(Object.keys(latest.current));
      const kept = Object.fromEntries(Object.entries(result.value).filter(([field]) => known.has(field)));
      const merged = { ...latest.current, ...kept } as V;
      const next = upgradeRef.current?.(merged) ?? merged;
      latest.current = next;
      setValues(next);
      setRestored(true);
    });
    return () => {
      live = false;
    };
  }, [client, key]);

  // Al salir de la pantalla, lo pendiente se guarda.
  useEffect(
    () => () => {
      if (dirty.current) void persist();
    },
    [persist],
  );

  // Al cerrar la ventana (`pagehide`; `visibilitychange` a hidden cubre cuando solo se oculta o se cierra
  // en móvil/Electron sin pagehide), se vacía lo pendiente sin esperar la espera corta. Usa la misma cola y
  // la misma marca `dirty` que el resto: si ya se guardó, no hay nada que duplicar.
  useEffect(() => {
    const onHide = () => {
      if (dirty.current) void persist();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') onHide();
    };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [persist]);

  const replace = useCallback(
    (next: V) => {
      edits.current++;
      latest.current = next;
      setValues(next);
      schedule();
    },
    [schedule],
  );

  const set = useCallback(
    (field: keyof V & string, value: V[keyof V & string]) => replace({ ...latest.current, [field]: value }),
    [replace],
  );

  const discard = useCallback(async () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    dirty.current = false;
    const at = edits.current;
    await queue.current;
    await client.drafts.discard(key);
    // Si se tecleó mientras tanto, eso es un borrador nuevo (ya programado para guardarse): no se borra.
    if (edits.current !== at) return;
    latest.current = base;
    setValues(base);
    setStamp(null);
    setRestored(false);
    setFailure(null);
  }, [client, key, base]);

  const markSaved = useCallback((next: V, sent?: V) => {
    setBase(next);
    if (sent !== undefined && latest.current !== sent) {
      // Se tecleó mientras se guardaba: eso sigue siendo borrador.
      const typedSince = { ...latest.current };
      for (const field of Object.keys(sent)) {
        if (typedSince[field] === sent[field]) (typedSince as FormValues)[field] = next[field];
      }
      latest.current = typedSince as V;
      // Si lo «tecleado después» ya es lo guardado, no queda nada que guardar como borrador.
      if (JSON.stringify(typedSince) === JSON.stringify(next)) {
        if (timer.current !== null) window.clearTimeout(timer.current);
        timer.current = null;
        dirty.current = false;
      }
      setValues(typedSince as V);
      setStamp(null);
      setRestored(false);
      setFailure(null);
      return;
    }
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    dirty.current = false;
    latest.current = next;
    setValues(next);
    setStamp(null);
    setRestored(false);
    setFailure(null);
  }, []);

  return {
    values,
    set,
    replace,
    changes: countChanges(values, base),
    stamp,
    restored,
    failure,
    flush: persist,
    discard,
    markSaved,
  };
}
