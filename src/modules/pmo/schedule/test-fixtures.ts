import type { IsoDay, KeyDate, PhaseNumber, ScheduleData, Task } from './types';

// Constructores para las pruebas del cronograma y el generador con semilla fija de las propiedades y del rendimiento
// (plan pmo-cronograma §5.2: sin librería de propiedades, generador escrito en la propia prueba).

/** Una tarea con todo vacío salvo lo que se pase. */
export function task(over: Partial<Task> & { id: string }): Task {
  return {
    phase: 1,
    activity: `Actividad ${over.id}`,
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
    ...over,
  };
}

export function keyDate(over: Partial<KeyDate> & { name: string }): KeyDate {
  return { plannedDate: null, actualDate: null, linkedTaskId: null, ...over };
}

export function schedule(tasks: Task[], over: Partial<ScheduleData> = {}): ScheduleData {
  return { cutoffDate: null, baseline: null, tasks, keyDates: [], ...over };
}

/** PRNG mulberry32: misma semilla, misma secuencia, en [0, 1). */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

type Rng = () => number;
const int = (rng: Rng, min: number, max: number): number => min + Math.floor(rng() * (max - min + 1));
const maybe = <T>(rng: Rng, value: T, p = 0.7): T | null => (rng() < p ? value : null);

/** Un día entre 2027-01-01 y 2027-06-29 (ventana corta para que haya muchos bordes con el corte). */
export function randomDay(rng: Rng): IsoDay {
  const base = Date.UTC(2027, 0, 1);
  return new Date(base + int(rng, 0, 179) * 86_400_000).toISOString().slice(0, 10);
}

const later = (rng: Rng, day: IsoDay): IsoDay =>
  new Date(Date.parse(`${day}T00:00:00Z`) + int(rng, 0, 30) * 86_400_000).toISOString().slice(0, 10);

/** Cronograma aleatorio válido de `size` tareas (con hitos, bordes de % y fechas vacías). */
export function randomSchedule(rng: Rng, size: number): ScheduleData {
  const tasks: Task[] = [];
  for (let i = 1; i <= size; i++) {
    const plannedStart = maybe(rng, randomDay(rng));
    const plannedEnd = maybe(rng, plannedStart === null ? randomDay(rng) : later(rng, plannedStart));
    const actualStart = maybe(rng, randomDay(rng), 0.4);
    const actualEnd = actualStart === null ? null : maybe(rng, later(rng, actualStart), 0.4);
    const pctChoices = [null, 0, 20, 50, 89, 90, 99, 100] as const;
    const isMilestone = rng() < 0.3;
    tasks.push(
      task({
        id: String(i),
        phase: int(rng, 1, 7) as PhaseNumber,
        owner: maybe(rng, `Responsable ${String(int(rng, 1, 5))}`),
        isMilestone,
        durationDays: maybe(rng, int(rng, 0, 40)),
        plannedStart,
        plannedEnd,
        actualStart,
        actualEnd,
        baselineStart: maybe(rng, plannedStart, 0.5),
        baselineEnd: maybe(rng, plannedEnd, 0.5),
        progressPct: pctChoices[int(rng, 0, pctChoices.length - 1)] ?? null,
        acceptanceCriteria: isMilestone ? maybe(rng, `Criterio ${String(i)}`) : null,
      }),
    );
  }
  return schedule(tasks, { cutoffDate: maybe(rng, randomDay(rng), 0.5) });
}
