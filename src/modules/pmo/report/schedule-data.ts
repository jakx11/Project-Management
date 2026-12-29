import {
  computeSchedule,
  effectivePctOf,
  PHASE_NAMES,
  roundPct,
  statusAt,
  taskKey,
  weightedPct,
  weightOf,
} from '../schedule/compute';
import { addDays, daysBetween } from '../schedule/dates';
import { fractionAt, plannedPctAt } from '../schedule/history';
import { PLANT_STEPS, stepOf } from '../schedule/steps';
import { leafFlags, rootPhases } from '../schedule/tree';
import {
  PHASE_NUMBERS,
  type IsoDay,
  type ProgressRecord,
  type ScheduleData,
  type Task,
  type TaskStatus,
} from '../schedule/types';

// Los datos del reporte ejecutivo del cronograma (spec reportes-gerencia, CR-02 a CR-11; plan D-4). Puro: la fecha de
// corte entra como argumento y los cálculos son los de la app.

/** Rojo: el fin previsto pasa la línea base en más de estos días. */
export const RED_DAYS = 14;
/** Rojo: el avance real va estos puntos o más por debajo del planificado. */
export const RED_POINTS = 10;
/** «Próximos»: días desde la fecha de corte. */
export const NEXT_DAYS = 30;
/** Puntos máximos de cada línea de la curva. */
const CURVE_POINTS = 60;

export type Light = 'verde' | 'ambar' | 'rojo' | 'gris';

export const LIGHT_LABEL: Readonly<Record<Light, string>> = {
  verde: 'En plan',
  ambar: 'En riesgo',
  rojo: 'Crítico',
  gris: 'Sin línea base',
};

export interface Point {
  day: IsoDay;
  pct: number;
}

export interface Curve {
  from: IsoDay;
  to: IsoDay;
  baseline: Point[];
  planned: Point[];
  /** Antes del primer registro: estimado con las fechas reales y el avance actual. */
  estimated: Point[];
  /** Registrado en cada guardado, hasta la fecha de corte. */
  recorded: Point[];
}

export interface Range {
  start: IsoDay;
  end: IsoDay;
}

export interface TaskRow {
  id: string;
  activity: string;
  owner: string | null;
  phase: string;
  status: TaskStatus;
  pct: number;
  baseline: Range | null;
  current: Range | null;
  /** El fin vigente pasa su línea base, o está atrasada. */
  late: boolean;
  isMilestone: boolean;
}

export interface Group {
  name: string;
  pct: number | null;
  planned: number | null;
  baseline: Range | null;
  current: Range | null;
  late: boolean;
  tasks: TaskRow[];
}

export interface Landmark {
  kind: 'Hito' | 'Fecha clave';
  name: string;
  baseline: IsoDay | null;
  forecast: IsoDay | null;
  deviationDays: number | null;
  done: boolean;
  overdue: boolean;
}

export interface Attention {
  id: string;
  activity: string;
  owner: string | null;
  situation: string;
  tone: 'rojo' | 'ambar' | 'normal';
  status: TaskStatus;
  phase: string;
}

export interface Breakdown {
  name: string;
  count: number;
  pct: number | null;
  planned: number | null;
}

export interface ScheduleReportData {
  cutoff: IsoDay;
  groupKind: 'fase' | 'paso';
  light: Light;
  sentence: string;
  hasTasks: boolean;
  hasBaseline: boolean;
  actualPct: number | null;
  plannedPct: number | null;
  forecastEnd: IsoDay | null;
  baselineEnd: IsoDay | null;
  deviationDays: number | null;
  late: number;
  atRisk: number;
  milestones: { done: number; total: number; overdue: number };
  curve: Curve | null;
  groups: Group[];
  landmarks: Landmark[];
  attention: Attention[];
  upcoming: Attention[];
  byPhase: Breakdown[];
  byOwner: Breakdown[];
  /** Todas las tareas, en el orden de la tabla. */
  tasks: TaskRow[];
}

