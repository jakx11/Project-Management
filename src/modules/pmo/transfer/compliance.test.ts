import { describe, expect, it } from 'vitest';
import { addDays } from '../schedule/dates';
import { schedule, task } from '../schedule/test-fixtures';
import { scheduleCompliance } from './compliance';

// T407 · CT-17. Reloj fijo: `today` es dato.

const TODAY = '2027-03-01';
const START = '2027-01-01';
const END = addDays(START, 200);

const withBaseline = (deviation: number) =>
  schedule([
    task({ id: '1', baselineStart: START, baselineEnd: addDays(START, 100), plannedEnd: START }),
    task({
      id: '2',
      baselineStart: addDays(START, 100),
      baselineEnd: END,
      plannedEnd: addDays(END, deviation),
    }),
  ]);

describe('scheduleCompliance · CT-17', () => {
  it('línea base de 200 días y +20 ⇒ 91 %', () => {
    expect(scheduleCompliance(withBaseline(20), TODAY)).toEqual({ pct: 91, source: 'cronograma' });
  });

  it('línea base de 200 días y −10 ⇒ 105 %', () => {
    expect(scheduleCompliance(withBaseline(-10), TODAY)).toEqual({ pct: 105, source: 'cronograma' });
  });

  it('sin desviación ⇒ 100 %', () => {
    expect(scheduleCompliance(withBaseline(0), TODAY).pct).toBe(100);
  });

  it('sin cronograma ⇒ manual', () => {
    expect(scheduleCompliance(null, TODAY)).toEqual({ pct: null, source: 'manual' });
  });

  it('sin línea base ⇒ manual', () => {
    expect(scheduleCompliance(schedule([task({ id: '1', plannedEnd: END })]), TODAY)).toEqual({
      pct: null,
      source: 'manual',
    });
    expect(scheduleCompliance(schedule([]), TODAY).source).toBe('manual');
  });

  it('duración 0 ⇒ manual', () => {
    const s = schedule([task({ id: '1', baselineStart: START, baselineEnd: START, plannedEnd: START })]);
    expect(scheduleCompliance(s, TODAY)).toEqual({ pct: null, source: 'manual' });
  });

  it('línea base con fin antes del inicio (duración negativa) ⇒ manual', () => {
    const s = schedule([task({ id: '1', baselineStart: END, baselineEnd: START, plannedEnd: START })]);
    expect(scheduleCompliance(s, TODAY).source).toBe('manual');
  });

  it('con línea base pero sin fin planificado la desviación no existe ⇒ manual', () => {
    const s = schedule([task({ id: '1', baselineStart: START, baselineEnd: END })]);
    expect(scheduleCompliance(s, TODAY).source).toBe('manual');
  });

  it('una desviación que anula la duración (D + desviación ≤ 0) ⇒ manual', () => {
    expect(scheduleCompliance(withBaseline(-200), TODAY).source).toBe('manual');
    expect(scheduleCompliance(withBaseline(-300), TODAY).source).toBe('manual');
  });
});
