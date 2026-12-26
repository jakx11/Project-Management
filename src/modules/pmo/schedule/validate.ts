import { formatDecimal } from '../domain/format';
import { taskKey } from './compute';
import type { KeyDate, ScheduleData, Task } from './types';

// Reglas del cronograma que la forma (`zod`, T322) no ve (spec pmo-cronograma CR-21, CR-22 y *Casos borde*; plan
// §3.1; decisión D-5). Puras. Cada problema lleva la ruta del campo y un mensaje en español con su etiqueta
// («Tarea 7 · Fin planificado: …»).

export const MAX_TASKS = 250;
export const MAX_KEY_DATES = 12;
/** Tope práctico de la duración de una tarea: unos 100 años. */
export const MAX_DURATION_DAYS = 36_500;

/** Topes de texto (D-5), en caracteres. */
export const TEXT_LIMITS = {
  activity: 300,
  owner: 120,
  front: 120,
  notes: 2000,
  acceptanceCriteria: 2000,
  keyDateName: 200,
} as const;

export interface ScheduleIssue {
  path: string;
  message: string;
}

const LABELS = {
  id: 'ID',
  phase: 'Fase',
  activity: 'Actividad',
  owner: 'Responsable',
  front: 'Frente',
  dependsOn: 'Dependencia',
  durationDays: 'Duración',
  plannedStart: 'Inicio planificado',
  plannedEnd: 'Fin planificado',
  actualStart: 'Inicio real',
  actualEnd: 'Fin real',
  baselineStart: 'Inicio de línea base',
  baselineEnd: 'Fin de línea base',
  progressPct: '% avance',
  notes: 'Notas',
  acceptanceCriteria: 'Criterio de aceptación',
  name: 'Nombre',
  plannedDate: 'Fecha planificada',
  actualDate: 'Fecha real',
} as const;

type TaskDateField =
  'plannedStart' | 'plannedEnd' | 'actualStart' | 'actualEnd' | 'baselineStart' | 'baselineEnd';
type TaskTextField = 'activity' | 'owner' | 'front' | 'notes' | 'acceptanceCriteria';

