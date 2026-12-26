import { effectivePctOf, taskKey, weightOf } from './compute';
import { daysBetween } from './dates';
import type { IsoDay, ScheduleData, Task } from './types';

// El árbol de tareas (spec cambios-2-3, *Cronograma*). No hay campo nuevo: una tarea es subtarea de otra cuando su
// código es el de esa otra más `.n` (así la copia publicada sigue siendo la de 2.x). Los valores de una tarea con
// subtareas se calculan y se guardan en ella, para que Excel, la copia y las pantallas lean lo mismo. Puro.

/** Niveles contando la tarea principal. */
export const MAX_LEVEL = 10;

type Coded = Pick<Task, 'id'>;

/** Posición del padre de cada tarea (la primera con ese código), o -1 si es principal. */
export function parentIndexes(tasks: readonly Coded[]): number[] {
  const byKey = new Map<string, number>();
  tasks.forEach((t, i) => {
    const key = taskKey(t.id);
    if (!byKey.has(key)) byKey.set(key, i);
  });
  return tasks.map((t) => {
    const match = /^(.+)\.\d+$/.exec(taskKey(t.id));
    return match === null ? -1 : (byKey.get((match[1] as string).trim()) ?? -1);
  });
}

/** Nivel de cada tarea: 1 la principal, 2 su subtarea… */
export function levelsOf(tasks: readonly Coded[]): number[] {
  const parents = parentIndexes(tasks);
  return tasks.map((_, i) => {
    let level = 1;
    // El código del padre es siempre más corto que el del hijo: la cadena no tiene ciclos.
    for (let p = parents[i] as number; p !== -1; p = parents[p] as number) level++;
    return level;
  });
}

/** La fase de la tarea principal de cada una: con ella se agrupa, para que una subtarea no se separe de su tarea. */
export function rootPhases(tasks: readonly Pick<Task, 'id' | 'phase'>[]): Task['phase'][] {
  const parents = parentIndexes(tasks);
  return tasks.map((_, i) => {
    let at = i;
    while (parents[at] !== -1) at = parents[at] as number;
    return (tasks[at] as Task).phase;
  });
}

/** `true` en las tareas sin subtareas: las únicas que cuentan en avance, fases, pasos, conteos y salud. */
export function leafFlags(tasks: readonly Coded[]): boolean[] {
  const flags = tasks.map(() => true);
  for (const p of parentIndexes(tasks)) if (p !== -1) flags[p] = false;
  return flags;
}

export function leavesOf<T extends Coded>(tasks: readonly T[]): T[] {
  const flags = leafFlags(tasks);
  return tasks.filter((_, i) => flags[i]);
}

/** Posiciones de todas las subtareas (a cualquier nivel) de la tarea en `index`. */
export function descendantIndexes(tasks: readonly Coded[], index: number): number[] {
  const parents = parentIndexes(tasks);
  return tasks.flatMap((_, i) => {
    for (let p = parents[i] as number; p !== -1; p = parents[p] as number) if (p === index) return [i];
    return [];
  });
}

export const indexOfId = (tasks: readonly Coded[], id: string): number => {
  const key = taskKey(id);
  return tasks.findIndex((t) => taskKey(t.id) === key);
};

/** Orden natural de códigos: los tramos de dígitos por su valor (`M-2` antes que `M-10`, `P2-01` antes que `P10-01`). */
export function compareCodes(a: string, b: string): number {
  const chunks = (s: string): string[] => taskKey(s).match(/\d+|\D+/g) ?? [];
  const x = chunks(a);
  const y = chunks(b);
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const p = x[i] as string;
    const q = y[i] as string;
    if (p === q) continue;
    const np = /^\d/.test(p);
    const nq = /^\d/.test(q);
    if (np && nq) {
      const d = BigInt(p) - BigInt(q);
      if (d !== 0n) return d < 0n ? -1 : 1;
      continue;
    }
    if (np !== nq) return np ? -1 : 1;
    return p < q ? -1 : 1;
  }
  return x.length - y.length;
}

/**
 * Ordena por código solo entre los de la misma familia (`M-`, `P8-`, números sueltos, hermanas), cada uno en los
 * lugares que ya ocupaba su familia: `M-2` queda antes que `M-10` sin mover una tarea `7` de donde la pusieron.
 */
function sortByFamily(tasks: readonly Coded[], rows: readonly number[]): number[] {
  const family = (i: number) => taskKey((tasks[i] as Coded).id).replace(/(?<!\d)\d+$/, '');
  const members = new Map<string, number[]>();
  for (const i of rows) members.set(family(i), [...(members.get(family(i)) ?? []), i]);
  for (const list of members.values())
    list.sort((a, b) => compareCodes((tasks[a] as Coded).id, (tasks[b] as Coded).id) || a - b);
  return rows.map((i) => (members.get(family(i)) as number[]).shift() as number);
}

/** Las posiciones en el orden en que se ven: cada tarea seguida de sus subtareas, y las hermanas en orden numérico. */
export function treeOrder(tasks: readonly Coded[]): number[] {
  const parents = parentIndexes(tasks);
  const children = new Map<number, number[]>();
  parents.forEach((p, i) => children.set(p, [...(children.get(p) ?? []), i]));
  const order: number[] = [];
  const visit = (parent: number) => {
    for (const i of sortByFamily(tasks, children.get(parent) ?? [])) {
      order.push(i);
      visit(i);
    }
  };
  visit(-1);
  return order;
}

const minDay = (days: readonly (IsoDay | null)[]): IsoDay | null =>
  days.reduce<IsoDay | null>((min, d) => (d !== null && (min === null || d < min) ? d : min), null);
