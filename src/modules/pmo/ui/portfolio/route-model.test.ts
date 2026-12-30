import { describe, expect, it } from 'vitest';
import type { ProjectRow } from '../../portfolio/aggregate-types';
import { gapPoints, routeMarks } from './route-model';

const row = (patch: Partial<ProjectRow>): ProjectRow =>
  ({ progressPct: 22, executedPct: 45, ...patch }) as ProjectRow;
const next = (kind: 'next' | 'allApproved' | 'none', approvedCount: number) =>
  ({ kind, approvedCount, applicableCount: 7, n: approvedCount + 1 }) as ProjectRow['nextControlPoint'];

describe('gapPoints', () => {
  it('es lo ejecutado menos el avance, en puntos con un decimal', () => {
    expect(gapPoints(row({ progressPct: 22, executedPct: 45.04 }))).toBe(23);
    expect(gapPoints(row({ progressPct: 40, executedPct: 30 }))).toBe(-10);
  });
  it('sin avance o sin presupuesto no hay diferencia (null, nunca 0)', () => {
    expect(gapPoints(row({ progressPct: null }))).toBeNull();
    expect(gapPoints(row({ executedPct: null }))).toBeNull();
  });
});

describe('routeMarks', () => {
  it('siete marcas: aprobados, la actual y las futuras', () => {
    expect(routeMarks(row({ nextControlPoint: next('next', 2) }))).toEqual([
      'on',
      'on',
      'cur',
      'off',
      'off',
      'off',
      'off',
    ]);
  });
  it('todos aprobados: siete marcas llenas, sin actual', () => {
    expect(routeMarks(row({ nextControlPoint: next('allApproved', 7) }))).toEqual(Array(7).fill('on'));
  });
  it('sin Punto de Control próximo ni matriz: todas futuras', () => {
    expect(routeMarks(row({ nextControlPoint: next('none', 0) }))).toEqual(Array(7).fill('off'));
  });
  it('una planta no tiene recorrido por Puntos de Control', () => {
    expect(routeMarks(row({ isPlant: true, nextControlPoint: next('none', 0) }))).toBeNull();
  });
});
