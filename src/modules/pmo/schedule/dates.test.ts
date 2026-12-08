import { afterEach, describe, expect, it } from 'vitest';
import { addDays, daysBetween } from './dates';

// T309: aritmética de días ISO del cronograma (CR-07, CR-08, CR-09). Sin reloj y sin depender de la zona horaria.

const ORIGINAL_TZ = process.env.TZ;

afterEach(() => {
  if (ORIGINAL_TZ === undefined) delete process.env.TZ;
  else process.env.TZ = ORIGINAL_TZ;
});

const cases = () => ({
  oneDay: daysBetween('2027-03-10', '2027-03-11'),
  fifteen: daysBetween('2027-06-15', '2027-06-30'),
  leap: daysBetween('2028-02-28', '2028-03-01'),
  back: daysBetween('2027-06-30', '2027-06-25'),
  same: daysBetween('2027-03-10', '2027-03-10'),
  // Cruza el cambio de horario de EE. UU. (2027-03-14). No discrimina por sí solo: con aritmética local saldrían
  // 47 h (1,96 días) y el redondeo de `daysBetween` lo devuelve a 2. El falsador de la aritmética local es la zona al
  // este de UTC (prueba de Asia/Tokyo).
  dst: daysBetween('2027-03-13', '2027-03-15'),
  plus14: addDays('2027-03-01', 14),
  minus: addDays('2027-03-01', -1),
  leapAdd: addDays('2028-02-28', 1),
  yearEnd: addDays('2027-12-31', 1),
});

describe('dates', () => {
  it('daysBetween da b − a en días de calendario', () => {
    expect(daysBetween('2027-03-10', '2027-03-11')).toBe(1);
    expect(daysBetween('2027-06-15', '2027-06-30')).toBe(15);
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
    expect(daysBetween('2027-02-28', '2027-03-01')).toBe(1);
    expect(daysBetween('2027-06-30', '2027-06-25')).toBe(-5);
    expect(daysBetween('2027-03-10', '2027-03-10')).toBe(0);
  });

  it('addDays suma y resta días de calendario', () => {
    expect(addDays('2027-03-01', 14)).toBe('2027-03-15');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
    expect(addDays('2027-03-01', 0)).toBe('2027-03-01');
  });

  it('da lo mismo con TZ=America/Tegucigalpa, TZ=America/New_York y TZ=UTC', () => {
    process.env.TZ = 'UTC';
    const utcOffset = new Date(2027, 2, 10).getTimezoneOffset();
    const utc = cases();
    process.env.TZ = 'America/Tegucigalpa';
    // La zona cambió de verdad (si no, la prueba no probaría nada).
    expect(new Date(2027, 2, 10).getTimezoneOffset()).not.toBe(utcOffset);
    const honduras = cases();
    process.env.TZ = 'America/New_York';
    const newYork = cases();
    expect(honduras).toEqual(utc);
    expect(newYork).toEqual(utc);
    expect(utc).toEqual({
      oneDay: 1,
      fifteen: 15,
      leap: 2,
      back: -5,
      same: 0,
      dst: 2,
      plus14: '2027-03-15',
      minus: '2027-02-28',
      leapAdd: '2028-02-29',
      yearEnd: '2028-01-01',
    });
  });

  it('al este de UTC (Asia/Tokyo) también: la medianoche local cae el día anterior en UTC', () => {
    process.env.TZ = 'UTC';
    const utc = cases();
    process.env.TZ = 'Asia/Tokyo';
    // La zona cambió de verdad y queda al este de UTC (desfase negativo).
    expect(new Date(2027, 2, 1).getTimezoneOffset()).toBeLessThan(0);
    // Con `new Date(y, m − 1, d)` la medianoche local es 2027-02-28T15:00Z y daría «2027-03-14».
    expect(addDays('2027-03-01', 14)).toBe('2027-03-15');
    expect(cases()).toEqual(utc);
  });

  it('años 0 a 99 no se confunden con 1900–1999', () => {
    expect(daysBetween('0027-03-01', '2027-03-01')).toBe(730_485);
    expect(addDays('0027-03-01', 1)).toBe('0027-03-02');
  });
});
