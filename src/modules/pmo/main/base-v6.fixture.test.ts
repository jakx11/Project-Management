import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { createProjectRepository } from './repository';
import { pmoMigrations } from './schema';
import { seedBaseV5 } from './test-base-v5';
import { fakePlantPort } from './test-plant-port';

// Ejemplo versionado de una base de la versión 6, la de la 2.3 (constitución 8a): `fixtures/base-v6/pulse.db`.
// Para regenerarlo (solo si cambia `seedBaseV5`):
//   PULSE_REGENERATE_FIXTURES=1 npx vitest run src/modules/pmo/main/base-v6.fixture.test.ts

const FIXTURE = path.resolve(__dirname, '../../../../fixtures/base-v6/pulse.db');

let dir: string;
const open: DatabaseSync[] = [];

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-fixture-'));
});
afterEach(() => {
  for (const db of open.splice(0)) if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('ejemplo fixtures/base-v6/pulse.db (8a, CR-08)', () => {
  it.runIf(process.env.PULSE_REGENERATE_FIXTURES === '1')('regenera el ejemplo', () => {
    const file = path.join(dir, 'pulse.db');
    const db = openDatabase(file);
    expect(migrate(db, pmoMigrations.slice(0, 6)).ok).toBe(true);
    seedBaseV5(db);
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    db.exec('PRAGMA journal_mode = DELETE');
    db.close();
    mkdirSync(path.dirname(FIXTURE), { recursive: true });
    copyFileSync(file, FIXTURE);
  });

  it('una base de la 2.3 migra a la 7 con las pruebas completas y sin fechas, y después las admite', () => {
    const file = path.join(dir, 'pulse.db');
    copyFileSync(FIXTURE, file);
    const db = openDatabase(file);
    open.push(db);
    const before = db.prepare('SELECT * FROM test_case ORDER BY project_id, position').all();
    expect(before.length).toBeGreaterThan(0);

    expect(migrate(db, pmoMigrations)).toEqual({ ok: true, from: 6, to: 7 });
    expect(db.prepare('SELECT * FROM test_case ORDER BY project_id, position').all()).toEqual(
      before.map((row) => ({ ...row, scheduled_date: null, executed_date: null })),
    );

    const repo = createProjectRepository(db, () => '2027-03-01T10:00:00Z', fakePlantPort);
    const project = repo.list().find((p) => p.tests.length > 0);
    if (project === undefined) throw new Error('el ejemplo debe traer pruebas');
    const save = (scheduledDate: string | null, executedDate: string | null) => {
      repo.updateSection(
        project.id,
        'tests',
        project.tests.map((t) => ({ ...t, scheduledDate, executedDate })),
      );
      return repo.get(project.id)?.tests[0];
    };
    // Se guardan y se vacían (CR-06).
    expect(save('2027-04-01', '2027-04-03')).toMatchObject({
      scheduledDate: '2027-04-01',
      executedDate: '2027-04-03',
    });
    expect(save(null, null)).toMatchObject({ scheduledDate: null, executedDate: null });
  });
});
