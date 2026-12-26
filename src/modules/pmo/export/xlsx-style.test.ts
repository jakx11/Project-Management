import type ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WEIGHTED_FACTORS } from '../domain/types';
import type { Project } from '../model';
import { extras } from './ws-extras';
import { HEADER_ROW, FIRST_DATA_ROW, LIST_COLUMNS, LISTS_SHEET, SHEET_HEADERS, SHEET_TEXTS } from './format';
import { PROJECT, ROOT, exportAndLoad, sheetOf } from './test-fixtures';

// Estilo del libro exportado contra los valores extraídos del libro original PULSE
// (`fixtures/excel-original-estilo/estilo-original.json`, solo estilo, sin datos de proyectos).

interface OrigStyle {
  fill: string | null;
  font: { name: string | null; size: number | null; bold: boolean; italic: boolean; color: string | null };
  horizontal: string | null;
  vertical: string | null;
  wrap: boolean;
  numFmt: string | null;
  border: { style: string; color: string | null } | null;
}
interface OrigDv {
  type: string;
  column: string;
  ref: string;
  formula?: string;
  formulae?: unknown[];
  operator?: string;
  error: string;
  errorTitle: string;
}
interface OrigCf {
  ref: string;
  column: string;
  rules: {
    type: string;
    operator: string | null;
    formula: string;
    font: { bold: boolean; color: string | null };
  }[];
}
interface OrigSheet {
  tab: string;
  gridlines: boolean;
  freeze: { columns: number; rows: number } | null;
  widths: (number | null)[];
  rowHeights: Record<string, number>;
  title: OrigStyle & { text: string };
  subtitle: OrigStyle & { text: string };
  header: OrigStyle;
  columns: { name: string; letter: string; width: number; data: OrigStyle; values?: string[] }[];
  cf: OrigCf[];
  dv: OrigDv[];
  row3?: Record<string, OrigStyle & { value: unknown }>;
  celdas?: Record<string, OrigStyle & { value: unknown }>;
  cell?: OrigStyle;
}
// La 2.3 trata de usted y corrige mayúsculas: el original se compara con esas frases ya revisadas.
const REWORDED: [string, string][] = [
  [
    'Actualiza avance, presupuesto, decisión y comentario en cada revisión.',
    'Actualice avance, presupuesto, decisión y comentario en cada revisión.',
  ],
  ['Registra la fecha planificada, el modo', 'Registre la fecha planificada, el modo'],
  ['Elige el ID del proyecto de la lista.', 'Elija el ID del proyecto de la lista.'],
  ['Elige el tipo de la lista.', 'Elija el tipo de la lista.'],
  ['Usa un valor de la lista o el rango indicado.', 'Use un valor de la lista o el rango indicado.'],
  [
    'Elige un tipo de la lista. Solo ordena el portafolio: no cambia el nivel de gobierno.',
    'Elija un tipo de la lista. Solo ordena el portafolio: no cambia el nivel de gobierno.',
  ],
  ['Escribe un número entero del 1 al 5.', 'Escriba un número entero del 1 al 5.'],
  ['Elige un Punto de Control de la lista.', 'Elija un Punto de Control de la lista.'],
  ['Elige un modo de la lista.', 'Elija un modo de la lista.'],
  ['Elige una decisión de la lista.', 'Elija una decisión de la lista.'],
  ['Elige un valor de la lista.', 'Elija un valor de la lista.'],
  ['Escribe un entero del 1 al 5.', 'Escriba un entero del 1 al 5.'],
  ['Elige un tipo de la lista.', 'Elija un tipo de la lista.'],
];
const ORIGINAL = JSON.parse(
  REWORDED.reduce(
    (text, [before, after]) => text.replaceAll(before, after),
    readFileSync(path.join(ROOT, 'fixtures/excel-original-estilo/estilo-original.json'), 'utf8'),
  ),
) as { hojas: Record<string, OrigSheet> };

