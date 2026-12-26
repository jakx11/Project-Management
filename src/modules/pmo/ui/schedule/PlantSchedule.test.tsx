// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ProjectView } from '../../../../renderer/api';
import { fakePlant, fakePlantPort, fakeTemplate } from '../../main/test-plant-port';
import type { ScheduleData } from '../../schedule/types';
import { keyDate, schedule as scheduleOf, task } from '../../schedule/test-fixtures';
import { ScheduleTab } from './ScheduleTab';
import { scheduleClient, showSchedule, viewWith } from './schedule-test-utils';

// El cronograma de una planta (spec plantas-cronograma, CP-03, CP-04 y CP-06). Datos inventados.

const NAMES = Array.from({ length: 12 }, (_, i) => ({
  n: i + 1,
  name: `Nombre ${String(i + 1)}`,
  done: 0,
  active: 1,
  gateReady: false,
}));

function plantView(
  data: ScheduleData = scheduleOf([]),
  opts: { startDate?: string | null; currentStep?: number | null } = {},
): ProjectView {
  const base = viewWith(data);
  const general = {
    ...base.general,
    startDate: opts.startDate === undefined ? '2027-01-11' : opts.startDate,
  };
  const current = opts.currentStep === undefined ? 8 : opts.currentStep;
  const digest = fakePlantPort.digest(fakePlant({ next: current }));
  return { ...base, general, computed: { ...base.computed, plant: { ...digest, steps: NAMES } } };
}

const show = (view: ProjectView, client = scheduleClient().client) => {
  document.documentElement.lang = 'es';
  return render(
    <main>
      <ScheduleTab
        client={client}
        view={view}
        today="2027-03-10"
        onSaved={() => undefined}
        template={fakeTemplate}
      />
    </main>,
  );
};

const LOAD = 'Cargar las 3 actividades';
const stepButton = (n: number) => screen.getByRole('button', { name: new RegExp(`^Paso ${String(n)} ·`) });
const rowIds = () => [...document.querySelectorAll('table.data tbody tr[id^="fila-"]')].map((r) => r.id);
const bodyRow = (id: string) => document.getElementById(`fila-${id}`) as HTMLElement;
const field = (label: string) => screen.getByLabelText(new RegExp(`^${label} de la tarea nueva`));
const addTop = () =>
  userEvent.click(screen.getAllByRole('button', { name: 'Agregar tarea' })[0] as HTMLElement);
// La fila nueva se guarda al pasar el foco a otro control; este no cambia nada.
const leaveToViews = () => userEvent.click(screen.getByRole('button', { name: 'Tabla' }));
const newRow = () => within(document.getElementById('fila-nueva') as HTMLElement);

afterEach(cleanup);

