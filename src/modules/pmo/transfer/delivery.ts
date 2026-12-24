import type { DeliveryList } from '../../../shared/delivery-list';
import type { Point, TransferData } from './types';

// T702 · una lista de entrega propia (la de Plantas Nuevas llega por la semilla): reemplaza grupos y puntos; lo
// demás de la transferencia no se toca. Neutro: el núcleo no sabe de dónde sale la lista.

/** El número que sigue al mayor de los ID `G-07` / `T-33`. */
const nextAfter = (ids: readonly string[]): number =>
  Math.max(0, ...ids.map((id) => Number(id.slice(2)))) + 1;

export function applyList(t: TransferData, list: DeliveryList): TransferData {
  const points: Point[] = list.points.map((p) => ({
    ...p,
    phaseId: null,
    status: 'pendiente',
    date: null,
    evidence: null,
    notes: null,
  }));
  return {
    ...t,
    groups: list.groups.map((g) => ({ ...g })),
    points,
    counters: {
      ...t.counters,
      point: nextAfter(points.map((p) => p.pointId)),
      group: nextAfter(list.groups.map((g) => g.groupId)),
    },
  };
}

/** Aviso de transferencia nueva, contado sobre la lista real (LE-07); con la plantilla es el texto aprobado. */
export function createdMessage(t: TransferData): string {
  const critical = t.points.filter((p) => p.critical).length;
  const [first] = t.phases;
  const phases =
    t.phases.length === 1 && first !== undefined
      ? `una fase «${first.name}»`
      : `${String(t.phases.length)} fases`;
  return `Se creó con la plantilla PULSE: ${String(t.points.length)} puntos en ${String(t.groups.length)} grupos (${String(critical)} críticos), ${String(t.contracts.length)} contratos, ${String(t.signatures.length)} firmas y ${phases}. Nada se guarda hasta que pulses «Guardar transferencia».`;
}