export interface ScheduleReportInput {
  schedule: ScheduleData;
  history: readonly ProgressRecord[];
  cutoff: IsoDay;
  /** Los 12 pasos de una planta (número y nombre); `null` en los demás proyectos, que agrupan por fase. */
  steps: readonly { n: number; name: string }[] | null;
}

const minDay = (days: readonly (IsoDay | null)[]): IsoDay | null =>
  days.reduce<IsoDay | null>((m, d) => (d !== null && (m === null || d < m) ? d : m), null);
const maxDay = (days: readonly (IsoDay | null)[]): IsoDay | null =>
  days.reduce<IsoDay | null>((m, d) => (d !== null && (m === null || d > m) ? d : m), null);

const range = (start: IsoDay | null, end: IsoDay | null): Range | null =>
  start === null || end === null ? null : { start, end };

const esDays = (n: number): string => `${String(n)} ${n === 1 ? 'día' : 'días'}`;
const esDay = (iso: IsoDay): string => iso.split('-').reverse().join('/');

/** El semáforo (spec, *Behaviour*). El avance se compara con los enteros que se muestran. */
export function lightOf(input: {
  hasBaseline: boolean;
  deviationDays: number | null;
  actualPct: number | null;
  plannedPct: number | null;
  late: number;
  /** Atrasos menores que no cuentan como tarea atrasada: deslizadas y fechas clave vencidas. */
  minor?: number;
}): { light: Light; gap: number } {
  const { hasBaseline, deviationDays, actualPct, plannedPct, late, minor = 0 } = input;
  const gap = actualPct === null || plannedPct === null ? 0 : roundPct(plannedPct) - roundPct(actualPct);
  const days = deviationDays ?? 0;
  if (!hasBaseline) return { light: 'gris', gap };
  if (days > RED_DAYS || gap >= RED_POINTS) return { light: 'rojo', gap };
  if (days > 0 || gap > 0 || late > 0 || minor > 0) return { light: 'ambar', gap };
  return { light: 'verde', gap };
}

function sentenceOf(
  light: Light,
  gap: number,
  deviationDays: number | null,
  late: number,
  slipped: number,
  overdueDates: number,
  hasTasks: boolean,
): string {
  if (!hasTasks) return 'El cronograma no tiene tareas.';
  const lateText = late === 0 ? null : late === 1 ? '1 tarea atrasada' : `${String(late)} tareas atrasadas`;
  const parts: string[] = [];
  if (light !== 'gris') {
    if (gap > 0) parts.push(`${String(gap)} ${gap === 1 ? 'punto' : 'puntos'} por debajo de lo planificado`);
    if ((deviationDays ?? 0) > 0) parts.push(`el fin se corre ${esDays(deviationDays ?? 0)}`);
  }
  if (lateText !== null) parts.push(lateText);
  if (light !== 'gris') {
    // Con el fin corrido, las tareas deslizadas ya están dichas.
    if (slipped > 0 && (deviationDays ?? 0) <= 0)
      parts.push(
        `${String(slipped)} ${slipped === 1 ? 'tarea termina' : 'tareas terminan'} después de su línea base`,
      );
    if (overdueDates > 0)
      parts.push(
        `${String(overdueDates)} ${overdueDates === 1 ? 'fecha clave vencida' : 'fechas clave vencidas'}`,
      );
  }
  if (light === 'gris')
    return `Sin línea base: no se puede comparar con lo comprometido${parts.length === 0 ? '.' : `; ${parts.join('; ')}.`}`;
  if (parts.length === 0) {
    const early =
      deviationDays !== null && deviationDays < 0 ? `; el fin se adelanta ${esDays(-deviationDays)}` : '';
    return `${LIGHT_LABEL[light]}: el avance va según la línea base${early}.`;
  }
  return `${LIGHT_LABEL[light]}: ${parts.join('; ')}.`;
}

/**
 * Avance real estimado al día `day` (CR-04): cada tarea reparte su avance actual entre su inicio real y su fin real
 * (o la fecha de corte). Sin inicio real, todo su avance cuenta en el fin.
 */