const DATA_SHEETS = Object.keys(SHEET_HEADERS);
/** Nombres que la app escribe distinto del libro original (ver la página: «Dudas de diseño»). */
const ORIGINAL_NAME: Record<string, string> = {
  Ciberseguridad: 'Ancla: Ciberseguridad',
  'Impacto OT': 'Ancla: Impacto OT',
  'Impacto regulatorio': 'Ancla: Impacto regulatorio',
  'Continuidad de negocio': 'Ancla: Continuidad de negocio',
  // Nombres de fecha de la 2.3: el estilo original se busca por el nombre anterior.
  'Inicio planificado del proyecto': 'Fecha de inicio',
  'Fin planificado del proyecto': 'Fecha fin planificada',
  // Mayúsculas y «estado» de la 2.3.
  'Dueño del negocio': 'Dueño del Negocio',
  'Socio de negocio de TI': 'Socio de Negocio de TI',
  'Comentario de estado': 'Comentario de estatus',
};
const NEW_COLUMNS = new Set([
  'Patrocinador',
  'Ubicación',
  'Lista de complejidad tecnológica',
  'Ancla afectada',
  // v2 (spec pmo-cronograma): el origen de los valores vigentes, calculado, al final de su hoja.
  'Origen del % de avance',
  'Origen',
  // 2.4 (spec cambios-2-4): las fechas de las pruebas.
  'Fecha programada',
  'Fecha de ejecución',
]);
/** Columnas nuevas de la v2: calculadas (relleno y texto grises), no de dato. */
const V2_CALCULATED = new Set(['Origen del % de avance', 'Origen']);
const origName = (n: string): string => ORIGINAL_NAME[n] ?? n;
const originalColumn = (sheet: string, name: string) =>
  ORIGINAL.hojas[sheet]?.columns.find((c) => c.name === origName(name));

const rgb = (c: Partial<ExcelJS.Color> | undefined): string | null => c?.argb?.slice(2) ?? null;
function styleOf(cell: ExcelJS.Cell): OrigStyle {
  const { numFmt, fill } = cell;
  const font = cell.font ?? {};
  const alignment = cell.alignment ?? {};
  const border = cell.border ?? {};
  const f = fill as ExcelJS.FillPattern | undefined;
  return {
    fill: f?.type === 'pattern' && f.fgColor !== undefined ? rgb(f.fgColor) : null,
    font: {
      name: font.name ?? null,
      size: font.size ?? null,
      bold: font.bold === true,
      italic: font.italic === true,
      color: rgb(font.color),
    },
    horizontal: alignment.horizontal ?? null,
    vertical: alignment.vertical ?? null,
    wrap: alignment.wrapText === true,
    numFmt: numFmt === undefined || numFmt === '' ? null : numFmt,
    border:
      border.top?.style === undefined ? null : { style: border.top.style, color: rgb(border.top.color) },
  };
}
/** Solo las propiedades de estilo (sin formato de número ni el `value`/`text` que traiga el extracto). */
const withoutFormat = (s: OrigStyle): Omit<OrigStyle, 'numFmt'> => ({
  fill: s.fill,
  font: s.font,
  horizontal: s.horizontal,
  vertical: s.vertical,
  wrap: s.wrap,
  border: s.border,
});
const letter = (n: number): string => String.fromCharCode(64 + n);
const columnOf = (sheet: string, name: string): number => {
  const i = (SHEET_HEADERS as Record<string, readonly string[]>)[sheet]?.indexOf(name) ?? -1;
  if (i < 0) throw new Error(`${sheet} no tiene la columna ${name}`);
  return i + 1;
};

