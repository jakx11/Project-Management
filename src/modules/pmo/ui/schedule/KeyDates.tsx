import { useState } from 'react';
import { Dialog } from '../../../../renderer/ui/Dialog';
import { Pill } from '../../../../renderer/ui/Pill';
import { taskKey } from '../../schedule/compute';
import { daysBetween } from '../../schedule/dates';
import type { KeyDate, ScheduleData } from '../../schedule/types';
import { keyDateKey, MAX_KEY_DATES, scheduleIssues } from '../../schedule/validate';
import { SelectField, TextField } from '../../../../renderer/ui/fields';
import { blankKeyDate, formToKeyDate, keyDateToForm, signed, type KeyDateForm } from './key-date-form';
import { Dash, KeyDatePill } from './parts';
import type { ViewProps } from './ScheduleTab';
import { AddRowButton, RowActions } from '../../../../renderer/ui/row-kit';

// Fechas clave (boceto 18–20): fase de la tarea ligada, fin plan de la actividad, margen y estado. Cada fecha clave
// se edita en su diálogo y pasa al borrador al aplicarla (CR-09, CR-21).

/** Errores de la fecha clave por campo, con la redacción del servicio (`Fecha clave «X» · Nombre: …`). */
function keyDateErrors(
  form: KeyDateForm,
  at: number | 'new',
  schedule: ScheduleData,
  stored: ScheduleData,
): { keyDate: KeyDate; errors: Record<string, string> } {
  const keyDate = formToKeyDate(form);
  const index = at === 'new' ? schedule.keyDates.length : at;
  const keyDates =
    at === 'new'
      ? [...schedule.keyDates, keyDate]
      : schedule.keyDates.map((k, i) => (i === at ? keyDate : k));
  const errors: Record<string, string> = {};
  const prefix = `schedule.keyDates[${String(index)}].`;
  for (const issue of scheduleIssues({ ...schedule, keyDates }, stored)) {
    if (issue.path.startsWith(prefix)) errors[issue.path.slice(prefix.length)] ??= issue.message;
  }
  return { keyDate, errors };
}

/**
 * Las fechas clave que manda el Levantamiento (CA-20): la primera fila con cada nombre oficial, como las sincroniza
 * el servicio.
 */
function plantRows(schedule: ScheduleData, official: readonly { name: string }[]): ReadonlySet<number> {
  const pending = new Set(official.map((k) => keyDateKey(k.name)));
  const rows = new Set<number>();
  schedule.keyDates.forEach((k, i) => {
    if (pending.delete(keyDateKey(k.name))) rows.add(i);
  });
  return rows;
}

