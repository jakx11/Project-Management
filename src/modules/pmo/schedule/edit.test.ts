import { describe, expect, it } from 'vitest';
import { computeSchedule } from './compute';
import { fixBaseline, insertTask, removeEffects, removeTask, replaceTask } from './edit';
import { keyDate, schedule, task } from './test-fixtures';

// T314: operaciones de edición del cronograma (spec pmo-cronograma CR-20, CR-24; plan §3.1). Puras: devuelven un
// cronograma nuevo y no cambian el de entrada.

const codes = (s: { tasks: { id: string }[] }) => s.tasks.map((t) => t.id);

describe('CR-20 · línea base', () => {
  const s = schedule([
    task({ id: '1', plannedStart: '2027-03-01', plannedEnd: '2027-06-30' }),
    task({ id: '2', plannedStart: null, plannedEnd: '2027-05-01', baselineStart: '2027-01-01' }),
  ]);

  it('fijar «v1»: base = plan en cada tarea, con versión y fecha', () => {
    const fixed = fixBaseline(s, 'v1', '2027-02-15');
    expect(fixed.baseline).toEqual({ version: 'v1', date: '2027-02-15' });
    expect(fixed.tasks.map((t) => [t.baselineStart, t.baselineEnd])).toEqual([
      ['2027-03-01', '2027-06-30'],
      [null, '2027-05-01'],
    ]);
    // El resto de la tarea no cambia y la entrada tampoco.
    expect(fixed.tasks[0]).toEqual({ ...s.tasks[0], baselineStart: '2027-03-01', baselineEnd: '2027-06-30' });
    expect(s.baseline).toBeNull();
    expect(s.tasks[1]?.baselineStart).toBe('2027-01-01');
  });

  it('reemplazar con «v2» cambia todo y la desviación se recalcula con la base nueva', () => {
    const v1 = fixBaseline(s, 'v1', '2027-02-15');
    expect(computeSchedule(v1, '2027-03-10').deviationDays).toBe(0);
    const moved = {
      ...v1,
      tasks: v1.tasks.map((t) => (t.id === '1' ? { ...t, plannedEnd: '2027-07-15' } : t)),
    };
    expect(computeSchedule(moved, '2027-03-10').deviationDays).toBe(15);
    const v2 = fixBaseline(moved, 'v2', '2027-03-01');
    expect(v2.baseline).toEqual({ version: 'v2', date: '2027-03-01' });
    expect(v2.tasks.map((t) => t.baselineEnd)).toEqual(['2027-07-15', '2027-05-01']);
    expect(computeSchedule(v2, '2027-03-10').deviationDays).toBe(0);
  });
});

describe('CR-24 · quitar con dependencias', () => {
  const s = schedule(
    [
      task({ id: 'H1', isMilestone: true, activity: 'Diseño aprobado' }),
      task({ id: '2', activity: 'Compras', dependsOn: 'h1 ' }),
      task({ id: '3', activity: 'Otra', dependsOn: '2' }),
    ],
    {
      keyDates: [
        keyDate({ name: 'Comité', linkedTaskId: 'H1' }),
        keyDate({ name: 'Go-live', linkedTaskId: '3' }),
      ],
    },
  );

  it('removeEffects nombra la tarea dependiente, la fecha clave y si es hito', () => {
    const effects = removeEffects(s, 'H1');
    expect(effects.isMilestone).toBe(true);
    expect(effects.dependents.map((t) => t.activity)).toEqual(['Compras']);
    expect(effects.keyDates.map((k) => k.name)).toEqual(['Comité']);
    expect(removeEffects(s, '3')).toEqual({
      subtasks: [],
      dependents: [],
      keyDates: [s.keyDates[1]],
      isMilestone: false,
    });
    expect(removeEffects(s, 'no-existe')).toEqual({
      subtasks: [],
      dependents: [],
      keyDates: [],
      isMilestone: false,
    });
  });

  it('removeTask quita la tarea y deja vacías la dependencia y la liga que apuntaban a ella', () => {
    const after = removeTask(s, ' h1');
    expect(after.tasks.map((t) => [t.id, t.dependsOn])).toEqual([
      ['2', null],
      ['3', '2'],
    ]);
    expect(after.keyDates.map((k) => [k.name, k.linkedTaskId])).toEqual([
      ['Comité', null],
      ['Go-live', '3'],
    ]);
    expect(removeTask(s, 'no-existe')).toBe(s);
    // Cancelar = no llamar: la entrada sigue igual.
    expect(s.tasks).toHaveLength(3);
    expect(s.tasks[1]?.dependsOn).toBe('h1 ');
    expect(s.keyDates[0]?.linkedTaskId).toBe('H1');
  });
});

