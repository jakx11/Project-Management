import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { DEFAULT_SCHEDULE_FIELDS, type Project } from '../model';
import { buildPublishedCopy, type PublishedCopyV1 } from './published-copy';
import { createRecovery, findOwnSubfolder, type Recovery } from './recovery';
import { createProjectRepository, draftKey, type ProjectRepository } from './repository';
import { pmoMigrations } from './schema';
import { baseProject, BROKEN, copyJsonOf, sampleTransfer } from './test-copy-v3';

const FIXTURE = path.resolve(
  __dirname,
  '../../../../fixtures/copia-publicada-v1/ana/pmo-proyecto/P-001.json',
);
const base = JSON.parse(readFileSync(FIXTURE, 'utf8')) as PublishedCopyV1;

let dir: string;
let team: string;
let db: DatabaseSync;
let repo: ProjectRepository;
let teamFolder: string | null;
let recovery: Recovery;

function publishAs(
  subfolder: string,
  id: string,
  author: string,
  name: string,
  publishedAt = base.meta.publishedAt,
) {
  const folder = path.join(team, subfolder, 'pmo-proyecto');
  mkdirSync(folder, { recursive: true });
  const copy: PublishedCopyV1 = {
    ...base,
    meta: { ...base.meta, projectId: id, author, publishedAt },
    data: { ...base.data, general: { ...base.data.general, name } },
  };
  const file = path.join(folder, `${id}.json`);
  writeFileSync(file, JSON.stringify(copy));
  return { file, copy };
}

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-rec-'));
  team = path.join(dir, 'equipo');
  mkdirSync(team);
  db = openDatabase(path.join(dir, 'pulse.db'));
  const migrated = migrate(db, pmoMigrations);
  if (!migrated.ok) throw new Error(migrated.message);
  repo = createProjectRepository(db, () => '2027-03-01T10:00:00.000Z');
  teamFolder = team;
  recovery = createRecovery({ repo, author: 'ana.perez', teamFolder: () => teamFolder });
});
afterEach(() => {
  if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
});

/** Las pruebas de una copia sin fechas vuelven con las dos vacías (CR-08). */
const undated = (t: object) => ({ ...t, scheduledDate: null, executedDate: null });

describe('recovery.scan (CA-18)', () => {
  it('CA-18: encuentra solo las copias de la persona, y lista lo ilegible', () => {
    publishAs('ana', 'P-001', 'ana.perez', 'Uno');
    publishAs('ana/2027', 'P-002', 'ana.perez', 'Dos');
    publishAs('ana', 'P-003', 'ana.perez', 'Tres');
    publishAs('luis', 'P-004', 'luis.mora', 'De Luis');
    mkdirSync(path.join(team, 'roto', 'pmo-proyecto'), { recursive: true });
    writeFileSync(path.join(team, 'roto', 'pmo-proyecto', 'P-009.json'), '{');

    const result = recovery.scan();

    expect(result.ok && result.value.found.map((f) => [f.id, f.name])).toEqual([
      ['P-001', 'Uno'],
      ['P-002', 'Dos'],
      ['P-003', 'Tres'],
    ]);
    expect(result.ok && result.value.conflicts).toEqual([]);
    expect(result.ok && result.value.invalid).toEqual([
      {
        file: path.join(team, 'roto', 'pmo-proyecto', 'P-009.json'),
        reason: 'El archivo no es un JSON válido.',
      },
    ]);
  });

  it('CA-18: un ID que ya está en la app sale como conflicto', () => {
    publishAs('ana', 'P-001', 'ana.perez', 'Uno');
    repo.create('P-001', { ...base.data.general, name: 'Local' });

    const result = recovery.scan();

    expect(result.ok && result.value.conflicts).toEqual(['P-001']);
  });

  it('dos copias propias con el mismo ID: se toma la más reciente', () => {
    publishAs('ana', 'P-001', 'ana.perez', 'Vieja', '2027-01-01T00:00:00.000Z');
    publishAs('ana/otra', 'P-001', 'ana.perez', 'Nueva', '2027-02-01T00:00:00.000Z');

    const result = recovery.scan();

    expect(result.ok && result.value.found.map((f) => f.name)).toEqual(['Nueva']);
  });

  it('sin carpeta del equipo: NoTeamFolder', () => {
    teamFolder = null;

    expect(recovery.scan()).toEqual({ ok: false, code: 'NoTeamFolder' });
  });
});

