import { describe, expect, it } from 'vitest';
import { diffText } from '../import/reasons';
import type { Project } from '../model';
import { scheduleIssues } from '../schedule/validate';
import { keyDate, schedule, task } from '../schedule/test-fixtures';
import type { ScheduleData } from '../schedule/types';
import type { BookProjectData, ScheduleBookRead } from './book-types';
import { planScheduleImport, type ScheduleImportPlan } from './plan';
import {
  addKeyDateLabel,
  addTaskLabel,
  baselineFillLabel,
  fillKeyDateLabel,
  fillTaskLabel,
  FILL_CUTOFF_LABEL,
  noticeBaselineNoVersion,
  noticeBaselineOtherVersion,
  noticeBookProjectMismatch,
  noticeCycle,
  noticeDependencyMissing,
  noticeDependencyOtherActivity,
  noticeDependencyToSelf,
  noticeDuplicateKeyDate,
  noticeDurationCorrected,
  noticeDurationInvalid,
  noticeKeyDateLinkMissing,
  noticeMilestoneEmpty,
  noticeMilestoneUnknown,
  noticeNotMilestoneCriterion,
  noticePercentCorrected,
  noticeProjectDatumDiffers,
  skipReasonActualDates,
  skipReasonDuplicateId,
  skipReasonNoActivity,
  skipReasonNoId,
  skipReasonPhase,
  skipReasonPlanDates,
} from './reasons';
import { bookKeyDate, bookOf, bookRow, projectOf } from './test-plan';

// T345 — pruebas de `planScheduleImport` (plan pmo-cronograma §3.4; formato-libro-cronograma §5, §8). Puro: se
// prueba con lo ya leído del libro (`ScheduleBookRead`) y el proyecto de la app. Una prueba por criterio, con su
// código en el nombre.

const TODAY = '2027-03-01';

function run(book: ScheduleBookRead, current: ScheduleData = schedule([]), over: Partial<Project> = {}) {
  const base = projectOf(current);
  // Sin valores de referencia (hitos ni % capturados a mano) salvo que la prueba los pida (CR-19).
  const project: Project = {
    ...base,
    milestones: [],
    general: { ...base.general, scheduleProgressPct: null },
    ...over,
  };
  const out = planScheduleImport(book, { project, today: TODAY });
  if ('rejected' in out) throw new Error(`rechazado: ${JSON.stringify(out)}`);
  return out;
}

const projectData = (over: Partial<BookProjectData>): Partial<BookProjectData> => ({
  present: true,
  ...over,
});
const labels = (list: { label: string }[]) => list.map((l) => l.label);

/** El plan aplicado como lo dejaría la importación: el proyecto con `next`. */
const applied = (plan: ScheduleImportPlan): ScheduleData => plan.next;

