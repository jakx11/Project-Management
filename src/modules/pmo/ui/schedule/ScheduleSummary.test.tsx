// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { expectNoViolations } from '../../../../renderer/test-utils';
import { buildScheduleReportData } from '../../report/schedule-data';
import { lightLabel, saidSentence, scheduleFigures } from '../../report/schedule-view';
import { keyDate, schedule, task } from '../../schedule/test-fixtures';
import { scheduleClient, showSchedule, viewWith } from './schedule-test-utils';

// CR-04: las seis tareas con la fecha de corte 2027-03-10.
const sixTasks = () => [
  task({ id: '1', plannedEnd: '2027-03-05', progressPct: 100 }),
  task({ id: '2', plannedEnd: '2027-03-05', progressPct: 50 }),
  task({ id: '3', plannedStart: '2027-03-01', plannedEnd: '2027-03-31' }),
  task({ id: '4', actualStart: '2027-03-01', plannedEnd: '2027-03-11', progressPct: 80 }),
  task({
    id: '5',
    isMilestone: true,
    actualStart: '2027-03-02',
    progressPct: 20,
    plannedEnd: '2027-04-30',
  }),
  task({ id: '6', plannedStart: '2027-04-01', plannedEnd: '2027-04-15' }),
];

async function pick(name: string) {
  await userEvent.click(screen.getByRole('button', { name }));
}

const noReference = { milestones: [], general: { ...viewWith().general, scheduleProgressPct: null } };