describe('recovery.apply (CA-18)', () => {
  it('la lista de verificación sobrevive el viaje de ida y vuelta (copia JSON → recuperar → copia JSON)', () => {
    const { file, copy } = publishAs('ana', 'P-001', 'ana.perez', 'Con lista');
    const withList: PublishedCopyV1 = {
      ...copy,
      data: {
        ...copy.data,
        classification: {
          ...copy.data.classification,
          techChecklist: [false, true, false, true, true, false],
          techForced: false,
        },
      },
    };
    writeFileSync(file, JSON.stringify(withList));

    expect(recovery.apply(['P-001'], [])).toEqual({
      ok: true,
      value: { restored: ['P-001'], failed: [], transferIssues: [] },
    });

    const project = repo.get('P-001');
    expect(project?.classification.techChecklist).toEqual([false, true, false, true, true, false]);
    expect(project?.classification.techForced).toBe(false);
    // Y al publicarla de nuevo, la copia lleva lo mismo.
    expect(
      buildPublishedCopy(project as Project, {
        computed: {
          ...copy.computed,
          scheduleProgressPct: null,
          progressSource: null,
          milestonesSource: 'referencia',
        },
        paramsUsed: copy.paramsUsed,
        author: 'ana.perez',
        publishedAt: copy.meta.publishedAt,
        appVersion: '1.0.0',
      }).data.classification,
    ).toEqual(withList.data.classification);
  });

  it('una copia vieja (sin los campos nuevos) se recupera en modo forzado, con el mismo valor manual', () => {
    publishAs('ana', 'P-001', 'ana.perez', 'Vieja');

    expect(recovery.apply(['P-001'], [])).toEqual({
      ok: true,
      value: { restored: ['P-001'], failed: [], transferIssues: [] },
    });

    const c = repo.get('P-001')?.classification;
    expect(c?.techForced).toBe(true);
    expect(c?.techChecklist).toBeNull();
    expect(c?.factors.techComplexity).toBe(4);
  });

  it('CA-18: base vacía y tres copias propias → los tres proyectos con los mismos datos, publicados', () => {
    const copies = [
      publishAs('ana', 'P-001', 'ana.perez', 'Uno'),
      publishAs('ana', 'P-002', 'ana.perez', 'Dos'),
      publishAs('ana', 'P-003', 'ana.perez', 'Tres'),
    ];

    expect(recovery.apply(['P-001', 'P-002', 'P-003'], [])).toEqual({
      ok: true,
      value: { restored: ['P-001', 'P-002', 'P-003'], failed: [], transferIssues: [] },
    });

    for (const { copy } of copies) {
      const project = repo.get(copy.meta.projectId);
      expect(project && { ...project.general }).toEqual({ ...copy.data.general, ...DEFAULT_SCHEDULE_FIELDS });
      // La copia de ejemplo es vieja: al leerla, el valor manual queda «forzado» y sin lista.
      expect(project?.classification).toEqual({
        ...copy.data.classification,
        techChecklist: null,
        techForced: true,
      });
      expect(project?.controlPoints).toEqual(copy.data.controlPoints);
      expect(project?.milestones).toEqual(copy.data.milestones);
      expect(project?.raid).toEqual(copy.data.raid);
      expect(project?.tests).toEqual(copy.data.tests.map(undated));
      expect(project?.benefits).toEqual(copy.data.benefits);
      expect(project?.publicationStatus).toBe('Publicado');
      expect(project?.lastPublishedAt).toBe(copy.meta.publishedAt);
      expect(project?.paramsSnapshot).toEqual(copy.paramsUsed);
    }
  });

  it('CA-18: un conflicto no se reemplaza sin replaceConflicts', () => {
    publishAs('ana', 'P-001', 'ana.perez', 'Copia');
    publishAs('ana', 'P-002', 'ana.perez', 'Dos');
    repo.create('P-001', { ...base.data.general, name: 'Local' });

    // El conflicto sin permiso se mantuvo a propósito: no es un fallo.
    expect(recovery.apply(['P-001', 'P-002'], [])).toEqual({
      ok: true,
      value: { restored: ['P-002'], failed: [], transferIssues: [] },
    });
    expect(repo.get('P-001')?.general.name).toBe('Local');
    expect(repo.get('P-002')?.general.name).toBe('Dos');
  });

  it('CA-18: con replaceConflicts se reemplaza entero y se descartan sus borradores', () => {
    publishAs('ana', 'P-001', 'ana.perez', 'Copia');
    repo.create('P-001', { ...base.data.general, name: 'Local' });
    repo.updateSection('P-001', 'tests', []);
    repo.saveDraft(draftKey('P-001', 'general'), { name: 'borrador local' });

    expect(recovery.apply(['P-001'], ['P-001'])).toEqual({
      ok: true,
      value: { restored: ['P-001'], failed: [], transferIssues: [] },
    });
    expect(repo.get('P-001')?.general.name).toBe('Copia');
    expect(repo.get('P-001')?.tests).toEqual(base.data.tests.map(undated));
    expect(repo.getDraft(draftKey('P-001', 'general'))).toBeNull();
  });

  it('ignora IDs que no son copias propias válidas', () => {
    publishAs('luis', 'P-004', 'luis.mora', 'De Luis');

    // Se informan como fallidos (no se recuperaron), con el motivo y sin rutas.
    const result = recovery.apply(['P-004', 'P-404'], ['P-004']);
    expect(result.ok && result.value.restored).toEqual([]);
    expect(result.ok && result.value.failed.map((f) => f.id)).toEqual(['P-004', 'P-404']);
    expect(result.ok && result.value.failed[1]?.reason).toContain('No se encontró una copia suya de P-404');
    expect(JSON.stringify(result)).not.toContain(team);
    expect(repo.listIds()).toEqual([]);
  });

  it('sin carpeta del equipo: NoTeamFolder', () => {
    teamFolder = null;

    expect(recovery.apply(['P-001'], [])).toEqual({ ok: false, code: 'NoTeamFolder' });
  });

  it('CA-19: el ejemplo de fixtures se recupera sin errores', () => {
    cpSync(path.dirname(path.dirname(FIXTURE)), path.join(team, 'ana'), { recursive: true });

    expect(recovery.apply(['P-001'], [])).toEqual({
      ok: true,
      value: { restored: ['P-001'], failed: [], transferIssues: [] },
    });
    expect(repo.get('P-001')?.raid).toEqual(base.data.raid);
  });

  it('una copia con un Punto de Control repetido no es válida: sale en invalid y no se recupera', () => {
    const { file, copy } = publishAs('ana', 'P-002', 'ana.perez', 'Dos');
    const first = copy.data.controlPoints[0];
    if (first === undefined) throw new Error('fixture sin PC');
    writeFileSync(file, JSON.stringify({ ...copy, data: { ...copy.data, controlPoints: [first, first] } }));

    const scan = recovery.scan();
    expect(scan.ok && scan.value.found).toEqual([]);
    expect(scan.ok && scan.value.invalid.map((p) => p.file)).toEqual([file]);
    const result = recovery.apply(['P-002'], []);
    expect(result.ok && result.value.restored).toEqual([]);
    expect(result.ok && result.value.failed.map((f) => f.id)).toEqual(['P-002']);
  });

  it('CA-27: al recuperar, el nivel de la copia queda como último nivel del proyecto', () => {
    const { file, copy } = publishAs('ana', 'P-001', 'ana.perez', 'Uno');
    writeFileSync(file, JSON.stringify({ ...copy, computed: { ...copy.computed, level: 'Estratégico' } }));

    expect(recovery.apply(['P-001'], [])).toEqual({
      ok: true,
      value: { restored: ['P-001'], failed: [], transferIssues: [] },
    });
    expect(repo.get('P-001')?.lastLevel).toBe('Estratégico');
  });

  it('si restaurar un proyecto falla, sigue con los demás y no lanza', () => {
    publishAs('ana', 'P-001', 'ana.perez', 'Uno');
    publishAs('ana', 'P-002', 'ana.perez', 'Dos');
    const failing = createRecovery({
      repo: {
        listIds: () => repo.listIds(),
        hasPlant: (id) => repo.hasPlant(id),
        restore: (id, ...rest) => {
          if (id === 'P-001') throw new Error('disco lleno');
          return repo.restore(id, ...rest);
        },
      },
      author: 'ana.perez',
      teamFolder: () => teamFolder,
    });

    const result = failing.apply(['P-001', 'P-002'], []);

    // Hallazgo (c): el fallo se informa (con motivo en español, sin texto técnico) y no cuenta como recuperado.
    expect(result).toEqual({
      ok: true,
      value: {
        restored: ['P-002'],
        transferIssues: [],
        failed: [
          {
            id: 'P-001',
            reason:
              'No se pudo guardar P-001 en la base de datos; lo que ya estaba en su app no cambió. Vuelva a intentarlo.',
          },
        ],
      },
    });
    expect(JSON.stringify(result)).not.toContain('disco lleno');
    expect(repo.listIds()).toEqual(['P-002']);
  });
});

