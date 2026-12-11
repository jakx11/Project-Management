import type ExcelJS from 'exceljs';
import { FIRST_DATA_ROW, HEADER_ROW, LIST_COLUMNS, SHEET_HEADERS, type DataSheet } from './format';
import { extras } from './ws-extras';
import { PARAMS_LAYOUT, type SheetContent } from './sheets';
import {
  BORDER_STYLE,
  COLORS,
  COLOR_OF,
  COLUMN_STYLE,
  CONDITIONAL,
  FONTS,
  LISTS_COLUMN_WIDTH,
  PARAMS_WIDTHS,
  ROW_HEIGHTS,
  SHEET_LOOK,
  VALIDATIONS,
  VALIDATION_ERROR_TITLE,
  type FontSpec,
} from './style';

// Aplica el estilo de `style.ts` a las hojas ya escritas (valores y formatos de número). Sin fórmulas.

const DEFAULT_COLUMN_WIDTH = 9;
export const argb = (rgb: string): { argb: string } => ({ argb: `FF${rgb}` });
export const fontOf = (spec: FontSpec, color?: string): Partial<ExcelJS.Font> => ({
  name: spec.name,
  size: spec.size,
  bold: spec.bold === true,
  italic: spec.italic === true,
  ...(color === undefined ? {} : { color: argb(color) }),
});
export const fillOf = (rgb: string): ExcelJS.Fill => ({
  type: 'pattern',
  pattern: 'solid',
  fgColor: argb(rgb),
});
export const border = (): Partial<ExcelJS.Borders> => {
  const side = { style: BORDER_STYLE, color: argb(COLORS.border) } as const;
  return { top: side, left: side, bottom: side, right: side };
};

/** Letra de columna de Excel (1 → A, 27 → AA). */
export function columnLetter(n: number): string {
  let letters = '';
  for (let rest = n; rest > 0; rest = Math.floor((rest - 1) / 26)) {
    letters = String.fromCharCode(65 + ((rest - 1) % 26)) + letters;
  }
  return letters;
}

function look(ws: ExcelJS.Worksheet, key: keyof typeof SHEET_LOOK): void {
  const l = SHEET_LOOK[key];
  ws.properties.tabColor = argb(l.tab);
  ws.views =
    l.freezeColumns + l.freezeRows > 0
      ? [
          {
            state: 'frozen',
            xSplit: l.freezeColumns,
            ySplit: l.freezeRows,
            topLeftCell: `${columnLetter(l.freezeColumns + 1)}${String(l.freezeRows + 1)}`,
            showGridLines: l.gridlines,
          },
        ]
      : [{ state: 'normal', showGridLines: l.gridlines }];
}

export function headerCell(cell: ExcelJS.Cell): void {
  cell.fill = fillOf(COLORS.header);
  cell.font = fontOf(FONTS.header, COLORS.headerText);
  cell.alignment = { vertical: 'middle', wrapText: true };
  cell.border = border();
}

/** Hojas de datos: título, subtítulo, fila 3, encabezado en la fila 4, datos desde la 5, reglas y listas. */
export function styleDataSheet(ws: ExcelJS.Worksheet, sheet: SheetContent): void {
  const name = sheet.name as DataSheet;
  const headers = SHEET_HEADERS[name];
  const columns = COLUMN_STYLE[name];
  look(ws, name);
  // exceljs no escribe las columnas de ancho 9 (para él es el ancho por omisión): se fija como ancho por omisión.
  ws.properties.defaultColWidth = DEFAULT_COLUMN_WIDTH;

  ws.getCell('A1').font = fontOf(FONTS.title, COLORS.title);
  ws.getRow(1).height = ROW_HEIGHTS.title;
  ws.getCell('A2').font = fontOf(FONTS.subtitle, COLORS.subtitle);
  ws.getRow(2).height = ROW_HEIGHTS.subtitle;
  if (name === 'Clasificación') styleWeightsRow(ws, ws.getRow(3));

  headers.forEach((header, i) => {
    const column = ws.getColumn(i + 1);
    column.width = columns[header]?.width ?? 12;
    headerCell(ws.getCell(HEADER_ROW, i + 1));
  });
  ws.getRow(HEADER_ROW).height = ROW_HEIGHTS.header;

  for (let r = FIRST_DATA_ROW; r <= sheet.rows.length; r++) {
    headers.forEach((header, i) => {
      const cell = ws.getCell(r, i + 1);
      const style = columns[header];
      cell.font = fontOf(FONTS.data, style?.calc === true ? COLORS.calcText : COLORS.data);
      if (style?.calc === true) cell.fill = fillOf(COLORS.calc);
      cell.alignment = { vertical: 'top', ...(style?.wrap === true ? { wrapText: true } : {}) };
      cell.border = border();
    });
  }

  const lastCol = columnLetter(headers.length);
  ws.autoFilter = `A${String(HEADER_ROW)}:${lastCol}${String(Math.max(FIRST_DATA_ROW, sheet.rows.length))}`;
  addConditional(ws, name);
  addValidations(ws, name);
}

