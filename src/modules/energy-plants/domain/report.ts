import type { PlantContext, PlantReport } from '../../../shared/plant/types';
import { CATALOG } from './catalog';
import { gateReady, ticketState } from './rules';
import { plantSummary } from './summary';
import { DATE_KEYS, type PlantData } from './types';

// Los datos de una planta que el reporte necesita, en tipos neutros (spec plantas-reporte). No depende de «hoy»: el
// atraso y el estatus los calcula el núcleo con la fecha de corte.

const filled = (value: string | null): boolean => value !== null && value !== '';
const dateNames = new Map(CATALOG.fechas.map((f) => [f.k, f.f]));
const OPEN = new Set(['Abierto', 'En revisión']);

export function plantReport(doc: PlantData, context: PlantContext = {}): PlantReport {
  const summary = plantSummary(doc, context.location ?? null);
  const requirements = doc.requirements.filter((r) => filled(r.id));
  const areas = [...new Set([...doc.areas, ...requirements.map((r) => r.area ?? 'Sin área')])];
  const equipment = doc.equipment.filter((e) => filled(e.id));
  return {
    code: doc.info.pid,
    capacityMw: doc.info.capacityMw,
    types: [...doc.info.types],
    modality: doc.info.modality,
    sections: doc.info.sections,
    opsRep: doc.info.opsRep,
    epcRep: doc.info.epcRep,
    steps: CATALOG.steps.map((step) => ({
      n: step.n,
      name: step.nombre,
      gateReady: gateReady(doc, step.n),
      points: step.items.map((item) => {
        const entry = doc.checklist[item.id];
        return {
          id: item.id,
          text: item.t,
          gate: item.tipo === 'Compuerta',
          mark: entry?.mark ?? '☐',
          due: filled(entry?.due ?? null) ? (entry?.due ?? null) : null,
          owner: entry?.name ?? entry?.role ?? item.rol,
        };
      }),
    })),
    keyDates: DATE_KEYS.map((key) => ({
      key,
      name: dateNames.get(key) ?? key,
      date: filled(doc.dates[key].date) ? doc.dates[key].date : null,
    })),
    answered: summary.answered,
    answerable: summary.answerable,
    requirements: {
      confirmedPct: summary.requirements.confirmedPct,
      areas: areas.flatMap((area) => {
        const own = requirements.filter((r) => (r.area ?? 'Sin área') === area);
        if (own.length === 0) return [];
        const count = (status: string): number => own.filter((r) => r.status === status).length;
        const yes = count('Sí');
        const no = count('No');
        const applicable = own.length - no;
        return [
          {
            area,
            yes,
            toConfirm: count('Por confirmar'),
            no,
            confirmedPct: applicable === 0 ? 0 : Math.round((yes / applicable) * 1000) / 10,
          },
        ];
      }),
      pendingHigh: requirements
        .filter((r) => r.priority === 'Alta' && r.status === 'Por confirmar')
        .map((r) => ({ id: r.id ?? '', area: r.area ?? 'Sin área', text: r.text ?? '' })),
    },
    tickets: {
      open: summary.openTickets,
      incomplete: summary.incompleteTickets,
      list: doc.tickets
        .filter((t) => OPEN.has(t.status ?? ''))
        .map((t) => ({
          id: t.esferaId,
          reason: t.reason,
          status: t.status ?? '',
          missing: ticketState(t)?.missing ?? [],
        })),
    },
    people: doc.people
      .filter((p) => filled(p.name))
      .map((p) => ({ name: p.name ?? '', role: p.role, status: p.status })),
    equipment: {
      defined: summary.equipment.defined,
      total: summary.equipment.total,
      list: equipment.map((e) => ({
        id: e.id ?? '',
        type: e.type,
        location: e.location,
        quantity: e.quantity,
        status: e.status,
      })),
    },
    approvals: doc.approvals
      .filter((a) => filled(a.role))
      .map((a) => ({ role: a.role ?? '', name: a.name, date: a.date, signed: a.signed === '☑' })),
  };
}
