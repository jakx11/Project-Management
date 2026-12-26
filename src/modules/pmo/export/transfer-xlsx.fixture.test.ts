import ExcelJS from 'exceljs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { projectOf } from '../schedule-import/test-plan';
import { newTransfer } from '../transfer/template';
import { contract, punch } from '../transfer/test-fixtures';
import type { TransferData } from '../transfer/types';
import { buildTransferWorkbook, type TransferExportContext } from './transfer-xlsx';
import { ROOT } from './test-fixtures';

// T451 · ejemplo versionado del libro 27 exportado (pmo-transferencia v1; principio 8a). Para regenerarlo al subir
// la versión del formato: `PULSE_WRITE_FIXTURE=1 npx vitest run src/modules/pmo/export/transfer-xlsx.fixture.test.ts`.

const FIXTURE = path.join(ROOT, 'fixtures/libro-transferencia-v1/P-021-transferencia.xlsx');
const HEADERS = JSON.parse(readFileSync(path.join(ROOT, 'fixtures/libro-27-encabezados.json'), 'utf8')) as {
  hojas: { nombre: string; oculta: boolean }[];
  paquete: string[];
  pendientes: string[];
  contratos: string[];
  fases: string[];
};

const CONTEXT: TransferExportContext = {
  today: '2027-03-01',
  author: 'ana.perez',
  now: '2027-03-01T15:00:00.000Z',
};

function fixedTransfer(): TransferData {
  const t = newTransfer();
  return {
    ...t,
    delivery: { ...t.delivery, modality: 'Parcial', system: 'Sistema de ejemplo', goLive: '2027-03-15' },
    indicators: { ...t.indicators, availabilityPct: 98, actualCost: 105_000, scheduleCompliancePct: 90 },
    points: t.points.map((p, i) => (i < 12 ? { ...p, status: 'cumplido' as const, date: '2027-02-20' } : p)),
    punchList: [punch({ itemId: 'P-01', severity: 'Alta', description: 'Ajustar alarmas' })],
    contracts: [contract({ contractId: 'C-01', type: 'Soporte y mantenimiento', end: '2027-04-10' })],
  };
}
const project = () => {
  const base = projectOf(undefined, { id: 'P-021' });
  return { ...base, general: { ...base.general, approvedBudgetUsd: 100_000 } };
};
const build = (): Promise<Uint8Array> => buildTransferWorkbook(project(), fixedTransfer(), CONTEXT);

const headerRow = (ws: ExcelJS.Worksheet, n: number): unknown[] =>
  Array.from({ length: n }, (_, i) => ws.getCell(5, i + 1).value);

async function open(file: string | Uint8Array): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  if (typeof file === 'string') await wb.xlsx.readFile(file);
  else await wb.xlsx.load(Buffer.from(file) as unknown as ExcelJS.Buffer);
  return wb;
}

describe('ejemplo versionado del libro de transferencia (T451, v1)', () => {
  it.runIf(process.env.PULSE_WRITE_FIXTURE === '1')('regenera el ejemplo', async () => {
    mkdirSync(path.dirname(FIXTURE), { recursive: true });
    writeFileSync(FIXTURE, await build());
  });

  it('abre con exceljs: 10 hojas, encabezados de la página y _meta versión 1', async () => {
    const wb = await open(FIXTURE);
    expect(wb.worksheets.map((w) => ({ nombre: w.name, oculta: w.state === 'hidden' }))).toEqual(
      HEADERS.hojas,
    );
    const at = (name: string): ExcelJS.Worksheet => {
      const ws = wb.getWorksheet(name);
      if (ws === undefined) throw new Error(name);
      return ws;
    };
    expect(headerRow(at('Verificación'), HEADERS.paquete.length)).toEqual(HEADERS.paquete);
    expect(headerRow(at('Pendientes'), HEADERS.pendientes.length)).toEqual(HEADERS.pendientes);
    expect(headerRow(at('Contratos y servicios'), HEADERS.contratos.length)).toEqual(HEADERS.contratos);
    expect(headerRow(at('Fases'), HEADERS.fases.length)).toEqual(HEADERS.fases);
    const meta = at('_meta');
    expect(meta.getCell('B2').value).toBe('1');
    expect(meta.getCell('B3').value).toBe('pmo-transferencia');
    expect(meta.getCell('B4').value).toBe('P-021');
  });

  it('el exportador de hoy produce las mismas hojas y encabezados que el ejemplo', async () => {
    const old = await open(FIXTURE);
    const now = await open(await build());
    expect(now.worksheets.map((w) => [w.name, w.state])).toEqual(
      old.worksheets.map((w) => [w.name, w.state]),
    );
    for (const ws of old.worksheets) {
      const other = now.getWorksheet(ws.name);
      expect(other?.getRow(5).values).toEqual(ws.getRow(5).values);
    }
  });
});
