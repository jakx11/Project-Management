import { useEffect, useMemo, useRef, useState } from 'react';
import type { ScheduleTemplate } from '../../../../shared/plant/schedule-template';
import type { Client, ProjectView } from '../../../../renderer/api';
import { Pill } from '../../../../renderer/ui/Pill';
import { fixBaseline, openSchedule } from '../../schedule/edit';
import { computeSchedule, cutoffOf, roundPct, type ScheduleComputed } from '../../schedule/compute';
import type { ScheduleData } from '../../schedule/types';
import { stepGroups } from '../../schedule/groups';
import { normalizeSchedule } from '../../schedule/tree';
import { fillDates, loadTemplate, stepOf } from '../../schedule/template';
import { digest as scheduleDigest } from '../../schedule/vigentes';
import { usePlantSteps, type PlantSteps } from './plant-steps';
import { scheduleIssues } from '../../schedule/validate';
import { SaveBar } from '../../../../renderer/ui/fields';
import { SAVE_FAILED } from '../section-kit';
import { useDraft } from '../../../../renderer/ui/useDraft';
import {
  countScheduleChanges,
  draftOf,
  issuesToErrors,
  scheduleOf,
  type Editing,
  type ScheduleDraft,
  type ScheduleErrors,
} from './schedule-state';
import { BaselineDialog } from './BaselineDialog';
import { Gantt } from './Gantt';
import { ExcelNotice, ExportExcelButton, useScheduleExcel } from './ScheduleExcel';
import { ImportButton, useScheduleImport } from './ScheduleImport';
import { KeyDates } from './KeyDates';
import { ScheduleSummary } from './ScheduleSummary';
import { PrintHeader, PrintNotice, PrintTable, useSchedulePdf } from './SchedulePrint';
import { ReportButton } from '../../../../renderer/ui/ReportButton';
import { TaskTable } from './TaskTable';
import './schedule.css';

// Pestaña Cronograma (boceto pmo-cronograma 01–14, T332). Armazón: barra de vistas, fecha de corte, borrador por
// campo (principio 20) y el guardado del cronograma entero. Las vistas (Tabla, Resumen, Fechas clave, Gantt) y sus
// diálogos se montan aquí y reciben el cronograma del borrador, ya calculado con la fecha de corte.

export const SCHEDULE_VIEWS = [
  ['tabla', 'Tabla'],
  ['resumen', 'Resumen'],
  ['fechas', 'Fechas clave'],
  ['gantt', 'Gantt'],
] as const;
export type ViewKey = (typeof SCHEDULE_VIEWS)[number][0];

/** Props de cada vista del cronograma: el borrador ya calculado y cómo cambiarlo. */
export interface ViewProps {
  schedule: ScheduleData;
  computed: ScheduleComputed;
  cutoff: string;
  today: string;
  errors: ScheduleErrors;
  /** Cambia el cronograma del borrador (se guarda solo como borrador). */
  onChange: (next: ScheduleData) => void;
  /** Lo guardado en la base (para las reglas que exentan datos viejos). */
  stored: ScheduleData;
  view: ProjectView;
  /** La fila abierta en su editor (también viaja en el borrador). */
  editing: Editing | null;
  setEditing: (next: Editing | null) => void;
  editorOpen: boolean;
  setEditorOpen: (open: boolean) => void;
  /** Tarea a la que se llegó desde otra vista (Gantt, Resumen): se resalta y recibe el foco en la Tabla. */
  focusTask: { id: string; tick: number } | null;
  goToTask: (taskId: string) => void;
  /** Cambia de vista (Resumen → Tabla para empezar). */
  showView: (view: ViewKey) => void;
  /** Los 12 pasos de una planta; `null` en los demás proyectos. */
  plant: PlantSteps | null;
  /** Precarga las actividades del protocolo (planta sin tareas). */
  loadActivities: { count: number; run: () => void } | null;
  /** Aplica una eliminación que se puede deshacer. */
  onRemove: (next: ScheduleData) => void;
  /** Vuelve a como estaba antes de eliminar; `null` si ya no se puede. */
  undo: (() => void) | null;
}

const pendingLabel = (e: Editing): string =>
  e.kind === 'task'
    ? e.form.id === ''
      ? 'una tarea nueva'
      : e.form.id
    : e.form.name === ''
      ? 'una fecha clave nueva'
      : e.form.name;