describe('findOwnSubfolder (T032, pendiente (d) del cierre)', () => {
  it('copias propias legibles solo en la subcarpeta: esa subcarpeta', () => {
    publishAs('ana', 'P-001', 'ana.perez', 'Uno');
    publishAs('luis', 'P-002', 'luis.mora', 'De Luis');

    expect(findOwnSubfolder(team, 'ana.perez')).toBe('ana');
  });

  it('copias propias en la raíz y una copia ilegible en otra carpeta: no se adivina (null), no la raíz', () => {
    // Una copia vieja propia en la raíz se lee; las vigentes de «ana» no (OneDrive sin descargar, a medio
    // sincronizar). Elegir la raíz publicaría ahí y «Reasignar ID» dejaría la copia del ID viejo en «ana»,
    // visible para el Tablero de los demás (copia fantasma).
    publishAs('', 'P-001', 'ana.perez', 'Vieja en la raíz');
    mkdirSync(path.join(team, 'ana', 'pmo-proyecto'), { recursive: true });
    writeFileSync(path.join(team, 'ana', 'pmo-proyecto', 'P-001.json'), '');

    expect(findOwnSubfolder(team, 'ana.perez')).toBeNull();
  });

  it('cualquier copia ilegible impide adivinar: no se sabe de quién es ni dónde publicaba', () => {
    publishAs('ana', 'P-001', 'ana.perez', 'Uno');
    mkdirSync(path.join(team, 'luis', 'pmo-proyecto'), { recursive: true });
    writeFileSync(path.join(team, 'luis', 'pmo-proyecto', 'P-007.json'), '{');

    expect(findOwnSubfolder(team, 'ana.perez')).toBeNull();
  });
});