describe('subtareas', () => {
  const parent = task({
    id: 'M-5',
    durationDays: 3,
    plannedStart: '2027-02-01',
    plannedEnd: '2027-02-03',
    actualStart: '2027-02-02',
    baselineStart: '2027-02-01',
    baselineEnd: '2027-02-02',
    progressPct: 40,
  });

  it('CR-02 · la primera subtarea hereda fechas, duración y avance; la segunda no', () => {
    const one = insertTask(schedule([parent]), task({ id: 'M-5.1' }));
    expect(one.tasks[1]).toMatchObject({
      plannedStart: '2027-02-01',
      plannedEnd: '2027-02-03',
      actualStart: '2027-02-02',
      baselineStart: '2027-02-01',
      baselineEnd: '2027-02-02',
      durationDays: 3,
      progressPct: 40,
    });
    expect(one.tasks[0]).toMatchObject({ plannedStart: '2027-02-01', progressPct: 40 });
    const two = insertTask(one, task({ id: 'M-5.2' }));
    expect(two.tasks[2]).toMatchObject({ plannedStart: null, progressPct: null });
  });

  it('lo escrito en la primera subtarea manda, sin fechas que se contradigan', () => {
    const s = insertTask(schedule([parent]), task({ id: 'M-5.1', plannedStart: '2027-03-01' }));
    expect(s.tasks[1]).toMatchObject({ plannedStart: '2027-03-01', plannedEnd: null });
  });

  it('CR-09b y CR-10 · borrar una subtarea conserva a la tarea y sus hermanas', () => {
    let s = insertTask(schedule([parent]), task({ id: 'M-5.1' }));
    s = insertTask(s, task({ id: 'M-5.2', plannedStart: '2027-02-10', plannedEnd: '2027-02-12' }));
    s = removeTask(s, 'M-5.1');
    expect(codes(s)).toEqual(['M-5', 'M-5.2']);
    expect(s.tasks[0]).toMatchObject({ plannedStart: '2027-02-10', plannedEnd: '2027-02-12' });
    s = removeTask(s, 'M-5.2');
    expect(codes(s)).toEqual(['M-5']);
    expect(s.tasks[0]).toMatchObject({ plannedStart: '2027-02-10', plannedEnd: '2027-02-12' });
  });

  const tree = schedule(
    [
      task({ id: 'M-1' }),
      task({ id: 'M-1.1', isMilestone: true }),
      task({ id: 'M-1.1.1' }),
      task({ id: 'M-2', dependsOn: 'M-1.1.1' }),
    ],
    { keyDates: [keyDate({ name: 'Comité', linkedTaskId: 'M-1.1' })] },
  );

  it('borrar una tarea borra toda su rama y lo dice antes', () => {
    const effects = removeEffects(tree, 'M-1');
    expect(effects.subtasks.map((t) => t.id)).toEqual(['M-1.1', 'M-1.1.1']);
    expect(effects).toMatchObject({ isMilestone: true });
    expect(effects.dependents.map((t) => t.id)).toEqual(['M-2']);
    expect(effects.keyDates).toHaveLength(1);
    const after = removeTask(tree, 'M-1');
    expect(after.tasks).toEqual([{ ...tree.tasks[3], dependsOn: null }]);
    expect(after.keyDates[0]?.linkedTaskId).toBeNull();
  });

  it('cambiar el código renombra la rama y lo que apunta a ella', () => {
    const next = replaceTask(tree, 0, { ...task({ id: 'M-7' }) });
    expect(codes(next)).toEqual(['M-2', 'M-7', 'M-7.1', 'M-7.1.1']);
    expect(next.tasks[0]?.dependsOn).toBe('M-7.1.1');
    expect(next.keyDates[0]?.linkedTaskId).toBe('M-7.1');
  });
});