describe('CR-33 · importar sin pisar: se agrega y se llena, nunca se cambia lo que hay', () => {
  it('CR-33: un campo no vacío de la app queda igual y lo distinto del libro sale en «Distinto en el Excel»', () => {
    const current = schedule([task({ id: '1', owner: 'PMO', front: null })]);
    const plan = run(bookOf([bookRow({ id: '1', owner: 'Arquitectura', front: 'Alcance' })]), current);
    expect(plan.next.tasks[0]?.owner).toBe('PMO');
    expect(plan.next.tasks[0]?.front).toBe('Alcance');
    expect(plan.preview.differs).toEqual([
      { label: fillTaskLabel('1', 'Responsable'), app: 'PMO', book: 'Arquitectura' },
    ]);
    expect(labels(plan.preview.fills)).toEqual([fillTaskLabel('1', 'Frente')]);
    expect(plan.changed).toBe(true);
  });

  it('CR-33: 0 es un valor, no un vacío: no se llena encima y un 0 del libro llena un vacío', () => {
    const current = schedule([
      task({ id: '1', durationDays: 0, progressPct: 0 }),
      task({ id: '2', durationDays: null, progressPct: null }),
    ]);
    const plan = run(
      bookOf([
        bookRow({ id: '1', durationDays: 5, progressPct: 40 }),
        bookRow({ id: '2', durationDays: 0, progressPct: 0 }),
      ]),
      current,
    );
    expect(plan.next.tasks[0]).toMatchObject({ durationDays: 0, progressPct: 0 });
    expect(plan.next.tasks[1]).toMatchObject({ durationDays: 0, progressPct: 0 });
    expect(plan.preview.differs).toEqual([
      { label: fillTaskLabel('1', 'Duración'), app: '0', book: '5' },
      { label: fillTaskLabel('1', '% avance'), app: '0 %', book: '40 %' },
    ]);
    expect(labels(plan.preview.fills)).toEqual([
      fillTaskLabel('2', 'Duración'),
      fillTaskLabel('2', '% avance'),
    ]);
  });

  it('CR-33: la identidad es el ID recortado y sin mayúsculas; lo nuevo va al final y lo que había queda en su sitio', () => {
    const current = schedule([task({ id: 'T-1' }), task({ id: 'T-2' })]);
    const plan = run(
      bookOf([
        bookRow({ id: ' t-2 ', activity: 'Otra actividad' }),
        bookRow({ id: 'T-9', activity: 'Nueva', phase: 3 }),
      ]),
      current,
    );
    expect(plan.next.tasks.map((t) => t.id)).toEqual(['T-1', 'T-2', 'T-9']);
    expect(plan.next.tasks.slice(0, 2)).toEqual(current.tasks);
    expect(plan.preview.adds).toEqual([{ label: addTaskLabel('T-9', 'Nueva') }]);
    expect(plan.preview.differs).toEqual([
      { label: fillTaskLabel('T-2', 'Actividad'), app: 'Actividad T-2', book: 'Otra actividad' },
    ]);
    expect(plan.counts.tasksAdded).toBe(1);
  });

  it('CR-33: Hito nunca está vacío: un Sí del libro contra un No de la app es «Distinto» y no cambia nada', () => {
    const current = schedule([task({ id: '1', isMilestone: false })]);
    const plan = run(bookOf([bookRow({ id: '1', isMilestone: true })]), current);
    expect(plan.next.tasks[0]?.isMilestone).toBe(false);
    expect(plan.preview.differs).toEqual([{ label: fillTaskLabel('1', 'Hito'), app: 'No', book: 'Sí' }]);
    expect(plan.changed).toBe(false);
  });

  it('CR-33: la fecha clave se identifica por su nombre normalizado: llena lo vacío, muestra lo distinto, agrega lo nuevo', () => {
    const current = schedule([task({ id: '1' })], {
      keyDates: [keyDate({ name: 'Comité de arranque', plannedDate: '2027-01-11' })],
    });
    const plan = run(
      bookOf([bookRow({ id: '1' })], {
        keyDateRows: [
          bookKeyDate({
            name: ' COMITÉ  de arranque!',
            plannedDate: '2027-02-01',
            actualDate: '2027-01-12',
            linkedTaskId: '1',
          }),
          bookKeyDate({ name: 'Cierre', plannedDate: '2027-03-01' }),
        ],
      }),
      current,
    );
    expect(plan.next.keyDates).toEqual([
      keyDate({
        name: 'Comité de arranque',
        plannedDate: '2027-01-11',
        actualDate: '2027-01-12',
        linkedTaskId: '1',
      }),
      keyDate({ name: 'Cierre', plannedDate: '2027-03-01' }),
    ]);
    expect(plan.preview.adds).toEqual([{ label: addKeyDateLabel('Cierre') }]);
    expect(labels(plan.preview.fills)).toEqual([
      fillKeyDateLabel('Comité de arranque', 'Fecha real'),
      fillKeyDateLabel('Comité de arranque', 'Actividad ligada'),
    ]);
    expect(plan.preview.differs).toEqual([
      {
        label: fillKeyDateLabel('Comité de arranque', 'Fecha planificada'),
        app: '2027-01-11',
        book: '2027-02-01',
      },
    ]);
    expect(plan.counts).toEqual({ tasksAdded: 0, keyDatesAdded: 1, filled: 2 });
  });

  it('CR-33: la fecha de corte vacía se llena; una distinta se muestra y no se cambia', () => {
    const filled = run(bookOf([], { project: projectData({ cutoffDate: '2027-02-01' }) }), schedule([]));
    expect(filled.next.cutoffDate).toBe('2027-02-01');
    expect(labels(filled.preview.fills)).toEqual([FILL_CUTOFF_LABEL]);

    const other = run(
      bookOf([], { project: projectData({ cutoffDate: '2027-02-01' }) }),
      schedule([], { cutoffDate: '2027-02-15' }),
    );
    expect(other.next.cutoffDate).toBe('2027-02-15');
    expect(other.preview.differs).toEqual([
      { label: FILL_CUTOFF_LABEL, app: '2027-02-15', book: '2027-02-01' },
    ]);
    expect(other.changed).toBe(false);
  });

  it('CR-33: lo que cambió estaba vacío y lo agregado es un ID o un nombre nuevo (cuentas del resultado)', () => {
    const current = schedule([task({ id: '1', notes: 'Mía' })]);
    const plan = run(
      bookOf([bookRow({ id: '1', notes: 'Del libro', front: 'F' }), bookRow({ id: '2' })]),
      current,
    );
    expect(plan.next.tasks[0]).toEqual({ ...current.tasks[0], front: 'F' });
    expect(plan.counts).toEqual({ tasksAdded: 1, keyDatesAdded: 0, filled: 1 });
  });

  it('CR-33: el plan es puro: mismo libro y mismo proyecto dan el mismo plan y no se tocan las entradas', () => {
    const current = schedule([task({ id: '1', owner: 'PMO' })]);
    const book = bookOf([bookRow({ id: '1', front: 'F' }), bookRow({ id: '2' })], {
      keyDateRows: [bookKeyDate({ name: 'Cierre' })],
    });
    const project = projectOf(current);
    const frozenBook = structuredClone(book);
    const frozenProject = structuredClone(project);
    const a = planScheduleImport(book, { project, today: TODAY });
    const b = planScheduleImport(book, { project, today: '2030-01-01' });
    expect(a).toEqual(b);
    expect(book).toEqual(frozenBook);
    expect(project).toEqual(frozenProject);
  });
});

