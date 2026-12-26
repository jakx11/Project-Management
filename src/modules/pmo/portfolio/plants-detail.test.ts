import { describe, expect, it } from 'vitest';
import type { PlantReport, PlantReportPoint } from '../../../shared/plant/types';
import { fakeReport } from '../main/test-plant-port';
import { portfolioProject } from '../ui/portfolio/test-fixtures';
import type { PortfolioProject } from './model';
import { NO_PLANT_FILTERS, plantsView, type PlantsOptions } from './plants';

// Bordes del reporte de plantas (CR-04, CR-06, CR-08, CR-09, CR-12). Corte 2027-03-01. Datos inventados.

const CUT = '2027-03-01';

const point = (id: string, patch: Partial<PlantReportPoint> = {}): PlantReportPoint => ({
  id,
  text: `Punto ${id}`,
  gate: false,
  mark: '☐',
  due: '2027-12-31',
  owner: 'Rol de ejemplo',
  ...patch,
});
const many = (n: number, patch: Partial<PlantReportPoint> = {}) =>
  Array.from({ length: n }, (_, i) => point(`x.${String(i)}`, patch));

function report(
  points: PlantReportPoint[],
  {
    ready = 0,
    dates = {} as Record<string, string>,
    ...patch
  }: Partial<PlantReport> & {
    ready?: number;
    dates?: Record<string, string>;
  } = {},
): PlantReport {
  return fakeReport({
    steps: Array.from({ length: 12 }, (_, i) => ({
      n: i + 1,
      name: `Paso ${String(i + 1)}`,
      gateReady: i < ready,
      points: i === 0 ? points : [],
    })),
    keyDates: ['internet', 'cod'].map((key) => ({ key, name: key, date: dates[key] ?? null })),
    ...patch,
  });
}

const plant = (id: string, plantReport: PlantReport, general: Partial<PortfolioProject['general']> = {}) =>
  portfolioProject(id, { general: { name: `Planta ${id}`, ...general }, plantReport });

const view = (projects: PortfolioProject[], opts: Partial<PlantsOptions> = {}) =>
  plantsView(projects, { cutoff: CUT, includeClosed: false, filters: NO_PLANT_FILTERS, ...opts });

const rows = (r: PlantReport) => view([plant('P-1', r)]).rows.map((row) => row.status);
const late = (id: string, due: string) => point(id, { due });

describe('estatus: bordes', () => {
  it('CR-04: COD vencido con las 12 listas y avance menor a 70 % es ámbar', () => {
    expect(rows(report([point('a')], { ready: 12, dates: { cod: '2027-02-28' } }))).toEqual(['Ámbar']);
  });

  it('CR-04: 69,6 % sigue siendo menor a 70 %', () => {
    const points = [...many(174, { mark: '☑' }), ...many(76)];
    expect(rows(report(points, { ready: 12, dates: { cod: '2027-05-30' } }))).toEqual(['Ámbar']);
  });

  it('a igual estatus y atrasos, por nombre', () => {
    const projects = [plant('P-1', report([]), { name: 'Zeta' }), plant('P-2', report([]), { name: 'Alfa' })];
    expect(view(projects).rows.map((r) => r.name)).toEqual(['Alfa', 'Zeta']);
  });
});

describe('cifras y redondeos', () => {
  it('CR-06: decimales de avance y MW, sumas y plantas con atraso', () => {
    const high = (id: string) => ({ id, area: 'A', text: 't' });
    const projects = [
      plant(
        'P-1',
        report([point('a', { mark: '☑' }), late('b', '2027-02-01'), point('c')], {
          capacityMw: 10.4,
          requirements: { confirmedPct: 0, areas: [], pendingHigh: [high('R1'), high('R2')] },
        }),
      ),
      plant('P-2', report([], { capacityMw: 10.4 })),
    ];
    const v = view(projects);
    expect(v.totals).toMatchObject({ mw: 20.8, pendingHigh: 2, late: 1, latePlants: 1 });
    expect(v.rows[0]?.pct).toBe(33.3);
  });

  it('el porcentaje de una celda se redondea, no se trunca', () => {
    const points = [...many(2, { mark: '☑' }), point('c')];
    expect(view([plant('P-1', report(points))]).rows[0]?.cells[0]?.pct).toBe(67);
  });
});

describe('listas del portafolio', () => {
  const projects = [
    // Roja con atrasos cortos y ámbar con uno largo: el orden de las filas no es el de los atrasos.
    plant(
      'P-1',
      report([late('a', '2027-02-28'), late('b', '2027-02-27'), late('c', '2027-02-26')], {
        dates: { cod: '2027-02-10' },
      }),
    ),
    plant('P-2', report([late('z', '2027-01-30')], { dates: { cod: '2027-08-01' } })),
    plant('P-3', report([], { dates: { cod: '2027-06-01' } })),
  ];

  it('los atrasados de todas las plantas van de mayor a menor', () => {
    expect(view(projects).late.map((l) => l.days)).toEqual([30, 3, 2, 1]);
  });

  it('la lectura nombra el próximo COD sin vencer y el mayor atraso de todas', () => {
    const reading = view(projects).reading;
    expect(reading[1]).toBe('4 puntos atrasados en 2 plantas; el mayor, de 30 días.');
    expect(reading[2]).toBe('Próximo COD: Planta P-3, 01/06/2027, con 0 de 12 compuertas listas.');
  });

  it('CR-08: la ventana de 30 días vale para cualquier fecha clave', () => {
    const v = view([plant('P-1', report([], { dates: { internet: '2027-04-01' } }))]);
    expect(v.milestones).toEqual([]);
    expect(v.rows[0]?.keyDates[0]?.soon).toBe(false);
  });
});

describe('CR-09 y CR-12: filtros', () => {
  const projects = [
    plant('P-1', report([], { types: ['Solar'] }), { projectManager: 'Gerente A' }),
    plant('P-2', report([], { types: ['Eólico'] }), { projectManager: 'Gerente B' }),
    portfolioProject('P-8', { general: { projectManager: 'Gerente B' }, plantIssue: 'Ilegible.' }),
    portfolioProject('P-9', { general: { status: 'Cerrado' }, plantIssue: 'Ilegible.' }),
  ];

  it('las ilegibles respetan gerente y cerrados', () => {
    const filters = { ...NO_PLANT_FILTERS, manager: 'Gerente A' };
    expect(view(projects, { filters }).unreadable).toEqual([]);
    expect(view(projects).unreadable.map((u) => u.key)).toEqual(['P-8']);
  });

  it('los tipos del filtro no se encogen al filtrar', () => {
    const filters = { ...NO_PLANT_FILTERS, manager: 'Gerente A' };
    expect(view(projects, { filters }).types).toEqual(['Eólico', 'Solar']);
  });
});
