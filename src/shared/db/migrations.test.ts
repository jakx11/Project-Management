import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { pmoMigrations } from '../../modules/pmo/main/schema';
import { openDatabase } from './connection';
import { causeOfError, currentVersion, migrate, type Migration } from './migrations';

let dir: string;
let file: string;
const open: DatabaseSync[] = [];
const openDb = (): DatabaseSync => {
  const db = openDatabase(file);
  open.push(db);
  return db;
};

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-migr-'));
  file = path.join(dir, 'pulse.db');
});
afterEach(() => {
  for (const db of open.splice(0)) if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
});

const tables = (db: DatabaseSync): string[] =>
  (
    db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
      )
      .all() as { name: string }[]
  ).map((r) => r.name);

const PMO_TABLES = [
  'benefit',
  'classification',
  'control_point',
  'draft',
  'milestone',
  'plant',
  'preference',
  'project',
  'raid_item',
  'schedule',
  'schedule_history',
  'schedule_key_date',
  'schedule_task',
  'schema_version',
  'test_case',
  'transfer',
];

/** Inserta un proyecto con una fila en cada tabla hija. */
function seedProject(db: DatabaseSync, id = 'P-001'): void {
  db.prepare(
    `INSERT INTO project (id, name, sponsor, location, phase, status, start_date, planned_end_date,
       approved_budget_usd, executed_budget_usd, schedule_progress_pct, created_at, updated_at)
     VALUES (?, 'Modernización SCADA', 'Ana Pérez', 'Planta Umaña', 'Ejecución', 'Activo', '2027-01-04',
       '2027-07-03', 420000, 120000, 30, '2027-01-04T10:00:00Z', '2027-01-04T10:00:00Z')`,
  ).run(id);
  db.prepare(`INSERT INTO classification (project_id, business_impact, cyber, ot) VALUES (?, 4, 4, 4)`).run(
    id,
  );
  db.prepare(
    `INSERT INTO control_point (project_id, n, planned_date, decision, cyber_ot_conformity)
     VALUES (?, 1, '2027-01-15', 'Aprobar', 'Conforme')`,
  ).run(id);
  db.prepare(
    `INSERT INTO milestone (project_id, position, name, status) VALUES (?, 0, 'Kickoff', 'Completado')`,
  ).run(id);
  db.prepare(
    `INSERT INTO raid_item (project_id, position, type, description, probability, impact, affected_anchor, status)
     VALUES (?, 0, 'Riesgo', 'Proveedor sin repuestos', 2, 3, 'cyber', 'Abierto')`,
  ).run(id);
  db.prepare(
    `INSERT INTO test_case (project_id, position, name, result) VALUES (?, 0, 'FAT', 'Pendiente')`,
  ).run(id);
  db.prepare(
    `INSERT INTO benefit (project_id, position, name, type, baseline, target)
     VALUES (?, 0, 'Menos paradas', 'Prevención de pérdidas', 10, 2)`,
  ).run(id);
}

