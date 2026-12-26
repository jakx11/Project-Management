import { bookText, diffText, formatValue } from '../import/reasons';
import type { Project } from '../model';
import { tolerantKey } from '../portfolio/cells';
import { taskKey } from '../schedule/compute';
import { inheritFromParent } from '../schedule/edit';
import { normalizeSchedule, parentIndexes, ROLLUP_FIELDS } from '../schedule/tree';
import type { IsoDay, KeyDate, ScheduleData, Task } from '../schedule/types';
import { keyDateKey, scheduleIssues } from '../schedule/validate';
import type { BookKeyDateRow, BookTaskRow, ScheduleBookRead } from './book-types';
import {
  addKeyDateLabel,
  addTaskLabel,
  baselineFillLabel,
  FILL_CUTOFF_LABEL,
  fillKeyDateLabel,
  fillTaskLabel,
  KEY_DATE_NO_NAME,
  MAX_KEY_DATES,
  MAX_TASKS,
  noticeBaselineNoVersion,
  noticeBaselineOtherVersion,
  noticeBookProjectMismatch,
  noticeCycle,
  noticeDependencyMissing,
  noticeDependencyOtherActivity,
  noticeDependencyToSelf,
  noticeDuplicateKeyDate,
  noticeDurationCorrected,
  noticeDurationInvalid,
  noticeKeyDateLinkMissing,
  noticeMilestoneEmpty,
  noticeMilestoneUnknown,
  noticeNotMilestoneCriterion,
  noticePercentCorrected,
  noticeProjectDatumDiffers,
  skipReasonActualDates,
  skipReasonDuplicateId,
  skipReasonNoActivity,
  skipReasonNoId,
  skipReasonPhase,
  skipReasonPlanDates,
} from './reasons';
import type {
  ScheduleDiffLine,
  ScheduleImportConfirmation,
  ScheduleImportPreview,
  ScheduleLine,
  ScheduleSkippedLine,
} from './types';

// Núcleo de la importación del cronograma (T346; plan pmo-cronograma §3.4; formato-libro-cronograma §5 y §8). PURO:
// mismo libro y mismo proyecto dan el mismo plan; no lee reloj, disco ni base. Importar sin pisar: lo que la app ya
// tiene no cambia; solo se agregan tareas y fechas clave nuevas y se llenan campos vacíos. `next` pasa
// `scheduleIssues` o el plan descarta lo añadido que falla (con aviso) y, si aun así falla, rechaza con
// `Unexpected`: nunca devuelve algo que no se pueda guardar.

/** Un grupo de la vista previa trae a lo más 200 líneas (`truncated` cuenta las demás). */
const MAX_LINES = 200;

export interface ScheduleImportPlan {
  preview: Omit<ScheduleImportPreview, 'token' | 'file'>;
  /** El cronograma resultante, ya validado con `scheduleIssues`. */
  next: ScheduleData;
  /** Hay algo que escribir: tareas o fechas clave nuevas o campos que se llenan. */
  changed: boolean;
  /** Cifras completas (la vista previa recorta sus listas a 200 líneas). */
  counts: { tasksAdded: number; keyDatesAdded: number; filled: number };
}

export type ScheduleImportRejection =
  | { rejected: 'TooManyTasks' | 'TooManyKeyDates'; counts: { have: number; adds: number; cap: number } }
  /** Lo que habría que escribir no pasa las reglas del cronograma y no se pudo evitar descartando lo añadido. */
  | { rejected: 'Unexpected' };

export interface ScheduleImportContext {
  project: Project;
  /** El plan no depende del día (la fecha de corte vacía del libro no llena nada); se recibe por contrato. */
  today: IsoDay;
}

// ---------------------------------------------------------------------------------------------------------------
// Comparación de valores
// ---------------------------------------------------------------------------------------------------------------

const trimmed = (text: string | null | undefined): string | null => {
  const value = text?.trim() ?? '';
  return value === '' ? null : value;
};

/** «Vacío» de un campo de la app: sin valor. 0 y «No» son valores. */
const isEmpty = (value: string | number | boolean | null): boolean =>
  value === null || (typeof value === 'string' && value.trim() === '');

