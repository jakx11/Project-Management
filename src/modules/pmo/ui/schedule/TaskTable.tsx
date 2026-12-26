import { RequiredNote } from '../../../../renderer/ui/fields';
import { Fragment, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Dialog } from '../../../../renderer/ui/Dialog';
import { Pill } from '../../../../renderer/ui/Pill';
import { insertTask, removeEffects, removeTask, replaceTask } from '../../schedule/edit';
import {
  descendantIndexes,
  indexOfId,
  levelsOf,
  MAX_LEVEL,
  nextChildId,
  nextMacroId,
} from '../../schedule/tree';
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
// T519) abre una fila nueva en blanco en la propia tabla, donde va a quedar: una tarea principal al final (en una
// planta, al final del paso activo) o una subtarea bajo la tarea activa (spec cambios-2-3); solo la actividad es obligatoria. Avisa del tope (CR-21), pide confirmar la primera tarea cuando hay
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

type Ask = { kind: 'first' } | { kind: 'parent' } | { kind: 'remove'; taskId: string } | null;

/** La fila nueva en blanco: dónde se inserta (posición en la lista) y lo escrito. */
interface Entry {
  at: number;
  /** En una planta, el paso donde entra. */
  step: number | null;
  /** La tarea de la que es subtarea; `null` en una principal. */
  parentId: string | null;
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
  onRemove,
  undo,
}: ViewProps) {
  const [ask, setAsk] = useState<Ask>(null);
  const [notice, setNotice] = useState<{ tag: string; text: string } | null>(null);
  const [chosen, setChosen] = useState('');
  const [attempted, setAttempted] = useState(false);
  const rowButtons = useRef(new Map<string, HTMLButtonElement>());
  const [entry, setEntry] = useState<Entry | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  // La tarea activa (la última en la que estuvo el foco o que se pulsó): «Agregar subtarea» la usa como padre.
  const [activeId, setActiveId] = useState<string | null>(null);
  const undoButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (focusTask !== null) rowButtons.current.get(focusTask.id)?.focus();
  }, [focusTask]);
  // La fila eliminada se lleva el foco: pasa a «Deshacer».
  const canUndo = undo !== null;
  useEffect(() => {
    if (canUndo) undoButton.current?.focus();
  }, [canUndo]);

  const count = schedule.tasks.length;
  const levels = levelsOf(schedule.tasks);
  const reference = referenceText(view);

  const open = (at: number | 'new') => {
    const form = taskToForm(
      at === 'new' ? blankTask(nextMacroId(schedule.tasks)) : (schedule.tasks[at] as Task),
    );
    setAttempted(false);
    setEditing({ kind: 'task', at, form });
    setEditorOpen(true);
  };
  /** Dónde va a quedar la próxima tarea de ese padre o paso, y su código. */
  const slotFor = (tasks: readonly Task[], parentId: string | null, step: number | null) => {
    if (parentId !== null) {
      const at = indexOfId(tasks, parentId);
      return { at: at + descendantIndexes(tasks, at).length + 1, id: nextChildId(tasks, parentId) };
    }
    return step === null
      ? { at: tasks.length, id: nextMacroId(tasks) }
      : { at: insertIndexFor(tasks, step), id: nextStepTaskId(tasks, step) };
  };
  /**
   * Abre la fila nueva en blanco donde va a quedar. En una planta entra en un paso: el pedido, el de la tarea activa
   * o el actual; una subtarea, en el de su tarea.
   */
  const startEntry = (parentId: string | null, wanted?: number) => {
    const from = parentId ?? activeId;
    const step = plant === null ? null : (wanted ?? (from === null ? null : stepOf(from)) ?? plant.current);
    const { at, id } = slotFor(schedule.tasks, parentId, step);
    const above = at === 0 ? undefined : schedule.tasks[at - 1];
    const parent = parentId === null ? undefined : schedule.tasks[indexOfId(schedule.tasks, parentId)];
    const phase = parent?.phase ?? (step === null ? (above?.phase ?? 2) : phaseNumberOfStep(step));
    plant?.reveal(step);
    setEntry({
      at,
      step,
      parentId,
      form: { ...taskToForm(blankTask(id)), phase: String(phase) },
      attempted: false,
    });
    setFocusTick((n) => n + 1);
    const where =
      parentId !== null
        ? `, subtarea de ${parentId}`
        : step !== null
          ? `, en el paso ${String(step)}`
          : ', al final';
    setAnnouncement(`Fila nueva en blanco: tarea ${id}${where}. Escriba la actividad.`);
  };
  const full = (): boolean => {
    const reached = count >= MAX_TASKS;
    setNotice(
      reached
        ? {
            tag: 'Tope',
            text: `El cronograma tiene ${String(MAX_TASKS)} tareas, el tope. Elimine una para agregar otra.`,
          }
        : null,
    );
    return reached;
  };
  const add = (step?: number) => {
    if (full()) return;
    if (count === 0 && reference !== null) setAsk({ kind: 'first' });
    else startEntry(null, step);
  };
  const addChild = (parentId: string) => {
    const at = indexOfId(schedule.tasks, parentId);
    const parent = schedule.tasks[at] as Task;
    if ((levels[at] as number) >= MAX_LEVEL) {
      setNotice({
        tag: 'Último nivel',
        text: `La tarea ${parent.id} está en el décimo nivel, el último que admite la app. Agregue la subtarea en un nivel superior.`,
      });
      return;
    }
    setActiveId(parent.id);
    startEntry(parent.id);
  };
  const addSubtask = () => {
    if (full()) return;
    if (activeId !== null && indexOfId(schedule.tasks, activeId) !== -1) addChild(activeId);
    else {
      setChosen('');
      setAsk({ kind: 'parent' });
    }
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
    const after = insertTask(schedule, task, entry.at);
    onChange(after);
    // Una principal nueva queda activa; al agregar una subtarea la activa sigue siendo su tarea.
    if (entry.parentId === null) setActiveId(task.id);
    setEntry(null);
    if (next && after.tasks.length < MAX_TASKS) {
      const { at, id } = slotFor(after.tasks, entry.parentId, entry.step);
      setEntry({
        ...entry,
        at,
        form: { ...taskToForm(blankTask(id)), phase: String(task.phase) },
        attempted: false,
      });
      setFocusTick((n) => n + 1);
      setAnnouncement(`Tarea ${task.id} agregada. Fila nueva en blanco: tarea ${id}.`);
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
    onChange(editing.at === 'new' ? insertTask(schedule, task) : replaceTask(schedule, editing.at, task));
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
            ? blankTask(nextMacroId(schedule.tasks))
            : (schedule.tasks[editingTask.at] as Task),
        );

  const taskRow = (t: Task, i: number) => {
    const c = computed.tasks[i];
    const level = levels[i] as number;
    const active = activeId !== null && taskKey(activeId) === taskKey(t.id);
    const classes = [focusTask?.id === t.id ? 'cr-hl' : '', active ? 'cr-active' : ''].join(' ').trim();
    const small = [t.front].filter((x): x is string => x !== null && x !== '');
    return (
      <tr
        key={`${t.id}-${String(i)}`}
        className={classes === '' ? undefined : classes}
        id={`fila-${t.id}`}
        aria-current={active ? 'true' : undefined}
        onFocus={() => setActiveId(t.id)}
        onClick={() => setActiveId(t.id)}
      >
        <td style={{ width: 52 }}>
          <span className="mono">{t.id}</span>
        </td>
        <td
          className="cut"
          style={level === 1 ? undefined : { paddingLeft: `${String(14 + (level - 1) * 18)}px` }}
        >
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
        <td className="r l2 nw" data-label="Inicio planificado">
          {t.plannedStart ?? <Dash label="Sin fecha" />}
        </td>
        <td className="r l2 nw" data-label="Fin planificado">
          {t.plannedEnd ?? <Dash label="Sin fecha" />}
        </td>
        <td className="l2" data-label="Responsable">
          {t.owner === null || t.owner === '' ? <Dash label="Sin responsable" /> : t.owner}
        </td>
        <td className="r l2" data-label="Dependencia">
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
        level={entry.parentId === null ? 1 : (levels[indexOfId(schedule.tasks, entry.parentId)] ?? 0) + 1}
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
            <span className="meta">{stepMeta(g.count, g.pct)}</span>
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
        </div>
      </div>
      {notice === null ? null : (
        <div className="notice" style={{ marginBottom: 16 }} role="status">
          <Pill tone="warn">{notice.tag}</Pill>
          <p>{notice.text}</p>
        </div>
      )}
      {undo === null ? null : (
        <div className="notice noprint" style={{ marginBottom: 16 }} role="status">
          <Pill tone="neutral">Aviso</Pill>
          <p>Tarea eliminada</p>
          <div className="act">
            <button className="btn" type="button" ref={undoButton} onClick={undo}>
              Deshacer
            </button>
          </div>
        </div>
      )}
      <div className="vh" role="status" data-testid="cr-announce">
        {announcement}
      </div>
      {count === 0 && entry === null ? (
        <div className="empty" role="status">
          <p>
            {loadActivities === null
              ? 'Sin tareas todavía. Agregue la primera tarea o importe el libro de cronograma (.xlsx) del proyecto.'
              : 'Sin tareas todavía. Cargue las actividades del protocolo, agregue una tarea o importe el libro de cronograma (.xlsx).'}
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
            En la fila nueva, Enter o Tab pasan a la celda siguiente, Enter en «% avance» la guarda y abre
            otra, Insertar agrega una tarea y Esc descarta. Solo la actividad es obligatoria.
          </p>
          <RequiredNote />
          <div className="tablewrap">
            <table className={plant === null ? 'data stackable' : 'data stackable cr-plant'}>
              <thead>
                <tr>
                  <th>ID</th>
                  <th className="req">Actividad</th>
                  <th className="r">Duración</th>
                  <th className="r">Inicio planificado</th>
                  <th className="r">Fin planificado</th>
                  <th>Responsable</th>
                  <th className="r">Dependencia</th>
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
      <div className="add-row-foot cr-add">
        <AddRowButton label="Agregar tarea" onClick={() => add()} />
        {count === 0 ? null : <AddRowButton label="Agregar subtarea" onClick={addSubtask} />}
      </div>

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
                  startEntry(null);
                }}
              >
                Agregar la primera tarea
              </button>
            </>
          }
        >
          <div id="dlg-c-d">
            <p className="sub" style={{ marginTop: 8 }}>
              Al agregar la primera tarea, los hitos y el avance se calcularán del cronograma. Lo capturado a
              mano queda como referencia y deja de contar.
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

      {ask?.kind === 'parent' ? (
        <Dialog
          title="¿A qué tarea desea agregar la subtarea?"
          onClose={() => setAsk(null)}
          foot={
            <>
              <button className="btn" type="button" onClick={() => setAsk(null)}>
                Cancelar
              </button>
              <button
                className="btn primary"
                type="button"
                disabled={chosen === ''}
                onClick={() => {
                  setAsk(null);
                  addChild(chosen);
                }}
              >
                Agregar subtarea
              </button>
            </>
          }
        >
          <div className="field">
            <label htmlFor="cr-parent">Tarea</label>
            <select
              className="input"
              id="cr-parent"
              value={chosen}
              onChange={(e) => setChosen(e.target.value)}
            >
              <option value="">Elija una tarea</option>
              {schedule.tasks.map((t) => (
                <option key={t.id} value={t.id}>{`${t.id} · ${t.activity}`}</option>
              ))}
            </select>
          </div>
        </Dialog>
      ) : null}

      {effects !== null && removed !== null && removing !== null ? (
        <Dialog
          title="¿Está seguro de que desea eliminar la tarea?"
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
                  onRemove(removeTask(schedule, removing));
                  setAsk(null);
                  close();
                }}
              >
                Eliminar tarea {removing}
              </button>
            </>
          }
        >
          <div id="dlg-q-d">
            <p className="sub" style={{ marginTop: 8 }}>
              <span className="mono">{removed.id}</span> · {removed.activity}. El cambio queda en el borrador
              hasta que guarde el cronograma.
            </p>
            {effects.subtasks.length === 0 ? null : (
              <p>
                {effects.subtasks.length === 1
                  ? 'También se eliminará su subtarea.'
                  : `También se eliminarán sus ${String(effects.subtasks.length)} subtareas.`}
              </p>
            )}
            {effects.isMilestone || effects.dependents.length > 0 || effects.keyDates.length > 0 ? (
              <dl className="res-list cr-effects">
                {effects.isMilestone ? (
                  <>
                    <dt>Hito</dt>
                    <dd>Deja de ser hito del proyecto.</dd>
                  </>
                ) : null}
                {effects.dependents.length > 0 ? (
                  <>
                    <dt>Dependencia</dt>
                    <dd>
                      {effects.dependents.map((d) => (
                        <span key={d.id} style={{ display: 'block' }}>
                          <span className="mono">{d.id}</span> · {d.activity}: su «Dependencia» queda vacía.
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
