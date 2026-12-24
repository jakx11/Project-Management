import { useState, type ReactNode } from 'react';
import type { Glyph } from '../../../../renderer/ui/icons';
import { Pill, type Tone } from '../../../../renderer/ui/Pill';
import { FULL_PROJECT_PHASE, nextId, removePhase, setModality } from '../../transfer/edit';
import { TEXTS } from '../../transfer/texts';
import { MODALITIES, type Delivery, type Phase, type TransferPhaseStatus } from '../../transfer/types';
import { SelectField, TextField } from '../../../../renderer/ui/fields';
import './DeliveryView.css';
import { DefinitiveDialog, PhaseDialog, RemovePhaseDialog } from './PhaseDialog';
import type { TransferViewProps } from './view-props';
import { AddRowButton, RowActions } from '../../../../renderer/ui/row-kit';

// T429 · Entrega y fases (boceto 07, 08, 09 y 41; CT-09, CT-16, CT-28). Los datos del proyecto se leen de «Datos
// generales» y no se editan aquí; los de la entrega y las fases sí. La estructura la cambia solo `edit.ts`.

const MODALITY_OPTIONS = [
  { value: 'Parcial', label: 'Parcial (por fases o módulos)' },
  { value: 'Definitiva', label: 'Definitiva (one-shot)' },
];
const PHASE_TONE: Record<TransferPhaseStatus, Tone> = {
  Entregada: 'good',
  'En transferencia': 'acc',
  'Por entregar': 'neutral',
};
const PHASE_ICON: Record<TransferPhaseStatus, Glyph> = {
  Entregada: 'ok',
  'En transferencia': 'prog',
  'Por entregar': 'wait',
};

const text = (s: string | null): string => s ?? '';
const orNull = (s: string): string | null => (s.trim() === '' ? null : s);
const dash = (label: string): ReactNode => <span className="muted">{label}</span>;
const NOT_DEFINED = 'Define la modalidad para agregar fases. Con Definitiva solo existe «Proyecto completo».';

type Dialogs =
  | { kind: 'edit'; phaseId: string }
  | { kind: 'new' }
  | { kind: 'remove'; phaseId: string }
  | { kind: 'definitive' }
  | null;

