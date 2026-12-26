import type { PlantReport, PlantReportPoint } from '../../../../shared/plant/types';
import { fakeReport } from '../../main/test-plant-port';
import type { PortfolioProject } from '../../portfolio/model';
import { portfolioProject } from './test-fixtures';

// Dos plantas inventadas con cifras distintas entre sí, para comparar celdas completas. Corte 2027-03-01.

const point = (id: string, patch: Partial<PlantReportPoint> = {}): PlantReportPoint => ({
  id,
  text: `Punto ${id}`,
  gate: false,
  mark: '☐',
  due: '2027-12-31',
  owner: `Responsable ${id}`,
  ...patch,
});

const steps = (byStep: Record<number, PlantReportPoint[]>, ready: (n: number) => boolean) =>
  Array.from({ length: 12 }, (_, i) => ({
    n: i + 1,
    name: `Paso ${String(i + 1)}`,
    gateReady: ready(i + 1),
    points: byStep[i + 1] ?? [],
  }));

const dates = (values: Record<string, string>) =>
  [
    ['internet', 'Enlace de internet'],
    ['cod', 'COD'],
  ].map(([key = '', name = '']) => ({ key, name, date: values[key] ?? null }));

const alpha: PlantReport = fakeReport({
  code: 'PL-A',
  capacityMw: 20.5,
  types: ['Solar', 'BESS'],
  modality: 'Llave en mano',
  sections: 2,
  opsRep: 'Ops Uno',
  epcRep: 'Epc Dos',
  steps: steps(
    {
      1: [point('1.1', { mark: '☑' })],
      2: [
        point('2.1', { mark: '☑' }),
        point('2.2', { due: '2027-02-01', gate: true }),
        point('2.3', { due: '2027-02-20' }),
        point('2.4', { due: null }),
        point('2.5', { mark: 'N/A' }),
      ],
      3: [point('3.1', { due: '2027-01-10' })],
      4: [point('4.1', { mark: '☑' }), point('4.2')],
    },
    (n) => n === 1,
  ),
  keyDates: dates({ internet: '2027-03-11', cod: '2027-04-30' }),
  answered: 7,
  requirements: {
    confirmedPct: 25,
    areas: [{ area: 'Área X', yes: 1, toConfirm: 2, no: 3, confirmedPct: 33.3 }],
    pendingHigh: [
      { id: 'R1', area: 'Área X', text: 'Requisito uno' },
      { id: 'R2', area: 'Área Y', text: 'Requisito dos' },
    ],
  },
  tickets: {
    open: 4,
    incomplete: 1,
    list: [
      { id: 'E-1', reason: 'Regla uno', status: 'Abierto', missing: [] },
      { id: null, reason: null, status: 'En revisión', missing: ['red', 'puertos'] },
    ],
  },
  people: [
    { name: 'Persona Uno', role: 'Operador', status: 'Activo' },
    { name: 'Persona Dos', role: null, status: null },
  ],
  equipment: {
    defined: 1,
    total: 2,
    list: [
      { id: 'EQ-1', type: 'Switch', location: 'Sala', quantity: 3, status: 'Definido' },
      { id: 'EQ-2', type: null, location: null, quantity: null, status: null },
    ],
  },
  approvals: [
    { role: 'Sponsor', name: 'Persona Tres', date: '2027-01-02', signed: true },
    { role: 'Gerencia', name: null, date: null, signed: false },
  ],
});

const beta: PlantReport = fakeReport({
  steps: steps(
    {
      1: [
        point('b.1', { mark: '☑' }),
        point('b.2', { mark: '☑' }),
        ...['b.3', 'b.4', 'b.5', 'b.6'].map((id) => point(id, { due: null })),
      ],
    },
    () => true,
  ),
  keyDates: dates({}),
  requirements: { confirmedPct: 0, areas: [], pendingHigh: [{ id: 'R9', area: 'Área Z', text: 'Otro' }] },
  tickets: { open: 1, incomplete: 1, list: [] },
});

const project = (id: string, name: string, manager: string, report: PlantReport, closed = false) =>
  portfolioProject(id, {
    general: { name, projectManager: manager, status: closed ? 'Cerrado' : 'Activo' },
    plantReport: report,
  });

export const detailSet = (): PortfolioProject[] => [
  project('P-1', 'Alfa', 'Gerente Uno', alpha),
  project('P-2', 'Beta', 'Gerente Dos', beta, true),
];
