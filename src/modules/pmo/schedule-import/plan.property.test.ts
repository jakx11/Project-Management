import { describe, expect, it } from 'vitest';
import { taskKey } from '../schedule/compute';
import { createRng, randomDay, randomSchedule } from '../schedule/test-fixtures';
import type { IsoDay, PhaseNumber, ScheduleData, Task } from '../schedule/types';
import { keyDateKey, scheduleIssues } from '../schedule/validate';
import type { BookKeyDateRow, BookTaskRow, ScheduleBookRead } from './book-types';
import { planScheduleImport, type ScheduleImportPlan, type ScheduleImportRejection } from './plan';
import { bookOf, bookRow, projectOf } from './test-plan';

// T346, plan pmo-cronograma §5.2 «Importar sin pisar» (G1 §5), capa PURA: para un cronograma `A` y un libro `B`
// aleatorios (semilla fija, 200 casos), (1) todo campo no vacío de `A` queda igual, (2) toda tarea y fecha clave de `A`
// queda igual y en su sitio, (3) lo agregado tiene ID o nombre nuevos, (4) lo que cambió estaba vacío, (5) repetir la
// importación no cambia nada («Nada que importar»), (6) el resultado pasa `scheduleIssues` y (7) nunca pasa de 250 / 12
// (si pasaría, rechaza). Las afirmaciones están escritas aquí, aparte del código; la mutación de control (invertir
// «vacío» o la identidad por ID en `plan.ts`) hace fallar la propiedad, y los mutantes de abajo prueban que la
// comprobación sabe fallar.

const SEED = 20_261_208;
const CASES = 200;

type Rng = () => number;
const int = (rng: Rng, min: number, max: number): number => min + Math.floor(rng() * (max - min + 1));
const chance = (rng: Rng, p: number): boolean => rng() < p;
const pick = <T>(rng: Rng, list: readonly T[]): T => list[int(rng, 0, list.length - 1)] as T;
/** Mismo valor que la app, vacío u otro distinto, en esa proporción. */
const mixed = <T>(rng: Rng, same: T, other: () => T): T | null => {
  const x = rng();
  return x < 0.35 ? same : x < 0.6 ? null : other();
};

const KEY_DATE_NAMES = [
  'Arranque',
  'Cierre del contrato',
  'Auditoría',
  'Pruebas finales',
  'Puesta en marcha',
];

function randomApp(rng: Rng, big: boolean): ScheduleData {
  const s = randomSchedule(rng, big ? 240 : int(rng, 0, 25));
  s.tasks.forEach((t, i) => {
    if (i > 0 && chance(rng, 0.3)) t.dependsOn = String(int(rng, 1, i));
    if (chance(rng, 0.3)) t.owner = null;
    if (chance(rng, 0.4)) t.notes = `Nota ${t.id}`;
  });
  if (chance(rng, 0.6))
    s.baseline = { version: chance(rng, 0.8) ? 'v1' : null, date: chance(rng, 0.7) ? randomDay(rng) : null };
  const names = KEY_DATE_NAMES.slice(0, int(rng, 0, KEY_DATE_NAMES.length));
  s.keyDates = names.map((name) => ({
    name,
    plannedDate: chance(rng, 0.7) ? randomDay(rng) : null,
    actualDate: chance(rng, 0.3) ? randomDay(rng) : null,
    linkedTaskId: s.tasks.length > 0 && chance(rng, 0.5) ? (s.tasks[0]?.id ?? null) : null,
  }));
  expect(scheduleIssues(s)).toEqual([]);
  return s;
}

const orderedPair = (rng: Rng): [IsoDay, IsoDay] => {
  const start = randomDay(rng);
  const end = new Date(Date.parse(`${start}T00:00:00Z`) + int(rng, 0, 20) * 86_400_000)
    .toISOString()
    .slice(0, 10);
  return [start, end];
};

