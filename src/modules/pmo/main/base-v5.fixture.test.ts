import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { createProjectRepository } from './repository';
import { pmoMigrations } from './schema';
import { dumpAll } from './test-base-v2';
import { seedBaseV5 } from './test-base-v5';
import { fakePlantPort } from './test-plant-port';

// Ejemplo versionado de una base de la versión 5 (constitución 8a): `fixtures/base-v5/pulse.db`.
// Para regenerarlo (solo si cambia `seedBaseV5`):
//   PULSE_REGENERATE_FIXTURES=1 npx vitest run src/modules/pmo/main/base-v5.fixture.test.ts

const FIXTURE = path.resolve(__dirname, '../../../../fixtures/base-v5/pulse.db');

let dir: string;
const open: DatabaseSync[] = [];

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-fixture-'));
});
afterEach(() => {
  for (const db of open.splice(0)) if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('ejemplo fixtures/base-v5/pulse.db (8a)', () => {
  it.runIf(process.env.PULSE_REGENERATE_FIXTURES === '1')('regenera el ejemplo', () => {
    const file = path.join(dir, 'pulse.db');
    const db = openDatabase(file);
    expect(migrate(db, pmoMigrations.slice(0, 5)).ok).toBe(true);
    seedBaseV5(db);
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    db.exec('PRAGMA journal_mode = DELETE');
    db.close();
    mkdirSync(path.dirname(FIXTURE), { recursive: true });
    copyFileSync(file, FIXTURE);
  });

  it('abre en la versión 5 y migra a la 8 sin perder ni cambiar nada; ningún proyecto es planta', () => {
    const file = path.join(dir, 'pulse.db');
    copyFileSync(FIXTURE, file);
    const db = openDatabase(file);
    open.push(db);

    expect(db.prepare('SELECT version FROM schema_version WHERE id = 1').get()).toEqual({ version: 5 });
    const before = dumpAll(db);
    const fresh = openDatabase(path.join(dir, 'fresca.db'));
    open.push(fresh);
    expect(migrate(fresh, pmoMigrations.slice(0, 5)).ok).toBe(true);
    seedBaseV5(fresh);
    expect(before).toEqual(dumpAll(fresh));

    expect(migrate(db, pmoMigrations)).toEqual({ ok: true, from: 5, to: 8 });

    const after = dumpAll(db);
    expect(after.tables.plant).toEqual([]);
    const rest = Object.fromEntries(
      Object.entries(after.tables).filter(([table]) => !['plant', 'schedule_history'].includes(table)),
    );
    // La v8 suma la tabla vacía del historial; la v7 suma dos columnas vacías a las pruebas.
    const test_case = before.tables.test_case?.map((row) => ({
      ...(row as object),
      scheduled_date: null,
      executed_date: null,
    }));
    expect({ ...rest, schema_version: [] }).toEqual({ ...before.tables, test_case, schema_version: [] });

    const repo = createProjectRepository(db, () => '2027-03-01T10:00:00Z', fakePlantPort);
    expect(repo.list().map((p) => p.plant)).toEqual([null, null]);
  });
});