function estimatedPct(leaves: readonly Task[], day: IsoDay, cutoff: IsoDay): number {
  let num = 0;
  let den = 0;
  for (const t of leaves) {
    const w = weightOf(t);
    den += w;
    const pct = effectivePctOf(t);
    if (pct === 0) continue;
    const end = t.actualEnd !== null && t.actualEnd < cutoff ? t.actualEnd : cutoff;
    const start = t.actualStart !== null && t.actualStart < end ? t.actualStart : end;
    num += w * pct * fractionAt(start, end, day);
  }
  return den === 0 ? 0 : num / den;
}

/** Días de muestreo de `from` a `to`, incluidos ambos extremos y los de `extra`. */
function sampleDays(from: IsoDay, to: IsoDay, extra: readonly IsoDay[]): IsoDay[] {
  const span = daysBetween(from, to);
  const step = Math.max(1, Math.ceil(span / CURVE_POINTS));
  const days = new Set<IsoDay>();
  for (let n = 0; n < span; n += step) days.add(addDays(from, n));
  days.add(to);
  for (const d of extra) if (d >= from && d <= to) days.add(d);
  return [...days].sort();
}

function buildCurve(
  leaves: readonly Task[],
  history: readonly ProgressRecord[],
  cutoff: IsoDay,
  actual: number,
): Curve | null {
  const from = minDay([
    ...leaves.flatMap((t) => [t.baselineStart, t.plannedStart, t.actualStart]),
    ...history.filter((r) => r.day <= cutoff).map((r) => r.day),
  ]);
  const end = maxDay(leaves.flatMap((t) => [t.baselineEnd, t.plannedEnd]));
  if (from === null || end === null) return null;
  const start = from < cutoff ? from : cutoff;
  const to = end > cutoff ? end : cutoff;
  const days = sampleDays(start, to, [cutoff]);
  const line = (kind: 'baseline' | 'planned'): Point[] =>
    days.flatMap((day) => {
      const pct = plannedPctAt(leaves, day, kind);
      return pct === null ? [] : [{ day, pct }];
    });

  const records = history.filter((r) => r.day <= cutoff).map((r) => ({ day: r.day, pct: r.actualPct }));
  const first = records[0];
  const limit = first?.day ?? cutoff;
  const estimated = sampleDays(start, limit, [])
    .filter((day) => day < limit)
    .map((day) => ({ day, pct: estimatedPct(leaves, day, cutoff) }));
  estimated.push(first ?? { day: cutoff, pct: actual });
  // El último punto es el avance de hoy en la app, en la fecha de corte.
  const recorded =
    first === undefined ? [] : [...records.filter((r) => r.day < cutoff), { day: cutoff, pct: actual }];
  return { from: start, to, baseline: line('baseline'), planned: line('planned'), estimated, recorded };
}

