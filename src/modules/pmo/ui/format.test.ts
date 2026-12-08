import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { localDay } from '../../../shared/day';
import { todayIso } from './format';

// D-12 (plan pmo-cronograma §4.6): la interfaz usa el mismo «hoy» local que el proceso principal.

let tz: string | undefined;
beforeEach(() => {
  tz = process.env.TZ;
  process.env.TZ = 'America/Tegucigalpa';
});
afterEach(() => {
  if (tz === undefined) delete process.env.TZ;
  else process.env.TZ = tz;
});

describe('todayIso', () => {
  it('a las 19:30 del 9 en Tegucigalpa (01:30 UTC del 10) es el 9, igual que localDay', () => {
    const at = new Date('2027-03-10T01:30:00Z');
    expect(todayIso(at)).toBe('2027-03-09');
    expect(todayIso(at)).toBe(localDay(at));
  });

  it('sin argumento usa el instante actual', () => {
    expect(todayIso()).toBe(localDay(new Date()));
  });
});