let dir: string;
let wb: ExcelJS.Workbook;
let file: string;
beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-xlsx-style-'));
  file = path.join(dir, 'P-001.xlsx');
  wb = await exportAndLoad(file);
});
afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('estilo — disposición y encabezado de las hojas de datos (fila 4)', () => {
  it.each(DATA_SHEETS)('%s: título, subtítulo y encabezado como en el original', (name) => {
    const ws = sheetOf(wb, name);
    const orig = ORIGINAL.hojas[name];
    if (orig === undefined) throw new Error('el original no tiene la hoja');

    expect(ws.getCell('A1').value).toBe(SHEET_TEXTS[name as keyof typeof SHEET_TEXTS].title);
    expect(ws.getCell('A1').value).toBe(orig.title.text);
    expect(styleOf(ws.getCell('A1'))).toEqual({ ...orig.title, text: undefined });
    // El subtítulo es el del original, salvo dos que mencionaban hojas que el libro exportado no incluye.
    const adapted: Record<string, string> = {
      Clasificación: 'Guía de calificación',
      Beneficios: 'Tipos de beneficio',
    };
    const missingSheet = adapted[name];
    if (missingSheet === undefined) expect(ws.getCell('A2').value).toBe(orig.subtitle.text);
    else {
      expect(orig.subtitle.text).toContain(missingSheet);
      expect(ws.getCell('A2').value).not.toContain(missingSheet);
    }
    expect(ws.getCell('A2').value).toBe(SHEET_TEXTS[name as keyof typeof SHEET_TEXTS].subtitle);
    expect(styleOf(ws.getCell('A2'))).toEqual({ ...orig.subtitle, text: undefined });
    expect(ws.getRow(1).height).toBe(orig.rowHeights['1']);
    expect(ws.getRow(2).height).toBe(orig.rowHeights['2']);
    expect(ws.getRow(HEADER_ROW).height).toBe(orig.rowHeights['4']);
    for (let c = 1; c <= SHEET_HEADERS[name as keyof typeof SHEET_HEADERS].length; c++)
      expect(styleOf(ws.getRow(HEADER_ROW).getCell(c))).toEqual(orig.header);
    expect(FIRST_DATA_ROW).toBe(HEADER_ROW + 1);
  });

  it.each(DATA_SHEETS.filter((n) => n !== 'Clasificación'))('%s: la fila 3 va vacía', (name) => {
    const ws = sheetOf(wb, name);
    ws.getRow(3).eachCell(() => {
      throw new Error('la fila 3 debería estar vacía');
    });
    expect(ws.getRow(3).hasValues).toBe(false);
  });

  it('Clasificación: la fila 3 lleva los pesos, su suma y el aviso, con el estilo del original', () => {
    const ws = sheetOf(wb, 'Clasificación');
    const orig = ORIGINAL.hojas['Clasificación']?.row3;
    if (orig === undefined) throw new Error('el original no tiene la fila 3');
    const weights = PROJECT.paramsSnapshot?.weights;
    if (weights === undefined || weights === null)
      throw new Error('el proyecto de ejemplo no tiene parámetros');

    expect(ws.getCell('B3').value).toBe(orig['B3']?.value);
    expect(styleOf(ws.getCell('B3'))).toEqual({ ...orig['B3'], value: undefined });
    WEIGHTED_FACTORS.forEach((factor, i) => {
      const cell = ws.getCell(3, 3 + i);
      expect(cell.value).toBe((weights[factor] ?? 0) / 100);
      expect(withoutFormat(styleOf(cell))).toEqual(withoutFormat({ ...(orig['C3'] as OrigStyle) }));
      expect(cell.numFmt).toBe('0 %');
    });
    expect(ws.getCell('M3').value).toBe(1);
    expect(ws.getCell('M3').type).not.toBe(6); // 6 = fórmula en exceljs: solo valores
    expect(withoutFormat(styleOf(ws.getCell('M3')))).toEqual(withoutFormat(orig['M3'] as OrigStyle));
    expect(ws.getCell('N3').value).toBe(orig['N3']?.value);
    expect(styleOf(ws.getCell('N3'))).toEqual({ ...orig['N3'], value: undefined });
    expect(ws.getRow(3).height).toBe(15);
  });
});