/** Una fecha `AAAA-MM-DD` que existe en el calendario (no `2027-02-30`), como `validation.ts`. */
function realDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const parsed = new Date(`${iso}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === iso;
}

/**
 * Nombre de fecha clave sin tildes, mayúsculas ni signos y con espacios colapsados: la regla de los beneficios
 * (`import/keys.ts` `benefitKey`), copiada para que el dominio del cronograma no dependa de la importación.
 */
export function keyDateKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const n = (value: number): string => formatDecimal(value, 0);
const tooLong = (limit: number, length: number): string =>
  `admite como máximo ${n(limit)} caracteres; tiene ${n(length)}.`;

/** «A → B → A»: el ciclo que cierra la dependencia de `start`, o `null` si `start` no está en un ciclo. */
function cycleOf(start: Task, byKey: ReadonlyMap<string, Task>): string[] | null {
  const path = [start.id.trim()];
  const seen = new Set([taskKey(start.id)]);
  let current = start;
  for (;;) {
    if (current.dependsOn === null) return null;
    const next = byKey.get(taskKey(current.dependsOn));
    if (next === undefined) return null;
    const key = taskKey(next.id);
    path.push(next.id.trim());
    if (key === taskKey(start.id)) return path;
    if (seen.has(key)) return null;
    seen.add(key);
    current = next;
  }
}

/**
 * Problemas del cronograma, en orden: topes, fecha de corte y de la línea base, cada tarea (campo a campo, en el orden
 * de la tabla) y cada fecha clave. `stored` (lo guardado) exime un texto sobre su tope que no cambió en la misma tarea
 * o fecha clave: datos viejos no congelan la fila (como `rowIdIssues` en `main/validation.ts`).
 */
export function scheduleIssues(s: ScheduleData, stored?: ScheduleData): ScheduleIssue[] {
  const issues: ScheduleIssue[] = [];
  const add = (path: string, message: string) => issues.push({ path: `schedule${path}`, message });

  if (s.tasks.length > MAX_TASKS)
    add('.tasks', `El cronograma admite como máximo ${n(MAX_TASKS)} tareas; tiene ${n(s.tasks.length)}.`);
  if (s.keyDates.length > MAX_KEY_DATES)
    add(
      '.keyDates',
      `El cronograma admite como máximo ${n(MAX_KEY_DATES)} fechas clave; tiene ${n(s.keyDates.length)}.`,
    );
  if (s.cutoffDate !== null && !realDate(s.cutoffDate))
    add('.cutoffDate', 'Fecha de corte: no es una fecha válida (AAAA-MM-DD).');
  if (s.baseline?.date != null && !realDate(s.baseline.date))
    add('.baseline.date', 'Línea base · Fecha: no es una fecha válida (AAAA-MM-DD).');

  const byKey = new Map<string, Task>();
  for (const t of s.tasks) {
    const key = taskKey(t.id);
    if (key !== '' && !byKey.has(key)) byKey.set(key, t);
  }
  const storedTasks = new Map<string, Task>();
  for (const t of stored?.tasks ?? []) storedTasks.set(taskKey(t.id), t);

  s.tasks.forEach((t, i) => issues.push(...taskIssues(t, i, byKey, storedTasks.get(taskKey(t.id)))));

  const storedNames = new Set(
    (stored?.keyDates ?? []).map((k) => k.name).filter((name) => name.length > TEXT_LIMITS.keyDateName),
  );
  const firstByName = new Map<string, number>();
  s.keyDates.forEach((k, i) => {
    const key = keyDateKey(k.name);
    if (key !== '' && !firstByName.has(key)) firstByName.set(key, i);
  });
  s.keyDates.forEach((k, i) => issues.push(...keyDateIssues(k, i, firstByName, storedNames)));

  return issues;
}

function taskIssues(
  t: Task,
  i: number,
  byKey: ReadonlyMap<string, Task>,
  stored: Task | undefined,
): ScheduleIssue[] {
  const issues: ScheduleIssue[] = [];
  const id = t.id.trim();
  const label = id === '' ? `Tarea de la fila ${String(i + 1)}` : `Tarea ${id}`;
  const add = (field: keyof typeof LABELS, text: string) =>
    issues.push({
      path: `schedule.tasks[${String(i)}].${field}`,
      message: `${label} · ${LABELS[field]}: ${text}`,
    });
  const textIssue = (field: TaskTextField) => {
    const value = t[field];
    const limit = TEXT_LIMITS[field];
    if (value !== null && value.length > limit && stored?.[field] !== value)
      add(field, tooLong(limit, value.length));
  };

  if (id === '') add('id', 'es obligatorio.');
  else {
    const first = byKey.get(taskKey(id));
    if (first !== undefined && first !== t) add('id', `el ID ${first.id.trim()} ya está en otra tarea.`);
  }
  if (!Number.isInteger(t.phase) || t.phase < 1 || t.phase > 7) add('phase', 'va de 1 a 7.');
  if (t.activity.trim() === '') add('activity', 'es obligatoria.');
  else textIssue('activity');
  textIssue('owner');
  textIssue('front');

  const dep = t.dependsOn?.trim() ?? '';
  if (dep !== '') {
    if (id !== '' && taskKey(dep) === taskKey(id))
      add('dependsOn', 'una tarea no puede depender de sí misma.');
    else if (!byKey.has(taskKey(dep))) add('dependsOn', `la tarea ${dep} no existe.`);
    else if (id !== '' && byKey.get(taskKey(id)) === t) {
      const cycle = cycleOf(t, byKey);
      if (cycle !== null) add('dependsOn', `forma un ciclo (${cycle.join(' → ')}).`);
    }
  }

  const d = t.durationDays;
  if (d !== null && (!Number.isInteger(d) || d < 0))
    add('durationDays', 'debe ser un número entero de días, 0 o más.');
  else if (d !== null && d > MAX_DURATION_DAYS)
    add('durationDays', `no puede pasar de ${n(MAX_DURATION_DAYS)} días.`);

  const valid = (field: TaskDateField): boolean => {
    const value = t[field];
    if (value === null) return false;
    if (realDate(value)) return true;
    add(field, 'no es una fecha válida (AAAA-MM-DD).');
    return false;
  };
  const [ps, pe, as, ae] = [
    valid('plannedStart'),
    valid('plannedEnd'),
    valid('actualStart'),
    valid('actualEnd'),
  ];
  valid('baselineStart');
  valid('baselineEnd');
  if (ps && pe && (t.plannedEnd ?? '') < (t.plannedStart ?? ''))
    add('plannedEnd', 'no puede ser anterior al inicio planificado.');
  if (as && ae && (t.actualEnd ?? '') < (t.actualStart ?? ''))
    add('actualEnd', 'no puede ser anterior al inicio real.');

  const pct = t.progressPct;
  if (pct !== null && (!Number.isFinite(pct) || pct < 0 || pct > 100)) add('progressPct', 'va de 0 a 100.');
  textIssue('notes');
  if (t.acceptanceCriteria !== null && t.acceptanceCriteria.trim() !== '' && !t.isMilestone)
    add('acceptanceCriteria', 'solo se guarda en tareas hito.');
  else textIssue('acceptanceCriteria');

  return issues;
}

function keyDateIssues(
  k: KeyDate,
  i: number,
  firstByName: ReadonlyMap<string, number>,
  storedLongNames: ReadonlySet<string>,
): ScheduleIssue[] {
  const issues: ScheduleIssue[] = [];
  const name = k.name.trim();
  // Un nombre vacío o sobre el tope no se repite en el mensaje: se nombra la fila.
  const label =
    name === '' || k.name.length > TEXT_LIMITS.keyDateName
      ? `Fecha clave de la fila ${String(i + 1)}`
      : `Fecha clave «${name}»`;
  const add = (field: 'name' | 'plannedDate' | 'actualDate', text: string) =>
    issues.push({
      path: `schedule.keyDates[${String(i)}].${field}`,
      message: `${label} · ${LABELS[field]}: ${text}`,
    });

  const key = keyDateKey(k.name);
  if (name === '') add('name', 'es obligatorio.');
  // Un nombre sin letras ni números (solo emoji o signos) tiene clave vacía: no se compara con nadie.
  else if (key !== '' && firstByName.get(key) !== i) add('name', 'ya hay otra fecha clave con ese nombre.');
  if (k.name.length > TEXT_LIMITS.keyDateName && !storedLongNames.has(k.name))
    add('name', tooLong(TEXT_LIMITS.keyDateName, k.name.length));
  for (const field of ['plannedDate', 'actualDate'] as const) {
    const value = k[field];
    if (value !== null && !realDate(value)) add(field, 'no es una fecha válida (AAAA-MM-DD).');
  }
  return issues;
}
