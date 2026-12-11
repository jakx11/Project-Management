// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { expectNoViolations } from '../test-utils';
import { PageHeader } from './PageHeader';
import { Pill } from './Pill';

// Cabecera de pantalla del look and feel de CMI: eyebrow en pastilla, título con parte naranja, línea naranja y
// logo SomosCMI sobre placa blanca. El botón de panel y el de tema los pone el Shell (ver Shell.test.tsx).

describe('PageHeader', () => {
  it('muestra el eyebrow, un único h1 con su parte naranja y el logo con su texto alternativo', async () => {
    const { container } = render(
      <main>
        <PageHeader eyebrow="CMI Multinergia · Unidad de Energía" lead="PULSE · " accent="Mis proyectos" />
      </main>,
    );
    expect(screen.getByText('CMI Multinergia · Unidad de Energía').className).toBe('eyebrow');
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1.textContent).toBe('PULSE · Mis proyectos');
    expect(h1.querySelector('.acc')?.textContent).toBe('Mis proyectos');
    expect(screen.getByRole('img', { name: 'SomosCMI' }).closest('.plate')).not.toBeNull();
    expect(container.querySelector('header.top')).not.toBeNull();
    await expectNoViolations(container);
  });

  it('con ID: lo muestra en mono antes del título, y la fila de metadatos admite píldoras de estado', () => {
    render(
      <main>
        <PageHeader
          eyebrow="Proyecto · Nivel Estratégico"
          id="P-014"
          lead="Modernización "
          accent="SCADA Planta Umaña"
          meta={
            <>
              <Pill tone="crit">Crítico</Pill>
              <span>
                Gerente: <b>Marta Reyes</b>
              </span>
            </>
          }
        />
      </main>,
    );
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1.querySelector('.id')?.textContent).toBe('P-014');
    const meta = h1.closest('header')?.querySelector('.meta') as HTMLElement;
    expect(within(meta).getByText('Crítico')).toBeTruthy();
    expect(within(meta).getByText('Marta Reyes').tagName).toBe('B');
  });
});