describe('migraciones — esquema PMO (constitución 8a)', () => {
  it('CA-19: una base vacía (v0) migra a la versión actual (8) con las 16 tablas del esquema', () => {
    const db = openDb();
    expect(currentVersion(db)).toBe(0);
    expect(migrate(db, pmoMigrations)).toEqual({ ok: true, from: 0, to: 8 });
    expect(tables(db)).toEqual(PMO_TABLES);
    expect(currentVersion(db)).toBe(8);
  });

  it('CA-19: lo guardado sigue ahí tras cerrar, reabrir y volver a migrar (sin pérdida)', () => {
    const writer = openDb();
    migrate(writer, pmoMigrations);
    seedProject(writer);
    writer.close();

    const reader = openDb();
    expect(migrate(reader, pmoMigrations)).toEqual({ ok: true, from: 8, to: 8 });
    expect(reader.prepare('SELECT name, approved_budget_usd FROM project').get()).toEqual({
      name: 'Modernización SCADA',
      approved_budget_usd: 420000,
    });
    for (const t of ['classification', 'control_point', 'milestone', 'raid_item', 'test_case', 'benefit']) {
      expect(reader.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get()).toEqual({ n: 1 });
    }
  });

  it('CA-19: el esquema rechaza ID con otro formato, calificación fuera de 1-5 y PC fuera de 1-7', () => {
    const db = openDb();
    migrate(db, pmoMigrations);
    const now = '2027-01-04T10:00:00Z';
    const insertProject = db.prepare(
      'INSERT INTO project (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)',
    );
    expect(() => insertProject.run('P-1', 'x', now, now)).toThrow(/CHECK/);
    expect(() => insertProject.run('p-001', 'x', now, now)).toThrow(/CHECK/);
    insertProject.run('P-002', 'x', now, now);
    expect(() =>
      db.prepare('INSERT INTO classification (project_id, business_impact) VALUES (?, 6)').run('P-002'),
    ).toThrow(/CHECK/);
    expect(() =>
      db
        .prepare("INSERT INTO control_point (project_id, n, decision) VALUES (?, 8, 'Pendiente')")
        .run('P-002'),
    ).toThrow(/CHECK/);
    expect(() =>
      db.prepare("INSERT INTO milestone (project_id, position, name) VALUES ('P-999', 0, 'x')").run(),
    ).toThrow(/FOREIGN KEY/);
  });

  it('CA-19: borrar un proyecto borra sus filas en todas las secciones (cascada)', () => {
    const db = openDb();
    migrate(db, pmoMigrations);
    seedProject(db, 'P-001');
    seedProject(db, 'P-002');
    db.prepare("DELETE FROM project WHERE id = 'P-001'").run();
    for (const t of ['classification', 'control_point', 'milestone', 'raid_item', 'test_case', 'benefit']) {
      expect(db.prepare(`SELECT project_id FROM ${t}`).all()).toEqual([{ project_id: 'P-002' }]);
    }
  });

  it('CA-26: reasignar el ID de un proyecto con datos mueve sus filas de todas las secciones', () => {
    const db = openDb();
    migrate(db, pmoMigrations);
    seedProject(db, 'P-005');
    db.prepare("UPDATE project SET id = 'P-006' WHERE id = 'P-005'").run();
    for (const t of ['classification', 'control_point', 'milestone', 'raid_item', 'test_case', 'benefit']) {
      expect(db.prepare(`SELECT project_id FROM ${t}`).all()).toEqual([{ project_id: 'P-006' }]);
    }
  });
});

