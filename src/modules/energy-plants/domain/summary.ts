import { CATALOG } from './catalog';
import {
  ANSWERABLE_IDS,
  checklistCounts,
  checklistPct,
  gateReady,
  pct,
  ticketState,
  traceabilityPct,
} from './rules';
import { DATE_KEYS, type PlantData } from './types';

// Las cifras de la hoja «Resumen» (CA-09), para la pantalla de la planta.

export interface PlantSummary {
  checklist: { done: number; pending: number; notApplicable: number; pct: number };
  gatesReady: number;
  answered: number;
  answerable: number;
  datesReceived: number;
  dates: number;
  requirements: {
    total: number;
    yes: number;
    toConfirm: number;
    no: number;
    applicable: number;
    confirmedPct: number;
    pendingHigh: number;
    traceabilityPct: number;
  };
  equipment: { defined: number; total: number };
  people: number;
  openTickets: number;
  incompleteTickets: number;
  approvals: { signed: number; total: number };
}

const filled = (value: string | null | undefined): boolean => value != null && value !== '';

/** Preguntas respondidas de 45: A1, A2 y A6 cuentan cuando «Proyecto» ya tiene el dato. */
export function answeredCount(doc: PlantData, location: string | null = null): number {
  const fromProject: Record<string, boolean> = {
    A1: doc.info.types.length > 0,
    A2: filled(location),
    A6: filled(doc.info.modality),
  };
  return ANSWERABLE_IDS.filter((id) => fromProject[id] ?? filled(doc.answers[id]?.answer)).length;
}

export function plantSummary(doc: PlantData, location: string | null = null): PlantSummary {
  const requirements = doc.requirements.filter((r) => filled(r.id));
  const count = (status: string): number => requirements.filter((r) => r.status === status).length;
  const yes = count('Sí');
  const no = count('No');
  const tickets = doc.tickets.map(ticketState);
  const approvals = doc.approvals.filter((a) => filled(a.role));
  return {
    checklist: { ...checklistCounts(doc), pct: checklistPct(doc) },
    gatesReady: CATALOG.steps.filter((s) => gateReady(doc, s.n)).length,
    answered: answeredCount(doc, location),
    answerable: ANSWERABLE_IDS.length,
    datesReceived: DATE_KEYS.filter((key) => filled(doc.dates[key].date)).length,
    dates: DATE_KEYS.length,
    requirements: {
      total: requirements.length,
      yes,
      toConfirm: count('Por confirmar'),
      no,
      applicable: requirements.length - no,
      confirmedPct: pct(yes, requirements.length - no),
      pendingHigh: requirements.filter((r) => r.priority === 'Alta' && r.status === 'Por confirmar').length,
      traceabilityPct: traceabilityPct(doc),
    },
    equipment: {
      defined: doc.equipment.filter((e) => e.status === 'Definido' || e.status === 'Aprobado').length,
      total: doc.equipment.filter((e) => filled(e.id)).length,
    },
    people: doc.people.filter((p) => filled(p.name)).length,
    openTickets: doc.tickets.filter((t) => t.status === 'Abierto' || t.status === 'En revisión').length,
    incompleteTickets: tickets.filter((t) => t !== null && !t.complete).length,
    approvals: { signed: approvals.filter((a) => a.signed === '☑').length, total: approvals.length },
  };
}
