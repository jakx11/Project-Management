import { DEFAULT_SCHEDULE_FIELDS } from '../model';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { readTeamFolder } from '../../../shared/team-folder/read';
import { ANNEX_A_PARAMS } from '../domain/types';
import type { GeneralData, Project } from '../model';
import {
  buildPublishedCopy,
  COPY_SCHEMAS,
  publishedCopyV1Schema,
  publishedCopyV2Schema,
  type PublishedCopyFile,
  type PublishedCopyV2,
} from './published-copy';
import { createPublisher, type Destination, type Publisher } from './publisher';
import { createProjectRepository, type ProjectRepository } from './repository';
import { pmoMigrations } from './schema';
import { sampleTransfer } from './test-copy-v3';
import { fakePlant, fakePlantPort } from './test-plant-port';

const FIXTURES = path.resolve(__dirname, '../../../../fixtures');

let dir: string;
let team: string;
let db: DatabaseSync;
let repo: ProjectRepository;
let destination: Destination | null;
let publisher: Publisher;
let clock = 0;
const now = () => `2026-12-04T10:00:${String(clock++).padStart(2, '0')}.000Z`;

const general: GeneralData = {
  ...DEFAULT_SCHEDULE_FIELDS,
  name: 'Modernización SCADA Planta Umaña',
  businessOwner: 'Operaciones Generación',
  itBusinessPartner: 'Luis Mora',
  projectManager: 'Ana Pérez',
  sponsor: 'Gerencia de Planta',
  location: 'Planta Umaña',
  phase: 'Ejecución',
  status: 'Activo',
  startDate: '2027-01-04',
  plannedEndDate: '2027-07-03',
  approvedBudgetUsd: 420000,
  executedBudgetUsd: 126000.5,
  scheduleProgressPct: 30,
  pendingDecision: 'Aprobar FAT',
  statusComment: 'En pruebas de fábrica',
  projectType: 'Redes OT',
};

const copyFor = (project: Project): PublishedCopyFile =>
  buildPublishedCopy(project, {
    computed: {
      level: 'Estándar',
      weightedScore: 3.37,
      health: 'Atención',
      nextControlPoint: 'PC5',
      scheduleProgressPct: 30,
      progressSource: 'referencia',
      milestonesSource: 'referencia',
    },
    paramsUsed: ANNEX_A_PARAMS,
    author: 'ana.perez',
    publishedAt: now(),
    appVersion: '0.1.0',
  });

const copyPath = (id: string, subfolder = 'ana') => path.join(team, subfolder, 'pmo-proyecto', `${id}.json`);

