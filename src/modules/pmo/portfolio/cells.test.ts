import { describe, expect, it } from 'vitest';
import {
  ERROR_CELL,
  MAX_TEXT_LENGTH,
  parseDate,
  matchList,
  parseNumber,
  parsePercent,
  parsePercentCell,
  percentPoints,
  parseRating,
  parseText,
  parseUsd,
  tolerantKey,
  type Raw,
} from './cells';

// Casos 15 a 21 de la sección 12 de la página del formato de lectura: tipos tolerantes, valor inesperado = vacío.

const ok = <T>(value: T) => ({ value });
const bad = { value: null, problem: 'unexpected' };

describe('tolerantKey', () => {
  it('quita tildes, mayúsculas, espacios y signos', () => {
    expect(tolerantKey('  Probabilidad (1-5) ')).toBe('probabilidad15');
    expect(tolerantKey('PC1 – Listo para el kickoff')).toBe(tolerantKey('PC1 Listo para el kickoff'));
    expect(tolerantKey('N/A')).toBe(tolerantKey('N-A'));
    expect(tolerantKey('ATENCIÓN')).toBe('atencion');
  });
});

describe('parseText', () => {
  it('recorta, convierte número y booleano, y deja vacío lo vacío', () => {
    expect(parseText('  hola ')).toEqual(ok('hola'));
    expect(parseText(700)).toEqual(ok('700'));
    expect(parseText(true)).toEqual(ok('true'));
    expect(parseText('   ')).toEqual(ok(null));
    expect(parseText(null)).toEqual(ok(null));
  });

  it('una fecha o un error en una columna de texto es inesperado', () => {
    expect(parseText(new Date('2027-01-01T00:00:00Z'))).toEqual(bad);
    expect(parseText(ERROR_CELL)).toEqual(bad);
    expect(parseText(Number.NaN)).toEqual(bad);
  });

  it('conserva como texto lo que empieza con =, +, - o @ (nunca se evalúa)', () => {
    for (const t of ['=1+1', '+SUMA(A1)', '-2', '@x', '=HYPERLINK("http://x")']) {
      expect(parseText(t)).toEqual(ok(t));
    }
  });

  it('recorta lo que pasa de 5 000 caracteres y lo marca', () => {
    const result = parseText('a'.repeat(MAX_TEXT_LENGTH + 10));
    expect(result.problem).toBe('truncated');
    expect(result.value).toHaveLength(MAX_TEXT_LENGTH);
    expect(parseText('a'.repeat(MAX_TEXT_LENGTH)).problem).toBeUndefined();
  });
});

describe('parseRating', () => {
  it('acepta enteros de 1 a 5, también como texto o con .0', () => {
    expect(parseRating(3)).toEqual(ok(3));
    expect(parseRating('3')).toEqual(ok(3));
    expect(parseRating(' 5 ')).toEqual(ok(5));
    expect(parseRating(3.0)).toEqual(ok(3));
    expect(parseRating('3.0')).toEqual(ok(3));
    expect(parseRating(null)).toEqual(ok(null));
  });

  it('3.5, 0, 6 y texto no numérico son inesperados', () => {
    for (const v of [3.5, 0, 6, -1, 'tres', true, Number.NaN]) expect(parseRating(v)).toEqual(bad);
  });
});

