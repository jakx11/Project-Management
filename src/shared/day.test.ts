import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { localDay } from './day';

// «Hoy» local único (D-12, plan pmo-cronograma §4.6): la fecha local del equipo, la misma en el proceso principal y
// en la interfaz. La zona se fija en cada prueba para no depender de la máquina.

let tz: string | undefined;
beforeEach(() => {
  tz = process.env.TZ;
});
afterEach(() => {
  if (tz === undefined) delete process.env.TZ;
  else process.env.TZ = tz;
});

describe('localDay', () => {
  it('a las 19:30 del 9 en Tegucigalpa (01:30 UTC del 10) es el 9', () => {
    process.env.TZ = 'America/Tegucigalpa';
    expect(localDay(new Date('2027-03-10T01:30:00Z'))).toBe('2027-03-09');
  });

  it('en UTC coincide con la fecha del instante', () => {
    process.env.TZ = 'UTC';
    expect(localDay(new Date('2027-03-10T01:30:00Z'))).toBe('2027-03-10');
  });

  it('rellena mes y día con dos cifras y respeta el cambio de año local', () => {
    process.env.TZ = 'America/Bogota';
    expect(localDay(new Date('2027-01-01T04:59:59Z'))).toBe('2026-12-31');
    expect(localDay(new Date('2027-01-01T05:00:00Z'))).toBe('2027-01-01');
  });
});
