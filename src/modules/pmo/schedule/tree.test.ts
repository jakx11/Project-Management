import { describe, expect, it } from 'vitest';
import { computeSchedule } from './compute';
import { model } from './gantt';
import { nextStepTaskId, stepGroups } from './groups';
import { schedule, task } from './test-fixtures';
import {
  branchRename,
  compareCodes,
  descendantIndexes,
  leavesOf,
  levelsOf,
  MAX_LEVEL,
  nextChildId,
  nextMacroId,
  normalizeSchedule,
  rollUp,
} from './tree';
import { digest } from './vigentes';

// Árbol de tareas (spec cambios-2-3, CR-02, 04, 05 y 06). Datos inventados.

const ids = (tasks: readonly { id: string }[]) => tasks.map((t) => t.id);
const coded = (...codes: string[]) => codes.map((id) => task({ id }));

describe('árbol de tareas', () => {
  it('ordena M-2 antes que M-10 y cada subtarea bajo su padre', () => {
    const s = schedule(coded('M-10', 'M-2.10', 'M-2', 'M-2.2', 'M-2.2.1', 'M-1'));
    expect(ids(normalizeSchedule(s).tasks)).toEqual(['M-1', 'M-2', 'M-2.2', 'M-2.2.1', 'M-2.10', 'M-10']);
  });

  it('no mueve de sitio los códigos de otra familia', () => {
    const s = schedule(coded('M-1', 'M-2', '7', 'P1-01'));
    expect(normalizeSchedule(s)).toBe(s);
    expect(ids(normalizeSchedule(schedule(coded('M-10', '7', 'M-2'))).tasks)).toEqual(['M-2', '7', 'M-10']);
  });

  it('ordena los pasos de planta por número', () => {
    expect(compareCodes('P2-01', 'P10-01')).toBeLessThan(0);
    expect(compareCodes('P8-04.1', 'P8-05')).toBeLessThan(0);
  });

  it('una tarea cuyo padre no existe se muestra como principal', () => {
    expect(levelsOf(coded('M-1', 'M-1.1.1', 'M-3.1'))).toEqual([1, 1, 1]);
  });

  it('admite diez niveles contando la principal', () => {
    const codes = Array.from({ length: MAX_LEVEL }, (_, i) => `1${'.1'.repeat(i)}`);
    expect(levelsOf(coded(...codes)).at(-1)).toBe(10);
  });

  it('CR-02 y CR-05 · el número siguiente es el mayor entre las hermanas más uno', () => {
    expect(nextChildId(coded('M-5'), 'M-5')).toBe('M-5.1');
    expect(nextChildId(coded('M-5', 'M-5.1'), 'M-5')).toBe('M-5.2');
    expect(nextChildId(coded('M-5', 'M-5.3'), 'M-5')).toBe('M-5.4');
    expect(nextChildId(coded('M-5', 'M-5.1'), 'M-5.1')).toBe('M-5.1.1');
    expect(nextChildId(coded('P8-04'), 'P8-04')).toBe('P8-04.1');
  });

  it('CR-01 · la siguiente tarea principal es el M-n siguiente', () => {
    expect(nextMacroId(coded('M-1', 'M-2', 'M-3', 'M-4'))).toBe('M-5');
    expect(nextMacroId(coded('M-1', 'M-4.2'))).toBe('M-5');
    expect(nextMacroId(coded('7'))).toBe('M-1');
  });

  it('CR-06 · el padre toma el inicio menor, el fin mayor y el avance ponderado', () => {
    const s = schedule([
      task({ id: 'M-5', activity: 'Padre', owner: 'PMO', progressPct: 90 }),
      task({
        id: 'M-5.1',
        durationDays: 1,
        plannedStart: '2027-01-01',
        plannedEnd: '2027-01-05',
        actualStart: '2027-01-02',
        actualEnd: '2027-01-06',
        progressPct: 100,
      }),
      task({ id: 'M-5.2', durationDays: 3, plannedStart: '2027-01-03', plannedEnd: '2027-01-20' }),
    ]);
    const [parent] = rollUp(s.tasks);
    expect(parent).toMatchObject({
      activity: 'Padre',
      owner: 'PMO',
      plannedStart: '2027-01-01',
      plannedEnd: '2027-01-20',
      actualStart: '2027-01-02',
      actualEnd: null,
      durationDays: 20,
      progressPct: 25,
    });
    const onlyLeaves = computeSchedule(schedule(s.tasks.slice(1)), '2027-01-04');
    expect(computeSchedule(normalizeSchedule(s), '2027-01-04').globalPct).toBe(onlyLeaves.globalPct);
  });

  it('fin real solo cuando todas lo tienen; avance vacío si ninguna registra nada', () => {
    const done = rollUp([
      task({ id: '1' }),
      task({ id: '1.1', actualEnd: '2027-02-01' }),
      task({ id: '1.2', actualEnd: '2027-03-01' }),
    ]);
    expect(done[0]).toMatchObject({ actualEnd: '2027-03-01', progressPct: 100 });
    const empty = rollUp([task({ id: '1', progressPct: 40 }), task({ id: '1.1' })]);
    expect(empty[0]?.progressPct).toBeNull();
  });

  it('calcula de abajo hacia arriba sobre las tareas sin subtareas', () => {
    const tasks = rollUp([
      task({ id: '1' }),
      task({ id: '1.1' }),
      task({ id: '1.1.1', plannedStart: '2027-05-01', plannedEnd: '2027-05-02', progressPct: 100 }),
      task({ id: '1.2', plannedStart: '2027-04-01', plannedEnd: '2027-04-01', progressPct: 0 }),
    ]);
    expect(tasks[1]).toMatchObject({ plannedStart: '2027-05-01', progressPct: 100 });
    // La principal pondera sus dos hojas (1.1.1 pesa 1 y 1.2 pesa 1), no la intermedia.
    expect(tasks[0]).toMatchObject({ plannedStart: '2027-04-01', plannedEnd: '2027-05-02', progressPct: 50 });
  });

  it('un cronograma sin subtareas y en orden queda intacto', () => {
    const s = schedule(coded('1', '2', '10'));
    expect(normalizeSchedule(s)).toBe(s);
  });

  it('las hojas, las ramas y el cambio de código de la rama', () => {
    const tasks = coded('M-1', 'M-1.1', 'M-1.1.1', 'M-2');
    expect(ids(leavesOf(tasks))).toEqual(['M-1.1.1', 'M-2']);
    expect(descendantIndexes(tasks, 0)).toEqual([1, 2]);
    expect([...branchRename(tasks, 0, 'X').values()]).toEqual(['X', 'X.1', 'X.1.1']);
  });
});