describe('parseUsd / parseNumber', () => {
  it('importe: número, texto con $ y comas, y vacío', () => {
    expect(parseUsd(1250.5)).toEqual(ok(1250.5));
    expect(parseUsd('$1,250.50')).toEqual(ok(1250.5));
    expect(parseUsd(' 0 ')).toEqual(ok(0));
    expect(parseUsd('')).toEqual(ok(null));
  });

  it('importe: «1.250.000», negativo, 1e15 y texto no numérico son inesperados', () => {
    for (const v of [
      '1.250.000',
      -5,
      '-5',
      1e15,
      1_000_000_000_001,
      'abc',
      '12abc',
      Number.POSITIVE_INFINITY,
    ]) {
      expect(parseUsd(v)).toEqual(bad);
    }
    expect(parseUsd(1_000_000_000_000)).toEqual(ok(1_000_000_000_000));
  });

  it('número: admite negativos y las mismas reglas de texto', () => {
    expect(parseNumber(-2.5)).toEqual(ok(-2.5));
    expect(parseNumber('-2.5')).toEqual(ok(-2.5));
    expect(parseNumber('1.250.000')).toEqual(bad);
    expect(parseNumber(new Date())).toEqual(bad);
  });
});

describe('parsePercent', () => {
  it('guarda de 0 a 100: ≤ 1 es fracción, de 1 a 100 son puntos', () => {
    expect(parsePercent(0.3)).toEqual(ok(30));
    expect(parsePercent(30)).toEqual(ok(30));
    expect(parsePercent(1)).toEqual(ok(100));
    expect(parsePercent(100)).toEqual(ok(100));
    expect(parsePercent(0)).toEqual(ok(0));
    expect(parsePercent(0.07)).toEqual(ok(7));
  });

  it('un texto con % es siempre puntos', () => {
    expect(parsePercent('30%')).toEqual(ok(30));
    expect(parsePercent('0.5%')).toEqual(ok(0.5));
    expect(parsePercent('0.5')).toEqual(ok(50));
  });

  it('fuera de 0 a 100 es inesperado', () => {
    for (const v of [150, -5, '150%', 'mucho', '101']) expect(parsePercent(v)).toEqual(bad);
  });
});

// C-3 de pmo-cronograma: el % del libro del cronograma se lee por el formato de la celda (formato-libro-cronograma
// §4 «% avance» y casos de §9.7). `parsePercent` no cambia.
describe('parsePercentCell', () => {
  it('los cinco casos de §9.7', () => {
    expect(parsePercentCell(0.5, true)).toEqual({ value: 50 });
    expect(parsePercentCell(1.2, true)).toEqual({ value: 100, mark: 'clamped' });
    expect(parsePercentCell(30, false)).toEqual({ value: 30 });
    expect(parsePercentCell('50 %', false)).toEqual({ value: 50 });
    expect(parsePercentCell(-0.1, false)).toEqual({ value: null, mark: 'bad' });
  });

  it('con formato de porcentaje el número siempre es fracción', () => {
    expect(parsePercentCell(1, true)).toEqual({ value: 100 });
    expect(parsePercentCell(0, true)).toEqual({ value: 0 });
    expect(parsePercentCell(0.07, true)).toEqual({ value: 7 });
    expect(parsePercentCell(30, true)).toEqual({ value: 100, mark: 'clamped' });
    expect(parsePercentCell(-0.1, true)).toEqual({ value: null, mark: 'bad' });
  });

  it('sin formato sigue la regla de parsePercent (≤ 1 es fracción; mayor son puntos)', () => {
    expect(parsePercentCell(0.3, false)).toEqual({ value: 30 });
    expect(parsePercentCell(1, false)).toEqual({ value: 100 });
    expect(parsePercentCell(100, false)).toEqual({ value: 100 });
    expect(parsePercentCell('0.5', false)).toEqual({ value: 50 });
    expect(parsePercentCell(120, false)).toEqual({ value: 100, mark: 'clamped' });
  });

  it('un texto con «%» son puntos, con o sin formato', () => {
    expect(parsePercentCell('30%', true)).toEqual({ value: 30 });
    expect(parsePercentCell('0.5%', false)).toEqual({ value: 0.5 });
    expect(parsePercentCell('150 %', false)).toEqual({ value: 100, mark: 'clamped' });
    expect(parsePercentCell('-5 %', false)).toEqual({ value: null, mark: 'bad' });
  });

  it('coma decimal en un texto con «%» (es-ES): «50,5 %» son 50,5 puntos', () => {
    expect(parsePercentCell('50,5 %', false)).toEqual({ value: 50.5 });
    expect(parsePercentCell('50,5%', true)).toEqual({ value: 50.5 });
    expect(parsePercentCell('0,5 %', false)).toEqual({ value: 0.5 });
    expect(parsePercentCell('150,5 %', false)).toEqual({ value: 100, mark: 'clamped' });
  });

  it('percentPoints da el valor sin recortar (para avisar «era 120 %»)', () => {
    expect(percentPoints(1.2, true)).toBe(120);
    expect(percentPoints('150,5 %', false)).toBe(150.5);
    expect(percentPoints('mucho', false)).toBeNull();
  });

  it('vacío es vacío sin marca; lo no numérico es vacío con marca bad', () => {
    expect(parsePercentCell(null, true)).toEqual({ value: null });
    expect(parsePercentCell('  ', false)).toEqual({ value: null });
    const unusable: Raw[] = [
      'mucho',
      '%',
      ERROR_CELL,
      true,
      new Date(0),
      Number.NaN,
      Number.POSITIVE_INFINITY,
    ];
    for (const v of unusable) {
      expect(parsePercentCell(v, false)).toEqual({ value: null, mark: 'bad' });
      expect(parsePercentCell(v, true)).toEqual({ value: null, mark: 'bad' });
    }
  });
});

