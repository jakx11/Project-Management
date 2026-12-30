// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { HealthStatus } from '../../modules/pmo/domain/types';
import { StateMark } from './StateMark';

const SHAPES: Record<HealthStatus, string> = {
  Crítico: 'diamond',
  Atención: 'triangle',
  Saludable: 'circle',
};

describe('StateMark', () => {
  for (const [state, shape] of Object.entries(SHAPES) as [HealthStatus, string][])
    it(`${state}: forma ${shape} y el nombre del estado como texto`, () => {
      const { container } = render(<StateMark state={state} />);
      expect(screen.getByText(state)).toBeTruthy();
      expect(container.querySelector('svg')?.getAttribute('data-shape')).toBe(shape);
      expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    });

  it('cada estado tiene una forma distinta (no depende del color)', () => {
    const shapes = (Object.keys(SHAPES) as HealthStatus[]).map((s) =>
      render(<StateMark state={s} />)
        .container.querySelector('svg')
        ?.getAttribute('data-shape'),
    );
    expect(new Set(shapes).size).toBe(3);
  });

  it('el tamaño se puede cambiar', () => {
    const { container } = render(<StateMark state="Crítico" size={28} />);
    expect(container.querySelector('svg')?.getAttribute('width')).toBe('28');
  });

  it('no lleva ninguna clase de color en el glifo: el color lo pone el contenedor por estado', () => {
    const { container } = render(<StateMark state="Atención" />);
    expect(container.querySelector('svg')?.getAttribute('class')).not.toMatch(/good|warn|crit/);
    expect(container.firstElementChild?.getAttribute('data-state')).toBe('Atención');
  });
});