describe('migraciones — fallo (spec *Errores*)', () => {
  const createT: Migration = {
    version: 1,
    description: 'crea t',
    up: (db) => {
      db.exec('CREATE TABLE t (v TEXT NOT NULL)');
      db.exec("INSERT INTO t VALUES ('v1')");
    },
  };
  const failing: Migration = {
    version: 2,
    description: 'agrega columna',
    up: (db) => {
      db.exec('ALTER TABLE t ADD COLUMN extra TEXT');
      throw new Error('disco lleno');
    },
  };

  it('migración falla: un error deja la base v0 sin cambios y devuelve MigrationFailed en español', () => {
    const db = openDb();
    const result = migrate(db, [createT, failing]);
    // El mensaje (para la persona) va solo en español; el texto técnico del motor va aparte, en `detail`.
    expect(result).toEqual({
      ok: false,
      code: 'MigrationFailed',
      version: 2,
      message: 'No se pudo actualizar la base de datos a la versión 2 (agrega columna).',
      detail: 'disco lleno',
      cause: 'transient',
    });
    expect(tables(db)).toEqual([]);
    expect(currentVersion(db)).toBe(0);
  });

  it('migración falla: con la base bloqueada por otra conexión devuelve MigrationFailed sin lanzar', () => {
    const holder = openDb();
    holder.exec('BEGIN IMMEDIATE');
    const db = openDb();
    let result: ReturnType<typeof migrate> | undefined;
    expect(() => {
      result = migrate(db, pmoMigrations);
    }).not.toThrow();
    expect(result).toMatchObject({
      ok: false,
      code: 'MigrationFailed',
      version: 1,
      message: 'No se pudo actualizar la base de datos a la versión 1 (esquema inicial del proyecto PMO).',
      detail: expect.stringMatching(/locked/i),
      cause: 'transient',
    });
    holder.exec('ROLLBACK');
    expect(tables(db)).toEqual([]);
  });

  it('migración falla: una versión guardada inválida (−1 o decimal) no se usa para elegir migraciones', () => {
    for (const bad of [-1, 1.5]) {
      const db = openDb();
      db.exec('CREATE TABLE IF NOT EXISTS schema_version (id INTEGER PRIMARY KEY, version)');
      db.prepare('INSERT OR REPLACE INTO schema_version (id, version) VALUES (1, ?)').run(bad);
      expect(migrate(db, [createT])).toEqual({
        ok: false,
        code: 'MigrationFailed',
        version: 0,
        message: `La versión guardada en la base de datos no es válida (${String(bad)}). No se tocó la base.`,
        cause: 'corrupt',
      });
      expect(tables(db)).toEqual(['schema_version']);
      db.close();
    }
  });

  it('migración falla: con datos en v1, un error en v2 conserva los datos, la columna y la versión 1', () => {
    const db = openDb();
    expect(migrate(db, [createT])).toEqual({ ok: true, from: 0, to: 1 });
    db.exec("INSERT INTO t VALUES ('dato del usuario')");
    db.close();

    const again = openDb();
    expect(migrate(again, [createT, failing])).toMatchObject({
      ok: false,
      code: 'MigrationFailed',
      version: 2,
    });
    expect(currentVersion(again)).toBe(1);
    expect(again.prepare('SELECT v FROM t ORDER BY rowid').all()).toEqual([
      { v: 'v1' },
      { v: 'dato del usuario' },
    ]);
    expect((again.prepare('PRAGMA table_info(t)').all() as { name: string }[]).map((c) => c.name)).toEqual([
      'v',
    ]);
  });

  it('migración falla: una base de una versión más nueva que la app no se toca', () => {
    const db = openDb();
    migrate(db, [createT, { version: 2, description: 'v2', up: () => undefined }]);
    expect(migrate(db, [createT])).toEqual({
      ok: false,
      code: 'MigrationFailed',
      version: 2,
      message:
        'La base de datos es de una versión más nueva (2) que la que entiende esta app (1). Actualice la app.',
      cause: 'newerVersion',
    });
    expect(currentVersion(db)).toBe(2);
  });

  it('migración falla: una lista de migraciones mal numerada no se aplica', () => {
    const db = openDb();
    const result = migrate(db, [createT, { version: 3, description: 'salta la 2', up: () => undefined }]);
    expect(result).toMatchObject({ ok: false, code: 'MigrationFailed', cause: 'transient' });
    expect(tables(db)).toEqual([]);
  });

  it('T031: un error SQLITE_CORRUPT al migrar es una base rota (cause «corrupt»)', () => {
    const db = openDb();
    const corrupt: Migration = {
      version: 2,
      description: 'lee páginas dañadas',
      up: () => {
        throw sqliteError(11, 'database disk image is malformed');
      },
    };
    expect(migrate(db, [createT, corrupt])).toMatchObject({ ok: false, version: 2, cause: 'corrupt' });
  });
});

/** Un error como los que lanza `node:sqlite`: `code` del módulo y `errcode` (extendido) del motor. */
const sqliteError = (errcode: number, errstr: string): Error =>
  Object.assign(new Error(errstr), { code: 'ERR_SQLITE_ERROR', errcode, errstr });

describe('T031: causa de un fallo de la base (causeOfError)', () => {
  it.each([
    ['SQLITE_CORRUPT', sqliteError(11, 'database disk image is malformed'), 'corrupt'],
    ['SQLITE_CORRUPT_INDEX (extendido)', sqliteError(779, 'database disk image is malformed'), 'corrupt'],
    ['SQLITE_NOTADB', sqliteError(26, 'file is not a database'), 'corrupt'],
    ['SQLITE_BUSY', sqliteError(5, 'database is locked'), 'transient'],
    ['SQLITE_CANTOPEN extendido (526)', sqliteError(526, 'unable to open database file'), 'transient'],
    ['SQLITE_IOERR', sqliteError(10, 'disk I/O error'), 'transient'],
    ['un Error sin código del motor', new Error('SQLITE_CORRUPT en el texto no basta'), 'transient'],
    ['algo que no es un Error', 'texto', 'transient'],
  ])('%s → %s', (_label, error, cause) => {
    expect(causeOfError(error)).toBe(cause);
  });

  it('un archivo que no es una base, al abrirlo de verdad, es «corrupt»', () => {
    writeFileSync(file, 'esto no es una base de datos');
    let thrown: unknown;
    try {
      openDatabase(file);
    } catch (error) {
      thrown = error;
    }
    expect(causeOfError(thrown)).toBe('corrupt');
  });
});
