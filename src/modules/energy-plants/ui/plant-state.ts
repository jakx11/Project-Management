import { useEffect, useRef, useState } from 'react';
import type { Client, ProjectView } from '../../../renderer/api';
import { SAVE_FAILED, useFormErrors } from '../../../renderer/ui/form-errors';
import { useDraft } from '../../../renderer/ui/useDraft';
import { parsePlant } from '../domain/schema';
import type { PlantData } from '../domain/types';
import { plantDocOf } from './plant-doc';
import { parseEsNumber } from './text';

// Estado del Levantamiento (CA-14, CA-16): un solo documento con borrador `P-###:plant` para todas las sub-pantallas.
// Los cinco datos generales que «Proyecto» edita (CA-05) viven en el mismo borrador como `g*`: `null` = sin tocar,
// así un borrador viejo no pisa lo que se cambió después en «Editar datos».

export const GENERAL_KEYS = {
  gName: 'name',
  gLocation: 'location',
  gStartDate: 'startDate',
  gProjectManager: 'projectManager',
  gSponsor: 'sponsor',
} as const;
export type GeneralKey = keyof typeof GENERAL_KEYS;

export type LevDraft = { [K in keyof PlantData]: PlantData[K] } & Record<GeneralKey, string | null>;

const UNTOUCHED = Object.fromEntries(Object.keys(GENERAL_KEYS).map((k) => [k, null])) as Record<
  GeneralKey,
  null
>;

const toDraft = (view: ProjectView): LevDraft => ({ ...plantDocOf(view), ...UNTOUCHED });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Datos generales que un guardado del Levantamiento puede cambiar (los de «Proyecto» y los que derivan de él). */
const SYNCED_FIELDS = [...Object.values(GENERAL_KEYS), 'plannedEndDate', 'phase'] as const;

/** El borrador pendiente de «Editar datos» con solo lo que cambió aquí; lo demás queda como la persona lo escribió. */
function mergeGeneralDraft(
  draft: Record<string, unknown>,
  before: ProjectView['general'],
  after: ProjectView['general'],
): Record<string, unknown> {
  const changed = SYNCED_FIELDS.filter((f) => before[f] !== after[f]);
  return { ...draft, ...Object.fromEntries(changed.map((f) => [f, after[f] ?? ''])) };
}

/** Cambios sin guardar contados uno a uno: cada fila de una lista y cada punto, respuesta o fecha. */
export function countLevChanges(current: LevDraft, saved: LevDraft): number {
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  let changes = 0;
  for (const key of Object.keys(current) as (keyof LevDraft)[]) {
    const a: unknown = current[key];
    const b: unknown = saved[key];
    if (Array.isArray(a) && Array.isArray(b)) {
      for (let i = 0; i < Math.max(a.length, b.length); i++) if (!same(a[i], b[i])) changes++;
    } else if (isRecord(a) && isRecord(b)) {
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!same(a[k], b[k])) changes++;
    } else if (!same(a, b)) changes++;
  }
  return changes;
}

/** Lo que se manda a guardar: sin los `g*`, y con el número escrito a medias ya leído si es válido. */
function documentOf(draft: LevDraft): PlantData {
  const doc = Object.fromEntries(
    Object.entries(draft).filter(([k]) => !(k in GENERAL_KEYS)),
  ) as unknown as PlantData;
  const capacity: unknown = doc.info.capacityMw;
  if (typeof capacity !== 'string') return doc;
  const n = parseEsNumber(capacity);
  return { ...doc, info: { ...doc.info, capacityMw: Number.isNaN(n) ? (capacity as unknown as number) : n } };
}

export interface LevEditor {
  view: ProjectView;
  /** El borrador en pantalla. */
  doc: LevDraft;
  errors: Record<string, string>;
  edit: (fn: (doc: LevDraft) => LevDraft) => void;
  /** Valor de un dato general: lo tecleado o lo guardado. */
  general: (key: GeneralKey) => string;
  setGeneral: (key: GeneralKey, value: string) => void;
  flush: () => void;
}

