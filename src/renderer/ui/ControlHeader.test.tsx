// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { expectNoViolations } from '../test-utils';
import { ControlHeader } from './ControlHeader';

// Cabecera del rediseño «sala de control» (Resumen y Tablero): sin eyebrow, sin parte naranja y sin línea naranja.

describe('ControlHeader', () => {
  it('un único h1 con el título entero en color de texto, con el logo y sin eyebrow ni parte naranja', async () => {
    const { container } = render(
      <main>
        <ControlHeader title="Modernización SCADA Planta Umaña" id="P-014" meta={<span>Gerente: Ana</span>} />
      </main>,
    );
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1.textContent).toBe('P-014 Modernización SCADA Planta Umaña');
    expect(h1.querySelector('.id')?.textContent).toBe('P-014');
    expect(container.querySelector('.eyebrow')).toBeNull();
    expect(container.querySelector('.acc')).toBeNull();
    expect(container.querySelector('header.top.ctl-top')).not.toBeNull();
    expect(screen.getByText('Gerente: Ana')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'SomosCMI' })).toBeTruthy();
    await expectNoViolations(container);
  });

  it('sin ID ni meta tampoco los pinta', () => {
    const { container } = render(
      <main>
        <ControlHeader title="Tablero del portafolio" />
      </main>,
    );
    expect(container.querySelector('.id')).toBeNull();
    expect(container.querySelector('.meta')).toBeNull();
  });
});
