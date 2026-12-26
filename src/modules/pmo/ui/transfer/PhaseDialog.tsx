import { useId, useState } from 'react';
import { Dialog } from '../../../../renderer/ui/Dialog';
import {
  ACCEPTANCES,
  PHASE_STATUSES,
  type Acceptance,
  type Phase,
  type TransferData,
} from '../../transfer/types';
import { TEXTS } from '../../transfer/texts';
import { transferIssues } from '../../transfer/validate';
import { SelectField, TextAreaField, TextField, RequiredNote } from '../../../../renderer/ui/fields';
import { errorKey } from './transfer-state';

// T429 · diálogo de fase (boceto 09) y confirmación de quitar (boceto 41). El diálogo valida con `transferIssues`
// antes de aplicar; la confirmación enfoca «Cancelar» y dice cuántos pendientes y puntos quedarían sin fase.

export const EMPTY_PHASE: Phase = {
  phaseId: '',
  name: '',
  scope: null,
  transferDate: null,
  goLiveDate: null,
  status: 'Por entregar',
  transferActSigned: false,
  transferActDate: null,
  acceptance: null,
  finalActSigned: false,
  finalActDate: null,
};

const text = (s: string | null): string => s ?? '';
const orNull = (s: string): string | null => (s.trim() === '' ? null : s);
const NAME_REQUIRED = 'El nombre de la fase es obligatorio.';

