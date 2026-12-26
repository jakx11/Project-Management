import type { PlantReport, PlantReportPoint } from '../../../../shared/plant/types';
import { fakeReport } from '../../main/test-plant-port';
import type { PortfolioProject } from '../../portfolio/model';
import { portfolioProject } from './test-fixtures';

// Plantas inventadas para las pruebas de la pestaña «Plantas». Corte de los ejemplos: 2027-03-01.

export const CUT = '2027-03-01';

const point = (id: string, patch: Partial<PlantReportPoint> = {}): PlantReportPoint => ({
  id,
  text: `Punto de ejemplo ${id}`,
  gate: false,
  mark: '☐',
  due: null,
  owner: 'Rol de ejemplo',
  ...patch,
});

interface Spec {
  name: string;
  manager: string;
  types?: string[];
  mw?: number | null;
  cod?: string | null;
  internet?: string | null;
  ready?: number;
  /** Puntos del paso 1. */
  points?: PlantReportPoint[];
  status?: 'Activo' | 'Cerrado';
}

export function samplePlant(id: string, spec: Spec): PortfolioProject {
  const ready = spec.ready ?? 0;
  const report: PlantReport = fakeReport({
    code: id.replace('P-', 'PL-'),
    capacityMw: spec.mw === undefined ? 50 : spec.mw,
    types: spec.types ?? ['Solar'],
    steps: Array.from({ length: 12 }, (_, i) => ({
      n: i + 1,
      name: `Paso de ejemplo ${String(i + 1)}`,
      gateReady: i < ready,
      points: i === 0 ? (spec.points ?? []) : [point(`${String(i + 1)}.1`)],
    })),
    keyDates: [
      { key: 'construccion', name: 'Inicio de construcción de la planta', date: null },
      { key: 'internet', name: 'Enlace de internet', date: spec.internet ?? null },
      { key: 'colaboradores', name: 'Entrada de colaboradores', date: null },
      { key: 'equipos', name: 'Equipos instalados', date: null },
      { key: 'mudanza', name: 'Mudanza', date: null },
      { key: 'pruebas', name: 'Pruebas', date: null },
      { key: 'energizacion', name: 'Energización', date: null },
      { key: 'cod', name: 'COD', date: spec.cod ?? null },
    ],
    requirements: {
      confirmedPct: 25,
      areas: [{ area: 'Área de ejemplo', yes: 1, toConfirm: 3, no: 0, confirmedPct: 25 }],
      pendingHigh: [{ id: `${id}-R1`, area: 'Área de ejemplo', text: 'Requerimiento de ejemplo' }],
    },
    tickets: {
      open: 1,
      incomplete: 1,
      list: [{ id: 'E-1', reason: 'Regla de ejemplo', status: 'Abierto', missing: ['puertos'] }],
    },
    people: [{ name: 'Persona de ejemplo', role: 'Operador', status: 'Pendiente' }],
    equipment: {
      defined: 1,
      total: 2,
      list: [{ id: 'EQ-1', type: 'Switch', location: 'Sala', quantity: 2, status: 'Definido' }],
    },
    approvals: [{ role: 'Sponsor', name: null, date: null, signed: false }],
  });
  return portfolioProject(id, {
    general: { name: spec.name, projectManager: spec.manager, status: spec.status ?? 'Activo' },
    plantReport: report,
  });
}

const done = (n: number) => Array.from({ length: n }, (_, i) => point(`h.${String(i)}`, { mark: '☑' }));
const late = (n: number) =>
  Array.from({ length: n }, (_, i) => point(`1.${String(i + 1)}`, { due: '2027-02-01' }));

/** Una roja (3 atrasos), una verde con 2 puntos sin fecha y COD próximo, una ilegible y un proyecto normal. */
export const sampleSet = (): PortfolioProject[] => [
  samplePlant('P-101', {
    name: 'Solar de Ejemplo',
    manager: 'Gerente Uno',
    types: ['Solar', 'BESS'],
    mw: 100,
    points: late(3),
  }),
  samplePlant('P-102', {
    name: 'Eólica de Ejemplo',
    manager: 'Gerente Dos',
    types: ['Eólico'],
    cod: '2027-03-21',
    internet: '2027-02-15',
    ready: 12,
    points: [...done(40), point('1.x'), point('1.y')],
  }),
  portfolioProject('P-103', {
    general: { name: 'Planta Ilegible', projectManager: 'Gerente Uno' },
    plantIssue: 'El Levantamiento no se pudo leer.',
  }),
  portfolioProject('P-104', { general: { name: 'Proyecto normal' } }),
];