describe('T334: vistas Resumen y Fechas clave', () => {
  it('CR-11: cuenta Completada 1, Atrasada 1, En riesgo 2, En curso 1 y No iniciada 1', async () => {
    showSchedule(scheduleClient().client, viewWith(schedule(sixTasks())));
    await pick('Resumen');
    const counts = screen.getByRole('list', { name: 'Tareas por estado' });
    const read = (status: string) =>
      within(within(counts).getByText(status).closest('li') as HTMLElement).getByText(/^\d+$/).textContent;
    expect(['Completada', 'Atrasada', 'En riesgo', 'En curso', 'No iniciada'].map(read)).toEqual([
      '1',
      '1',
      '2',
      '1',
      '1',
    ]);
    expect(within(counts).getByText('Tareas').closest('li')?.textContent).toContain('6');
  });

  it('CR-06: sin tareas, el Resumen dice cómo empezar y no dibuja gráficos vacíos', async () => {
    showSchedule(scheduleClient().client, viewWith(schedule([]), noReference));
    await pick('Resumen');
    expect(screen.getByText(/Sin tareas todavía/)).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Indicadores del cronograma' })).toBeNull();
    expect(screen.queryByRole('img', { name: /Curva S/ })).toBeNull();
    expect(screen.queryByRole('list', { name: 'Avance por fase' })).toBeNull();
  });

  it('CR-12: duración 1 al 100 % y duración 7 al 0 % se muestran como 13 % (12,5 exacto)', async () => {
    const view = viewWith(
      schedule([
        task({ id: '1', durationDays: 1, progressPct: 100 }),
        task({ id: '2', durationDays: 7, progressPct: 0 }),
      ]),
    );
    showSchedule(scheduleClient().client, view);
    await pick('Resumen');
    const kpis = screen.getByRole('list', { name: 'Indicadores del cronograma' });
    const real = within(kpis).getByText('Avance real').closest('li') as HTMLElement;
    expect(within(real).getByText('13 %')).toBeTruthy();
    expect(within(real).getByText('sin línea base')).toBeTruthy();
  });

  it('CR-07 en pantalla: fin del proyecto, desviación +15 días de atraso contra la línea base', async () => {
    const tasks = [
      task({
        id: '1',
        plannedStart: '2027-03-01',
        plannedEnd: '2027-06-30',
        baselineStart: '2027-03-01',
        baselineEnd: '2027-06-15',
      }),
    ];
    showSchedule(
      scheduleClient().client,
      viewWith(schedule(tasks, { baseline: { version: 'v1', date: '2027-02-01' } })),
    );
    await pick('Resumen');
    const kpis = screen.getByRole('list', { name: 'Indicadores del cronograma' });
    const end = within(kpis).getByText('Fin previsto').closest('li') as HTMLElement;
    expect(end.textContent).toContain('30/06/2027');
    expect(end.textContent).toContain('línea base 15/06/2027 · +15 días');
  });

  it('avance por fase: 45 % y 100 % con su fase por nombre, sin las fases vacías, como el reporte (CR-05)', async () => {
    const tasks = [
      task({ id: 'A', phase: 2, durationDays: 9, progressPct: 50 }),
      task({ id: 'B', phase: 3, durationDays: 40, actualEnd: '2027-03-01' }),
      task({ id: 'C', phase: 2, durationDays: 0 }),
    ];
    showSchedule(scheduleClient().client, viewWith(schedule(tasks)));
    await pick('Resumen');
    const phases = screen.getByRole('list', { name: 'Avance por fase' });
    const two = within(phases).getByText('Inicio').closest('li') as HTMLElement;
    expect(two.textContent).toContain('45 %');
    expect((within(phases).getByText('Planificación').closest('li') as HTMLElement).textContent).toContain(
      '100 %',
    );
    expect(within(phases).queryByText('Ejecución')).toBeNull();
  });

  it('hitos pendientes próximos: lista con ID, hito, responsable, fin planificado y estado con texto (CR-08)', async () => {
    const tasks = [
      task({ id: '1', isMilestone: true, activity: 'Entrega A', owner: 'PMO', plannedEnd: '2027-03-10' }),
      task({ id: '2', isMilestone: true, activity: 'Entrega B', plannedEnd: '2027-03-24' }),
      task({ id: '3', isMilestone: true, activity: 'Entrega C', plannedEnd: '2027-03-25' }),
    ];
    showSchedule(scheduleClient().client, viewWith(schedule(tasks)));
    await pick('Resumen');
    const panel = screen
      .getByRole('heading', { name: 'Hitos pendientes próximos (14 días)', level: 2 })
      .closest('section') as HTMLElement;
    const rows = within(panel).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getAllByRole('cell')[0]?.textContent)).toEqual(['1', '2']);
    expect(within(rows[0] as HTMLElement).getByText('En riesgo')).toBeTruthy();
  });

  it('CR-09 en pantalla: margen y estado de cada fecha clave', async () => {
    const tasks = [task({ id: '1', plannedEnd: '2027-04-12' }), task({ id: '2' })];
    const keyDates = [
      keyDate({ name: 'Choque', plannedDate: '2027-04-10', linkedTaskId: '1' }),
      keyDate({ name: 'Con real', plannedDate: '2027-04-10', actualDate: '2027-04-15', linkedTaskId: '1' }),
      keyDate({ name: 'Justa', plannedDate: '2027-04-10', actualDate: '2027-04-12', linkedTaskId: '1' }),
      keyDate({ name: 'Vacía' }),
      keyDate({ name: 'Sin ligar', plannedDate: '2027-04-10' }),
      keyDate({ name: 'Sin fin planificado', plannedDate: '2027-04-10', linkedTaskId: '2' }),
    ];
    showSchedule(scheduleClient().client, viewWith(schedule(tasks, { keyDates })));
    await pick('Fechas clave');
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    const cells = (i: number) =>
      within(rows[i] as HTMLElement)
        .getAllByRole('cell')
        .map((c) => c.textContent);
    // columnas: nombre, plan, real, actividad, fin planificado de la actividad, margen, estado
    expect(cells(0)[5]).toBe('−2');
    expect(cells(0)[6]).toBe('Choque');
    expect(cells(1)[5]).toBe('+3');
    expect(cells(1)[6]).toBe('En fecha');
    expect(cells(2)[5]).toBe('0');
    expect(cells(2)[6]).toBe('En fecha');
    expect(cells(3)[6]).toBe('Sin fecha');
    expect(cells(4)[6]).toBe('Sin actividad ligada');
    expect(cells(5)[6]).toBe('Sin actividad ligada');
    expect(screen.getByText('6 fechas clave · tope 12')).toBeTruthy();
  });

  it('CR-10: la próxima fecha clave es la menor fecha plan igual o posterior al corte', async () => {
    const keyDates = [
      keyDate({ name: 'Antes', plannedDate: '2027-02-01' }),
      keyDate({ name: 'Visita', plannedDate: '2027-03-20' }),
      keyDate({ name: 'Después', plannedDate: '2027-05-01' }),
    ];
    const { client } = scheduleClient();
    showSchedule(client, viewWith(schedule([task({ id: '1' })], { keyDates, cutoffDate: '2027-03-01' })));
    await pick('Resumen');
    const next = within(screen.getByRole('list', { name: 'Próximas fechas' }))
      .getByText('Próxima fecha clave')
      .closest('li') as HTMLElement;
    expect(next.textContent).toContain('20 mar 2027');
    expect(next.textContent).toContain('Visita');
    fireEvent.change(screen.getByLabelText('Fecha de corte del cronograma'), {
      target: { value: '2027-03-20' },
    });
    expect(
      (
        within(screen.getByRole('list', { name: 'Próximas fechas' }))
          .getByText('Próxima fecha clave')
          .closest('li') as HTMLElement
      ).textContent,
    ).toContain('Visita');
  });

  it('CR-04 y CR-05: semáforo, frase, cifras, curva y avances son los del reporte', async () => {
    const tasks = [
      task({
        id: '1',
        owner: 'Ana',
        plannedStart: '2027-03-01',
        plannedEnd: '2027-03-05',
        baselineStart: '2027-03-01',
        baselineEnd: '2027-03-05',
        progressPct: 50,
      }),
    ];
    const data = schedule(tasks, {
      baseline: { version: 'v1', date: '2027-02-01' },
      cutoffDate: '2027-03-10',
    });
    showSchedule(scheduleClient().client, viewWith(data));
    await pick('Resumen');
    const report = buildScheduleReportData({
      schedule: data,
      history: [],
      cutoff: '2027-03-10',
      steps: null,
    });
    const status = screen.getByRole('region', { name: 'Estado del cronograma' });
    expect(status.textContent).toContain(lightLabel(report));
    expect(status.querySelector('b')?.textContent).toBe(saidSentence(report));
    const kpis = screen.getByRole('list', { name: 'Indicadores del cronograma' });
    expect(
      within(kpis)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(scheduleFigures(report).map((f) => `${f.label}${f.value}${f.note}`));
    expect(screen.getByRole('img', { name: /Curva S/ })).toBeTruthy();
    const owners = screen.getByRole('list', { name: 'Avance por responsable' });
    expect(owners.textContent).toContain('Ana');
    expect(owners.textContent).toContain('1 tarea · planificado 100 %');
  });

  it('CR-07: con cambios sin guardar avisa que el reporte usa lo guardado', async () => {
    showSchedule(scheduleClient().client, viewWith(schedule([task({ id: '1' })])));
    await pick('Resumen');
    const notice = /El reporte usa lo guardado/;
    expect(screen.queryByText(notice)).toBeNull();
    fireEvent.change(screen.getByLabelText('Fecha de corte del cronograma'), {
      target: { value: '2027-03-20' },
    });
    expect(screen.getByText(notice)).toBeTruthy();
  });

  it('el avance global del cronograma también se ve junto a la fecha de corte, con su origen', () => {
    showSchedule(scheduleClient().client, viewWith(schedule([task({ id: '1', progressPct: 30 })])));
    const ctx = screen.getByRole('region', { name: 'Datos del cronograma' });
    expect(within(ctx).getByText('30')).toBeTruthy();
    expect(within(ctx).getByText(/cuenta en la salud/)).toBeTruthy();
  });

  it('axe: 0 violaciones en el Resumen y en Fechas clave', async () => {
    const view = viewWith(
      schedule(sixTasks(), {
        keyDates: [keyDate({ name: 'Visita', plannedDate: '2027-03-20', linkedTaskId: '5' })],
        baseline: { version: 'v1', date: '2027-02-01' },
      }),
    );
    showSchedule(scheduleClient().client, view);
    await pick('Resumen');
    await expectNoViolations();
    await pick('Fechas clave');
    await expectNoViolations();
  });
});

