import { useState } from 'react';
import type { Client, ProjectView } from '../../../renderer/api';
import { hrefOf } from '../../../renderer/route';
import { Pill } from '../../../renderer/ui/Pill';
import { PHASES } from '../domain/types';
import { NumberField, SaveBar, SelectField, TextAreaField, TextField } from './fields';
import {
  formToGeneral,
  generalToForm,
  issuesToErrors,
  STATUSES,
  type GeneralField,
  type GeneralForm as GeneralValues,
} from './general-form';
import { fmt1 } from './format';
import { NO_PROGRESS, ORIGIN_TEXT } from './origin';
import { useDraft } from './useDraft';

// Datos generales (boceto captura.html #datos, #datos-error; CA-16). Cada campo se guarda solo como borrador;
// «Guardar datos generales» valida, guarda la sección, recalcula y publica. Nada se guarda si hay un error.

export function GeneralForm({
  client,
  view,
  onSaved,
}: {
  client: Client;
  view: ProjectView;
  onSaved: (view: ProjectView) => void;
}) {
  const draft = useDraft<GeneralValues>(client, view.id, 'general', generalToForm(view.general));
  const [errors, setErrors] = useState<Partial<Record<GeneralField, string>>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const v = draft.values;
  const progress = view.computed.vigentes.progressPct;

  const text = (field: GeneralField) => ({
    value: v[field],
    onChange: (value: string) => {
      setSaved(false);
      if (errors[field] !== undefined)
        setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== field)));
      draft.set(field, value);
    },
    onBlur: () => void draft.flush(),
    error: errors[field],
  });

  const save = async () => {
    if (busy) return;
    setFailure(null);
    const sent = v;
    const converted = formToGeneral(v, view.general.scheduleProgressPct);
    if (!converted.ok) {
      setErrors(converted.errors);
      return;
    }
    setBusy(true);
    try {
      const result = await client.projects.update(view.id, 'general', converted.value);
      if (result.ok) {
        setErrors({});
        draft.markSaved(generalToForm(result.value.general), sent);
        setSaved(true);
        onSaved(result.value);
      } else if (result.code === 'Validation' && result.issues !== undefined) {
        setErrors(issuesToErrors(result.issues));
      } else setFailure(result.message);
    } catch {
      setFailure('No se pudo guardar. Lo escrito sigue como borrador.');
    } finally {
      setBusy(false);
    }
  };

  const discard = async () => {
    await draft.discard();
    setErrors({});
    setSaved(false);
  };

  const errorCount = Object.keys(errors).length;
  return (
    <section className="panel" aria-labelledby="h-dat">
      <div className="panel-h">
        <h2 id="h-dat">Datos generales</h2>
        <span className="meta">Presupuesto y fechas también clasifican el proyecto</span>
      </div>
      {draft.restored ? (
        <div className="notice" style={{ marginBottom: 16 }}>
          <Pill tone="neutral">Borrador</Pill>
          <p>Lo que escribías quedó guardado como borrador y se recuperó. Revísalo y guarda, o descártalo.</p>
        </div>
      ) : null}
      {errorCount > 0 ? (
        <div className="notice" style={{ marginBottom: 16 }} role="alert">
          <Pill tone="crit">
            {errorCount === 1 ? '1 dato no válido' : `${String(errorCount)} datos no válidos`}
          </Pill>
          <p>No se guardó nada. Corrige los campos marcados.</p>
        </div>
      ) : null}

      <p className="grp-h">Proyecto</p>
      <div className="form">
        <TextField id="d-nombre" label="Nombre del proyecto" {...text('name')} />
        <TextField id="d-tipo" label="Tipo de proyecto" {...text('projectType')} />
        <SelectField id="d-fase" label="Fase actual" options={PHASES} empty="Sin fase" {...text('phase')} />
        <SelectField id="d-estado" label="Estado" options={STATUSES} empty="Sin estado" {...text('status')} />
        <TextField id="d-ubic" label="Ubicación" {...text('location')} />
      </div>

      <p className="grp-h mt">Personas</p>
      <div className="form">
        <TextField id="d-dueno" label="Dueño del negocio" {...text('businessOwner')} />
        <TextField id="d-patro" label="Patrocinador" {...text('sponsor')} />
        <TextField id="d-gp" label="Gerente de proyecto" {...text('projectManager')} />
        <TextField id="d-socio" label="Socio de negocio de TI" {...text('itBusinessPartner')} />
      </div>

      <p className="grp-h mt">Fechas y presupuesto</p>
      <div className="form">
        <TextField id="d-ini" label="Fecha de inicio" type="date" {...text('startDate')} />
        <TextField id="d-fin" label="Fin planificado" type="date" {...text('plannedEndDate')} />
        <NumberField
          id="d-apr"
          label="Presupuesto aprobado"
          unit="USD"
          hint="Define el puntaje de Presupuesto de la clasificación."
          {...text('approvedBudgetUsd')}
        />
        <NumberField id="d-eje" label="Presupuesto ejecutado" unit="USD" {...text('executedBudgetUsd')} />
        <div className="field">
          <span className="label-l">Avance del cronograma</span>
          <span className="ro" style={{ padding: '8px 0' }}>
            {progress === null ? (
              <span className="muted">Sin dato · {NO_PROGRESS}</span>
            ) : (
              <>
                <b className="num">{Number.isInteger(progress) ? String(progress) : fmt1(progress)} %</b> ·{' '}
                {ORIGIN_TEXT[view.computed.vigentes.progressSource ?? 'referencia']}
                {view.computed.vigentes.progressSource === 'cronograma' ? (
                  <>
                    {' '}
                    ·{' '}
                    <a className="link" href={hrefOf.project(view.id, 'cronograma')}>
                      Ver el cronograma
                    </a>
                  </>
                ) : null}
              </>
            )}
          </span>
          <span className="hint">
            Se calcula del cronograma; no se captura.
            {view.computed.vigentes.progressSource === 'cronograma' &&
            view.general.scheduleProgressPct !== null
              ? ` El ${Number.isInteger(view.general.scheduleProgressPct) ? String(view.general.scheduleProgressPct) : fmt1(view.general.scheduleProgressPct)} % capturado antes queda como referencia.`
              : ''}
          </span>
        </div>
      </div>

      <p className="grp-h mt">Seguimiento</p>
      <div className="form">
        <TextField id="d-dec" label="Decisión pendiente" wide {...text('pendingDecision')} />
        <TextAreaField id="d-com" label="Comentario de estado" wide {...text('statusComment')} />
      </div>

      <SaveBar
        label="Guardar datos generales"
        changes={draft.changes}
        stamp={draft.stamp}
        failure={failure ?? draft.failure}
        busy={busy}
        saved={saved}
        onDiscard={() => void discard()}
        onSave={() => void save()}
      />
    </section>
  );
}
