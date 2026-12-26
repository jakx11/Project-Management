import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { ANNEX_A_PARAMS } from '../domain/types';
import type { GeneralData } from '../model';
import { task } from '../schedule/test-fixtures';
import { createIdService } from './ids';
import { DEFAULT_SOURCE } from './params';
import { createPublisher } from './publisher';
import { createProjectRepository, PlantUnreadableError, type ProjectRepository } from './repository';
import { pmoMigrations } from './schema';
import { createProjectService, makeBuildCopy, type ProjectService } from './service';
import { fakePlant, fakePlantPort, FAKE_DATE_NAMES } from './test-plant-port';

const NOW = '2027-03-01T10:00:00.000Z';
const TODAY = '2027-03-01';

const GENERAL: GeneralData = {
  name: 'Parque de prueba',
  businessOwner: null,
  itBusinessPartner: null,
  projectManager: 'Persona Uno',
  sponsor: 'Persona Dos',
  location: 'Guatemala',
  phase: null,
  status: 'Activo',
  startDate: '2027-02-01',
  plannedEndDate: null,
  approvedBudgetUsd: null,
  executedBudgetUsd: null,
  scheduleProgressPct: null,
  pendingDecision: null,
  statusComment: null,
  projectType: null,
  scheduleMode: 'sin',
  actualStartDate: null,
  actualEndDate: null,
};

let dir: string;
let db: DatabaseSync;
let repo: ProjectRepository;
let service: ProjectService;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-plant-'));
  db = openDatabase(path.join(dir, 'pulse.db'));
  const migrated = migrate(db, pmoMigrations);
  if (!migrated.ok) throw new Error(migrated.message);
  repo = createProjectRepository(db, () => NOW, fakePlantPort);
  const publisher = createPublisher({
    repo,
    destination: () => null,
    now: () => NOW,
    buildCopy: makeBuildCopy({
      currentParams: () => ANNEX_A_PARAMS,
      author: 'ana.perez',
      appVersion: '0.1.0',
      now: () => NOW,
      today: () => TODAY,
      plant: fakePlantPort,
    }),
  });
  service = createProjectService({
    repo,
    ids: createIdService({ repo, readCopies: () => ({ copies: [], problems: [] }) }),
    publisher,
    teamParams: () => ({ params: ANNEX_A_PARAMS, source: DEFAULT_SOURCE, notice: null }),
    author: 'ana.perez',
    today: () => TODAY,
    plant: fakePlantPort,
  });
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

const createPlant = (id = 'P-001', general: GeneralData = GENERAL) => {
  const created = service.create(id, general, true);
  if (!created.ok) throw new Error(JSON.stringify(created));
  return created.value;
};
const save = (section: Parameters<ProjectService['update']>[1], rows: unknown) => {
  const saved = service.update('P-001', section, rows);
  if (!saved.ok) throw new Error(JSON.stringify(saved));
  return saved.value;
};
const storedSchedule = () => {
  const project = repo.get('P-001');
  if (project === null) throw new Error('P-001 no existe');
  return project.schedule;
};
const issuesOf = (result: ReturnType<ProjectService['update']>) =>
  !result.ok && result.code === 'Validation' ? result.issues : [];

