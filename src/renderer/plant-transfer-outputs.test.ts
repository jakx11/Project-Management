import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { buildTransferWorkbook } from '../modules/pmo/export/transfer-xlsx';
import { digest } from '../modules/pmo/transfer/digest';
import { seedTransfer } from '../modules/pmo/transfer/seed';
import { summarize, verdicts } from '../modules/pmo/transfer/summary';
import { newTransfer } from '../modules/pmo/transfer/template';
import type { TransferData } from '../modules/pmo/transfer/types';
import { buildActaFinal, buildActaTransferencia } from '../modules/pmo/ui/transfer/acta-model';
import { plantScreens } from './plant-screens';
import { plantView, TODAY } from './plant-test-utils';

// T704 (LE-06): el Tablero, las dos actas y el Excel salen de lo guardado, con la lista de plantas.

const view = plantView();

function plantTransfer(): TransferData {
  const seed = plantScreens.transferSeed(view);
  if (seed === undefined) throw new Error('la vista de ejemplo no es planta');
  return seedTransfer(newTransfer(), seed);
}

const actaInput = (transfer: TransferData) => ({
  id: view.id,
  general: view.general,
  transfer,
  summary: summarize(transfer, { today: TODAY, approvedBudgetUsd: null, schedule: null }),
  today: TODAY,
});

const ids = (from: number, to: number): string[] =>
  Array.from({ length: to - from + 1 }, (_, i) => `T-${String(from + i).padStart(2, '0')}`);

describe('T704: salidas con la lista de plantas', () => {
  it('Tablero: 33 puntos activos y 23 críticos', () => {
    const d = digest(plantTransfer());
    expect(d.activePoints).toBe(33);
    expect(d.critical).toEqual({ active: 23, done: 0, pending: 23 });
  });

  it('Acta de Transferencia: los 33 puntos en sus 7 grupos', () => {
    const model = buildActaTransferencia(actaInput(plantTransfer()));
    expect(model.groups).toHaveLength(7);
    expect(model.groups.flatMap((g) => g.points.map((p) => p.id))).toEqual(ids(1, 33));
    expect(model.groups.map((g) => g.progress)).toEqual([
      '0 de 9',
      '0 de 3',
      '0 de 3',
      '0 de 5',
      '0 de 2',
      '0 de 3',
      '0 de 8',
    ]);
  });

  it('Acta de Aceptación Final: conteos de la lista y cierre T-26 a T-33', () => {
    const model = buildActaFinal(actaInput(plantTransfer()));
    const values = Object.fromEntries(model.verification.map((r) => [r.label, r.value]));
    expect(values['Puntos cumplidos']).toBe('0 de 33');
    expect(values['Puntos críticos cumplidos']).toBe('0 de 23');
    expect(model.criticalUnmet).toHaveLength(23);
    expect(model.closing.map((p) => p.id)).toEqual(ids(26, 33));
  });

  it('LE-03: T-26 cuenta para la transferencia y T-27 no se exige para la Aceptación Final', () => {
    const t = plantTransfer();
    const done = {
      ...t,
      points: t.points.map((p) => ({ ...p, status: p.pointId === 'T-27' ? p.status : 'cumplido' }) as const),
      phases: t.phases.map((f) => ({ ...f, transferActSigned: true })),
    };
    expect(verdicts(done).verdictFinal.ok).toBe(true);
    expect(verdicts(done).verdictTransfer.ok).toBe(false);
    const without26 = {
      ...done,
      points: done.points.map((p) => (p.pointId === 'T-26' ? { ...p, status: 'pendiente' as const } : p)),
    };
    expect(verdicts(without26).verdictFinal.ok).toBe(false);
  });

  it('Excel: la hoja Paquete trae T-01 a T-33 y Listas los 7 grupos', async () => {
    const t = plantTransfer();
    const bytes = await buildTransferWorkbook(view, t, {
      today: TODAY,
      author: 'ana',
      now: `${TODAY}T12:00:00.000Z`,
    });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(Buffer.from(bytes) as unknown as ExcelJS.Buffer);
    const column = (name: string): string[] => {
      const values: string[] = [];
      wb.getWorksheet(name)?.eachRow((row, n) => {
        const value = row.getCell(1).value;
        if (n > 5 && typeof value === 'string') values.push(value);
      });
      return values;
    };
    expect(column('Paquete').filter((v) => v.startsWith('T-'))).toEqual(ids(1, 33));
    expect(column('Listas')).toEqual(t.groups.map((g) => g.name));
  });
});
