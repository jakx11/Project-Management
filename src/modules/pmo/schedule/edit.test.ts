import { describe, expect, it } from 'vitest';
import { computeSchedule } from './compute';
import { fixBaseline, nextTaskId, removeEffects, removeTask } from './edit';
import { keyDate, schedule, task } from './test-fixtures';

// T314: operaciones de edición del cronograma (spec pmo-cronograma CR-20, CR-24; plan §3.1). Puras: devuelven un
// cronograma nuevo y no cambian el de entrada.

const ids = (list: string[]) => list.map((id) => task({ id }));

describe('nextTaskId', () => {
  it('mayor ID numérico + 1; sin numéricos, «1»', () => {
    expect(nextTaskId(ids(['1', '3', 'x']))).toBe('4');
    expect(nextTaskId([])).toBe('1');
    expect(nextTaskId(ids(['x', 'A-2']))).toBe('1');
    expect(nextTaskId(ids([' 9 ', '10', '2']))).toBe('11');
  });

  it('IDs numéricos de 16 o más dígitos: valor exacto + 1, sin notación científica', () => {
    // 2^53 + 1: con `Number` se pierde la unidad y daría «9007199254740992».
    expect(nextTaskId(ids(['9007199254740993']))).toBe('9007199254740994');
    // 22 dígitos: con `Number` saldría «1.2345678901234568e+21».
    expect(nextTaskId(ids(['5', '1234567890123456789012']))).toBe('1234567890123456789013');
  });
});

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
      dependents: [],
      keyDates: [s.keyDates[1]],
      isMilestone: false,
    });
    expect(removeEffects(s, 'no-existe')).toEqual({ dependents: [], keyDates: [], isMilestone: false });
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