describe('cargar las actividades (CP-04)', () => {
  const dates = [keyDate({ name: 'Enlace de internet' })];
  const empty = () => plantView(scheduleOf([], { keyDates: dates }));

  it('en una planta sin tareas aparece el botón; al pulsarlo quedan sin guardar, por pasos y fechadas', async () => {
    const api = scheduleClient();
    show(empty(), api.client);
    await userEvent.click(screen.getByRole('button', { name: LOAD }));
    expect(screen.queryByRole('button', { name: LOAD })).toBeNull();
    expect(screen.getByRole('button', { name: 'Guardar cronograma' })).toBeTruthy();
    expect(screen.getByText(/cambios sin guardar/)).toBeTruthy();
    expect(api.update).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cronograma' }));
    const rows = api.update.mock.calls[0]?.[2] as ScheduleData;
    expect(rows.tasks.map((t) => [t.id, t.plannedStart, t.plannedEnd])).toEqual([
      ['P1-01', '2027-01-11', '2027-01-12'],
      ['P1-02', '2027-01-13', '2027-01-17'],
      ['P8-01', '2027-01-18', '2027-01-18'],
    ]);
    expect(rows.keyDates[0]?.linkedTaskId).toBe('P8-01');
  });

  it('«Descartar cambios» la deja vacía', async () => {
    show(empty());
    await userEvent.click(screen.getByRole('button', { name: LOAD }));
    await userEvent.click(screen.getByRole('button', { name: 'Descartar cambios' }));
    expect(screen.getByRole('button', { name: LOAD })).toBeTruthy();
    expect(rowIds()).toEqual([]);
  });

  it('con una tarea o más no aparece', () => {
    show(plantView(scheduleOf([task({ id: '1' })])));
    expect(screen.queryByRole('button', { name: LOAD })).toBeNull();
  });

  it('un proyecto que no es planta no lo tiene, ni «Calcular fechas»', () => {
    showSchedule(scheduleClient().client, viewWith());
    expect(screen.queryByRole('button', { name: /^Cargar las/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Calcular fechas' })).toBeNull();
  });
});

describe('«Calcular fechas» (CP-03)', () => {
  const tasks = () =>
    scheduleOf([
      task({ id: 'P1-01', durationDays: 2 }),
      task({ id: 'P1-02', durationDays: 5, dependsOn: 'P1-01', plannedEnd: '2027-02-10' }),
    ]);

  it('llena solo lo vacío y queda sin guardar', async () => {
    const api = scheduleClient();
    show(plantView(tasks(), { currentStep: 1 }), api.client);
    await userEvent.click(screen.getByRole('button', { name: 'Calcular fechas' }));
    expect(within(bodyRow('P1-01')).getByText('2027-01-12')).toBeTruthy();
    expect(within(bodyRow('P1-02')).getByText('2027-01-13')).toBeTruthy();
    expect(within(bodyRow('P1-02')).getByText('2027-02-10')).toBeTruthy();
    expect(screen.getByText(/2 cambios sin guardar/)).toBeTruthy();
  });

  it('sin fecha de inicio lo dice y no cambia nada', async () => {
    show(plantView(tasks(), { startDate: null, currentStep: 1 }));
    await userEvent.click(screen.getByRole('button', { name: 'Calcular fechas' }));
    expect(screen.getByText(/Escriba el inicio planificado del proyecto en «Editar datos»/)).toBeTruthy();
    expect(screen.getByText('Sin cambios.')).toBeTruthy();
  });

  it('sin nada que llenar lo dice', async () => {
    show(plantView(scheduleOf([task({ id: 'P1-01', durationDays: 1 })]), { currentStep: 1 }));
    await userEvent.click(screen.getByRole('button', { name: 'Calcular fechas' }));
    await userEvent.click(screen.getByRole('button', { name: 'Calcular fechas' }));
    expect(screen.getByText('No hay fechas vacías que se puedan calcular.')).toBeTruthy();
  });
});

describe('«Calcular fechas»: el aviso y el inicio (CP-03)', () => {
  const calculate = () => userEvent.click(screen.getByRole('button', { name: 'Calcular fechas' }));

  it('pone el inicio aunque no pueda calcular el fin', async () => {
    show(plantView(scheduleOf([task({ id: 'P1-01' })]), { currentStep: 1 }));
    await calculate();
    expect(screen.getByText(/cambios? sin guardar/)).toBeTruthy();
    expect(within(bodyRow('P1-01')).getByText('2027-01-11')).toBeTruthy();
  });

  it('llena el fin de una tarea que ya tiene su inicio', async () => {
    const started = task({ id: 'P1-01', durationDays: 3, plannedStart: '2027-01-11' });
    show(plantView(scheduleOf([started]), { currentStep: 1 }));
    await calculate();
    expect(within(bodyRow('P1-01')).getByText('2027-01-13')).toBeTruthy();
  });

  it('el aviso se quita al hacer un cambio', async () => {
    const full = task({ id: 'P1-01', plannedStart: '2027-01-11', plannedEnd: '2027-01-12' });
    show(plantView(scheduleOf([full]), { currentStep: 1 }));
    await calculate();
    const note = 'No hay fechas vacías que se puedan calcular.';
    expect(screen.getByText(note)).toBeTruthy();
    await addTop();
    await userEvent.type(field('Actividad'), 'Extra{Control>}{Enter}{/Control}');
    expect(screen.queryByText(note)).toBeNull();
  });
});

describe('Tabla por pasos (CP-06)', () => {
  const data = () =>
    scheduleOf([
      task({ id: 'P1-01', progressPct: 100 }),
      task({ id: 'P8-01' }),
      task({ id: 'P8-02' }),
      task({ id: '7', activity: 'Tarea propia' }),
    ]);

  it('muestra los 12 pasos en orden, con actividades y avance; desplegado el paso actual', () => {
    show(plantView(data()));
    const headers = [...document.querySelectorAll('tbody tr.cr-step')].map((r) => r.textContent ?? '');
    expect(headers).toHaveLength(13);
    expect(headers[0]).toContain('Paso 1 · Nombre 1');
    expect(headers[0]).toContain('1 actividad · 100 %');
    expect(headers[7]).toContain('Paso 8 · Nombre 8');
    expect(headers[7]).toContain('2 actividades · 0 %');
    expect(headers[1]).toContain('0 actividades');
    expect(headers[12]).toContain('Sin paso');
    expect(rowIds()).toEqual(['fila-P8-01', 'fila-P8-02', 'fila-7']);
    expect(stepButton(8).getAttribute('aria-expanded')).toBe('true');
    expect(stepButton(1).getAttribute('aria-expanded')).toBe('false');
  });

  it('un paso se despliega y se pliega', async () => {
    show(plantView(data()));
    await userEvent.click(stepButton(1));
    expect(rowIds()).toContain('fila-P1-01');
    await userEvent.click(stepButton(1));
    expect(rowIds()).not.toContain('fila-P1-01');
  });

  it('con las 12 compuertas listas queda desplegado el paso 12', () => {
    show(plantView(data(), { currentStep: null }));
    expect(stepButton(12).getAttribute('aria-expanded')).toBe('true');
  });

  it('agregar en el paso 8 la deja en ese paso, con su ID y su fase', async () => {
    const api = scheduleClient();
    show(plantView(data()), api.client);
    await userEvent.click(screen.getByRole('button', { name: 'Agregar tarea al paso 8' }));
    await userEvent.type(
      screen.getByLabelText('Actividad de la tarea nueva'),
      'Extra{Control>}{Enter}{/Control}',
    );
    expect(rowIds().slice(0, 3)).toEqual(['fila-P8-01', 'fila-P8-02', 'fila-P8-03']);
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cronograma' }));
    const saved = (api.update.mock.calls[0]?.[2] as ScheduleData).tasks;
    expect(saved.map((t) => t.id)).toEqual(['P1-01', 'P8-01', 'P8-02', 'P8-03', '7']);
    expect(saved[3]).toMatchObject({ activity: 'Extra', phase: 4 });
  });

  it('agregar en un paso vacío la deja en él', async () => {
    show(plantView(data()));
    await userEvent.click(stepButton(3));
    await userEvent.click(screen.getByRole('button', { name: 'Agregar tarea al paso 3' }));
    expect(newRow().getByText('P3-01')).toBeTruthy();
  });

  it('plegar un paso con la fila nueva a medias no la esconde', async () => {
    show(plantView(data()));
    await userEvent.click(screen.getByRole('button', { name: 'Agregar tarea al paso 8' }));
    await userEvent.type(field('Duración'), '3');
    await userEvent.click(stepButton(8));
    expect(field('Actividad')).toBeTruthy();
  });

  it('«Agregar tarea» con el paso actual plegado lo despliega: la tarea guardada queda a la vista', async () => {
    show(plantView(data()));
    await userEvent.click(stepButton(8));
    await addTop();
    await userEvent.type(field('Actividad'), 'Extra');
    await leaveToViews(); // Sale de la fila nueva: se guarda sin abrir otra.
    expect(rowIds()).toContain('fila-P8-03');
  });

  it('al guardar con Enter, la fila siguiente sigue en el mismo paso', async () => {
    show(plantView(data()));
    await userEvent.click(screen.getByRole('button', { name: 'Agregar tarea al paso 8' }));
    await userEvent.type(field('Actividad'), 'Uno');
    await userEvent.type(field('% avance'), '{Enter}');
    expect(newRow().getByText('P8-04')).toBeTruthy();
    expect(bodyRow('nueva').closest('tbody')).toBe(bodyRow('P8-03').closest('tbody'));
    expect(rowIds()).toEqual(['fila-P8-01', 'fila-P8-02', 'fila-P8-03', 'fila-nueva', 'fila-7']);
  });

  it('«Agregar tarea» agrega en el paso de la fila activa', async () => {
    show(plantView(data()));
    await userEvent.click(stepButton(1));
    within(bodyRow('P1-01')).getByRole('button', { name: 'Actividad P1-01' }).focus();
    await addTop();
    expect(newRow().getByText('P1-02')).toBeTruthy();
  });

  it('sin fila activa, o con una sin paso, agrega en el paso actual', async () => {
    const api = scheduleClient();
    show(plantView(data()), api.client);
    await addTop();
    expect(newRow().getByText('P8-03')).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    within(bodyRow('7')).getByRole('button', { name: 'Tarea propia' }).focus();
    await addTop();
    await userEvent.type(field('Actividad'), 'Extra');
    await leaveToViews();
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cronograma' }));
    const saved = (api.update.mock.calls[0]?.[2] as ScheduleData).tasks;
    // En su paso dentro del cronograma, no pegada a la fila activa.
    expect(saved.map((t) => t.id)).toEqual(['P1-01', 'P8-01', 'P8-02', 'P8-03', '7']);
  });

  it('dice que manda el Checklist solo mientras no hay avance', () => {
    const hint = 'Sin avance registrado: el proyecto muestra el del Checklist.';
    show(plantView(scheduleOf([task({ id: 'P1-01' })])));
    expect(screen.getByText(hint)).toBeTruthy();
    cleanup();
    show(plantView(scheduleOf([task({ id: 'P1-01', progressPct: 0.5 })])));
    expect(screen.queryByText(hint)).toBeNull();
  });

  it('la impresión va agrupada y completa aunque haya pasos plegados', () => {
    show(plantView(data()));
    const printed = document.querySelector('.cr-print-table') as HTMLElement;
    const lines = [...printed.querySelectorAll('tbody tr')].map((r) => r.firstElementChild?.textContent);
    expect(lines).toHaveLength(13 + 4);
    expect(lines[0]).toContain('Paso 1 · Nombre 1');
    expect(lines[0]).toContain('1 actividad · 100 %');
    expect(lines[1]).toBe('P1-01');
  });

  it('un proyecto que no es planta no agrupa', () => {
    showSchedule(scheduleClient().client, viewWith(data()));
    expect(document.querySelector('tr.cr-step')).toBeNull();
    expect(rowIds()).toEqual(['fila-P1-01', 'fila-P8-01', 'fila-P8-02', 'fila-7']);
  });
});

describe('Gantt por pasos (CP-06)', () => {
  const data = () => scheduleOf([task({ id: 'P1-01' }), task({ id: 'P8-01', activity: 'Montaje' })]);
  const openGantt = async (view: ProjectView) => {
    show(view);
    await userEvent.click(screen.getByRole('button', { name: 'Gantt' }));
  };
  const titles = () => [...document.querySelectorAll('.cr-gph')].map((e) => e.textContent ?? '');
  const list = (n: number) => document.getElementById(`gl-${String(n)}`) as HTMLElement;

  it('12 pasos en orden; las filas de un paso plegado están ocultas pero en la hoja', async () => {
    await openGantt(plantView(data()));
    expect(titles()).toHaveLength(12);
    expect(titles()[7]).toContain('Paso 8 · Nombre 8');
    expect(titles()[7]).toContain('1 actividad · 0 %');
    expect(list(1).hidden).toBe(true);
    expect(list(8).hidden).toBe(false);
    expect(list(1).textContent).toContain('P1-01');
    await userEvent.click(stepButton(1));
    expect(list(1).hidden).toBe(false);
  });

  it('el teclado recorre solo las filas visibles', async () => {
    await openGantt(plantView(data()));
    const row = document.getElementById('g-P8-01') as HTMLElement;
    expect(row.tabIndex).toBe(0);
    row.focus();
    await userEvent.keyboard('{Home}');
    expect(document.activeElement).toBe(row);
  });

  it('desde el Gantt, la tarea de un paso plegado se abre en la Tabla', async () => {
    await openGantt(plantView(data()));
    // El paso 1 sigue plegado: quien navega a la tarea (Resumen, fechas clave) lo tiene que desplegar.
    await userEvent.click(document.getElementById('g-P1-01') as HTMLElement);
    expect(document.activeElement?.textContent).toBe('Actividad P1-01');
  });
});
