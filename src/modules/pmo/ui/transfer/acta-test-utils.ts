import { scadaProject } from '../test-fixtures';
import { summarize } from '../../transfer/summary';
import { newTransfer } from '../../transfer/template';
import { allCriticalDone, punch } from '../../transfer/test-fixtures';
import type { Point, TransferData } from '../../transfer/types';
import type { ActaInput } from './acta-model';

export const ACTA_TODAY = '2027-03-01';

export function actaInput(transfer: TransferData = newTransfer()): ActaInput {
  const project = scadaProject();
  const summary = summarize(transfer, {
    today: ACTA_TODAY,
    approvedBudgetUsd: project.general.approvedBudgetUsd,
    schedule: project.schedule,
  });
  return { id: project.id, general: project.general, transfer, summary, today: ACTA_TODAY };
}

/** La plantilla con `n` puntos en total (los de la plantilla y los que falten, todos en el grupo G-01). */
export function withPointCount(n: number, t: TransferData = newTransfer()): TransferData {
  const first = t.points[0] as Point;
  const extra: Point[] = Array.from({ length: Math.max(0, n - t.points.length) }, (_, i) => ({
    ...first,
    pointId: `T-${String(200 + i)}`,
    text: `Punto adicional ${String(i + 1)}`,
    critical: false,
    isFinalActPoint: false,
  }));
  return { ...t, points: [...t.points, ...extra] };
}

export const readyToSign = (): TransferData => ({
  ...allCriticalDone(),
  punchList: [punch({ itemId: 'P-01', severity: 'Media', description: 'Rotular gabinetes' })],
});