describe('CR-36 · topes sobre el resultado: se rechaza entero con las cifras', () => {
  it('CR-36: 200 tareas en el proyecto + 60 nuevas → TooManyTasks con {have, adds, cap}', () => {
    const current = schedule(Array.from({ length: 200 }, (_, i) => task({ id: `A${String(i + 1)}` })));
    const rows = Array.from({ length: 60 }, (_, i) => bookRow({ id: `B${String(i + 1)}` }));
    expect(planScheduleImport(bookOf(rows), { project: projectOf(current), today: TODAY })).toEqual({
      rejected: 'TooManyTasks',
      counts: { have: 200, adds: 60, cap: 250 },
    });
  });

  it('CR-36: 12 fechas clave + 1 nueva → TooManyKeyDates con {have, adds, cap}', () => {
    const current = schedule([], {
      keyDates: Array.from({ length: 12 }, (_, i) => keyDate({ name: `Existente ${String(i + 1)}` })),
    });
    const book = bookOf([], { keyDateRows: [bookKeyDate({ name: 'Nueva' })] });
    expect(planScheduleImport(book, { project: projectOf(current), today: TODAY })).toEqual({
      rejected: 'TooManyKeyDates',
      counts: { have: 12, adds: 1, cap: 12 },
    });
  });

  it('CR-36: justo en el tope entra (250 y 12); las filas que no se importan y las que ya existen no cuentan', () => {
    const current = schedule(Array.from({ length: 200 }, (_, i) => task({ id: `A${String(i + 1)}` })));
    const rows = [
      ...Array.from({ length: 50 }, (_, i) => bookRow({ id: `B${String(i + 1)}` })),
      bookRow({ id: 'A1' }),
      bookRow({ id: 'X', phase: null }),
      bookRow({ id: 'D' }),
      bookRow({ id: 'D' }),
    ];
    const plan = run(bookOf(rows), current);
    expect(plan.next.tasks).toHaveLength(250);
    const keyDates = Array.from({ length: 12 }, (_, i) => bookKeyDate({ name: `Fecha ${String(i + 1)}` }));
    expect(run(bookOf([], { keyDateRows: keyDates })).next.keyDates).toHaveLength(12);
  });
});

