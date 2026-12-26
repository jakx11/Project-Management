// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { keyDate, schedule, task } from '../../schedule/test-fixtures';
import { scheduleClient, showSchedule, viewWith } from './schedule-test-utils';

import { requiredFields } from '../../../../renderer/test-utils';
const base = () =>
  viewWith(
    schedule([task({ id: '1', plannedEnd: '2027-04-12' })], {
      keyDates: [keyDate({ name: 'Visita', plannedDate: '2027-04-10', linkedTaskId: '1' })],
    }),
  );

const open = async () => userEvent.click(screen.getByRole('button', { name: 'Fechas clave' }));

describe('T334: editor de fechas clave', () => {
  it('CR-21: con 12 fechas clave, agregar una más no abre el editor y dice el tope', async () => {
    const keyDates = Array.from({ length: 12 }, (_, i) => keyDate({ name: `Fecha ${String(i + 1)}` }));
    showSchedule(scheduleClient().client, viewWith(schedule([task({ id: '1' })], { keyDates })));
    await open();
    await userEvent.click(screen.getAllByRole('button', { name: 'Agregar fecha clave' })[0] as HTMLElement);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText(/12 fechas clave, el tope/)).toBeTruthy();
  });

  it('el editor muestra el margen y el estado en vivo y Aplicar pasa el cambio al borrador', async () => {
    showSchedule(scheduleClient().client, base());
    await open();
    await userEvent.click(screen.getByRole('button', { name: 'Visita' }));
    const dialog = screen.getByRole('dialog', { name: 'Editar fecha clave' });
    expect(within(dialog).getByText(/Margen: 2027-04-10 − 2027-04-12 = −2 días/)).toBeTruthy();
    fireEvent.change(within(dialog).getByLabelText('Fecha real'), {
      target: { value: '2027-04-15' },
    });
    expect(within(dialog).getByText(/= \+3 días/)).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Aplicar a la fecha clave' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.querySelector('.savebar .msg')?.textContent).toContain('1 cambio sin guardar');
  });

  it('un nombre repetido o vacío no se aplica y lo dice junto al campo', async () => {
    showSchedule(scheduleClient().client, base());
    await open();
    await userEvent.click(screen.getAllByRole('button', { name: 'Agregar fecha clave' })[0] as HTMLElement);
    const dialog = screen.getByRole('dialog', { name: 'Agregar fecha clave' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Agregar fecha clave' }));
    expect(within(dialog).getByText(/Nombre: es obligatorio/)).toBeTruthy();
    fireEvent.change(within(dialog).getByLabelText('Fecha clave'), { target: { value: 'visita' } });
    expect(within(dialog).getByText(/ya hay otra fecha clave con ese nombre/)).toBeTruthy();
  });

  it('Quitar fecha clave la saca del borrador', async () => {
    showSchedule(scheduleClient().client, base());
    await open();
    await userEvent.click(screen.getByRole('button', { name: 'Visita' }));
    await userEvent.click(screen.getByRole('button', { name: 'Quitar fecha clave' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText(/Sin fechas clave todavía/)).toBeTruthy();
  });
});

describe('CR-02 y CR-03: fecha clave', () => {
  it('solo el nombre es obligatorio', async () => {
    showSchedule(scheduleClient().client, base());
    await open();
    await userEvent.click(screen.getByRole('button', { name: 'Visita' }));
    expect(requiredFields(screen.getByRole('dialog'))).toEqual(['Fecha clave']);
    expect(within(screen.getByRole('dialog')).getByText('Campo obligatorio')).toBeTruthy();
  });
});
