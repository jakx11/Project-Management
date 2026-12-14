// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { keyDate, schedule, task } from '../../schedule/test-fixtures';
import { taskToForm } from './task-form';
import type { Task } from '../../schedule/types';
import { scheduleClient, showSchedule, viewWith } from './schedule-test-utils';

const six = (): Task[] => [
  task({
    id: '6',
    activity: 'Compras de RTU',
    owner: 'Compras',
    plannedStart: '2027-03-01',
    plannedEnd: '2027-03-31',
  }),
  task({
    id: '8',
    phase: 4,
    activity: 'Pruebas FAT de RTU',
    owner: 'Proveedor',
    isMilestone: true,
    dependsOn: '6',
    plannedStart: '2027-03-15',
    plannedEnd: '2027-03-18',
  }),
  task({
    id: '9',
    phase: 4,
    activity: 'Montaje de RTU',
    dependsOn: '8',
    plannedStart: '2027-04-01',
    plannedEnd: '2027-04-20',
  }),
];

const base = () =>
  viewWith(schedule(six(), { keyDates: [keyDate({ name: 'Aprobación del comité', linkedTaskId: '8' })] }));

const noReference = { milestones: [], general: { ...viewWith().general, scheduleProgressPct: null } };

const saveMessage = () => document.querySelector('.savebar .msg')?.textContent ?? '';
const tableRows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1);
const rowOf = (id: string) => tableRows().find((r) => within(r).queryAllByText(id).length > 0) as HTMLElement;

async function openEditor(id: string) {
  const row = rowOf(id);
  await userEvent.click(within(row).getAllByRole('button')[0] as HTMLElement);
  return screen.getByRole('dialog');
}