describe('recovery: la copia recuperada cumple las mismas reglas que un guardado (pendiente (f) del cierre)', () => {
  const general = base.data.general;
  it.each([
    [
      'fecha fin antes que la de inicio',
      { ...general, startDate: '2027-05-01', plannedEndDate: '2027-04-01' },
      'El fin planificado del proyecto debe ser igual o posterior al inicio planificado.',
    ],
    [
      'fecha que no existe',
      { ...general, startDate: '2027-02-30' },
      'Inicio planificado del proyecto: no es una fecha válida',
    ],
    [
      'presupuesto negativo',
      { ...general, approvedBudgetUsd: -1 },
      'Presupuesto aprobado (USD): no puede ser negativo.',
    ],
    [
      '% de avance fuera de 0 a 100',
      { ...general, scheduleProgressPct: 150 },
      '% avance del cronograma: va de 0 a 100.',
    ],
    ['nombre en blanco', { ...general, name: '   ' }, 'El nombre del proyecto es obligatorio.'],
  ])(
    '%s: no se recupera, se lista con el campo que falla y la copia queda intacta',
    (_label, bad, message) => {
      const { file, copy } = publishAs('ana', 'P-001', 'ana.perez', 'Uno');
      publishAs('ana', 'P-002', 'ana.perez', 'Dos');
      const text = JSON.stringify({ ...copy, data: { ...copy.data, general: bad } });
      writeFileSync(file, text);

      const scan = recovery.scan();
      expect(scan.ok && scan.value.found.map((f) => f.id)).toEqual(['P-002']);
      const problem = scan.ok ? scan.value.invalid.find((p) => p.file === file) : undefined;
      expect(problem?.reason).toContain('No se puede recuperar P-001');
      expect(problem?.reason).toContain(message);

      const result = recovery.apply(['P-001', 'P-002'], []);
      expect(result.ok && result.value.restored).toEqual(['P-002']);
      // El motivo del fallo es el mismo que se lista en `invalid`: dice qué campo falla, sin la ruta.
      expect(result.ok && result.value.failed).toEqual([{ id: 'P-001', reason: problem?.reason }]);
      expect(problem?.reason).not.toContain(team);
      expect(repo.listIds()).toEqual(['P-002']);
      expect(existsSync(file) && readFileSync(file, 'utf8')).toBe(text);
    },
  );

  it('una copia inválida no reemplaza el proyecto que ya está en la app, aunque se pida', () => {
    const { file, copy } = publishAs('ana', 'P-001', 'ana.perez', 'Copia');
    writeFileSync(
      file,
      JSON.stringify({
        ...copy,
        data: { ...copy.data, general: { ...copy.data.general, approvedBudgetUsd: -5 } },
      }),
    );
    repo.create('P-001', { ...base.data.general, name: 'Local' });

    const result = recovery.apply(['P-001'], ['P-001']);
    expect(result.ok && result.value.restored).toEqual([]);
    expect(result.ok && result.value.failed.map((f) => f.id)).toEqual(['P-001']);
    expect(repo.get('P-001')?.general.name).toBe('Local');
  });

  it('también valida las otras secciones: un hito con fecha inexistente no se recupera', () => {
    const { file, copy } = publishAs('ana', 'P-001', 'ana.perez', 'Uno');
    const [first] = copy.data.milestones;
    if (first === undefined) throw new Error('fixture sin hitos');
    const text = JSON.stringify({
      ...copy,
      data: { ...copy.data, milestones: [{ ...first, date: '2027-02-30' }] },
    });
    writeFileSync(file, text);

    const scan = recovery.scan();
    expect(scan.ok && scan.value.found.map((f) => f.id)).toEqual([]);
    const problem = scan.ok ? scan.value.invalid.find((p) => p.file === file) : undefined;
    expect(problem?.reason).toContain('No se puede recuperar P-001');
    expect(recovery.apply(['P-001'], [])).toEqual({
      ok: true,
      value: { restored: [], failed: [{ id: 'P-001', reason: problem?.reason }], transferIssues: [] },
    });
    expect(readFileSync(file, 'utf8')).toBe(text);
  });

  it('filas viejas con ID repetido o vacío siguen exentas: se recuperan como estaban', () => {
    const { file, copy } = publishAs('ana', 'P-001', 'ana.perez', 'Uno');
    const [first] = copy.data.milestones;
    if (first === undefined) throw new Error('fixture sin hitos');
    writeFileSync(
      file,
      JSON.stringify({
        ...copy,
        data: { ...copy.data, milestones: [first, first, { ...first, milestoneId: '' }] },
      }),
    );

    expect(recovery.apply(['P-001'], [])).toEqual({
      ok: true,
      value: { restored: ['P-001'], failed: [], transferIssues: [] },
    });
    expect(repo.get('P-001')?.milestones.map((m) => m.milestoneId)).toEqual(['H-01', 'H-01', '']);
  });
});