const sameValue = (a: string | number | boolean | null, b: string | number | boolean | null): boolean =>
  typeof a === 'string' && typeof b === 'string' ? a.trim() === b.trim() : a === b;

type FieldValue = string | number | boolean | null;

/** Lo que se acumula al fusionar. */
interface Lines {
  adds: ScheduleLine[];
  fills: ScheduleLine[];
  differs: ScheduleDiffLine[];
  skipped: ScheduleSkippedLine[];
  notices: string[];
}

interface Merge {
  next: ScheduleData;
  lines: Lines;
  counts: { tasksAdded: number; keyDatesAdded: number; filled: number };
  /** Elementos que la importación agregó o cambió: `task:{clave}` y `keyDate:{clave}`. */
  touched: ReadonlySet<string>;
}

/** Elementos descartados tras un problema de `scheduleIssues`: clave → motivo. */
type Excluded = ReadonlyMap<string, string>;

const taskItem = (id: string): string => `task:${taskKey(id)}`;
const keyDateItem = (key: string): string => `keyDate:${key}`;
/** Clave de identidad de una fecha clave: su nombre normalizado (o el nombre mismo si no tiene letras ni números). */
const keyDateIdentity = (name: string): string => keyDateKey(name) || name.trim();

// ---------------------------------------------------------------------------------------------------------------
// Fusión
// ---------------------------------------------------------------------------------------------------------------

/** Una tarea del libro que pasó las comprobaciones de fila y la tarea de la app con ese ID, si la hay. */
interface ValidRow {
  row: BookTaskRow;
  id: string;
  existing: Task | undefined;
}

interface DependencyCandidate {
  task: Task;
  dep: string;
  added: boolean;
}

