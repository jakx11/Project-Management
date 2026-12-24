import type { PlantDigest, PlantDocument, PlantPort } from '../../../shared/plant/types';

// Apoyo de pruebas: un puerto de planta falso. El núcleo no conoce la forma del documento (constitución 10), así que
// sus pruebas usan una distinta a la real: si algo del núcleo dependiera de ella, fallaría.

export interface FakePlant extends PlantDocument {
  cod: string | null;
  /** Siguiente paso sin compuerta lista; `null` con todas listas. */
  next: number | null;
  pct: number;
  /** Fecha y «pasos listos» por clave de fecha clave. */
  dates: Partial<Record<string, { date: string | null; ready?: boolean }>>;
}

export const FAKE_DATE_NAMES: readonly [string, string][] = [
  ['construccion', 'Inicio de construcción'],
  ['internet', 'Enlace de internet'],
  ['colaboradores', 'Entrada de colaboradores'],
  ['equipos', 'Equipos instalados'],
  ['mudanza', 'Mudanza'],
  ['pruebas', 'Pruebas de puesta en marcha'],
  ['energizacion', 'Energización'],
  ['cod', 'Operación comercial'],
];

export const fakePlant = (over: Partial<FakePlant> = {}): FakePlant => ({
  schemaVersion: 1,
  cod: null,
  next: 1,
  pct: 0,
  dates: {},
  ...over,
});

const fakeDigest = (doc: FakePlant): PlantDigest => ({
  plantName: 'Planta de prueba',
  modality: null,
  sections: null,
  opsRep: null,
  checklistPct: doc.pct,
  done: 0,
  pending: 0,
  gatesReady: doc.next === null ? 12 : doc.next - 1,
  nextStep:
    doc.next === null
      ? null
      : { n: doc.next, name: `Paso ${String(doc.next)}`, approver: 'Sponsor', gatePending: 1, gateTotal: 2 },
  keyDates: FAKE_DATE_NAMES.map(([key, name]) => ({
    key,
    name,
    date: doc.dates[key]?.date ?? null,
    stepsReady: doc.dates[key]?.ready ?? false,
  })),
  cod: doc.cod,
  answered: 0,
  steps: [],
});

export const fakePlantPort: PlantPort = {
  empty: () => fakePlant(),
  parse(raw) {
    const doc = raw as Partial<FakePlant> | null;
    return typeof doc === 'object' &&
      doc !== null &&
      doc.schemaVersion === 1 &&
      typeof doc.pct === 'number' &&
      typeof doc.dates === 'object'
      ? { ok: true, value: doc as FakePlant }
      : { ok: false, issues: [{ field: 'plant.pct', message: 'El avance no es válido.' }] };
  },
  digest: (doc) => fakeDigest(doc as FakePlant),
};