describe('CT-18, CT-25: recuperar copias v3 (transferencia y cierre)', () => {
  const V3 = path.resolve(__dirname, '../../../../fixtures/copia-publicada-v3/ana/pmo-proyecto');
  const putV3 = (id: string): string => {
    const folder = path.join(team, 'ana', 'pmo-proyecto');
    mkdirSync(folder, { recursive: true });
    const file = path.join(folder, `${id}.json`);
    cpSync(path.join(V3, `${id}.json`), file);
    return file;
  };

  it('CT-18: una v3 con transferencia se escanea (ID, nombre) y al recuperar reconstruye la transferencia igual', () => {
    const file = putV3('P-001');
    const before = readFileSync(file, 'utf8');

    const scan = recovery.scan();
    expect(scan.ok && scan.value.found.map((f) => [f.id, f.transferIssue])).toEqual([['P-001', null]]);
    expect(scan.ok && scan.value.invalid).toEqual([]);

    const applied = recovery.apply(['P-001'], []);
    expect(applied).toEqual({ ok: true, value: { restored: ['P-001'], failed: [], transferIssues: [] } });
    expect(repo.get('P-001')?.transfer).toEqual(sampleTransfer());
    const { project } = baseProject();
    const restored = repo.get('P-001');
    expect(restored?.general).toEqual(project.general);
    expect(restored?.schedule).toEqual(project.schedule);
    expect(restored?.publicationStatus).toBe('Publicado');
    expect(readFileSync(file, 'utf8')).toBe(before);
  });

  it.each(BROKEN.map(([id, label]) => [id, label] as const))(
    'CT-25: la v3 con la transferencia ilegible (%s, %s) se recupera SIN la transferencia, con el motivo, y el archivo no cambia',
    (id) => {
      const file = putV3(id);
      const before = readFileSync(file, 'utf8');

      const scan = recovery.scan();
      expect(scan.ok && scan.value.found.map((f) => f.id)).toEqual([id]);
      expect(scan.ok && scan.value.found[0]?.transferIssue).toMatch(/transferencia/i);
      expect(scan.ok && scan.value.invalid).toEqual([]);

      const applied = recovery.apply([id], []);
      expect(applied.ok && applied.value.restored).toEqual([id]);
      expect(applied.ok && applied.value.failed).toEqual([]);
      expect(applied.ok && applied.value.transferIssues).toEqual([
        { id, reason: expect.stringMatching(/transferencia/i) as unknown },
      ]);
      expect(repo.get(id)?.transfer).toBeNull();
      expect(repo.get(id)?.general.name).toBe(baseProject().project.general.name);
      expect(readFileSync(file, 'utf8')).toBe(before);
    },
  );

  it('recuperar una v3 sobre un proyecto que ya tenía transferencia la reemplaza entera (conflicto con permiso)', () => {
    putV3('P-001');
    repo.create('P-001', { ...base.data.general, name: 'Local' });
    repo.updateSection('P-001', 'transfer', { ...sampleTransfer(), lessons: [] });

    recovery.apply(['P-001'], ['P-001']);

    expect(repo.get('P-001')?.transfer).toEqual(sampleTransfer());
  });

  it('una v3 con un campo inválido fuera de la transferencia no se recupera: es ilegible entera', () => {
    const file = putV3('P-001');
    const copy = JSON.parse(readFileSync(file, 'utf8')) as { data: { general: { startDate: string } } };
    copy.data.general.startDate = 'ayer';
    writeFileSync(file, JSON.stringify(copy));

    const scan = recovery.scan();
    expect(scan.ok && scan.value.found).toEqual([]);
    expect(scan.ok && scan.value.invalid).toHaveLength(1);
    expect(recovery.apply(['P-001'], [])).toMatchObject({ ok: true, value: { restored: [] } });
  });

  it('las copias v1 y v2 siguen leyéndose y se recuperan sin transferencia y sin motivo', () => {
    publishAs('ana', 'P-002', 'ana.perez', 'Vieja v1');
    const v2File = path.join(team, 'ana', 'pmo-proyecto', 'P-003.json');
    cpSync(
      path.resolve(__dirname, '../../../../fixtures/copia-publicada-v2/ana/pmo-proyecto/P-001.json'),
      v2File,
    );
    const v2 = JSON.parse(readFileSync(v2File, 'utf8')) as { meta: { projectId: string } };
    v2.meta.projectId = 'P-003';
    writeFileSync(v2File, JSON.stringify(v2));

    const scan = recovery.scan();
    expect(scan.ok && scan.value.found.map((f) => [f.id, f.transferIssue])).toEqual([
      ['P-002', null],
      ['P-003', null],
    ]);
    const applied = recovery.apply(['P-002', 'P-003'], []);
    expect(applied.ok && applied.value).toEqual({
      restored: ['P-002', 'P-003'],
      failed: [],
      transferIssues: [],
    });
    expect(repo.get('P-003')?.transfer).toBeNull();
  });
});

