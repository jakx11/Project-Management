import { describe, expect, it } from 'vitest';
import type { PlantReport, PlantReportPoint } from '../../../shared/plant/types';
import { fakeReport } from '../main/test-plant-port';
import { portfolioProject } from '../ui/portfolio/test-fixtures';
import type { PortfolioProject } from './model';
import { plantsView, NO_PLANT_FILTERS, type PlantsOptions } from './plants';

// T902 y T903: reglas del reporte de plantas. Fecha de corte de los ejemplos: 2027-03-01. Datos inventados.

const CUT = '2027-03-01';

const point = (patch: Partial<PlantReportPoint> = {}): PlantReportPoint => ({
  id: '1.1',
  text: 'Punto de ejemplo',
  gate: false,
  mark: '☐',
  due: '2027-12-31',
  owner: 'Rol de ejemplo',
  ...patch,
});

const many = (n: number, patch: Partial<PlantReportPoint> = {}): PlantReportPoint[] =>
  Array.from({ length: n }, (_, i) => point({ id: `x.${String(i + 1)}`, ...patch }));

/** 12 pasos; los puntos van en el paso 1. `ready` = cuántos pasos (desde el 1) tienen la compuerta lista. */
function report(
  points: PlantReportPoint[] = [],
  {
    ready = 0,
    cod = null as string | null,
    ...patch
  }: Partial<PlantReport> & { ready?: number; cod?: string | null } = {},
): PlantReport {
  return fakeReport({
    steps: Array.from({ length: 12 }, (_, i) => ({
      n: i + 1,
      name: `Paso de ejemplo ${String(i + 1)}`,
      gateReady: i < ready,
      points: i === 0 ? points : [],
    })),
    keyDates: [
      { key: 'internet', name: 'Internet', date: null },
      { key: 'cod', name: 'COD', date: cod },
    ],
    ...patch,
  });
}

const plant = (
  id: string,
  plantReport: PlantReport,
  general: Partial<PortfolioProject['general']> = {},
): PortfolioProject => portfolioProject(id, { general: { name: `Planta ${id}`, ...general }, plantReport });

const view = (projects: PortfolioProject[], opts: Partial<PlantsOptions> = {}) =>
  plantsView(projects, { cutoff: CUT, includeClosed: false, filters: NO_PLANT_FILTERS, ...opts });

function defined<T>(value: T | null | undefined): T {
  if (value == null) throw new Error('Falta un dato de la prueba.');
  return value;
}

const rowOf = (r: PlantReport) => defined(view([plant('P-1', r)]).rows[0]);

describe('CR-02: atrasado y sin fecha', () => {
  it('☐ con compromiso anterior al corte es 1 día; el día del corte no; ☑ y N/A nunca', () => {
    const row = rowOf(
      report([
        point({ id: 'a', due: '2027-02-28' }),
        point({ id: 'b', due: CUT }),
        point({ id: 'c', due: '2027-01-01', mark: '☑' }),
        point({ id: 'd', due: '2027-01-01', mark: 'N/A' }),
        point({ id: 'e', due: null }),
        point({ id: 'f', due: null, mark: '☑' }),
      ]),
    );
    expect(row.late.map((l) => [l.id, l.days])).toEqual([['a', 1]]);
    expect(row.undated).toBe(1);
  });

  it('los atrasados van de mayor a menor atraso', () => {
    const row = rowOf(report([point({ id: 'a', due: '2027-02-28' }), point({ id: 'b', due: '2027-02-01' })]));
    expect(row.late.map((l) => l.id)).toEqual(['b', 'a']);
  });
});

