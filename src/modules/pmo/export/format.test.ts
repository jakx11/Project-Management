import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PARAMS_HEADERS, SHEET_HEADERS, SHEET_ORDER } from './format';

// Principio 24: la página del wiki es la fuente del formato; esta prueba la lee y la compara con el código.
const PAGE = readFileSync(
  path.resolve(__dirname, '../../../../02-DOCS/wiki/pmo/formato-excel-pulse.md'),
  'utf8',
);

/** Hojas «### N. Hoja» en orden, y las columnas de las que tienen tabla `| # | Columna | Origen |`. */
function pageSheets(): { order: string[]; columns: Map<string, string[]> } {
  const order: string[] = [];
  const columns = new Map<string, string[]>();
  let sheet: string | null = null;
  let current: string[] | null = null;
  for (const line of PAGE.split(/\r?\n/)) {
    const heading = /^#{2,3} (?:\d+\. )?(.+?)(?: \(.*\))?$/.exec(line);
    if (heading?.[1] !== undefined) {
      sheet = /^### \d+\. /.test(line) ? heading[1] : null;
      if (sheet !== null) order.push(sheet);
      current = null;
      continue;
    }
    if (line === '| # | Columna | Origen |' && sheet !== null) {
      current = [];
      columns.set(sheet, current);
      continue;
    }
    const row = /^\| (\d+) \| (.+?) \| .* \|$/.exec(line);
    if (row?.[2] !== undefined && current !== null) current.push(row[2]);
  }
  return { order, columns };
}

describe('formato del Excel = página de T030 (CA-24, principio 24)', () => {
  it('las 8 hojas visibles, en el orden de la página', () => {
    expect(SHEET_ORDER).toEqual(pageSheets().order);
  });

  it('la página tiene una tabla de columnas por cada hoja de datos (7)', () => {
    expect([...pageSheets().columns.keys()]).toEqual(Object.keys(SHEET_HEADERS));
  });

  it.each([...pageSheets().columns.entries()])(
    'la hoja %s tiene los encabezados de la página, en orden',
    (sheet, columns) => {
      expect(SHEET_HEADERS[sheet as keyof typeof SHEET_HEADERS]).toEqual(columns);
    },
  );

  it('la hoja Parámetros usa los encabezados de la página', () => {
    expect(PAGE).toContain(`| ${PARAMS_HEADERS.ranges.join(' | ')} |`);
    expect(PAGE).toContain(`| ${PARAMS_HEADERS.weights.join(' | ')} |`);
    expect(PAGE).toContain(`«${PARAMS_HEADERS.source}»`);
  });
});
