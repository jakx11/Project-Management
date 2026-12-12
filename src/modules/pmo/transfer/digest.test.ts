import { describe, expect, it } from 'vitest';
import { digest, resolveTransfer } from './digest';
import { summarize } from './summary';
import { newTransfer } from './template';
import { allCriticalDone, contract, ctx } from './test-fixtures';
import type { TransferData } from './types';

// T410 · CT-07, CT-22. `resolveTransfer` recibe el corte del Tablero como dato.

describe('digest y resolveTransfer', () => {
  it('digest trae los totales y los veredictos de summarize, sin «hoy»', () => {
    const t = allCriticalDone();
    const s = summarize(t, ctx());
    const d = digest(t);
    expect(d).toMatchObject({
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
      contractsTotal: 10,
      contractEnds: [],
    });
  });

  it('CT-07: contractEnds solo trae los fines presentes y resolve cuenta con el corte', () => {
    const t: TransferData = {
      ...newTransfer(),
      contracts: [
        contract({ contractId: 'C-01', end: '2027-03-01' }),
        contract({ contractId: 'C-02', end: '2027-05-30' }),
        contract({ contractId: 'C-03', end: '2027-05-31' }),
        contract({ contractId: 'C-04', end: '2027-02-28' }),
        contract({ contractId: 'C-05', end: null }),
      ],
    };
    const d = digest(t);
    expect(d.contractEnds).toHaveLength(4);
    expect(d.contractsTotal).toBe(5);
    expect(resolveTransfer(d, '2027-03-01')).toEqual({ dueSoon: 2, expired: 1 });
    expect(resolveTransfer(d, '2027-06-01')).toEqual({ dueSoon: 0, expired: 4 });
  });
});
