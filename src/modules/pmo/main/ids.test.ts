import { DEFAULT_SCHEDULE_FIELDS } from '../model';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import type { GeneralData } from '../model';
import { createIdService, nextFreeId, readPublishedIds, type IdService } from './ids';
import { createProjectRepository, draftKey, type ProjectRepository } from './repository';
import { pmoMigrations } from './schema';

let dir: string;
let team: string;
let db: DatabaseSync;
let repo: ProjectRepository;
let folderAvailable: boolean;
let ids: IdService;

const general = (name: string): GeneralData => ({
  ...DEFAULT_SCHEDULE_FIELDS,
  name,
  businessOwner: null,
  itBusinessPartner: null,
  projectManager: null,
  sponsor: null,
  location: null,
  phase: null,
  status: null,
  startDate: null,
  plannedEndDate: null,
  approvedBudgetUsd: null,
  executedBudgetUsd: null,
  scheduleProgressPct: null,
  pendingDecision: null,
  statusComment: null,
  projectType: null,
});

function publish(relativeFolder: string, id: string, author: string, extra: object = {}): string {
  const folder = path.join(team, relativeFolder, 'pmo-proyecto');
  mkdirSync(folder, { recursive: true });
  const file = path.join(folder, `${id}.json`);
  const meta = {
    module: 'pmo-proyecto',
    schemaVersion: 1,
    projectId: id,
    author,
    publishedAt: '2026-12-04T10:00:00Z',
  };
  writeFileSync(file, JSON.stringify({ meta, data: { general: general(`Proyecto ${id}`) }, ...extra }));
  return file;
}

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-ids-'));
  team = path.join(dir, 'equipo');
  mkdirSync(team);
  db = openDatabase(path.join(dir, 'pulse.db'));
  const migrated = migrate(db, pmoMigrations);
  if (!migrated.ok) throw new Error(migrated.message);
  repo = createProjectRepository(db, () => '2026-12-04T10:00:00Z');
  folderAvailable = true;
  ids = createIdService({ repo, readCopies: () => (folderAvailable ? readPublishedIds(team) : null) });
});
afterEach(() => {
  if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('proposeId (CA-25)', () => {
  it('CA-25: con P-003 y P-017 en subcarpetas distintas propone P-018', () => {
    publish('ana', 'P-003', 'ana');
    publish('luis/proyectos', 'P-017', 'luis');

    expect(ids.proposeId()).toEqual({ ok: true, value: 'P-018' });
  });

  it('CA-25: en una carpeta vacía propone P-001', () => {
    expect(ids.proposeId()).toEqual({ ok: true, value: 'P-001' });
  });

  it('cuenta también los proyectos locales aún sin publicar', () => {
    publish('ana', 'P-003', 'ana');
    repo.create('P-020', general('Local'));

    expect(ids.proposeId()).toEqual({ ok: true, value: 'P-021' });
  });

  it('cuenta el ID del nombre de una copia ilegible, para no reutilizarlo', () => {
    publish('ana', 'P-003', 'ana');
    mkdirSync(path.join(team, 'luis', 'pmo-proyecto'), { recursive: true });
    writeFileSync(path.join(team, 'luis', 'pmo-proyecto', 'P-030.json'), '{ roto');

    expect(ids.proposeId()).toEqual({ ok: true, value: 'P-031' });
  });

  it('sin carpeta del equipo: NoTeamFolder', () => {
    folderAvailable = false;

    expect(ids.proposeId()).toEqual({ ok: false, code: 'NoTeamFolder' });
  });

  it('con P-999 ya usado: NoIdsLeft', () => {
    publish('ana', 'P-999', 'ana');

    expect(ids.proposeId()).toEqual({ ok: false, code: 'NoIdsLeft' });
  });
});

describe('findIdConflicts (CA-26)', () => {
  it('CA-26: dos copias P-005 de autores distintos son un choque', () => {
    const anaFile = publish('ana', 'P-005', 'ana');
    const luisFile = publish('luis', 'P-005', 'luis');
    publish('luis', 'P-006', 'luis');

    expect(ids.findIdConflicts()).toEqual({
      ok: true,
      value: [{ id: 'P-005', files: [anaFile, luisFile].sort(), authors: ['ana', 'luis'] }],
    });
  });

  it('sin IDs repetidos no hay choques', () => {
    publish('ana', 'P-001', 'ana');
    publish('luis', 'P-002', 'luis');

    expect(ids.findIdConflicts()).toEqual({ ok: true, value: [] });
  });

  it('sin carpeta del equipo: NoTeamFolder', () => {
    folderAvailable = false;

    expect(ids.findIdConflicts()).toEqual({ ok: false, code: 'NoTeamFolder' });
  });

  it('hallazgo (a): con el autor, una sola copia de otra persona con el ID de un proyecto de la app es un choque', () => {
    const withAuthor = createIdService({ repo, readCopies: () => readPublishedIds(team), author: 'ana' });
    repo.create('P-005', general('Mío'));
    const luisFile = publish('', 'P-005', 'luis');
    publish('', 'P-006', 'luis'); // no está en la app: no es un choque
    publish('ana', 'P-007', 'ana'); // copia propia única: tampoco
    repo.create('P-007', general('Mío también'));

    expect(withAuthor.findIdConflicts()).toEqual({
      ok: true,
      value: [{ id: 'P-005', files: [luisFile], authors: ['luis'] }],
    });
    // Sin el autor (como antes) no se puede saber: no se marca.
    expect(ids.findIdConflicts()).toEqual({ ok: true, value: [] });
  });
});

describe('reassignId (CA-26)', () => {
  beforeEach(() => {
    repo.create('P-005', general('Mi proyecto'));
    repo.saveDraft(draftKey('P-005', 'general'), { name: 'a medio escribir' });
    repo.setPublication('P-005', 'Publicado', '2026-12-04T09:00:00Z');
    publish('ana', 'P-005', 'ana');
    publish('luis', 'P-005', 'luis');
  });

  it('CA-26: con choque, reasigna el ID del propio proyecto, mueve sus borradores y lo deja por publicar', () => {
    expect(ids.reassignId('P-005', 'P-018')).toEqual({ ok: true, value: null });

    expect(repo.get('P-005')).toBeNull();
    const moved = repo.get('P-018');
    expect(moved?.general.name).toBe('Mi proyecto');
    expect(moved?.publicationStatus).toBe('Pendiente de publicar');
    expect(repo.getDraft(draftKey('P-018', 'general'))).toEqual({ name: 'a medio escribir' });
    expect(repo.getDraft(draftKey('P-005', 'general'))).toBeNull();
  });

  it('CA-26: un borrador huérfano con el ID nuevo no impide reasignar', () => {
    repo.saveDraft(draftKey('P-018', 'general'), { name: 'huérfano' });

    expect(ids.reassignId('P-005', 'P-018')).toEqual({ ok: true, value: null });
    expect(repo.getDraft(draftKey('P-018', 'general'))).toEqual({ name: 'a medio escribir' });
  });

  it('CA-26: sin choque el ID no se puede editar (NoConflict)', () => {
    repo.create('P-007', general('Sin choque'));

    expect(ids.reassignId('P-007', 'P-018')).toEqual({ ok: false, code: 'NoConflict' });
    expect(repo.get('P-007')).not.toBeNull();
  });

  it('CA-26: el ID nuevo ya usado en la app o en la carpeta: DuplicateId', () => {
    repo.create('P-010', general('Otro local'));
    publish('luis', 'P-011', 'luis');

    expect(ids.reassignId('P-005', 'P-010')).toEqual({ ok: false, code: 'DuplicateId' });
    expect(ids.reassignId('P-005', 'P-011')).toEqual({ ok: false, code: 'DuplicateId' });
    expect(ids.reassignId('P-005', 'P-005')).toEqual({ ok: false, code: 'DuplicateId' });
  });

  it('CA-26: el ID nuevo con formato incorrecto: InvalidId', () => {
    expect(ids.reassignId('P-005', 'P-18')).toEqual({ ok: false, code: 'InvalidId' });
    expect(ids.reassignId('P-005', 'p-018')).toEqual({ ok: false, code: 'InvalidId' });
  });

  it('CA-26: el choque no es de un proyecto propio: NotFound', () => {
    publish('ana', 'P-008', 'ana');
    publish('luis', 'P-008', 'luis');

    expect(ids.reassignId('P-008', 'P-018')).toEqual({ ok: false, code: 'NotFound' });
  });

  it('sin carpeta del equipo: NoTeamFolder', () => {
    folderAvailable = false;

    expect(ids.reassignId('P-005', 'P-018')).toEqual({ ok: false, code: 'NoTeamFolder' });
  });
});

describe('readPublishedIds', () => {
  it('lee solo la identidad de cada copia y lista lo ilegible', () => {
    publish('ana', 'P-001', 'ana');
    mkdirSync(path.join(team, 'x', 'pmo-proyecto'), { recursive: true });
    writeFileSync(path.join(team, 'x', 'pmo-proyecto', 'P-002.json'), '[]');

    const result = readPublishedIds(team);

    expect(result.copies.map((c) => c.copy.meta)).toEqual([{ projectId: 'P-001', author: 'ana' }]);
    expect(result.problems).toHaveLength(1);
  });
});

describe('copias v2 (C-2, pmo-cronograma)', () => {
  /** Una copia con `schemaVersion` 2 (la que publica el cronograma). */
  function publishV2(relativeFolder: string, id: string, author: string): void {
    const folder = path.join(team, relativeFolder, 'pmo-proyecto');
    mkdirSync(folder, { recursive: true });
    const meta = {
      module: 'pmo-proyecto',
      schemaVersion: 2,
      projectId: id,
      author,
      publishedAt: '2026-12-08T10:00:00Z',
    };
    writeFileSync(path.join(folder, `${id}.json`), JSON.stringify({ meta, data: { general: general(id) } }));
  }

  it('una copia v2 ocupa su ID (por el nombre del archivo o por su identidad)', () => {
    publishV2('ana', 'P-007', 'ana');

    expect(ids.proposeId()).toEqual({ ok: true, value: 'P-008' });
    expect(ids.isAvailable('P-007')).toEqual({ ok: true, value: false });
  });

  it('una copia v2 aparece en copies con su autor y cuenta en findIdConflicts', () => {
    publishV2('ana', 'P-005', 'ana');
    publish('luis', 'P-005', 'luis');

    const result = readPublishedIds(team);

    expect(result.copies.map((c) => c.copy.meta).sort((a, b) => a.author.localeCompare(b.author))).toEqual([
      { projectId: 'P-005', author: 'ana' },
      { projectId: 'P-005', author: 'luis' },
    ]);
    expect(result.problems).toEqual([]);
    expect(ids.findIdConflicts()).toEqual({
      ok: true,
      value: [{ id: 'P-005', files: expect.any(Array) as string[], authors: ['ana', 'luis'] }],
    });
  });

  it('una copia de una versión futura (4) sigue sin leerse, pero ocupa su ID por el nombre', () => {
    const folder = path.join(team, 'ana', 'pmo-proyecto');
    mkdirSync(folder, { recursive: true });
    const meta = { module: 'pmo-proyecto', schemaVersion: 4, projectId: 'P-009', author: 'ana' };
    writeFileSync(path.join(folder, 'P-009.json'), JSON.stringify({ meta }));

    expect(readPublishedIds(team).copies).toEqual([]);
    expect(ids.isAvailable('P-009')).toEqual({ ok: true, value: false });
  });
});

describe('isAvailable (CA-25)', () => {
  it('libre si no está en la app ni publicado (ni en el nombre de una copia ilegible)', () => {
    repo.create('P-001', general('Local'));
    publish('luis', 'P-002', 'luis.mora');
    mkdirSync(path.join(team, 'roto', 'pmo-proyecto'), { recursive: true });
    writeFileSync(path.join(team, 'roto', 'pmo-proyecto', 'P-003.json'), '{');

    expect(['P-001', 'P-002', 'P-003', 'P-004'].map((id) => ids.isAvailable(id))).toEqual([
      { ok: true, value: false },
      { ok: true, value: false },
      { ok: true, value: false },
      { ok: true, value: true },
    ]);
  });

  it('sin carpeta del equipo: NoTeamFolder', () => {
    folderAvailable = false;
    expect(ids.isAvailable('P-001')).toEqual({ ok: false, code: 'NoTeamFolder' });
  });
});

describe('folderIds (T239)', () => {
  it('devuelve los IDs de las copias legibles y los leídos del nombre de una ilegible', () => {
    publish('ana', 'P-002', 'ana');
    publish('luis/proyectos', 'P-009', 'luis');
    mkdirSync(path.join(team, 'roto', 'pmo-proyecto'), { recursive: true });
    writeFileSync(path.join(team, 'roto', 'pmo-proyecto', 'P-030.json'), '{ roto');
    repo.create('P-050', general('Solo local'));

    const result = ids.folderIds();

    expect(result.ok).toBe(true);
    if (result.ok) expect([...result.value].sort()).toEqual(['P-002', 'P-009', 'P-030']);
  });

  it('sin carpeta del equipo: NoTeamFolder', () => {
    folderAvailable = false;

    expect(ids.folderIds()).toEqual({ ok: false, code: 'NoTeamFolder' });
  });

  it('lee la carpeta una sola vez por llamada', () => {
    publish('ana', 'P-002', 'ana');
    let reads = 0;
    const counted = createIdService({
      repo,
      readCopies: () => {
        reads += 1;
        return readPublishedIds(team);
      },
    });

    counted.folderIds();

    expect(reads).toBe(1);
  });
});

describe('nextFreeId (T239)', () => {
  it('el máximo P-### más uno', () => {
    expect(nextFreeId(['P-001', 'P-007'])).toEqual({ ok: true, value: 'P-008' });
  });

  it('sin IDs usados propone P-001', () => {
    expect(nextFreeId([])).toEqual({ ok: true, value: 'P-001' });
  });

  it('con P-999 usado: NoIdsLeft', () => {
    expect(nextFreeId(['P-003', 'P-999'])).toEqual({ ok: false, code: 'NoIdsLeft' });
  });

  it('ignora los textos sin formato P-###', () => {
    expect(nextFreeId(['P-004', 'P-1000', 'p-050', 'X-900', 'P-12', ''])).toEqual({
      ok: true,
      value: 'P-005',
    });
  });

  it('acepta cualquier iterable, como un Set', () => {
    expect(nextFreeId(new Set(['P-010', 'P-002']))).toEqual({ ok: true, value: 'P-011' });
  });
});

describe('CT-18: una copia v3 (con transferencia) ocupa su ID y su autor', () => {
  const publishV3 = (id: string, author: string): string => {
    const folder = path.join(team, 'ana', 'pmo-proyecto');
    mkdirSync(folder, { recursive: true });
    const file = path.join(folder, `${id}.json`);
    // La identidad es laxa a propósito: una v3 con la transferencia rota (o el resto dañado) sigue ocupando su ID.
    const meta = {
      module: 'pmo-proyecto',
      schemaVersion: 3,
      projectId: id,
      author,
      publishedAt: '2027-03-01T10:00:00Z',
    };
    writeFileSync(file, JSON.stringify({ meta, data: { transfer: { roto: true } } }));
    return file;
  };

  it('readPublishedIds lee las versiones 1, 2 y 3 con la misma tabla', () => {
    publish('ana', 'P-001', 'ana');
    publishV3('P-002', 'ana');

    const read = readPublishedIds(team);

    expect(read.problems).toEqual([]);
    expect(read.copies.map((c) => [c.copy.meta.projectId, c.copy.meta.author])).toEqual([
      ['P-001', 'ana'],
      ['P-002', 'ana'],
    ]);
  });

  it('proponer un ID salta el de la copia v3, y no se ofrece como libre', () => {
    publishV3('P-005', 'ana');

    expect(ids.proposeId()).toEqual({ ok: true, value: 'P-006' });
    expect(ids.isAvailable('P-005')).toEqual({ ok: true, value: false });
  });

  it('una v3 y una v2 con el mismo ID son un choque', () => {
    publishV3('P-005', 'ana');
    const other = path.join(team, 'luis', 'pmo-proyecto');
    mkdirSync(other, { recursive: true });
    writeFileSync(
      path.join(other, 'P-005.json'),
      JSON.stringify({
        meta: {
          module: 'pmo-proyecto',
          schemaVersion: 2,
          projectId: 'P-005',
          author: 'luis',
          publishedAt: 'x',
        },
      }),
    );

    const conflicts = ids.findIdConflicts();

    expect(conflicts.ok && conflicts.value.map((c) => [c.id, c.authors])).toEqual([
      ['P-005', ['ana', 'luis']],
    ]);
  });
});