describe('CR-37 · filas inválidas, correcciones con aviso y dependencias', () => {
  it('CR-37: un ID repetido en el libro: ninguna de sus filas se importa, cada una con su motivo', () => {
    const plan = run(
      bookOf([bookRow({ id: '7', row: 6 }), bookRow({ id: ' 7 ', row: 7 }), bookRow({ id: '8', row: 8 })]),
    );
    expect(plan.next.tasks.map((t) => t.id)).toEqual(['8']);
    expect(plan.preview.skipped).toEqual([
      { label: 'Fila 6 del Excel · Tarea 7', reason: skipReasonDuplicateId('7') },
      { label: 'Fila 7 del Excel · Tarea 7', reason: skipReasonDuplicateId('7') },
    ]);
  });

  it('CR-37: fase vacía o fuera de 1 a 7, sin actividad y sin ID: la fila no se importa con su motivo', () => {
    const plan = run(
      bookOf([
        bookRow({ id: '8', row: 6, phase: null, phaseRaw: '9' }),
        bookRow({ id: '9', row: 7, phase: null }),
        bookRow({ id: '10', row: 8, activity: null }),
        bookRow({ id: null, row: 9 }),
      ]),
    );
    expect(plan.next.tasks).toEqual([]);
    expect(plan.preview.skipped).toEqual([
      { label: 'Fila 6 del Excel · Tarea 8', reason: skipReasonPhase('9') },
      { label: 'Fila 7 del Excel · Tarea 9', reason: skipReasonPhase('') },
      { label: 'Fila 8 del Excel · Tarea 10', reason: skipReasonNoActivity() },
      { label: 'Fila 9 del Excel', reason: skipReasonNoId() },
    ]);
    expect(plan.changed).toBe(false);
  });

  it('CR-37: fin planificado anterior al inicio planificado, o fin real al inicio real: la fila no se importa', () => {
    const plan = run(
      bookOf([
        bookRow({ id: '9', row: 6, plannedStart: '2027-03-10', plannedEnd: '2027-03-01' }),
        bookRow({ id: '10', row: 7, actualStart: '2027-03-10', actualEnd: '2027-03-01' }),
      ]),
    );
    expect(plan.next.tasks).toEqual([]);
    expect(plan.preview.skipped).toEqual([
      { label: 'Fila 6 del Excel · Tarea 9', reason: skipReasonPlanDates('2027-03-01', '2027-03-10') },
      { label: 'Fila 7 del Excel · Tarea 10', reason: skipReasonActualDates('2027-03-01', '2027-03-10') },
    ]);
  });

  it('CR-37: si la app ya tiene el inicio planificado y el libro solo trae un fin planificado anterior, ese fin no se llena y se avisa', () => {
    const current = schedule([task({ id: '1', plannedStart: '2027-03-10', plannedEnd: null })]);
    const plan = run(bookOf([bookRow({ id: '1', row: 6, plannedEnd: '2027-03-01', front: 'F' })]), current);
    expect(plan.next.tasks[0]?.plannedEnd).toBeNull();
    expect(plan.next.tasks[0]?.front).toBe('F');
    expect(plan.preview.skipped).toEqual([
      { label: 'Fila 6 del Excel · Tarea 1', reason: skipReasonPlanDates('2027-03-01', '2027-03-10') },
    ]);
  });

  it('CR-37: % mayor que 100 entra con 100 y aviso; duración con decimales entra redondeada y con aviso', () => {
    const plan = run(
      bookOf([
        bookRow({ id: '11', progressPct: 100, progressMark: 'clamped', progressOriginal: 120 }),
        bookRow({ id: '12', durationDays: 3, durationMark: 'rounded', durationRaw: '2,5' }),
        bookRow({ id: '13', durationDays: null, durationMark: 'invalid', durationRaw: '-3' }),
      ]),
    );
    expect(plan.next.tasks.map((t) => [t.id, t.progressPct, t.durationDays])).toEqual([
      ['11', 100, null],
      ['12', null, 3],
      ['13', null, null],
    ]);
    expect(plan.preview.notices).toEqual([
      noticePercentCorrected('11', 120),
      noticeDurationCorrected('12', 2.5, 3),
      noticeDurationInvalid('13', '-3'),
    ]);
  });

  it('CR-37: Hito vacío entra como No con un aviso agrupado; un Hito no reconocido entra como No con su aviso', () => {
    const plan = run(
      bookOf([
        bookRow({ id: '13', milestoneMark: 'empty' }),
        bookRow({ id: '14', milestoneMark: 'empty' }),
        bookRow({ id: '15', milestoneMark: 'unrecognized', milestoneRaw: 'x' }),
      ]),
    );
    expect(plan.next.tasks.map((t) => t.isMilestone)).toEqual([false, false, false]);
    expect(plan.preview.notices).toEqual([
      noticeMilestoneUnknown('15', 'x'),
      noticeMilestoneEmpty(['13', '14']),
    ]);
  });

  it('CR-37: una dependencia que no existe, de sí misma o en ciclo entra sin dependencia y con aviso', () => {
    const plan = run(
      bookOf([
        bookRow({ id: '14', dependsOn: 'X-99' }),
        bookRow({ id: '20', dependsOn: '20' }),
        bookRow({ id: '21', dependsOn: '22' }),
        bookRow({ id: '22', dependsOn: '21' }),
        bookRow({ id: '23', dependsOn: '14' }),
      ]),
    );
    expect(plan.next.tasks.map((t) => [t.id, t.dependsOn])).toEqual([
      ['14', null],
      ['20', null],
      ['21', null],
      ['22', null],
      ['23', '14'],
    ]);
    expect(plan.preview.notices).toEqual([
      noticeDependencyMissing('14', 'X-99'),
      noticeDependencyToSelf('20'),
      noticeCycle('21', '21', '22'),
      noticeCycle('22', '22', '21'),
    ]);
  });

  it('CR-37: la dependencia se evalúa sobre el cronograma resultante (a una tarea de la app o a una nueva del libro)', () => {
    const current = schedule([task({ id: '1' })]);
    const plan = run(
      bookOf([bookRow({ id: '2', dependsOn: '3' }), bookRow({ id: '3', dependsOn: '1' })]),
      current,
    );
    expect(plan.next.tasks.map((t) => [t.id, t.dependsOn])).toEqual([
      ['1', null],
      ['2', '3'],
      ['3', '1'],
    ]);
    expect(plan.preview.notices).toEqual([]);
  });

  it('CR-37: un ciclo que cierra la dependencia de una tarea de la app: solo se omite lo que traía el libro', () => {
    const current = schedule([task({ id: '1', dependsOn: '2' }), task({ id: '2' })]);
    const plan = run(bookOf([bookRow({ id: '2', dependsOn: '1' })]), current);
    expect(plan.next.tasks.map((t) => t.dependsOn)).toEqual(['2', null]);
    expect(plan.preview.notices).toEqual([noticeCycle('2', '2', '1')]);
    expect(plan.changed).toBe(false);
  });

  it('CR-37: el criterio de aceptación solo se guarda en tareas hito; en otra, no se importa y se avisa', () => {
    const plan = run(
      bookOf([
        bookRow({ id: '1', isMilestone: true, acceptanceCriteria: 'Acta firmada' }),
        bookRow({ id: '2', acceptanceCriteria: 'No cuenta' }),
      ]),
    );
    expect(plan.next.tasks.map((t) => t.acceptanceCriteria)).toEqual(['Acta firmada', null]);
    expect(plan.preview.notices).toEqual([noticeNotMilestoneCriterion('2')]);
  });

  it('CR-37: lo añadido que no pasa scheduleIssues se descarta con aviso y el resultado siempre pasa scheduleIssues', () => {
    const plan = run(
      bookOf([bookRow({ id: '1', row: 6, activity: 'x'.repeat(301) }), bookRow({ id: '2', row: 8 })]),
    );
    expect(plan.next.tasks.map((t) => t.id)).toEqual(['2']);
    expect(plan.preview.skipped).toHaveLength(1);
    expect(plan.preview.skipped[0]?.label).toBe('Fila 6 del Excel · Tarea 1');
    expect(plan.preview.skipped[0]?.reason).toMatch(/300 caracteres/);
    expect(scheduleIssues(applied(plan))).toEqual([]);
  });

  it('CR-37: un problema que el cronograma de la app ya traía no se atribuye a la importación ni la bloquea', () => {
    // El propio cronograma de la app ya viene con un problema que el libro no causa: el plan no lo agrava ni lo oculta.
    const broken = schedule([task({ id: '1', activity: 'x'.repeat(301) })]);
    const plan = run(bookOf([bookRow({ id: '2' })]), broken);
    expect(plan.next.tasks.map((t) => t.id)).toEqual(['1', '2']);
    const newIssues = scheduleIssues(plan.next).filter(
      (i) => !scheduleIssues(broken).some((b) => b.path === i.path && b.message === i.message),
    );
    expect(newIssues).toEqual([]);
  });

  it('CR-37: fechas clave: repetida en el libro gana la primera con aviso; sin nombre no se importa; actividad ligada que no existe se importa con aviso', () => {
    const plan = run(
      bookOf([bookRow({ id: '1' })], {
        keyDateRows: [
          bookKeyDate({ name: 'Cierre', row: 6, plannedDate: '2027-03-01' }),
          bookKeyDate({ name: 'CIERRE', row: 7, plannedDate: '2027-04-01' }),
          bookKeyDate({ name: null, row: 8, plannedDate: '2027-05-01' }),
          bookKeyDate({ name: 'Auditoría', row: 9, linkedTaskId: 'Z' }),
        ],
      }),
    );
    expect(plan.next.keyDates).toEqual([
      keyDate({ name: 'Cierre', plannedDate: '2027-03-01' }),
      keyDate({ name: 'Auditoría', linkedTaskId: 'Z' }),
    ]);
    expect(plan.preview.notices).toEqual([
      noticeDuplicateKeyDate('Cierre'),
      noticeKeyDateLinkMissing('Auditoría', 'Z'),
    ]);
    expect(plan.preview.skipped).toEqual([
      { label: 'Fila 8 del Excel · Fecha clave', reason: 'sin nombre.' },
    ]);
  });
});

