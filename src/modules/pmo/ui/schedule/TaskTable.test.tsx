// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { keyDate, schedule, task } from '../../schedule/test-fixtures';
import { taskToForm } from './task-form';
import type { Task } from '../../schedule/types';
import { scheduleClient, showSchedule, viewWith } from './schedule-test-utils';

import { requiredFields } from '../../../../renderer/test-utils';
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

const CONFIRM = '¿Está seguro de que desea eliminar la tarea?';
const addButton = () => screen.getAllByRole('button', { name: 'Agregar tarea' })[0] as HTMLElement;
/** La fila nueva en blanco de la tabla (la que se está escribiendo), o `null`. */
const entry = () => document.getElementById('fila-nueva');
/** Un campo de la fila nueva por su nombre («Actividad», «Duración», …). */
const field = (label: string) => screen.getByLabelText(new RegExp(`^${label} de la tarea nueva`));
const announcement = () => document.querySelector('[data-testid="cr-announce"]')?.textContent ?? '';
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
      'Duración',
      'Inicio planificado',
      'Fin planificado',
      'Responsable',
      'Dependencia',
      '% avance',
      'Fase',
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

  it('CR-01: «Agregar tarea» y «Agregar subtarea» solo debajo de la tabla', () => {
    showSchedule(scheduleClient().client, base());
    const table = screen.getByRole('table');
    for (const name of ['Agregar tarea', 'Agregar subtarea']) {
      const [only, ...rest] = screen.getAllByRole('button', { name });
      expect(rest).toHaveLength(0);
      expect(
        table.compareDocumentPosition(only as HTMLElement) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
  });

  it('CR-21: con 250 tareas, agregar una más no abre una fila nueva y dice el tope', async () => {
    const tasks = Array.from({ length: 250 }, (_, i) => task({ id: String(i + 1) }));
    showSchedule(scheduleClient().client, viewWith(schedule(tasks)));
    await userEvent.click(screen.getAllByRole('button', { name: 'Agregar tarea' })[0] as HTMLElement);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(entry()).toBeNull();
    expect(
      screen.getByText('El cronograma tiene 250 tareas, el tope. Elimine una para agregar otra.'),
    ).toBeTruthy();
  });

  it('CR-22: un fin planificado anterior al inicio planificado se rechaza con el mensaje en español junto al campo', async () => {
    const { client } = scheduleClient();
    showSchedule(client, base());
    const dialog = await openEditor('6');
    fireEvent.change(within(dialog).getByLabelText('Fin planificado'), { target: { value: '2027-02-01' } });
    const msg = 'Tarea 6 · Fin planificado: no puede ser anterior al inicio planificado.';
    const field = within(dialog).getByLabelText('Fin planificado');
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
    fireEvent.change(within(dialog).getByLabelText('Dependencia'), { target: { value: '9' } });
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
    expect(within(dialog).getByText(/% avance: escriba un número/)).toBeTruthy();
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

  it('CA-09: Agregar tarea no abre un diálogo: crea una fila en blanco en la tabla, con el ID siguiente y el foco en Actividad', async () => {
    showSchedule(scheduleClient().client, base());
    await userEvent.click(addButton());
    expect(screen.queryByRole('dialog')).toBeNull();
    const row = entry();
    expect(row).not.toBeNull();
    expect(within(row as HTMLElement).getByText('M-1')).toBeTruthy();
    expect(document.activeElement).toBe(field('Actividad'));
    expect(announcement()).toMatch(/Fila nueva en blanco.*tarea M-1, al final/);
  });

  it('CA-09: escribir solo la actividad basta; al salir de la fila la tarea queda al final con fase de la de arriba y 1 cambio', async () => {
    showSchedule(scheduleClient().client, base());
    await userEvent.click(addButton());
    await userEvent.type(field('Actividad'), 'Capacitación');
    // Salir de la fila (el foco pasa a otro control) la guarda.
    await userEvent.click(screen.getByRole('button', { name: 'Tabla' }));
    expect(entry()).toBeNull();
    const row = rowOf('M-1');
    expect(within(row).getByText('Capacitación')).toBeTruthy();
    // Hereda la fase de la fila de arriba (la tarea 9, fase 4).
    expect(within(row).getByText('4 · Ejecución')).toBeTruthy();
    expect(screen.getByText('4 tareas · tope 250')).toBeTruthy();
    expect(saveMessage()).toMatch(/1 cambio sin guardar/);
  });

  it('CR-01: la tarea nueva entra al final aunque haya otra activa, con la fase de la de arriba', async () => {
    showSchedule(scheduleClient().client, base());
    await userEvent.click(within(rowOf('6')).getByRole('button', { name: 'Editar tarea 6' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    await userEvent.click(addButton());
    const order = tableRows().map((r) => r.id);
    expect(order).toEqual(['fila-6', 'fila-8', 'fila-9', 'fila-nueva']);
    await userEvent.type(field('Actividad'), 'Al final');
    fireEvent.keyDown(field('Actividad'), { key: 'Enter', ctrlKey: true });
    // Con Ctrl+Enter queda la tarea y se abre otra fila en blanco debajo de ella.
    expect(tableRows().map((r) => r.id)).toEqual(['fila-6', 'fila-8', 'fila-9', 'fila-M-1', 'fila-nueva']);
    expect(within(rowOf('M-1')).getByText('4 · Ejecución')).toBeTruthy();
  });

  it('CA-09: sin tareas la fila nueva toma la fase 2', async () => {
    showSchedule(scheduleClient().client, viewWith(schedule([]), noReference));
    await userEvent.click(addButton());
    expect((field('Fase') as HTMLSelectElement).value).toBe('2');
  });

  it('CA-09: Enter recorre las celdas (actividad, duración, inicio, fin, responsable, predecesora, % avance) y en la última guarda y abre otra fila', async () => {
    showSchedule(scheduleClient().client, base());
    await userEvent.click(addButton());
    await userEvent.type(field('Actividad'), 'Puesta en marcha{Enter}');
    const labels = [
      'Duración',
      'Inicio planificado',
      'Fin planificado',
      'Responsable',
      'Dependencia',
      '% avance',
    ];
    for (const label of labels) {
      expect(document.activeElement, label).toBe(field(label));
      await userEvent.keyboard('{Enter}');
    }
    // Enter en «% avance» (la última celda): la tarea queda y hay una fila nueva con el foco en Actividad.
    expect(rowOf('M-1')).toBeTruthy();
    expect(within(entry() as HTMLElement).getByText('M-2')).toBeTruthy();
    expect(document.activeElement).toBe(field('Actividad'));
    expect(announcement()).toMatch(/Tarea M-1 agregada/);
  });

  it('CA-09: Tab recorre las mismas celdas y los datos escritos se guardan en la tarea', async () => {
    showSchedule(scheduleClient().client, base());
    await userEvent.click(addButton());
    await userEvent.type(field('Actividad'), 'Cableado');
    await userEvent.tab();
    await userEvent.keyboard('5');
    await userEvent.tab();
    fireEvent.change(field('Inicio planificado'), { target: { value: '2027-05-03' } });
    fireEvent.change(field('Fin planificado'), { target: { value: '2027-05-07' } });
    await userEvent.type(field('Responsable'), 'Compras');
    fireEvent.change(field('Dependencia'), { target: { value: '9' } });
    await userEvent.type(field('% avance'), '20');
    fireEvent.keyDown(field('% avance'), { key: 'Enter', ctrlKey: true });
    const row = rowOf('M-1');
    expect(within(row).getByText('Cableado')).toBeTruthy();
    expect(within(row).getByText('2027-05-03')).toBeTruthy();
    expect(within(row).getByText('2027-05-07')).toBeTruthy();
    expect(within(row).getByText('Compras')).toBeTruthy();
    expect(within(row).getByText('20 %')).toBeTruthy();
    expect(within(row).getByText('5')).toBeTruthy();
  });

  it('CA-09: Insertar abre una fila nueva; Escape la descarta', async () => {
    showSchedule(scheduleClient().client, base());
    const edit = within(rowOf('8')).getByRole('button', { name: 'Editar tarea 8' });
    edit.focus();
    await userEvent.keyboard('{Insert}');
    expect(tableRows().map((r) => r.id)).toEqual(['fila-6', 'fila-8', 'fila-9', 'fila-nueva']);
    expect(document.activeElement).toBe(field('Actividad'));
    await userEvent.keyboard('{Escape}');
    expect(entry()).toBeNull();
    expect(tableRows()).toHaveLength(3);
    expect(saveMessage()).toContain('Sin cambios');
  });

  it('CA-09: una fila en blanco que se deja sin escribir desaparece sin crear nada', async () => {
    showSchedule(scheduleClient().client, base());
    await userEvent.click(addButton());
    await userEvent.click(screen.getByRole('button', { name: 'Tabla' }));
    expect(entry()).toBeNull();
    expect(saveMessage()).toContain('Sin cambios');
  });

  it('CA-09: sin actividad no se crea: «Actividad: es obligatoria.» y la fila sigue; datos inválidos se dicen junto a la fila', async () => {
    showSchedule(scheduleClient().client, base());
    await userEvent.click(addButton());
    fireEvent.change(field('Inicio planificado'), { target: { value: '2027-05-10' } });
    fireEvent.change(field('Fin planificado'), { target: { value: '2027-05-01' } });
    fireEvent.keyDown(field('Inicio planificado'), { key: 'Enter', ctrlKey: true });
    const row = entry() as HTMLElement;
    expect(row).not.toBeNull();
    expect(field('Actividad').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText(/Actividad: es obligatoria/)).toBeTruthy();
    expect(screen.getByText(/Fin planificado: no puede ser anterior al inicio planificado/)).toBeTruthy();
    expect(field('Fin planificado').getAttribute('aria-invalid')).toBe('true');
    expect(tableRows().filter((r) => r.id.startsWith('fila-nueva') === false)).toHaveLength(3);
  });

  it('CA-09: la fila nueva no acepta letras en duración y % avance, ni números en el responsable', async () => {
    showSchedule(scheduleClient().client, base());
    await userEvent.click(addButton());
    await userEvent.type(field('Duración'), 'a5b');
    await userEvent.type(field('% avance'), 'x7');
    await userEvent.type(field('Responsable'), 'Ana3');
    expect((field('Duración') as HTMLInputElement).value).toBe('5');
    expect((field('% avance') as HTMLInputElement).value).toBe('7');
    expect((field('Responsable') as HTMLInputElement).value).toBe('Ana');
  });

  it('CA-09: el lápiz sigue abriendo la edición avanzada (hito, criterios, notas)', async () => {
    showSchedule(scheduleClient().client, base());
    await userEvent.click(screen.getByRole('button', { name: 'Editar tarea 9' }));
    const dialog = screen.getByRole('dialog', { name: 'Editar tarea 9' });
    expect(within(dialog).getByRole('radio', { name: 'Sí' })).toBeTruthy();
    expect(within(dialog).getByLabelText('Notas')).toBeTruthy();
  });

  it('CR-24: quitar un hito con dependiente y fecha clave ligada los nombra y pide confirmación; Cancelar no cambia nada', async () => {
    showSchedule(scheduleClient().client, base());
    const dialog = await openEditor('8');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Eliminar tarea 8' }));
    const confirm = screen.getByRole('dialog', { name: CONFIRM });
    expect(within(confirm).getByText(/Deja de ser hito del proyecto/)).toBeTruthy();
    expect(within(confirm).getByText(/Montaje de RTU/)).toBeTruthy();
    expect(within(confirm).getByText(/su «Dependencia» queda vacía/)).toBeTruthy();
    expect(within(confirm).getByText(/Aprobación del comité/)).toBeTruthy();
    expect(within(confirm).getByText(/queda sin actividad ligada/)).toBeTruthy();
    await userEvent.click(within(confirm).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog', { name: CONFIRM })).toBeNull();
    expect(tableRows()).toHaveLength(3);
    expect(screen.getByText('Sin cambios.')).toBeTruthy();
  });

  it('CR-24: al confirmar se quita la tarea, la dependencia queda vacía y 3 cambios en el borrador (tarea, dependiente y fecha clave)', async () => {
    showSchedule(scheduleClient().client, base());
    const dialog = await openEditor('8');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Eliminar tarea 8' }));
    const confirm = screen.getByRole('dialog', { name: CONFIRM });
    await userEvent.click(within(confirm).getByRole('button', { name: 'Eliminar tarea 8' }));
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
    await userEvent.click(within(dialog).getByRole('button', { name: 'Eliminar tarea 9' }));
    const confirm = screen.getByRole('dialog', { name: CONFIRM });
    expect(within(confirm).queryByText(/Deja de ser hito/)).toBeNull();
    expect(within(confirm).queryByText(/Dependencia|subtarea/)).toBeNull();
  });

  it('CA-16: cada fila lleva lápiz y papelera con nombre y title; la papelera pide la confirmación de siempre', async () => {
    showSchedule(scheduleClient().client, base());
    const edit = screen.getByRole('button', { name: 'Editar tarea 9' });
    expect(edit.getAttribute('title')).toBe('Editar tarea 9');
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar tarea 9' }));
    expect(screen.getByRole('dialog', { name: CONFIRM })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await userEvent.click(edit);
    expect(screen.getByRole('dialog', { name: 'Editar tarea 9' })).toBeTruthy();
  });

  it('CR-19: con hitos o % de referencia, la primera tarea pide confirmación y Cancelar no abre el editor', async () => {
    showSchedule(scheduleClient().client, viewWith(schedule([])));
    await userEvent.click(screen.getAllByRole('button', { name: 'Agregar tarea' })[0] as HTMLElement);
    const confirm = screen.getByRole('dialog', { name: '¿Agregar la primera tarea?' });
    expect(within(confirm).getByText(/se calcularán del cronograma/)).toBeTruthy();
    expect(within(confirm).getByText('4 hitos (H-01 a H-04) y 31 % de avance')).toBeTruthy();
    await userEvent.click(within(confirm).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await userEvent.click(screen.getAllByRole('button', { name: 'Agregar tarea' })[0] as HTMLElement);
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Agregar la primera tarea' })[0] as HTMLElement,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(within(entry() as HTMLElement).getByText('M-1')).toBeTruthy();
    expect(document.activeElement).toBe(field('Actividad'));
  });

  it('CR-19: sin valores de referencia la primera tarea abre el editor sin confirmar', async () => {
    showSchedule(scheduleClient().client, viewWith(schedule([]), noReference));
    await userEvent.click(addButton());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(entry()).not.toBeNull();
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
    expect(await screen.findByText(/La app se cerró mientras editaba/)).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Seguir editando' }));
    expect((screen.getByLabelText('% avance') as HTMLInputElement).value).toBe('45');
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByText(/La app se cerró mientras editaba/)).toBeNull();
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

describe('CR-02 y CR-03: el cronograma marca lo obligatorio', () => {
  it('la fila nueva marca la actividad y el editor marca ID y actividad', async () => {
    showSchedule(scheduleClient().client, base());
    await userEvent.click(addButton());
    expect(requiredFields(screen.getByRole('table'))).toEqual(['Actividad de la tarea nueva']);
    expect(screen.getByText('Campo obligatorio')).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    await openEditor('6');
    expect(requiredFields(screen.getByRole('dialog'))).toEqual(['ID', 'Actividad']);
  });
});
