import type { ScheduleData } from '../schedule/types';
import type { Contract, IsoDay, Point, PointStatus, PunchItem, TransferData } from './types';
import { newTransfer } from './template';

// Constructores para las pruebas del dominio de la transferencia y generador con semilla fija (sin librería de
// propiedades, plan pmo-transferencia-cierre §5.2).

export const TODAY: IsoDay = '2027-03-01';

export const ctx = (
  over: Partial<{ today: IsoDay; approvedBudgetUsd: number | null; schedule: ScheduleData | null }> = {},
) => ({
  today: TODAY,
  approvedBudgetUsd: null,
  schedule: null,
  ...over,
});

/** La plantilla con todos los puntos en el estado dado salvo que `keep` diga otra cosa. */
export function withPoints(
  status: PointStatus,
  t: TransferData = newTransfer(),
  pick: (p: Point) => boolean = () => true,
): TransferData {
  return { ...t, points: t.points.map((p) => (pick(p) ? { ...p, status } : p)) };
}

/** Todos los puntos críticos cumplidos (los demás siguen pendientes). */
export function allCriticalDone(t: TransferData = newTransfer()): TransferData {
  return withPoints('cumplido', t, (p) => p.critical);
}

export function punch(over: Partial<PunchItem> & { itemId: string }): PunchItem {
  return {
    description: `Pendiente ${over.itemId}`,
    severity: 'Media',
    phaseId: null,
    owner: null,
    commitDate: null,
    impact: null,
    status: 'Abierto',
    closeDate: null,
    notes: null,
    ...over,
  };
}

export function withPunch(t: TransferData, ...items: PunchItem[]): TransferData {
  return { ...t, punchList: [...t.punchList, ...items] };
}

export function contract(over: Partial<Contract> & { contractId: string }): Contract {
  return {
    type: 'Otro',
    vendor: null,
    item: `Contrato ${over.contractId}`,
    start: null,
    end: null,
    sla: null,
    contact247: null,
    serviceClass: null,
    capacity: null,
    deliveryDate: null,
    monitored: null,
    monitoringDate: null,
    notes: null,
    ...over,
  };
}

/** El elemento que la prueba da por existente. */
export function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('Elemento esperado en la prueba y ausente');
  return value;
}

/** PRNG mulberry32: misma semilla, misma secuencia, en [0, 1). */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = state;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(rng: () => number, items: readonly T[]): T => must(items[Math.floor(rng() * items.length)]);

/** Una transferencia con estados, pendientes y contratos al azar (con la semilla del generador). */
export function randomTransfer(
  rng: () => number,
  size = { points: 44, punch: 8, contracts: 10 },
): TransferData {
  const base = newTransfer();
  const statuses: PointStatus[] = ['pendiente', 'cumplido', 'cumplido', 'na'];
  const points: Point[] = Array.from({ length: size.points }, (_, i) => {
    const tpl = must(base.points[i % base.points.length]);
    return {
      ...tpl,
      pointId: `T-${String(i + 1).padStart(2, '0')}`,
      critical: rng() < 0.5,
      isFinalActPoint: i === 35 && size.points > 35,
      status: pick(rng, statuses),
    };
  });
  const punchList = Array.from({ length: size.punch }, (_, i) =>
    punch({
      itemId: `P-${String(i + 1).padStart(2, '0')}`,
      severity: pick(rng, ['Alta', 'Media', 'Baja'] as const),
      status: pick(rng, ['Abierto', 'En proceso', 'Cerrado'] as const),
    }),
  );
  const day = (offset: number): IsoDay => {
    const d = new Date(Date.UTC(2027, 0, 1) + offset * 86_400_000);
    return d.toISOString().slice(0, 10);
  };
  const contracts = Array.from({ length: size.contracts }, (_, i) =>
    contract({
      contractId: `C-${String(i + 1).padStart(2, '0')}`,
      type: pick(rng, ['Servicio con monitoreo', 'Garantía de equipos', 'Otro'] as const),
      end: rng() < 0.2 ? null : day(Math.floor(rng() * 200)),
      deliveryDate: rng() < 0.5 ? null : day(Math.floor(rng() * 60)),
      monitored: pick(rng, ['Sí', 'No', 'N/A', null] as const),
    }),
  );
  const phaseCount = 1 + Math.floor(rng() * 3);
  const phases = Array.from({ length: phaseCount }, (_, i) => ({
    ...must(base.phases[0]),
    phaseId: `F-${String(i + 1).padStart(2, '0')}`,
    name: `Fase ${String(i + 1)}`,
    transferActSigned: rng() < 0.5,
  }));
  return {
    ...base,
    phases,
    points,
    punchList,
    contracts,
    counters: {
      ...base.counters,
      point: size.points + 1,
      punch: size.punch + 1,
      contract: size.contracts + 1,
    },
  };
}