export function PhaseDialog({
  transfer,
  phase,
  onApply,
  onRemove,
  onClose,
}: {
  transfer: TransferData;
  /** `null` = fase nueva. */
  phase: Phase | null;
  onApply: (phase: Phase) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const isNew = phase === null;
  const [draft, setDraft] = useState<Phase>(phase ?? EMPTY_PHASE);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (patch: Partial<Phase>) => setDraft((d) => ({ ...d, ...patch }));
  const noop = () => undefined;

  const assigned = isNew
    ? null
    : {
        points: transfer.points.filter((p) => p.phaseId === draft.phaseId).length,
        punch: transfer.punchList.filter((i) => i.phaseId === draft.phaseId).length,
      };

  const apply = () => {
    const found: Record<string, string> = {};
    if (draft.name.trim() === '') found['name'] = NAME_REQUIRED;
    const index = isNew
      ? transfer.phases.length
      : transfer.phases.findIndex((f) => f.phaseId === draft.phaseId);
    const phases = isNew
      ? [...transfer.phases, draft]
      : transfer.phases.map((f) => (f.phaseId === draft.phaseId ? draft : f));
    const prefix = `phases.${String(index)}.`;
    for (const issue of transferIssues({ ...transfer, phases })) {
      const key = errorKey(issue.path);
      if (key.startsWith(prefix)) found[key.slice(prefix.length)] ??= issue.message;
    }
    setErrors(found);
    if (Object.keys(found).length === 0) onApply({ ...draft, name: draft.name.trim() });
  };

  return (
    <Dialog
      className="tc-dlg"
      title={isNew ? 'Agregar fase o módulo' : `Editar fase «${phase.name}»`}
      onClose={onClose}
      foot={
        <>
          <span className="left">
            {isNew ? null : (
              <button className="btn danger" type="button" onClick={onRemove}>
                {TEXTS.t071}
              </button>
            )}
          </span>
          <button className="btn" type="button" onClick={onClose}>
            Cerrar
          </button>
          <button className="btn primary" type="button" onClick={apply}>
            {isNew ? TEXTS.t063 : TEXTS.t072}
          </button>
        </>
      }
    >
      <RequiredNote />
      <div className="form">
        <TextField
          required
          id="f-n"
          label="Fase o módulo"
          wide
          value={draft.name}
          error={errors['name']}
          onChange={(name) => set({ name })}
          onBlur={noop}
        />
        <TextAreaField
          id="f-sc"
          label="Alcance"
          wide
          value={text(draft.scope)}
          error={errors['scope']}
          onChange={(v) => set({ scope: orNull(v) })}
          onBlur={noop}
        />
        <TextField
          id="f-tr"
          label="Fecha de transferencia"
          placeholder="AAAA-MM-DD"
          value={text(draft.transferDate)}
          error={errors['transferDate']}
          onChange={(v) => set({ transferDate: orNull(v) })}
          onBlur={noop}
        />
        <TextField
          id="f-gl"
          label="Fecha Go-Live"
          placeholder="AAAA-MM-DD"
          value={text(draft.goLiveDate)}
          error={errors['goLiveDate']}
          onChange={(v) => set({ goLiveDate: orNull(v) })}
          onBlur={noop}
        />
        <SelectField
          id="f-st"
          label="Estado"
          value={draft.status}
          options={PHASE_STATUSES}
          onChange={(v) => set({ status: PHASE_STATUSES.find((s) => s === v) ?? 'Por entregar' })}
          onBlur={noop}
        />
        <p className="grp">{TEXTS.t069}</p>
        <label className="tc-chk" htmlFor="f-ac">
          <input
            id="f-ac"
            type="checkbox"
            checked={draft.transferActSigned}
            onChange={(e) => set({ transferActSigned: e.target.checked })}
          />
          Acta de Transferencia firmada
        </label>
        <TextField
          id="f-acd"
          label="Fecha del acta"
          placeholder="AAAA-MM-DD"
          value={text(draft.transferActDate)}
          error={errors['transferActDate']}
          onChange={(v) => set({ transferActDate: orNull(v) })}
          onBlur={noop}
        />
        <SelectField
          id="f-acc"
          label="Aceptación"
          value={draft.acceptance ?? ''}
          empty="Sin definir"
          options={ACCEPTANCES}
          onChange={(v) => set({ acceptance: ACCEPTANCES.find((a): a is Acceptance => a === v) ?? null })}
          onBlur={noop}
        />
        <label className="tc-chk" htmlFor="f-fac">
          <input
            id="f-fac"
            type="checkbox"
            checked={draft.finalActSigned}
            onChange={(e) => set({ finalActSigned: e.target.checked })}
          />
          Acta de Aceptación Final firmada
        </label>
        <TextField
          id="f-facd"
          label="Fecha de la Aceptación Final"
          placeholder="AAAA-MM-DD"
          value={text(draft.finalActDate)}
          error={errors['finalActDate']}
          onChange={(v) => set({ finalActDate: orNull(v) })}
          onBlur={noop}
        />
        {assigned === null ? null : (
          <div className="field wide">
            <span className="hint">
              Asignados a esta fase: {assigned.points} {assigned.points === 1 ? 'punto' : 'puntos'} y{' '}
              {assigned.punch} {assigned.punch === 1 ? 'pendiente' : 'pendientes'}.
            </span>
          </div>
        )}
      </div>
    </Dialog>
  );
}

const count = (n: number, one: string, many: string): string => `${String(n)} ${n === 1 ? one : many}`;

/** El texto de la confirmación con los números reales (forma de TEXTS.t193). */
export function removeText(orphaned: { points: number; punch: number }): string {
  const { points, punch } = orphaned;
  if (points === 0 && punch === 0) return 'No tiene pendientes ni puntos asignados.';
  const parts = [
    punch > 0 ? count(punch, 'pendiente asignado', 'pendientes asignados') : null,
    points > 0 ? count(points, 'punto asignado', 'puntos asignados') : null,
  ].filter((p): p is string => p !== null);
  const who =
    punch > 0 && points > 0
      ? 'esos pendientes y puntos quedan sin fase'
      : punch > 0
        ? punch === 1
          ? 'ese pendiente queda sin fase'
          : 'esos pendientes quedan sin fase'
        : points === 1
          ? 'ese punto queda sin fase'
          : 'esos puntos quedan sin fase';
  return `Tiene ${parts.join(' y ')}. Si la quita, ${who}.`;
}

export function RemovePhaseDialog({
  name,
  orphaned,
  onConfirm,
  onClose,
}: {
  name: string;
  orphaned: { points: number; punch: number };
  onConfirm: () => void;
  onClose: () => void;
}) {
  const describedBy = useId();
  return (
    <Dialog
      title={`¿Quitar la fase «${name}»?`}
      describedBy={describedBy}
      onClose={onClose}
      foot={
        <>
          <button className="btn" type="button" autoFocus onClick={onClose}>
            Cancelar
          </button>
          <button className="btn danger" type="button" onClick={onConfirm}>
            {TEXTS.t071}
          </button>
        </>
      }
    >
      <p className="tc-confirm-text" id={describedBy}>
        {removeText(orphaned)}
      </p>
    </Dialog>
  );
}

/** Pasar a Definitiva: las demás fases se quitan y sus puntos y pendientes quedan sin fase (como quitar una fase). */
export function DefinitiveDialog({
  names,
  orphaned,
  onConfirm,
  onClose,
}: {
  names: string[];
  orphaned: { points: number; punch: number };
  onConfirm: () => void;
  onClose: () => void;
}) {
  const describedBy = useId();
  return (
    <Dialog
      title="¿Cambiar a entrega Definitiva?"
      describedBy={describedBy}
      onClose={onClose}
      foot={
        <>
          <button className="btn" type="button" autoFocus onClick={onClose}>
            Cancelar
          </button>
          <button className="btn danger" type="button" onClick={onConfirm}>
            Cambiar a Definitiva
          </button>
        </>
      }
    >
      <p className="tc-confirm-text" id={describedBy}>
        Con Definitiva solo existe «Proyecto completo». Se quitan {count(names.length, 'fase', 'fases')}:{' '}
        {names.map((n) => `«${n}»`).join(', ')}. {removeText(orphaned)}
      </p>
    </Dialog>
  );
}
