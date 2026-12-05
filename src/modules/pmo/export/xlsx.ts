import ExcelJS from 'exceljs';
import { renameSync, rmSync, writeFileSync } from 'node:fs';
import type { Project } from '../model';
import { buildSheets, type Cell, type ExportContext } from './sheets';

// «Exportar a Excel» (T017, CA-24, CA-32, CA-33): un libro por proyecto con el formato de
// `02-DOCS/wiki/pmo/formato-excel-pulse.md`. Solo valores; la base no se toca.

export type { ExportContext } from './sheets';

export type ExportResult = { ok: true; value: string } | { ok: false; code: 'CannotWrite' };

const FORMAT = {
  date: 'yyyy-mm-dd',
  usd: '#,##0.00',
  fraction: '0 %',
  decimal2: '0.00',
} as const;

const toDate = (iso: string): Date => new Date(`${iso}T00:00:00.000Z`);

function writeCell(cell: ExcelJS.Cell, value: Cell): void {
  if (value === null || typeof value === 'string' || typeof value === 'number') {
    cell.value = value;
  } else if ('date' in value) {
    cell.value = toDate(value.date);
    cell.numFmt = FORMAT.date;
  } else if ('usd' in value) {
    cell.value = value.usd;
    cell.numFmt = FORMAT.usd;
  } else if ('fraction' in value) {
    cell.value = value.fraction;
    cell.numFmt = FORMAT.fraction;
  } else {
    cell.value = value.decimal2;
    cell.numFmt = FORMAT.decimal2;
  }
}

/** Arma el libro y lo guarda en `destPath` de forma atómica (temporal + renombrar). */
export async function exportProjectToXlsx(
  project: Project,
  context: ExportContext,
  destPath: string,
): Promise<ExportResult> {
  // Nunca rechaza la promesa: cualquier fallo al armar o escribir el libro es «no se pudo guardar», y la base
  // no se toca (spec, *Errores*).
  const temp = `${destPath}.${String(process.pid)}.tmp`;
  try {
    const buffer = await buildWorkbook(project, context).xlsx.writeBuffer();
    writeFileSync(temp, Buffer.from(buffer));
    renameSync(temp, destPath);
    return { ok: true, value: destPath };
  } catch {
    rmSync(temp, { force: true });
    return { ok: false, code: 'CannotWrite' };
  }
}

function buildWorkbook(project: Project, context: ExportContext): ExcelJS.Workbook {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'PULSE PMO';
  workbook.created = new Date(context.generatedAt);
  workbook.modified = workbook.created;

  for (const sheet of buildSheets(project, context)) {
    const ws = workbook.addWorksheet(sheet.name, {
      state: sheet.hidden ? 'hidden' : 'visible',
      views: sheet.hidden ? [] : [{ state: 'frozen', ySplit: 1 }],
    });
    sheet.rows.forEach((row, r) => {
      row.forEach((value, c) => {
        writeCell(ws.getCell(r + 1, c + 1), value);
      });
    });
    const header = sheet.rows[0] ?? [];
    ws.getRow(1).font = { bold: true };
    ws.columns = header.map((title) => ({ width: Math.max(12, String(title ?? '').length + 2) }));
  }

  return workbook;
}
