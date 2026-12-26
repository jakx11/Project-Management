import type { Contract, ContractType, IsoDay, Modality, Monitored, Phase, TransferData } from './types';

// T408 · edición pura: reciben `TransferData` y devuelven uno nuevo (nunca mutan el recibido). La confirmación de lo
// destructivo la pide la interfaz. Los puntos van siempre seguidos en el orden en que se ven (spec cambios-2-3); los
// contadores de lo demás solo avanzan: un ID quitado no se reutiliza.

export type IdKind = 'point' | 'punch' | 'contract' | 'phase' | 'group';

const PREFIX: Record<IdKind, string> = { point: 'T', punch: 'P', contract: 'C', phase: 'F', group: 'G' };

export const FULL_PROJECT_PHASE = 'Proyecto completo';

/** El siguiente ID del tipo y el documento con el contador ya avanzado. */
export function nextId(t: TransferData, kind: IdKind): { id: string; t: TransferData } {
  const n = t.counters[kind];
  return {
    id: `${PREFIX[kind]}-${String(n).padStart(2, '0')}`,
    t: { ...t, counters: { ...t.counters, [kind]: n + 1 } },
  };
}

/**
 * Deja los puntos en el orden en que se ven (por grupo) y los numera `T-01`, `T-02`… sin huecos. Nada guarda una
 * referencia a un punto por su número: la plantilla se reconoce por su texto.
 */
export function renumberPoints(t: TransferData): TransferData {
  const order = new Map(t.groups.map((g, i) => [g.groupId, i]));
  const rank = (groupId: string) => order.get(groupId) ?? t.groups.length;
  const points = [...t.points]
    .sort((a, b) => rank(a.groupId) - rank(b.groupId))
    .map((p, i) => {
      const pointId = `${PREFIX.point}-${String(i + 1).padStart(2, '0')}`;
      return p.pointId === pointId ? p : { ...p, pointId };
    });
  const next = points.length + 1;
  if (t.counters.point === next && points.every((p, i) => p === t.points[i])) return t;
  return { ...t, points, counters: { ...t.counters, point: next } };
}

export function addPoint(t: TransferData, groupId: string): { t: TransferData; pointId: string } {
  const { id, t: next } = nextId(t, 'point');
  const point = {
    pointId: id,
    groupId,
    text: '',
    critical: false,
    owner: null,
    phaseId: null,
    status: 'pendiente' as const,
    date: null,
    evidence: null,
    notes: null,
    suggestedFolder: null,
    isFinalActPoint: false,
  };
  return { t: { ...next, points: [...next.points, point] }, pointId: id };
}

export function removePoint(t: TransferData, pointId: string): TransferData {
  return renumberPoints({ ...t, points: t.points.filter((p) => p.pointId !== pointId) });
}

export function addGroup(t: TransferData, name: string): TransferData {
  const { id, t: next } = nextId(t, 'group');
  return { ...next, groups: [...next.groups, { groupId: id, name }] };
}

export function renameGroup(t: TransferData, groupId: string, name: string): TransferData {
  return { ...t, groups: t.groups.map((g) => (g.groupId === groupId ? { ...g, name } : g)) };
}

export function removeGroup(t: TransferData, groupId: string): TransferData | { error: 'GroupHasPoints' } {
  if (t.points.some((p) => p.groupId === groupId)) return { error: 'GroupHasPoints' };
  return { ...t, groups: t.groups.filter((g) => g.groupId !== groupId) };
}

export interface Orphaned {
  points: number;
  punch: number;
}

/** Quita la fase; los puntos y pendientes que la tenían quedan sin fase (CT-28). */
export function removePhase(t: TransferData, phaseId: string): { t: TransferData; orphaned: Orphaned } {
  const orphaned: Orphaned = {
    points: t.points.filter((p) => p.phaseId === phaseId).length,
    punch: t.punchList.filter((i) => i.phaseId === phaseId).length,
  };
  return {
    orphaned,
    t: {
      ...t,
      phases: t.phases.filter((f) => f.phaseId !== phaseId),
      points: t.points.map((p) => (p.phaseId === phaseId ? { ...p, phaseId: null } : p)),
      punchList: t.punchList.map((i) => (i.phaseId === phaseId ? { ...i, phaseId: null } : i)),
    },
  };
}

/**
 * Con «Definitiva» solo existe «Proyecto completo». Si ya hay una con ese nombre se conserva; si no, se crea una
 * limpia (no hereda la firma de otra fase). Las demás se quitan y dejan sus puntos y pendientes sin fase.
 */
export function setModality(t: TransferData, modality: Modality): TransferData {
  let out: TransferData = { ...t, delivery: { ...t.delivery, modality } };
  if (modality !== 'Definitiva') return out;
  const keep = out.phases.find((f) => f.name === FULL_PROJECT_PHASE);
  for (const f of out.phases) {
    if (f.phaseId !== keep?.phaseId) out = removePhase(out, f.phaseId).t;
  }
  if (keep !== undefined) return out;
  const { id, t: next } = nextId(out, 'phase');
  return { ...next, phases: [{ ...EMPTY_PHASE, phaseId: id, name: FULL_PROJECT_PHASE }] };
}

const EMPTY_PHASE: Phase = {
  phaseId: '',
  name: '',
  scope: null,
  transferDate: null,
  goLiveDate: null,
  status: 'Por entregar',
  transferActSigned: false,
  transferActDate: null,
  acceptance: null,
  finalActSigned: false,
  finalActDate: null,
};

/** Cerrar sin fecha de cierre toma la de hoy (CT-13). */
export function closePunchItem(t: TransferData, itemId: string, today: IsoDay): TransferData {
  return {
    ...t,
    punchList: t.punchList.map((i) =>
      i.itemId === itemId ? { ...i, status: 'Cerrado', closeDate: i.closeDate ?? today } : i,
    ),
  };
}

/** Marcar «Sí» sin fecha de alta copia la fecha de entrega (CT-14). */
export function setMonitoring(t: TransferData, contractId: string, value: Monitored): TransferData {
  return {
    ...t,
    contracts: t.contracts.map((c) =>
      c.contractId === contractId && c.type === 'Servicio con monitoreo'
        ? {
            ...c,
            monitored: value,
            monitoringDate: value === 'Sí' ? (c.monitoringDate ?? c.deliveryDate) : c.monitoringDate,
          }
        : c,
    ),
  };
}

export function addContract(t: TransferData, type: ContractType): TransferData {
  const { id, t: next } = nextId(t, 'contract');
  const contract: Contract = {
    contractId: id,
    type,
    vendor: null,
    item: '',
    start: null,
    end: null,
    sla: null,
    contact247: null,
    serviceClass: null,
    capacity: null,
    deliveryDate: null,
    monitored: type === 'Servicio con monitoreo' ? 'No' : null,
    monitoringDate: null,
    notes: null,
  };
  return { ...next, contracts: [...next.contracts, contract] };
}
