import { describe, expect, it } from 'vitest';
import type { Kpis } from '../portfolio/aggregate-types';
import { kpiFigures } from './kpi-figures';
import { stripModel } from './strip-model';
import { scadaView, TODAY } from './test-fixtures';

const portfolio: Kpis = {
  projects: { total: 6, byLevel: { Estratégico: 2, Estándar: 3, Simple: 0 }, unclassified: 1 },
  health: { Crítico: 2, Atención: 1, Saludable: 3 },
  budget: { approvedUsd: 4_000_000, executedUsd: 1_000_000, executedPct: 25 },
  highRisks: { count: 4, projects: 2 },
  overdueMilestones: { count: 3 },
  benefits: { averageProgressPct: 42, projects: 2 },
};

describe('stripModel del proyecto', () => {
  const view = scadaView();
  const model = stripModel('project', { view, today: TODAY });
  const k = kpiFigures(view, TODAY);

  it('la celda protagonista es la salud, con los mismos valores de kpiFigures', () => {
    expect(model.hero).toMatchObject({
      label: 'Salud del proyecto',
      value: k.health.status,
      state: k.health.status,
    });
    expect(model.hero.note).toBe(k.health.reason);
  });

  it('trae las otras cuatro lecturas reales, en orden', () => {
    expect(model.cells.map((c) => c.label)).toEqual([
      'Puntos de Control aprobados',
      'Hitos vencidos',
      'Riesgos altos vigentes',
      'Avance de beneficios',
    ]);
    expect(model.cells[0]).toMatchObject({ value: '2', unit: 'de 7' });
    expect(model.cells[1]).toMatchObject({ value: String(k.overdueMilestones) });
    expect(model.cells[2]).toMatchObject({ value: String(k.highRisks) });
  });

  it('sin beneficios medidos muestra «—» con su nota, nunca 0', () => {
    const c = model.cells[3];
    expect(k.benefits).toBeNull();
    expect(c).toMatchObject({ value: '—', note: 'Sin valor real todavía', dashLabel: 'Sin datos' });
  });

  it('sin nivel, los Puntos de Control dicen «—» y que falta la clasificación', () => {
    const v = scadaView();
    v.computed = { ...v.computed, controlPoints: null };
    const m = stripModel('project', { view: v, today: TODAY });
    expect(m.cells[0]).toMatchObject({ value: '—', note: 'Falta la clasificación' });
    expect(m.cells[0]?.unit).toBeUndefined();
  });

  it('el estado de hitos y riesgos sigue la regla de hoy (0 = saludable; hitos > 0 atención; riesgos > 0 crítico)', () => {
    expect(model.cells[1]?.state).toBe('Saludable');
    expect(model.cells[2]?.state).toBe('Saludable');
  });
});

describe('stripModel del portafolio', () => {
  const m = stripModel('portfolio', portfolio);

  it('la protagonista es la salud: el peor estado, con el reparto en la nota', () => {
    expect(m.hero).toMatchObject({ label: 'Salud', value: 'Crítico', state: 'Crítico' });
    expect(m.hero.note).toBe('2 críticos · 1 en atención · 3 saludables');
  });

  it('conserva los seis indicadores del Tablero (hero + cinco)', () => {
    expect(m.cells.map((c) => c.label)).toEqual([
      'Proyectos',
      'Presupuesto ejecutado',
      'Riesgos Altos vigentes',
      'Hitos vencidos',
      'Beneficios',
    ]);
  });

  it('las cifras salen del agregado, sin recalcular', () => {
    const by = Object.fromEntries(m.cells.map((c) => [c.label, c]));
    expect(by['Proyectos']).toMatchObject({ value: '6' });
    expect(by['Proyectos']?.note).toContain('2 Estratégico');
    expect(by['Proyectos']?.note).toContain('1 sin clasificar');
    expect(by['Presupuesto ejecutado']).toMatchObject({ value: '25', unit: '% del aprobado' });
    expect(by['Presupuesto ejecutado']?.note).toBe('USD 1,00 M de 4,00 M');
    expect(by['Riesgos Altos vigentes']).toMatchObject({ value: '4', state: 'Crítico' });
    expect(by['Hitos vencidos']).toMatchObject({ value: '3', state: 'Atención' });
    expect(by['Beneficios']).toMatchObject({ value: '42', unit: '% de avance' });
  });

  it('sin datos pone «—» y nunca 0 falso', () => {
    const empty = stripModel('portfolio', {
      ...portfolio,
      budget: { approvedUsd: 0, executedUsd: 0, executedPct: null },
      benefits: { averageProgressPct: null, projects: 0 },
    });
    const by = Object.fromEntries(empty.cells.map((c) => [c.label, c]));
    expect(by['Presupuesto ejecutado']?.value).toBe('—');
    expect(by['Beneficios']?.value).toBe('—');
  });

  it('el peor estado: sin críticos, atención; sin ambos, saludable', () => {
    const h = (c: number, a: number, s: number) =>
      stripModel('portfolio', { ...portfolio, health: { Crítico: c, Atención: a, Saludable: s } }).hero.value;
    expect(h(0, 2, 1)).toBe('Atención');
    expect(h(0, 0, 4)).toBe('Saludable');
  });
});
