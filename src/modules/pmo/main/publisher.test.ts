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
  publishedCopyV1Schema,
  publishedCopyV2Schema,
  type PublishedCopyV2,
} from './published-copy';
import { createPublisher, type Destination, type Publisher } from './publisher';
import { createProjectRepository, type ProjectRepository } from './repository';
import { pmoMigrations } from './schema';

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

const copyFor = (project: Project): PublishedCopyV2 =>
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
  publisher = createPublisher({ repo, destination: () => destination, buildCopy: copyFor, now });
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
      buildCopy: (p) => ({ ...copyFor(p), meta: { ...copyFor(p).meta, author: '' } }),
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
