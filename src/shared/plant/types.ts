// Contrato entre el núcleo PMO y el módulo de Plantas Nuevas (plan plantas-levantamiento §1 y §2; constitución 10).
// El núcleo guarda, publica y recupera el documento sin conocer su forma: solo usa este puerto y el resumen que
// devuelve. Tipos neutros: este archivo no importa de ningún módulo.

import type { ScheduleTemplate } from './schedule-template';

/** El documento del Levantamiento, opaco para el núcleo: solo se sabe que es JSON y de qué versión. */
export interface PlantDocument {
  readonly schemaVersion: 1;
}

export interface PlantKeyDate {
  /** `construccion`, `internet`, …, `cod`. */
  key: string;
  /** Nombre oficial: el mismo que lleva la fecha clave del cronograma. */
  name: string;
  date: string | null;
  /** Todas las compuertas de sus pasos están listas. */
  stepsReady: boolean;
}

export interface PlantStep {
  n: number;
  name: string;
  /** Puntos en ☑. */
  done: number;
  /** Puntos que aplican (☑ + ☐). */
  active: number;
  gateReady: boolean;
}

export interface PlantNextStep {
  n: number;
  name: string;
  approver: string;
  /** Puntos «Compuerta» aún en ☐ y total de puntos «Compuerta» del paso. */
  gatePending: number;
  gateTotal: number;
}

/** Lo que la ficha, la lista, el Tablero y la transferencia necesitan de una planta. No depende de «hoy». */
export interface PlantDigest {
  plantName: string | null;
  modality: string | null;
  sections: number | null;
  opsRep: string | null;
  /** ☑ / (☑ + ☐), de 0 a 100 con un decimal. */
  checklistPct: number;
  done: number;
  pending: number;
  gatesReady: number;
  /** Primer paso sin compuerta lista; `null` con las 12 listas. */
  nextStep: PlantNextStep | null;
  keyDates: PlantKeyDate[];
  cod: string | null;
  /** Preguntas respondidas de 45. */
  answered: number;
  steps: PlantStep[];
}

export interface PlantReportPoint {
  id: string;
  text: string;
  /** Punto «Compuerta». */
  gate: boolean;
  mark: '☐' | '☑' | 'N/A';
  /** Fecha compromiso `AAAA-MM-DD`. */
  due: string | null;
  /** Nombre escrito en el punto; si no, el rol. */
  owner: string;
}

/** Lo que el reporte de plantas necesita de una planta, además del resumen. No depende de «hoy». */
export interface PlantReport {
  code: string | null;
  capacityMw: number | null;
  types: string[];
  modality: string | null;
  sections: number | null;
  opsRep: string | null;
  epcRep: string | null;
  steps: { n: number; name: string; gateReady: boolean; points: PlantReportPoint[] }[];
  keyDates: { key: string; name: string; date: string | null }[];
  answered: number;
  answerable: number;
  requirements: {
    confirmedPct: number;
    areas: { area: string; yes: number; toConfirm: number; no: number; confirmedPct: number }[];
    /** Prioridad Alta «Por confirmar», todos. */
    pendingHigh: { id: string; area: string; text: string }[];
  };
  tickets: {
    open: number;
    incomplete: number;
    /** Solo los abiertos o en revisión. */
    list: { id: string | null; reason: string | null; status: string; missing: string[] }[];
  };
  people: { name: string; role: string | null; status: string | null }[];
  equipment: {
    defined: number;
    total: number;
    list: {
      id: string;
      type: string | null;
      location: string | null;
      quantity: number | null;
      status: string | null;
    }[];
  };
  approvals: { role: string; name: string | null; date: string | null; signed: boolean }[];
}

export interface PlantIssue {
  /** Ruta del campo: `plant.equipment[0].quantity`. */
  field: string;
  /** En español. */
  message: string;
}

export type PlantParse = { ok: true; value: PlantDocument } | { ok: false; issues: PlantIssue[] };

/** Datos del proyecto que el resumen usa y el documento no guarda (A2 del cuestionario sale de «Proyecto»). */
export interface PlantContext {
  location?: string | null;
}

export interface PlantPort {
  /** El cronograma con que nace una planta. */
  readonly scheduleTemplate: ScheduleTemplate;
  /** El documento de una planta nueva. */
  empty(): PlantDocument;
  /** Forma, reglas y topes; nada entra a la base ni a una copia sin pasar por aquí. */
  parse(raw: unknown): PlantParse;
  digest(doc: PlantDocument, context?: PlantContext): PlantDigest;
  report(doc: PlantDocument, context?: PlantContext): PlantReport;
}
