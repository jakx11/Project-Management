import { describe, expect, it } from 'vitest';
import { filterName, filterNumber } from './input-filters';

describe('filterNumber (CA-14)', () => {
  it('deja dígitos, punto de miles y coma decimal', () => {
    expect(filterNumber('1.234.567,89')).toBe('1.234.567,89');
  });
  it('quita letras y símbolos tecleados o pegados', () => {
    expect(filterNumber('12abc3$%')).toBe('123');
    expect(filterNumber('USD 420.000')).toBe('420.000');
  });
  it('admite una sola coma decimal', () => {
    expect(filterNumber('1,5,3')).toBe('1,53');
  });
  it('el signo solo entra al inicio y si el campo lo admite', () => {
    expect(filterNumber('-5', { negative: true })).toBe('-5');
    expect(filterNumber('5-3', { negative: true })).toBe('53');
    expect(filterNumber('-5')).toBe('5');
  });
  it('texto vacío queda vacío', () => {
    expect(filterNumber('')).toBe('');
  });
});

describe('filterName (CA-14, S10)', () => {
  it("deja letras con tildes, espacios y . - ' ,", () => {
    expect(filterName("María-José O'Neil, Jr.")).toBe("María-José O'Neil, Jr.");
    expect(filterName('Ñandú Üñez')).toBe('Ñandú Üñez');
  });
  it('quita dígitos y símbolos', () => {
    expect(filterName('Ana 2 López#@!')).toBe('Ana  López');
  });
});
