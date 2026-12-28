import { describe, expect, it } from 'vitest';
import { fractionAt, plannedPctAt, progressRecord } from './history';
import { task } from './test-fixtures';

describe('historial del avance', () => {
  it('reparte los días de una tarea por igual, con los extremos incluidos', () => {
    expect(fractionAt('2027-01-01', '2027-01-10', '2026-12-31')).toBe(0);
    expect(fractionAt('2027-01-01', '2027-01-10', '2027-01-01')).toBe(0.1);
    expect(fractionAt('2027-01-01', '2027-01-10', '2027-01-05')).toBe(0.5);
    expect(fractionAt('2027-01-01', '2027-01-10', '2027-01-10')).toBe(1);
    expect(fractionAt('2027-01-01', '2027-01-01', '2027-01-01')).toBe(1);
  });

  it('el planificado pesa por duración y es nulo sin línea base', () => {
    const tasks = [
      task({ id: '1', durationDays: 3, baselineStart: '2027-01-01', baselineEnd: '2027-01-03' }),
      task({ id: '2', durationDays: 1, baselineStart: '2027-02-01', baselineEnd: '2027-02-01' }),
    ];
    expect(plannedPctAt(tasks, '2027-01-03', 'baseline')).toBe(75);
    expect(plannedPctAt(tasks, '2027-01-03', 'planned')).toBeNull();
  });

  it('registra el real y el planificado del día; sin tareas no registra', () => {
    const tasks = [
      task({ id: '1', progressPct: 40, baselineStart: '2027-01-01', baselineEnd: '2027-01-02' }),
    ];
    expect(progressRecord(tasks, '2027-01-02')).toEqual({
      day: '2027-01-02',
      plannedPct: 100,
      actualPct: 40,
    });
    expect(progressRecord([], '2027-01-02')).toBeNull();
  });
});
