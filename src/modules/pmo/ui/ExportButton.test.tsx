// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Client } from '../../../renderer/api';
import { err, expectNoViolations, fakeClient, ok } from '../../../renderer/test-utils';
import { ProjectScreen } from './ProjectScreen';
import { scadaView, TODAY } from './test-fixtures';

afterEach(() => {
  window.location.hash = '';
});

const show = (toExcel: Client['export']['toExcel']) => {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  const client = fakeClient({
    projects: { get: () => ok(scadaView()) },
    drafts: { get: () => ok(null), save: () => ok(null), discard: () => ok(null) },
    export: { toExcel },
  });
  render(
    <main>
      <ProjectScreen client={client} id="P-014" tab="resumen" today={TODAY} />
    </main>,
  );
};

const exportButton = () => screen.findByRole('button', { name: 'Exportar a Excel' });

describe('T026: exportar a Excel (CA-24)', () => {
  it('exporta el proyecto abierto y dice dónde quedó el archivo', async () => {
    const toExcel = vi.fn(() => ok('C:\\Documentos\\P-014.xlsx'));
    show(toExcel);

    await userEvent.setup().click(await exportButton());

    expect(toExcel).toHaveBeenCalledWith('P-014');
    const done = await screen.findByRole('status', { name: 'Resultado de la exportación' });
    expect(done.textContent).toContain('Proyecto exportado exitosamente');
    expect(done.textContent).toContain('C:\\Documentos\\P-014.xlsx');
    await expectNoViolations();
  });

  it('mientras exporta, el botón se desactiva y dice «Exportando…»', async () => {
    show(() => new Promise(() => undefined));
    await userEvent.setup().click(await exportButton());
    const busy = screen.getByRole('button', { name: 'Exportando…' });
    expect(busy).toHaveProperty('disabled', true);
  });

  it('si no se puede escribir el archivo, muestra el motivo en español', async () => {
    show(() =>
      err(
        'CannotWrite',
        'No se pudo guardar el archivo. Si está abierto en Excel, ciérralo y vuelve a intentarlo.',
      ),
    );

    await userEvent.setup().click(await exportButton());

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('No se pudo exportar el proyecto');
    expect(alert.textContent).toContain('Si está abierto en Excel, ciérralo');
    expect(screen.getByRole('button', { name: 'Exportar a Excel' })).toHaveProperty('disabled', false);
    await expectNoViolations();
  });

  it('si la persona cancela el diálogo de guardar, no se muestra ningún error', async () => {
    show(() => err('Cancelled', 'Cancelado.'));
    await userEvent.setup().click(await exportButton());
    await screen.findByRole('button', { name: 'Exportar a Excel' });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('status', { name: 'Resultado de la exportación' })).toBeNull();
  });

  it('si el canal IPC se cae, también se muestra', async () => {
    show(() => Promise.reject(new Error('IPC roto')));
    await userEvent.setup().click(await exportButton());
    expect((await screen.findByRole('alert')).textContent).toContain('No se pudo exportar el proyecto');
  });

  it('un resultado viejo se borra al exportar otra vez', async () => {
    const toExcel = vi
      .fn<Client['export']['toExcel']>()
      .mockReturnValueOnce(err('CannotWrite', 'No se pudo guardar el archivo.'))
      .mockReturnValue(ok('C:\\P-014.xlsx'));
    show(toExcel);
    const user = userEvent.setup();

    await user.click(await exportButton());
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Exportar a Excel' }));

    await screen.findByRole('status', { name: 'Resultado de la exportación' });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('el aviso viejo desaparece en cuanto se vuelve a exportar, aunque luego se cancele', async () => {
    const toExcel = vi
      .fn<Client['export']['toExcel']>()
      .mockReturnValueOnce(err('CannotWrite', 'No se pudo guardar el archivo.'))
      .mockReturnValue(err('Cancelled', 'Cancelado.'));
    show(toExcel);
    const user = userEvent.setup();

    await user.click(await exportButton());
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Exportar a Excel' }));

    await screen.findByRole('button', { name: 'Exportar a Excel' });
    expect(toExcel).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