function merge(
  book: ScheduleBookRead,
  project: Project,
  excluded: Excluded,
): Merge | Extract<ScheduleImportRejection, { rejected: 'TooManyTasks' | 'TooManyKeyDates' }> {
  const app = project.schedule;
  const next: ScheduleData = structuredClone(app);
  const lines: Lines = { adds: [], fills: [], differs: [], skipped: [], notices: [] };
  const touched = new Set<string>();
  const taskNotices: string[] = [];
  const dependencyNotices: string[] = [];
  const keyDateNotices: string[] = [];
  const emptyMilestoneIds: string[] = [];
  let filled = 0;
  let tasksAdded = 0;
  let keyDatesAdded = 0;

  const fill = (line: ScheduleLine): void => {
    lines.fills.push(line);
    filled++;
  };
  const differ = (label: string, app: string, book: string): void => {
    lines.differs.push({ label, app, book });
  };

  // ---- filas de Cronograma: cuáles se importan (CR-37) -------------------------------------------------------
  const idCount = new Map<string, number>();
  for (const r of book.rows) {
    const key = r.id === null ? '' : taskKey(r.id);
    if (key !== '') idCount.set(key, (idCount.get(key) ?? 0) + 1);
  }
  const existingByKey = new Map<string, Task>();
  for (const t of next.tasks) if (taskKey(t.id) !== '') existingByKey.set(taskKey(t.id), t);

  const valid: ValidRow[] = [];
  const skipTask = (r: BookTaskRow, reason: string): void => {
    const id = r.id?.trim() ?? '';
    lines.skipped.push({
      label:
        id === ''
          ? `Fila ${String(r.row)} del Excel`
          : `Fila ${String(r.row)} del Excel · Tarea ${bookText(id)}`,
      reason,
    });
  };
  for (const r of book.rows) {
    const id = r.id?.trim() ?? '';
    const key = taskKey(id);
    if (key === '') skipTask(r, skipReasonNoId());
    else if ((idCount.get(key) ?? 0) > 1) skipTask(r, skipReasonDuplicateId(id));
    else if (r.phase === null) skipTask(r, skipReasonPhase(r.phaseRaw ?? ''));
    else if (trimmed(r.activity) === null) skipTask(r, skipReasonNoActivity());
    else if (r.plannedStart !== null && r.plannedEnd !== null && r.plannedEnd < r.plannedStart)
      skipTask(r, skipReasonPlanDates(r.plannedEnd, r.plannedStart));
    else if (r.actualStart !== null && r.actualEnd !== null && r.actualEnd < r.actualStart)
      skipTask(r, skipReasonActualDates(r.actualEnd, r.actualStart));
    else if (excluded.has(taskItem(id))) skipTask(r, excluded.get(taskItem(id)) ?? '');
    else valid.push({ row: r, id, existing: existingByKey.get(key) });
  }

  // ---- filas de Fechas clave --------------------------------------------------------------------------------
  const keyDateRows: { row: BookKeyDateRow; name: string; key: string }[] = [];
  const seenKeyDates = new Map<string, string>();
  const noticedKeyDates = new Set<string>();
  for (const k of book.keyDateRows) {
    const name = trimmed(k.name);
    if (name === null) {
      lines.skipped.push({
        label: `Fila ${String(k.row)} del Excel · Fecha clave`,
        reason: KEY_DATE_NO_NAME,
      });
      continue;
    }
    const key = keyDateIdentity(name);
    if (seenKeyDates.has(key)) {
      if (!noticedKeyDates.has(key))
        keyDateNotices.push(noticeDuplicateKeyDate(seenKeyDates.get(key) ?? name));
      noticedKeyDates.add(key);
      continue;
    }
    seenKeyDates.set(key, name);
    if (excluded.has(keyDateItem(key))) {
      lines.skipped.push({
        label: `Fila ${String(k.row)} del Excel · Fecha clave «${bookText(name)}»`,
        reason: excluded.get(keyDateItem(key)) ?? '',
      });
      continue;
    }
    keyDateRows.push({ row: k, name, key });
  }
  const existingKeyDates = new Map<string, KeyDate>();
  for (const k of next.keyDates) existingKeyDates.set(keyDateIdentity(k.name), k);

  // ---- topes sobre el resultado (CR-36) -----------------------------------------------------------------------
  const taskAdds = valid.filter((v) => v.existing === undefined).length;
  if (app.tasks.length + taskAdds > MAX_TASKS)
    return { rejected: 'TooManyTasks', counts: { have: app.tasks.length, adds: taskAdds, cap: MAX_TASKS } };
  const keyDateAdds = keyDateRows.filter((k) => !existingKeyDates.has(k.key)).length;
  if (app.keyDates.length + keyDateAdds > MAX_KEY_DATES)
    return {
      rejected: 'TooManyKeyDates',
      counts: { have: app.keyDates.length, adds: keyDateAdds, cap: MAX_KEY_DATES },
    };

  // ---- fecha de corte -------------------------------------------------------------------------------------------
  const bookCutoff = book.project.cutoffDate;
  if (bookCutoff !== null) {
    if (app.cutoffDate === null) {
      next.cutoffDate = bookCutoff;
      fill({ label: FILL_CUTOFF_LABEL });
    } else if (app.cutoffDate !== bookCutoff) differ(FILL_CUTOFF_LABEL, app.cutoffDate, bookCutoff);
  }

  // ---- línea base (CR-39; §5.3) -------------------------------------------------------------------------------
  const bookVersion = trimmed(book.project.baselineVersion);
  const appVersion = trimmed(app.baseline?.version);
  const anyBaseDates = valid.some((v) => v.row.baselineStart !== null || v.row.baselineEnd !== null);
  let importBase = false;
  const baselineNotices: string[] = [];
  if (appVersion === null) {
    if (bookVersion !== null) importBase = true;
    else if (anyBaseDates) {
      importBase = true;
      baselineNotices.push(noticeBaselineNoVersion());
    }
  } else if (bookVersion !== null) {
    if (tolerantKey(bookVersion) === tolerantKey(appVersion)) importBase = true;
    else baselineNotices.push(noticeBaselineOtherVersion(bookVersion, appVersion));
  }
  if (importBase) {
    const version = appVersion ?? bookVersion;
    const appDate = app.baseline?.date ?? null;
    const bookDate = book.project.baselineDate;
    const versionFilled = appVersion === null && bookVersion !== null;
    const dateFilled = appDate === null && bookDate !== null;
    if (versionFilled || dateFilled) {
      fill({ label: version === null ? 'Línea base' : baselineFillLabel(version) });
    } else if (appDate !== null && bookDate !== null && appDate !== bookDate) {
      differ(
        version === null ? 'Línea base · Fecha' : `Línea base ${bookText(version)} · Fecha`,
        appDate,
        bookDate,
      );
    }
    const date = appDate ?? bookDate;
    next.baseline = version === null && date === null ? null : { version, date };
  }

  // ---- tareas (CR-33, CR-37) --------------------------------------------------------------------------------------
  // Con subtareas (en la app o en el libro), fechas, duración y avance se calculan: lo que traiga el libro se ignora.
  const resultingIds = [...app.tasks.map((t) => ({ id: t.id })), ...valid.map((v) => ({ id: v.id }))];
  const parentKeys = new Set(
    parentIndexes(resultingIds).flatMap((p) => (p === -1 ? [] : [taskKey(resultingIds[p]?.id ?? '')])),
  );
  for (const v of valid) if (parentKeys.has(taskKey(v.id))) v.row = withoutRolled(v.row);

  const candidates: DependencyCandidate[] = [];
  /** Lo que ya está en la app: para el aviso de CR-38. */
  const appActivity = new Map<string, string>();
  for (const t of app.tasks) appActivity.set(taskKey(t.id), t.activity);

  for (const { row: r, id, existing } of valid) {
    const bookActivity = trimmed(r.activity) ?? '';
    if (existing === undefined) {
      const isMilestone = r.isMilestone;
      const task: Task = {
        id,
        phase: r.phase ?? 1,
        activity: bookActivity,
        owner: trimmed(r.owner),
        front: trimmed(r.front),
        isMilestone,
        dependsOn: null,
        durationDays: r.durationDays,
        plannedStart: r.plannedStart,
        plannedEnd: r.plannedEnd,
        actualStart: r.actualStart,
        actualEnd: r.actualEnd,
        baselineStart: importBase ? r.baselineStart : null,
        baselineEnd: importBase ? r.baselineEnd : null,
        progressPct: r.progressPct,
        notes: trimmed(r.notes),
        acceptanceCriteria: isMilestone ? trimmed(r.acceptanceCriteria) : null,
      };
      if (!isMilestone && trimmed(r.acceptanceCriteria) !== null)
        taskNotices.push(noticeNotMilestoneCriterion(id));
      if (r.progressMark === 'clamped' && r.progressOriginal !== null)
        taskNotices.push(noticePercentCorrected(id, r.progressOriginal));
      if (r.durationMark === 'rounded' && r.durationRaw !== null)
        taskNotices.push(
          noticeDurationCorrected(id, durationOf(r.durationRaw, r.durationDays), r.durationDays ?? 0),
        );
      if (r.durationMark === 'invalid') taskNotices.push(noticeDurationInvalid(id, r.durationRaw ?? ''));
      if (r.milestoneMark === 'empty') emptyMilestoneIds.push(id);
      if (r.milestoneMark === 'unrecognized')
        taskNotices.push(noticeMilestoneUnknown(id, r.milestoneRaw ?? ''));
      if (trimmed(r.dependsOn) !== null)
        candidates.push({ task, dep: r.dependsOn?.trim() ?? '', added: true });
      next.tasks.push(task);
      lines.adds.push({ label: addTaskLabel(id, bookActivity) });
      touched.add(taskItem(id));
      tasksAdded++;
      continue;
    }

    mergeExisting(r, existing, existing.id.trim());
  }

  /** Llena campos vacíos y muestra los distintos de una tarea que ya existe (CR-33). */
  function mergeExisting(r: BookTaskRow, t: Task, id: string): void {
    const label = (field: string): string => fillTaskLabel(id, field);
    let changedHere = false;
    const show = (value: FieldValue, unit?: '%'): string =>
      typeof value === 'string' ? bookText(value) : formatValue(value, unit);

    const simple = <K extends 'owner' | 'front' | 'notes' | 'durationDays' | 'progressPct'>(
      key: K,
      field: string,
      value: Task[K],
      unit?: '%',
    ): boolean => {
      if (value === null) return false;
      const current = t[key];
      if (isEmpty(current)) {
        (t as unknown as Record<string, FieldValue>)[key] = typeof value === 'string' ? value.trim() : value;
        fill({ label: label(field) });
        changedHere = true;
        return true;
      }
      if (!sameValue(current, value)) differ(label(field), show(current, unit), show(value, unit));
      return false;
    };
    const compareOnly = (field: string, current: FieldValue, value: FieldValue, unit?: '%'): void => {
      if (value !== null && !isEmpty(current) && !sameValue(current, value))
        differ(label(field), show(current, unit), show(value, unit));
    };

    compareOnly('Fase', t.phase, r.phase);
    compareOnly('Actividad', t.activity, trimmed(r.activity));
    simple('owner', 'Responsable', trimmed(r.owner));
    simple('front', 'Frente', trimmed(r.front));
    compareOnly('Hito', t.isMilestone, r.isMilestone);
    if (
      simple('durationDays', 'Duración', r.durationDays) &&
      r.durationMark === 'rounded' &&
      r.durationRaw !== null
    )
      taskNotices.push(
        noticeDurationCorrected(id, durationOf(r.durationRaw, r.durationDays), r.durationDays ?? 0),
      );
    if (
      simple('progressPct', '% avance', r.progressPct, '%') &&
      r.progressMark === 'clamped' &&
      r.progressOriginal !== null
    )
      taskNotices.push(noticePercentCorrected(id, r.progressOriginal));

    // Fechas: lo que se llenaría no puede dejar el fin antes del inicio con los valores RESULTANTES de la fila.
    const datePair = (
      startKey: 'plannedStart' | 'actualStart',
      endKey: 'plannedEnd' | 'actualEnd',
      startLabel: string,
      endLabel: string,
      reason: (end: string, start: string) => string,
    ): void => {
      const startValue = r[startKey];
      const endValue = r[endKey];
      let startFill = startValue !== null && isEmpty(t[startKey]) ? startValue : null;
      let endFill = endValue !== null && isEmpty(t[endKey]) ? endValue : null;
      compareOnly(startLabel, t[startKey], startValue);
      compareOnly(endLabel, t[endKey], endValue);
      const skip = (end: string, start: string): void => {
        lines.skipped.push({
          label: `Fila ${String(r.row)} del Excel · Tarea ${bookText(id)}`,
          reason: reason(end, start),
        });
      };
      const appStart = t[startKey];
      const appEnd = t[endKey];
      if (startFill !== null && endFill === null && appEnd !== null && appEnd < startFill) {
        skip(appEnd, startFill);
        startFill = null;
      } else if (endFill !== null && startFill === null && appStart !== null && endFill < appStart) {
        skip(endFill, appStart);
        endFill = null;
      }
      if (startFill !== null) {
        t[startKey] = startFill;
        fill({ label: label(startLabel) });
        changedHere = true;
      }
      if (endFill !== null) {
        t[endKey] = endFill;
        fill({ label: label(endLabel) });
        changedHere = true;
      }
    };
    datePair('plannedStart', 'plannedEnd', 'Inicio planificado', 'Fin planificado', skipReasonPlanDates);
    datePair('actualStart', 'actualEnd', 'Inicio real', 'Fin real', skipReasonActualDates);

    if (importBase) {
      for (const [key, field] of [
        ['baselineStart', 'Inicio de línea base'],
        ['baselineEnd', 'Fin de línea base'],
      ] as const) {
        const value = r[key];
        if (value === null) continue;
        if (isEmpty(t[key])) {
          t[key] = value;
          fill({ label: label(field) });
          changedHere = true;
        } else if (t[key] !== value) differ(label(field), t[key] ?? '', value);
      }
    }
    simple('notes', 'Notas', trimmed(r.notes));

    // Criterio de aceptación: solo en tareas hito (con el Hito de la app: lo resultante de la fila).
    const criteria = trimmed(r.acceptanceCriteria);
    if (criteria !== null) {
      if (t.isMilestone) {
        if (isEmpty(t.acceptanceCriteria)) {
          t.acceptanceCriteria = criteria;
          fill({ label: label('Criterio de aceptación') });
          changedHere = true;
        } else if (!sameValue(t.acceptanceCriteria, criteria))
          differ(label('Criterio de aceptación'), show(t.acceptanceCriteria), show(criteria));
      } else if (isEmpty(t.acceptanceCriteria)) taskNotices.push(noticeNotMilestoneCriterion(id));
    }

    // Depende de: se decide con el cronograma resultante (más abajo); aquí solo el candidato o la diferencia.
    const dep = trimmed(r.dependsOn);
    if (dep !== null) {
      if (isEmpty(t.dependsOn)) candidates.push({ task: t, dep, added: false });
      else if (taskKey(t.dependsOn ?? '') !== taskKey(dep))
        differ(label('Dependencia'), show(t.dependsOn), show(dep));
    }
    if (changedHere) touched.add(taskItem(id));
  }

  // ---- dependencias sobre el cronograma RESULTANTE (CR-37, CR-38) -----------------------------------------
  const resulting = new Set(next.tasks.map((t) => taskKey(t.id)));
  const kept: DependencyCandidate[] = [];
  for (const c of candidates) {
    const id = c.task.id;
    const depKey = taskKey(c.dep);
    if (depKey === taskKey(id)) dependencyNotices.push(noticeDependencyToSelf(id));
    else if (!resulting.has(depKey)) dependencyNotices.push(noticeDependencyMissing(id, c.dep));
    else kept.push(c);
  }
  for (const c of kept) c.task.dependsOn = c.dep;
  const byKey = new Map(next.tasks.map((t) => [taskKey(t.id), t]));
  /** ¿La dependencia de `start` vuelve a `start`? (cada tarea depende de una sola: se camina la cadena). */
  const onCycle = (start: Task): boolean => {
    const seen = new Set<string>();
    let current: Task | undefined = start;
    while (current?.dependsOn != null) {
      const following: Task | undefined = byKey.get(taskKey(current.dependsOn));
      if (following === undefined) return false;
      if (following === start) return true;
      const k = taskKey(following.id);
      if (seen.has(k)) return false;
      seen.add(k);
      current = following;
    }
    return false;
  };
  const cyclic = kept.filter((c) => onCycle(c.task));
  for (const c of cyclic) {
    dependencyNotices.push(noticeCycle(c.task.id, c.task.id, c.dep));
  }
  for (const c of cyclic) c.task.dependsOn = null;
  const bookActivityByKey = new Map(valid.map((v) => [taskKey(v.id), trimmed(v.row.activity) ?? '']));
  for (const c of kept) {
    if (cyclic.includes(c)) continue;
    const depKey = taskKey(c.dep);
    const inApp = appActivity.get(depKey);
    const inBook = bookActivityByKey.get(depKey);
    if (inApp !== undefined && inBook !== undefined && inApp.trim() !== inBook)
      dependencyNotices.push(noticeDependencyOtherActivity(c.task.id, c.dep, inApp, inBook));
    if (!c.added) {
      fill({ label: fillTaskLabel(c.task.id.trim(), 'Dependencia') });
      touched.add(taskItem(c.task.id));
    }
  }

  inheritIntoBare(app.tasks, next.tasks);

  // ---- fechas clave (CR-33) ------------------------------------------------------------------------------------
  for (const { row: k, name, key } of keyDateRows) {
    const existing = existingKeyDates.get(key);
    const shown = existing?.name.trim() ?? name;
    const linked = trimmed(k.linkedTaskId);
    const linkNotice = (): void => {
      if (linked !== null && !resulting.has(taskKey(linked)))
        keyDateNotices.push(noticeKeyDateLinkMissing(shown, linked));
    };
    if (existing === undefined) {
      const added: KeyDate = {
        name,
        plannedDate: k.plannedDate,
        actualDate: k.actualDate,
        linkedTaskId: linked,
      };
      next.keyDates.push(added);
      lines.adds.push({ label: addKeyDateLabel(name) });
      touched.add(keyDateItem(key));
      keyDatesAdded++;
      linkNotice();
      continue;
    }
    for (const [prop, field, value] of [
      ['plannedDate', 'Fecha planificada', k.plannedDate],
      ['actualDate', 'Fecha real', k.actualDate],
      ['linkedTaskId', 'Actividad ligada', linked],
    ] as const) {
      if (value === null) continue;
      const current = existing[prop];
      if (isEmpty(current)) {
        existing[prop] = value;
        fill({ label: fillKeyDateLabel(shown, field) });
        touched.add(keyDateItem(key));
        if (prop === 'linkedTaskId') linkNotice();
      } else if (!sameValue(current, value)) {
        lines.differs.push({
          label: fillKeyDateLabel(shown, field),
          app: bookText(current ?? ''),
          book: bookText(value),
        });
      }
    }
  }

  // ---- avisos en su orden ---------------------------------------------------------------------------------------
  lines.notices.push(...book.warnings);
  lines.notices.push(...projectDatumNotices(book, project));
  const bookId = bookProjectIdOf(book);
  if (bookId !== null && bookId.toLowerCase() !== project.id.toLowerCase())
    lines.notices.push(noticeBookProjectMismatch(bookId, project.id));
  lines.notices.push(...baselineNotices, ...taskNotices);
  if (emptyMilestoneIds.length > 0) lines.notices.push(noticeMilestoneEmpty(emptyMilestoneIds));
  lines.notices.push(...dependencyNotices, ...keyDateNotices);

  return { next: normalizeSchedule(next), lines, counts: { tasksAdded, keyDatesAdded, filled }, touched };
}