export function buildScheduleReportData({
  schedule,
  history,
  cutoff,
  steps,
}: ScheduleReportInput): ScheduleReportData {
  const computed = computeSchedule(schedule, cutoff);
  const isLeaf = leafFlags(schedule.tasks);
  const leaves = schedule.tasks.filter((_, i) => isLeaf[i]);
  const roots = rootPhases(schedule.tasks);
  const hasTasks = leaves.length > 0;
  const hasBaseline = computed.baselineEnd !== null;
  const actualPct = computed.globalPct;
  const plannedPct = plannedPctAt(leaves, cutoff, 'baseline');

  const rows: TaskRow[] = schedule.tasks.map((t, i) => {
    const c = computed.tasks[i] as (typeof computed.tasks)[number];
    const slipped = t.baselineEnd !== null && t.plannedEnd !== null && t.plannedEnd > t.baselineEnd;
    return {
      id: t.id,
      activity: t.activity,
      owner: t.owner,
      phase: PHASE_NAMES[roots[i] as Task['phase']],
      status: c.status,
      pct: c.effectivePct,
      baseline: range(t.baselineStart, t.baselineEnd),
      current: range(t.plannedStart, t.plannedEnd),
      late: c.status === 'Atrasada' || (slipped && c.status !== 'Completada'),
      isMilestone: t.isMilestone,
    };
  });

  const groupOf = (name: string, indexes: readonly number[]): Group => {
    const own = indexes.filter((i) => isLeaf[i]).map((i) => schedule.tasks[i] as Task);
    const baseline = range(minDay(own.map((t) => t.baselineStart)), maxDay(own.map((t) => t.baselineEnd)));
    const current = range(minDay(own.map((t) => t.plannedStart)), maxDay(own.map((t) => t.plannedEnd)));
    return {
      name,
      pct: weightedPct(own),
      planned: plannedPctAt(own, cutoff, 'baseline'),
      baseline,
      current,
      late:
        indexes.some((i) => isLeaf[i] && rows[i]?.status === 'Atrasada') ||
        (baseline !== null && current !== null && current.end > baseline.end),
      tasks: indexes.map((i) => rows[i] as TaskRow),
    };
  };

  const byPhaseIndexes = PHASE_NUMBERS.map((p) => ({
    name: PHASE_NAMES[p],
    indexes: schedule.tasks.flatMap((_, i) => (roots[i] === p ? [i] : [])),
  })).filter((g) => g.indexes.length > 0);

  const byStepIndexes = (names: readonly { n: number; name: string }[]) =>
    [...Array.from({ length: PLANT_STEPS }, (_, i) => i + 1), null]
      .map((n) => {
        const found = names.find((s) => s.n === n)?.name;
        return {
          name:
            n === null
              ? 'Sin paso'
              : found === undefined
                ? `Paso ${String(n)}`
                : `Paso ${String(n)} · ${found}`,
          indexes: schedule.tasks.flatMap((t, i) => (stepOf(t.id) === n ? [i] : [])),
        };
      })
      .filter((g) => g.indexes.length > 0);

  const leafIds = new Set(leaves.map((t) => t.id));
  const groups = (steps === null ? byPhaseIndexes : byStepIndexes(steps)).map((g) =>
    groupOf(g.name, g.indexes),
  );

  // Avance por fase; en una planta, por paso.
  const byPhase = groups.map((g): Breakdown => ({
    name: g.name,
    count: g.tasks.filter((t) => leafIds.has(t.id)).length,
    pct: g.pct,
    planned: g.planned,
  }));
  const owners = [...new Set(leaves.map((t) => t.owner ?? ''))].sort((a, b) => a.localeCompare(b, 'es'));
  const byOwner = owners.map((owner): Breakdown => {
    const own = leaves.filter((t) => (t.owner ?? '') === owner);
    return {
      name: owner === '' ? 'Sin responsable' : owner,
      count: own.length,
      pct: weightedPct(own),
      planned: plannedPctAt(own, cutoff, 'baseline'),
    };
  });

  const byKey = new Map(schedule.tasks.map((t) => [taskKey(t.id), t]));
  const landmark = (
    kind: Landmark['kind'],
    name: string,
    baseline: IsoDay | null,
    forecast: IsoDay | null,
    done: boolean,
    due: IsoDay | null = forecast,
  ): Landmark => ({
    kind,
    name,
    baseline,
    forecast,
    deviationDays: baseline === null || forecast === null ? null : daysBetween(baseline, forecast),
    done,
    overdue: !done && due !== null && due < cutoff,
  });
  const milestoneTasks = leaves.filter((t) => t.isMilestone);
  const hitos = milestoneTasks.map((t) =>
    landmark('Hito', t.activity, t.baselineEnd, t.actualEnd ?? t.plannedEnd, effectivePctOf(t) >= 100),
  );
  const keyDates = schedule.keyDates.map((k) => {
    const linked = k.linkedTaskId === null ? undefined : byKey.get(taskKey(k.linkedTaskId));
    return landmark(
      'Fecha clave',
      k.name,
      k.plannedDate,
      k.actualDate ?? linked?.plannedEnd ?? k.plannedDate,
      k.actualDate !== null && k.actualDate <= cutoff,
      // Vence lo comprometido, aunque su actividad ligada termine antes.
      k.plannedDate,
    );
  });
  const landmarks = [...hitos, ...keyDates].sort((a, b) =>
    (a.forecast ?? '9999').localeCompare(b.forecast ?? '9999'),
  );

  const attention: (Attention & { order: string })[] = [];
  const upcoming: (Attention & { order: string })[] = [];
  const last = addDays(cutoff, NEXT_DAYS);
  schedule.tasks.forEach((t, i) => {
    if (!isLeaf[i]) return;
    const row = rows[i] as TaskRow;
    if (row.status === 'Completada') return;
    const base = { id: t.id, activity: t.activity, owner: t.owner, status: row.status, phase: row.phase };
    if (row.status === 'Atrasada' && t.plannedEnd !== null) {
      attention.push({
        ...base,
        situation: `Atrasada ${esDays(daysBetween(t.plannedEnd, cutoff))}`,
        tone: 'rojo',
        order: `0${t.plannedEnd}`,
      });
    } else if (row.status === 'En riesgo') {
      const dep = t.dependsOn === null ? '' : ` · depende de ${t.dependsOn}`;
      const why =
        t.plannedStart !== null && t.plannedStart < cutoff && t.actualStart === null && row.pct === 0
          ? `En riesgo: debía iniciar el ${esDay(t.plannedStart)}`
          : `En riesgo: vence el ${esDay(t.plannedEnd ?? cutoff)}`;
      attention.push({ ...base, situation: why + dep, tone: 'ambar', order: `1${t.plannedEnd ?? ''}` });
    } else if (t.plannedStart !== null && t.plannedStart >= cutoff && t.plannedStart <= last) {
      upcoming.push({
        ...base,
        situation: `Inicia el ${esDay(t.plannedStart)}`,
        tone: 'normal',
        order: t.plannedStart,
      });
    } else if (t.plannedEnd !== null && t.plannedEnd >= cutoff && t.plannedEnd <= last) {
      upcoming.push({
        ...base,
        situation: `Vence el ${esDay(t.plannedEnd)}`,
        tone: 'normal',
        order: t.plannedEnd,
      });
    }
  });
  const ordered = (list: (Attention & { order: string })[]): Attention[] =>
    list
      .sort((a, b) => a.order.localeCompare(b.order))
      .map((a): Attention => ({
        id: a.id,
        activity: a.activity,
        owner: a.owner,
        situation: a.situation,
        tone: a.tone,
        status: a.status,
        phase: a.phase,
      }));

  const late = leaves.filter(
    (t) => statusAt({ ...t, effectivePct: effectivePctOf(t) }, cutoff) === 'Atrasada',
  ).length;
  const slipped = rows.filter((r, i) => isLeaf[i] && r.late && r.status !== 'Atrasada').length;
  const overdueDates = keyDates.filter((k) => k.overdue).length;
  const { light, gap } = lightOf({
    hasBaseline,
    deviationDays: computed.deviationDays,
    actualPct,
    plannedPct,
    late,
    minor: slipped + overdueDates,
  });

  return {
    cutoff,
    groupKind: steps === null ? 'fase' : 'paso',
    light: hasTasks ? light : 'gris',
    sentence: sentenceOf(light, gap, computed.deviationDays, late, slipped, overdueDates, hasTasks),
    hasTasks,
    hasBaseline,
    actualPct,
    plannedPct,
    forecastEnd: computed.projectEnd,
    baselineEnd: computed.baselineEnd,
    deviationDays: computed.deviationDays,
    late,
    atRisk: computed.counts['En riesgo'],
    milestones: {
      done: hitos.filter((h) => h.done).length,
      total: hitos.length,
      overdue: hitos.filter((h) => h.overdue).length,
    },
    curve: hasTasks && actualPct !== null ? buildCurve(leaves, history, cutoff, actualPct) : null,
    groups,
    landmarks,
    attention: ordered(attention),
    upcoming: ordered(upcoming),
    byPhase,
    byOwner,
    tasks: rows,
  };
}
