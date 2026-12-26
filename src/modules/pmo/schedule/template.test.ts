import type { ScheduleTemplate, TemplateActivity } from '../../../shared/plant/schedule-template';
import { keyDate, schedule, task } from './test-fixtures';
import { fillDates, linkKeyDates, loadTemplate, stepOf, templateTasks } from './template';

const act = (
  id: string,
  durationDays: number,
  dependsOn: string | null,
  over: Partial<TemplateActivity> = {},
): TemplateActivity => ({
  id,
  activity: `Actividad ${id}`,
  owner: 'Equipo de construcción',
  durationDays,
  dependsOn,
  isMilestone: false,
  ...over,
});

// El paso 1 del libro, con sus duraciones y dependencias.
const STEP1: ScheduleTemplate = {
  activities: [
    act('P1-01', 2, null),
    act('P1-02', 5, 'P1-01'),
    act('P1-03', 3, 'P1-01'),
    act('P1-04', 1, 'P1-02', { owner: 'Sponsor Ejecutivo', isMilestone: true }),
  ],
  keyDateLinks: { construccion: 'P1-02', cod: 'P1-04', internet: 'P9-09' },
};

const dates = (tasks: readonly { id: string; plannedStart: string | null; plannedEnd: string | null }[]) =>
  tasks.map((t) => [t.id, t.plannedStart, t.plannedEnd]);

describe('stepOf: el paso sale del ID', () => {
  it.each([
    ['P1-01', 1],
    ['P8-04', 8],
    ['P12-06', 12],
    [' p10-7 ', 10],
    ['P0-01', null],
    ['P13-01', null],
    ['P1', null],
    ['P1-', null],
    ['XP1-01', null],
    ['P1-01b', null],
    ['M-1', null],
    ['7', null],
  ])('%s → %s', (id, step) => {
    expect(stepOf(id)).toBe(step);
  });
});

describe('templateTasks', () => {
  it('una tarea por actividad, con rol, duración, dependencia e hito, sin fechas ni avance', () => {
    expect(templateTasks(STEP1)[3]).toEqual(
      task({
        id: 'P1-04',
        phase: 2,
        activity: 'Actividad P1-04',
        owner: 'Sponsor Ejecutivo',
        dependsOn: 'P1-02',
        durationDays: 1,
        isMilestone: true,
      }),
    );
  });

  it('cada tarea guarda la fase PULSE de su paso', () => {
    const all: ScheduleTemplate = {
      activities: Array.from({ length: 12 }, (_, i) => act(`P${String(i + 1)}-01`, 1, null)),
      keyDateLinks: {},
    };
    expect(templateTasks(all).map((t) => t.phase)).toEqual([2, 3, 3, 3, 3, 3, 3, 4, 4, 5, 5, 6]);
  });
});