describe('T333: tabla de tareas y editor de fila', () => {
  it('la tabla es de solo lectura: ID, actividad, fase, depende de, fechas, % y estado con texto', () => {
    showSchedule(scheduleClient().client, base());
    const headers = within(screen.getByRole('table'))
      .getAllByRole('columnheader')
      .map((h) => h.textContent);
    expect(headers).toEqual([
      'ID',
      'Actividad',
      'Fase',
      'Depende de',
      'Inicio plan',
      'Fin plan',
      '% avance',
      'Estado',
      'Acciones',
    ]);
    expect(tableRows()).toHaveLength(3);
    expect(within(rowOf('8')).getByText('4 · Ejecución')).toBeTruthy();
    expect(within(rowOf('8')).getByText('Hito')).toBeTruthy();
    // Cronograma 2027-03-10: la tarea 6 empezó el 03-01 sin avance → En riesgo, con texto.
    expect(within(rowOf('6')).getByText('En riesgo')).toBeTruthy();
    expect(screen.getByText('3 tareas · tope 250')).toBeTruthy();
  });

  it('CA-15: «+ Agregar tarea» arriba y debajo de la última fila', () => {
    showSchedule(scheduleClient().client, base());
    expect(screen.getAllByRole('button', { name: 'Agregar tarea' })).toHaveLength(2);
  });

  it('CR-21: con 250 tareas, agregar una más no abre el editor y dice el tope', async () => {
    const tasks = Array.from({ length: 250 }, (_, i) => task({ id: String(i + 1) }));
    showSchedule(scheduleClient().client, viewWith(schedule(tasks)));
    await userEvent.click(screen.getAllByRole('button', { name: 'Agregar tarea' })[0] as HTMLElement);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.getByText('El cronograma tiene 250 tareas, el tope. Para agregar otra, quita una.'),
    ).toBeTruthy();
  });

  it('CR-22: un fin plan anterior al inicio plan se rechaza con el mensaje en español junto al campo', async () => {
    const { client } = scheduleClient();
    showSchedule(client, base());
    const dialog = await openEditor('6');
    fireEvent.change(within(dialog).getByLabelText('Fin plan'), { target: { value: '2027-02-01' } });
    const msg = 'Tarea 6 · Fin plan: no puede ser anterior al inicio plan.';
    const field = within(dialog).getByLabelText('Fin plan');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(within(dialog).getByText(msg)).toBeTruthy();
    expect(field.getAttribute('aria-describedby')).toBe(within(dialog).getByText(msg).id);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Aplicar a la tarea 6' }));
    // No se aplicó: el diálogo sigue abierto y el borrador no cambió.
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('Sin cambios.')).toBeTruthy();
  });

  it('CR-22: duración con decimales, % fuera de rango, ID repetido y ciclo, cada uno en su campo', async () => {
    showSchedule(scheduleClient().client, base());
    const dialog = await openEditor('6');
    fireEvent.change(within(dialog).getByLabelText('Duración'), { target: { value: '2,5' } });
    fireEvent.change(within(dialog).getByLabelText('% avance'), { target: { value: '120' } });
    fireEvent.change(within(dialog).getByLabelText('ID'), { target: { value: '8' } });
    fireEvent.change(within(dialog).getByLabelText('Depende de'), { target: { value: '9' } });
    expect(within(dialog).getByText(/Duración: debe ser un número entero de días/)).toBeTruthy();
    expect(within(dialog).getByText(/% avance: va de 0 a 100/)).toBeTruthy();
    expect(within(dialog).getByText(/el ID 8 ya está en otra tarea/)).toBeTruthy();
    fireEvent.change(within(dialog).getByLabelText('ID'), { target: { value: '6' } });
    expect(within(dialog).getByText(/forma un ciclo \(6 → 9 → 8 → 6\)/)).toBeTruthy();
  });

  it('un valor que no es número se dice en español y no rompe el editor', async () => {
    showSchedule(scheduleClient().client, base());
    const dialog = await openEditor('6');
    fireEvent.change(within(dialog).getByLabelText('% avance'), { target: { value: '.' } });
    expect(within(dialog).getByText(/% avance: escribe un número/)).toBeTruthy();
  });

  it('CR-25: Responsable ofrece los 17 sugeridos y acepta otro texto', async () => {
    showSchedule(scheduleClient().client, base());
    const dialog = await openEditor('6');
    const owner = within(dialog).getByLabelText('Responsable');
    const list = document.getElementById(owner.getAttribute('list') ?? '');
    expect(list?.querySelectorAll('option')).toHaveLength(17);
    fireEvent.change(owner, { target: { value: 'Contratista externo' } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Aplicar a la tarea 6' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(within(screen.getByRole('table')).getByText(/Contratista externo/)).toBeTruthy();
    expect(saveMessage()).toContain('1 cambio sin guardar');
  });

  it('Agregar propone el siguiente ID, Hito es No y el criterio solo sale en un hito', async () => {
    showSchedule(scheduleClient().client, base());
    await userEvent.click(screen.getAllByRole('button', { name: 'Agregar tarea' })[0] as HTMLElement);
    const dialog = screen.getByRole('dialog', { name: 'Agregar tarea' });
    expect((within(dialog).getByLabelText('ID') as HTMLInputElement).value).toBe('10');
    expect((within(dialog).getByRole('radio', { name: 'No' }) as HTMLInputElement).checked).toBe(true);
    expect(within(dialog).queryByLabelText('Criterio de aceptación')).toBeNull();
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Sí' }));
    expect(within(dialog).getByLabelText('Criterio de aceptación')).toBeTruthy();
    fireEvent.change(within(dialog).getByLabelText('Actividad'), { target: { value: 'Capacitación' } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Agregar tarea 10' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(rowOf('10')).toBeTruthy();
    expect(screen.getByText('4 tareas · tope 250')).toBeTruthy();
  });

  it('una tarea sin actividad no se agrega: «Actividad: es obligatoria.»', async () => {
    showSchedule(scheduleClient().client, base());
    await userEvent.click(screen.getAllByRole('button', { name: 'Agregar tarea' })[0] as HTMLElement);
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Agregar tarea 10' }));
    expect(within(dialog).getByText(/Actividad: es obligatoria/)).toBeTruthy();
    expect(tableRows()).toHaveLength(3);
  });

  it('CR-24: quitar un hito con dependiente y fecha clave ligada los nombra y pide confirmación; Cancelar no cambia nada', async () => {
    showSchedule(scheduleClient().client, base());
    const dialog = await openEditor('8');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Quitar tarea 8' }));
    const confirm = screen.getByRole('dialog', { name: '¿Quitar la tarea 8?' });
    expect(within(confirm).getByText(/Deja de ser hito del proyecto/)).toBeTruthy();
    expect(within(confirm).getByText(/Montaje de RTU/)).toBeTruthy();
    expect(within(confirm).getByText(/su «Depende de» queda vacío/)).toBeTruthy();
    expect(within(confirm).getByText(/Aprobación del comité/)).toBeTruthy();
    expect(within(confirm).getByText(/queda sin actividad ligada/)).toBeTruthy();
    await userEvent.click(within(confirm).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog', { name: '¿Quitar la tarea 8?' })).toBeNull();
    expect(tableRows()).toHaveLength(3);
    expect(screen.getByText('Sin cambios.')).toBeTruthy();
  });

  it('CR-24: al confirmar se quita la tarea, la dependencia queda vacía y 3 cambios en el borrador (tarea, dependiente y fecha clave)', async () => {
    showSchedule(scheduleClient().client, base());
    const dialog = await openEditor('8');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Quitar tarea 8' }));
    const confirm = screen.getByRole('dialog', { name: '¿Quitar la tarea 8?' });
    await userEvent.click(within(confirm).getByRole('button', { name: 'Quitar tarea 8' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(tableRows()).toHaveLength(2);
    expect(within(rowOf('9')).getByRole('img', { name: 'Sin dependencia' })).toBeTruthy();
    // El prefijo («Borrador sin guardar» o «Borrador guardado HH:MM») depende de si ya corrió el autoguardado
    // (400 ms): se afirma lo que no depende del reloj.
    expect(saveMessage()).toMatch(/^Borrador (sin guardar|guardado \d{2}:\d{2}) · 3 cambios sin guardar/);
  });

  it('quitar una tarea sin dependientes ni ligas pide confirmación corta sin lista de efectos', async () => {
    showSchedule(scheduleClient().client, base());
    const dialog = await openEditor('9');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Quitar tarea 9' }));
    const confirm = screen.getByRole('dialog', { name: '¿Quitar la tarea 9?' });
    expect(within(confirm).queryByText(/Deja de ser hito/)).toBeNull();
    expect(within(confirm).queryByText(/Depende de ella/)).toBeNull();
  });

  it('CA-16: cada fila lleva lápiz y papelera con nombre y title; la papelera pide la confirmación de siempre', async () => {
    showSchedule(scheduleClient().client, base());
    const edit = screen.getByRole('button', { name: 'Editar tarea 9' });
    expect(edit.getAttribute('title')).toBe('Editar tarea 9');
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar tarea 9' }));
    expect(screen.getByRole('dialog', { name: '¿Quitar la tarea 9?' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await userEvent.click(edit);
    expect(screen.getByRole('dialog', { name: 'Editar tarea 9' })).toBeTruthy();
  });

  it('CR-19: con hitos o % de referencia, la primera tarea pide confirmación y Cancelar no abre el editor', async () => {
    showSchedule(scheduleClient().client, viewWith(schedule([])));
    await userEvent.click(screen.getAllByRole('button', { name: 'Agregar tarea' })[0] as HTMLElement);
    const confirm = screen.getByRole('dialog', { name: '¿Agregar la primera tarea?' });
    expect(within(confirm).getByText(/pasarán a calcularse del cronograma/)).toBeTruthy();
    expect(within(confirm).getByText('4 hitos (H-01 a H-04) y 31 % de avance')).toBeTruthy();
    await userEvent.click(within(confirm).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await userEvent.click(screen.getAllByRole('button', { name: 'Agregar tarea' })[0] as HTMLElement);
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Agregar la primera tarea' })[0] as HTMLElement,
    );
    expect(screen.getByRole('dialog', { name: 'Agregar tarea' })).toBeTruthy();
    expect((screen.getByLabelText('ID') as HTMLInputElement).value).toBe('1');
  });

  it('CR-19: sin valores de referencia la primera tarea abre el editor sin confirmar', async () => {
    showSchedule(scheduleClient().client, viewWith(schedule([]), noReference));
    await userEvent.click(screen.getAllByRole('button', { name: 'Agregar tarea' })[0] as HTMLElement);
    expect(screen.getByRole('dialog', { name: 'Agregar tarea' })).toBeTruthy();
  });

  it('sin tareas, la tabla dice cómo empezar y deja agregar', () => {
    showSchedule(scheduleClient().client, viewWith(schedule([]), noReference));
    expect(screen.getByText(/Sin tareas todavía/)).toBeTruthy();
    expect(screen.getByText('0 tareas · tope 250')).toBeTruthy();
  });

  it('el estado en vivo del editor usa la fecha de corte del cronograma', async () => {
    showSchedule(scheduleClient().client, base());
    const dialog = await openEditor('6');
    expect(within(dialog).getByText(/Con la fecha de corte 2027-03-10:/)).toBeTruthy();
    expect(within(dialog).getByText(/peso 1 · avance efectivo 0 %/)).toBeTruthy();
  });

  it('CR-48: lo escrito en el editor va al borrador con la fila abierta', async () => {
    const { client, saveDraft } = scheduleClient();
    showSchedule(client, base());
    const dialog = await openEditor('6');
    const pct = within(dialog).getByLabelText('% avance');
    fireEvent.change(pct, { target: { value: '45' } });
    fireEvent.blur(pct);
    await waitFor(() => expect(saveDraft).toHaveBeenCalled());
    const values = saveDraft.mock.calls.at(-1)?.[1] as {
      editing: { kind: string; at: number; form: { progressPct: string } };
    };
    expect(values.editing).toMatchObject({ kind: 'task', at: 0, form: { progressPct: '45' } });
  });

  it('CR-48: tras un cierre inesperado ofrece seguir editando la fila con lo que se escribió, o descartarla', async () => {
    const draft = {
      cutoffDate: null,
      baseline: null,
      tasks: six(),
      keyDates: [],
      editing: {
        kind: 'task',
        at: 0,
        form: { ...taskToForm(six()[0] as Task), progressPct: '45' },
      },
    };
    showSchedule(scheduleClient({ draft }).client, base());
    expect(await screen.findByText(/La app se cerró mientras editabas/)).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Seguir editando' }));
    expect((screen.getByLabelText('% avance') as HTMLInputElement).value).toBe('45');
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByText(/La app se cerró mientras editabas/)).toBeNull();
  });

  it('cambiar el ID de una tarea mueve con él las dependencias y las fechas clave que apuntaban a ella', async () => {
    showSchedule(scheduleClient().client, base());
    const dialog = await openEditor('8');
    fireEvent.change(within(dialog).getByLabelText('ID'), { target: { value: '80' } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Aplicar a la tarea 8' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(within(rowOf('9')).getByText('80')).toBeTruthy();
    expect(saveMessage()).not.toContain('Sin cambios');
  });
});
