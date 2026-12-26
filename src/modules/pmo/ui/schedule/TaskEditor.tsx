import { useMemo } from 'react';
import { Dialog } from '../../../../renderer/ui/Dialog';
import { StateIcon } from '../../../../renderer/ui/icons';
import { PHASE_NAMES, effectivePctOf, OWNERS, statusAt, taskKey, weightOf } from '../../schedule/compute';
import { PHASE_NUMBERS, type ScheduleData, type Task } from '../../schedule/types';
import { scheduleIssues } from '../../schedule/validate';
import { replaceTask } from '../../schedule/edit';
import { descendantIndexes, indexOfId, leafFlags, levelsOf, MAX_LEVEL } from '../../schedule/tree';
import { filterName } from '../../../../renderer/ui/input-filters';
import {
  NumberField,
  SelectField,
  TextAreaField,
  TextField,
  RequiredNote,
} from '../../../../renderer/ui/fields';
import { Pill } from '../../../../renderer/ui/Pill';
import { TASK_TONE } from './parts';
import { formToTask, type TaskForm } from './task-form';

// Editor de una tarea (boceto 02, 03 y 04): diálogo ancho con validación en vivo. Lo escrito va al borrador de la
// pestaña (`form`); «Aplicar» pasa la tarea al cronograma del borrador y solo se puede si no hay errores (CR-21, CR-22).

const FIELD_LABELS: Record<string, string> = {
  durationDays: 'Duración',
  progressPct: '% avance',
};

/** Errores de la fila por campo, con la misma redacción que el servicio (`Tarea 7 · Fin planificado: …`). */
export function taskErrors(
  form: TaskForm,
  at: number | 'new',
  schedule: ScheduleData,
  stored: ScheduleData,
): { task: Task; errors: Record<string, string> } {
  const index = at === 'new' ? schedule.tasks.length : at;
  const base = at === 'new' ? undefined : schedule.tasks[index];
  const { task, parseErrors } = formToTask(form, base ?? emptyBase());
  const tasks =
    at === 'new' ? [...schedule.tasks, task] : schedule.tasks.map((t, i) => (i === index ? task : t));
  const errors: Record<string, string> = {};
  const prefix = `schedule.tasks[${String(index)}].`;
  for (const issue of scheduleIssues({ ...schedule, tasks }, stored)) {
    if (issue.path.startsWith(prefix)) errors[issue.path.slice(prefix.length)] ??= issue.message;
  }
  const id = task.id === '' ? `Tarea de la fila ${String(index + 1)}` : `Tarea ${task.id}`;
  // El servicio marca el ID repetido en la segunda tarea; en el editor se marca en la que se está escribiendo.
  const taken =
    task.id !== '' && schedule.tasks.some((t, i) => i !== index && taskKey(t.id) === taskKey(task.id));
  if (taken && errors.id === undefined) errors.id = `${id} · ID: el ID ${task.id} ya está en otra tarea.`;
  // Cambiar el código mueve toda la rama: no puede chocar con otra tarea ni pasar del último nivel.
  if (
    base !== undefined &&
    task.id !== '' &&
    errors.id === undefined &&
    taskKey(base.id) !== taskKey(task.id)
  ) {
    const next = replaceTask(schedule, index, task);
    const at = indexOfId(next.tasks, task.id);
    const branch = [at, ...descendantIndexes(next.tasks, at)];
    const levels = levelsOf(next.tasks);
    const repeated = branch
      .map((i) => next.tasks[i] as Task)
      .find((t) => next.tasks.filter((o) => taskKey(o.id) === taskKey(t.id)).length > 1);
    if (repeated !== undefined) errors.id = `${id} · ID: el ID ${repeated.id} ya está en otra tarea.`;
    else if (branch.some((i) => (levels[i] as number) > MAX_LEVEL))
      errors.id = `${id} · ID: la tarea o sus subtareas pasarían del décimo nivel.`;
  }
  for (const [field, text] of Object.entries(parseErrors)) {
    errors[field] = `${id} · ${FIELD_LABELS[field] ?? field}: ${text}`;
  }
  return { task, errors };
}

