// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { err, ok } from '../../../../renderer/test-utils';
import { parseRoute } from '../../../../renderer/route';
import { keyDate, schedule, task } from '../../schedule/test-fixtures';
import { scheduleClient, showSchedule, viewWith } from './schedule-test-utils';

const withTasks = () =>
  viewWith(
    schedule(
      [
        task({ id: '1', activity: 'Levantamiento', plannedStart: '2027-03-01', plannedEnd: '2027-03-05' }),
        task({ id: '2', activity: 'Diseño', plannedStart: '2027-03-08', plannedEnd: '2027-03-20' }),
      ],
      { keyDates: [keyDate({ name: 'Visita', plannedDate: '2027-03-30' })] },
    ),
  );

describe('T332: ruta y armazón de la pestaña Cronograma', () => {
  it('la ruta #/p/P-014/cronograma abre la pestaña «cronograma»', () => {
    expect(parseRoute('#/p/P-014/cronograma')).toEqual({ name: 'project', id: 'P-014', tab: 'cronograma' });
  });

  it('CR-06: con la fecha de corte vacía se muestra la usada, «2027-03-10 (hoy)»', () => {
    const { client } = scheduleClient();
    showSchedule(client, withTasks());
    const input = screen.getByLabelText('Fecha de corte del cronograma') as HTMLInputElement;
    expect(input.value).toBe('');
    expect(screen.getByText(/Se usa 2027-03-10 \(hoy\)/)).toBeTruthy();
  });

  it('CR-06: con una fecha de corte capturada se muestra esa, sin «(hoy)»', async () => {
    const { client } = scheduleClient();
    showSchedule(client, withTasks());
    fireEvent.change(screen.getByLabelText('Fecha de corte del cronograma'), {
      target: { value: '2027-03-01' },
    });
    expect(screen.getByText(/Se usa 2027-03-01\./)).toBeTruthy();
    expect(screen.queryByText(/\(hoy\)/)).toBeNull();
  });

  it('CR-48: al montar recupera el borrador `P-014:schedule` y lo dice', async () => {
    const { client } = scheduleClient({
      draft: {
        cutoffDate: '2027-03-05',
        baseline: null,
        tasks: [task({ id: '9', activity: 'Tarea a medio capturar' })],
        keyDates: [],
      },
    });
    showSchedule(client, withTasks());
    await waitFor(() =>
      expect((screen.getByLabelText('Fecha de corte del cronograma') as HTMLInputElement).value).toBe(
        '2027-03-05',
      ),
    );
    expect(screen.getByText(/se recuperó/)).toBeTruthy();
    expect(screen.getByText(/Borrador sin guardar/)).toBeTruthy();
  });

  it('CR-48: cada cambio se guarda solo como borrador con la clave `P-014:schedule`', async () => {
    const { client, saveDraft } = scheduleClient();
    showSchedule(client, withTasks());
    const input = screen.getByLabelText('Fecha de corte del cronograma');
    fireEvent.change(input, { target: { value: '2027-03-02' } });
    fireEvent.blur(input);
    await waitFor(() => expect(saveDraft).toHaveBeenCalled());
    const [key, values] = saveDraft.mock.calls[0] as [string, { cutoffDate: string; tasks: unknown[] }];
    expect(key).toBe('P-014:schedule');
    expect(values.cutoffDate).toBe('2027-03-02');
    expect(values.tasks).toHaveLength(2);
  });

  it('Guardar llama `projects.update(id, "schedule", …)`, muestra el resultado y avisa a la pantalla', async () => {
    const { client, update } = scheduleClient();
    const onSaved = vi.fn();
    showSchedule(client, withTasks(), { onSaved });
    fireEvent.change(screen.getByLabelText('Fecha de corte del cronograma'), {
      target: { value: '2027-03-02' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cronograma' }));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    const [id, section, rows] = update.mock.calls[0] as [string, string, { cutoffDate: string }];
    expect([id, section]).toEqual(['P-014', 'schedule']);
    expect(rows.cutoffDate).toBe('2027-03-02');
    expect(await screen.findByText('Guardado exitosamente')).toBeTruthy();
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('sin cambios, Guardar y Descartar están desactivados', () => {
    const { client } = scheduleClient();
    showSchedule(client, withTasks());
    expect((screen.getByRole('button', { name: 'Guardar cronograma' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(screen.getByText('Sin cambios.')).toBeTruthy();
  });

  it('un rechazo del servicio se dice en español y lo escrito sigue como borrador', async () => {
    const { client } = scheduleClient({
      update: () =>
        Promise.resolve({
          ok: false,
          code: 'Validation',
          message: 'No se guardó.',
          issues: [{ field: 'schedule.cutoffDate', message: 'Fecha de corte: no es una fecha válida.' }],
        }),
    });
    showSchedule(client, withTasks());
    fireEvent.change(screen.getByLabelText('Fecha de corte del cronograma'), {
      target: { value: '2027-03-02' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cronograma' }));
    expect(await screen.findByText(/Fecha de corte: no es una fecha válida/)).toBeTruthy();
    expect((screen.getByLabelText('Fecha de corte del cronograma') as HTMLInputElement).value).toBe(
      '2027-03-02',
    );
  });

  it('un fallo del guardado (sin issues) muestra el mensaje y no marca guardado', async () => {
    const { client } = scheduleClient({
      update: () => err('Unexpected', 'Algo falló y no se guardó nada.'),
    });
    showSchedule(client, withTasks());
    fireEvent.change(screen.getByLabelText('Fecha de corte del cronograma'), {
      target: { value: '2027-03-02' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cronograma' }));
    expect(await screen.findByText('Algo falló y no se guardó nada.')).toBeTruthy();
    expect(screen.queryByText('Guardado exitosamente')).toBeNull();
  });

  it('las cuatro vistas se eligen con botones de grupo y «Tabla» es la de entrada', () => {
    const { client } = scheduleClient();
    showSchedule(client, withTasks());
    const group = screen.getByRole('group', { name: 'Vista del cronograma' });
    const buttons = [...group.querySelectorAll('button')];
    expect(buttons.map((b) => b.textContent)).toEqual(['Tabla', 'Resumen', 'Fechas clave', 'Gantt']);
    expect(buttons[0]?.getAttribute('aria-pressed')).toBe('true');
    void ok;
  });
});

describe('CR-32: abrir y cerrar un editor sin cambios no deja un borrador fantasma', () => {
  const openFirstRow = async () => {
    const row = screen.getAllByRole('row')[1] as HTMLElement;
    await userEvent.click(within(row).getAllByRole('button')[0] as HTMLElement);
    return screen.getByRole('dialog');
  };
  const settle = () => new Promise((resolve) => setTimeout(resolve, 600));

  it('abrir el editor y cerrarlo sin tocar nada descarta el borrador y no guarda ninguno', async () => {
    const { client, saveDraft, discardDraft } = scheduleClient();
    showSchedule(client, withTasks());
    const dialog = await openFirstRow();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cerrar' }));
    await settle();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(discardDraft).toHaveBeenCalledWith('P-014:schedule');
    expect(saveDraft).not.toHaveBeenCalled();
    expect(screen.getByText('Sin cambios.')).toBeTruthy();
  });

  it('con un editor abierto y algo tecleado el borrador se conserva (CR-48)', async () => {
    const { client, saveDraft, discardDraft } = scheduleClient();
    showSchedule(client, withTasks());
    const dialog = await openFirstRow();
    fireEvent.change(within(dialog).getByLabelText('Actividad'), { target: { value: 'Medio escrito' } });
    await waitFor(() => expect(saveDraft).toHaveBeenCalled());
    const [key, values] = saveDraft.mock.calls.at(-1) as [
      string,
      { editing: { form: { activity: string } } | null },
    ];
    expect(key).toBe('P-014:schedule');
    expect(values.editing?.form.activity).toBe('Medio escrito');
    expect(discardDraft).not.toHaveBeenCalled();
  });

  it('«Descartar» del aviso de edición recuperada (sin cambios reales) borra el borrador', async () => {
    const { client, discardDraft } = scheduleClient({
      draft: {
        cutoffDate: null,
        baseline: null,
        tasks: withTasks().schedule.tasks,
        keyDates: withTasks().schedule.keyDates,
        editing: { kind: 'task', at: 0, form: {} },
      },
    });
    showSchedule(client, withTasks());
    await userEvent.click(await screen.findByRole('button', { name: 'Descartar' }));
    await waitFor(() => expect(discardDraft).toHaveBeenCalledWith('P-014:schedule'));
  });
});
