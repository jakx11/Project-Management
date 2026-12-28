// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeClient, ok, PDF_DOC } from '../../../../renderer/test-utils';
import { detailSet } from './plant-detail-fixtures';
import { PortfolioScreen } from './PortfolioScreen';
import { loadResult } from './test-fixtures';

// La pestaña «Plantas» dentro de la pantalla: corte, cerrados, filtros, portada y petición del PDF (CR-09, CR-11).

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

async function open() {
  const plantsReport = vi.fn(() => ok(PDF_DOC));
  const client = fakeClient({
    portfolio: { load: () => ok(loadResult(detailSet())) },
    report: { plants: plantsReport } as never,
  });
  render(<PortfolioScreen client={client} onChanged={() => undefined} />);
  await screen.findByRole('tablist');
  await userEvent.click(screen.getByRole('tab', { name: /^Plantas/ }));
  fireEvent.change(screen.getByLabelText('Fecha de corte'), { target: { value: '2027-03-01' } });
  return plantsReport;
}

const rows = () =>
  within(screen.getByRole('table', { name: 'Estatus por planta' }))
    .getAllByRole('row')
    .slice(1);
const cover = () => document.querySelector('.print-head')?.textContent ?? '';
const banner = () => screen.getByRole('banner').textContent;
const select = (label: string, value: string) => userEvent.selectOptions(screen.getByLabelText(label), value);

describe('pestaña «Plantas» en la pantalla', () => {
  it('mover el corte recalcula los atrasos', async () => {
    await open();
    expect(rows()[0]?.textContent).toContain('Rojo');
    fireEvent.change(screen.getByLabelText('Fecha de corte'), { target: { value: '2027-01-01' } });
    expect(screen.getByRole('region', { name: 'Puntos atrasados (0)' })).toBeTruthy();
  });

  it('«Incluir cerrados» suma la planta cerrada y la portada lo dice', async () => {
    await open();
    expect(rows()).toHaveLength(1);
    expect(cover()).toContain('Sin filtros · sin plantas cerradas');
    await userEvent.click(screen.getByLabelText('Incluir cerrados'));
    expect(rows()).toHaveLength(2);
    expect(cover()).toContain('Sin filtros · con plantas cerradas');
  });

  it('CR-09: el gerente cambia cabecera y portada; los tres filtros salen en la portada', async () => {
    await open();
    await userEvent.click(screen.getByLabelText('Incluir cerrados'));
    await select('Gerente', 'Gerente Uno');
    expect(banner()).toContain('1 planta · 20,5 MW');
    expect(cover()).toContain('1 planta · 20,5 MW');
    await select('Tipo de planta', 'BESS');
    await select('Estatus', 'Rojo');
    expect(cover()).toContain(
      'Gerente: Gerente Uno · Tipo de planta: BESS · Estatus: Rojo · con plantas cerradas',
    );
  });

  it('la petición del PDF lleva el estatus elegido', async () => {
    const plantsReport = await open();
    await select('Estatus', 'Rojo');
    await userEvent.click(screen.getByRole('button', { name: 'Exportar reporte' }));
    await userEvent.click(screen.getByRole('button', { name: 'PDF' }));
    expect(plantsReport).toHaveBeenCalledWith(
      expect.objectContaining({ format: 'pdf', plants: { type: null, status: 'Rojo' } }),
    );
  });
});