describe('CR-38 · dependencia que en el proyecto es otra actividad', () => {
  it('CR-38: entra con la dependencia y un aviso con las dos actividades', () => {
    const current = schedule([task({ id: '1', activity: 'Levantar requisitos' })]);
    const plan = run(
      bookOf([
        bookRow({ id: '1', activity: 'Definir alcance' }),
        bookRow({ id: '5', activity: 'Probar', phase: 5, dependsOn: '1' }),
      ]),
      current,
    );
    expect(plan.next.tasks.find((t) => t.id === '5')?.dependsOn).toBe('1');
    expect(plan.preview.notices).toContain(
      noticeDependencyOtherActivity('5', '1', 'Levantar requisitos', 'Definir alcance'),
    );
  });

  it('CR-38: si la actividad es la misma no hay aviso', () => {
    const current = schedule([task({ id: '1', activity: 'Definir alcance' })]);
    const plan = run(
      bookOf([
        bookRow({ id: '1', activity: 'Definir alcance' }),
        bookRow({ id: '5', phase: 5, dependsOn: '1' }),
      ]),
      current,
    );
    expect(plan.preview.notices).toEqual([]);
  });
});

describe('CR-39 · línea base (§5.3)', () => {
  const base = (over: Partial<BookProjectData> = {}) =>
    projectData({ baselineVersion: 'v1', baselineDate: '2027-01-05', ...over });
  const dated = { baselineStart: '2027-01-04', baselineEnd: '2027-01-08' };

  it('CR-39: sin línea base y libro con versión → versión, fecha y fechas base de cada tarea', () => {
    const plan = run(
      bookOf([bookRow({ id: '1', ...dated }), bookRow({ id: '2', ...dated })], { project: base() }),
      schedule([task({ id: '1' })]),
    );
    expect(plan.next.baseline).toEqual({ version: 'v1', date: '2027-01-05' });
    expect(plan.next.tasks.map((t) => [t.baselineStart, t.baselineEnd])).toEqual([
      ['2027-01-04', '2027-01-08'],
      ['2027-01-04', '2027-01-08'],
    ]);
    expect(labels(plan.preview.fills)).toEqual([
      baselineFillLabel('v1'),
      fillTaskLabel('1', 'Inicio de línea base'),
      fillTaskLabel('1', 'Fin de línea base'),
    ]);
  });

  it('CR-39: misma versión (clave tolerante) → solo las fechas base vacías, de las que existen y de las que se agregan', () => {
    const current = schedule(
      [
        task({ id: '1', baselineStart: '2027-01-01', baselineEnd: null }),
        task({ id: '2', baselineStart: null, baselineEnd: null }),
      ],
      { baseline: { version: 'v1', date: '2027-01-05' } },
    );
    const plan = run(
      bookOf(
        [
          bookRow({ id: '1', ...dated }),
          bookRow({ id: '2', ...dated }),
          bookRow({ id: '3', phase: 2, ...dated }),
        ],
        { project: base({ baselineVersion: ' V1 ' }) },
      ),
      current,
    );
    expect(plan.next.baseline).toEqual({ version: 'v1', date: '2027-01-05' });
    expect(plan.next.tasks.map((t) => [t.baselineStart, t.baselineEnd])).toEqual([
      ['2027-01-01', '2027-01-08'],
      ['2027-01-04', '2027-01-08'],
      ['2027-01-04', '2027-01-08'],
    ]);
    expect(plan.preview.differs).toEqual([
      { label: fillTaskLabel('1', 'Inicio de línea base'), app: '2027-01-01', book: '2027-01-04' },
    ]);
  });

  it('CR-39: otra versión → ninguna fecha base (ni de las tareas nuevas) y un aviso', () => {
    const current = schedule([task({ id: '1' })], { baseline: { version: 'v1', date: '2027-01-05' } });
    const plan = run(
      bookOf([bookRow({ id: '1', ...dated }), bookRow({ id: '2', ...dated })], {
        project: base({ baselineVersion: 'v2', baselineDate: '2027-02-02' }),
      }),
      current,
    );
    expect(plan.next.baseline).toEqual({ version: 'v1', date: '2027-01-05' });
    expect(plan.next.tasks.map((t) => [t.baselineStart, t.baselineEnd])).toEqual([
      [null, null],
      [null, null],
    ]);
    expect(plan.preview.notices).toEqual([noticeBaselineOtherVersion('v2', 'v1')]);
  });

  it('CR-39: sin línea base y fechas base sin versión (propuesta) → se importan, la versión queda vacía y se avisa', () => {
    const plan = run(
      bookOf([bookRow({ id: '1', ...dated })], {
        project: projectData({ baselineVersion: null, baselineDate: '2027-01-05' }),
      }),
    );
    expect(plan.next.baseline).toEqual({ version: null, date: '2027-01-05' });
    expect(plan.next.tasks[0]).toMatchObject(dated);
    expect(plan.preview.notices).toEqual([noticeBaselineNoVersion()]);
  });

  it('CR-39: con línea base y libro sin versión ni fechas base (propuesta) → nada de la base y sin aviso', () => {
    const current = schedule([task({ id: '1', ...dated })], {
      baseline: { version: 'v1', date: '2027-01-05' },
    });
    const plan = run(
      bookOf([bookRow({ id: '1' })], { project: projectData({ baselineVersion: null, baselineDate: null }) }),
      current,
    );
    expect(plan.next).toEqual(current);
    expect(plan.preview.notices).toEqual([]);
    expect(plan.changed).toBe(false);
  });

  it('CR-39: sin línea base y libro sin nada de base → no se inventa una línea base', () => {
    const plan = run(bookOf([bookRow({ id: '1' })], { project: projectData({}) }));
    expect(plan.next.baseline).toBeNull();
  });
});

