import { useCallback, useEffect, useId, useState } from 'react';
import type { Client, ProjectView, Section } from '../../../renderer/api';
import { Pill } from '../../../renderer/ui/Pill';
import type { ValidationIssue } from '../main/validation';
import type { FormErrors } from './row-forms';
import type { FormValues } from './useDraft';

// Piezas comunes de las secciones de captura (T024): errores por campo con foco al primero inválido, el aviso de
// errores y el guardado de una sección entera (clasificación y Puntos de Control).

export const SAVE_FAILED = 'No se pudo guardar. Lo escrito sigue como borrador.';

/**
 * Ruta del servicio → clave de campo del formulario: `classification.factors.dependencies` → `factors.dependencies`,
 * `controlPoints[2].plannedDate` → `2.plannedDate`. `indexMap` devuelve la fila enviada a la fila de la pantalla.
 */
export function issueKey(section: Section, field: string, indexMap?: readonly number[]): string {
  const rest = field.startsWith(section) ? field.slice(section.length) : field;
  return rest
    .replace(/^\./, '')
    .replace(/\[(\d+)\]\.?/g, (_, n: string) => `${String(indexMap?.[Number(n)] ?? Number(n))}.`)
    .replace(/\.$/, '');
}

export function issuesToErrors(
  section: Section,
  issues: readonly ValidationIssue[],
  indexMap?: readonly number[],
): FormErrors {
  const errors: FormErrors = {};
  for (const { field, message } of issues) errors[issueKey(section, field, indexMap)] ??= message;
  return errors;
}

/** Errores por campo: se limpian al corregir el campo, y el foco va al primero inválido tras un intento fallido. */
export function useFormErrors() {
  const [errors, setErrors] = useState<FormErrors>({});
  const [focusTick, setFocusTick] = useState(0);
  // El contenedor del formulario se marca con `data-capture={scope}` y se busca en el documento al fallar.
  const scope = useId();

  useEffect(() => {
    if (focusTick === 0) return;
    const box = [...document.querySelectorAll('[data-capture]')].find(
      (el) => el.getAttribute('data-capture') === scope,
    );
    const bad = box?.querySelector<HTMLElement>('[aria-invalid="true"]');
    // Una calificación 1-5 es un grupo de botones: el foco va al primero.
    (bad?.getAttribute('role') === 'radiogroup' ? bad.querySelector<HTMLElement>('button') : bad)?.focus();
  }, [focusTick, scope]);

  /** Muestra los errores y lleva el foco al primero. */
  const fail = useCallback((next: FormErrors) => {
    setErrors(next);
    setFocusTick((t) => t + 1);
  }, []);
  const clear = useCallback(
    (key: string) =>
      setErrors((prev) =>
        key in prev ? Object.fromEntries(Object.entries(prev).filter(([k]) => k !== key)) : prev,
      ),
    [],
  );
  const clearAll = useCallback(() => setErrors({}), []);
  return { errors, fail, clear, clearAll, scope };
}

/** Avisos sobre la captura: borrador recuperado, datos no válidos (con los que no caben bajo un campo) y guardado. */
export function SectionNotices({
  restored,
  errors,
  placed = (key) => key !== '',
  saved,
  savedText,
}: {
  restored: boolean;
  errors: FormErrors;
  /** ¿Hay un campo en pantalla para este error? Si no, el aviso lo dice con todas sus letras. */
  placed?: (key: string) => boolean;
  saved: boolean;
  savedText: string;
}) {
  const count = Object.keys(errors).length;
  const unplaced = Object.entries(errors).filter(([key]) => !placed(key));
  return (
    <>
      {restored ? (
        <div className="notice" style={{ marginBottom: 16 }}>
          <Pill tone="neutral">Borrador</Pill>
          <p>Lo que escribías quedó guardado como borrador y se recuperó. Revísalo y guarda, o descártalo.</p>
        </div>
      ) : null}
      {count > 0 ? (
        <div className="notice" style={{ marginBottom: 16 }} role="alert">
          <Pill tone="crit">{count === 1 ? '1 dato no válido' : `${String(count)} datos no válidos`}</Pill>
          <p>
            No se guardó nada. Corrige los campos marcados.
            {unplaced.map(([key, message]) => (
              <span key={key} style={{ display: 'block' }}>
                {message}
              </span>
            ))}
          </p>
        </div>
      ) : null}
      {saved ? (
        <div className="notice" style={{ marginBottom: 16 }} role="status">
          <Pill tone="good">Guardado</Pill>
          <p>{savedText}</p>
        </div>
      ) : null}
    </>
  );
}

export type ToRows = { ok: true; rows: unknown; indexMap?: number[] } | { ok: false; errors: FormErrors };

/**
 * Guardado de una sección entera con borrador (CA-16): `save` valida en la pantalla, manda la sección, y si el
 * servicio la rechaza deja el error bajo su campo. Lo tecleado durante el guardado sigue siendo borrador.
 */
export function useSectionSave<V extends FormValues>(args: {
  client: Client;
  view: ProjectView;
  section: Section;
  toRows: (values: V) => ToRows;
  fromView: (view: ProjectView) => V;
  onSaved: (view: ProjectView) => void;
  draft: {
    values: V;
    markSaved: (saved: V, sent?: V) => void;
    discard: () => Promise<void>;
  };
}) {
  const { client, view, section, toRows, fromView, onSaved, draft } = args;
  const form = useFormErrors();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const { fail, clearAll } = form;

  const save = async () => {
    if (busy) return;
    setFailure(null);
    const sent = draft.values;
    const converted = toRows(sent);
    if (!converted.ok) {
      fail(converted.errors);
      return;
    }
    setBusy(true);
    try {
      const result = await client.projects.update(view.id, section, converted.rows);
      if (result.ok) {
        clearAll();
        draft.markSaved(fromView(result.value), sent);
        setSaved(true);
        onSaved(result.value);
      } else if (result.code === 'Validation' && result.issues !== undefined) {
        fail(issuesToErrors(section, result.issues, converted.indexMap));
      } else setFailure(result.message);
    } catch {
      setFailure(SAVE_FAILED);
    } finally {
      setBusy(false);
    }
  };

  const discard = async () => {
    await draft.discard();
    clearAll();
    setSaved(false);
    setFailure(null);
  };

  return { ...form, busy, failure, saved, setSaved, save, discard };
}
