import type { DeliveryList } from '../../../shared/delivery-list';
import { newTransfer } from './template';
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

// T703 · la lista genérica ya puesta en un proyecto que tiene lista propia.

const sameRecord = (a: object, b: object): boolean => {
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].every((key) => x[key] === y[key]);
};

// Los números cambian al renumerar: un punto de la plantilla se reconoce por su texto.
const byText = (points: readonly Point[]): Map<string, Point> => new Map(points.map((p) => [p.text, p]));

/** Grupos renombrados o añadidos a la plantilla: se descartan al reemplazar la lista. */
export function customGroups(t: TransferData): number {
  const generic = newTransfer().groups;
  return t.groups.filter((g) => !generic.some((other) => sameRecord(g, other))).length;
}

/** Ningún punto tocado: los mismos puntos y grupos de la plantilla, sin nada capturado encima (LE-04). */
export function isUntouchedGeneric(t: TransferData): boolean {
  const generic = newTransfer();
  return (
    t.points.length === generic.points.length &&
    capturedPoints(t) === 0 &&
    t.groups.length === generic.groups.length &&
    customGroups(t) === 0
  );
}

/** Puntos que se perderían al reemplazar la lista: los cambiados y los agregados a la plantilla. */
export function capturedPoints(t: TransferData): number {
  const generic = byText(newTransfer().points);
  return t.points.filter((p) => {
    const original = generic.get(p.text);
    // Cada punto de la plantilla se reconoce una sola vez: una copia suya es un punto agregado.
    generic.delete(p.text);
    return original === undefined || !sameRecord(p, { ...original, pointId: p.pointId });
  }).length;
}

/** Aunque esté editada, sigue siendo la genérica si sus puntos se reconocen más en ella que en la propia. */
export function isGenericList(t: TransferData, list: DeliveryList): boolean {
  const matches = (source: readonly { text: string }[]): number => {
    const texts = new Set(source.map((p) => p.text));
    return t.points.filter((p) => texts.has(p.text)).length;
  };
  return matches(newTransfer().points) > matches(list.points);
}
