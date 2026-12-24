import { describe, expect, it } from 'vitest';
import { seedTransfer, type TransferSeed } from './seed';
import { newTransfer } from './template';
import { transferIssues } from './validate';

// T614 (CA-23): lo que una transferencia sin guardar toma de la semilla. Datos inventados.

const SEED: TransferSeed = {
  system: 'Planta de ejemplo',
  goLive: '2027-09-30',
  techLead: 'Ana Prueba',
  opsTechOwner: 'Rosa Operaciones',
  modality: 'Parcial',
  sections: 3,
};

describe('T614: seedTransfer', () => {
  it('llena sistema, Go Live, líder técnico, responsable OT, modalidad y una fase por sección', () => {
    const t = seedTransfer(newTransfer(), SEED);
    expect(t.delivery).toMatchObject({
      system: 'Planta de ejemplo',
      goLive: '2027-09-30',
      modality: 'Parcial',
      deliveredBy: { techLead: 'Ana Prueba', cyberLead: null },
      receivedBy: { serviceOwner: null, supportOwner: null, opsTechOwner: 'Rosa Operaciones' },
    });
    expect(t.phases.map((f) => [f.phaseId, f.name])).toEqual([
      ['F-01', 'Sección 1'],
      ['F-02', 'Sección 2'],
      ['F-03', 'Sección 3'],
    ]);
    expect(t.counters.phase).toBe(4);
    expect(transferIssues(t)).toEqual([]);
  });

  it('Definitiva, sin secciones o con un número absurdo deja «Proyecto completo»', () => {
    for (const patch of [
      { modality: 'Definitiva' as const },
      { sections: null },
      { sections: 0 },
      { sections: 100_000 },
    ]) {
      const t = seedTransfer(newTransfer(), { ...SEED, ...patch });
      expect(t.phases).toEqual(newTransfer().phases);
      expect(t.counters.phase).toBe(2);
    }
  });

  it('una semilla vacía no cambia la plantilla', () => {
    const empty = {
      system: null,
      goLive: null,
      techLead: null,
      opsTechOwner: null,
      modality: null,
      sections: null,
    };
    expect(seedTransfer(newTransfer(), empty)).toEqual(newTransfer());
  });
});
