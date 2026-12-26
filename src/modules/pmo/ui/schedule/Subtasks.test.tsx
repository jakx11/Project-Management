// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { schedule, task } from '../../schedule/test-fixtures';
import type { ScheduleData, Task } from '../../schedule/types';
import { scheduleClient, showSchedule, viewWith } from './schedule-test-utils';

// Subtareas, borrar y deshacer en la pantalla (spec cambios-2-3, CR-02 a CR-05 y CR-08 a CR-10). Datos inventados.

afterEach(cleanup);

const CONFIRM = '¿Está seguro de que desea eliminar la tarea?';
const PICK = '¿A qué tarea desea agregar la subtarea?';
const macro = (): Task[] => [
  task({ id: 'M-1', activity: 'Inicio' }),
  task({
    id: 'M-5',
    activity: 'Puesta en marcha',
    plannedStart: '2027-03-01',
    plannedEnd: '2027-03-05',
    progressPct: 40,
  }),
];
const open = (tasks: Task[] = macro()) => {
  const api = scheduleClient();
  showSchedule(api.client, viewWith(schedule(tasks)));
  return api;
};
const rowIds = () => [...document.querySelectorAll('tr[id^="fila-"]')].map((r) => r.id.slice(5));
const row = (id: string) => within(document.getElementById(`fila-${id}`) as HTMLElement);
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
/** Escribe la actividad en la fila nueva y la guarda saliendo de ella. */
const write = async (activity: string) => {
  await userEvent.type(screen.getByLabelText('Actividad de la tarea nueva'), activity);
  await userEvent.click(screen.getByRole('button', { name: 'Tabla' }));
};
/** Marca la tarea como activa (pulsar su fila). */
const select = (id: string) => userEvent.click(row(id).getByText(id));
const saved = async (api: ReturnType<typeof scheduleClient>) => {
  await click('Guardar cronograma');
  return (api.update.mock.calls.at(-1)?.[2] as ScheduleData).tasks;
};

describe('subtareas', () => {
  it('CR-02: dos veces sobre M-5 crea M-5.1 y M-5.2; sobre M-5.1, M-5.1.1', async () => {
    open();
    await select('M-5');
    expect(document.getElementById('fila-M-5')?.getAttribute('aria-current')).toBe('true');
    await click('Agregar subtarea');
    await write('Uno');
    await click('Agregar subtarea');
    await write('Dos');
    expect(rowIds()).toEqual(['M-1', 'M-5', 'M-5.1', 'M-5.2']);
    await select('M-5.1');
    await click('Agregar subtarea');
    await write('Tres');
    expect(rowIds()).toEqual(['M-1', 'M-5', 'M-5.1', 'M-5.1.1', 'M-5.2']);
  });

  it('CR-03: sin tarea activa pregunta a cuál', async () => {
    open();
    await click('Agregar subtarea');
    const dialog = screen.getByRole('dialog', { name: PICK });
    const add = within(dialog).getByRole('button', { name: 'Agregar subtarea' });
    expect((add as HTMLButtonElement).disabled).toBe(true);
    await userEvent.selectOptions(within(dialog).getByLabelText('Tarea'), 'M-1');
    await userEvent.click(add);
    await write('Uno');
    expect(rowIds()).toEqual(['M-1', 'M-1.1', 'M-5']);
  });

  it('CR-04: en una tarea de décimo nivel se explica por qué no se puede', async () => {
    open(Array.from({ length: 10 }, (_, i) => task({ id: `1${'.1'.repeat(i)}` })));
    await select(`1${'.1'.repeat(9)}`);
    await click('Agregar subtarea');
    expect(screen.getByText(/está en el décimo nivel, el último que admite la app/)).toBeTruthy();
    expect(document.getElementById('fila-nueva')).toBeNull();
  });

  it('CR-06 y CR-09b: la tarea con subtareas no se edita; al borrar la última conserva sus valores', async () => {
    const api = open();
    await select('M-5');
    await click('Agregar subtarea');
    await write('Uno');
    await click('Editar tarea M-5');
    const editor = screen.getByRole('dialog', { name: 'Editar tarea M-5' });
    for (const label of [
      'Duración',
      '% avance',
      'Inicio planificado',
      'Fin planificado',
      'Inicio real',
      'Fin real',
    ])
      expect((within(editor).getByLabelText(label) as HTMLInputElement).disabled, label).toBe(true);
    expect((within(editor).getByLabelText('Actividad') as HTMLInputElement).disabled).toBe(false);
    await userEvent.click(within(editor).getByRole('button', { name: 'Cerrar' }));
    await click('Eliminar tarea M-5.1');
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Eliminar tarea M-5.1' }),
    );
    await click('Editar tarea M-5');
    expect((screen.getByLabelText('Inicio planificado') as HTMLInputElement).disabled).toBe(false);
    await click('Cerrar');
    const tasks = await saved(api);
    expect(tasks[1]).toMatchObject({ id: 'M-5', plannedStart: '2027-03-01', progressPct: 40 });
  });
});

describe('borrar y deshacer', () => {
  const branch = () => [
    ...macro(),
    task({ id: 'M-5.1', dependsOn: 'M-1' }),
    task({ id: 'M-5.2' }),
    task({ id: 'M-5.2.1' }),
  ];
  const remove = async (id: string) => {
    await click(`Eliminar tarea ${id}`);
    return screen.getByRole('dialog', { name: CONFIRM });
  };

  it('CR-08: dice cuántas subtareas se van y cancelar no borra nada', async () => {
    open(branch());
    const dialog = await remove('M-5');
    expect(within(dialog).getByText('También se eliminarán sus 3 subtareas.')).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(rowIds()).toHaveLength(5);
    expect(screen.getByText('Sin cambios.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Deshacer' })).toBeNull();
  });

  it('CR-09: «Deshacer» deja el cronograma idéntico', async () => {
    open(branch());
    const dialog = await remove('M-5');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Eliminar tarea M-5' }));
    expect(rowIds()).toEqual(['M-1']);
    expect(screen.getByText('Tarea eliminada')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Deshacer' }));
    await click('Deshacer');
    expect(rowIds()).toEqual(['M-1', 'M-5', 'M-5.1', 'M-5.2', 'M-5.2.1']);
    expect(screen.getByText('Sin cambios.')).toBeTruthy();
    expect(screen.queryByText('Tarea eliminada')).toBeNull();
  });

  it('CR-10: borrar M-5.1 conserva M-5 y M-5.2', async () => {
    open(branch());
    const dialog = await remove('M-5.1');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Eliminar tarea M-5.1' }));
    expect(rowIds()).toEqual(['M-1', 'M-5', 'M-5.2', 'M-5.2.1']);
  });

  it('«Deshacer» desaparece con el siguiente cambio', async () => {
    open(branch());
    const dialog = await remove('M-1');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Eliminar tarea M-1' }));
    await click('Agregar tarea');
    await write('Otra');
    expect(screen.queryByRole('button', { name: 'Deshacer' })).toBeNull();
  });
});
