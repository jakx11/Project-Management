import { classifyEnd, summarize } from './summary';
import type { IsoDay, TransferData, TransferDigest } from './types';

// T410 · lo que el Tablero y la ficha de solo lectura muestran de una transferencia. Los veredictos no dependen
// de la fecha; solo los contratos, por eso viajan sus fechas de fin y se resuelven con el corte del Tablero.

const NO_DATE_CTX = { today: '0001-01-01', approvedBudgetUsd: null, schedule: null } as const;

export function digest(t: TransferData): TransferDigest {
  const s = summarize(t, NO_DATE_CTX);
  return {
    activePoints: s.activePoints,
    donePoints: s.donePoints,
    packagePct: s.packagePct,
    critical: s.critical,
    open: s.open,
    unmonitored: s.services.unmonitored,
    modalityLabel: s.modalityLabel,
    phases: s.phases,
    phasesSigned: s.phasesSigned,
    signaturesDone: s.signaturesDone,
    verdictTransfer: s.verdictTransfer,
    verdictFinal: s.verdictFinal,
    contractEnds: t.contracts.flatMap((c) => (c.end === null ? [] : [c.end])),
    contractsTotal: t.contracts.length,
  };
}

export function resolveTransfer(d: TransferDigest, cutoff: IsoDay): { dueSoon: number; expired: number } {
  let dueSoon = 0;
  let expired = 0;
  for (const end of d.contractEnds) {
    const kind = classifyEnd(end, cutoff);
    if (kind === 'expired') expired += 1;
    else if (kind === 'dueSoon') dueSoon += 1;
  }
  return { dueSoon, expired };
}
