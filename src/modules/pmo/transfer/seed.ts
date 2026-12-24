import type { DeliveryList } from '../../../shared/delivery-list';
import { applyList } from './delivery';
import type { Modality, Phase, TransferData } from './types';

// Semilla de una transferencia que aún no se guarda (CA-23). Neutra: la arma la composición (`src/renderer`) con lo
// que sabe del proyecto; el núcleo no sabe de dónde sale. Una transferencia guardada nunca pasa por aquí.

export interface TransferSeed {
  system: string | null;
  goLive: string | null;
  techLead: string | null;
  opsTechOwner: string | null;
  modality: Modality | null;
  /** Secciones de una entrega parcial. */
  sections: number | null;
  /** Lista de entrega propia del proyecto; sin ella queda la de la plantilla. */
  list?: DeliveryList;
}

/** Más secciones que estas es un dato mal tecleado: se deja la fase única. */
const MAX_SEEDED_PHASES = 30;

export function seedTransfer(template: TransferData, seed: TransferSeed): TransferData {
  const listed = seed.list === undefined ? template : applyList(template, seed.list);
  const { delivery } = listed;
  const count = seed.modality === 'Parcial' ? (seed.sections ?? 0) : 0;
  const base = listed.phases[0];
  const phases: Phase[] =
    base === undefined || count < 1 || count > MAX_SEEDED_PHASES
      ? listed.phases
      : Array.from({ length: count }, (_, i) => ({
          ...base,
          phaseId: `F-${String(i + 1).padStart(2, '0')}`,
          name: `Sección ${String(i + 1)}`,
        }));
  return {
    ...listed,
    delivery: {
      ...delivery,
      system: seed.system,
      goLive: seed.goLive,
      modality: seed.modality,
      deliveredBy: { ...delivery.deliveredBy, techLead: seed.techLead },
      receivedBy: { ...delivery.receivedBy, opsTechOwner: seed.opsTechOwner },
    },
    phases,
    counters: { ...listed.counters, phase: phases.length + 1 },
  };
}