beforeEach(() => {
  clock = 0;
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-pub-'));
  team = path.join(dir, 'equipo');
  mkdirSync(team);
  db = openDatabase(path.join(dir, 'pulse.db'));
  const migrated = migrate(db, pmoMigrations);
  if (!migrated.ok) throw new Error(migrated.message);
  repo = createProjectRepository(db, now);
  destination = { teamFolder: team, subfolder: 'ana' };
  publisher = createPublisher({
    repo,
    destination: () => destination,
    buildCopy: copyFor,
    now,
    author: 'ana.perez',
  });
});
afterEach(() => {
  if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('publicar (CA-01)', () => {
  it('CA-01: publica una copia que identifica módulo, versión, ID, autor y fecha, y se lee de vuelta igual', () => {
    repo.create('P-001', general);

    expect(publisher.publish('P-001')).toBe('Publicado');

    const stored = JSON.parse(readFileSync(copyPath('P-001'), 'utf8')) as PublishedCopyV2;
    expect(stored.meta).toEqual({
      module: 'pmo-proyecto',
      schemaVersion: 2,
      projectId: 'P-001',
      author: 'ana.perez',
      publishedAt: expect.stringMatching(/^2026-12-04T10:00:\d\d\.000Z$/) as unknown,
      appVersion: '0.1.0',
    });
    const read = readTeamFolder(team, { module: 'pmo-proyecto', schemas: { 2: publishedCopyV2Schema } });
    expect(read.problems).toEqual([]);
    expect(read.copies[0]?.copy.data.general).toEqual(general);

    const project = repo.get('P-001');
    expect(project?.publicationStatus).toBe('Publicado');
    expect(project?.lastPublishedAt).not.toBeNull();
  });

  it('CA-01: sin subcarpeta propia, la copia va a <carpeta>/pmo-proyecto', () => {
    destination = { teamFolder: team, subfolder: null };
    repo.create('P-001', general);

    expect(publisher.publish('P-001')).toBe('Publicado');
    expect(existsSync(path.join(team, 'pmo-proyecto', 'P-001.json'))).toBe(true);
  });

  it('CA-01: volver a publicar reemplaza la copia y no deja temporales', () => {
    repo.create('P-001', general);
    publisher.publish('P-001');
    repo.updateSection('P-001', 'general', { ...general, name: 'Nombre nuevo' });

    expect(publisher.publish('P-001')).toBe('Publicado');
    expect(readdirSync(path.dirname(copyPath('P-001')))).toEqual(['P-001.json']);
    const stored = JSON.parse(readFileSync(copyPath('P-001'), 'utf8')) as PublishedCopyV2;
    expect(stored.data.general.name).toBe('Nombre nuevo');
  });

  it('una copia que no cumple el esquema v1 no se publica: queda pendiente', () => {
    repo.create('P-001', general);
    const bad = createPublisher({
      repo,
      destination: () => destination,
      buildCopy: (p) => ({ ...copyFor(p), meta: { ...copyFor(p).meta, author: '' } }) as PublishedCopyFile,
      now,
    });

    expect(bad.publish('P-001')).toBe('Pendiente de publicar');
    expect(existsSync(copyPath('P-001'))).toBe(false);
  });

  it('un proyecto que no existe: NotFound', () => {
    expect(() => publisher.publish('P-404')).toThrow('El proyecto P-404 no existe.');
  });

  it.each([['..'], ['../fuera'], ['a/../../fuera'], [path.resolve('/otra')]])(
    'una subcarpeta que sale de la carpeta del equipo (%s) no se usa: queda pendiente',
    (subfolder) => {
      destination = { teamFolder: team, subfolder };
      repo.create('P-001', general);

      expect(publisher.publish('P-001')).toBe('Pendiente de publicar');
      expect(readdirSync(dir).sort()).toEqual(['equipo', 'pulse.db', 'pulse.db-shm', 'pulse.db-wal']);
    },
  );
});

describe('publicar no pisa la copia de otro autor (hallazgo (a), decisión 2026-12-11)', () => {
  /** Copia publicada de otra persona con el mismo ID, en el mismo sitio donde publica esta app. */
  const foreignCopy = (id: string, subfolder: string | null) => {
    repo.create(id, general);
    const project = repo.get(id) as Project;
    const copy = copyFor(project);
    const theirs = { ...copy, meta: { ...copy.meta, author: 'luis.mora' } };
    const file = path.join(team, subfolder ?? '', 'pmo-proyecto', `${id}.json`);
    mkdirSync(path.dirname(file), { recursive: true });
    const text = `${JSON.stringify(theirs, null, 2)}\n`;
    writeFileSync(file, text);
    return { file, text };
  };

  it.each([
    ['en la raíz', null],
    ['en la subcarpeta del mismo nombre', 'ana'],
  ])('%s: la copia de luis.mora queda intacta y el proyecto queda pendiente', (_label, subfolder) => {
    destination = { teamFolder: team, subfolder };
    const { file, text } = foreignCopy('P-003', subfolder);

    expect(publisher.publish('P-003')).toBe('Pendiente de publicar');
    expect(readFileSync(file, 'utf8')).toBe(text);
    expect(repo.get('P-003')?.publicationStatus).toBe('Pendiente de publicar');
    expect(repo.get('P-003')?.lastPublishedAt).toBeNull();
    // El reintento tampoco la pisa.
    expect(publisher.retryPending()).toEqual({ published: [], pending: ['P-003'] });
    expect(readFileSync(file, 'utf8')).toBe(text);
  });

  it('una copia que no se puede leer (más de 5 MiB) no se sobrescribe: el proyecto queda pendiente', () => {
    repo.create('P-001', general);
    mkdirSync(path.dirname(copyPath('P-001')), { recursive: true });
    const big = Buffer.alloc(5 * 1024 * 1024 + 1, 0x20);
    writeFileSync(copyPath('P-001'), big);

    expect(publisher.publish('P-001')).toBe('Pendiente de publicar');
    expect(readFileSync(copyPath('P-001')).equals(big)).toBe(true);
    expect(repo.get('P-001')?.publicationStatus).toBe('Pendiente de publicar');
  });

  it('una copia propia (mismo autor) se sigue reemplazando', () => {
    repo.create('P-001', general);
    publisher.publish('P-001');
    repo.updateSection('P-001', 'general', { ...general, name: 'Otra vez' });

    expect(publisher.publish('P-001')).toBe('Publicado');
    expect((JSON.parse(readFileSync(copyPath('P-001'), 'utf8')) as PublishedCopyV2).data.general.name).toBe(
      'Otra vez',
    );
  });

  it('un archivo dañado a mano (no se sabe de quién es) se reemplaza, como dice la spec', () => {
    repo.create('P-001', general);
    mkdirSync(path.dirname(copyPath('P-001')), { recursive: true });
    writeFileSync(copyPath('P-001'), '{ roto');

    expect(publisher.publish('P-001')).toBe('Publicado');
    expect((JSON.parse(readFileSync(copyPath('P-001'), 'utf8')) as PublishedCopyV2).meta.author).toBe(
      'ana.perez',
    );
  });
});

describe('cola «Pendiente de publicar» (CA-17)', () => {
  it('CA-17: con la carpeta no disponible el cambio queda en la app y pendiente; al volver se publica', () => {
    repo.create('P-001', general);
    const hidden = `${team}-desconectada`;
    renameSync(team, hidden);

    expect(publisher.publish('P-001')).toBe('Pendiente de publicar');
    expect(repo.get('P-001')?.general.name).toBe(general.name);
    expect(repo.get('P-001')?.publicationStatus).toBe('Pendiente de publicar');
    expect(existsSync(team)).toBe(false);

    renameSync(hidden, team);
    expect(publisher.retryPending()).toEqual({ published: ['P-001'], pending: [] });
    expect(repo.get('P-001')?.publicationStatus).toBe('Publicado');
    expect(existsSync(copyPath('P-001'))).toBe(true);
  });

  it('CA-17: sin carpeta elegida también queda pendiente', () => {
    destination = null;
    repo.create('P-001', general);

    expect(publisher.publish('P-001')).toBe('Pendiente de publicar');
    expect(publisher.retryPending()).toEqual({ published: [], pending: ['P-001'] });
  });

  it('CA-17: el reintento solo toca los pendientes', () => {
    repo.create('P-001', general);
    repo.create('P-002', general);
    publisher.publish('P-001');
    destination = null;
    publisher.publish('P-002');
    destination = { teamFolder: team, subfolder: 'ana' };
    const before = repo.get('P-001')?.lastPublishedAt;

    expect(publisher.retryPending()).toEqual({ published: ['P-002'], pending: [] });
    expect(repo.get('P-001')?.lastPublishedAt).toBe(before);
  });

  it('CA-17: un proyecto recién creado está pendiente hasta que se publica', () => {
    repo.create('P-001', general);

    expect(repo.get('P-001')?.publicationStatus).toBe('Pendiente de publicar');
  });
});

describe('quitar la copia propia (CA-26)', () => {
  it('borra solo la copia propia de ese ID', () => {
    repo.create('P-001', general);
    publisher.publish('P-001');
    mkdirSync(path.join(team, 'luis', 'pmo-proyecto'), { recursive: true });
    writeFileSync(copyPath('P-001', 'luis'), '{}');

    expect(publisher.unpublish('P-001')).toBe(true);
    expect(existsSync(copyPath('P-001'))).toBe(false);
    expect(existsSync(copyPath('P-001', 'luis'))).toBe(true);
  });

  it('un ID con otro formato o sin carpeta no borra nada', () => {
    repo.create('P-001', general);
    publisher.publish('P-001');

    expect(publisher.unpublish('../ana/pmo-proyecto/P-001')).toBe(false);
    expect(existsSync(copyPath('P-001'))).toBe(true);
    destination = null;
    expect(publisher.unpublish('P-001')).toBe(false);
  });
});

describe('quitar la copia propia no borra la de otro autor (decisión 2026-12-11)', () => {
  it('una copia de otra persona en el sitio propio no se borra', () => {
    repo.create('P-001', general);
    publisher.publish('P-001');
    const copy = JSON.parse(readFileSync(copyPath('P-001'), 'utf8')) as PublishedCopyV2;
    const theirs = JSON.stringify({ ...copy, meta: { ...copy.meta, author: 'luis.mora' } });
    writeFileSync(copyPath('P-001'), theirs);

    expect(publisher.unpublish('P-001')).toBe(true);
    expect(readFileSync(copyPath('P-001'), 'utf8')).toBe(theirs);
  });

  it('un archivo que no dice su autor no se borra: no se puede probar que sea propio', () => {
    mkdirSync(path.dirname(copyPath('P-001')), { recursive: true });
    writeFileSync(copyPath('P-001'), '{ roto');

    expect(publisher.unpublish('P-001')).toBe(false);
    expect(readFileSync(copyPath('P-001'), 'utf8')).toBe('{ roto');
  });
});

describe('cambiar de subcarpeta mueve las copias (hallazgo (b), decisión 2026-12-11)', () => {
  /** La subcarpeta anterior, en la carpeta del equipo de la prueba. */
  const from = (subfolder: string | null): Destination => ({ teamFolder: team, subfolder });
  const read = (id: string, subfolder: string) =>
    JSON.parse(readFileSync(copyPath(id, subfolder), 'utf8')) as PublishedCopyV2;

  it('vuelve a publicar en la nueva y retira de la anterior solo las copias propias de esos IDs', () => {
    repo.create('P-001', general);
    repo.create('P-002', general);
    publisher.publish('P-001');
    publisher.publish('P-002');
    // En la subcarpeta anterior hay además una copia de otra persona (con otro ID) que no se toca.
    writeFileSync(
      copyPath('P-009'),
      JSON.stringify({
        ...read('P-001', 'ana'),
        meta: { ...read('P-001', 'ana').meta, projectId: 'P-009', author: 'luis.mora' },
      }),
    );

    destination = { teamFolder: team, subfolder: 'nueva' };
    expect(publisher.moveFrom(from('ana'))).toEqual({ published: ['P-001', 'P-002'], pending: [] });

    expect(read('P-001', 'nueva').meta.author).toBe('ana.perez');
    expect(read('P-002', 'nueva').meta.author).toBe('ana.perez');
    expect(readdirSync(path.join(team, 'ana', 'pmo-proyecto'))).toEqual(['P-009.json']);
    expect(repo.get('P-001')?.publicationStatus).toBe('Publicado');
  });

  it('de la raíz a una subcarpeta y de vuelta', () => {
    destination = { teamFolder: team, subfolder: null };
    repo.create('P-001', general);
    publisher.publish('P-001');

    destination = { teamFolder: team, subfolder: 'ana' };
    publisher.moveFrom(from(null));
    expect(existsSync(path.join(team, 'pmo-proyecto', 'P-001.json'))).toBe(false);
    expect(existsSync(copyPath('P-001'))).toBe(true);

    destination = { teamFolder: team, subfolder: '' };
    publisher.moveFrom(from('ana'));
    expect(existsSync(copyPath('P-001'))).toBe(false);
    expect(existsSync(path.join(team, 'pmo-proyecto', 'P-001.json'))).toBe(true);
  });

  it('una copia de otra persona con el mismo ID en la subcarpeta anterior nunca se borra', () => {
    repo.create('P-001', general);
    publisher.publish('P-001');
    const theirs = JSON.stringify({
      ...read('P-001', 'ana'),
      meta: { ...read('P-001', 'ana').meta, author: 'luis.mora' },
    });
    writeFileSync(copyPath('P-001'), theirs);

    destination = { teamFolder: team, subfolder: 'nueva' };
    publisher.moveFrom(from('ana'));

    expect(readFileSync(copyPath('P-001'), 'utf8')).toBe(theirs);
    expect(read('P-001', 'nueva').meta.author).toBe('ana.perez');
  });

  it('la misma subcarpeta (aunque cambie de mayúsculas en Windows) no borra nada', () => {
    repo.create('P-001', general);
    publisher.publish('P-001');

    destination = { teamFolder: team, subfolder: 'ana' };
    // Nada que mover: no se vuelve a publicar ni se retira nada.
    expect(publisher.moveFrom(from('ana'))).toEqual({ published: [], pending: [] });
    expect(existsSync(copyPath('P-001'))).toBe(true);
    if (process.platform === 'win32') {
      destination = { teamFolder: team, subfolder: 'ANA' };
      publisher.moveFrom(from('ana'));
      expect(existsSync(copyPath('P-001'))).toBe(true);
    }
  });

  it('si escribir en la nueva falla, no se borra nada de la anterior y queda pendiente; al volver la carpeta se mueve', () => {
    repo.create('P-001', general);
    publisher.publish('P-001');
    const before = readFileSync(copyPath('P-001'), 'utf8');
    // La subcarpeta nueva no se puede crear: hay un archivo con ese nombre.
    writeFileSync(path.join(team, 'nueva'), 'estorbo');

    destination = { teamFolder: team, subfolder: 'nueva' };
    expect(publisher.moveFrom(from('ana'))).toEqual({ published: [], pending: ['P-001'] });
    expect(readFileSync(copyPath('P-001'), 'utf8')).toBe(before);
    expect(repo.get('P-001')?.publicationStatus).toBe('Pendiente de publicar');

    rmSync(path.join(team, 'nueva'));
    expect(publisher.retryPending()).toEqual({ published: ['P-001'], pending: [] });
    expect(existsSync(copyPath('P-001'))).toBe(false);
    expect(existsSync(copyPath('P-001', 'nueva'))).toBe(true);
  });

  it('si no se puede retirar la copia anterior, el proyecto queda pendiente y nada se borra', () => {
    repo.create('P-001', general);
    publisher.publish('P-001');
    // En lugar de la copia hay algo que no se puede leer (una carpeta con ese nombre).
    rmSync(copyPath('P-001'));
    mkdirSync(copyPath('P-001'));

    destination = { teamFolder: team, subfolder: 'nueva' };
    expect(publisher.moveFrom(from('ana'))).toEqual({ published: [], pending: ['P-001'] });
    expect(existsSync(copyPath('P-001'))).toBe(true);
    expect(repo.get('P-001')?.publicationStatus).toBe('Pendiente de publicar');
  });

  it('tras un retiro fallido el ID sigue anotado y un reintento posterior lo retira', () => {
    repo.create('P-001', general);
    publisher.publish('P-001');
    const own = readFileSync(copyPath('P-001'), 'utf8');
    // Por un momento la copia anterior no se puede leer (en su lugar hay una carpeta con ese nombre).
    rmSync(copyPath('P-001'));
    mkdirSync(copyPath('P-001'));

    destination = { teamFolder: team, subfolder: 'nueva' };
    expect(publisher.moveFrom(from('ana'))).toEqual({ published: [], pending: ['P-001'] });
    expect(repo.getPreference('publishMovesPending')).toContain('P-001');

    // Vuelve la copia propia, legible: el reintento la retira.
    rmSync(copyPath('P-001'), { recursive: true });
    writeFileSync(copyPath('P-001'), own);
    expect(publisher.retryPending()).toEqual({ published: ['P-001'], pending: [] });
    expect(existsSync(copyPath('P-001'))).toBe(false);
    expect(repo.getPreference('publishMovesPending') ?? '').not.toContain('P-001');
  });

  it('revisión 1: un retiro pendiente de otra carpeta del equipo nunca se ejecuta en la nueva', () => {
    repo.create('P-001', general);
    publisher.publish('P-001');
    // Mover de «ana» a «nueva» con la carpeta T1 desconectada: queda anotado retirar T1/ana/P-001.
    const hidden = `${team}-desconectada`;
    renameSync(team, hidden);
    destination = { teamFolder: team, subfolder: 'nueva' };
    publisher.moveFrom(from('ana'));
    // La persona cambia a otra carpeta del equipo (T2), que también tiene una copia propia en «ana».
    const t2 = path.join(dir, 'equipo2');
    mkdirSync(path.join(t2, 'ana', 'pmo-proyecto'), { recursive: true });
    const inT2 = path.join(t2, 'ana', 'pmo-proyecto', 'P-001.json');
    writeFileSync(inT2, readFileSync(path.join(hidden, 'ana', 'pmo-proyecto', 'P-001.json')));
    destination = { teamFolder: t2, subfolder: 'nueva' };

    expect(publisher.retryPending()).toEqual({ published: ['P-001'], pending: [] });
    expect(existsSync(inT2)).toBe(true);
    expect(existsSync(path.join(t2, 'nueva', 'pmo-proyecto', 'P-001.json'))).toBe(true);
  });

  it('revisión 1: lo pendiente de un ID que ya no está en la app se purga', () => {
    repo.create('P-001', general);
    publisher.publish('P-001');
    const hidden = `${team}-desconectada`;
    renameSync(team, hidden);
    destination = { teamFolder: team, subfolder: 'nueva' };
    publisher.moveFrom(from('ana'));
    expect(repo.getPreference('publishMovesPending')).toContain('P-001');

    repo.renameId('P-001', 'P-005');
    publisher.retryPending();

    expect(repo.getPreference('publishMovesPending') ?? '').not.toContain('P-001');
  });

  it.each([['constructor'], ['toString'], ['__proto__']])(
    'revisión 2: una subcarpeta anterior llamada %s no rompe nada',
    (name) => {
      destination = { teamFolder: team, subfolder: name };
      repo.create('P-001', general);
      publisher.publish('P-001');

      destination = { teamFolder: team, subfolder: 'ana' };
      expect(publisher.moveFrom(from(name))).toEqual({ published: ['P-001'], pending: [] });
      expect(existsSync(copyPath('P-001', name))).toBe(false);
      expect(existsSync(copyPath('P-001'))).toBe(true);
    },
  );

  it('revisión 3: si solo falta retirar, el reintento no vuelve a escribir la copia nueva', () => {
    repo.create('P-001', general);
    publisher.publish('P-001');
    const own = readFileSync(copyPath('P-001'), 'utf8');
    rmSync(copyPath('P-001'));
    mkdirSync(copyPath('P-001'));
    destination = { teamFolder: team, subfolder: 'nueva' };
    publisher.moveFrom(from('ana'));
    const written = readFileSync(copyPath('P-001', 'nueva'), 'utf8');
    const at = repo.get('P-001')?.lastPublishedAt;
    rmSync(copyPath('P-001'), { recursive: true });
    writeFileSync(copyPath('P-001'), own);

    expect(publisher.retryPending()).toEqual({ published: ['P-001'], pending: [] });
    expect(readFileSync(copyPath('P-001', 'nueva'), 'utf8')).toBe(written);
    expect(repo.get('P-001')?.lastPublishedAt).toBe(at);
    expect(existsSync(copyPath('P-001'))).toBe(false);
  });

  it.each([
    ['no se puede leer', () => mkdirSync(copyPath('P-001'))],
    ['no dice su autor', () => writeFileSync(copyPath('P-001'), '{ roto')],
  ])(
    'revisión 3: una copia anterior que %s no se borra; tras 5 intentos se deja de esperar y queda publicado',
    (_label, spoil) => {
      repo.create('P-001', general);
      publisher.publish('P-001');
      rmSync(copyPath('P-001'));
      spoil();
      destination = { teamFolder: team, subfolder: 'nueva' };
      expect(publisher.moveFrom(from('ana'))).toEqual({ published: [], pending: ['P-001'] });
      // Margen para que OneDrive termine de descargarla: 5 intentos en total.
      for (let i = 0; i < 3; i += 1)
        expect(publisher.retryPending()).toEqual({ published: [], pending: ['P-001'] });

      expect(publisher.retryPending()).toEqual({ published: ['P-001'], pending: [] });
      expect(existsSync(copyPath('P-001'))).toBe(true);
      expect(repo.get('P-001')?.publicationStatus).toBe('Publicado');
      expect(repo.getPreference('publishMovesPending') ?? '').not.toContain('P-001');
      expect(publisher.retryPending()).toEqual({ published: [], pending: [] });
    },
  );

  it('ronda 2: una edición después de un retiro fallido se escribe antes de solo retirar (CA-17)', () => {
    repo.create('P-001', general);
    publisher.publish('P-001');
    const own = readFileSync(copyPath('P-001'), 'utf8');
    rmSync(copyPath('P-001'));
    mkdirSync(copyPath('P-001'));
    destination = { teamFolder: team, subfolder: 'nueva' };
    expect(publisher.moveFrom(from('ana'))).toEqual({ published: [], pending: ['P-001'] });
    // La persona edita con la carpeta desconectada: queda pendiente sin escribir.
    repo.updateSection('P-001', 'general', { ...general, name: 'Editado' });
    const hidden = `${team}-desconectada`;
    renameSync(team, hidden);
    expect(publisher.publish('P-001')).toBe('Pendiente de publicar');
    renameSync(hidden, team);
    rmSync(copyPath('P-001'), { recursive: true });
    writeFileSync(copyPath('P-001'), own);

    expect(publisher.retryPending()).toEqual({ published: ['P-001'], pending: [] });
    expect(
      (JSON.parse(readFileSync(copyPath('P-001', 'nueva'), 'utf8')) as PublishedCopyV2).data.general.name,
    ).toBe('Editado');
    expect(existsSync(copyPath('P-001'))).toBe(false);
  });

  it('lo pendiente de mover sobrevive a reabrir la app (se guarda en la base)', () => {
    repo.create('P-001', general);
    publisher.publish('P-001');
    const hidden = `${team}-desconectada`;
    renameSync(team, hidden);
    destination = { teamFolder: team, subfolder: 'nueva' };
    expect(publisher.moveFrom(from('ana'))).toEqual({ published: [], pending: ['P-001'] });

    renameSync(hidden, team);
    const reopened = createPublisher({
      repo,
      destination: () => destination,
      buildCopy: copyFor,
      now,
      author: 'ana.perez',
    });
    expect(reopened.retryPending()).toEqual({ published: ['P-001'], pending: [] });
    expect(existsSync(copyPath('P-001'))).toBe(false);
    expect(existsSync(copyPath('P-001', 'nueva'))).toBe(true);
  });

  it('un proyecto nunca publicado no deja nada que retirar', () => {
    repo.create('P-001', general);

    destination = { teamFolder: team, subfolder: 'nueva' };
    expect(publisher.moveFrom(from('ana'))).toEqual({ published: ['P-001'], pending: [] });
    expect(existsSync(copyPath('P-001', 'nueva'))).toBe(true);
  });

  it('«Reasignar ID» con el movimiento a medias retira también la copia del ID viejo en la subcarpeta anterior', () => {
    repo.create('P-001', general);
    publisher.publish('P-001');
    writeFileSync(path.join(team, 'nueva'), 'estorbo');
    destination = { teamFolder: team, subfolder: 'nueva' };
    publisher.moveFrom(from('ana'));
    rmSync(path.join(team, 'nueva'));

    expect(publisher.unpublish('P-001')).toBe(true);
    expect(existsSync(copyPath('P-001'))).toBe(false);
  });
});

describe('ejemplo de copia v1 en fixtures (CA-19)', () => {
  it('CA-19: el ejemplo de copia publicada v1 se lee sin errores', () => {
    const read = readTeamFolder(path.join(FIXTURES, 'copia-publicada-v1'), {
      module: 'pmo-proyecto',
      schemas: { 1: publishedCopyV1Schema },
    });

    expect(read.problems).toEqual([]);
    expect(read.copies.map((c) => c.copy.meta.projectId)).toEqual(['P-001']);
    expect(read.copies[0]?.copy.data.raid.length).toBeGreaterThan(0);
  });
});

describe('una transferencia ilegible en la base no frena la cola de publicación (T416)', () => {
  const corrupt = (id: string) =>
    db
      .prepare('INSERT INTO transfer (project_id, document, updated_at) VALUES (?, ?, ?)')
      .run(id, '{dañado', '2027-01-04T10:00:00Z');

  it('el proyecto afectado queda pendiente (no se publica sin su transferencia) y los demás se publican', () => {
    repo.create('P-001', general);
    repo.create('P-002', general);
    repo.setPublication('P-001', 'Pendiente de publicar', null);
    repo.setPublication('P-002', 'Pendiente de publicar', null);
    corrupt('P-001');

    expect(publisher.retryPending()).toEqual({ published: ['P-002'], pending: ['P-001'] });
    expect(existsSync(copyPath('P-001'))).toBe(false);
    expect(existsSync(copyPath('P-002'))).toBe(true);
    expect(repo.getIgnoringTransfer('P-001')?.publicationStatus).toBe('Pendiente de publicar');
  });

  it('publicar un proyecto con transferencia dañada lo deja pendiente y no lanza ni escribe la copia', () => {
    repo.create('P-001', general);
    corrupt('P-001');

    expect(publisher.publish('P-001')).toBe('Pendiente de publicar');
    expect(existsSync(copyPath('P-001'))).toBe(false);
    expect(repo.getIgnoringTransfer('P-001')?.publicationStatus).toBe('Pendiente de publicar');
  });

  it('cambiar de subcarpeta tampoco se cae: anota la mudanza del proyecto afectado', () => {
    repo.create('P-001', general);
    publisher.publish('P-001');
    corrupt('P-001');
    destination = { teamFolder: team, subfolder: 'otra' };

    expect(() => publisher.moveFrom({ teamFolder: team, subfolder: 'ana' })).not.toThrow();
    expect(repo.getIgnoringTransfer('P-001')?.publicationStatus).toBe('Pendiente de publicar');
  });
});

describe('T421: la autocomprobación usa el esquema de la versión que se acaba de escribir (CT-18, CT-25)', () => {
  const withTransfer = (): Project => {
    repo.create('P-001', general);
    repo.updateSection('P-001', 'transfer', sampleTransfer());
    return repo.get('P-001') as Project;
  };

  it('CT-18: un proyecto con transferencia publica una v3, que se lee de vuelta con la transferencia igual', () => {
    withTransfer();
    const v3Publisher = createPublisher({
      repo,
      destination: () => destination,
      buildCopy: copyFor,
      now,
      author: 'ana.perez',
    });

    expect(v3Publisher.publish('P-001')).toBe('Publicado');

    const stored = JSON.parse(readFileSync(copyPath('P-001'), 'utf8')) as PublishedCopyFile;
    expect(stored.meta.schemaVersion).toBe(3);
    const read = readTeamFolder(team, { module: 'pmo-proyecto', schemas: COPY_SCHEMAS });
    expect(read.problems).toEqual([]);
    expect(read.copies[0]?.copy.transfer).toEqual(sampleTransfer());
    expect(read.copies[0]?.copy.transferIssue).toBeNull();
  });

  it('CT-25: una v3 cuya transferencia no se lee de vuelta no se publica: queda pendiente y no se escribe nada', () => {
    withTransfer();
    const broken = createPublisher({
      repo,
      destination: () => destination,
      buildCopy: (p) => {
        const copy = copyFor(p);
        if (copy.meta.schemaVersion !== 3) throw new Error('la prueba espera una v3');
        return {
          ...copy,
          data: { ...copy.data, transfer: { ...sampleTransfer(), indicators: undefined } as never },
        } as PublishedCopyFile;
      },
      now,
      author: 'ana.perez',
    });

    expect(broken.publish('P-001')).toBe('Pendiente de publicar');
    expect(existsSync(copyPath('P-001'))).toBe(false);
  });

  it('un proyecto sin transferencia sigue publicando la v2 con el esquema v2', () => {
    repo.create('P-001', general);

    expect(publisher.publish('P-001')).toBe('Publicado');

    const stored = JSON.parse(readFileSync(copyPath('P-001'), 'utf8')) as PublishedCopyFile;
    expect(stored.meta.schemaVersion).toBe(2);
  });
});

describe('un Levantamiento que no se puede leer', () => {
  it('deja ese proyecto pendiente y publica los demás', () => {
    const plants = createProjectRepository(db, now, fakePlantPort);
    const retrying = createPublisher({
      repo: plants,
      destination: () => destination,
      buildCopy: copyFor,
      now,
      author: 'ana.perez',
    });
    plants.create('P-001', general, fakePlant());
    plants.create('P-002', general);
    db.prepare("UPDATE plant SET document = '{roto' WHERE project_id = 'P-001'").run();

    expect(retrying.retryPending()).toEqual({ published: ['P-002'], pending: ['P-001'] });
    expect(existsSync(copyPath('P-001'))).toBe(false);
    expect(existsSync(copyPath('P-002'))).toBe(true);
  });
});