/** Fila 3 de Clasificación: rótulo, pesos (relleno crema), suma y aviso. */
function styleWeightsRow(ws: ExcelJS.Worksheet, row: ExcelJS.Row): void {
  row.height = ROW_HEIGHTS.subtitle;
  const label = ws.getCell('B3');
  label.font = fontOf(FONTS.header, COLORS.subtitle);
  label.alignment = { horizontal: 'right' };
  for (let c = 3; c <= 12; c++) weightStyle(ws.getCell(3, c));
  const sum = ws.getCell('M3');
  sum.font = fontOf(FONTS.data, COLORS.subtitle);
  sum.alignment = { horizontal: 'center' };
  const note = ws.getCell('N3');
  note.font = fontOf(FONTS.note, COLORS.subtitle);
}

/** Valor editable del equipo: relleno crema, negrita, centrado y con borde. */
function weightStyle(cell: ExcelJS.Cell): void {
  cell.fill = fillOf(COLORS.weightFill);
  cell.font = fontOf({ ...FONTS.data, bold: true }, COLORS.weightText);
  cell.alignment = { horizontal: 'center' };
  cell.border = border();
}

function addConditional(ws: ExcelJS.Worksheet, name: DataSheet): void {
  const last = SHEET_LOOK[name].lastRow;
  if (last === null) return;
  const headers: readonly string[] = SHEET_HEADERS[name];
  let priority = 2;
  const byColumn = new Map<string, ExcelJS.ConditionalFormattingRule[]>();
  for (const rule of CONDITIONAL.filter((r) => r.sheet === name)) {
    const col = columnLetter(headers.indexOf(rule.column) + 1);
    const style = { font: { bold: true, color: argb(COLOR_OF[rule.color]) } };
    const rules = byColumn.get(col) ?? [];
    rules.push(
      rule.when === 'empieza con ⚠'
        ? {
            type: 'expression',
            priority: priority++,
            formulae: [`LEFT(${col}${String(FIRST_DATA_ROW)},1)="⚠"`],
            style,
          }
        : {
            type: 'cellIs',
            operator: 'equal',
            priority: priority++,
            formulae: [`"${rule.when.replace(/^= /, '')}"`],
            style,
          },
    );
    byColumn.set(col, rules);
  }
  for (const [col, rules] of byColumn)
    ws.addConditionalFormatting({ ref: `${col}${String(FIRST_DATA_ROW)}:${col}${String(last)}`, rules });
}

function addValidations(ws: ExcelJS.Worksheet, name: DataSheet): void {
  const last = SHEET_LOOK[name].lastRow;
  if (last === null) return;
  const headers: readonly string[] = SHEET_HEADERS[name];
  for (const v of VALIDATIONS.filter((x) => x.sheet === name)) {
    const col = columnLetter(headers.indexOf(v.column) + 1);
    const common = {
      allowBlank: true,
      showErrorMessage: true,
      errorTitle: VALIDATION_ERROR_TITLE,
      error: v.message,
    };
    const ref = `${col}${String(FIRST_DATA_ROW)}:${col}${String(last)}`;
    if (v.rule === 'lista')
      extras(ws).dataValidations.add(ref, { ...common, type: 'list', formulae: [v.source] });
    else if (v.rule === 'entero 1-5')
      extras(ws).dataValidations.add(ref, {
        ...common,
        type: 'whole',
        operator: 'between',
        formulae: [1, 5],
      });
    else
      extras(ws).dataValidations.add(ref, {
        ...common,
        type: 'decimal',
        operator: 'between',
        formulae: [0, 1],
      });
  }
}

