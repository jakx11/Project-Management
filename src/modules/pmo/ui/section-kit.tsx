import { useState } from 'react';
import type { Client, ProjectView, Section } from '../../../renderer/api';
import { SAVE_FAILED, useFormErrors } from '../../../renderer/ui/form-errors';
import { Pill } from '../../../renderer/ui/Pill';
import type { ValidationIssue } from '../main/validation';
import type { FormErrors } from './row-forms';
import type { FormValues } from '../../../renderer/ui/useDraft';

// Piezas comunes de las secciones de captura (T024): errores por campo con foco al primero inválido, el aviso de
// errores y el guardado de una sección entera (clasificación y Puntos de Control).

/** Título de la sección RAID: un solo sitio para cambiarlo. */
export const RAID_TITLE = 'RAID (Risk, Assumption, Issue, Dependency)';

export { SAVE_FAILED, useFormErrors };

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

/** Avisos sobre la captura: borrador recuperado y datos no válidos (con los que no caben bajo un campo). El guardado va en `SaveBar`. */
export function SectionNotices({
  restored,
  errors,
  placed = (key) => key !== '',
}: {
  restored: boolean;
  errors: FormErrors;
  /** ¿Hay un campo en pantalla para este error? Si no, el aviso lo dice con todas sus letras. */
  placed?: (key: string) => boolean;
}) {
  const count = Object.keys(errors).length;
  const unplaced = Object.entries(errors).filter(([key]) => !placed(key));
  return (
    <>
      {restored ? (
        <div className="notice" style={{ marginBottom: 16 }}>
          <Pill tone="neutral">Borrador</Pill>
          <p>
            Lo que escribía quedó guardado como borrador y se recuperó. Revíselo y guárdelo, o descártelo.
          </p>
        </div>
      ) : null}
      {count > 0 ? (
        <div className="notice" style={{ marginBottom: 16 }} role="alert">
          <Pill tone="crit">{count === 1 ? '1 dato no válido' : `${String(count)} datos no válidos`}</Pill>
          <p>
            No se guardó nada. Corrija los campos marcados.
            {unplaced.map(([key, message]) => (
              <span key={key} style={{ display: 'block' }}>
                {message}
              </span>
            ))}
          </p>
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
