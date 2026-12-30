// @vitest-environment jsdom
import { render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PulseTrack, usePrefersReducedMotion } from './PulseTrack';
import { pulseModel } from './pulse-model';

const model = pulseModel({ stations: 7, approved: 2, currentIndex: 2, health: 'Crítico' });

afterEach(() => vi.unstubAllGlobals());

function stubMotion(reduce: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduce && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

describe('PulseTrack', () => {
  it('es una imagen con el caption del modelo como nombre accesible', () => {
    render(<PulseTrack model={model} animate={false} />);
    expect(screen.getByRole('img', { name: model.caption })).toBeTruthy();
  });

  it('pinta un trazo por tramo con su tipo: aprobado, vivo y futuro punteado', () => {
    const { container } = render(<PulseTrack model={model} animate={false} />);
    const paths = [...container.querySelectorAll('path[data-kind]')];
    expect(paths.map((p) => p.getAttribute('data-kind'))).toEqual([
      'approved',
      'approved',
      'live',
      'future',
      'future',
      'future',
    ]);
    expect(paths[3]?.getAttribute('stroke-dasharray')).toBeTruthy();
    expect(paths[0]?.getAttribute('stroke-dasharray')).toBeNull();
    expect(paths[2]?.getAttribute('data-amplitude')).toBe('3');
  });

  it('el color del tramo vivo sigue la salud del contenedor', () => {
    const { container } = render(<PulseTrack model={model} animate={false} health="Crítico" />);
    expect(container.querySelector('svg')?.getAttribute('data-health')).toBe('Crítico');
  });

  it('sin animación no hay clase de animación; con animación, solo el tramo vivo la lleva', () => {
    const still = render(<PulseTrack model={model} animate={false} />);
    expect(still.container.querySelector('.pulse-anim')).toBeNull();
    still.unmount();
    const live = render(<PulseTrack model={model} animate />);
    const animated = live.container.querySelectorAll('.pulse-anim');
    expect(animated).toHaveLength(1);
    expect(animated[0]?.getAttribute('data-kind')).toBe('live');
  });

  it('es determinista: mismo modelo, mismo dibujo', () => {
    const a = render(<PulseTrack model={model} animate={false} />).container.innerHTML;
    const b = render(<PulseTrack model={model} animate={false} />).container.innerHTML;
    expect(a).toBe(b);
  });
});

describe('usePrefersReducedMotion', () => {
  it('es verdadero cuando el sistema pide reducir movimiento', () => {
    stubMotion(true);
    expect(renderHook(() => usePrefersReducedMotion()).result.current).toBe(true);
  });
  it('es falso por defecto', () => {
    stubMotion(false);
    expect(renderHook(() => usePrefersReducedMotion()).result.current).toBe(false);
  });
  it('es falso si el entorno no tiene matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(renderHook(() => usePrefersReducedMotion()).result.current).toBe(false);
  });
});