/** Hoja Parámetros: bandas naranja, tablas con borde, límites y pesos en relleno crema (disposición del original). */
export function styleParamsSheet(ws: ExcelJS.Worksheet): void {
  look(ws, 'Parámetros');
  PARAMS_WIDTHS.forEach((width, i) => {
    ws.getColumn(i + 1).width = width;
  });
  ws.getCell('A1').font = fontOf(FONTS.title, COLORS.title);
  ws.getRow(1).height = ROW_HEIGHTS.title;
  ws.getCell('A2').font = fontOf(FONTS.subtitle, COLORS.subtitle);
  ws.getRow(2).height = ROW_HEIGHTS.subtitle;

  const band = (row: number, from: number, to: number): void => {
    for (let c = from; c <= to; c++) {
      const cell = ws.getCell(row, c);
      cell.fill = fillOf(COLORS.header);
      cell.font = fontOf(FONTS.band, COLORS.headerText);
    }
    ws.getRow(row).height = ROW_HEIGHTS.subtitle;
  };
  const header = (row: number, from: number, to: number): void => {
    for (let c = from; c <= to; c++) headerCell(ws.getCell(row, c));
    ws.getRow(row).height = 30;
  };
  const body = (cell: ExcelJS.Cell, kind: 'score' | 'input' | 'calc' | 'note'): void => {
    cell.border = border();
    if (kind === 'input') weightStyle(cell);
    else if (kind === 'score') {
      cell.font = fontOf({ ...FONTS.data, bold: true }, COLORS.data);
      cell.alignment = { horizontal: 'center' };
    } else {
      cell.fill = fillOf(COLORS.calc);
      cell.font = fontOf(kind === 'note' ? { ...FONTS.data, italic: true } : FONTS.data, COLORS.calcText);
      if (kind === 'note') cell.alignment = { horizontal: 'center' };
    }
  };

  const { bandRow, headerRow, firstRow, weightsBandRow, weightsHeaderRow, firstWeightRow, sourceRow } =
    PARAMS_LAYOUT;
  band(bandRow, 2, 4);
  band(bandRow, 6, 8);
  header(headerRow, 2, 4);
  header(headerRow, 6, 8);
  for (let i = 0; i < 5; i++) {
    const r = firstRow + i;
    const last = i === 4;
    body(ws.getCell(r, 2), 'score');
    body(ws.getCell(r, 3), last ? 'note' : 'input');
    body(ws.getCell(r, 4), 'calc');
    body(ws.getCell(r, 6), 'score');
    body(ws.getCell(r, 7), last ? 'note' : 'input');
    body(ws.getCell(r, 8), 'calc');
  }

  band(weightsBandRow, 2, 4);
  header(weightsHeaderRow, 2, 4);
  ws.mergeCells(weightsHeaderRow, 2, weightsHeaderRow, 3);
  for (let i = 0; i < 10; i++) {
    const r = firstWeightRow + i;
    ws.mergeCells(r, 2, r, 3);
    for (const c of [2, 3]) {
      const cell = ws.getCell(r, c);
      cell.font = fontOf(FONTS.data, COLORS.data);
      cell.border = border();
    }
    body(ws.getCell(r, 4), 'input');
  }
  ws.mergeCells(sourceRow, 2, sourceRow, 3);
  for (const c of [2, 3]) {
    const cell = ws.getCell(sourceRow, c);
    cell.font = fontOf(FONTS.header, COLORS.subtitle);
    cell.border = border();
  }
  body(ws.getCell(sourceRow, 4), 'calc');
}

/** Hoja Listas: título, encabezados naranja en la fila 3 y valores con borde, columnas de 26. */
export function styleListsSheet(ws: ExcelJS.Worksheet): void {
  look(ws, 'Listas');
  ws.getCell('A1').font = fontOf(FONTS.listsTitle, COLORS.title);
  ws.getRow(1).height = ROW_HEIGHTS.subtitle;
  LIST_COLUMNS.forEach((list, i) => {
    ws.getColumn(i + 1).width = LISTS_COLUMN_WIDTH;
    const head = ws.getCell(3, i + 1);
    head.fill = fillOf(COLORS.header);
    head.font = fontOf(FONTS.header, COLORS.headerText);
    head.border = border();
    list.values.forEach((_, j) => {
      const cell = ws.getCell(4 + j, i + 1);
      cell.font = fontOf(FONTS.data);
      cell.border = border();
    });
  });
  ws.getRow(3).height = ROW_HEIGHTS.subtitle;
}