function rowFor(rng: Rng, id: string, t: Task | undefined, ids: readonly string[]): BookTaskRow {
  const [ps, pe] = orderedPair(rng);
  const [as, ae] = orderedPair(rng);
  const pct = [null, 0, 20, 50, 100] as const;
  const isMilestone = t === undefined || chance(rng, 0.5) ? chance(rng, 0.4) : t.isMilestone;
  return bookRow({
    id,
    phase: chance(rng, 0.08)
      ? null
      : ((t !== undefined && chance(rng, 0.7) ? t.phase : int(rng, 1, 7)) as PhaseNumber),
    activity: t !== undefined && chance(rng, 0.7) ? t.activity : `Otra actividad ${id.trim()}`,
    owner: mixed(rng, t?.owner ?? null, () => `Responsable ${String(int(rng, 6, 9))}`),
    front: mixed(rng, t?.front ?? null, () => 'Frente'),
    isMilestone,
    dependsOn: chance(rng, 0.4) ? pick(rng, [...ids, 'ZZ', id.trim()]) : null,
    durationDays: mixed(rng, t?.durationDays ?? null, () => int(rng, 0, 40)),
    plannedStart: mixed(rng, t?.plannedStart ?? null, () => ps),
    plannedEnd: mixed(rng, t?.plannedEnd ?? null, () => pe),
    actualStart: mixed(rng, t?.actualStart ?? null, () => as),
    actualEnd: mixed(rng, t?.actualEnd ?? null, () => ae),
    progressPct: mixed(rng, t?.progressPct ?? null, () => pick(rng, pct)),
    baselineStart: mixed(rng, t?.baselineStart ?? null, () => ps),
    baselineEnd: mixed(rng, t?.baselineEnd ?? null, () => pe),
    notes: mixed(rng, t?.notes ?? null, () => 'Nota del libro'),
    acceptanceCriteria: chance(rng, 0.4) ? `Criterio ${id.trim()}` : null,
  });
}

function randomBook(rng: Rng, app: ScheduleData, newTasks: number): ScheduleBookRead {
  const ids = [
    ...app.tasks.map((t) => t.id),
    ...Array.from({ length: newTasks }, (_, i) => `N${String(i + 1)}`),
  ];
  const rows: BookTaskRow[] = [];
  for (const t of app.tasks) {
    if (!chance(rng, 0.7)) continue;
    const spelled = chance(rng, 0.2) ? ` ${t.id} ` : t.id;
    rows.push(rowFor(rng, spelled, t, ids));
  }
  for (let i = 1; i <= newTasks; i++)
    rows.push(rowFor(rng, chance(rng, 0.3) ? ` n${String(i)} ` : `N${String(i)}`, undefined, ids));
  if (rows.length > 0 && chance(rng, 0.1)) rows.push({ ...pick(rng, rows), row: 999 });
  if (chance(rng, 0.1)) rows.push(bookRow({ id: null }));

  const keyDateRows: BookKeyDateRow[] = [];
  for (const k of app.keyDates)
    if (chance(rng, 0.6))
      keyDateRows.push({
        row: 100 + keyDateRows.length,
        name: chance(rng, 0.4) ? ` ${k.name.toUpperCase()}! ` : k.name,
        plannedDate: mixed(rng, k.plannedDate, () => randomDay(rng)),
        actualDate: mixed(rng, k.actualDate, () => randomDay(rng)),
        linkedTaskId: mixed(rng, k.linkedTaskId, () => pick(rng, [...ids, 'ZZ'])),
      });
  for (let i = 0; i < int(rng, 0, 4); i++)
    keyDateRows.push({
      row: 200 + i,
      name: `Fecha nueva ${String(i + 1)}`,
      plannedDate: randomDay(rng),
      actualDate: null,
      linkedTaskId: chance(rng, 0.3) ? 'ZZ' : null,
    });
  return bookOf(rows, {
    keyDateRows,
    project: {
      present: true,
      cutoffDate: chance(rng, 0.5) ? randomDay(rng) : null,
      baselineVersion: pick(rng, [null, 'v1', ' V1 ', 'v2']),
      baselineDate: chance(rng, 0.5) ? randomDay(rng) : null,
    },
  });
}

const isEmptyValue = (v: unknown): boolean => v === null || (typeof v === 'string' && v.trim() === '');

