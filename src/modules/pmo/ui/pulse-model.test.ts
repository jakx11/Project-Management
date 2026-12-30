import { describe, expect, it } from 'vitest';
import type { HealthStatus } from '../domain/types';
import { pulseModel } from './pulse-model';

const base = {
  stations: 7 as const,
  approved: 2,
  currentIndex: 2 as number | null,
  health: 'Saludable' as HealthStatus,
};

describe('pulseModel', () => {
  it('en PC3 (índice 2) con 2 aprobados: aprobado hasta la estación 2, vivo en el tramo actual, futuro lo demás', () => {
    const m = pulseModel(base);
    expect(m.segments.map((s) => [s.from, s.to, s.kind])).toEqual([
      [0, 1, 'approved'],
      [1, 2, 'approved'],
      [2, 3, 'live'],
      [3, 4, 'future'],
      [4, 5, 'future'],
      [5, 6, 'future'],
    ]);
    expect(m.nodes.map((n) => n.state)).toEqual([
      'approved',
      'approved',
      'current',
      'future',
      'future',
      'future',
      'future',
    ]);
  });

  it('0 aprobados y fase 0: todo el tramo vivo empieza en la primera estación', () => {
    const m = pulseModel({ ...base, approved: 0, currentIndex: 0 });
    expect(m.segments[0]).toMatchObject({ from: 0, to: 1, kind: 'live' });
    expect(m.nodes[0]?.state).toBe('current');
  });

  it('7 aprobados: no hay tramo vivo ni nodo actual', () => {
    const m = pulseModel({ ...base, approved: 7, currentIndex: 6 });
    expect(m.segments.every((s) => s.kind === 'approved')).toBe(true);
    expect(m.nodes.every((n) => n.state === 'approved')).toBe(true);
  });

  it('sin nivel (currentIndex nulo): todo gris, sin tramo vivo y el caption lo dice', () => {
    const m = pulseModel({ ...base, approved: 0, currentIndex: null });
    expect(m.segments.every((s) => s.kind === 'future' && s.amplitude === 0)).toBe(true);
    expect(m.nodes.every((n) => n.state === 'future')).toBe(true);
    expect(m.caption).toMatch(/sin nivel/i);
  });

  it('la amplitud depende de la salud solo en el tramo vivo', () => {
    const amp = (health: HealthStatus) =>
      pulseModel({ ...base, health }).segments.find((s) => s.kind === 'live')?.amplitude;
    expect(amp('Saludable')).toBe(1);
    expect(amp('Atención')).toBe(2);
    expect(amp('Crítico')).toBe(3);
    const m = pulseModel({ ...base, health: 'Crítico' });
    expect(m.segments.filter((s) => s.kind === 'approved').every((s) => s.amplitude === 1)).toBe(true);
    expect(m.segments.filter((s) => s.kind === 'future').every((s) => s.amplitude === 0)).toBe(true);
  });

  it('el caption nombra la salud, los aprobados y el tramo', () => {
    expect(pulseModel({ ...base, health: 'Crítico' }).caption).toBe(
      'Pulso: crítico · 2 de 7 aprobados · tramo vivo entre PC3 y PC4',
    );
    expect(pulseModel({ ...base, health: 'Atención' }).caption).toMatch(/^Pulso: atención/);
    expect(pulseModel({ ...base, health: 'Saludable' }).caption).toMatch(/^Pulso: saludable/);
  });

  it('con todo aprobado el caption lo dice; es determinista', () => {
    const all = pulseModel({ ...base, approved: 7, currentIndex: 6 });
    expect(all.caption).toBe('Pulso: saludable · 7 de 7 aprobados · sin tramo vivo');
    expect(pulseModel(base)).toEqual(pulseModel(base));
  });

  it('acota entradas fuera de rango', () => {
    expect(pulseModel({ ...base, approved: 99, currentIndex: 12 }).nodes).toHaveLength(7);
    expect(pulseModel({ ...base, approved: -3 }).caption).toMatch(/0 de 7 aprobados/);
  });
});
