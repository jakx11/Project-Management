// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { expectNoViolations, ok } from '../../../renderer/test-utils';
import { GeneralTab } from './GeneralTab';
import { sectionClient, showSection } from './section-test-utils';
import { scadaView } from './test-fixtures';

// S7 de la 1.2 (CA-12): un proyecto «sin cronograma» no pide tareas, captura fechas reales y hitos a mano.

const sinView = () =>
  scadaView({
    general: {
      ...scadaView().general,
      scheduleMode: 'sin',
      actualStartDate: '2026-07-13',
      actualEndDate: null,
    },
  });

describe('CA-12 pestaña Cronograma de un proyecto «sin cronograma»', () => {
  it('avisa que no usa cronograma, sin tabla de tareas', async () => {
    showSection(sectionClient().client, 'cronograma', sinView());
    expect(
      screen.getByText(
        /Este proyecto no usa cronograma: fechas e hitos se capturan en Datos generales y en Hitos/,
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText(/Al activarlo, se conserva lo capturado/)).toBeTruthy();
    await expectNoViolations();
  });

  it('«Activar cronograma» cambia el modo a «con» y conserva todo lo demás', async () => {
    const view = sinView();
    const { client, update } = sectionClient({
      update: () => ok(scadaView({ general: { ...view.general, scheduleMode: 'con' } })),
    });
    let saved: string | null = null;
    showSection(client, 'cronograma', view, (v) => (saved = v.general.scheduleMode));
    await userEvent.click(screen.getByRole('button', { name: 'Activar cronograma' }));
    expect(update).toHaveBeenCalledWith('P-014', 'general', { ...view.general, scheduleMode: 'con' });
    expect(saved).toBe('con');
  });
});

describe('CA-12 Datos generales según el modo', () => {
  const mount = (view = scadaView()) => {
    document.documentElement.lang = 'es';
    document.title = 'PULSE PMO';
    const { client, update } = sectionClient();
    render(
      <main>
        <GeneralTab client={client} view={view} onSaved={() => undefined} />
      </main>,
    );
    return update;
  };

  it('con cronograma no se muestran Inicio real ni Fin real', async () => {
    mount();
    await screen.findByLabelText('Nombre del proyecto');
    expect(screen.queryByLabelText('Inicio real')).toBeNull();
    expect(screen.queryByLabelText('Fin real')).toBeNull();
    expect(screen.getByText(/Se calcula del cronograma; no se captura/)).toBeTruthy();
  });

  it('sin cronograma se editan Inicio real y Fin real y se guardan, con el modo intacto', async () => {
    const update = mount(sinView());
    const start = (await screen.findByLabelText('Inicio real')) as HTMLInputElement;
    expect(start.value).toBe('2026-07-13');
    expect(screen.queryByText(/Se calcula del cronograma; no se captura/)).toBeNull();
    await userEvent.type(screen.getByLabelText('Fin real'), '2027-03-01');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar datos generales' }));
    expect(update).toHaveBeenCalledWith(
      'P-014',
      'general',
      expect.objectContaining({
        scheduleMode: 'sin',
        actualStartDate: '2026-07-13',
        actualEndDate: '2027-03-01',
      }),
    );
    await expectNoViolations();
  });
});

describe('CA-12 Hitos de un proyecto «sin cronograma»', () => {
  it('se pueden agregar, editar y quitar a mano', async () => {
    const view = sinView();
    const { client, update } = sectionClient();
    showSection(client, 'hitos', view);
    expect(screen.getAllByRole('button', { name: /Agregar hito/ }).length).toBeGreaterThan(0);
    // Editar: la fila abre su editor.
    await userEvent.click(screen.getByRole('button', { name: view.milestones[0]?.name ?? '' }));
    expect(await screen.findByRole('dialog', { name: /Editar/ })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    // Quitar: pide confirmación y guarda la lista sin ese hito.
    const first = view.milestones[0];
    await userEvent.click(screen.getByRole('button', { name: `Eliminar hito ${first?.milestoneId ?? ''}` }));
    const dialog = await screen.findByRole('dialog', { name: 'Quitar hito' });
    expect(update).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Sí, quitar el hito' }));
    expect(update).toHaveBeenCalledWith('P-014', 'milestones', view.milestones.slice(1));
  });

  it('«No, conservarlo» no cambia nada', async () => {
    const view = sinView();
    const { client, update } = sectionClient();
    showSection(client, 'hitos', view);
    await userEvent.click(
      screen.getByRole('button', { name: `Eliminar hito ${view.milestones[0]?.milestoneId ?? ''}` }),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'No, conservarlo' }));
    expect(update).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('con cronograma siguen siendo de solo lectura (sin agregar ni quitar)', () => {
    showSection(sectionClient().client, 'hitos', scadaView());
    expect(screen.queryByRole('button', { name: /Agregar hito/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Eliminar hito/ })).toBeNull();
  });
});