/** La fila del libro sin lo que una tarea con subtareas calcula. */
const withoutRolled = (row: BookTaskRow): BookTaskRow => ({
  ...row,
  durationDays: null,
  plannedStart: null,
  plannedEnd: null,
  actualStart: null,
  actualEnd: null,
  baselineStart: null,
  baselineEnd: null,
  progressPct: null,
});

/**
 * Una tarea de la app que recibe sus primeras subtareas y ninguna trae fechas, duración ni avance: la primera los
 * hereda, para que importar no borre lo que la tarea tenía.
 */
function inheritIntoBare(before: readonly Task[], after: Task[]): void {
  const parents = parentIndexes(after);
  const had = new Set(parentIndexes(before).flatMap((p) => (p === -1 ? [] : [taskKey(before[p]?.id ?? '')])));
  const existing = new Map(before.map((t) => [taskKey(t.id), t]));
  after.forEach((parent, p) => {
    const old = existing.get(taskKey(parent.id));
    if (old === undefined || had.has(taskKey(parent.id))) return;
    const kids = parents.flatMap((at, i) => (at === p ? [i] : []));
    const bare = kids.every((i) => ROLLUP_FIELDS.every((f) => after[i]?.[f] === null));
    const first = kids[0];
    if (!bare || first === undefined) return;
    after[first] = inheritFromParent(before, after[first] as Task);
  });
}

