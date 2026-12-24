// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { initialDocument } from '../modules/energy-plants/domain/initial';
import type { Requirement } from '../modules/energy-plants/domain/types';
import { openLev, plantDoc } from './plant-test-utils';
import { expectNoViolations } from './test-utils';

// T610: «Requerimientos» (CA-10, CA-16).

afterEach(() => {
  window.location.hash = '';
});

const requirement = (patch: Partial<Requirement>): Requirement => ({
  ...(initialDocument().requirements[0] as Requirement),
  ...patch,
});

const three = () =>
  plantDoc((d) => {
    d.requirements = [
      requirement({ id: 'AA-01', area: 'Operación y datos', text: 'Monitoreo en línea', priority: 'Alta' }),
      requirement({ id: 'AA-02', area: 'Operación y datos', text: 'Respaldo local', priority: 'Media' }),
      requirement({ id: 'BB-01', area: 'Red y telecomunicaciones', text: 'Enlace de fibra', status: 'Sí' }),
    ];
  });

const ids = () =>
  within(screen.getByRole('table', { name: 'Requerimientos' }))
    .getAllByRole('row')
    .map((r) => r.querySelector('td')?.textContent)
    .filter((t) => t !== undefined);
const combo = (name: string | RegExp) => screen.getByRole<HTMLSelectElement>('combobox', { name });
const save = () => screen.getByRole('button', { name: 'Guardar Levantamiento' });

describe('T610: «Requerimientos»', () => {
  it('lista con conteo por área y filtra por área, respuesta, prioridad y texto', async () => {
    const { user } = openLev('requerimientos', three());
    await screen.findByRole('table', { name: 'Requerimientos' });
    expect(ids()).toEqual(['AA-01', 'AA-02', 'BB-01']);
    const areas = within(screen.getByRole('group', { name: 'Requerimientos por área' }));
    expect(areas.getByRole('button', { name: /^Operación y datos 2$/ })).toBeTruthy();
    await expectNoViolations();

    await user.click(areas.getByRole('button', { name: /^Operación y datos/ }));
    expect(ids()).toEqual(['AA-01', 'AA-02']);
    await user.selectOptions(combo('Prioridad'), 'Media');
    expect(ids()).toEqual(['AA-02']);
    await user.click(areas.getByRole('button', { name: /^Todas/ }));
    await user.selectOptions(combo('Prioridad'), '');
    await user.selectOptions(combo('¿La planta lo tendrá?'), 'Sí');
    expect(ids()).toEqual(['BB-01']);
    await user.selectOptions(combo('¿La planta lo tendrá?'), '');
    await user.type(screen.getByRole('searchbox', { name: 'Buscar' }), 'respaldo');
    expect(ids()).toEqual(['AA-02']);
    expect(screen.getByText('1 de 3 requerimientos')).toBeTruthy();
  });

  it('cambia la respuesta a mano (deja de ser automática), la trazabilidad y los textos, y guarda', async () => {
    const doc = three();
    Object.assign(doc.requirements[0] as Requirement, { status: 'No', auto: true });
    const { user, update, saved } = openLev('requerimientos', doc);
    await screen.findByRole('table', { name: 'Requerimientos' });
    await user.selectOptions(combo('¿La planta tendrá AA-01?'), 'Sí');
    await user.click(screen.getByRole('button', { name: 'Editar AA-01' }));
    const detail = within(screen.getByRole('group', { name: 'Datos de AA-01' }));
    await user.selectOptions(detail.getByRole('combobox', { name: 'Trazabilidad: Alcance' }), '☑');
    await user.selectOptions(detail.getByRole('combobox', { name: 'Trazabilidad: Prueba' }), 'N/A');
    await user.type(detail.getByRole('textbox', { name: 'Responsable' }), 'Carla 9 Demo');
    await user.type(detail.getByRole('textbox', { name: 'Notas' }), 'Sala 2');
    expect(within(screen.getByRole('table')).getByText('1 de 4')).toBeTruthy();
    await user.click(save());
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(saved().requirements[0]).toMatchObject({
      status: 'Sí',
      auto: false,
      trace: ['☑', '☐', '☐', '☐', 'N/A'],
      owner: 'Carla  Demo',
      notes: 'Sala 2',
    });
  });

  it('agrega (arriba y abajo) con un ID libre y quita; el filtro no esconde la fila nueva', async () => {
    const { user, update, saved } = openLev('requerimientos', three());
    await screen.findByRole('table', { name: 'Requerimientos' });
    const add = screen.getAllByRole('button', { name: 'Agregar requerimiento' });
    expect(add).toHaveLength(2);
    await user.type(screen.getByRole('searchbox', { name: 'Buscar' }), 'fibra');
    await user.click(add[1] as HTMLElement);
    expect(ids()).toContain('REQ-001');
    expect(screen.getByRole('group', { name: 'Datos de REQ-001' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Eliminar AA-01' }));
    expect(ids()).not.toContain('AA-01');
    expect(screen.getByRole('group', { name: 'Datos de REQ-001' })).toBeTruthy();
    await user.click(save());
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(saved().requirements.map((r) => r.id)).toEqual(['AA-02', 'BB-01', 'REQ-001']);
  });

  it('con 200 filas no deja agregar y dice por qué', async () => {
    const { user } = openLev(
      'requerimientos',
      plantDoc((d) => {
        d.requirements = Array.from({ length: 200 }, (_, i) => requirement({ id: `R-${String(i)}` }));
      }),
    );
    await screen.findByRole('table', { name: 'Requerimientos' });
    const add = screen.getAllByRole('button', { name: 'Agregar requerimiento' })[0] as HTMLElement;
    expect(add.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText('Llegaste al máximo de 200 requerimientos.')).toBeTruthy();
    await user.click(add);
    expect(screen.getByText('Sin cambios.')).toBeTruthy();
  }, 60_000);
});

describe('CA-10: la elección a mano se recuerda', () => {
  it('volver a «Por confirmar» queda marcado como manual', async () => {
    const { user, update, saved } = openLev('requerimientos', three());
    await screen.findByRole('table', { name: 'Requerimientos' });
    await user.selectOptions(combo('¿La planta tendrá BB-01?'), 'Por confirmar');
    await user.click(save());
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(saved().requirements[2]).toMatchObject({ status: 'Por confirmar', auto: false, manual: true });
  });
});
