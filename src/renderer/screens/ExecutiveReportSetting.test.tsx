// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { err, expectNoViolations, fakeClient, ok } from '../test-utils';
import { ExecutiveReportSetting } from './ExecutiveReportSetting';

// Interruptor «Este equipo publica el reporte ejecutivo» (spec reporte-ejecutivo, criterio 7).

const show = (
  on: boolean,
  setExecutiveReport = vi.fn(() => ok(null)),
  onChanged = vi.fn(() => Promise.resolve()),
) => {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  render(
    <main>
      <ExecutiveReportSetting
        client={fakeClient({ setup: { setExecutiveReport } })}
        on={on}
        onChanged={onChanged}
      />
    </main>,
  );
  return { setExecutiveReport, onChanged };
};

describe('ExecutiveReportSetting', () => {
  it('viene apagado y se enciende con la casilla', async () => {
    const { setExecutiveReport, onChanged } = show(false);
    const box = screen.getByRole('checkbox', { name: 'Este equipo publica el reporte ejecutivo' });
    expect((box as HTMLInputElement).checked).toBe(false);
    await userEvent.setup().click(box);
    expect(setExecutiveReport).toHaveBeenCalledWith(true);
    await vi.waitFor(() => expect(onChanged).toHaveBeenCalled());
  });

  it('encendido, apagarlo manda false', async () => {
    const { setExecutiveReport } = show(true);
    const box = screen.getByRole('checkbox', { name: 'Este equipo publica el reporte ejecutivo' });
    expect((box as HTMLInputElement).checked).toBe(true);
    await userEvent.setup().click(box);
    expect(setExecutiveReport).toHaveBeenCalledWith(false);
  });

  it('explica con una ayuda que solo un equipo debe encenderlo', async () => {
    show(false);
    const user = userEvent.setup();
    await user.hover(screen.getByRole('button', { name: /Ayuda: reporte ejecutivo/ }));
    expect((await screen.findByRole('tooltip')).textContent).toMatch(/un solo equipo/i);
  });

  it('si no se pudo guardar, lo dice y deja la casilla como estaba', async () => {
    show(
      false,
      vi.fn(() => err('Unexpected', 'No se pudo guardar el ajuste.')),
    );
    await userEvent.setup().click(screen.getByRole('checkbox'));
    expect((await screen.findByRole('alert')).textContent).toContain('No se pudo guardar el ajuste.');
    expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(false);
  });

  it('no tiene violaciones de accesibilidad', async () => {
    show(false);
    await expectNoViolations();
  });
});
