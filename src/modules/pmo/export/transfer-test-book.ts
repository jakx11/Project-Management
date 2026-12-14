import ExcelJS from 'exceljs';
import { projectOf } from '../schedule-import/test-plan';
import { newTransfer } from '../transfer/template';
import { buildTransferWorkbook } from './transfer-xlsx';

// Libro de transferencia de prueba: el que genera la app (T424) y, si se pide, sin la hoja «_meta».
export async function transferWorkbookBytes(opts: { dropMeta?: boolean } = {}): Promise<Uint8Array> {
  const bytes = await buildTransferWorkbook(projectOf(undefined, { id: 'P-021' }), newTransfer(), {
    today: '2027-03-01',
    author: 'ana.perez',
    now: '2027-03-01T15:00:00.000Z',
  });
  if (opts.dropMeta !== true) return bytes;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(bytes) as unknown as ExcelJS.Buffer);
  const meta = wb.getWorksheet('_meta');
  if (meta !== undefined) wb.removeWorksheet(meta.id);
  return Buffer.from(await wb.xlsx.writeBuffer());
}
