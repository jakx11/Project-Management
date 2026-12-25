import { Fragment, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Dialog } from '../../../../renderer/ui/Dialog';
import { Pill } from '../../../../renderer/ui/Pill';
import { removeEffects, nextTaskId, removeTask } from '../../schedule/edit';
import { MAX_TASKS } from '../../schedule/validate';
import { insertIndexFor, nextStepTaskId, stepGroups, type StepGroup } from '../../schedule/groups';
import { phaseNumberOfStep, stepOf } from '../../schedule/steps';
import type { Task } from '../../schedule/types';
import { PHASE_NAMES, roundPct, taskKey } from '../../schedule/compute';
import { Dash, MilestoneMark, stepMeta, TaskPill } from './parts';
import { taskErrors, TaskEditor } from './TaskEditor';
import { blankTask, taskToForm, type TaskForm } from './task-form';
import { TaskEntryRow } from './TaskEntryRow';
import type { ViewProps } from './ScheduleTab';
import { AddRowButton, RowActions } from '../../../../renderer/ui/row-kit';

// Tabla de tareas (boceto 01–08). Las tareas ya creadas se editan con el lápiz, en su diálogo (D-4). Agregar (CA-09,
// T519) abre una fila nueva en blanco en la propia tabla, debajo de la fila activa, con el ID siguiente y la fase de la
// fila de arriba; solo la actividad es obligatoria. Avisa del tope (CR-21), pide confirmar la primera tarea cuando hay
// valores de referencia (CR-19) y Quitar nombra lo afectado antes de confirmar (CR-24).

/** «3 hitos (H-01 a H-03) y 40 % de avance»: lo que se conserva como referencia, o `null` si no hay nada. */
export function referenceText(view: ViewProps['view']): string | null {
  const ms = view.milestones;
  const parts: string[] = [];
  if (ms.length > 0) {
    const first = ms[0]?.milestoneId ?? '';
    const last = ms[ms.length - 1]?.milestoneId ?? '';
    parts.push(
      `${String(ms.length)} ${ms.length === 1 ? 'hito' : 'hitos'} (${ms.length === 1 ? first : `${first} a ${last}`})`,
    );
  }
  const pct = view.general.scheduleProgressPct;
  if (pct !== null) parts.push(`${pct.toLocaleString('es-ES', { maximumFractionDigits: 2 })} % de avance`);
  return parts.length === 0 ? null : parts.join(' y ');
}

type Ask = { kind: 'first' } | { kind: 'remove'; taskId: string } | null;

/** La fila nueva en blanco: dónde se inserta (posición en la lista) y lo escrito. */
interface Entry {
  at: number;
  /** En una planta, el paso donde entra. */
  step: number | null;
  form: TaskForm;
  /** Ya se intentó guardar: se muestran todos los errores. */
  attempted: boolean;
}

/** ¿Hay algo escrito además de lo propuesto (ID y fase)? */
const isBlank = (f: TaskForm): boolean =>
  f.activity.trim() === '' &&
  f.owner === '' &&
  f.dependsOn === '' &&
  f.durationDays === '' &&
  f.progressPct === '' &&
  f.plannedStart === '' &&
  f.plannedEnd === '';