/** La duración que traía la celda (el lector la deja como texto con punto decimal); si no se lee, la redondeada. */
function durationOf(raw: string, rounded: number | null): number {
  const value = Number(raw.replace(',', '.'));
  return Number.isFinite(value) ? value : (rounded ?? 0);
}

/** ID del proyecto que dice el libro: el de la hoja Proyecto o, si no, el de `_meta` de un libro exportado. */
function bookProjectIdOf(book: ScheduleBookRead): string | null {
  const fromSheet = trimmed(book.project.bookProjectId);
  if (fromSheet !== null) return fromSheet;
  return book.meta?.type === 'pmo-cronograma' ? trimmed(book.meta.projectId) : null;
}

/** CR-40: los datos del proyecto del libro solo se comparan; uno distinto es un aviso, nunca un cambio. */
function projectDatumNotices(book: ScheduleBookRead, project: Project): string[] {
  const g = project.general;
  const p = book.project;
  const data: [string, string | null, string | null][] = [
    ['Proyecto', g.name, p.name],
    ['Dueño del Negocio', g.businessOwner, p.businessOwner],
    ['Socio de Negocio de TI', g.itBusinessPartner, p.itBusinessPartner],
    ['Gerente de proyecto', g.projectManager, p.projectManager],
    ['Patrocinador', g.sponsor, p.sponsor],
    ['Inicio planificado del proyecto', g.startDate, p.startDate],
  ];
  return data.flatMap(([label, appValue, bookValue]) => {
    const wanted = trimmed(bookValue);
    if (wanted === null || trimmed(appValue) === wanted) return [];
    return [`${noticeProjectDatumDiffers(label)} ${diffText(formatValue(appValue ?? ''), bookText(wanted))}`];
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Plan
// ---------------------------------------------------------------------------------------------------------------

const cap = <T>(list: readonly T[]): [T[], number] => [
  list.slice(0, MAX_LINES),
  Math.max(0, list.length - MAX_LINES),
];

function finalize(m: Merge, book: ScheduleBookRead, project: Project): ScheduleImportPlan {
  const { counts } = m;
  const changed = counts.tasksAdded + counts.keyDatesAdded + counts.filled > 0;
  const [adds, adsCut] = cap(m.lines.adds);
  const [fills, fillsCut] = cap(m.lines.fills);
  const [differs, differsCut] = cap(m.lines.differs);
  const [skipped, skippedCut] = cap(m.lines.skipped);
  const [notices, noticesCut] = cap(m.lines.notices);

  const confirmations: ScheduleImportConfirmation[] = [];
  const bookId = bookProjectIdOf(book);
  if (changed) {
    if (bookId !== null && bookId.toLowerCase() !== project.id.toLowerCase())
      confirmations.push('projectIdMismatch');
    const hasReference = project.milestones.length > 0 || project.general.scheduleProgressPct !== null;
    if (project.schedule.tasks.length === 0 && hasReference && counts.tasksAdded > 0)
      confirmations.push('firstTaskWithReference');
  }

  return {
    preview: {
      projectId: project.id,
      nothingToImport: !changed,
      confirmations,
      bookProjectId: bookId === null ? null : bookText(bookId),
      adds,
      fills,
      differs,
      skipped,
      notices,
      truncated: {
        adds: adsCut,
        fills: fillsCut,
        differs: differsCut,
        skipped: skippedCut,
        notices: noticesCut,
      },
    },
    next: m.next,
    changed,
    counts,
  };
}

const ISSUE_ITEM = /^schedule\.(tasks|keyDates)\[(\d+)\]/;
const MAX_ROUNDS = 8;

/**
 * El plan de importar el libro en ese proyecto. Puro. Rechaza si el resultado pasaría de 250 tareas o 12 fechas clave
 * (CR-36). Lo que se agrega o se cambia y no pasa `scheduleIssues` se descarta con aviso (el libro es un dato no
 * confiable); si el problema no es de algo que la importación tocó, rechaza con `Unexpected`.
 */
export function planScheduleImport(
  book: ScheduleBookRead,
  { project }: ScheduleImportContext,
): ScheduleImportPlan | ScheduleImportRejection {
  // Por el mensaje (nombra la tarea y el campo): la posición cambia al ordenar el árbol.
  const known = new Set(scheduleIssues(project.schedule).map((i) => i.message));
  const excluded = new Map<string, string>();
  for (let round = 0; round <= MAX_ROUNDS; round++) {
    const merged = merge(book, project, excluded);
    if ('rejected' in merged) return merged;
    const issues = scheduleIssues(merged.next, project.schedule).filter((i) => !known.has(i.message));
    if (issues.length === 0) return finalize(merged, book, project);
    let grew = false;
    for (const issue of issues) {
      const hit = ISSUE_ITEM.exec(issue.path);
      const index = Number(hit?.[2]);
      const item =
        hit?.[1] === 'tasks'
          ? merged.next.tasks[index]
          : hit?.[1] === 'keyDates'
            ? merged.next.keyDates[index]
            : undefined;
      if (item === undefined) continue;
      const key = 'id' in item ? taskItem(item.id) : keyDateItem(keyDateIdentity(item.name));
      if (merged.touched.has(key) && !excluded.has(key)) {
        excluded.set(key, issue.message);
        grew = true;
      }
    }
    if (!grew) return { rejected: 'Unexpected' };
  }
  return { rejected: 'Unexpected' };
}