const maxDay = (days: readonly (IsoDay | null)[]): IsoDay | null =>
  days.reduce<IsoDay | null>((max, d) => (d !== null && (max === null || d > max) ? d : max), null);

/** Avance de una tarea con subtareas: la regla del avance total, sobre sus subtareas sin subtareas. */
function rolledPct(leaves: readonly Task[]): number | null {
  if (leaves.every((t) => t.progressPct === null && t.actualEnd === null)) return null;
  let num = 0;
  let den = 0;
  for (const t of leaves) {
    num += weightOf(t) * effectivePctOf(t);
    den += weightOf(t);
  }
  const pct = num / den;
  // Hacia abajo a 2 decimales: 99,999 no se vuelve «Completada».
  return pct >= 100 ? 100 : Math.floor(pct * 100 + 1e-9) / 100;
}

/** Los campos que una tarea con subtareas no captura. */
export const ROLLUP_FIELDS = [
  'plannedStart',
  'plannedEnd',
  'actualStart',
  'actualEnd',
  'baselineStart',
  'baselineEnd',
  'durationDays',
  'progressPct',
] as const;

/** Un fin anterior al inicio (subtareas con fechas sueltas) queda vacío: nadie podría corregirlo a mano. */
const after = (start: IsoDay | null, end: IsoDay | null): IsoDay | null =>
  start !== null && end !== null && end < start ? null : end;

function rolled(parent: Task, children: readonly Task[], leaves: readonly Task[]): Task {
  const plannedStart = minDay(children.map((t) => t.plannedStart));
  const plannedEnd = after(plannedStart, maxDay(children.map((t) => t.plannedEnd)));
  const actualStart = minDay(children.map((t) => t.actualStart));
  const actualEnd = children.every((t) => t.actualEnd !== null)
    ? after(actualStart, maxDay(children.map((t) => t.actualEnd)))
    : null;
  const next: Task = {
    ...parent,
    plannedStart,
    plannedEnd,
    actualStart,
    actualEnd,
    baselineStart: minDay(children.map((t) => t.baselineStart)),
    baselineEnd: maxDay(children.map((t) => t.baselineEnd)),
    durationDays:
      plannedStart === null || plannedEnd === null ? null : daysBetween(plannedStart, plannedEnd) + 1,
    progressPct: rolledPct(leaves),
  };
  return ROLLUP_FIELDS.every((f) => next[f] === parent[f]) ? parent : next;
}

/** Calcula las tareas con subtareas, de abajo hacia arriba. Sin subtareas devuelve las mismas tareas. */
export function rollUp(tasks: readonly Task[]): Task[] {
  const parents = parentIndexes(tasks);
  const levels = levelsOf(tasks);
  const children = new Map<number, number[]>();
  parents.forEach((p, i) => {
    if (p !== -1) children.set(p, [...(children.get(p) ?? []), i]);
  });
  const out = [...tasks];
  const leaves = new Map<number, Task[]>();
  const bottomUp = tasks.map((_, i) => i).sort((a, b) => (levels[b] as number) - (levels[a] as number));
  for (const i of bottomUp) {
    const kids = children.get(i);
    if (kids === undefined) continue;
    const under = kids.flatMap((k) => leaves.get(k) ?? [out[k] as Task]);
    leaves.set(i, under);
    out[i] = rolled(
      out[i] as Task,
      kids.map((k) => out[k] as Task),
      under,
    );
  }
  return out;
}

/** El cronograma como se ve y se guarda: en orden de árbol y con los padres calculados. Sin cambios, el mismo objeto. */
export function normalizeSchedule<T extends ScheduleData>(s: T): T {
  const rolledTasks = rollUp(s.tasks);
  const tasks = treeOrder(rolledTasks).map((i) => rolledTasks[i] as Task);
  return tasks.every((t, i) => t === s.tasks[i]) ? s : { ...s, tasks };
}

/** `M-n` siguiente para una tarea principal nueva: el mayor entre las hermanas, más uno. */
export function nextMacroId(tasks: readonly Coded[]): string {
  let max = 0n;
  for (const t of tasks) {
    const match = /^m-(\d+)(\.\d+)*$/.exec(taskKey(t.id));
    if (match !== null && BigInt(match[1] as string) > max) max = BigInt(match[1] as string);
  }
  return `M-${(max + 1n).toString()}`;
}

/** Código de la siguiente subtarea de `parentId`: el mayor entre las hermanas, más uno (no se rellenan huecos). */
export function nextChildId(tasks: readonly Coded[], parentId: string): string {
  const parent = tasks[indexOfId(tasks, parentId)]?.id.trim() ?? parentId.trim();
  const prefix = `${taskKey(parent)}.`;
  let max = 0n;
  for (const t of tasks) {
    const key = taskKey(t.id);
    if (!key.startsWith(prefix)) continue;
    const head = /^\d+/.exec(key.slice(prefix.length));
    if (head !== null && BigInt(head[0]) > max) max = BigInt(head[0]);
  }
  return `${parent}.${(max + 1n).toString()}`;
}

/** Nuevo código de cada subtarea cuando `from` pasa a ser `to`: clave anterior → código nuevo (incluye la tarea). */
export function branchRename(tasks: readonly Coded[], index: number, to: string): Map<string, string> {
  const from = (tasks[index] as Coded).id.trim();
  const out = new Map([[taskKey(from), to]]);
  for (const i of descendantIndexes(tasks, index)) {
    const id = (tasks[i] as Coded).id.trim();
    out.set(taskKey(id), `${to}${id.slice(from.length)}`);
  }
  return out;
}