describe('CR-40 · datos del proyecto del libro: solo avisos; otro proyecto pide confirmación', () => {
  it('CR-40: un dato del proyecto distinto en el libro no se importa y sale como aviso con las dos cifras', () => {
    const plan = run(
      bookOf([bookRow({ id: '1' })], {
        project: projectData({
          name: 'Otro nombre',
          sponsor: 'Otro patrocinador',
          startDate: '2027-01-04',
          bookProjectId: 'P-001',
        }),
      }),
    );
    expect(plan.preview.notices).toEqual([
      `${noticeProjectDatumDiffers('Proyecto')} ${diffText('Proyecto de ejemplo P-001', 'Otro nombre')}`,
      `${noticeProjectDatumDiffers('Patrocinador')} ${diffText('Patrocinador Uno', 'Otro patrocinador')}`,
    ]);
    expect(plan.preview.confirmations).toEqual([]);
    expect(plan.preview.bookProjectId).toBe('P-001');
  });

  it('CR-40: el ID del libro llega recortado a 200 caracteres con «…» a la vista previa', () => {
    const plan = run(
      bookOf([bookRow({ id: '1' })], { project: projectData({ bookProjectId: 'X'.repeat(5000) }) }),
    );
    expect((plan.preview.bookProjectId ?? '').length).toBeLessThanOrEqual(200);
    expect(plan.preview.bookProjectId).toMatch(/…$/);
  });

  it('CR-40: el libro de otro proyecto pide confirmar (projectIdMismatch) y lo avisa; el mismo ID, vacío o sin hoja Proyecto no', () => {
    const rows = [bookRow({ id: '1' })];
    const other = run(bookOf(rows, { project: projectData({ bookProjectId: 'P-777' }) }));
    expect(other.preview.confirmations).toEqual(['projectIdMismatch']);
    expect(other.preview.bookProjectId).toBe('P-777');
    expect(other.preview.notices).toContain(noticeBookProjectMismatch('P-777', 'P-001'));

    for (const book of [
      bookOf(rows, { project: projectData({ bookProjectId: ' p-001 ' }) }),
      bookOf(rows, { project: projectData({ bookProjectId: null }) }),
      bookOf(rows),
    ])
      expect(run(book).preview.confirmations).toEqual([]);
  });

  it('CR-40: el ID de `_meta` vale cuando la hoja Proyecto no trae el suyo', () => {
    const plan = run(
      bookOf([bookRow({ id: '1' })], {
        meta: { type: 'pmo-cronograma', schemaVersion: '1', projectId: 'P-009' },
        project: projectData({}),
      }),
    );
    expect(plan.preview.confirmations).toEqual(['projectIdMismatch']);
    expect(plan.preview.bookProjectId).toBe('P-009');
  });

  it('CR-40: lo que `general` del proyecto tiene no se toca: el plan solo produce el cronograma', () => {
    const plan = run(
      bookOf([bookRow({ id: '1' })], { project: projectData({ name: 'Otro', bookProjectId: 'P-777' }) }),
    );
    expect(Object.keys(plan.next).sort()).toEqual(['baseline', 'cutoffDate', 'keyDates', 'tasks']);
  });

  it('CR-40: nada que importar con otro ID no pide confirmación (no hay nada que aplicar)', () => {
    const plan = run(bookOf([], { project: projectData({ bookProjectId: 'P-777' }) }));
    expect(plan.changed).toBe(false);
    expect(plan.preview.confirmations).toEqual([]);
  });

  it('CR-40: los avisos del lector pasan al principio de los avisos del plan', () => {
    const plan = run(
      bookOf([bookRow({ id: '1', durationDays: null, durationMark: 'invalid', durationRaw: 'x' })], {
        warnings: ['Aviso del archivo.'],
      }),
    );
    expect(plan.preview.notices[0]).toBe('Aviso del archivo.');
    expect(plan.preview.notices).toHaveLength(2);
  });
});

