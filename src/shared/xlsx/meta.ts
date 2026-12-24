import type ExcelJS from 'exceljs';

// Hoja oculta `_meta` de todo libro que la app exporta (constitución, principio 3b): dos columnas, `clave` y `valor`.

export interface BookMeta {
  schemaVersion: string;
  type: string;
  projectId: string;
  author: string;
  generatedAt: string;
}

export function addMetaSheet(wb: ExcelJS.Workbook, meta: BookMeta): void {
  const ws = wb.addWorksheet('_meta', { state: 'hidden' });
  const rows: [string, string][] = [
    ['clave', 'valor'],
    ['schemaVersion', meta.schemaVersion],
    ['type', meta.type],
    ['projectId', meta.projectId],
    ['author', meta.author],
    ['generatedAt', meta.generatedAt],
  ];
  rows.forEach(([k, v], r) => {
    ws.getCell(r + 1, 1).value = k;
    ws.getCell(r + 1, 2).value = v;
  });
  ws.getRow(1).font = { bold: true };
  ws.columns = [{ width: 16 }, { width: 30 }];
}
