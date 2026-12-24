import { useEffect, useState } from 'react';
import type { Client, ProjectView } from '../../../renderer/api';
import { Pill } from '../../../renderer/ui/Pill';
import type { MilestoneRecord } from '../model';
import { formToGeneral, generalToForm, GENERAL_FIELDS } from './general-form';
import { parseNumber } from '../../../renderer/ui/format';
import { EMPTY_MILESTONE, formToMilestone, type MilestoneForm } from './row-forms';

// Borradores de antes del cronograma (D-6): un borrador de Hitos, o de Datos generales con el campo
// `scheduleProgressPct`, ya no se puede seguir editando. Se ofrece guardarlo como referencia (el servicio lo acepta
// solo mientras exista ese borrador) o descartarlo.

export type OldDraftSection = 'milestones' | 'general';
type Draft = Record<string, unknown>;

export function isOldDraft(section: OldDraftSection, draft: Draft | null): draft is Draft {
  if (draft === null) return false;
  return section === 'general' ? 'scheduleProgressPct' in draft : true;
}

export function useOldDraft(client: Client, projectId: string, section: OldDraftSection) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let live = true;
    void client.drafts
      .get(`${projectId}:${section}`)
      .then((r) => {
        if (!live) return;
        if (r.ok && isOldDraft(section, r.value)) setDraft(r.value);
        setLoaded(true);
      })
      .catch(() => {
        if (live) setLoaded(true);
      });
    return () => {
      live = false;
    };
  }, [client, projectId, section]);
  return { draft, loaded, clear: () => setDraft(null) };
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

function describe(section: OldDraftSection, draft: Draft): string {
  if (section === 'general')
    return 'Quedó un borrador de Datos generales de antes del cronograma, con un % de avance capturado. El % ya no se captura; puedes guardarlo como referencia o descartarlo.';
  const id = str(draft.milestoneId).trim();
  const what = str(draft.editing) === 'new' ? `agrega ${id || 'un hito'}` : `cambia ${id || 'un hito'}`;
  return `Quedó un borrador de Hitos de antes del cronograma: ${what}. Los hitos ya no se capturan; puedes guardarlo como referencia o descartarlo.`;
}

/** Lo que el servicio recibe al guardar el borrador antiguo como referencia, o el motivo de que no se pueda. */
function toRows(
  section: OldDraftSection,
  view: ProjectView,
  draft: Draft,
): { ok: true; rows: unknown } | { ok: false; message: string } {
  if (section === 'general') {
    const form = generalToForm(view.general);
    for (const f of GENERAL_FIELDS) if (typeof draft[f] === 'string') form[f] = draft[f];
    const pct = parseNumber(str(draft.scheduleProgressPct));
    if (Number.isNaN(pct))
      return { ok: false, message: 'El % de avance del borrador no es un número válido.' };
    const converted = formToGeneral(form, pct, view.general.scheduleMode);
    return converted.ok
      ? { ok: true, rows: converted.value }
      : { ok: false, message: 'El borrador tiene datos no válidos. Descártalo.' };
  }
  const form: MilestoneForm = { ...EMPTY_MILESTONE };
  for (const k of Object.keys(form))
    if (typeof draft[k] === 'string') form[k as keyof MilestoneForm] = str(draft[k]);
  const row = formToMilestone(form);
  if (!row.ok) return { ok: false, message: 'El borrador no tiene nombre de hito. Descártalo.' };
  const rows: MilestoneRecord[] = [...view.milestones];
  const editing = str(draft.editing);
  const at = editing === '' || editing === 'new' ? -1 : Number(editing);
  if (at >= 0 && at < rows.length) rows[at] = row.row;
  else rows.push(row.row);
  return { ok: true, rows };
}

export function OldDraftNotice({
  client,
  view,
  section,
  draft,
  onDone,
  onSaved,
}: {
  client: Client;
  view: ProjectView;
  section: OldDraftSection;
  draft: Draft;
  onDone: () => void;
  onSaved: (view: ProjectView) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const save = async () => {
    if (busy) return;
    const converted = toRows(section, view, draft);
    if (!converted.ok) {
      setFailure(converted.message);
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      const result = await client.projects.update(view.id, section, converted.rows);
      if (result.ok) {
        onDone();
        onSaved(result.value);
      } else setFailure(result.message);
    } catch {
      setFailure('No se pudo guardar. El borrador sigue aquí.');
    } finally {
      setBusy(false);
    }
  };

  const discard = async () => {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      const result = await client.drafts.discard(`${view.id}:${section}`);
      if (result.ok) onDone();
      else setFailure(result.message);
    } catch {
      setFailure('No se pudo descartar. Vuelve a intentarlo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="notice" style={{ marginBottom: 16 }} role="status">
      <Pill tone="neutral">Borrador</Pill>
      <p>{describe(section, draft)}</p>
      {failure === null ? null : (
        <p role="alert" style={{ color: 'var(--crit)' }}>
          {failure}
        </p>
      )}
      <div className="act">
        <button className="btn" type="button" disabled={busy} onClick={() => void save()}>
          Guardar como referencia
        </button>
        <button className="btn ghost" type="button" disabled={busy} onClick={() => void discard()}>
          Descartar
        </button>
      </div>
    </div>
  );
}