describe('CR-19 · primera tarea de un proyecto con valores de referencia', () => {
  const withMilestones: Partial<Project> = {
    milestones: [
      {
        milestoneId: 'H-1',
        name: 'Arranque',
        owner: null,
        date: null,
        acceptanceCriteria: null,
        status: null,
      },
    ],
  };
  const withPct = (pct: number | null): Partial<Project> => {
    const base = projectOf();
    return { general: { ...base.general, scheduleProgressPct: pct }, milestones: [] };
  };

  it('CR-19: sin tareas, con hitos de referencia y al menos una tarea nueva → confirmación firstTaskWithReference', () => {
    const plan = run(bookOf([bookRow({ id: '1' })]), schedule([]), withMilestones);
    expect(plan.preview.confirmations).toEqual(['firstTaskWithReference']);
  });

  it('CR-19: con solo el % de avance de referencia también pide confirmación; 0 % cuenta como valor', () => {
    expect(run(bookOf([bookRow({ id: '1' })]), schedule([]), withPct(30)).preview.confirmations).toEqual([
      'firstTaskWithReference',
    ]);
    expect(run(bookOf([bookRow({ id: '1' })]), schedule([]), withPct(0)).preview.confirmations).toEqual([
      'firstTaskWithReference',
    ]);
  });

  it('CR-19: no pide confirmación si ya hay tareas, si no hay referencia o si no se agrega ninguna tarea', () => {
    expect(
      run(bookOf([bookRow({ id: '1' })]), schedule([task({ id: '9' })]), withMilestones).preview
        .confirmations,
    ).toEqual([]);
    expect(run(bookOf([bookRow({ id: '1' })]), schedule([]), withPct(null)).preview.confirmations).toEqual(
      [],
    );
    expect(run(bookOf([]), schedule([]), withMilestones).preview.confirmations).toEqual([]);
    expect(
      run(bookOf([bookRow({ id: '1', phase: null })]), schedule([]), withMilestones).preview.confirmations,
    ).toEqual([]);
  });

  it('CR-19: con las dos confirmaciones salen en el orden de G1 §8.4 (otro proyecto, primera tarea)', () => {
    const plan = run(
      bookOf([bookRow({ id: '1' })], { project: projectData({ bookProjectId: 'P-777' }) }),
      schedule([]),
      withMilestones,
    );
    expect(plan.preview.confirmations).toEqual(['projectIdMismatch', 'firstTaskWithReference']);
  });
});

