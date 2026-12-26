import { describe, expect, it } from 'vitest';
import { openSchedule, replaceTask } from './edit';
import { normalizeSchedule } from './tree';
import { emptySchedule, type ScheduleData, type Task } from './types';

// cambios-2-3, revisión de cierre: ningún camino borra lo que una tarea tenía al ganar subtareas.

const task = (id: string, extra: Partial<Task> = {}): Task => ({
  id,
  phase: 4,
  activity: id,
  owner: null,
  front: null,
  dependsOn: null,
  durationDays: null,
  plannedStart: null,
  plannedEnd: null,
  actualStart: null,
  actualEnd: null,
  baselineStart: null,
  baselineEnd: null,
  progressPct: null,
  isMilestone: false,
  notes: null,
  acceptanceCriteria: null,
  ...extra,
});
const DATA = {
  plannedStart: '2026-03-01',
  plannedEnd: '2026-03-31',
  durationDays: 31,
  progressPct: 40,
} satisfies Partial<Task>;
const schedule = (...tasks: Task[]): ScheduleData => ({ ...emptySchedule(), tasks });
const byId = (s: ScheduleData, id: string) => s.tasks.find((t) => t.id === id);

describe('cambiar el código para hacer una subtarea', () => {
  it('la subtarea hereda lo que la madre tenía', () => {
    const before = schedule(task('M-5', DATA), task('M-7'));
    const after = replaceTask(before, 1, task('M-5.1'));
    expect(byId(after, 'M-5')).toMatchObject(DATA);
    expect(byId(after, 'M-5.1')).toMatchObject(DATA);
  });
});

describe('abrir un cronograma guardado antes de las subtareas', () => {
  it('pasa los datos de la madre a la primera subtarea cuando ninguna tiene datos', () => {
    const opened = openSchedule(schedule(task('1', DATA), task('1.1'), task('1.1.1')));
    for (const id of ['1', '1.1', '1.1.1']) expect(byId(opened, id)).toMatchObject(DATA);
  });

  it('con datos en las subtareas manda el cálculo, y sin nada que cambiar devuelve el mismo objeto', () => {
    const own = schedule(task('1', DATA), task('1.1', { progressPct: 10 }));
    expect(openSchedule(own)).toEqual(normalizeSchedule(own));
    const flat = schedule(task('1', DATA), task('2'));
    expect(openSchedule(flat)).toBe(flat);
  });
});

describe('vaciar y cambiar el código a la vez', () => {
  it('lo vaciado no vuelve', () => {
    const before = schedule(task('M-5', DATA), task('M-5.1', DATA));
    const after = replaceTask(before, 1, task('M-5.2'));
    for (const id of ['M-5', 'M-5.2']) expect(byId(after, id)?.progressPct).toBeNull();
  });
});

describe('primera subtarea', () => {
  it('es la de menor código, no la primera de la lista', () => {
    const opened = openSchedule(schedule(task('M-5', DATA), task('M-5.2'), task('M-5.1')));
    expect(byId(opened, 'M-5.1')).toMatchObject(DATA);
    expect(byId(opened, 'M-5.2')?.progressPct).toBeNull();
  });
});

describe('quién hereda', () => {
  it('con dos subtareas vacías y las filas desordenadas, hereda la primera en todos los niveles', () => {
    const opened = openSchedule(schedule(task('1.2'), task('1.1'), task('1.1.1'), task('1', DATA)));
    for (const id of ['1.1', '1.1.1']) expect(byId(opened, id)).toMatchObject(DATA);
    expect(byId(opened, '1.2')?.progressPct).toBeNull();
    expect(byId(opened, '1')?.plannedStart).toBe(DATA.plannedStart);
  });

  it('una subtarea que ya trae un dato hereda el resto al cambiar de código', () => {
    const before = schedule(task('M-5', DATA), task('M-7', { progressPct: 10 }));
    const after = replaceTask(before, 1, task('M-5.1', { progressPct: 10 }));
    expect(byId(after, 'M-5.1')).toMatchObject({ ...DATA, progressPct: 10 });
  });

  it('cambiar el código de una tarea que ya tenía subtareas no reparte sus datos otra vez', () => {
    const before = normalizeSchedule(schedule(task('1'), task('1.1'), task('1.2', DATA)));
    const after = replaceTask(before, 0, { ...(before.tasks[0] as Task), id: '2' });
    expect(byId(after, '2.1')?.plannedStart).toBeNull();
    expect(byId(after, '2.1')?.progressPct).toBeNull();
  });
});