describe('parseDate', () => {
  const day = (iso: string) => ok(iso);

  it('celda de fecha (UTC), número de serie, aaaa-mm-dd y dd/mm/aaaa con día primero', () => {
    expect(parseDate(new Date('2027-03-04T00:00:00.000Z'))).toEqual(day('2027-03-04'));
    expect(parseDate(46_450)).toEqual(day('2027-03-04'));
    expect(parseDate('2027-03-04')).toEqual(day('2027-03-04'));
    expect(parseDate('2027-03-04T10:30:00Z')).toEqual(day('2027-03-04'));
    expect(parseDate('2027-03-04 10:30')).toEqual(day('2027-03-04'));
    expect(parseDate('04/03/2027')).toEqual(day('2027-03-04'));
    expect(parseDate('4-3-2027')).toEqual(day('2027-03-04'));
    expect(parseDate('04.03.2027')).toEqual(day('2027-03-04'));
    expect(parseDate(null)).toEqual(ok(null));
  });

  it('31/02/2026, el número 5, texto libre y fechas inválidas son inesperados', () => {
    for (const v of ['31/02/2026', '2026-02-30', 5, 19_999, 90_001, 'pronto', new Date(Number.NaN), true]) {
      expect(parseDate(v)).toEqual(bad);
    }
    expect(parseDate(20_000).problem).toBeUndefined();
    expect(parseDate(90_000).problem).toBeUndefined();
  });
});

describe('matchList', () => {
  const STATES = ['Saludable', 'Atención', 'En riesgo', 'Crítico', 'Completado'] as const;

  it('reconoce variantes de mayúsculas, tildes y espacios y devuelve el texto canónico', () => {
    expect(matchList('en riesgo', STATES)).toEqual(ok('En riesgo'));
    expect(matchList('ATENCION', STATES)).toEqual(ok('Atención'));
    expect(matchList(' Completado ', STATES)).toEqual(ok('Completado'));
    expect(matchList('N/A', ['N-A', 'Alta'])).toEqual(ok('N-A'));
  });

  it('vacío es vacío; un sinónimo es desconocido; un tipo que no es texto es inesperado', () => {
    expect(matchList('', STATES)).toEqual(ok(null));
    expect(matchList('Aprobado', STATES)).toEqual({ value: null, problem: 'unknown' });
    expect(matchList(new Date(), STATES)).toEqual(bad);
    expect(matchList(ERROR_CELL, STATES)).toEqual(bad);
  });
});
