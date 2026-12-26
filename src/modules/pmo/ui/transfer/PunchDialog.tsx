import { useState } from 'react';
import { Dialog } from '../../../../renderer/ui/Dialog';
import { Pill } from '../../../../renderer/ui/Pill';
import { TEXTS } from '../../transfer/texts';
import { newTransfer } from '../../transfer/template';
import { transferIssues } from '../../transfer/validate';
import { PUNCH_STATUSES, SEVERITIES, type Phase, type PunchItem } from '../../transfer/types';
import { SelectField, TextAreaField, TextField, RequiredNote } from '../../../../renderer/ui/fields';

// T431 · Editor de un pendiente (boceto 17). Trabaja sobre una copia: nada cambia hasta «Aplicar». Al pasar a
// «Cerrado» sin fecha de cierre, el diálogo avisa que se pondrá la de hoy (CT-13); la vista lo aplica con
// `closePunchItem`.

const orEmpty = (v: string | null) => v ?? '';
const orNull = (v: string) => (v.trim() === '' ? null : v.trim());

export function PunchDialog({
  item,
  isNew,
  phases,
  today,
  readOnly,
  onApply,
  onRemove,
  onClose,
}: {
  item: PunchItem;
  isNew: boolean;
  phases: readonly Phase[];
  today: string;
  readOnly: boolean;
  onApply: (item: PunchItem) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const [d, setD] = useState({
    description: item.description,
    severity: item.severity,
    phaseId: orEmpty(item.phaseId),
    owner: orEmpty(item.owner),
    commitDate: orEmpty(item.commitDate),
    impact: orEmpty(item.impact),
    status: item.status,
    closeDate: orEmpty(item.closeDate),
    notes: orEmpty(item.notes),
  });
  const set = <K extends keyof typeof d>(key: K, value: (typeof d)[K]) =>
    setD((p) => ({ ...p, [key]: value }));
  const nothing = () => undefined;
  const willStamp = d.status === 'Cerrado' && d.closeDate === '';

  const [errors, setErrors] = useState<Record<string, string>>({});
  const apply = () => {
    const candidate: PunchItem = {
      ...item,
      description: d.description.trim(),
      severity: d.severity,
      phaseId: orNull(d.phaseId),
      owner: orNull(d.owner),
      commitDate: orNull(d.commitDate),
      impact: orNull(d.impact),
      status: d.status,
      closeDate: orNull(d.closeDate),
      notes: orNull(d.notes),
    };
    // Las reglas del dominio sobre este pendiente: textos largos, fechas y fase existente.
    const found: Record<string, string> = {};
    for (const issue of transferIssues({ ...newTransfer(), phases: [...phases], punchList: [candidate] })) {
      const m = /^punchList\[0\]\.(\w+)$/.exec(issue.path);
      if (m?.[1] !== undefined) found[m[1]] ??= issue.message;
    }
    if (candidate.description === '') found.description = 'Escriba la descripción del pendiente.';
    setErrors(found);
    if (Object.keys(found).length === 0) onApply(candidate);
  };

  return (
    <Dialog
      title={isNew ? TEXTS.t094 : `Editar pendiente ${item.itemId}`}
      className="tc-dlg"
      onClose={onClose}
      foot={
        <>
          {readOnly || isNew ? null : (
            <span className="left">
              <button className="btn danger" type="button" onClick={onRemove}>
                {`Quitar pendiente ${item.itemId}`}
              </button>
            </span>
          )}
          <button className="btn" type="button" onClick={onClose}>
            Cerrar
          </button>
          {readOnly ? null : (
            <button className="btn primary" type="button" onClick={apply}>
              {`Aplicar al pendiente ${item.itemId}`}
            </button>
          )}
        </>
      }
    >
      <fieldset disabled={readOnly} style={{ display: 'contents', border: 0, margin: 0, padding: 0 }}>
        <RequiredNote />
        <div className="form">
          <TextField
            id="pe-d"
            error={errors.description}
            label="Descripción del pendiente"
            required
            wide
            value={d.description}
            onChange={(v) => set('description', v)}
            onBlur={nothing}
          />
          <SelectField
            id="pe-s"
            label="Severidad"
            value={d.severity}
            options={SEVERITIES}
            onChange={(v) => set('severity', v as PunchItem['severity'])}
            onBlur={nothing}
          />
          <SelectField
            id="pe-f"
            error={errors.phaseId}
            label="Fase o módulo"
            value={d.phaseId}
            empty="Sin fase"
            options={phases.map((p) => ({ value: p.phaseId, label: p.name }))}
            onChange={(v) => set('phaseId', v)}
            onBlur={nothing}
          />
          <TextField
            id="pe-r"
            error={errors.owner}
            kind="name"
            label="Responsable"
            value={d.owner}
            onChange={(v) => set('owner', v)}
            onBlur={nothing}
          />
          <TextField
            id="pe-c"
            error={errors.commitDate}
            label="Fecha compromiso"
            type="date"
            value={d.commitDate}
            onChange={(v) => set('commitDate', v)}
            onBlur={nothing}
          />
          <SelectField
            id="pe-e"
            label="Estado"
            value={d.status}
            options={PUNCH_STATUSES}
            onChange={(v) => set('status', v as PunchItem['status'])}
            onBlur={nothing}
          />
          <TextField
            id="pe-x"
            error={errors.closeDate}
            label="Fecha de cierre"
            type="date"
            value={d.closeDate}
            hint={TEXTS.t097.replace('2027-03-01', today)}
            onChange={(v) => set('closeDate', v)}
            onBlur={nothing}
          />
          <TextField
            id="pe-i"
            error={errors.impact}
            label="Impacto en la operación"
            wide
            value={d.impact}
            onChange={(v) => set('impact', v)}
            onBlur={nothing}
          />
          <TextAreaField
            id="pe-n"
            error={errors.notes}
            label="Notas"
            value={d.notes}
            onChange={(v) => set('notes', v)}
            onBlur={nothing}
          />
          <div className="field wide">
            <div className="live" role="status">
              {willStamp ? (
                <>
                  <span>{TEXTS.t098}</span> <Pill tone="good">Cerrado</Pill>{' '}
                  <span>{TEXTS.t099.replace('2027-03-01', today)}</span>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </fieldset>
    </Dialog>
  );
}