export function DeliveryView({ transfer, summary, view, readOnly, errors, edit, flush }: TransferViewProps) {
  const [dialog, setDialog] = useState<Dialogs>(null);
  const d = transfer.delivery;
  // Pasar a Definitiva quita todas las fases salvo «Proyecto completo»: se pide confirmar (como al quitar una).
  const leaving = transfer.phases.filter((f) => f.name !== FULL_PROJECT_PHASE);
  const blur = () => void flush();
  const setDelivery = (patch: (x: Delivery) => Delivery) =>
    edit((t) => ({ ...t, delivery: patch(t.delivery) }));
  const field = (
    id: string,
    label: string,
    key: string,
    value: string | null,
    patch: (v: string | null) => (x: Delivery) => Delivery,
    extra: { wide?: boolean; hint?: string; placeholder?: string } = {},
  ) => (
    <TextField
      id={id}
      label={label}
      value={text(value)}
      error={errors[key]}
      onChange={(v) => setDelivery(patch(orNull(v)))}
      onBlur={blur}
      {...(extra.wide === true ? { wide: true } : {})}
      {...(extra.hint === undefined ? {} : { hint: extra.hint })}
      {...(extra.placeholder === undefined ? {} : { placeholder: extra.placeholder })}
    />
  );

  const g = view.general;
  const project: [string, ReactNode][] = [
    [TEXTS.t052, <span className="mono">{view.id}</span>],
    ['Proyecto', g.name],
    ['Tipo de proyecto', g.projectType ?? dash('Sin dato')],
    ['Ubicación o ámbito (sitio, área o unidad)', g.location ?? dash('Sin dato')],
    ['Entrega · Gerente de proyecto', g.projectManager ?? dash('Sin dato')],
    ['Sponsor Ejecutivo', g.sponsor ?? dash('Sin dato')],
  ];

  const modality = d.modality;
  const canAdd = modality === 'Parcial';
  const note = modality === 'Definitiva' ? TEXTS.t064 : modality === null ? NOT_DEFINED : TEXTS.t067;
  const fieldsDone = [
    d.system,
    d.modality,
    d.goLive,
    d.deliveredBy.techLead,
    d.deliveredBy.cyberLead,
    d.receivedBy.serviceOwner,
    d.receivedBy.supportOwner,
    d.receivedBy.opsTechOwner,
    d.documentVersion,
  ].filter((x) => x !== null && x !== '').length;

  const target =
    dialog === null || dialog.kind === 'new' || dialog.kind === 'definitive'
      ? null
      : (transfer.phases.find((f) => f.phaseId === dialog.phaseId) ?? null);

  const apply = (phase: Phase) => {
    if (dialog?.kind === 'new') {
      edit((t) => {
        const { id, t: next } = nextId(t, 'phase');
        return { ...next, phases: [...next.phases, { ...phase, phaseId: id }] };
      });
    } else {
      edit((t) => ({ ...t, phases: t.phases.map((f) => (f.phaseId === phase.phaseId ? phase : f)) }));
    }
    setDialog(null);
  };

  return (
    <>
      <section className="panel" aria-labelledby="h-proy">
        <div className="panel-h">
          <h2 id="h-proy">{TEXTS.t050}</h2>
          <span className="meta">{TEXTS.t051}</span>
        </div>
        <dl className="tc-dl">
          {project.map(([label, value]) => (
            <div key={label} style={{ display: 'contents' }}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p className="tc-sub section-gap">
          {TEXTS.t053}{' '}
          <a className="btn small ghost" href={`#/p/${view.id}/datos`}>
            {TEXTS.t054}
          </a>
        </p>
      </section>

      <section className="panel section-gap" aria-labelledby="h-ent">
        <div className="panel-h">
          <h2 id="h-ent">{TEXTS.t055}</h2>
          <span className="meta">{`${String(fieldsDone)} de 9 campos capturados`}</span>
        </div>
        <fieldset className="tc-form" disabled={readOnly}>
          {field(
            'd-sys',
            'Sistema, servicio o activo entregado',
            'delivery.system',
            d.system,
            (v) => (x) => ({ ...x, system: v }),
            { wide: true, hint: TEXTS.t057 },
          )}
          <SelectField
            id="d-mod"
            label="Modalidad de entrega"
            value={modality ?? ''}
            empty="Por definir"
            options={MODALITY_OPTIONS}
            error={errors['delivery.modality']}
            hint={`${TEXTS.t058} ${summary.modalityLabel}`}
            onChange={(v) => {
              const chosen = MODALITIES.find((m) => m === v);
              if (chosen === undefined) setDelivery((x) => ({ ...x, modality: null }));
              else if (chosen === 'Definitiva' && leaving.length > 0) setDialog({ kind: 'definitive' });
              else edit((t) => setModality(t, chosen));
            }}
            onBlur={blur}
          />
          {field(
            'd-gl',
            'Fecha de entrada en operación (Go-Live)',
            'delivery.goLive',
            d.goLive,
            (v) => (x) => ({ ...x, goLive: v }),
            { placeholder: 'AAAA-MM-DD' },
          )}
          <p className="grp">{TEXTS.t059}</p>
          {field(
            'd-tech',
            'Entrega · Líder técnico (TI/OT)',
            'delivery.deliveredBy.techLead',
            d.deliveredBy.techLead,
            (v) => (x) => ({ ...x, deliveredBy: { ...x.deliveredBy, techLead: v } }),
          )}
          {field(
            'd-ciber',
            'Entrega · Líder de Ciberseguridad',
            'delivery.deliveredBy.cyberLead',
            d.deliveredBy.cyberLead,
            (v) => (x) => ({ ...x, deliveredBy: { ...x.deliveredBy, cyberLead: v } }),
          )}
          <p className="grp">{TEXTS.t060}</p>
          {field(
            'd-own',
            'Recibe · Dueño del servicio (Operaciones)',
            'delivery.receivedBy.serviceOwner',
            d.receivedBy.serviceOwner,
            (v) => (x) => ({ ...x, receivedBy: { ...x.receivedBy, serviceOwner: v } }),
          )}
          {field(
            'd-sup',
            'Recibe · Responsable de soporte y mantenimiento',
            'delivery.receivedBy.supportOwner',
            d.receivedBy.supportOwner,
            (v) => (x) => ({ ...x, receivedBy: { ...x.receivedBy, supportOwner: v } }),
          )}
          {field(
            'd-ops',
            'Recibe · Responsable técnico de operación (TI/OT)',
            'delivery.receivedBy.opsTechOwner',
            d.receivedBy.opsTechOwner,
            (v) => (x) => ({ ...x, receivedBy: { ...x.receivedBy, opsTechOwner: v } }),
          )}
          <p className="grp">{TEXTS.t061}</p>
          {field(
            'd-ver',
            'Versión y fecha del documento',
            'delivery.documentVersion',
            d.documentVersion,
            (v) => (x) => ({ ...x, documentVersion: v }),
          )}
        </fieldset>
      </section>

      <section className="panel section-gap" aria-labelledby="h-fas">
        <div className="panel-h">
          <h2 id="h-fas">Fases o módulos de entrega</h2>
          <div className="tc-right">
            <span className="meta">
              {transfer.phases.length === 1 ? TEXTS.t062 : `${String(transfer.phases.length)} fases`}
            </span>
            {readOnly ? null : (
              <AddRowButton
                label={TEXTS.t063}
                ariaDisabled={!canAdd}
                describedBy="h-fas-n"
                onClick={() => {
                  setDialog({ kind: 'new' });
                }}
              />
            )}
          </div>
        </div>
        <p className="tc-sub" id="h-fas-n">
          {note}
        </p>
        <div className="tablewrap">
          <table className="data stackable">
            <thead>
              <tr>
                <th>Fase o módulo</th>
                <th className="r">Transferencia</th>
                <th className="r">Go-Live</th>
                <th>Estado</th>
                <th>Acta de Transferencia</th>
                <th>Aceptación</th>
                <th>Acta de Aceptación Final</th>
                <th scope="col">
                  <span className="vh">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {transfer.phases.map((f) => (
                <tr key={f.phaseId}>
                  <td className="cut">
                    {readOnly ? (
                      f.name
                    ) : (
                      <button
                        className="rowlink"
                        type="button"
                        onClick={() => setDialog({ kind: 'edit', phaseId: f.phaseId })}
                      >
                        {f.name}
                      </button>
                    )}
                    <small>{f.scope ?? 'Sin alcance'}</small>
                  </td>
                  <td className="r l2 nw" data-label="Transferencia">
                    {f.transferDate ?? dash('Sin fecha')}
                  </td>
                  <td className="r l2 nw" data-label="Go-Live">
                    {f.goLiveDate ?? dash('Sin fecha')}
                  </td>
                  <td>
                    <Pill tone={PHASE_TONE[f.status]} icon={PHASE_ICON[f.status]}>
                      {f.status}
                    </Pill>
                  </td>
                  <td className="l2" data-label="Acta de Transferencia">
                    <Signed signed={f.transferActSigned} date={f.transferActDate} />
                  </td>
                  <td className="l2" data-label="Aceptación">
                    {f.acceptance ?? dash('Sin dato')}
                  </td>
                  <td className="l2" data-label="Acta de Aceptación Final">
                    <Signed signed={f.finalActSigned} date={f.finalActDate} />
                  </td>
                  <td className="r">
                    <RowActions
                      what={`fase ${f.name}`}
                      onEdit={() => setDialog({ kind: 'edit', phaseId: f.phaseId })}
                      onRemove={() => setDialog({ kind: 'remove', phaseId: f.phaseId })}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {readOnly || transfer.phases.length === 0 ? null : (
          <div className="add-row-foot">
            <AddRowButton
              label={TEXTS.t063}
              ariaDisabled={!canAdd}
              describedBy="h-fas-n"
              onClick={() => {
                setDialog({ kind: 'new' });
              }}
            />
          </div>
        )}
      </section>

      {dialog?.kind === 'new' || (dialog?.kind === 'edit' && target !== null) ? (
        <PhaseDialog
          transfer={transfer}
          phase={dialog.kind === 'new' ? null : target}
          onApply={apply}
          onRemove={() => dialog.kind === 'edit' && setDialog({ kind: 'remove', phaseId: dialog.phaseId })}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'definitive' ? (
        <DefinitiveDialog
          names={leaving.map((f) => f.name)}
          orphaned={{
            points: transfer.points.filter((p) => leaving.some((f) => f.phaseId === p.phaseId)).length,
            punch: transfer.punchList.filter((i) => leaving.some((f) => f.phaseId === i.phaseId)).length,
          }}
          onConfirm={() => {
            edit((t) => setModality(t, 'Definitiva'));
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'remove' && target !== null ? (
        <RemovePhaseDialog
          name={target.name}
          orphaned={removePhase(transfer, target.phaseId).orphaned}
          onConfirm={() => {
            edit((t) => removePhase(t, target.phaseId).t);
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </>
  );
}

function Signed({ signed, date }: { signed: boolean; date: string | null }) {
  return (
    <>
      {signed ? <Pill tone="good">Firmada</Pill> : <Pill tone="neutral">Sin firmar</Pill>}
      {date === null ? null : <span className="muted"> {date}</span>}
    </>
  );
}
