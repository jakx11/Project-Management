// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { err } from '../../../../renderer/test-utils';
import { keyDate, schedule, task } from '../../schedule/test-fixtures';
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

describe('revisión de cierre', () => {
  const removeM1 = async () => {
    await click('Eliminar tarea M-1');
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Eliminar tarea M-1' }),
    );
    expect(screen.getByRole('button', { name: 'Deshacer' })).toBeTruthy();
  };
  const undoButton = () => screen.queryByRole('button', { name: 'Deshacer' });

  it('«Deshacer» desaparece al guardar', async () => {
    const api = open();
    await removeM1();
    await saved(api);
    expect(undoButton()).toBeNull();
  });

  it('«Deshacer» desaparece al descartar', async () => {
    open();
    await removeM1();
    await click('Descartar cambios');
    expect(undoButton()).toBeNull();
    expect(rowIds()).toEqual(['M-1', 'M-5']);
  });

  it('CR-09: «Deshacer» devuelve el enlace de la fecha clave', async () => {
    const api = scheduleClient();
    showSchedule(
      api.client,
      viewWith(
        schedule(macro(), {
          keyDates: [keyDate({ name: 'Arranque', plannedDate: '2027-03-12', linkedTaskId: 'M-1' })],
        }),
      ),
    );
    await removeM1();
    await click('Deshacer');
    await click('Agregar tarea');
    await write('Otra');
    await click('Guardar cronograma');
    expect((api.update.mock.calls.at(-1)?.[2] as ScheduleData).keyDates[0]?.linkedTaskId).toBe('M-1');
  });

  it('CR-04: desde el noveno nivel sí se crea el décimo', async () => {
    open(Array.from({ length: 9 }, (_, i) => task({ id: `1${'.1'.repeat(i)}` })));
    await select(`1${'.1'.repeat(8)}`);
    await click('Agregar subtarea');
    await write('Décima');
    expect(rowIds()).toContain(`1${'.1'.repeat(9)}`);
  });

  it('Enter en una subtarea sigue con su hermana', async () => {
    open();
    await select('M-5');
    await click('Agregar subtarea');
    await userEvent.type(
      screen.getByLabelText('Actividad de la tarea nueva'),
      'Uno{Control>}{Enter}{/Control}',
    );
    await write('Dos');
    expect(rowIds()).toEqual(['M-1', 'M-5', 'M-5.1', 'M-5.2']);
  });

  it('con 250 tareas, «Agregar subtarea» dice el tope y no abre nada', async () => {
    open(Array.from({ length: 250 }, (_, i) => task({ id: String(i + 1) })));
    await select('1');
    await click('Agregar subtarea');
    expect(screen.getByText(/250 tareas, el tope/)).toBeTruthy();
    expect(document.getElementById('fila-nueva')).toBeNull();
  }, 30_000);

  const rename = async (from: string, to: string) => {
    await click(`Editar tarea ${from}`);
    const editor = within(screen.getByRole('dialog'));
    const field = editor.getByLabelText('ID');
    await userEvent.clear(field);
    await userEvent.type(field, to);
    await userEvent.tab();
  };

  it('renombrar una rama no puede chocar con otra tarea', async () => {
    open([task({ id: 'M-1' }), task({ id: 'M-1.1' }), task({ id: 'X.1' })]);
    await rename('M-1', 'X');
    expect(screen.getByText(/el ID X\.1 ya está en otra tarea/)).toBeTruthy();
  });

  it('renombrar una rama no puede pasar del décimo nivel', async () => {
    open([...Array.from({ length: 10 }, (_, i) => task({ id: `1${'.1'.repeat(i)}` })), task({ id: '2' })]);
    await rename('1', '2.1');
    expect(screen.getByText(/pasarían del décimo nivel/)).toBeTruthy();
  });

  it('el resumen cuenta solo las tareas sin subtareas', async () => {
    open([task({ id: 'M-1' }), task({ id: 'M-1.1' })]);
    await click('Resumen');
    expect(document.querySelector('li.total .n')?.textContent).toBe('1');
  });

  const indented = () => [task({ id: 'M-1', activity: 'Madre' }), task({ id: 'M-1.1', activity: 'Hija' })];
  const dated = () => indented().map((t) => ({ ...t, plannedStart: '2027-03-01', plannedEnd: '2027-03-05' }));
  const left = (el: Element | null | undefined) => (el as HTMLElement).style.paddingLeft;

  it('la subtarea sale sangrada en la tabla, en el Gantt y en la impresión', async () => {
    open(dated());
    expect(left(row('M-1.1').getByText('Hija').closest('td'))).not.toBe('');
    expect(left(row('M-1').getByText('Madre').closest('td'))).toBe('');
    const printed = () =>
      [...document.querySelectorAll('td')].filter((td) => td.textContent === 'Hija' && td.style.paddingLeft);
    expect(printed().some((td) => left(td).endsWith('mm'))).toBe(true);
    await click('Gantt');
    const names = [...document.querySelectorAll('.cr-grow .nm')] as HTMLElement[];
    expect(left(names.find((n) => n.textContent?.includes('Hija')))).not.toBe('');
    expect(left(names.find((n) => n.textContent?.includes('Madre')))).toBe('');
  });
});

describe('revisión de cierre, segunda vuelta', () => {
  it('al abrir, los datos que solo tenía la tarea madre se ven en su subtarea', () => {
    open([task({ id: '1', progressPct: 40 }), task({ id: '1.1' })]);
    expect(document.getElementById('fila-1.1')?.textContent).toContain('40');
  });

  it('un guardado que falla conserva «Deshacer»', async () => {
    const api = scheduleClient({ update: () => err('Unexpected', 'No se pudo guardar.') });
    showSchedule(api.client, viewWith(schedule(macro())));
    await click('Eliminar tarea M-1');
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Eliminar tarea M-1' }),
    );
    await click('Guardar cronograma');
    await screen.findByText(/No se pudo guardar/);
    expect(screen.getByRole('button', { name: 'Deshacer' })).toBeTruthy();
  });
});
