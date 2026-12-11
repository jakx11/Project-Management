import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  FIRST_DATA_ROW,
  HEADER_ROW,
  LISTS_SHEET,
  LIST_COLUMNS,
  META_SCHEMA_VERSION,
  PARAMS_HEADERS,
  SHEET_HEADERS,
  SHEET_ORDER,
  SHEET_TEXTS,
  V2_NEW_COLUMNS,
} from './format';
import { COLORS, COLUMN_STYLE, CONDITIONAL, FONTS, ROW_HEIGHTS, SHEET_LOOK, VALIDATIONS } from './style';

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

/** Filas (celdas sin el borde) de la tabla que sigue al encabezado `heading` y cuya primera fila de títulos es `titles`. */
function pageTable(heading: string, titles: string): string[][] {
  const lines = PAGE.split(/\r?\n/);
  const at = lines.findIndex((l) => /^#{2,4} /.test(l) && l.replace(/^#+ /, '') === heading);
  if (at < 0) throw new Error(`falta el apartado «${heading}» en la página`);
  const start = lines.findIndex((l, i) => i > at && l === titles);
  if (start < 0) throw new Error(`falta la tabla «${titles}» bajo «${heading}»`);
  const rows: string[][] = [];
  for (const line of lines.slice(start + 2)) {
    if (!line.startsWith('|')) break;
    rows.push(
      line
        .slice(1, -1)
        .split(' | ')
        .map((c) => c.trim().replace(/^\|\s*|\s*\|$/g, '')),
    );
  }
  return rows;
}

// La página `formato-excel-pulse.md` describe el formato v1; la v2 (spec pmo-cronograma) la define la página de
// cambios `cambios-excel-proyecto-y-copia.md` §1, aprobada, y su fusión en la primera es T361. Mientras tanto, esta
// prueba compara la página v1 con el código SIN el delta de la v2, y el delta con la página de cambios.
const CHANGES = readFileSync(
  path.resolve(__dirname, '../../../../02-DOCS/wiki/pmo/cambios-excel-proyecto-y-copia.md'),
  'utf8',
);
const withoutV2 = (sheet: string, columns: readonly string[]): string[] =>
  columns.filter((c) => V2_NEW_COLUMNS[sheet] !== c);

const clean = (cell: string): string => cell.replace(/^`|`$/g, '');
const fontText = (f: { name: string; size: number; bold?: boolean; italic?: boolean }): string =>
  `${f.name} ${String(f.size)}${f.bold === true ? ' negrita' : ''}${f.italic === true ? ' cursiva' : ''}`;
const comma = (n: number): string => String(n).replace('.', ',');

describe('formato del Excel = página de T030 (CA-24, principio 24)', () => {
  it('las 9 hojas visibles, en el orden de la página', () => {
    expect(SHEET_ORDER).toEqual(pageSheets().order);
  });

  it('la página tiene una tabla de columnas por cada hoja de datos (7)', () => {
    expect([...pageSheets().columns.keys()]).toEqual(Object.keys(SHEET_HEADERS));
  });

  it.each([...pageSheets().columns.entries()])(
    'la hoja %s tiene los encabezados de la página, en orden',
    (sheet, columns) => {
      expect(withoutV2(sheet, SHEET_HEADERS[sheet as keyof typeof SHEET_HEADERS])).toEqual(columns);
    },
  );

  it('la hoja Parámetros usa los encabezados de la página', () => {
    expect(PAGE).toContain(`| ${PARAMS_HEADERS.budget.join(' | ')} |`);
    expect(PAGE).toContain(`| ${PARAMS_HEADERS.duration.join(' | ')} |`);
    expect(PAGE).toContain(`| ${PARAMS_HEADERS.weights.join(' | ')} |`);
    expect(PAGE).toContain(`«${PARAMS_HEADERS.source}»`);
    for (const band of PARAMS_HEADERS.bands) expect(PAGE).toContain(`«${band}»`);
  });
});

describe('estilo del Excel = página (colores, fuentes, congelado, anchos, pestañas, reglas, listas)', () => {
  it('la disposición: título en la fila 1, subtítulo en la 2, encabezado en la 4, datos desde la 5', () => {
    expect([HEADER_ROW, FIRST_DATA_ROW]).toEqual([4, 5]);
    expect(PAGE).toMatch(/encabezado en la \*\*fila 4\*\*/);
    expect(PAGE).toMatch(/datos desde la \*\*fila 5\*\*/);
    expect(PAGE).toMatch(/20 primeras filas/);
  });

  it('colores y fuentes', () => {
    const table = new Map(pageTable('Colores y fuentes', '| Elemento | Valor |').map((r) => [r[0], r[1]]));
    const expected: Record<string, string> = {
      'Título: color': COLORS.title,
      'Título: fuente': fontText(FONTS.title),
      'Subtítulo: color': COLORS.subtitle,
      'Subtítulo: fuente': fontText(FONTS.subtitle),
      'Encabezado: relleno': COLORS.header,
      'Encabezado: texto': COLORS.headerText,
      'Encabezado: fuente': fontText(FONTS.header),
      Borde: COLORS.border,
      'Dato: color': COLORS.data,
      'Dato: fuente': fontText(FONTS.data),
      'Calculada: relleno': COLORS.calc,
      'Calculada: texto': COLORS.calcText,
      'Peso: relleno': COLORS.weightFill,
      'Peso: texto': COLORS.weightText,
      'Alerta (rojo)': COLORS.red,
      'Atención (ámbar)': COLORS.amber,
      'Bien (verde)': COLORS.green,
      'Neutro (gris)': COLORS.grey,
      'En riesgo (naranja)': COLORS.orange,
      'Alto de fila: título': comma(ROW_HEIGHTS.title),
      'Alto de fila: subtítulo': comma(ROW_HEIGHTS.subtitle),
      'Alto de fila: encabezado': comma(ROW_HEIGHTS.header),
    };
    expect(Object.fromEntries(table)).toEqual(Object.fromEntries(Object.entries(expected)));
  });

  it('pestaña, congelado y cuadrícula de cada hoja', () => {
    const rows = pageTable(
      'Hojas: pestaña, congelado y cuadrícula',
      '| Hoja | Pestaña | Columnas congeladas | Filas congeladas | Cuadrícula | Hasta la fila |',
    );
    expect(rows.map((r) => r[0])).toEqual([...Object.keys(SHEET_LOOK)]);
    for (const [name, tab, cols, frozenRows, grid, last] of rows) {
      const look = SHEET_LOOK[name as keyof typeof SHEET_LOOK];
      expect([tab, cols, frozenRows, grid, last]).toEqual([
        look.tab,
        String(look.freezeColumns),
        String(look.freezeRows),
        look.gridlines ? 'sí' : 'no',
        look.lastRow === null ? '—' : String(look.lastRow),
      ]);
    }
  });

  it('anchos, tipo (dato o calculada) y ajuste de texto de cada columna', () => {
    const rows = pageTable('Anchos y tipo de columna', '| Hoja | Columna | Ancho | Tipo | Ajuste de texto |');
    const fromCode = Object.entries(COLUMN_STYLE).flatMap(([sheet, columns]) =>
      Object.entries(columns)
        .filter(([column]) => V2_NEW_COLUMNS[sheet] !== column)
        .map(([column, s]) => [
          sheet,
          column,
          String(s.width),
          // v2: el % de avance del cronograma es calculado; la página v1 aún dice «dato».
          s.calc === true && !(sheet === 'Proyectos' && column === '% avance del cronograma')
            ? 'calculada'
            : 'dato',
          s.wrap === true ? 'sí' : 'no',
        ]),
    );
    expect(rows).toEqual(fromCode);
    // y cada columna del formato tiene su fila (ninguna se queda sin estilo)
    for (const [sheet, headers] of Object.entries(SHEET_HEADERS))
      expect(Object.keys(COLUMN_STYLE[sheet as keyof typeof COLUMN_STYLE])).toEqual([...headers]);
    expect(Object.keys(COLUMN_STYLE.Proyectos)).toContain('% avance del cronograma');
  });

  it('formato condicional', () => {
    const rows = pageTable('Formato condicional', '| Hoja | Columna | Cuando | Color |');
    expect(rows).toEqual(CONDITIONAL.map((r) => [r.sheet, r.column, r.when, r.color]));
  });

  it('listas desplegables y validaciones', () => {
    const rows = pageTable(
      'Listas desplegables y validaciones',
      '| Hoja | Columna | Regla | Origen | Mensaje |',
    );
    // v2: la validación de captura del % se quita (página de cambios §1.1); la página v1 aún la trae.
    const kept = rows.filter((r) => !(r[0] === 'Proyectos' && r[1] === '% avance del cronograma'));
    expect(kept.length).toBe(rows.length - 1);
    expect(kept.map((r) => r.map(clean))).toEqual(
      VALIDATIONS.map((v) => [v.sheet, v.column, v.rule, v.source, v.message]),
    );
  });

  it('hoja Listas: una columna por lista, con su encabezado y sus valores', () => {
    const rows = pageTable('Hoja Listas', '| Columna | Encabezado | Valores |');
    expect(LISTS_SHEET).toBe('Listas');
    expect(rows).toEqual(
      LIST_COLUMNS.map((c, i) => [String.fromCharCode(65 + i), c.header, c.values.join('; ')]),
    );
  });

  it('título y subtítulo de cada hoja de datos están en la página', () => {
    const rows = pageTable('Títulos', '| Hoja | Título | Subtítulo |');
    expect(rows).toEqual(Object.entries(SHEET_TEXTS).map(([sheet, t]) => [sheet, t.title, t.subtitle]));
  });
});

describe('formato v2 del Excel = página de cambios §1 (pmo-cronograma)', () => {
  it('las dos columnas nuevas, `_meta` v2, el % sin validación y su ancho están en la página de cambios', () => {
    expect(META_SCHEMA_VERSION).toBe(2);
    expect(CHANGES).toContain('*Hoja oculta `_meta`*, `schemaVersion` | `1` | `2` |');
    expect(SHEET_HEADERS.Proyectos.at(-1)).toBe('Origen del % de avance');
    expect(SHEET_HEADERS.Hitos.at(-1)).toBe('Origen');
    expect(CHANGES).toContain('«Origen del % de avance» (Proyectos) y «Origen» (Hitos), al final de su hoja');
    expect(CHANGES).toContain('«Origen del % de avance» 24, calculada; «Origen» 24, calculada');
    expect(COLUMN_STYLE.Proyectos['Origen del % de avance']).toEqual({ width: 24, calc: true });
    expect(COLUMN_STYLE.Hitos['Origen']).toEqual({ width: 24, calc: true });
    expect(CHANGES).toContain('ancho 12, **calculada**');
    expect(COLUMN_STYLE.Proyectos['% avance del cronograma']).toEqual({ width: 12, calc: true });
    expect(CHANGES).toContain('**se quita**');
    expect(VALIDATIONS.some((v) => v.column === '% avance del cronograma')).toBe(false);
    expect(CHANGES).toContain('«Del cronograma»');
    expect(CHANGES).toContain('«Referencia (capturado a mano)»');
  });
});