const emptyBase = (): Task => ({
  id: '',
  phase: 1,
  activity: '',
  owner: null,
  front: null,
  isMilestone: false,
  dependsOn: null,
  durationDays: null,
  plannedStart: null,
  plannedEnd: null,
  actualStart: null,
  actualEnd: null,
  baselineStart: null,
  baselineEnd: null,
  progressPct: null,
  notes: null,
  acceptanceCriteria: null,
});

export function TaskEditor({
  at,
  form,
  initial,
  schedule,
  stored,
  cutoff,
  baselineVersion,
  attempted,
  onChange,
  onBlur,
  onApply,
  onRemove,
  onClose,
}: {
  at: number | 'new';
  form: TaskForm;
  /** El formulario al abrir: un campo sin tocar no muestra error hasta intentar aplicar. */
  initial: TaskForm;
  schedule: ScheduleData;
  stored: ScheduleData;
  cutoff: string;
  baselineVersion: string | null;
  /** Ya se intentó aplicar: se muestran los errores aunque el campo no se haya tocado. */
  attempted: boolean;
  onChange: (form: TaskForm) => void;
  onBlur: () => void;
  onApply: (task: Task) => void;
  onRemove: (taskId: string) => void;
  onClose: () => void;
}) {
  const isNew = at === 'new';
  const original = isNew ? undefined : schedule.tasks[at];
  const { task, errors } = useMemo(
    () => taskErrors(form, at, schedule, stored),
    [form, at, schedule, stored],
  );
  const errorCount = Object.keys(errors).length;
  const isParent = !isNew && leafFlags(schedule.tasks)[at] === false;
  const rolled = isParent ? { disabled: true, hint: 'Se calcula de las subtareas.' } : {};
  const shown = (field: keyof TaskForm & string): string | undefined =>
    attempted || form[field] !== initial[field] ? errors[field] : undefined;
  const set =
    (field: keyof TaskForm) =>
    (value: string): void =>
      onChange({ ...form, [field]: value });
  const text = (field: keyof TaskForm & string, id: string) => ({
    id,
    value: form[field] as string,
    onChange: set(field),
    onBlur,
    error: shown(field),
  });
  const id = form.id.trim();
  const live = statusAt(
    {
      plannedStart: task.plannedStart,
      plannedEnd: task.plannedEnd,
      actualStart: task.actualStart,
      effectivePct: effectivePctOf(task),
    },
    cutoff,
  );
  const others = schedule.tasks.filter((t, i) => i !== at && t.id.trim() !== '');
  const depOptions = [
    ...others.map((t) => ({ value: t.id, label: `${t.id} · ${t.activity}` })),
    ...(form.dependsOn !== '' && !others.some((t) => t.id === form.dependsOn)
      ? [{ value: form.dependsOn, label: form.dependsOn }]
      : []),
  ];
  const baseText =
    original?.baselineStart != null && original.baselineEnd != null
      ? `${baselineVersion ?? 'Línea base'}: ${original.baselineStart} → ${original.baselineEnd}`
      : isNew
        ? 'Sin fechas de línea base: la tarea se agrega después de fijar la línea base.'
        : 'Sin fechas de línea base.';

  return (
    <Dialog
      title={isNew ? 'Agregar tarea' : `Editar tarea ${original?.id ?? id}`}
      className="cr-dlg"
      onClose={onClose}
      foot={
        <>
          <span className="left">
            {isNew ? null : (
              <button className="btn danger" type="button" onClick={() => onRemove(original?.id ?? id)}>
                Eliminar tarea {original?.id ?? id}
              </button>
            )}
          </span>
          <button className="btn" type="button" onClick={onClose}>
            Cerrar
          </button>
          <button className="btn primary" type="button" onClick={() => onApply(task)}>
            {isNew ? `Agregar tarea ${id}`.trim() : `Aplicar a la tarea ${original?.id ?? id}`}
          </button>
        </>
      }
    >
      {isNew || original === undefined ? null : <p className="sub">{original.activity}</p>}
      {attempted && errorCount > 0 ? (
        <div className="notice" style={{ marginBottom: 16 }} role="alert">
          <Pill tone="crit">
            {errorCount === 1 ? '1 dato no válido' : `${String(errorCount)} datos no válidos`}
          </Pill>
          <p>No se aplicó nada. Corrija los campos marcados.</p>
        </div>
      ) : null}
      <RequiredNote />
      <div className="form">
        <p className="grp">Tarea</p>
        <TextField
          {...text('id', 'e-id')}
          label="ID"
          required
          {...(isNew ? { hint: 'Siguiente libre. Puede escribir otro, sin repetir.' } : {})}
        />
        <SelectField
          {...text('phase', 'e-fase')}
          label="Fase"
          options={PHASE_NUMBERS.map((n) => ({
            value: String(n),
            label: `${String(n)} · ${PHASE_NAMES[n]}`,
          }))}
        />
        <TextField {...text('activity', 'e-act')} label="Actividad" required wide />
        <OwnerField {...text('owner', 'e-resp')} />
        <TextField {...text('front', 'e-frente')} label="Frente" />
        <fieldset className="cr-yn field">
          <legend>Hito</legend>
          <label>
            <input
              type="radio"
              name="e-hito"
              checked={form.isMilestone}
              onChange={() => onChange({ ...form, isMilestone: true })}
            />{' '}
            Sí
          </label>
          <label>
            <input
              type="radio"
              name="e-hito"
              checked={!form.isMilestone}
              onChange={() => onChange({ ...form, isMilestone: false })}
            />{' '}
            No
          </label>
        </fieldset>
        <SelectField
          {...text('dependsOn', 'e-dep')}
          label="Dependencia"
          options={depOptions}
          empty="Ninguna"
        />
        <p className="grp">Fechas y avance</p>
        <NumberField {...text('durationDays', 'e-dur')} {...rolled} label="Duración" unit="días" />
        <NumberField {...text('progressPct', 'e-pct')} {...rolled} label="% avance" unit="%" />
        <TextField {...text('plannedStart', 'e-ip')} {...rolled} label="Inicio planificado" type="date" />
        <TextField {...text('plannedEnd', 'e-fp')} {...rolled} label="Fin planificado" type="date" />
        <TextField {...text('actualStart', 'e-ir')} {...rolled} label="Inicio real" type="date" />
        <TextField {...text('actualEnd', 'e-fr')} {...rolled} label="Fin real" type="date" />
        <div className="field wide">
          <span className="label-l">Línea base (solo lectura)</span>
          <span className="ro">{baseText}</span>
        </div>
        <p className="grp">Notas</p>
        <TextAreaField {...text('notes', 'e-notas')} label="Notas" wide />
        {form.isMilestone ? (
          <TextAreaField {...text('acceptanceCriteria', 'e-crit')} label="Criterio de aceptación" wide />
        ) : null}
        <div className="field wide">
          <div className="live" role="status">
            Con la fecha de corte {cutoff}:{' '}
            <Pill tone={TASK_TONE[live][0]} icon={TASK_TONE[live][1]}>
              {live}
            </Pill>{' '}
            · peso {weightOf(task)} · avance efectivo {effectiveText(task)} %.
          </div>
        </div>
      </div>
    </Dialog>
  );
}

const effectiveText = (t: Task): string => String(Math.round(effectivePctOf(t)));

function OwnerField(props: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  error?: string | undefined;
}) {
  const list = `${props.id}-lista`;
  return (
    <div className="field">
      <label htmlFor={props.id}>Responsable</label>
      <input
        className="input"
        id={props.id}
        list={list}
        value={props.value}
        onChange={(e) => props.onChange(filterName(e.target.value))}
        onBlur={props.onBlur}
        autoComplete="off"
        aria-invalid={props.error ? true : undefined}
        aria-describedby={props.error ? `e-${props.id}` : `h-${props.id}`}
      />
      <datalist id={list}>
        {OWNERS.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
      {props.error ? (
        <span className="err" id={`e-${props.id}`}>
          <StateIcon glyph="crit" />
          {props.error}
        </span>
      ) : (
        <span className="hint" id={`h-${props.id}`}>
          Elija uno de la lista o escriba otro.
        </span>
      )}
    </div>
  );
}
