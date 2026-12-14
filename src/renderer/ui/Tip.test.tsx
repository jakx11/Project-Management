// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { expectNoViolations } from '../test-utils';
import { Tip } from './Tip';

const show = () => {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  return render(
    <main>
      <h1>Prueba</h1>
      <p>
        Factor <Tip label="Qué evalúa: Presupuesto" text="Inversión total aprobada." />
      </p>
    </main>,
  );
};

describe('Tip: ayuda flotante accesible (WCAG 1.4.13)', () => {
  it('oculto al inicio; el disparador es un botón enfocable con nombre', () => {
    show();
    const trigger = screen.getByRole('button', { name: 'Qué evalúa: Presupuesto' });
    expect(trigger.getAttribute('type')).toBe('button');
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('al pasar el mouse muestra el texto, enlazado con aria-describedby, y persiste sobre el texto flotante', async () => {
    const user = userEvent.setup();
    show();
    const trigger = screen.getByRole('button', { name: 'Qué evalúa: Presupuesto' });
    await user.hover(trigger);
    const tip = screen.getByRole('tooltip');
    expect(tip.textContent).toBe('Inversión total aprobada.');
    expect(trigger.getAttribute('aria-describedby')).toBe(tip.id);
    // El puntero pasa del botón al texto flotante: sigue abierto.
    fireEvent.mouseOut(trigger, { relatedTarget: tip });
    fireEvent.mouseOver(tip, { relatedTarget: trigger });
    expect(screen.getByRole('tooltip')).toBeTruthy();
    fireEvent.mouseOut(tip, { relatedTarget: document.body });
    expect(screen.queryByRole('tooltip')).toBeNull();
    await expectNoViolations();
  });

  it('al enfocar con teclado lo muestra y al salir lo oculta', async () => {
    const user = userEvent.setup();
    show();
    await user.tab();
    expect(screen.getByRole('tooltip').textContent).toBe('Inversión total aprobada.');
    await user.tab();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('Esc lo descarta sin mover el foco', async () => {
    const user = userEvent.setup();
    show();
    await user.tab();
    expect(screen.getByRole('tooltip')).toBeTruthy();
    fireEvent.keyDown(document.activeElement as Element, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Qué evalúa: Presupuesto' }));
  });

  it('axe sin violaciones con el texto visible', async () => {
    const user = userEvent.setup();
    show();
    await user.tab();
    await expectNoViolations();
  });
});