describe('CR-42 · repetir la importación: nada que importar', () => {
  const rich = (): ScheduleBookRead =>
    bookOf(
      [
        bookRow({ id: '1', owner: 'PMO', durationDays: 5, durationMark: 'rounded', durationRaw: '4,6' }),
        bookRow({
          id: '2',
          dependsOn: '1',
          milestoneMark: 'empty',
          progressPct: 100,
          progressMark: 'clamped',
          progressOriginal: 120,
        }),
        bookRow({ id: '3', dependsOn: 'X', isMilestone: true, acceptanceCriteria: 'Acta' }),
        bookRow({ id: '4', acceptanceCriteria: 'No cuenta', baselineStart: '2027-01-04' }),
        bookRow({ id: '5', dependsOn: '6' }),
        bookRow({ id: '6', dependsOn: '5' }),
        bookRow({ id: '7', phase: null, phaseRaw: '9' }),
      ],
      {
        project: projectData({ cutoffDate: '2027-02-01', baselineVersion: 'v1', baselineDate: '2027-01-05' }),
        keyDateRows: [
          bookKeyDate({ name: 'Cierre', plannedDate: '2027-03-01', linkedTaskId: 'Z' }),
          bookKeyDate({ name: 'cierre' }),
        ],
      },
    );

  it('CR-42: aplicar el plan y repetirlo con el mismo libro no cambia nada (nothingToImport)', () => {
    const first = run(rich());
    expect(first.changed).toBe(true);
    expect(first.preview.nothingToImport).toBe(false);
    const second = run(rich(), first.next);
    expect(second.changed).toBe(false);
    expect(second.preview.nothingToImport).toBe(true);
    expect(second.preview.adds).toEqual([]);
    expect(second.preview.fills).toEqual([]);
    expect(second.next).toEqual(first.next);
    expect(second.counts).toEqual({ tasksAdded: 0, keyDatesAdded: 0, filled: 0 });
  });

  it('CR-42: un libro vacío o con todo omitido también es «nada que importar»', () => {
    expect(run(bookOf([])).preview.nothingToImport).toBe(true);
    expect(run(bookOf([bookRow({ id: '1', phase: null })])).preview.nothingToImport).toBe(true);
  });
});

describe('vista previa: topes por grupo y forma del DTO', () => {
  it('CR-36: cada grupo trae a lo más 200 líneas y `truncated` dice cuántas faltan', () => {
    const rows = Array.from({ length: 250 }, (_, i) => bookRow({ id: `N${String(i + 1)}` }));
    const plan = run(bookOf(rows));
    expect(plan.preview.adds).toHaveLength(200);
    expect(plan.preview.truncated).toEqual({ adds: 50, fills: 0, differs: 0, skipped: 0, notices: 0 });
    expect(plan.next.tasks).toHaveLength(250);
    expect(plan.counts.tasksAdded).toBe(250);
  });

  it('CR-33: la vista previa no lleva token ni ruta (los pone el servicio) y no se parece a lo leído del libro', () => {
    const plan = run(bookOf([bookRow({ id: '1' })]));
    expect(Object.keys(plan.preview).sort()).toEqual([
      'adds',
      'bookProjectId',
      'confirmations',
      'differs',
      'fills',
      'nothingToImport',
      'notices',
      'projectId',
      'skipped',
      'truncated',
    ]);
    expect(plan.preview.projectId).toBe('P-001');
  });

  it('CR-37: el texto del libro entra a las etiquetas recortado a 200 caracteres con «…»', () => {
    const plan = run(bookOf([bookRow({ id: '1', activity: 'y'.repeat(250) })]));
    const label = plan.preview.adds[0]?.label ?? '';
    expect(label.endsWith('…')).toBe(true);
    expect([...label].length).toBeLessThanOrEqual('Tarea 1 · '.length + 200);
  });
});