describe('fillDates: días calendario desde la fecha de inicio', () => {
  it('CP-02: con inicio 2027-01-11', () => {
    expect(dates(fillDates(templateTasks(STEP1), '2027-01-11'))).toEqual([
      ['P1-01', '2027-01-11', '2027-01-12'],
      ['P1-02', '2027-01-13', '2027-01-17'],
      ['P1-03', '2027-01-13', '2027-01-15'],
      ['P1-04', '2027-01-18', '2027-01-18'],
    ]);
  });

  it('el orden de la tabla no importa: se calcula por dependencia', () => {
    const reversed = templateTasks(STEP1).reverse();
    expect(dates(fillDates(reversed, '2027-01-11')).reverse()).toEqual(
      dates(fillDates(templateTasks(STEP1), '2027-01-11')),
    );
  });

  it('CP-03: sin fecha de inicio quedan vacías', () => {
    expect(fillDates(templateTasks(STEP1), null)).toEqual(templateTasks(STEP1));
  });

  it('CP-03: solo llena lo vacío; lo escrito no cambia y arrastra a las que dependen', () => {
    const tasks = templateTasks(STEP1).map((t) =>
      t.id === 'P1-02' ? { ...t, plannedEnd: '2027-02-10' } : t,
    );
    expect(dates(fillDates(tasks, '2027-01-11'))).toEqual([
      ['P1-01', '2027-01-11', '2027-01-12'],
      ['P1-02', '2027-01-13', '2027-02-10'],
      ['P1-03', '2027-01-13', '2027-01-15'],
      ['P1-04', '2027-02-11', '2027-02-11'],
    ]);
  });

  it('un inicio escrito manda sobre el de la dependencia y calcula su fin', () => {
    const tasks = templateTasks(STEP1).map((t) =>
      t.id === 'P1-02' ? { ...t, plannedStart: '2027-03-01' } : t,
    );
    expect(dates(fillDates(tasks, '2027-01-11'))[1]).toEqual(['P1-02', '2027-03-01', '2027-03-05']);
  });

  it('no escribe un inicio posterior a un fin ya escrito', () => {
    const tasks = templateTasks(STEP1).map((t) =>
      t.id === 'P1-02' ? { ...t, plannedEnd: '2027-01-05' } : t,
    );
    expect(dates(fillDates(tasks, '2027-01-11'))[1]).toEqual(['P1-02', null, '2027-01-05']);
  });

  it('un fin escrito el mismo día del inicio calculado sí lleva ese inicio', () => {
    const tasks = templateTasks(STEP1).map((t) =>
      t.id === 'P1-02' ? { ...t, plannedEnd: '2027-01-13' } : t,
    );
    expect(dates(fillDates(tasks, '2027-01-11'))[1]).toEqual(['P1-02', '2027-01-13', '2027-01-13']);
  });

  it('sin fecha de inicio, una fecha escrita sigue arrastrando a las que dependen', () => {
    const tasks = templateTasks(STEP1).map((t) =>
      t.id === 'P1-01' ? { ...t, plannedEnd: '2027-05-01' } : t,
    );
    expect(dates(fillDates(tasks, null))[1]).toEqual(['P1-02', '2027-05-02', '2027-05-06']);
  });

  it('un ciclo y una dependencia que no existe quedan sin fecha; lo demás se calcula', () => {
    const tasks = [
      task({ id: 'A', durationDays: 2, dependsOn: 'B' }),
      task({ id: 'B', durationDays: 2, dependsOn: 'a' }),
      task({ id: 'C', durationDays: 2, dependsOn: 'C' }),
      task({ id: 'D', durationDays: 2, dependsOn: 'NO-ESTÁ' }),
      task({ id: 'E', durationDays: 2, dependsOn: 'A' }),
      task({ id: 'F', durationDays: 2 }),
    ];
    expect(dates(fillDates(tasks, '2027-01-11'))).toEqual([
      ['A', null, null],
      ['B', null, null],
      ['C', null, null],
      ['D', null, null],
      ['E', null, null],
      ['F', '2027-01-11', '2027-01-12'],
    ]);
  });

  it('sin duración no hay fin, y lo que depende de ella queda sin fecha; duración 0 ocupa un día', () => {
    const tasks = [
      task({ id: 'A' }),
      task({ id: 'B', durationDays: 2, dependsOn: 'A' }),
      task({ id: 'C', durationDays: 0 }),
    ];
    expect(dates(fillDates(tasks, '2027-01-11'))).toEqual([
      ['A', '2027-01-11', null],
      ['B', null, null],
      ['C', '2027-01-11', '2027-01-11'],
    ]);
  });

  it('no muta las tareas de entrada', () => {
    const tasks = templateTasks(STEP1);
    fillDates(tasks, '2027-01-11');
    expect(tasks).toEqual(templateTasks(STEP1));
  });
});

describe('linkKeyDates: cada fecha clave con su actividad (CP-05)', () => {
  const names = [
    { key: 'construccion', name: 'Inicio de construcción' },
    { key: 'internet', name: 'Enlace de internet' },
    { key: 'cod', name: 'Operación comercial' },
  ];
  const tasks = templateTasks(STEP1);

  it('liga las que no tenían actividad; la que ya tenía otra la conserva', () => {
    const linked = linkKeyDates(
      [
        keyDate({ name: 'INICIO de construccion' }),
        keyDate({ name: 'Operación comercial', linkedTaskId: 'P1-03' }),
        keyDate({ name: 'Visita propia' }),
      ],
      names,
      STEP1.keyDateLinks,
      tasks,
    );
    expect(linked.map((k) => k.linkedTaskId)).toEqual(['P1-02', 'P1-03', null]);
  });

  it('no liga a una actividad que no está en el cronograma', () => {
    const linked = linkKeyDates([keyDate({ name: 'Enlace de internet' })], names, STEP1.keyDateLinks, tasks);
    expect(linked[0]?.linkedTaskId).toBeNull();
  });
});

describe('loadTemplate', () => {
  it('pone las tareas con sus fechas y liga las fechas clave; conserva corte y línea base', () => {
    const before = schedule([], {
      cutoffDate: '2027-02-01',
      keyDates: [keyDate({ name: 'Operación comercial', plannedDate: '2027-12-01' })],
    });
    const after = loadTemplate(before, STEP1, '2027-01-11', [{ key: 'cod', name: 'Operación comercial' }]);
    expect(after.cutoffDate).toBe('2027-02-01');
    expect(after.tasks).toEqual(fillDates(templateTasks(STEP1), '2027-01-11'));
    expect(after.keyDates).toEqual([
      keyDate({ name: 'Operación comercial', plannedDate: '2027-12-01', linkedTaskId: 'P1-04' }),
    ]);
  });
});

describe('fillDates con subtareas', () => {
  it('las fechas calculadas mandan sobre la dependencia del padre y alimentan a quien depende de él', () => {
    const tasks = fillDates(
      [
        task({ id: '1', durationDays: 2 }),
        task({ id: '2', dependsOn: '1', durationDays: 9 }),
        task({ id: '2.1', durationDays: 3 }),
        task({ id: '3', dependsOn: '2', durationDays: 1 }),
      ],
      '2027-01-01',
    );
    expect(tasks.map((t) => [t.plannedStart, t.plannedEnd])).toEqual([
      ['2027-01-01', '2027-01-02'],
      ['2027-01-01', '2027-01-03'],
      ['2027-01-01', '2027-01-03'],
      ['2027-01-04', '2027-01-04'],
    ]);
  });
});
