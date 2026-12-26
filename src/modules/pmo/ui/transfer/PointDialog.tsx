import { useState } from 'react';
import { Dialog } from '../../../../renderer/ui/Dialog';
import { TEXTS } from '../../transfer/texts';
import { POINT_STATUSES, type Group, type Phase, type Point, type PointStatus } from '../../transfer/types';
import { SelectField, TextAreaField, TextField, RequiredNote } from '../../../../renderer/ui/fields';

// Editor de punto del Paquete (boceto 13 y 14; D4): solo texto, sin crear carpetas ni abrir evidencias.
// Trabaja sobre una copia: nada cambia hasta «Aplicar» (o «Agregar punto T-xx»), que valida con `transferIssues`.

export const STATUS_LABELS: Readonly<Record<PointStatus, string>> = {
  pendiente: 'Pendiente',
  cumplido: 'Cumplido',
  na: 'N/A',
};

export type PointField =
  'groupId' | 'text' | 'owner' | 'phaseId' | 'date' | 'evidence' | 'notes' | 'suggestedFolder';

export type PointErrors = Partial<Record<PointField, string>>;

const orNull = (value: string): string | null => (value.trim() === '' ? null : value);

export function PointDialog({
  point,
  isNew,
  groups,
  phases,
  onApply,
  onRemove,
  onClose,
}: {
  point: Point;
  isNew: boolean;
  groups: Group[];
  phases: Phase[];
  /** Valida y aplica; devuelve los errores por campo (vacío = se aplicó y el padre cierra). */
  onApply: (draft: Point) => PointErrors;
  onRemove: () => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Point>(point);
  const [shown, setShown] = useState<PointErrors>({});
  const set = (patch: Partial<Point>, field: PointField) => {
    setDraft((d) => ({ ...d, ...patch }));
    setShown((e) => ({ ...e, [field]: undefined }));
  };
  const submit = () => {
    if (draft.text.trim() === '') {
      setShown((e) => ({ ...e, text: 'Escriba el punto de verificación.' }));
      return;
    }
    setShown(onApply(draft));
  };
  const none = () => undefined;

  return (
    <Dialog
      title={isNew ? TEXTS.t076 : `Editar punto ${point.pointId}`}
      className="tc-dlg"
      onClose={onClose}
      foot={
        <>
          <span className="left">
            {isNew ? null : (
              <button className="btn danger" type="button" onClick={onRemove}>
                {`Quitar punto ${point.pointId}`}
              </button>
            )}
          </span>
          <button className="btn" type="button" onClick={onClose}>
            Cerrar
          </button>
          <button className="btn primary" type="button" onClick={submit}>
            {isNew ? TEXTS.t076 : `Aplicar al punto ${point.pointId}`}
          </button>
        </>
      }
    >
      {isNew ? null : <p className="sub">{point.text}</p>}
      <RequiredNote />
      <div className="form">
        <div className="field">
          <span className="label-l">ID</span>
          <span className="ro mono">{isNew ? 'Se asigna al agregar' : point.pointId}</span>
          {isNew ? <span className="hint">El número depende de su posición en la lista.</span> : null}
        </div>
        <SelectField
          id="pt-g"
          label="Grupo"
          value={draft.groupId}
          options={groups.map((g) => ({ value: g.groupId, label: g.name }))}
          onChange={(v) => set({ groupId: v }, 'groupId')}
          onBlur={none}
          error={shown.groupId}
        />
        <TextAreaField
          id="pt-t"
          label="Punto de verificación"
          required
          value={draft.text}
          onChange={(v) => set({ text: v }, 'text')}
          onBlur={none}
          error={shown.text}
        />
        <fieldset className="tc-yn">
          <legend>Crítico</legend>
          <label>
            <input
              type="radio"
              name="pt-crit"
              checked={draft.critical}
              onChange={() => setDraft((d) => ({ ...d, critical: true }))}
            />
            Sí
          </label>
          <label>
            <input
              type="radio"
              name="pt-crit"
              checked={!draft.critical}
              onChange={() => setDraft((d) => ({ ...d, critical: false }))}
            />
            No
          </label>
        </fieldset>
        <SelectField
          id="pt-st"
          label="Estado"
          value={draft.status}
          options={POINT_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
          onChange={(v) => setDraft((d) => ({ ...d, status: v as PointStatus }))}
          onBlur={none}
        />
        <TextField
          id="pt-own"
          kind="name"
          label="Responsable"
          value={draft.owner ?? ''}
          onChange={(v) => set({ owner: orNull(v) }, 'owner')}
          onBlur={none}
          error={shown.owner}
        />
        <SelectField
          id="pt-ph"
          label="Fase o módulo"
          value={draft.phaseId ?? ''}
          empty="Sin fase"
          options={phases.map((f) => ({ value: f.phaseId, label: f.name }))}
          onChange={(v) => set({ phaseId: orNull(v) }, 'phaseId')}
          onBlur={none}
          error={shown.phaseId}
        />
        <TextField
          id="pt-d"
          label="Fecha"
          type="date"
          value={draft.date ?? ''}
          onChange={(v) => set({ date: orNull(v) }, 'date')}
          onBlur={none}
          error={shown.date}
        />
        <TextField
          id="pt-ev"
          label="Evidencia (documento o ubicación)"
          wide
          value={draft.evidence ?? ''}
          onChange={(v) => set({ evidence: orNull(v) }, 'evidence')}
          onBlur={none}
          error={shown.evidence}
        />
        <TextAreaField
          id="pt-n"
          label="Notas"
          value={draft.notes ?? ''}
          onChange={(v) => set({ notes: orNull(v) }, 'notes')}
          onBlur={none}
          error={shown.notes}
        />
        <TextField
          id="pt-f"
          label="Carpeta sugerida"
          wide
          value={draft.suggestedFolder ?? ''}
          hint={TEXTS.t082}
          onChange={(v) => set({ suggestedFolder: orNull(v) }, 'suggestedFolder')}
          onBlur={none}
          error={shown.suggestedFolder}
        />
      </div>
    </Dialog>
  );
}