export function useLevantamiento(client: Client, view: ProjectView, onSaved: (view: ProjectView) => void) {
  const [base, setBase] = useState<LevDraft>(() => toDraft(view));
  const draft = useDraft<LevDraft>(client, view.id, 'plant', base);
  const form = useFormErrors();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const latest = useRef(draft.values);
  useEffect(() => {
    latest.current = draft.values;
  });

  const stored = (key: GeneralKey): string => view.general[GENERAL_KEYS[key]] ?? '';

  const edit = (fn: (doc: LevDraft) => LevDraft) => {
    const next = fn(latest.current);
    latest.current = next;
    setSaved(false);
    setFailure(null);
    form.clearAll();
    draft.replace(next);
    // Sin cambios reales frente a lo guardado no se deja un borrador fantasma.
    if (countLevChanges(next, base) === 0) draft.discard().catch(() => undefined);
  };

  const editor: LevEditor = {
    view,
    doc: draft.values,
    errors: form.errors,
    edit,
    general: (key) => draft.values[key] ?? stored(key),
    setGeneral: (key, value) => edit((d) => ({ ...d, [key]: value === stored(key) ? null : value })),
    flush: () => void draft.flush(),
  };

  const save = async () => {
    if (busy) return;
    setFailure(null);
    const sent = latest.current;
    const doc = documentOf(sent);
    const value = (key: GeneralKey) => (sent[key] ?? stored(key)).trim() || null;
    const errors: Record<string, string> = {};
    const parsed = parsePlant(doc);
    if (!parsed.ok)
      for (const issue of parsed.issues) errors[issue.field.replace(/^plant\./, '')] ??= issue.message;
    if (value('gName') === null) errors.gName = 'El nombre del proyecto es obligatorio.';
    const cod = doc.dates.cod.date;
    const oldCod = plantDocOf(view).dates.cod.date;
    const start = value('gStartDate');
    if (cod !== null && start !== null && cod < start)
      errors['dates.cod.date'] ??= 'La fecha de COD no puede ser anterior a la fecha de inicio del proyecto.';
    if (Object.keys(errors).length > 0) {
      form.fail(errors);
      return;
    }
    setBusy(true);
    let current = view;
    let pending: Record<string, unknown> | null = null;

    const saveGeneral = async (): Promise<boolean> => {
      const general = {
        ...current.general,
        name: value('gName') ?? '',
        location: value('gLocation'),
        startDate: start,
        projectManager: value('gProjectManager'),
        sponsor: value('gSponsor'),
        // El COD es el fin planificado: viaja junto para que un inicio nuevo no choque con el fin anterior.
        plannedEndDate: cod ?? (view.general.plannedEndDate === oldCod ? null : view.general.plannedEndDate),
      };
      const result = await client.projects.update(view.id, 'general', general);
      if (!result.ok) {
        reject(result, (field) => {
          const name = field.replace(/^general\./, '');
          const key = (Object.keys(GENERAL_KEYS) as GeneralKey[]).find((k) => GENERAL_KEYS[k] === name);
          return key ?? field;
        });
        return false;
      }
      current = result.value;
      onSaved(current);
      return true;
    };

    try {
      const touched = (Object.keys(GENERAL_KEYS) as GeneralKey[]).some((k) => sent[k] !== null);
      // Guardar «general» borra el borrador de «Editar datos»: se lee antes y se repone al final.
      const stored = await client.drafts.get(`${view.id}:general`);
      pending = stored.ok ? stored.value : null;
      // Un inicio posterior al COD guardado solo se acepta cuando el COD nuevo ya está guardado.
      const plantFirst = touched && oldCod !== null && start !== null && start > oldCod;
      if (touched && !plantFirst && !(await saveGeneral())) return;
      const result = await client.projects.update(view.id, 'plant', doc);
      if (!result.ok) {
        reject(result, (field) => field.replace(/^plant\./, ''));
        return;
      }
      current = result.value;
      if (plantFirst && !(await saveGeneral())) {
        onSaved(current);
        // El documento ya quedó; lo tecleado sigue como borrador.
        draft.replace(latest.current);
        return;
      }
      const next = toDraft(current);
      form.clearAll();
      setBase(next);
      draft.markSaved(next, sent);
      setSaved(true);
      onSaved(current);
    } catch {
      setFailure(SAVE_FAILED);
    } finally {
      if (pending !== null && current !== view)
        await client.drafts
          .save(`${view.id}:general`, mergeGeneralDraft(pending, view.general, current.general))
          .catch(() => undefined);
      setBusy(false);
    }
  };

  function reject(
    result: { code: string; message: string; issues?: readonly { field: string; message: string }[] },
    keyOf: (field: string) => string,
  ) {
    if (result.code === 'Validation' && result.issues !== undefined) {
      const errors: Record<string, string> = {};
      for (const issue of result.issues) errors[keyOf(issue.field)] ??= issue.message;
      form.fail(errors);
    } else setFailure(result.message);
  }

  const discard = async () => {
    await draft.discard();
    form.clearAll();
    setFailure(null);
    setSaved(false);
  };

  return {
    editor,
    scope: form.scope,
    changes: countLevChanges(draft.values, base),
    stamp: draft.stamp,
    restored: draft.restored,
    failure: failure ?? draft.failure,
    busy,
    saved,
    save,
    discard,
  };
}