describe('solo las tareas sin subtareas cuentan', () => {
  const tasks = normalizeSchedule(
    schedule([
      task({ id: 'P8-04', phase: 4 }),
      task({
        id: 'P8-04.1',
        phase: 4,
        plannedStart: '2027-01-01',
        plannedEnd: '2027-01-01',
        progressPct: 100,
      }),
      task({ id: 'P8-04.2', phase: 5, plannedStart: '2027-01-02', plannedEnd: '2027-01-02' }),
    ]),
  );

  it('en avance, fases y estados', () => {
    const c = computeSchedule(tasks, '2027-01-01');
    expect(c.globalPct).toBe(50);
    expect(c.phasePct[4]).toBe(100);
    expect(c.phasePct[5]).toBe(0);
    expect(Object.values(c.counts).reduce((a, b) => a + b, 0)).toBe(2);
    expect(c.tasks).toHaveLength(3);
  });

  it('en el digest de hitos y en los pasos de planta', () => {
    expect(digest(tasks)).toMatchObject({ taskCount: 2, globalPct: 50, started: true });
    const step = stepGroups(tasks.tasks, [])[7];
    expect(step).toMatchObject({ indexes: [0, 1, 2], count: 2, pct: 50 });
  });

  it('el siguiente ID de paso ignora las subtareas', () => {
    expect(nextStepTaskId(tasks.tasks, 8)).toBe('P8-05');
  });
});

describe('agrupación por fase', () => {
  it('una subtarea va en el grupo de su tarea principal, con su nivel', () => {
    const s = schedule([
      task({ id: '1', phase: 2 }),
      task({ id: '1.1', phase: 5 }),
      task({ id: '2', phase: 3 }),
    ]);
    const gantt = model(s, computeSchedule(s, '2027-01-01'), '2027-01-01');
    expect(gantt.groups.map((g) => [g.phase, g.rows.map((r) => [r.taskId, r.level])])).toEqual([
      [
        2,
        [
          ['1', 1],
          ['1.1', 2],
        ],
      ],
      [3, [['2', 1]]],
    ]);
  });
});

describe('cambios-2-3 · revisión de cierre', () => {
  it('CR-06: la línea base de la tarea va del inicio más temprano al fin más tardío de sus subtareas', () => {
    const [parent] = rollUp([
      task({ id: '1', baselineStart: '2027-05-01', baselineEnd: '2027-05-02' }),
      task({ id: '1.1', baselineStart: '2027-01-01', baselineEnd: '2027-01-05' }),
      task({ id: '1.2', baselineStart: '2027-01-03', baselineEnd: '2027-01-20' }),
    ]);
    expect(parent).toMatchObject({ baselineStart: '2027-01-01', baselineEnd: '2027-01-20' });
  });

  it('el avance de la tarea se redondea hacia abajo a dos decimales', () => {
    const [parent] = rollUp([
      task({ id: '1' }),
      task({ id: '1.1', progressPct: 100 }),
      task({ id: '1.2', progressPct: 100 }),
      task({ id: '1.3', progressPct: 0 }),
    ]);
    expect(parent?.progressPct).toBe(66.66);
  });
});
