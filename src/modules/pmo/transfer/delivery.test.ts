import { describe, expect, it } from 'vitest';
import type { DeliveryList } from '../../../shared/delivery-list';
import { applyList, createdMessage } from './delivery';
import { seedTransfer } from './seed';
import { newTransfer } from './template';
import { TEXTS } from './texts';
import { transferIssues } from './validate';

// T702 · aplicar una lista de entrega y decir cuánto trae (LE-01, LE-03, LE-07). Lista inventada.

const LIST: DeliveryList = {
  groups: [
    { groupId: 'G-01', name: 'Grupo uno' },
    { groupId: 'G-07', name: 'Cierre' },
  ],
  points: [
    {
      pointId: 'T-01',
      groupId: 'G-01',
      text: 'Primer punto',
      critical: true,
      owner: 'Alguien',
      suggestedFolder: '01 Carpeta',
      isFinalActPoint: false,
    },
    {
      pointId: 'T-02',
      groupId: 'G-07',
      text: 'Acta final',
      critical: false,
      owner: null,
      suggestedFolder: null,
      isFinalActPoint: true,
    },
  ],
};

describe('T702: applyList', () => {
  it('reemplaza grupos y puntos (pendientes y en blanco), ajusta contadores y conserva lo demás', () => {
    const before = newTransfer();
    const t = applyList(before, LIST);
    expect(t.groups).toEqual(LIST.groups);
    expect(t.points).toEqual(
      LIST.points.map((p) => ({
        ...p,
        phaseId: null,
        status: 'pendiente',
        date: null,
        evidence: null,
        notes: null,
      })),
    );
    expect(t.counters).toEqual({ ...before.counters, point: 3, group: 8 });
    expect({ ...t, groups: [], points: [], counters: null }).toEqual({
      ...before,
      groups: [],
      points: [],
      counters: null,
    });
    expect(transferIssues(t)).toEqual([]);
  });

  it('LE-01: la semilla con lista la aplica; sin lista queda la plantilla', () => {
    const empty = {
      system: null,
      goLive: null,
      techLead: null,
      opsTechOwner: null,
      modality: null,
      sections: null,
    };
    expect(seedTransfer(newTransfer(), { ...empty, list: LIST }).points).toHaveLength(2);
    expect(seedTransfer(newTransfer(), empty)).toEqual(newTransfer());
  });
});

describe('T702: createdMessage (LE-07)', () => {
  it('con la plantilla dice lo mismo que el texto aprobado', () => {
    expect(createdMessage(newTransfer())).toBe(TEXTS.t006);
  });

  it('cuenta la lista real y las fases', () => {
    const t = applyList(newTransfer(), LIST);
    expect(createdMessage(t)).toContain('2 puntos en 2 grupos (1 críticos), 10 contratos, 6 firmas');
    const phase = t.phases[0];
    if (phase === undefined) throw new Error('sin fase');
    expect(createdMessage({ ...t, phases: [phase, { ...phase, phaseId: 'F-02' }] })).toContain('y 2 fases.');
  });
});
