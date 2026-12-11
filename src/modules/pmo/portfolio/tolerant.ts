import type ExcelJS from 'exceljs';

// Búsqueda tolerante de hojas por nombre, compartida por el lector del Tablero (libros de portafolio) y el del
// cronograma (T308). No depende del estado de ningún lector. La clave tolerante de columnas y valores es
// `tolerantKey` de `cells.ts`; esta es la de los nombres de hoja, como hasta ahora.

/** Texto sin tildes, en minúsculas y sin espacios en los bordes: así se comparan nombres de hojas y columnas. */
export const normalizeName = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

/** La hoja con ese nombre (sin tildes ni mayúsculas), o `undefined`. */
export function findSheet(workbook: ExcelJS.Workbook, name: string): ExcelJS.Worksheet | undefined {
  const wanted = normalizeName(name);
  return workbook.worksheets.find((ws) => normalizeName(ws.name) === wanted);
}