/** Todo lo que el plan prometió para este caso; vacío = se cumple. Escrito aquí, no tomado de `plan.ts`. */
function violations(
  app: ScheduleData,
  book: ScheduleBookRead,
  plan: ScheduleImportPlan | ScheduleImportRejection,
): string[] {
  const out: string[] = [];
  if ('rejected' in plan) {
    if (plan.rejected === 'Unexpected') return ['rechazo Unexpected con datos válidos'];
    if (plan.counts.have + plan.counts.adds <= plan.counts.cap)
      out.push(`rechazo sin pasar del tope: ${JSON.stringify(plan.counts)}`);
    return out;
  }
  const { next } = plan;
  // (7) topes
  if (next.tasks.length > 250) out.push('más de 250 tareas');
  if (next.keyDates.length > 12) out.push('más de 12 fechas clave');
  // (6) válido
  const issues = scheduleIssues(next);
  if (issues.length > 0) out.push(`no pasa scheduleIssues: ${issues[0]?.message ?? ''}`);
  // (2) lo de la app queda igual y en su sitio (misma posición, mismo ID)
  app.tasks.forEach((t, i) => {
    const after = next.tasks[i];
    if (after === undefined || after.id !== t.id) {
      out.push(`la tarea ${t.id} se movió o desapareció`);
      return;
    }
    // (1) y (4): campo a campo, lo no vacío no cambia; si cambió, estaba vacío
    for (const key of Object.keys(t) as (keyof Task)[]) {
      if (after[key] !== t[key] && !isEmptyValue(t[key]))
        out.push(`tarea ${t.id}: ${key} cambió de ${String(t[key])} a ${String(after[key])}`);
    }
  });
  app.keyDates.forEach((k, i) => {
    const after = next.keyDates[i];
    if (after === undefined || after.name !== k.name) {
      out.push(`la fecha clave ${k.name} se movió o desapareció`);
      return;
    }
    for (const key of ['plannedDate', 'actualDate', 'linkedTaskId'] as const)
      if (after[key] !== k[key] && !isEmptyValue(k[key])) out.push(`fecha clave ${k.name}: ${key} cambió`);
  });
  if (next.cutoffDate !== app.cutoffDate && app.cutoffDate !== null) out.push('la fecha de corte cambió');
  const [b0, b1] = [app.baseline, next.baseline];
  if (b0?.version != null && b1?.version !== b0.version) out.push('la versión de la línea base cambió');
  if (b0?.date != null && b1?.date !== b0.date) out.push('la fecha de la línea base cambió');
  // (3) lo agregado es nuevo y no se repite
  const appKeys = new Set(app.tasks.map((t) => taskKey(t.id)));
  const added = next.tasks.slice(app.tasks.length);
  const addedKeys = new Set<string>();
  for (const t of added) {
    const key = taskKey(t.id);
    if (appKeys.has(key) || addedKeys.has(key)) out.push(`la tarea agregada ${t.id} no tiene un ID nuevo`);
    addedKeys.add(key);
  }
  const appNames = new Set(app.keyDates.map((k) => keyDateKey(k.name)));
  const addedNames = new Set<string>();
  for (const k of next.keyDates.slice(app.keyDates.length)) {
    const key = keyDateKey(k.name);
    if (appNames.has(key) || addedNames.has(key))
      out.push(`la fecha clave agregada ${k.name} no tiene un nombre nuevo`);
    addedNames.add(key);
  }
  // El guardia de `scheduleIssues` es una red de seguridad: con datos válidos las reglas del plan bastan y nunca
  // descarta nada (sus motivos son mensajes de `scheduleIssues`, con «Tarea x · Campo: …»).
  for (const s of plan.preview.skipped)
    if (s.reason.includes(' · ')) out.push(`el guardia descartó algo con datos válidos: ${s.reason}`);
  // la vista previa dice la verdad sobre si hay algo que hacer
  const somethingChanged = JSON.stringify(next) !== JSON.stringify(app);
  if (plan.changed !== somethingChanged)
    out.push(
      `changed = ${String(plan.changed)} pero el cronograma ${somethingChanged ? 'cambió' : 'no cambió'}`,
    );
  if (plan.preview.nothingToImport === plan.changed) out.push('nothingToImport contradice changed');
  // (5) idempotencia
  const again = planScheduleImport(book, { project: projectOf(next), today: '2027-03-01' });
  if ('rejected' in again) out.push(`repetir rechaza: ${again.rejected}`);
  else if (again.changed || !again.preview.nothingToImport)
    out.push('repetir la importación todavía cambia algo');
  else if (JSON.stringify(again.next) !== JSON.stringify(next))
    out.push('repetir la importación cambió el resultado');
  return out;
}

interface Case {
  app: ScheduleData;
  book: ScheduleBookRead;
}

