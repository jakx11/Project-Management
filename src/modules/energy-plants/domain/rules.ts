import { CATALOG, type CatalogQuestion } from './catalog';
import type { PlantData, Ticket } from './types';

// Reglas del protocolo (spec plantas-levantamiento CA-07 a CA-12), las mismas fórmulas del libro. Puras.

/** Porcentaje de 0 a 100 con un decimal; 0 si no hay de qué. */
export const pct = (part: number, whole: number): number =>
  whole <= 0 ? 0 : Math.round((part / whole) * 1000) / 10;

const stepOf = (n: number) => CATALOG.steps.find((s) => s.n === n);

/** Puntos «Compuerta» de un paso. */
export const gateItemIds = (n: number): string[] =>
  stepOf(n)
    ?.items.filter((i) => i.tipo === 'Compuerta')
    .map((i) => i.id) ?? [];

export const gatePendingCount = (doc: PlantData, n: number): number =>
  gateItemIds(n).filter((id) => (doc.checklist[id]?.mark ?? '☐') === '☐').length;

/** Lista: todos sus puntos «Compuerta» en ☑ o N/A. */
export const gateReady = (doc: PlantData, n: number): boolean => gatePendingCount(doc, n) === 0;

/** Primer paso, de 1 a 12, sin compuerta lista; `null` con las 12 listas. */
export const nextStepNumber = (doc: PlantData): number | null =>
  CATALOG.steps.find((s) => !gateReady(doc, s.n))?.n ?? null;

export function checklistCounts(doc: PlantData): { done: number; pending: number; notApplicable: number } {
  const marks = Object.values(doc.checklist).map((i) => i.mark);
  return {
    done: marks.filter((m) => m === '☑').length,
    pending: marks.filter((m) => m === '☐').length,
    notApplicable: marks.filter((m) => m === 'N/A').length,
  };
}

export function checklistPct(doc: PlantData): number {
  const { done, pending } = checklistCounts(doc);
  return pct(done, done + pending);
}

// --- Cuestionario ------------------------------------------------------------------------------------------------

export const QUESTIONS: readonly CatalogQuestion[] = CATALOG.cuest.flatMap((b) => b.preguntas);

/** Las 45 de «N de 45»: todas menos los conteos G1–G3 (las de «Proyecto» se responden allá). */
export const ANSWERABLE_IDS: readonly string[] = QUESTIONS.filter((q) => q.kind !== 'pers').map((q) => q.id);

/** Las que se guardan en `answers`: ni las de «Proyecto» ni los conteos. */
export const STORED_ANSWER_IDS: readonly string[] = QUESTIONS.filter(
  (q) => q.kind !== 'pers' && q.kind !== 'proy',
).map((q) => q.id);

/** Pregunta dependiente → pregunta principal. */
export const DEPENDS_ON: Readonly<Record<string, string>> = {
  B2: 'B1',
  B3: 'B1',
  B4: 'B1',
  D18: 'D17',
  E2: 'E1',
  E3: 'E1',
  E4: 'E1',
  F2: 'F1',
  F3: 'F1',
  F4: 'F1',
};

const NEGATIVE_ANSWERS: readonly string[] = ['No', 'Ninguno', 'No tendrán sala de juntas'];

export const isNegative = (answer: string | null | undefined): boolean =>
  answer != null && NEGATIVE_ANSWERS.includes(answer.trim());

export const isUndecided = (answer: string | null | undefined): boolean =>
  answer != null && /^por (definir|confirmar)/i.test(answer.trim());

/** La pregunta no aplica: respondida en negativo, o su principal lo está. */
export function questionOff(doc: PlantData, id: string): boolean {
  const parent = DEPENDS_ON[id];
  return isNegative(doc.answers[id]?.answer) || (parent !== undefined && questionOff(doc, parent));
}

const QUESTION_IDS = new Set(QUESTIONS.map((q) => q.id));

/** Códigos de pregunta citados en el origen de un requerimiento, con rangos como «F1 a F4». */
export function codesOf(origin: string | null): string[] {
  if (origin === null) return [];
  const expanded = origin.replace(
    /\b([A-H])(\d{1,2}) a \1(\d{1,2})\b/g,
    (_, letter: string, from: string, to: string) =>
      Array.from(
        { length: Math.max(0, Number(to) - Number(from) + 1) },
        (__, i) => `${letter}${String(Number(from) + i)}`,
      ).join(', '),
  );
  return [...new Set(expanded.match(/\b[A-H]\d{1,2}\b/g) ?? [])].filter((id) => QUESTION_IDS.has(id));
}

/**
 * Requerimientos automáticos (CA-10): con todas las preguntas citadas sin aplicar, un «Por confirmar» pasa a «No»
 * (`auto`); si alguna vuelve a aplicar, ese «No» automático vuelve a «Por confirmar». Lo marcado a mano no se toca.
 * No muta la entrada; `changed` es cuántos cambiaron, para avisarlo.
 */
export function applyAutoRequirements(doc: PlantData): { doc: PlantData; changed: number } {
  let changed = 0;
  const requirements = doc.requirements.map((r) => {
    const codes = codesOf(r.origin);
    if (codes.length === 0 || r.manual) return r;
    const off = codes.every((id) => questionOff(doc, id));
    if (off && r.status === 'Por confirmar') {
      changed += 1;
      return { ...r, status: 'No' as const, auto: true };
    }
    if (!off && r.auto && r.status === 'No') {
      changed += 1;
      return { ...r, status: 'Por confirmar' as const, auto: false };
    }
    return r;
  });
  return { doc: { ...doc, requirements }, changed };
}

/** ☑ / (5 × requerimientos sin «No» − marcas N/A), como la hoja «Resumen». */
export function traceabilityPct(doc: PlantData): number {
  const marks = doc.requirements.filter((r) => r.status !== 'No' && r.id !== null).flatMap((r) => r.trace);
  return pct(marks.filter((m) => m === '☑').length, marks.filter((m) => m !== 'N/A').length);
}

// --- Tickets -----------------------------------------------------------------------------------------------------

export interface TicketState {
  complete: boolean;
  missing: string[];
}

const REQUIRED_TICKET_FIELDS: readonly [keyof Ticket, string][] = [
  ['esferaId', 'ID en Esfera'],
  ['reason', 'razón'],
  ['ipFrom', 'IP origen'],
  ['ipTo', 'IP destino'],
  ['network', 'red'],
  ['ports', 'puertos'],
];

const filled = (value: string | null): boolean => value !== null && value !== '';

/** «¿Completo?» de la hoja «Tickets técnicos»; `null` para una fila sin contenido. */
export function ticketState(ticket: Ticket): TicketState | null {
  if (!Object.values(ticket).some(filled)) return null;
  const missing = REQUIRED_TICKET_FIELDS.filter(([field]) => !filled(ticket[field])).map(
    ([, label]) => label,
  );
  if (ticket.assignee === 'Externo' && !filled(ticket.vendor)) missing.push('proveedor');
  return { complete: missing.length === 0, missing };
}