describe('crear una planta (CA-01)', () => {
  it('nace con el documento vacío, cronograma activado sin macros, las 8 fechas clave y fase Inicio', () => {
    const view = createPlant('P-001', { ...GENERAL, startDate: null });
    expect(view.plant).toEqual(fakePlant());
    expect(view.general).toMatchObject({ scheduleMode: 'con', phase: 'Inicio', plannedEndDate: null });
    expect(view.schedule.tasks.map((t) => t.id)).toEqual(['P1-01', 'P1-02', 'P8-01']);
    expect(view.schedule.keyDates.map((k) => k.name)).toEqual(FAKE_DATE_NAMES.map(([, name]) => name));
  });

  it('CP-01: las actividades quedan guardadas, con fechas desde el inicio y sus fechas clave ligadas', () => {
    createPlant('P-001', { ...GENERAL, startDate: '2027-01-11' });
    const stored = storedSchedule();
    expect(stored.tasks.map((t) => [t.id, t.plannedStart, t.plannedEnd, t.phase])).toEqual([
      ['P1-01', '2027-01-11', '2027-01-12', 2],
      ['P1-02', '2027-01-13', '2027-01-17', 2],
      ['P8-01', '2027-01-18', '2027-01-18', 4],
    ]);
    expect(stored.keyDates.map((k) => k.linkedTaskId).filter((id) => id !== null)).toEqual(['P8-01']);
    expect(stored.keyDates.find((k) => k.name === 'Enlace de internet')?.linkedTaskId).toBe('P8-01');
  });

  it('CP-03: sin fecha de inicio, las actividades no tienen fechas', () => {
    createPlant('P-001', { ...GENERAL, startDate: null });
    expect(storedSchedule().tasks.every((t) => t.plannedStart === null && t.plannedEnd === null)).toBe(true);
  });

  it('CP-08: un proyecto normal no es planta y nace con las 4 macro', () => {
    const created = service.create('P-002', GENERAL);
    expect(created.ok && created.value.plant).toBeNull();
    expect(repo.hasPlant('P-002')).toBe(false);
  });

  it('un proyecto normal no se puede convertir en planta', () => {
    expect(service.create('P-001', GENERAL).ok).toBe(true);
    expect(issuesOf(service.update('P-001', 'plant', fakePlant()))[0]?.message).toContain(
      'no es de Plantas Nuevas',
    );
    expect(repo.get('P-001')?.plant).toBeNull();
  });
});

