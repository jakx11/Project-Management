import { CATALOG } from './catalog';
import { DATE_KEYS, type Equipment, type PlantData, type Priority } from './types';

// Documento de una planta nueva (CA-01): 141 puntos en ☐ con su rol sugerido, sin respuestas, los requerimientos
// «Por confirmar», los equipos de la plantilla, los roles de firma y las áreas.

const textOrNull = (value: string): string | null => (value === '' ? null : value);
const numberOrNull = (value: number | ''): number | null => (value === '' ? null : value);

const equipment = (): Equipment[] =>
  CATALOG.equipos.map((e) => ({
    id: textOrNull(e.id),
    type: textOrNull(e.tipo),
    location: textOrNull(e.ubic),
    quantity: numberOrNull(e.cant),
    capacity: textOrNull(e.cap),
    brand: textOrNull(e.marca),
    copperPorts: numberOrNull(e.cobre),
    fiberPorts: numberOrNull(e.fibra),
    poe: textOrNull(e.poe),
    redundancy: textOrNull(e.red),
    shared: textOrNull(e.comp),
    provider: textOrNull(e.prov),
    status: textOrNull(e.est),
    description: textOrNull(e.desc),
    notes: textOrNull(e.notas),
  }));

export function initialDocument(): PlantData {
  return {
    schemaVersion: 1,
    info: {
      pid: null,
      plantName: null,
      capacityMw: null,
      types: [],
      modality: null,
      sections: null,
      opsRep: null,
      epcRep: null,
      version: null,
    },
    dates: Object.fromEntries(
      DATE_KEYS.map((key) => [key, { date: null, deliveredBy: null, receivedOn: null }]),
    ) as PlantData['dates'],
    answers: {},
    checklist: Object.fromEntries(
      CATALOG.steps.flatMap((step) =>
        step.items.map((item) => [
          item.id,
          { role: item.rol, name: null, due: null, done: null, mark: '☐' as const, notes: null },
        ]),
      ),
    ),
    requirements: CATALOG.reqs.map((r) => ({
      id: r.id,
      area: r.area,
      text: r.req,
      origin: r.origen,
      priority: r.prio as Priority,
      verification: r.verif,
      status: 'Por confirmar' as const,
      auto: false,
      owner: null,
      date: null,
      trace: ['☐', '☐', '☐', '☐', '☐'],
      evidence: null,
      notes: null,
    })),
    equipment: equipment(),
    people: [],
    tickets: [],
    assumptions: [],
    approvals: CATALOG.roles.map((role) => ({ role, name: null, date: null, signed: '☐' as const })),
    changes: [],
    areas: [...CATALOG.areas],
  };
}