describe('CR-03 y CR-04: estatus', () => {
  const late = (n: number) => report(many(n, { due: '2027-02-01' }));

  it('3 atrasados es rojo; 2, ámbar; 0, verde', () => {
    expect([
      rowOf(late(3)).status,
      rowOf(late(2)).status,
      rowOf(late(1)).status,
      rowOf(late(0)).status,
    ]).toEqual(['Rojo', 'Ámbar', 'Ámbar', 'Verde']);
    expect(rowOf(late(3)).reasons).toEqual(['3 puntos atrasados']);
    expect(rowOf(late(1)).reasons).toEqual(['1 punto atrasado']);
  });

  const pct = (done: number) => [...many(done, { mark: '☑' }), ...many(100 - done)];

  it('COD a 30 días con una compuerta sin lista es rojo; a 31 ya no', () => {
    const row = rowOf(report(pct(80), { ready: 11, cod: '2027-03-31' }));
    expect(row.status).toBe('Rojo');
    expect(row.reasons).toEqual(['COD en 30 días con compuertas sin cerrar']);
    expect(rowOf(report(pct(80), { ready: 11, cod: '2027-04-01' })).status).toBe('Verde');
  });

  it('con las 12 listas y avance de 70 % o más es verde', () => {
    expect(rowOf(report(pct(70), { ready: 12, cod: '2027-03-31' })).status).toBe('Verde');
  });

  it('COD a 90 días: 69 % es ámbar y 70 % verde; a 91 días, verde', () => {
    expect(rowOf(report(pct(69), { ready: 12, cod: '2027-05-30' })).status).toBe('Ámbar');
    expect(rowOf(report(pct(70), { ready: 12, cod: '2027-05-30' })).status).toBe('Verde');
    expect(rowOf(report(pct(69), { ready: 12, cod: '2027-05-31' })).status).toBe('Verde');
  });

  it('COD vencido con compuertas sin lista es rojo', () => {
    const row = rowOf(report(pct(90), { ready: 11, cod: '2027-02-28' }));
    expect(row.status).toBe('Rojo');
    expect(row.reasons).toEqual(['COD vencido hace 1 día con compuertas sin cerrar']);
  });

  it('sin fecha de COD solo cuentan los atrasos, y los puntos sin fecha no cambian el estatus', () => {
    const row = rowOf(report(many(5, { due: null })));
    expect(row.status).toBe('Verde');
    expect(row.undated).toBe(5);
  });
});

describe('CR-05 y CR-06: cifras', () => {
  const projects = [
    plant(
      'P-1',
      report([...many(1, { mark: '☑' }), ...many(3, { due: '2027-02-01' })], {
        ready: 2,
        capacityMw: 100,
        requirements: { confirmedPct: 0, areas: [], pendingHigh: [{ id: 'R1', area: 'A', text: 't' }] },
        tickets: { open: 2, incomplete: 1, list: [] },
      }),
    ),
    plant('P-2', report([...many(3, { mark: '☑' }), ...many(1, { due: null })], { ready: 1 })),
  ];

  it('suma las plantas visibles; el avance promedio es la media simple', () => {
    expect(view(projects).totals).toEqual({
      plants: 2,
      mw: 100,
      withoutMw: 1,
      red: 1,
      amber: 0,
      green: 1,
      avgPct: 50,
      gatesReady: 3,
      gates: 24,
      late: 3,
      latePlants: 1,
      undated: 1,
      pendingHigh: 1,
      openTickets: 2,
      incompleteTickets: 1,
    });
  });

  it('una planta sin puntos aplicables tiene 0 % y sin plantas no hay promedio', () => {
    expect(rowOf(report([])).pct).toBe(0);
    expect(view([]).totals.avgPct).toBeNull();
  });

  it('ordena rojo, ámbar, verde y dentro más atrasos primero', () => {
    const rows = view([
      plant('P-1', report([])),
      plant('P-2', report(many(1, { due: '2027-02-01' }))),
      plant('P-3', report(many(3, { due: '2027-02-01' }))),
      plant('P-4', report(many(5, { due: '2027-02-01' }))),
      plant('P-5', report(many(2, { due: '2027-02-01' }))),
    ]).rows;
    expect(rows.map((r) => r.key)).toEqual(['P-4', 'P-3', 'P-5', 'P-2', 'P-1']);
  });
});

describe('CR-07: mapa de pasos', () => {
  const step = (points: PlantReportPoint[], gateReady: boolean) =>
    rowOf(fakeReport({ steps: [{ n: 1, name: 'Uno', gateReady, points }] })).cells[0];

  it('atraso manda sobre la compuerta lista, aun en 0 %', () => {
    expect(step([point({ due: '2027-02-01' }), point({ mark: '☑' })], true)).toEqual({
      n: 1,
      kind: 'late',
      pct: 50,
    });
    expect(step([point({ due: '2027-02-01' })], false)).toEqual({ n: 1, kind: 'late', pct: 0 });
  });

  it('lista, con avance o sin avance', () => {
    expect(step([point()], true)?.kind).toBe('ready');
    expect(step([...many(3, { mark: '☑' }), ...many(8)], false)).toEqual({ n: 1, kind: 'partial', pct: 27 });
    expect(step([point()], false)?.kind).toBe('none');
  });
});

