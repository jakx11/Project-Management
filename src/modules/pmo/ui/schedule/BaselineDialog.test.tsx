// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { ScheduleData } from '../../schedule/types';
import { schedule, task } from '../../schedule/test-fixtures';
import { scheduleClient, showSchedule, viewWith } from './schedule-test-utils';

import { requiredFields } from '../../../../renderer/test-utils';
const tasks = () => [
  task({ id: '1', plannedStart: '2027-03-01', plannedEnd: '2027-03-05' }),
  task({ id: '2', plannedStart: '2027-03-08', plannedEnd: '2027-03-20' }),
  task({ id: '3' }),
];

describe('T336: línea base (CR-20, D-3)', () => {
  it('CR-20: «Fijar» con «v1» y el reloj fijo guarda en un paso con base = plan, versión y fecha de hoy', async () => {
    const { client, update } = scheduleClient();
    showSchedule(client, viewWith(schedule(tasks())));
    expect(screen.getByText('Sin línea base.')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Fijar línea base' }));
    const dialog = screen.getByRole('dialog', { name: 'Fijar línea base' });
    expect(
      within(dialog).getByText(
        /Se copian el inicio planificado y el fin planificado de las 3 tareas a su línea base/,
      ),
    ).toBeTruthy();
    expect(within(dialog).getByText('2027-03-10 (hoy)')).toBeTruthy();
    expect((within(dialog).getByLabelText('Versión') as HTMLInputElement).value).toBe('v1');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Fijar línea base v1' }));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    const [id, section, rows] = update.mock.calls[0] as [string, string, ScheduleData];
    expect([id, section]).toEqual(['P-014', 'schedule']);
    expect(rows.baseline).toEqual({ version: 'v1', date: '2027-03-10' });
    expect(rows.tasks.map((t) => [t.baselineStart, t.baselineEnd])).toEqual([
      ['2027-03-01', '2027-03-05'],
      ['2027-03-08', '2027-03-20'],
      [null, null],
    ]);
    expect(await screen.findByText('Guardado exitosamente')).toBeTruthy();
  });

  it('revisión: tras fijar la línea base no queda un borrador reescrito con lo ya guardado', async () => {
    const { client, update, saveDraft } = scheduleClient();
    showSchedule(client, viewWith(schedule(tasks())));
    await userEvent.click(screen.getByRole('button', { name: 'Fijar línea base' }));
    await userEvent.click(
      within(screen.getByRole('dialog', { name: 'Fijar línea base' })).getByRole('button', {
        name: 'Fijar línea base v1',
      }),
    );
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(saveDraft).not.toHaveBeenCalled();
  });

  it('los cambios pendientes se guardan con la línea base, en el mismo paso', async () => {
    const { client, update } = scheduleClient();
    showSchedule(client, viewWith(schedule(tasks())));
    fireEvent.change(screen.getByLabelText('Fecha de corte del cronograma'), {
      target: { value: '2027-03-02' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Fijar línea base' }));
    await userEvent.click(screen.getByRole('button', { name: 'Fijar línea base v1' }));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    expect((update.mock.calls[0] as [string, string, ScheduleData])[2].cutoffDate).toBe('2027-03-02');
  });

  it('CR-20: «Reemplazar» muestra «v1» y su fecha y Cancelar no llama al cliente', async () => {
    const { client, update } = scheduleClient();
    const base = viewWith(schedule(tasks(), { baseline: { version: 'v1', date: '2027-02-01' } }));
    showSchedule(client, base);
    expect(screen.getByText('v1 · fijada el 2027-02-01')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Reemplazar línea base' }));
    const dialog = screen.getByRole('dialog', { name: '¿Reemplazar la línea base?' });
    expect(within(dialog).getByText('v1')).toBeTruthy();
    expect(within(dialog).getByText(/fijada el 2027-02-01/)).toBeTruthy();
    expect((within(dialog).getByLabelText('Versión nueva') as HTMLInputElement).value).toBe('v2');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(update).not.toHaveBeenCalled();
    expect(screen.getByText('v1 · fijada el 2027-02-01')).toBeTruthy();
  });

  it('CR-20: al confirmar el reemplazo la base nueva sale en un solo paso con la versión escrita', async () => {
    const { client, update } = scheduleClient();
    showSchedule(client, viewWith(schedule(tasks(), { baseline: { version: 'v1', date: '2027-02-01' } })));
    await userEvent.click(screen.getByRole('button', { name: 'Reemplazar línea base' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Versión nueva'), { target: { value: 'Replan 2' } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reemplazar línea base' }));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    expect((update.mock.calls[0] as [string, string, ScheduleData])[2].baseline).toEqual({
      version: 'Replan 2',
      date: '2027-03-10',
    });
  });

  it('sin versión no se fija: lo dice junto al campo y no llama al cliente', async () => {
    const { client, update } = scheduleClient();
    showSchedule(client, viewWith(schedule(tasks())));
    await userEvent.click(screen.getByRole('button', { name: 'Fijar línea base' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Versión'), { target: { value: '  ' } });
    await userEvent.click(within(dialog).getByRole('button', { name: /^Fijar línea base/ }));
    expect(within(dialog).getByText('La versión es obligatoria.')).toBeTruthy();
    expect(update).not.toHaveBeenCalled();
  });

  it('sin tareas no se puede fijar la línea base', () => {
    showSchedule(scheduleClient().client, viewWith(schedule([])));
    expect((screen.getByRole('button', { name: 'Fijar línea base' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it('si el servicio rechaza el guardado, la línea base no queda a medias en la pantalla', async () => {
    const { client } = scheduleClient({
      update: () =>
        Promise.resolve({
          ok: false,
          code: 'Validation',
          message: 'No se guardó.',
          issues: [
            {
              field: 'schedule.baseline.date',
              message: 'Línea base · Fecha: no es una fecha válida (AAAA-MM-DD).',
            },
          ],
        }),
    });
    showSchedule(client, viewWith(schedule(tasks())));
    await userEvent.click(screen.getByRole('button', { name: 'Fijar línea base' }));
    await userEvent.click(screen.getByRole('button', { name: 'Fijar línea base v1' }));
    expect(await screen.findByText(/Línea base · Fecha: no es una fecha válida/)).toBeTruthy();
  });
});

describe('CR-02 y CR-03: línea base', () => {
  it('la versión es obligatoria', async () => {
    showSchedule(scheduleClient().client, viewWith(schedule(tasks())));
    await userEvent.click(screen.getByRole('button', { name: 'Fijar línea base' }));
    expect(requiredFields(screen.getByRole('dialog'))).toEqual(['Versión']);
    expect(within(screen.getByRole('dialog')).getByText('Campo obligatorio')).toBeTruthy();
  });
});
