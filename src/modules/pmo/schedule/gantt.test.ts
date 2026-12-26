import { describe, expect, it } from 'vitest';
import { computeSchedule } from './compute';
import { model } from './gantt';
import { schedule, task } from './test-fixtures';
import type { ScheduleData } from './types';

// T315: modelo del Gantt (spec pmo-cronograma CR-23, CR-26; plan §3.1). Offsets en días desde `range.from`; una barra
// va de `from` (día de inicio) a `to` (día siguiente al fin), así que un hito de un día mide 1.

const CUT = '2027-03-10';
const gantt = (s: ScheduleData, cutoff = CUT) => model(s, computeSchedule(s, cutoff), cutoff);

describe('gantt.model', () => {
  it('CR-26 · fases 1 y 3 en dos grupos en orden, filas en el orden de la tabla, rombo, barra base y corte', () => {
    const s = schedule([
      task({
        id: '3',
        phase: 3,
        activity: 'Plan',
        plannedStart: '2027-03-05',
        plannedEnd: '2027-03-20',
        baselineStart: '2027-03-01',
        baselineEnd: '2027-03-15',
      }),
      task({
        id: '1',
        phase: 1,
        activity: 'Arranque',
        plannedStart: '2027-03-01',
        plannedEnd: '2027-03-04',
        baselineStart: '2027-03-01',
        baselineEnd: '2027-03-04',
        progressPct: 100,
      }),
      task({
        id: '2',
        phase: 1,
        activity: 'Kickoff',
        isMilestone: true,
        plannedStart: '2027-03-08',
        plannedEnd: '2027-03-08',
        baselineStart: '2027-03-08',
        baselineEnd: '2027-03-08',
      }),
    ]);
    const g = gantt(s);
    expect(g.range).toEqual({ from: '2027-03-01', to: '2027-03-20' });
    expect(g.cutoffOffset).toBe(9);
    expect(g.groups.map((gr) => [gr.phase, gr.phaseName, gr.rows.map((r) => r.taskId)])).toEqual([
      [1, 'Descubrimiento', ['1', '2']],
      [3, 'Planificación', ['3']],
    ]);
    expect(g.groups[0]?.rows).toEqual([
      {
        taskId: '1',
        label: 'Arranque',
        level: 1,
        status: 'Completada',
        isMilestone: false,
        bar: { from: 0, to: 4 },
        baseline: { from: 0, to: 4 },
      },
      {
        taskId: '2',
        label: 'Kickoff',
        level: 1,
        status: 'Atrasada',
        isMilestone: true,
        bar: { from: 7, to: 8 },
        baseline: { from: 7, to: 8 },
      },
    ]);
    expect(g.groups[1]?.rows[0]).toMatchObject({
      status: 'En riesgo',
      bar: { from: 4, to: 20 },
      baseline: { from: 0, to: 15 },
    });
  });

  it('CR-23 · sin inicio o sin fin planificado → sin barra; sin fechas base → sin barra base', () => {
    const s = schedule([
      task({ id: '1', plannedStart: '2027-03-01', plannedEnd: '2027-03-02' }),
      task({ id: '2' }),
      task({ id: '3', plannedStart: '2027-03-05' }),
      task({ id: '4', plannedEnd: '2027-03-06', baselineEnd: '2027-03-07' }),
    ]);
    const rows = gantt(s).groups[0]?.rows ?? [];
    expect(rows.map((r) => [r.taskId, r.bar, r.baseline])).toEqual([
      ['1', { from: 0, to: 2 }, null],
      ['2', null, null],
      ['3', null, null],
      ['4', null, null],
    ]);
  });

  it('el rango abarca el corte para que su línea siempre se vea', () => {
    const s = schedule([task({ id: '1', plannedStart: '2027-04-01', plannedEnd: '2027-04-10' })]);
    const before = gantt(s, '2027-03-25');
    expect(before.range).toEqual({ from: '2027-03-25', to: '2027-04-10' });
    expect(before.cutoffOffset).toBe(0);
    expect(before.groups[0]?.rows[0]?.bar).toEqual({ from: 7, to: 17 });
    const after = gantt(s, '2027-05-01');
    expect(after.range).toEqual({ from: '2027-04-01', to: '2027-05-01' });
    expect(after.cutoffOffset).toBe(30);
  });

  it('el rango abarca las fechas base: una base anterior al plan no queda con offset negativo', () => {
    const s = schedule([
      task({
        id: '1',
        plannedStart: '2027-03-01',
        plannedEnd: '2027-03-10',
        baselineStart: '2027-02-01',
        baselineEnd: '2027-02-10',
      }),
    ]);
    const g = gantt(s);
    expect(g.range).toEqual({ from: '2027-02-01', to: '2027-03-10' });
    expect(g.groups[0]?.rows[0]?.baseline).toEqual({ from: 0, to: 10 });
    expect(g.groups[0]?.rows[0]?.bar).toEqual({ from: 28, to: 38 });
  });

  it('sin ninguna fecha plan ni base: sin rango ni corte, pero con las filas', () => {
    const g = gantt(schedule([task({ id: '1', phase: 2 })]));
    expect(g.range).toBeNull();
    expect(g.cutoffOffset).toBeNull();
    expect(g.groups).toEqual([
      {
        phase: 2,
        phaseName: 'Inicio',
        rows: [
          {
            taskId: '1',
            label: 'Actividad 1',
            level: 1,
            status: 'No iniciada',
            isMilestone: false,
            bar: null,
            baseline: null,
          },
        ],
      },
    ]);
    expect(gantt(schedule([]))).toEqual({ range: null, cutoffOffset: null, groups: [] });
  });
});