describe('CR-08: fechas clave y próximos hitos', () => {
  it('entran los del corte a 30 días después, ordenados', () => {
    const projects = [
      plant('P-1', report([], { cod: '2027-03-31' })),
      plant('P-2', report([], { cod: CUT })),
      plant('P-3', report([], { cod: '2027-04-01' })),
      plant('P-4', report([], { cod: '2027-02-28' })),
    ];
    expect(view(projects).milestones.map((m) => [m.key, m.days, m.label])).toEqual([
      ['P-2', 0, 'COD'],
      ['P-1', 30, 'COD'],
    ]);
  });
});

describe('CR-09: filtros', () => {
  const projects = [
    plant('P-1', report([], { types: ['Solar', 'BESS'] }), { projectManager: 'Gerente A' }),
    plant('P-2', report(many(3, { due: '2027-02-01' }), { types: ['Eólico'] }), {
      projectManager: 'Gerente B',
    }),
    plant('P-3', report([]), { projectManager: null, status: 'Cerrado' }),
    portfolioProject('P-4'),
  ];
  const keys = (opts: Partial<PlantsOptions>) => view(projects, opts).rows.map((r) => r.key);
  const filters = (patch: Partial<PlantsOptions['filters']>) => ({ ...NO_PLANT_FILTERS, ...patch });

  it('CR-01: solo plantas; las cerradas, con «Incluir cerrados»', () => {
    expect(keys({})).toEqual(['P-2', 'P-1']);
    expect(keys({ includeClosed: true })).toEqual(['P-2', 'P-1', 'P-3']);
    expect(view([portfolioProject('P-4')]).any).toBe(false);
    expect(view(projects).any).toBe(true);
  });

  it('por gerente, tipo de planta (cualquiera de los suyos) y estatus', () => {
    expect(keys({ filters: filters({ manager: 'Gerente A' }) })).toEqual(['P-1']);
    expect(keys({ filters: filters({ manager: 'Sin gerente' }), includeClosed: true })).toEqual(['P-3']);
    expect(keys({ filters: filters({ type: 'BESS' }) })).toEqual(['P-1']);
    expect(keys({ filters: filters({ status: 'Rojo' }) })).toEqual(['P-2']);
    expect(view(projects).types).toEqual(['BESS', 'Eólico', 'Solar']);
  });

  it('las cifras y las tablas salen solo de las filtradas', () => {
    const only = view(projects, { filters: filters({ type: 'BESS' }) });
    expect([only.totals.plants, only.totals.late, only.late.length]).toEqual([1, 0, 0]);
  });
});

describe('CR-12: planta ilegible', () => {
  const broken = portfolioProject('P-9', { plantIssue: 'El Levantamiento no se pudo leer.' });

  it('se lista con su aviso y no entra en las cifras', () => {
    const v = view([broken, plant('P-1', report([]))]);
    expect(v.unreadable).toEqual([
      {
        key: 'P-9',
        name: 'Proyecto P-9',
        manager: 'Gerente Uno',
        issue: 'El Levantamiento no se pudo leer.',
      },
    ]);
    expect(v.totals.plants).toBe(1);
  });

  it('con un filtro de tipo o estatus no se puede saber si cumple: no sale', () => {
    expect(view([broken], { filters: { ...NO_PLANT_FILTERS, type: 'Solar' } }).unreadable).toEqual([]);
    expect(view([broken], { filters: { ...NO_PLANT_FILTERS, status: 'Verde' } }).unreadable).toEqual([]);
  });
});

describe('lectura del portafolio', () => {
  it('resume estatus, atrasos, próximo COD y puntos sin fecha', () => {
    const projects = [
      plant('P-1', report(many(3, { due: '2027-02-01' }), { ready: 11, cod: '2027-04-15' })),
      plant('P-2', report(many(2, { due: null }), { cod: '2027-07-20' })),
    ];
    expect(view(projects).reading).toEqual([
      '1 planta en rojo, 0 en ámbar y 1 en verde.',
      '3 puntos atrasados en 1 planta; el mayor, de 28 días.',
      'Próximo COD: Planta P-1, 15/04/2027, con 11 de 12 compuertas listas.',
      '2 puntos pendientes no tienen fecha compromiso.',
    ]);
  });

  it('sin plantas no hay lectura', () => {
    expect(view([]).reading).toEqual([]);
  });
});
