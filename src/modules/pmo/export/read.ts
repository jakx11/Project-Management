import type ExcelJS from 'exceljs';

// Lector de los libros PULSE (los que exporta la app y el original), pensado para el Tablero: las hojas se
// encuentran por nombre normalizado y la fila del encabezado se busca entre las 20 primeras, no se supone en la
// 1 (el libro original y el exportado llevan título y subtítulo encima). Las columnas se leen por nombre.

/** Texto sin tildes, en minúsculas y sin espacios en los bordes: así se comparan nombres de hojas y columnas. */
export const normalizeName = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

/** Primera columna de toda hoja de datos: marca la fila del encabezado. */
export const KEY_HEADER = 'ID proyecto';
/** Filas donde se busca el encabezado. */
export const HEADER_SEARCH_ROWS = 20;

export type CellValue = string | number | boolean | Date | null;
export interface Table {
  headers: string[];
  rows: Record<string, CellValue>[];
}

/** La hoja con ese nombre (sin tildes ni mayúsculas), o `undefined`. */
export function findSheet(workbook: ExcelJS.Workbook, name: string): ExcelJS.Worksheet | undefined {
  const wanted = normalizeName(name);
  return workbook.worksheets.find((ws) => normalizeName(ws.name) === wanted);
}

/** Valor de una celda como texto, número, fecha o `null` (resultado si fuera fórmula, texto si fuera enriquecida). */
export function cellValue(cell: ExcelJS.Cell): CellValue {
  const value = cell.value;
  if (value === null || value === undefined) return null;
  if (value instanceof Date || typeof value === 'string' || typeof value === 'number') return value;
  if (typeof value === 'boolean') return value;
  if ('richText' in value) return value.richText.map((part) => part.text).join('');
  if ('result' in value) {
    const { result } = value;
    return typeof result === 'string' ||
      typeof result === 'number' ||
      typeof result === 'boolean' ||
      result instanceof Date
      ? result
      : null;
  }
  if ('text' in value) return typeof value.text === 'string' ? value.text : null;
  return null;
}

/** Fila (1-based) del encabezado: la primera, entre las 20 primeras, cuya primera columna es «ID proyecto». */
export function findHeaderRow(ws: ExcelJS.Worksheet): number | null {
  const wanted = normalizeName(KEY_HEADER);
  for (let r = 1; r <= HEADER_SEARCH_ROWS; r++) {
    const value = cellValue(ws.getRow(r).getCell(1));
    if (typeof value === 'string' && normalizeName(value) === wanted) return r;
  }
  return null;
}

/**
 * Lee la hoja como tabla: encabezados de la fila encontrada y una entrada por fila con «ID proyecto», con cada
 * valor bajo su nombre de columna (`null` si la celda está vacía). `null` si la hoja no tiene encabezado.
 */
export function readTable(ws: ExcelJS.Worksheet): Table | null {
  const headerRow = findHeaderRow(ws);
  if (headerRow === null) return null;
  const columns: { name: string; index: number }[] = [];
  for (let c = 1; c <= ws.columnCount; c++) {
    const name = cellValue(ws.getRow(headerRow).getCell(c));
    if (typeof name === 'string' && name.trim() !== '') columns.push({ name: name.trim(), index: c });
  }
  const rows: Record<string, CellValue>[] = [];
  for (let r = headerRow + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    if (cellValue(row.getCell(1)) === null) continue;
    rows.push(Object.fromEntries(columns.map((c) => [c.name, cellValue(row.getCell(c.index))])));
  }
  return { headers: columns.map((c) => c.name), rows };
}