describe('estilo — columnas: ancho, calculadas, ajuste de texto, alineación', () => {
  const cases = DATA_SHEETS.flatMap((sheet) =>
    SHEET_HEADERS[sheet as keyof typeof SHEET_HEADERS].map((name) => [sheet, name] as const),
  );

  it.each(cases)('%s · %s', (sheet, name) => {
    const ws = sheetOf(wb, sheet);
    const c = columnOf(sheet, name);
    const orig = originalColumn(sheet, name);
    const cell = ws.getRow(FIRST_DATA_ROW).getCell(c);

    if (orig === undefined) {
      // columna nueva de la app: estilo de «dato» como las demás, al final de la hoja
      expect(NEW_COLUMNS.has(name)).toBe(true);
      const lastOriginal = SHEET_HEADERS[sheet as keyof typeof SHEET_HEADERS].findLastIndex(
        (h) => !NEW_COLUMNS.has(h),
      );
      expect(c).toBeGreaterThan(lastOriginal + 1);
      const calculated = V2_CALCULATED.has(name);
      expect(withoutFormat(styleOf(cell))).toEqual({
        fill: calculated ? 'F8F7F5' : null,
        font: {
          name: 'Calibri',
          size: 10,
          bold: false,
          italic: false,
          color: calculated ? '5C5A59' : '403E3E',
        },
        horizontal: null,
        vertical: 'top',
        wrap: false,
        border: { style: 'thin', color: 'DCDBD9' },
      });
      expect(ws.getColumn(c).width).toBeGreaterThanOrEqual(11);
      return;
    }
    // exceljs no escribe el ancho 9 (es su ancho por omisión): la hoja lo declara como ancho por omisión
    expect(ws.getColumn(c).width ?? ws.properties.defaultColWidth).toBe(orig.width);
    // v2: «% avance del cronograma» es el valor vigente (calculado), ya no un dato de captura.
    const v2Calculated = sheet === 'Proyectos' && name === '% avance del cronograma';
    expect(withoutFormat(styleOf(cell))).toEqual(
      v2Calculated
        ? {
            ...withoutFormat(orig.data),
            fill: 'F8F7F5',
            font: { ...orig.data.font, color: '5C5A59' },
          }
        : withoutFormat(orig.data),
    );
  });

  it('las columnas nuevas van al final y no mueven las originales (por posición y por nombre)', () => {
    for (const sheet of DATA_SHEETS) {
      const headers = SHEET_HEADERS[sheet as keyof typeof SHEET_HEADERS];
      const original = ORIGINAL.hojas[sheet]?.columns.map((c) => c.name) ?? [];
      const mine = headers.filter((h) => !NEW_COLUMNS.has(h)).map((h) => origName(h));
      // mismas columnas del original (en Proyectos 17 y 18 van intercambiadas: ver «Dudas de diseño»)
      expect([...mine].sort()).toEqual([...original].sort());
      const lastOriginal = headers.findLastIndex((h) => !NEW_COLUMNS.has(h));
      expect(headers.slice(lastOriginal + 1).every((h) => NEW_COLUMNS.has(h))).toBe(true);
    }
  });

  it('formatos de número: fecha aaaa-mm-dd, montos #,##0.00, porcentaje 0 %, calificación entera', () => {
    const p = sheetOf(wb, 'Proyectos');
    expect(['H', 'I', 'N'].map((l) => p.getCell(`${l}5`).numFmt)).toEqual([
      'yyyy-mm-dd',
      'yyyy-mm-dd',
      'yyyy-mm-dd',
    ]);
    expect(['J', 'K'].map((l) => p.getCell(`${l}5`).numFmt)).toEqual(['#,##0.00', '#,##0.00']);
    expect(p.getCell('L5').numFmt).toBe('0 %');
    expect(sheetOf(wb, 'Clasificación').getCell('C5').value).toBe(
      Math.trunc(Number(sheetOf(wb, 'Clasificación').getCell('C5').value)),
    );
  });
});

describe('estilo — pestañas, congelado, cuadrícula', () => {
  it.each([...DATA_SHEETS, 'Parámetros', 'Listas'])('%s', (name) => {
    const ws = sheetOf(wb, name);
    const orig = ORIGINAL.hojas[name];
    if (orig === undefined) throw new Error('el original no tiene la hoja');
    const view = ws.views[0] as Partial<ExcelJS.WorksheetViewFrozen & { showGridLines: boolean }> | undefined;

    expect(rgb(ws.properties.tabColor)).toBe(orig.tab);
    expect(view?.showGridLines !== false).toBe(orig.gridlines);
    if (DATA_SHEETS.includes(name)) {
      expect(view?.state).toBe('frozen');
      expect({ columns: view?.xSplit, rows: view?.ySplit }).toEqual(orig.freeze);
      expect(view?.topLeftCell).toBe(
        `${letter((orig.freeze?.columns ?? 0) + 1)}${String((orig.freeze?.rows ?? 0) + 1)}`,
      );
    } else {
      expect(view?.state).not.toBe('frozen');
    }
  });

  it('_meta sigue oculta y sin color de pestaña', () => {
    const meta = sheetOf(wb, '_meta');
    expect(meta.state).toBe('hidden');
    expect(meta.properties.tabColor).toBeUndefined();
  });
});