export function ScheduleTab({
  client,
  view,
  today,
  onSaved,
  template,
}: {
  client: Client;
  view: ProjectView;
  today: string;
  onSaved: (view: ProjectView) => void;
  /** Cronograma del protocolo; lo da la composición (solo sirve en plantas). */
  template?: ScheduleTemplate | undefined;
}) {
  // En orden de árbol y con las tareas que tienen subtareas calculadas: así se ve y así se guarda.
  const saved0 = useMemo(() => openSchedule(view.schedule), [view.schedule]);
  const draft = useDraft<ScheduleDraft>(client, view.id, 'schedule', draftOf(saved0));
  const [shown, setShown] = useState<ViewKey>('tabla');
  const [errors, setErrors] = useState<ScheduleErrors>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const pdf = useSchedulePdf(client, view.id);
  const excel = useScheduleExcel(client, view.id);
  const [savedTick, setSavedTick] = useState(0);
  // Si tras importar no se pudo releer el proyecto, la pantalla tiene el cronograma viejo: guardar lo pisaría.
  const [stale, setStale] = useState(false);
  const [baselineOpen, setBaselineOpen] = useState(false);
  const [focusTask, setFocusTask] = useState<{ id: string; tick: number } | null>(null);
  const digest = view.computed.plant;
  const plant = usePlantSteps(digest);
  const [dateNote, setDateNote] = useState<string | null>(null);

  const values = draft.values;
  const schedule = useMemo(() => scheduleOf(values), [values]);
  const cutoff = cutoffOf(schedule, today);
  const computed = useMemo(() => computeSchedule(schedule, cutoff), [schedule, cutoff]);
  // La fila en edición viaja en el borrador pero no es un cambio del cronograma.
  const [base, setBase] = useState<ScheduleData>(saved0);
  // Lo que había antes de la última eliminación: se descarta con cualquier otro cambio, al guardar y al salir.
  const [removedFrom, setRemovedFrom] = useState<ScheduleData | null>(null);
  const changes = countScheduleChanges(schedule, base);

  // Varias llamadas en un mismo evento (aplicar una fila y cerrar su editor) parten del último valor, no del render.
  const latest = useRef(values);
  useEffect(() => {
    latest.current = values;
  });
  const put = (next: ScheduleDraft) => {
    latest.current = next;
    // Sin editor abierto y sin cambios reales frente a lo guardado no hay nada que recuperar: no se deja un
    // borrador fantasma (bloquearía importar sin que la barra tenga qué descartar). Con un editor abierto el
    // borrador sí viaja, para recuperar lo tecleado tras un cierre forzado (CR-48).
    if (next.editing === null && countScheduleChanges(scheduleOf(next), base) === 0)
      draft.discard().catch(() => undefined); // si falla, el borrador queda y la barra ofrece descartarlo
    else draft.replace(next);
  };
  const change = (next: ScheduleData) => {
    setSaved(false);
    setErrors({});
    setDateNote(null);
    setRemovedFrom(null);
    put({ ...normalizeSchedule(next), editing: latest.current.editing });
  };
  const remove = (next: ScheduleData) => {
    const before = scheduleOf(latest.current);
    change(next);
    setRemovedFrom(before);
  };
  const setEditing = (next: Editing | null) => put({ ...latest.current, editing: next });

  const save = async (override?: ScheduleData) => {
    if (busy) return;
    setFailure(null);
    if (stale) {
      setFailure(
        'El cronograma cambió con la importación y esta pantalla no se actualizó. Cambie de pestaña y vuelva antes de guardar.',
      );
      return;
    }
    if (override !== undefined) change(override);
    const sent: ScheduleDraft =
      override === undefined ? draft.values : { ...override, editing: latest.current.editing };
    const rows = scheduleOf(sent);
    const issues = scheduleIssues(rows, view.schedule);
    if (issues.length > 0) {
      setErrors(issuesToErrors(issues));
      return;
    }
    const undoAtSend = removedFrom;
    setBusy(true);
    try {
      const result = await client.projects.update(view.id, 'schedule', rows);
      if (result.ok) {
        // «Deshacer» dura hasta que el cronograma queda guardado; uno borrado mientras se guardaba lo conserva.
        setRemovedFrom((now) => (now === undoAtSend ? null : now));
        setErrors({});
        const next = normalizeSchedule(result.value.schedule);
        setBase(next);
        draft.markSaved(draftOf(next), sent);
        setSaved(true);
        setSavedTick((n) => n + 1);
        onSaved(result.value);
      } else if (result.code === 'Validation' && result.issues !== undefined) {
        setErrors(issuesToErrors(result.issues));
      } else setFailure(result.message);
    } catch {
      setFailure(SAVE_FAILED);
    } finally {
      setBusy(false);
    }
  };

  const discard = async () => {
    setRemovedFrom(null);
    await draft.discard();
    setErrors({});
    setSaved(false);
    setFailure(null);
    setEditorOpen(false);
  };

  // Tras importar o deshacer, el cronograma lo cambió el proceso principal: se relee y se parte de lo guardado.
  const reload = async (): Promise<boolean> => {
    try {
      const result = await client.projects.get(view.id);
      if (!result.ok) {
        setStale(true);
        return false;
      }
      setStale(false);
      setRemovedFrom(null);
      const next = openSchedule(result.value.schedule);
      setBase(next);
      draft.markSaved(draftOf(next));
      setErrors({});
      setSaved(false);
      setSavedTick((n) => n + 1);
      onSaved(result.value);
      return true;
    } catch {
      setStale(true);
      return false;
    }
  };
  const scheduleImport = useScheduleImport({
    client,
    projectId: view.id,
    projectName: view.general.name,
    reload,
    savedTick,
  });

  const goToTask = (taskId: string) => {
    plant?.reveal(stepOf(taskId));
    setFocusTask((prev) => ({ id: taskId, tick: (prev?.tick ?? 0) + 1 }));
    setShown('tabla');
  };

  // «Calcular fechas» (plantas): solo llena inicio y fin planificado vacíos.
  const calculate = () => {
    const tasks = fillDates(schedule.tasks, view.general.startDate);
    const same = tasks.every(
      (t, i) =>
        t.plannedStart === schedule.tasks[i]?.plannedStart && t.plannedEnd === schedule.tasks[i]?.plannedEnd,
    );
    if (!same) change({ ...schedule, tasks });
    else
      setDateNote(
        view.general.startDate === null
          ? 'Escriba el inicio planificado del proyecto en «Editar datos» para calcular las fechas.'
          : 'No hay fechas vacías que se puedan calcular.',
      );
  };
  const loadActivities =
    digest === null || template === undefined || schedule.tasks.length > 0
      ? null
      : {
          count: template.activities.length,
          run: () => change(loadTemplate(schedule, template, view.general.startDate, digest.keyDates)),
        };
  // Sin avance ni fin real, el % del proyecto de una planta sigue siendo el del Checklist.
  const checklistRules = digest !== null && !scheduleDigest(schedule).started;

  const errorList = Object.values(errors);
  const props: ViewProps = {
    schedule,
    computed,
    cutoff,
    today,
    errors,
    onChange: change,
    stored: view.schedule,
    view,
    editing: values.editing,
    setEditing,
    editorOpen,
    setEditorOpen,
    focusTask,
    goToTask,
    showView: setShown,
    plant,
    loadActivities,
    onRemove: remove,
    undo: removedFrom === null ? null : () => change(removedFrom),
  };
  const pendingRow = values.editing !== null && !editorOpen ? values.editing : null;

  return (
    <div className="schedule-tab">
      {scheduleImport.screen}
      <div hidden={scheduleImport.screen !== null}>
        {scheduleImport.banner}
        {draft.restored && pendingRow === null ? (
          <div className="notice" style={{ marginBottom: 16 }}>
            <Pill tone="neutral">Borrador</Pill>
            <p>
              Lo que escribía quedó guardado como borrador y se recuperó. Revíselo y guárdelo, o descártelo.
            </p>
          </div>
        ) : null}
        {pendingRow !== null ? (
          <div className="notice" style={{ marginBottom: 16 }}>
            <Pill tone="neutral">Borrador</Pill>
            <p>
              La app se cerró mientras editaba <span className="mono">{pendingLabel(pendingRow)}</span>. Lo
              que escribió quedó guardado como borrador y se recuperó.
            </p>
            <div className="act">
              <button
                className="btn"
                type="button"
                onClick={() => {
                  setShown(pendingRow.kind === 'task' ? 'tabla' : 'fechas');
                  setEditorOpen(true);
                }}
              >
                Seguir editando
              </button>
              <button className="btn ghost" type="button" onClick={() => setEditing(null)}>
                Descartar
              </button>
            </div>
          </div>
        ) : null}
        {errorList.length > 0 ? (
          <div className="notice" style={{ marginBottom: 16 }} role="alert">
            <Pill tone="crit">
              {errorList.length === 1 ? '1 dato no válido' : `${String(errorList.length)} datos no válidos`}
            </Pill>
            <p>
              No se guardó nada. Corrija lo marcado.
              {errorList.slice(0, 8).map((message) => (
                <span key={message} style={{ display: 'block' }}>
                  {message}
                </span>
              ))}
              {errorList.length > 8 ? (
                <span style={{ display: 'block' }}>… y {String(errorList.length - 8)} más.</span>
              ) : null}
            </p>
          </div>
        ) : null}
        <div className="cr-tools">
          <div className="chips cr-views" role="group" aria-label="Vista del cronograma">
            {SCHEDULE_VIEWS.map(([key, label]) => (
              <button
                key={key}
                className="chip"
                type="button"
                aria-pressed={key === shown}
                onClick={() => setShown(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="actions">
            {plant === null || schedule.tasks.length === 0 ? null : (
              <button className="btn" type="button" onClick={calculate}>
                Calcular fechas
              </button>
            )}
            <ImportButton
              reading={scheduleImport.reading}
              onStart={() => {
                // Lo tecleado aún sin persistir pasa a borrador: el proceso principal lo ve y responde DraftPending.
                void draft.flush().then(scheduleImport.start);
              }}
            />
            <ExportExcelButton
              exporting={excel.exporting}
              empty={schedule.tasks.length === 0}
              onExport={() => void excel.run()}
            />
            <ReportButton
              busy={pdf.printing}
              onPdf={() => void pdf.print(shown)}
              onHtml={() =>
                void pdf.saveHtml(
                  `${view.id}-cronograma-${shown}-${cutoff}`,
                  `Cronograma · ${view.id} ${view.general.name}`,
                )
              }
            />
          </div>
        </div>
        {dateNote === null ? null : (
          <div className="notice noprint" style={{ marginBottom: 16 }} role="status">
            <Pill tone="neutral">Aviso</Pill>
            <p>{dateNote}</p>
          </div>
        )}
        <PrintNotice note={pdf.note} />
        {pdf.preview}
        <ExcelNotice note={excel.note} />
        <PrintHeader
          projectId={view.id}
          projectName={view.general.name}
          view={shown}
          cutoff={cutoff}
          cutoffIsToday={schedule.cutoffDate === null}
          baselineVersion={schedule.baseline === null ? undefined : schedule.baseline.version}
          globalPct={computed.globalPct}
        />
        <section className="panel cr-ctx" aria-label="Datos del cronograma">
          <div className="blk">
            <label className="k" htmlFor="corte">
              Fecha de corte del cronograma
            </label>
            <div className="row">
              <input
                className="input"
                id="corte"
                type="date"
                value={schedule.cutoffDate ?? ''}
                onChange={(e) =>
                  change({ ...schedule, cutoffDate: e.target.value === '' ? null : e.target.value })
                }
                onBlur={() => void draft.flush()}
                aria-describedby="corte-h"
              />
            </div>
            <span className="hint" id="corte-h">
              Vacía = hoy. Se usa {cutoff}
              {schedule.cutoffDate === null ? ' (hoy)' : ''}.
            </span>
          </div>
          <div className="blk">
            <span className="k">Línea base</span>
            <div className="row">
              {schedule.baseline === null ? (
                <>
                  <span className="muted">Sin línea base.</span>
                  <button
                    className="btn small"
                    type="button"
                    disabled={schedule.tasks.length === 0}
                    onClick={() => setBaselineOpen(true)}
                  >
                    Fijar línea base
                  </button>
                </>
              ) : (
                <>
                  <span className="val">{`${schedule.baseline.version ?? 'Sin versión'} · fijada el ${schedule.baseline.date ?? 'sin fecha'}`}</span>
                  <button className="btn small" type="button" onClick={() => setBaselineOpen(true)}>
                    Reemplazar línea base
                  </button>
                </>
              )}
            </div>
          </div>
          <div className="blk cr-av">
            <span className="k">Avance global</span>
            <span className="cr-big">
              {computed.globalPct === null ? (
                <span className="dash" role="img" aria-label="Sin tareas">
                  —
                </span>
              ) : (
                <>
                  {roundPct(computed.globalPct)}
                  <small>%</small>
                </>
              )}
            </span>
            <span className="hint">
              {computed.globalPct === null
                ? 'Sin tareas.'
                : checklistRules
                  ? 'Sin avance registrado: el proyecto muestra el del Checklist.'
                  : 'Es el % de avance del proyecto: cuenta en la salud.'}
            </span>
          </div>
        </section>
        {shown === 'tabla' ? <TaskTable {...props} /> : null}
        {shown === 'tabla' || shown === 'gantt' ? (
          // En el Gantt solo sirve al reporte HTML: los dibujos no pasan, sus datos sí (spec cambios-2-4, D-3).
          <div hidden={shown === 'gantt'} data-html-only={shown === 'gantt' || undefined}>
            <PrintTable
              schedule={schedule}
              computed={computed}
              groups={plant === null ? null : stepGroups(schedule.tasks, plant.names)}
            />
          </div>
        ) : null}
        {shown === 'resumen' ? <ScheduleSummary {...props} /> : null}
        {shown === 'fechas' ? <KeyDates {...props} /> : null}
        {shown === 'gantt' ? <Gantt {...props} /> : null}
        {baselineOpen ? (
          <BaselineDialog
            baseline={schedule.baseline}
            schedule={schedule}
            today={today}
            onClose={() => setBaselineOpen(false)}
            onConfirm={(version, date) => {
              setBaselineOpen(false);
              void save(fixBaseline(schedule, version, date));
            }}
          />
        ) : null}
        <SaveBar
          label="Guardar cronograma"
          changes={changes}
          stamp={draft.stamp}
          failure={failure ?? draft.failure}
          busy={busy}
          saved={saved}
          onDiscard={() => void discard()}
          onSave={() => void save()}
        />
      </div>
    </div>
  );
}