function cases(): Case[] {
  const rng = createRng(SEED);
  return Array.from({ length: CASES }, (_, n) => {
    const big = n % 40 === 0;
    const app = randomApp(rng, big);
    const book = randomBook(rng, app, big ? int(rng, 5, 20) : int(rng, 0, 6));
    // Algunos libros no traen nada que importar: el plan debe decirlo.
    return { app, book: n % 10 === 3 ? bookOf([]) : book };
  });
}

const plan = (c: Case): ScheduleImportPlan | ScheduleImportRejection =>
  planScheduleImport(c.book, { project: projectOf(structuredClone(c.app)), today: '2027-03-01' });

describe('propiedad: importar sin pisar (capa pura)', () => {
  it(`${String(CASES)} casos con semilla ${String(SEED)}: no se pisa, no se mueve, lo agregado es nuevo, lo cambiado estaba vacío, repetir no cambia, válido y con topes (CR-33, CR-36, CR-37, CR-39, CR-42)`, () => {
    const seen = {
      adds: 0,
      fills: 0,
      differs: 0,
      skipped: 0,
      rejected: 0,
      accepted: 0,
      notices: 0,
      keyDates: 0,
    };
    cases().forEach((c, n) => {
      const out = plan(c);
      expect(violations(c.app, c.book, out), `caso ${String(n)}`).toEqual([]);
      if ('rejected' in out) {
        seen.rejected++;
        return;
      }
      seen.accepted++;
      seen.adds += out.counts.tasksAdded;
      seen.keyDates += out.counts.keyDatesAdded;
      seen.fills += out.counts.filled;
      seen.differs += out.preview.differs.length;
      seen.skipped += out.preview.skipped.length;
      seen.notices += out.preview.notices.length;
    });
    // El generador recorre los caminos: si no, la propiedad no probaría la fusión entera.
    expect(seen.rejected).toBeGreaterThan(0);
    expect(seen.accepted).toBeGreaterThan(100);
    expect(seen.adds).toBeGreaterThan(50);
    expect(seen.keyDates).toBeGreaterThan(20);
    expect(seen.fills).toBeGreaterThan(200);
    expect(seen.differs).toBeGreaterThan(100);
    expect(seen.skipped).toBeGreaterThan(10);
    expect(seen.notices).toBeGreaterThan(10);
  });

  it('el mismo libro y el mismo proyecto dan el mismo plan (CR-33: puro)', () => {
    for (const c of cases().slice(0, 40)) expect(plan(c)).toEqual(plan(c));
  });
});

describe('control: la comprobación sabe fallar (mutantes de lo que la propiedad vigila)', () => {
  /** Un planificador roto: parte del real y rompe una promesa. */
  const mutants: Record<string, (c: Case, real: ScheduleImportPlan) => ScheduleImportPlan> = {
    // «vacío» invertido: el libro pisa lo que la app ya tiene.
    'pisa un campo no vacío con el del libro': (c, real) => {
      const next = structuredClone(real.next);
      for (const r of c.book.rows) {
        const t = next.tasks.find((x) => taskKey(x.id) === taskKey(r.id ?? ''));
        if (t !== undefined && t.owner !== null && r.owner !== null) t.owner = r.owner;
      }
      return { ...real, next };
    },
    // identidad por ID rota: una tarea que ya existe se vuelve a agregar como nueva.
    'agrega como nueva una tarea que ya existía': (c, real) => {
      const first = c.app.tasks[0];
      if (first === undefined) return real;
      return { ...real, next: { ...real.next, tasks: [...real.next.tasks, { ...first }] } };
    },
    'reordena lo que había': (_c, real) => ({
      ...real,
      next: { ...real.next, tasks: [...real.next.tasks].reverse() },
    }),
    'siempre dice que hay algo que importar': (_c, real) => ({
      ...real,
      changed: true,
      preview: { ...real.preview, nothingToImport: false },
    }),
  };

  for (const [name, mutate] of Object.entries(mutants)) {
    it(`el mutante «${name}» rompe la propiedad en algún caso`, () => {
      let broken = 0;
      for (const c of cases()) {
        const real = plan(c);
        if ('rejected' in real) continue;
        if (violations(c.app, c.book, mutate(c, real)).length > 0) broken++;
      }
      expect(broken).toBeGreaterThan(0);
    });
  }
});
