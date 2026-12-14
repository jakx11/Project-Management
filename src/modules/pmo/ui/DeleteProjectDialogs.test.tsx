// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { err, expectNoViolations, fakeClient, ok } from '../../../renderer/test-utils';
import { DeleteProjectDialogs } from './DeleteProjectDialogs';

const WARNING =
  'Usted está eliminando el proyecto P-003 · Planta Norte, si realiza esta eliminación, no podrá recuperar el proyecto. Si no está seguro de eliminarlo por completo, se recomienda que haga una exportación a Excel para recuperarlo en el futuro. ¿Cómo procedo?';

// `render` suelto no trae el <title> ni el idioma del documento que axe exige.
document.title = 'PULSE PMO';
document.documentElement.lang = 'es';

const start = (over: { toExcel?: () => unknown; del?: () => unknown } = {}) => {
  const toExcel = vi.fn(over.toExcel ?? (() => ok('C:\\x\\P-003.xlsx')));
  const del = vi.fn(over.del ?? (() => ok(null)));
  const onClose = vi.fn();
  const onDeleted = vi.fn();
  const client = fakeClient({
    export: { toExcel: toExcel as never },
    projects: { delete: del as never },
  });
  render(
    <DeleteProjectDialogs
      client={client}
      id="P-003"
      name="Planta Norte"
      onClose={onClose}
      onDeleted={onDeleted}
    />,
  );
  return { toExcel, del, onClose, onDeleted };
};

const second = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Sí' }));
  return screen.findByText(WARNING);
};

describe('CA-03: eliminar un proyecto, dos confirmaciones', () => {
  it('el primer diálogo pregunta con el texto exacto y el foco queda en «No»', async () => {
    start();
    expect(screen.getByText('¿Está seguro que desea eliminar el proyecto?')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'No' }));
    await expectNoViolations();
  });

  it('«No» cierra sin tocar nada', async () => {
    const { del, toExcel, onClose, onDeleted } = start();
    await userEvent.click(screen.getByRole('button', { name: 'No' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(del).not.toHaveBeenCalled();
    expect(toExcel).not.toHaveBeenCalled();
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it('Escape en el primer diálogo cierra sin eliminar', async () => {
    const { del, onClose } = start();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
  });

  it('«Sí» abre el segundo con el texto exacto (ID · nombre), tres botones y foco en «Cancelar»', async () => {
    start();
    await second();
    for (const name of ['Guardar en Excel', 'Eliminar Por Completo', 'Cancelar'])
      expect(screen.getByRole('button', { name })).toBeTruthy();
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancelar' })),
    );
    await expectNoViolations();
  });

  it('«Cancelar» no elimina ni exporta', async () => {
    const { del, toExcel, onClose } = start();
    await second();
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(del).not.toHaveBeenCalled();
    expect(toExcel).not.toHaveBeenCalled();
  });

  it('«Guardar en Excel» exporta, muestra la ruta, deja el diálogo abierto y NO elimina', async () => {
    const { del, toExcel, onClose, onDeleted } = start();
    await second();
    await userEvent.click(screen.getByRole('button', { name: 'Guardar en Excel' }));
    expect(toExcel).toHaveBeenCalledWith('P-003');
    const status = await screen.findByRole('status');
    expect(status.textContent).toContain('C:\\x\\P-003.xlsx');
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(del).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it('cancelar el guardado lo dice y no elimina; un error de exportación se ve como alerta', async () => {
    const { del } = start({ toExcel: () => err('Cancelled', 'Cancelado.') });
    await second();
    await userEvent.click(screen.getByRole('button', { name: 'Guardar en Excel' }));
    expect((await screen.findByRole('status')).textContent).toContain('Se canceló el guardado');
    expect(del).not.toHaveBeenCalled();
  });

  it('un error al exportar se muestra en el diálogo', async () => {
    start({ toExcel: () => err('CannotWrite', 'No se pudo escribir el archivo.') });
    await second();
    await userEvent.click(screen.getByRole('button', { name: 'Guardar en Excel' }));
    expect((await screen.findByRole('alert')).textContent).toContain('No se pudo escribir el archivo.');
  });

  it('«Eliminar Por Completo» llama a projects.delete y avisa que terminó', async () => {
    const { del, onDeleted } = start();
    await second();
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar Por Completo' }));
    expect(del).toHaveBeenCalledWith('P-003');
    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
  });

  it('si eliminar falla, el error en español se ve y el diálogo sigue abierto', async () => {
    const { onDeleted } = start({ del: () => err('NotFound', 'El proyecto no existe.') });
    await second();
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar Por Completo' }));
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('El proyecto no existe.')).toBeTruthy();
    expect(onDeleted).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});