export function KeyDates({
  schedule,
  computed,
  stored,
  onChange,
  editing,
  setEditing,
  editorOpen,
  setEditorOpen,
  view,
}: ViewProps) {
  const [capNotice, setCapNotice] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const count = schedule.keyDates.length;
  const fromPlant = plantRows(schedule, view.computed.plant?.keyDates ?? []);
  const locked = editing?.kind === 'keyDate' && editing.at !== 'new' && fromPlant.has(editing.at);

  const open = (at: number | 'new') => {
    const base = at === 'new' ? blankKeyDate() : (schedule.keyDates[at] as KeyDate);
    setAttempted(false);
    setEditing({ kind: 'keyDate', at, form: keyDateToForm(base) });
    setEditorOpen(true);
  };
  const add = () => {
    if (count >= MAX_KEY_DATES) {
      setCapNotice(true);
      return;
    }
    setCapNotice(false);
    open('new');
  };
  const close = () => {
    setEditing(null);
    setEditorOpen(false);
  };

  const current = editing?.kind === 'keyDate' && editorOpen ? editing : null;
  const initial =
    current === null
      ? null
      : keyDateToForm(current.at === 'new' ? blankKeyDate() : (schedule.keyDates[current.at] as KeyDate));
  const checked = current === null ? null : keyDateErrors(current.form, current.at, schedule, stored);
  const errorCount = checked === null ? 0 : Object.keys(checked.errors).length;

  const apply = () => {
    if (current === null || checked === null) return;
    if (errorCount > 0) {
      setAttempted(true);
      return;
    }
    onChange({
      ...schedule,
      keyDates:
        current.at === 'new'
          ? [...schedule.keyDates, checked.keyDate]
          : schedule.keyDates.map((k, i) => (i === current.at ? checked.keyDate : k)),
    });
    close();
  };
  const remove = () => {
    if (current === null || current.at === 'new') return;
    onChange({ ...schedule, keyDates: schedule.keyDates.filter((_, i) => i !== current.at) });
    close();
  };

  const field = (name: keyof KeyDateForm & string, id: string) => ({
    id,
    value: current === null ? '' : current.form[name],
    onChange: (value: string) => {
      if (current !== null) setEditing({ ...current, form: { ...current.form, [name]: value } });
    },
    onBlur: () => undefined,
    error:
      current === null || initial === null || checked === null
        ? undefined
        : attempted || current.form[name] !== initial[name]
          ? checked.errors[name]
          : undefined,
  });

  const linked =
    current === null
      ? undefined
      : schedule.tasks.find((t) => taskKey(t.id) === taskKey(current.form.linkedTaskId));
  const live = (() => {
    if (current === null) return null;
    const considered = current.form.actualDate || current.form.plannedDate;
    if (considered === '') return { text: 'Sin fecha', status: 'Sin fecha' as const };
    if (linked?.plannedEnd == null)
      return { text: 'Sin actividad ligada', status: 'Sin actividad ligada' as const };
    const margin = daysBetween(linked.plannedEnd, considered);
    return {
      text: `Margen: ${considered} − ${linked.plannedEnd} = ${signed(margin)} días`,
      status: margin >= 0 ? ('En fecha' as const) : ('Choque' as const),
    };
  })();

  return (
    <section className="panel" aria-labelledby="h-fc">
      <div className="panel-h">
        <h2 id="h-fc">Fechas clave</h2>
        <div className="cr-right">
          <span className="meta">{`${String(count)} fechas clave · tope ${String(MAX_KEY_DATES)}`}</span>
          <AddRowButton label="Agregar fecha clave" onClick={add} />
        </div>
      </div>
      {capNotice ? (
        <div className="notice" style={{ marginBottom: 16 }} role="status">
          <Pill tone="warn">Tope</Pill>
          <p>
            El cronograma tiene {String(MAX_KEY_DATES)} fechas clave, el tope. Para agregar otra, quita una.
          </p>
        </div>
      ) : null}
      {count === 0 ? (
        <div className="empty" role="status">
          <p>Sin fechas clave todavía. Una fecha clave es un compromiso con fecha, ligado a una actividad.</p>
        </div>
      ) : (
        <div className="tablewrap">
          <table className="data stackable">
            <thead>
              <tr>
                <th>Fecha clave</th>
                <th className="r">Fecha plan</th>
                <th className="r">Real o confirmada</th>
                <th>Actividad ligada</th>
                <th className="r">Fin plan de la actividad</th>
                <th className="r">Margen (días)</th>
                <th>Estado</th>
                <th scope="col">
                  <span className="vh">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {schedule.keyDates.map((k, i) => {
                const c = computed.keyDates[i];
                const task = schedule.tasks.find(
                  (t) =>
                    k.linkedTaskId !== null &&
                    t.id.trim().toLowerCase() === k.linkedTaskId.trim().toLowerCase(),
                );
                return (
                  <tr key={`${k.name}-${String(i)}`}>
                    <td className="cut">
                      <button className="rowlink" type="button" onClick={() => open(i)}>
                        {k.name}
                      </button>
                      {fromPlant.has(i) ? (
                        <>
                          {' '}
                          <Pill tone="neutral">del Levantamiento</Pill>
                        </>
                      ) : null}
                      {c?.phaseName == null ? null : (
                        <small>{`${String(task?.phase ?? '')} · ${c.phaseName}`}</small>
                      )}
                    </td>
                    <td className="r l2" data-label="Fecha plan">
                      {k.plannedDate ?? <Dash label="Sin fecha" />}
                    </td>
                    <td className="r l2" data-label="Real o confirmada">
                      {k.actualDate ?? <Dash label="Sin fecha" />}
                    </td>
                    <td className="l2" data-label="Actividad ligada">
                      {task === undefined ? (
                        <Dash label="Sin actividad" />
                      ) : (
                        <>
                          <span className="mono">{task.id}</span> · {task.activity}
                        </>
                      )}
                    </td>
                    <td className="r l2" data-label="Fin plan de la actividad">
                      {c?.activityEnd ?? <Dash label="Sin fecha" />}
                    </td>
                    <td className="r l2" data-label="Margen (días)">
                      {c?.marginDays == null ? (
                        <Dash label="Sin margen" />
                      ) : (
                        <span className="cr-margin">{signed(c.marginDays)}</span>
                      )}
                    </td>
                    <td>{c === undefined ? null : <KeyDatePill status={c.status} />}</td>
                    <td className="r">
                      <RowActions what={`fecha clave ${k.name}`} onEdit={() => open(i)} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {count === 0 ? null : (
        <div className="add-row-foot">
          <AddRowButton label="Agregar fecha clave" onClick={add} />
        </div>
      )}

      {current !== null && checked !== null ? (
        <Dialog
          title={current.at === 'new' ? 'Agregar fecha clave' : 'Editar fecha clave'}
          className="cr-dlg"
          onClose={close}
          foot={
            <>
              <span className="left">
                {current.at === 'new' || locked ? null : (
                  <button className="btn danger" type="button" onClick={remove}>
                    Quitar fecha clave
                  </button>
                )}
              </span>
              <button className="btn" type="button" onClick={close}>
                Cerrar
              </button>
              <button className="btn primary" type="button" onClick={apply}>
                {current.at === 'new' ? 'Agregar fecha clave' : 'Aplicar a la fecha clave'}
              </button>
            </>
          }
        >
          {current.at === 'new' || initial === null ? null : <p className="sub">{initial.name}</p>}
          {attempted && errorCount > 0 ? (
            <div className="notice" style={{ marginBottom: 16 }} role="alert">
              <Pill tone="crit">
                {errorCount === 1 ? '1 dato no válido' : `${String(errorCount)} datos no válidos`}
              </Pill>
              <p>No se aplicó nada. Corrige los campos marcados.</p>
            </div>
          ) : null}
          <div className="form">
            {locked ? (
              <>
                <div className="field wide">
                  <span className="label-l">Fecha clave</span>
                  <span className="ro">{current.form.name}</span>
                  <span className="hint">
                    Viene del Levantamiento: el nombre y la fecha plan se corrigen en el{' '}
                    <a href={`#/p/${view.id}/levantamiento/fechas`}>Levantamiento</a>.
                  </span>
                </div>
                <div className="field">
                  <span className="label-l">Fecha plan</span>
                  <span className="ro">{current.form.plannedDate || 'Sin fecha'}</span>
                </div>
              </>
            ) : (
              <>
                <TextField {...field('name', 'k-n')} label="Fecha clave" wide />
                <TextField {...field('plannedDate', 'k-p')} label="Fecha plan" type="date" />
              </>
            )}
            <TextField {...field('actualDate', 'k-r')} label="Fecha real o confirmada" type="date" />
            <SelectField
              {...field('linkedTaskId', 'k-l')}
              label="Actividad ligada"
              empty="Ninguna"
              options={schedule.tasks.map((t) => ({ value: t.id, label: `${t.id} · ${t.activity}` }))}
            />
            <div className="field">
              <span className="label-l">Fin plan de la actividad</span>
              <span className="ro">{linked?.plannedEnd ?? 'Sin fecha'}</span>
            </div>
            {live === null ? null : (
              <div className="field wide">
                <div className="live" role="status">
                  {live.text === live.status ? null : <>{live.text} · </>}
                  <KeyDatePill status={live.status} />
                </div>
              </div>
            )}
          </div>
        </Dialog>
      ) : null}
    </section>
  );
}