describe('estilo — formato condicional', () => {
  const cases = DATA_SHEETS.flatMap((sheet) =>
    (ORIGINAL.hojas[sheet]?.cf ?? []).flatMap((g) => g.rules.map((r) => ({ sheet, group: g, rule: r }))),
  );

  it.each(cases.map((c) => [c.sheet, c.group.column, c.rule.formula, c]))(
    '%s · %s · %s',
    (sheet, _column, _formula, c) => {
      const { group, rule } = c as (typeof cases)[number];
      const ws = sheetOf(wb, String(sheet));
      const col = letter(
        columnOf(
          String(sheet),
          Object.entries(ORIGINAL_NAME).find(([, o]) => o === group.column)?.[0] ?? group.column,
        ),
      );
      const last = /(\d+)$/.exec(group.ref)?.[1] ?? '';
      const ref = `${col}5:${col}${last}`;
      const mine = extras(ws).conditionalFormattings.find((g) => g.ref === ref);
      if (mine === undefined) throw new Error(`falta la regla de ${ref} en ${String(sheet)}`);

      const expectedFormula = rule.formula.replace(/LEFT\([A-Z]+5/, `LEFT(${col}5`);
      const found = mine.rules.find(
        (r) =>
          r.type === rule.type &&
          (r.formulae ?? [])[0] === expectedFormula &&
          (r.operator ?? null) === rule.operator,
      );
      if (found === undefined) throw new Error(`falta la regla ${expectedFormula}`);
      expect(rgb(found.style?.font?.color)).toBe(rule.font.color);
      expect(found.style?.font?.bold).toBe(rule.font.bold);
    },
  );

  it('«Sin clasificar» queda en rojo sobre la columna Nivel de gobierno (por nombre, no por letra)', () => {
    const ws = sheetOf(wb, 'Proyectos');
    const col = letter(columnOf('Proyectos', 'Nivel de gobierno'));
    const group = extras(ws).conditionalFormattings.find((g) => g.ref === `${col}5:${col}44`);
    expect(group?.rules[0]?.formulae).toEqual(['"Sin clasificar"']);
    expect(rgb(group?.rules[0]?.style?.font?.color)).toBe('C23B32');
  });
});

describe('estilo — listas desplegables y validaciones', () => {
  // v2: «% avance del cronograma» pierde la validación de captura (ya no se captura en la hoja).
  const REMOVED_IN_V2 = new Set(['Proyectos|% avance del cronograma']);
  const cases = DATA_SHEETS.flatMap((sheet) =>
    (ORIGINAL.hojas[sheet]?.dv ?? [])
      .filter((dv) => !REMOVED_IN_V2.has(`${sheet}|${dv.column}`))
      .map((dv) => ({ sheet, dv })),
  );

  it('v2: «% avance del cronograma» ya no tiene validación de captura en ninguna fila', () => {
    const ws = sheetOf(wb, 'Proyectos');
    const col = letter(columnOf('Proyectos', '% avance del cronograma'));
    for (const row of [FIRST_DATA_ROW, FIRST_DATA_ROW + 1, 44])
      expect(ws.getCell(`${col}${String(row)}`).dataValidation).toBeUndefined();
  });

  it.each(cases.map((c) => [c.sheet, c.dv.column, c.dv.type, c]))(
    '%s · %s (%s)',
    (sheet, _column, _type, c) => {
      const { dv } = c as (typeof cases)[number];
      const ws = sheetOf(wb, String(sheet));
      const col = letter(
        columnOf(
          String(sheet),
          Object.entries(ORIGINAL_NAME).find(([, o]) => o === dv.column)?.[0] ?? dv.column,
        ),
      );
      const last = Number(/(\d+)$/.exec(dv.ref)?.[1]);

      for (const row of [FIRST_DATA_ROW, FIRST_DATA_ROW + 1, last]) {
        const mine = ws.getCell(`${col}${String(row)}`).dataValidation;
        expect(mine.type).toBe(dv.type);
        expect(mine.allowBlank).toBe(true);
        expect(mine.showErrorMessage).toBe(true);
        expect(mine.errorTitle).toBe(dv.errorTitle);
        expect(mine.error).toBe(
          dv.error.includes('Tipos de beneficio') ? 'Elija un tipo de la lista.' : dv.error,
        );
        expect(mine.formulae).toEqual(dv.formula === undefined ? dv.formulae : [dv.formula]);
        if (dv.operator !== undefined) expect(mine.operator).toBe(dv.operator);
      }
      expect(ws.getCell(`${col}${String(last + 1)}`).dataValidation).toBeUndefined();
      expect(ws.getCell(`${col}${String(FIRST_DATA_ROW - 1)}`).dataValidation).toBeUndefined();
    },
  );

  it('cada lista apunta a un rango de Listas que existe, con el encabezado y los valores que le tocan', () => {
    const wanted: Record<string, Record<string, string>> = {
      Proyectos: {
        'Fase actual': 'Fases',
        'Estado del proyecto': 'Estado del proyecto',
        'Próximo Punto de Control': 'Punto de Control',
        'Tipo de proyecto': 'Tipo de proyecto',
      },
      'Puntos de Control': {
        'Punto de Control': 'Punto de Control',
        'Modo de aprobación': 'Modo de aprobación',
        Decisión: 'Decisión del Punto de Control',
        'Conformidad Ciber/OT': 'Conformidad Ciber/OT',
      },
      Hitos: { Estado: 'Estado del hito' },
      RAID: { Tipo: 'Tipo RAID', Estado: 'Estado RAID' },
      Pruebas: { Resultado: 'Resultado de prueba', 'Severidad si falla': 'Severidad' },
      Beneficios: { 'Tipo de beneficio': 'Tipo de beneficio', Estado: 'Estado del beneficio' },
    };
    const listas = sheetOf(wb, LISTS_SHEET);
    let checked = 0;
    for (const [sheet, columns] of Object.entries(wanted))
      for (const [column, header] of Object.entries(columns)) {
        const dv = sheetOf(wb, sheet).getCell(
          `${letter(columnOf(sheet, column))}${String(FIRST_DATA_ROW)}`,
        ).dataValidation;
        const m = /^Listas!\$([A-Z])\$(\d+):\$([A-Z])\$(\d+)$/.exec(String(dv.formulae?.[0]));
        if (m === null)
          throw new Error(`${sheet} · ${column}: no apunta a Listas (${String(dv.formulae?.[0])})`);
        const [, c1, r1, c2, r2] = m;
        expect(c1).toBe(c2);
        const list = LIST_COLUMNS.find((l) => l.header === header);
        expect(list).toBeDefined();
        expect(listas.getCell(`${String(c1)}${String(HEADER_ROW - 1)}`).value).toBe(header);
        expect(Number(r1)).toBe(HEADER_ROW);
        const values: unknown[] = [];
        for (let r = Number(r1); r <= Number(r2); r++)
          values.push(listas.getCell(`${String(c1)}${String(r)}`).value);
        expect(values).toEqual(list?.values);
        expect(listas.getCell(`${String(c1)}${String(Number(r2) + 1)}`).value).toBeNull();
        checked++;
      }
    expect(checked).toBe(15);
  });

  it('la lista de ID apunta al rango de IDs de Proyectos, que existe', () => {
    for (const sheet of DATA_SHEETS.filter((n) => n !== 'Proyectos')) {
      const dv = sheetOf(wb, sheet).getCell('A5').dataValidation;
      expect(dv.formulae).toEqual(['Proyectos!$A$5:$A$44']);
    }
    expect(sheetOf(wb, 'Proyectos').getCell('A5').value).toBe('P-001');
  });
});

describe('estilo — hoja Listas', () => {
  it('encabezados en la fila 3 y valores desde la fila 4, con el estilo del original', () => {
    const ws = sheetOf(wb, LISTS_SHEET);
    const orig = ORIGINAL.hojas['Listas'];
    if (orig === undefined) throw new Error('el original no tiene Listas');

    expect(ws.getCell('A1').value).toBe(orig.title.text);
    expect(styleOf(ws.getCell('A1'))).toEqual({ ...orig.title, text: undefined });
    expect(ws.getRow(1).height).toBe(15);
    LIST_COLUMNS.forEach((list, i) => {
      const o = orig.columns[i];
      expect(ws.getCell(3, i + 1).value).toBe(list.header);
      expect(ws.getCell(3, i + 1).value).toBe(o?.name);
      expect(withoutFormat(styleOf(ws.getCell(3, i + 1)))).toEqual(withoutFormat(orig.header));
      expect(ws.getColumn(i + 1).width).toBe(orig.widths[i]);
      list.values.forEach((v, j) => {
        expect(ws.getCell(4 + j, i + 1).value).toBe(v);
        expect(withoutFormat(styleOf(ws.getCell(4 + j, i + 1)))).toEqual(
          withoutFormat(orig.cell as OrigStyle),
        );
      });
    });
  });

  it('los valores son los del libro original, salvo los nombres de los Puntos de Control (los de la app)', () => {
    const orig = ORIGINAL.hojas['Listas'];
    LIST_COLUMNS.forEach((list, i) => {
      if (list.header === 'Punto de Control') {
        expect(list.values).toEqual([
          'PC1 Listo para el kickoff',
          'PC2 Listo para iniciar la planificación',
          'PC3 Listo para Ejecutar',
          'PC4 Listo para Desplegar',
          'PC5 Listo para Operar',
          'PC6 Listo para Cerrar',
          'PC7 Beneficios Confirmados',
        ]);
      } else {
        expect(list.values).toEqual(orig?.columns[i]?.values);
      }
    });
  });
});

describe('libro — estructura válida y liviano (abre sin reparación: comprobación automática)', () => {
  it('no trae macros, fórmulas, tablas, comentarios ni imágenes; solo hojas de cálculo y estilos', async () => {
    const zip = await JSZip.loadAsync(readFileSync(file));
    const names = Object.keys(zip.files);

    expect(
      names.some((n) => /vbaProject|macros|calcChain|tables\/|comments|media\/|externalLinks/.test(n)),
    ).toBe(false);
    for (const n of names.filter((x) => /^xl\/worksheets\/sheet\d+\.xml$/.test(x))) {
      const xml = await zip.file(n)?.async('string');
      expect(xml).not.toMatch(/<f[ >]/);
      expect(xml).not.toMatch(/<x14:|<extLst/);
    }
    const workbookXml = (await zip.file('xl/workbook.xml')?.async('string')) ?? '';
    expect(workbookXml).toMatch(
      /<sheet [^>]*(?:state="hidden"[^>]*name="_meta"|name="_meta"[^>]*state="hidden")/,
    );
    expect(workbookXml).not.toMatch(/<definedName/);
  });

  it('pesa poco', () => {
    expect(statSync(file).size).toBeLessThan(60_000);
  });

  it('los rangos de formato condicional y validación caen dentro de la capacidad de la hoja', () => {
    for (const sheet of DATA_SHEETS) {
      const ws = sheetOf(wb, sheet);
      for (const g of extras(ws).conditionalFormattings)
        expect(g.ref).toMatch(/^[A-Z]+5:[A-Z]+(44|154|304)$/);
    }
  });

  it('el Filtro automático cubre el encabezado de la fila 4', () => {
    for (const sheet of DATA_SHEETS) {
      const ws = sheetOf(wb, sheet);
      const width = SHEET_HEADERS[sheet as keyof typeof SHEET_HEADERS].length;
      expect(String(ws.autoFilter)).toMatch(new RegExp(`^A4:${letter(width)}\\d+$`));
    }
  });
});

describe('estilo — casos de borde', () => {
  const unclassified: Project = {
    ...PROJECT,
    classification: {
      ...PROJECT.classification,
      factors: { ...PROJECT.classification.factors, businessImpact: null },
    },
  };

  it('proyecto sin clasificar: «Sin clasificar», puntajes vacíos, y todo el estilo sigue en su sitio', async () => {
    const file2 = path.join(dir, 'sin-clasificar.xlsx');
    const w = await exportAndLoad(file2, unclassified);

    expect(sheetOf(w, 'Proyectos').getCell('R5').value).toBe('Sin clasificar');
    expect(sheetOf(w, 'Clasificación').getCell('T5').value).toBe('Sin clasificar');
    expect(sheetOf(w, 'Clasificación').getCell('Q5').value).toBeNull();
    // estilo: la celda vacía conserva borde y relleno de calculada
    const q = styleOf(sheetOf(w, 'Clasificación').getCell('Q5'));
    expect(q.fill).toBe('F8F7F5');
    expect(q.border).toEqual({ style: 'thin', color: 'DCDBD9' });
    expect(sheetOf(w, 'Proyectos').getRow(HEADER_ROW).getCell(1).value).toBe('ID proyecto');
    // la fila de pesos se escribe igual
    expect(sheetOf(w, 'Clasificación').getCell('M3').value).toBe(1);
  });

  it('textos largos y caracteres especiales: ida y vuelta intacta', async () => {
    const long = `Línea 1: «ñandú» <b>&amp;</b> "comillas" 'simples' ✓ 😀 ${'x'.repeat(6000)}\nLínea 2\ttab`;
    const odd: Project = {
      ...PROJECT,
      general: {
        ...PROJECT.general,
        name: 'Ñandú <&> "x"',
        statusComment: long,
        pendingDecision: '=HYPERLINK("http://x","y")',
      },
      milestones: [
        {
          ...(PROJECT.milestones[0] as NonNullable<Project['milestones'][0]>),
          name: '@SUM(1+1)',
          owner: '+cmd|calc',
          acceptanceCriteria: '-2+3',
        },
      ],
    };
    const w = await exportAndLoad(path.join(dir, 'raros.xlsx'), odd);

    expect(sheetOf(w, 'Proyectos').getCell('B5').value).toBe('Ñandú <&> "x"');
    expect(sheetOf(w, 'Proyectos').getCell('P5').value).toBe(long);
    // Principio 17 / inyección: lo que empieza con = + - @ queda como texto, nunca como fórmula
    for (const [sheet, address, text] of [
      ['Proyectos', 'O5', '=HYPERLINK("http://x","y")'],
      ['Hitos', 'D5', '@SUM(1+1)'],
      ['Hitos', 'E5', '+cmd|calc'],
      ['Hitos', 'G5', '-2+3'],
    ] as const) {
      const cell = sheetOf(w, sheet).getCell(address);
      expect(cell.value).toBe(text);
      expect(cell.type).toBe(3); // 3 = texto en exceljs
    }
  });
});

describe('estilo — hoja Parámetros contra el original', () => {
  it('bandas, encabezados, límites editables y celdas calculadas se ven como en el original', () => {
    const ws = sheetOf(wb, 'Parámetros');
    const orig = ORIGINAL.hojas['Parámetros'];
    const celdas = orig?.celdas as Record<string, OrigStyle & { value: unknown }> | undefined;
    if (celdas === undefined) throw new Error('el original no tiene celdas de Parámetros');
    const pairs: [string, string][] = [
      ['B11', 'B4'],
      ['F11', 'F4'],
      ['B12', 'B5'],
      ['B13', 'B6'],
      ['C13', 'C6'],
      ['D13', 'D6'],
      ['G13', 'G6'],
      ['C17', 'C10'],
    ];
    for (const [from, to] of pairs)
      expect(withoutFormat(styleOf(ws.getCell(to))), `${from} → ${to}`).toEqual(
        withoutFormat(celdas[from] as OrigStyle),
      );
    expect(ws.getRow(1).height).toBe(33.75);
    ORIGINAL.hojas['Parámetros']?.widths.forEach((w, i) => {
      expect(ws.getColumn(i + 1).width).toBe(w);
    });
  });
});