describe('recovery.apply — modo de cronograma y fechas reales (S7 de la 1.2, 4b)', () => {
  it('4b: recuperar un proyecto «sin» cronograma restaura el modo y las fechas reales', () => {
    const { project } = baseProject();
    const sin: Project = {
      ...project,
      general: {
        ...project.general,
        scheduleMode: 'sin',
        actualStartDate: '2027-01-10',
        actualEndDate: '2027-06-30',
      },
    };
    const folder = path.join(team, 'ana', 'pmo-proyecto');
    mkdirSync(folder, { recursive: true });
    const copy = copyJsonOf(sin);
    writeFileSync(path.join(folder, 'P-001.json'), JSON.stringify(copy));

    expect(recovery.apply(['P-001'], [])).toMatchObject({ ok: true, value: { restored: ['P-001'] } });
    expect(repo.get('P-001')?.general).toMatchObject({
      scheduleMode: 'sin',
      actualStartDate: '2027-01-10',
      actualEndDate: '2027-06-30',
    });
  });

  it('4b: recuperar una copia anterior a la 1.2 deja el proyecto «con» cronograma', () => {
    publishAs('ana', 'P-001', 'ana.perez', 'Vieja');
    expect(recovery.apply(['P-001'], []).ok).toBe(true);
    expect(repo.get('P-001')?.general).toMatchObject({
      scheduleMode: 'con',
      actualStartDate: null,
      actualEndDate: null,
    });
  });
});