describe('guardar el Levantamiento (CA-14, CA-20, CA-21)', () => {
  it('COD es el fin planificado, la fase sale del paso y las fechas van al cronograma', () => {
    createPlant();
    const view = save(
      'plant',
      fakePlant({ cod: '2027-12-15', next: 9, dates: { cod: { date: '2027-12-15' } } }),
    );
    expect(view.general).toMatchObject({ plannedEndDate: '2027-12-15', phase: 'Ejecución' });
    expect(view.schedule.keyDates.at(-1)).toEqual({
      name: 'Operación comercial',
      plannedDate: '2027-12-15',
      actualDate: null,
      linkedTaskId: null,
    });
  });

  it.each([
    [1, 'Inicio'],
    [2, 'Planificación'],
    [7, 'Planificación'],
    [8, 'Ejecución'],
    [10, 'Despliegue'],
    [11, 'Despliegue'],
    [12, 'Cierre'],
    [null, 'Cierre'],
  ])('paso %s → fase %s', (next, phase) => {
    createPlant();
    expect(save('plant', fakePlant({ next })).general.phase).toBe(phase);
  });

  it('sin COD no toca el fin planificado', () => {
    createPlant('P-001', { ...GENERAL, plannedEndDate: '2027-10-01' });
    expect(save('plant', fakePlant()).general.plannedEndDate).toBe('2027-10-01');
  });

  it('conserva la fecha real, la actividad ligada y las fechas clave propias', () => {
    createPlant();
    const current = storedSchedule();
    save('schedule', {
      ...current,
      tasks: [task({ id: 'T-1' })],
      keyDates: [
        { name: 'Visita propia', plannedDate: '2027-04-01', actualDate: null, linkedTaskId: null },
        ...current.keyDates.map((k) =>
          k.name === 'Enlace de internet' ? { ...k, actualDate: '2027-05-03', linkedTaskId: 'T-1' } : k,
        ),
      ],
    });
    const view = save('plant', fakePlant({ dates: { internet: { date: '2027-05-01' } } }));
    expect(view.schedule.keyDates).toHaveLength(9);
    expect(view.schedule.keyDates[0]?.name).toBe('Visita propia');
    expect(view.schedule.keyDates.find((k) => k.name === 'Enlace de internet')).toEqual({
      name: 'Enlace de internet',
      plannedDate: '2027-05-01',
      actualDate: '2027-05-03',
      linkedTaskId: 'T-1',
    });
  });

  it('guardar el cronograma no cambia la fecha planificada de una fecha clave del Levantamiento', () => {
    createPlant();
    save('plant', fakePlant({ dates: { internet: { date: '2027-05-01' } } }));
    const current = storedSchedule();
    const view = save('schedule', {
      ...current,
      keyDates: current.keyDates.map((k) => ({ ...k, plannedDate: '2027-09-09' })),
    });
    expect(view.schedule.keyDates.find((k) => k.name === 'Enlace de internet')?.plannedDate).toBe(
      '2027-05-01',
    );
  });

  it('respeta el máximo de 12: conserva las propias, entran primero las que tienen fecha y avisa', () => {
    createPlant();
    const current = storedSchedule();
    const own = Array.from({ length: 11 }, (_, i) => ({
      name: `Propia ${String(i + 1)}`,
      plannedDate: null,
      actualDate: null,
      linkedTaskId: null,
    }));
    save('schedule', { ...current, keyDates: own });
    const view = save(
      'plant',
      fakePlant({ dates: { equipos: { date: '2027-06-01' }, cod: { date: '2027-12-01' } } }),
    );
    expect(view.schedule.keyDates).toHaveLength(12);
    expect(view.schedule.keyDates.at(-1)?.name).toBe('Equipos instalados');
    expect(view.notices.join(' ')).toContain('Operación comercial');
  });

  it('un Levantamiento sin llenar no borra las fechas ni la fase que no puso', () => {
    createPlant();
    // Como queda tras recuperar como nuevo una copia con el Levantamiento ilegible.
    const current = storedSchedule();
    repo.writeImport([
      {
        kind: 'complete',
        id: 'P-001',
        sections: {
          general: { ...GENERAL, scheduleMode: 'con', phase: 'Ejecución' },
          schedule: {
            ...current,
            keyDates: current.keyDates.map((k) => ({ ...k, plannedDate: '2027-08-08' })),
          },
        },
        before: {},
      },
    ]);
    expect(service.refresh('P-001').ok).toBe(true);
    expect(storedSchedule().keyDates.map((k) => k.plannedDate)).toEqual(Array(8).fill('2027-08-08'));
    expect(repo.get('P-001')?.general.phase).toBe('Ejecución');
    // Llenar una fecha manda sobre la suya y deja las demás.
    const view = save('plant', fakePlant({ dates: { internet: { date: '2027-05-01' } } }));
    expect(view.schedule.keyDates.map((k) => k.plannedDate).filter((d) => d === '2027-08-08')).toHaveLength(
      7,
    );
    expect(view.general.phase).toBe('Ejecución');
  });

  it('borrar una fecha clave en el Levantamiento la borra del cronograma', () => {
    createPlant();
    save('plant', fakePlant({ next: 9, dates: { internet: { date: '2027-05-01' } } }));
    const view = save('plant', fakePlant());
    expect(view.schedule.keyDates.find((k) => k.name === 'Enlace de internet')?.plannedDate).toBeNull();
    expect(view.general.phase).toBe('Inicio');
  });

  it('guardar los datos generales mantiene el COD como fin y la fase del paso', () => {
    createPlant();
    save('plant', fakePlant({ cod: '2027-12-15', next: 2 }));
    const view = save('general', { ...GENERAL, plannedEndDate: '2028-01-01', phase: 'Cierre' });
    expect(view.general).toMatchObject({ plannedEndDate: '2027-12-15', phase: 'Planificación' });
  });

  it('borra su borrador', () => {
    createPlant();
    repo.saveDraft('P-001:plant', { pct: 3 });
    save('plant', fakePlant());
    expect(repo.getDraft('P-001:plant')).toBeNull();
  });

  it('un documento inválido o un COD anterior al inicio no escriben nada', () => {
    createPlant();
    expect(issuesOf(service.update('P-001', 'plant', { schemaVersion: 1 }))).toEqual([
      { field: 'plant.pct', message: 'El avance no es válido.' },
    ]);
    expect(issuesOf(service.update('P-001', 'plant', fakePlant({ cod: '2027-01-01' })))).toEqual([
      {
        field: 'plant.dates.cod.date',
        message: 'El COD debe ser igual o posterior al inicio planificado del proyecto.',
      },
    ]);
    expect(repo.get('P-001')?.plant).toEqual(fakePlant());
  });
});