export function TaskTable({
  schedule,
  computed,
  cutoff,
  stored,
  view,
  onChange,
  editing,
  setEditing,
  editorOpen,
  setEditorOpen,
  focusTask,
  plant,
  loadActivities,
}: ViewProps) {
  const [ask, setAsk] = useState<Ask>(null);
  const [capNotice, setCapNotice] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const rowButtons = useRef(new Map<string, HTMLButtonElement>());
  const [entry, setEntry] = useState<Entry | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  // La fila donde se está (la última en la que estuvo el foco): la tarea nueva se inserta debajo de ella.
  const activeId = useRef<string | null>(null);

  useEffect(() => {
    if (focusTask !== null) rowButtons.current.get(focusTask.id)?.focus();
  }, [focusTask]);

  const count = schedule.tasks.length;
  const reference = referenceText(view);

  const open = (at: number | 'new') => {
    const form = taskToForm(
      at === 'new' ? blankTask(nextTaskId(schedule.tasks)) : (schedule.tasks[at] as Task),
    );
    setAttempted(false);
    setEditing({ kind: 'task', at, form });
    setEditorOpen(true);
  };
  /**
   * Abre la fila nueva en blanco debajo de `afterId` (por omisión, la fila activa; sin ella, al final). En una planta
   * entra en un paso: el pedido, el de esa fila o el actual.
   */
  const startEntry = (afterId: string | null = activeId.current, wanted?: number) => {
    const found = afterId === null ? -1 : schedule.tasks.findIndex((t) => t.id === afterId);
    const step =
      plant === null ? null : (wanted ?? (found === -1 ? null : stepOf(afterId ?? '')) ?? plant.current);
    const inPlace = found !== -1 && (step === null || stepOf(afterId ?? '') === step);
    const at = inPlace
      ? found + 1
      : step === null
        ? schedule.tasks.length
        : insertIndexFor(schedule.tasks, step);
    const above = at === 0 ? undefined : schedule.tasks[at - 1];
    const id = step === null ? nextTaskId(schedule.tasks) : nextStepTaskId(schedule.tasks, step);
    const phase = step === null ? (above?.phase ?? 2) : phaseNumberOfStep(step);
    plant?.reveal(step);
    setEntry({ at, step, form: { ...taskToForm(blankTask(id)), phase: String(phase) }, attempted: false });
    setFocusTick((n) => n + 1);
    const where =
      step !== null
        ? `, en el paso ${String(step)}`
        : above === undefined
          ? ''
          : `, debajo de la tarea ${above.id}`;
    setAnnouncement(`Fila nueva en blanco: tarea ${id}${where}. Escribe la actividad.`);
  };
  const add = (step?: number) => {
    if (count >= MAX_TASKS) {
      setCapNotice(true);
      return;
    }
    setCapNotice(false);
    if (count === 0 && reference !== null) setAsk({ kind: 'first' });
    else if (step === undefined) startEntry();
    else startEntry(null, step);
  };
  const entryResult = entry === null ? null : taskErrors(entry.form, 'new', schedule, stored);
  // La actividad vacía solo se marca al intentar guardar; lo demás (fechas, números, ciclos) se dice al escribirlo.
  const entryErrors =
    entry === null || entryResult === null
      ? {}
      : Object.fromEntries(
          Object.entries(entryResult.errors).filter(([field]) => entry.attempted || field !== 'activity'),
        );
  const commitEntry = (next: boolean) => {
    if (entry === null || entryResult === null) return;
    if (Object.keys(entryResult.errors).length > 0) {
      setEntry({ ...entry, attempted: true });
      return;
    }
    const task = entryResult.task;
    const tasks = [...schedule.tasks.slice(0, entry.at), task, ...schedule.tasks.slice(entry.at)];
    onChange({ ...schedule, tasks });
    activeId.current = task.id;
    setEntry(null);
    if (next && tasks.length < MAX_TASKS) {
      const id = entry.step === null ? nextTaskId(tasks) : nextStepTaskId(tasks, entry.step);
      setEntry({
        at: entry.at + 1,
        step: entry.step,
        form: { ...taskToForm(blankTask(id)), phase: String(task.phase) },
        attempted: false,
      });
      setFocusTick((n) => n + 1);
      setAnnouncement(
        `Tarea ${task.id} agregada. Fila nueva en blanco: tarea ${id}, debajo de la tarea ${task.id}.`,
      );
    } else {
      setAnnouncement(`Tarea ${task.id} agregada.`);
    }
  };
  const cancelEntry = () => {
    const above = entry === null || entry.at === 0 ? undefined : schedule.tasks[entry.at - 1];
    setEntry(null);
    setAnnouncement('Fila nueva descartada.');
    (above === undefined ? undefined : rowButtons.current.get(above.id))?.focus();
  };
  // El foco salió de la fila nueva: con la actividad escrita se guarda (si es válida); en blanco, se descarta.
  const leaveEntry = () => {
    if (entry === null || entryResult === null) return;
    if (isBlank(entry.form)) setEntry(null);
    else if (Object.keys(entryResult.errors).length === 0) commitEntry(false);
    else setEntry({ ...entry, attempted: true });
  };
  const onTableKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'Insert' || !(e.target instanceof Element) || e.target.closest('table') === null) return;
    e.preventDefault();
    if (entry !== null) return;
    add();
  };
  const close = () => {
    setEditing(null);
    setEditorOpen(false);
  };

  const apply = (task: Task) => {
    if (editing === null || editing.kind !== 'task') return;
    const { errors } = taskErrors(editing.form, editing.at, schedule, stored);
    if (Object.keys(errors).length > 0) {
      setAttempted(true);
      return;
    }
    const tasks =
      editing.at === 'new'
        ? [...schedule.tasks, task]
        : schedule.tasks.map((t, i) => (i === editing.at ? task : t));
    // Cambiar el ID de una tarea no deja colgada ninguna dependencia ni fecha clave: se actualizan con él.
    const before = editing.at === 'new' ? undefined : schedule.tasks[editing.at];
    const renamed = before !== undefined && taskKey(before.id) !== taskKey(task.id);
    const follow = (ref: string | null): string | null =>
      renamed && ref !== null && before !== undefined && taskKey(ref) === taskKey(before.id) ? task.id : ref;
    onChange({
      ...schedule,
      tasks: renamed ? tasks.map((t) => ({ ...t, dependsOn: follow(t.dependsOn) })) : tasks,
      keyDates: renamed
        ? schedule.keyDates.map((k) => ({ ...k, linkedTaskId: follow(k.linkedTaskId) }))
        : schedule.keyDates,
    });
    close();
  };

  const removing = ask?.kind === 'remove' ? ask.taskId : null;
  const effects = removing === null ? null : removeEffects(schedule, removing);
  const removed = removing === null ? null : (schedule.tasks.find((t) => t.id === removing) ?? null);

  const editingTask = editing?.kind === 'task' && editorOpen ? editing : null;
  const initial =
    editingTask === null
      ? null
      : taskToForm(
          editingTask.at === 'new'
            ? blankTask(nextTaskId(schedule.tasks))
            : (schedule.tasks[editingTask.at] as Task),
        );

  const taskRow = (t: Task, i: number) => {
    const c = computed.tasks[i];
    const small = [t.front].filter((x): x is string => x !== null && x !== '');
    return (
      <tr
        key={`${t.id}-${String(i)}`}
        className={focusTask?.id === t.id ? 'cr-hl' : undefined}
        id={`fila-${t.id}`}
        onFocus={() => {
          activeId.current = t.id;
        }}
      >
        <td style={{ width: 52 }}>
          <span className="mono">{t.id}</span>
        </td>
        <td className="cut">
          <button
            className="rowlink"
            type="button"
            ref={(el) => {
              if (el === null) rowButtons.current.delete(t.id);
              else rowButtons.current.set(t.id, el);
            }}
            onClick={() => open(i)}
          >
            {t.activity}
          </button>
          <small>
            {t.isMilestone ? <MilestoneMark /> : null}
            {t.isMilestone && small.length > 0 ? ' · ' : null}
            {small.join(' · ')}
          </small>
        </td>
        <td className="r l2 nw" data-label="Duración">
          {t.durationDays === null ? <Dash label="Sin duración" /> : String(t.durationDays)}
        </td>
        <td className="r l2 nw" data-label="Inicio plan">
          {t.plannedStart ?? <Dash label="Sin fecha" />}
        </td>
        <td className="r l2 nw" data-label="Fin plan">
          {t.plannedEnd ?? <Dash label="Sin fecha" />}
        </td>
        <td className="l2" data-label="Responsable">
          {t.owner === null || t.owner === '' ? <Dash label="Sin responsable" /> : t.owner}
        </td>
        <td className="r l2" data-label="Depende de">
          {t.dependsOn === null ? (
            <Dash label="Sin dependencia" />
          ) : (
            <span className="mono">{t.dependsOn}</span>
          )}
        </td>
        <td className="r l2 nw" data-label="% avance">
          {t.progressPct === null ? (
            <>
              <Dash />
              {c !== undefined && c.effectivePct === 100 ? (
                <span className="cr-eff">100 % por fin real</span>
              ) : null}
            </>
          ) : (
            `${String(roundPct(t.progressPct))} %`
          )}
        </td>
        <td className="l2" data-label="Fase">
          {`${String(t.phase)} · ${PHASE_NAMES[t.phase]}`}
        </td>
        <td>{c === undefined ? null : <TaskPill status={c.status} />}</td>
        <td className="r">
          <RowActions
            what={`tarea ${t.id}`}
            onEdit={() => open(i)}
            onRemove={() => setAsk({ kind: 'remove', taskId: t.id })}
          />
        </td>
      </tr>
    );
  };
  const entryRow = () =>
    entry === null ? null : (
      <TaskEntryRow
        key="fila-nueva"
        form={entry.form}
        errors={entryErrors}
        tasks={schedule.tasks}
        focusTick={focusTick}
        onChange={(form) => setEntry({ ...entry, form })}
        onCommit={commitEntry}
        onCancel={cancelEntry}
        onLeave={leaveEntry}
      />
    );

  const groupRows = (g: StepGroup) => {
    const here = entry !== null && entry.step === g.step;
    // Con la fila nueva abierta el paso no se pliega: oculta, «Insertar» dejaría de responder sin verse por qué.
    const open = here || plant?.isOpen(g.step) === true;
    return (
      <tbody key={g.title}>
        <tr className="cr-step">
          <th colSpan={11} scope="rowgroup">
            <button type="button" aria-expanded={open} onClick={() => plant?.toggle(g.step)}>
              <span aria-hidden="true">{open ? '▾' : '▸'}</span>
              {g.title}
            </button>
            <span className="meta">{stepMeta(g.indexes.length, g.pct)}</span>
          </th>
        </tr>
        {open ? (
          <>
            {g.indexes.map((i) => (
              <Fragment key={`${String(schedule.tasks[i]?.id)}-${String(i)}`}>
                {here && entry.at === i ? entryRow() : null}
                {taskRow(schedule.tasks[i] as Task, i)}
              </Fragment>
            ))}
            {here && !g.indexes.includes(entry.at) ? entryRow() : null}
            {g.step === null ? null : (
              <tr className="cr-step-add">
                <td colSpan={11}>
                  <AddRowButton
                    label={`Agregar tarea al paso ${String(g.step)}`}
                    onClick={() => add(g.step as number)}
                  />
                </td>
              </tr>
            )}
          </>
        ) : null}
      </tbody>
    );
  };

  return (
    <section className="panel" aria-labelledby="h-tareas" onKeyDown={onTableKeyDown}>
      <div className="panel-h">
        <h2 id="h-tareas">Tareas</h2>
        <div className="cr-right">
          <span className="meta">{`${String(count)} tareas · tope ${String(MAX_TASKS)}`}</span>
          <AddRowButton label="Agregar tarea" onClick={() => add()} />
        </div>
      </div>
      {capNotice ? (
        <div className="notice" style={{ marginBottom: 16 }} role="status">
          <Pill tone="warn">Tope</Pill>
          <p>El cronograma tiene {String(MAX_TASKS)} tareas, el tope. Para agregar otra, quita una.</p>
        </div>
      ) : null}
      <div className="vh" role="status" data-testid="cr-announce">
        {announcement}
      </div>
      {count === 0 && entry === null ? (
        <div className="empty" role="status">
          <p>
            {loadActivities === null
              ? 'Sin tareas todavía. Agrega la primera tarea o importa el libro de cronograma (.xlsx) del proyecto.'
              : 'Sin tareas todavía. Carga las actividades del protocolo, agrega una tarea o importa el libro de cronograma (.xlsx).'}
          </p>
          {loadActivities === null ? null : (
            <button className="btn primary" type="button" onClick={loadActivities.run}>
              Cargar las {String(loadActivities.count)} actividades
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="hint cr-entry-hint">
            Para agregar una tarea escribe en la fila nueva: Enter o Tab pasan a la celda siguiente, Enter en
            «% avance» la guarda y abre otra, Insertar agrega una fila debajo de la activa y Esc la descarta.
            Solo la actividad es obligatoria.
          </p>
          <div className="tablewrap">
            <table className={plant === null ? 'data stackable' : 'data stackable cr-plant'}>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Actividad</th>
                  <th className="r">Duración</th>
                  <th className="r">Inicio plan</th>
                  <th className="r">Fin plan</th>
                  <th>Responsable</th>
                  <th className="r">Depende de</th>
                  <th className="r">% avance</th>
                  <th>Fase</th>
                  <th>Estado</th>
                  <th scope="col">
                    <span className="vh">Acciones</span>
                  </th>
                </tr>
              </thead>
              {plant === null ? (
                <tbody>
                  {schedule.tasks.map((t, i) => (
                    <Fragment key={`${t.id}-${String(i)}`}>
                      {entry !== null && entry.at === i ? entryRow() : null}
                      {taskRow(t, i)}
                    </Fragment>
                  ))}
                  {entry !== null && entry.at >= schedule.tasks.length ? entryRow() : null}
                </tbody>
              ) : (
                stepGroups(schedule.tasks, plant.names).map(groupRows)
              )}
            </table>
          </div>
        </>
      )}
      {count === 0 ? null : (
        <div className="add-row-foot">
          <AddRowButton label="Agregar tarea" onClick={() => add()} />
        </div>
      )}

      {ask?.kind === 'first' && reference !== null ? (
        <Dialog
          title="¿Agregar la primera tarea?"
          describedBy="dlg-c-d"
          onClose={() => setAsk(null)}
          foot={
            <>
              <button className="btn" type="button" onClick={() => setAsk(null)}>
                Cancelar
              </button>
              <button
                className="btn primary"
                type="button"
                onClick={() => {
                  setAsk(null);
                  startEntry();
                }}
              >
                Agregar la primera tarea
              </button>
            </>
          }
        >
          <div id="dlg-c-d">
            <p className="sub" style={{ marginTop: 8 }}>
              Este proyecto tiene hitos o % de avance capturados a mano. Al agregar la primera tarea, los
              hitos y el avance pasarán a calcularse del cronograma. Lo capturado se conserva como «Referencia
              (capturado a mano)» y deja de contar.
            </p>
            <dl className="res-list">
              <dt>Se conserva como referencia</dt>
              <dd>{reference}</dd>
            </dl>
          </div>
        </Dialog>
      ) : null}

      {editingTask !== null && initial !== null ? (
        <TaskEditor
          at={editingTask.at}
          form={editingTask.form}
          initial={initial}
          schedule={schedule}
          stored={stored}
          cutoff={cutoff}
          baselineVersion={schedule.baseline?.version ?? null}
          attempted={attempted}
          onChange={(form) => setEditing({ ...editingTask, form })}
          onBlur={() => undefined}
          onApply={apply}
          onRemove={(taskId) => setAsk({ kind: 'remove', taskId })}
          onClose={close}
        />
      ) : null}

      {effects !== null && removed !== null && removing !== null ? (
        <Dialog
          title={`¿Quitar la tarea ${removing}?`}
          describedBy="dlg-q-d"
          onClose={() => setAsk(null)}
          foot={
            <>
              <button className="btn" type="button" onClick={() => setAsk(null)}>
                Cancelar
              </button>
              <button
                className="btn danger"
                type="button"
                onClick={() => {
                  onChange(removeTask(schedule, removing));
                  setAsk(null);
                  close();
                }}
              >
                Quitar tarea {removing}
              </button>
            </>
          }
        >
          <div id="dlg-q-d">
            <p className="sub" style={{ marginTop: 8 }}>
              {removed.activity} · El cambio queda en el borrador hasta que guardes el cronograma.
            </p>
            {effects.isMilestone || effects.dependents.length > 0 || effects.keyDates.length > 0 ? (
              <dl className="res-list cr-effects">
                {effects.isMilestone ? (
                  <>
                    <dt>Es hito</dt>
                    <dd>Deja de ser hito del proyecto.</dd>
                  </>
                ) : null}
                {effects.dependents.length > 0 ? (
                  <>
                    <dt>Depende de ella</dt>
                    <dd>
                      {effects.dependents.map((d) => (
                        <span key={d.id} style={{ display: 'block' }}>
                          <span className="mono">{d.id}</span> · {d.activity}: su «Depende de» queda vacío.
                        </span>
                      ))}
                    </dd>
                  </>
                ) : null}
                {effects.keyDates.length > 0 ? (
                  <>
                    <dt>Fecha clave ligada</dt>
                    <dd>
                      {effects.keyDates.map((k) => (
                        <span key={k.name} style={{ display: 'block' }}>
                          {k.name}: queda sin actividad ligada.
                        </span>
                      ))}
                    </dd>
                  </>
                ) : null}
              </dl>
            ) : null}
          </div>
        </Dialog>
      ) : null}
    </section>
  );
}