describe('Resumen: lo que se dibuja (reportes-pantallas, CR-04, CR-05)', () => {
  const tasks = [
    task({
      id: 'P1-01',
      plannedStart: '2027-03-01',
      plannedEnd: '2027-03-05',
      baselineStart: '2027-03-01',
      baselineEnd: '2027-03-05',
      progressPct: 50,
    }),
  ];
  const data = schedule(tasks, { baseline: { version: 'v1', date: '2027-02-01' }, cutoffDate: '2027-03-10' });
  const open = async (view: ReturnType<typeof viewWith>) => {
    showSchedule(scheduleClient().client, view);
    await pick('Resumen');
  };

  it('dibuja las líneas, las barras con su marca y el tono de la tarjeta atrasada', async () => {
    await open(viewWith(data));
    const curve = screen.getByRole('img', { name: /Curva S/ });
    expect([...curve.querySelectorAll('path')].map((p) => p.getAttribute('class'))).toEqual(
      expect.arrayContaining(['base', 'plan', 'est']),
    );
    const meter = screen
      .getByRole('list', { name: 'Avance por fase' })
      .querySelector('.meter') as HTMLElement;
    expect((meter.querySelector('i') as HTMLElement).style.width).toBe('50%');
    expect((meter.querySelector('b') as HTMLElement).style.left).toBe('99%');
    const late = within(screen.getByRole('list', { name: 'Indicadores del cronograma' }))
      .getByText('Tareas atrasadas')
      .closest('li') as HTMLElement;
    expect(late.querySelector('.kv')?.className).toContain('crit');
  });

  it('usa el historial guardado: la línea real registrada sale en pantalla', async () => {
    const history = [
      { day: '2027-03-02', actualPct: 10, plannedPct: 20 },
      { day: '2027-03-08', actualPct: 40, plannedPct: 100 },
    ];
    await open(viewWith(data, { history }));
    expect(screen.getByText('Real registrado')).toBeTruthy();
  });

  it('en una planta agrupa por paso', async () => {
    const base = viewWith(data);
    const plant = { checklistPct: 0, keyDates: [], steps: [{ n: 1, name: 'Sitio' }] };
    await open({ ...base, computed: { ...base.computed, plant: plant as never } });
    expect(screen.getByRole('list', { name: 'Avance por paso' }).textContent).toContain('Paso 1 · Sitio');
  });
});