describe('inicio, COD y fin planificado', () => {
  const COD = '2027-12-01';
  const startIssue = {
    field: 'general.startDate',
    message:
      'El inicio planificado del proyecto no puede ser posterior al COD del Levantamiento (01/12/2027). Cambie primero el COD en Levantamiento > Fechas.',
  };

  it.each([
    ['con el fin anterior (el COD)', COD],
    ['con un fin posterior al inicio', '2028-06-01'],
    ['sin fin', null],
  ])('«Editar datos» no acepta un inicio posterior al COD, %s', (_label, plannedEndDate) => {
    createPlant();
    save('plant', fakePlant({ cod: COD }));
    const result = service.update('P-001', 'general', {
      ...GENERAL,
      startDate: '2028-01-01',
      plannedEndDate,
    });
    expect(issuesOf(result)).toEqual([startIssue]);
    expect(repo.get('P-001')?.general).toMatchObject({ startDate: '2027-02-01', plannedEndDate: COD });
  });

  it('con un inicio ya posterior al COD, «Editar datos» guarda lo demás y solo rechaza cambiar el inicio', () => {
    createPlant();
    save('plant', fakePlant({ cod: COD }));
    const imported = { ...GENERAL, startDate: '2028-01-01' };
    repo.writeImport([{ kind: 'complete', id: 'P-001', sections: { general: imported }, before: {} }]);
    expect(save('general', { ...imported, statusComment: 'Sin novedad' }).general.statusComment).toBe(
      'Sin novedad',
    );
    expect(issuesOf(service.update('P-001', 'general', { ...imported, startDate: '2028-02-01' }))).toEqual([
      startIssue,
    ]);
  });

  it('un inicio igual al COD se acepta, por los dos caminos', () => {
    createPlant();
    save('plant', fakePlant({ cod: '2027-02-01' }));
    const view = save('general', { ...GENERAL, startDate: '2027-02-01' });
    expect(view.general.plannedEndDate).toBe('2027-02-01');
  });

  it('si el inicio llega por otro camino, no se guarda un fin anterior a él y se avisa', () => {
    createPlant();
    save('plant', fakePlant({ cod: COD }));
    repo.writeImport([
      {
        kind: 'complete',
        id: 'P-001',
        sections: { general: { ...GENERAL, startDate: '2028-01-01' } },
        before: {},
      },
    ]);
    const refreshed = service.refresh('P-001');
    expect(repo.get('P-001')?.general.plannedEndDate).toBeNull();
    expect(refreshed.ok && refreshed.value.notices.join(' ')).toContain('anterior al inicio planificado');
  });

  it('borrar el COD borra el fin planificado que venía de él', () => {
    createPlant();
    save('plant', fakePlant({ cod: COD }));
    expect(save('plant', fakePlant()).general.plannedEndDate).toBeNull();
  });

  it('borrar el COD no borra un fin que no venía de él', () => {
    createPlant();
    save('plant', fakePlant({ cod: COD }));
    repo.updateSection('P-001', 'general', { ...GENERAL, plannedEndDate: '2028-03-01' });
    expect(save('plant', fakePlant()).general.plannedEndDate).toBe('2028-03-01');
  });
});

describe('documento dañado, ID y borrado (CA-16)', () => {
  const damage = () => db.prepare("UPDATE plant SET document = '{roto' WHERE project_id = 'P-001'").run();

  it('no esconde el proyecto de la lista, no se lee como «sin planta» y se puede sobrescribir', () => {
    createPlant();
    damage();
    expect(() => service.get('P-001')).toThrow(PlantUnreadableError);
    expect(service.list().map((p) => p.id)).toEqual(['P-001']);
    expect(repo.hasPlant('P-001')).toBe(true);
    expect(() => service.update('P-001', 'general', GENERAL)).toThrow(PlantUnreadableError);
    expect(save('plant', fakePlant({ next: 3 })).general.phase).toBe('Planificación');
  });

  it('el documento viaja al reasignar el ID y se borra con el proyecto', () => {
    createPlant();
    repo.renameId('P-001', 'P-009');
    expect(repo.get('P-009')?.plant).toEqual(fakePlant());
    repo.remove('P-009');
    expect(db.prepare('SELECT COUNT(*) AS n FROM plant').get()).toEqual({ n: 0 });
  });
});
