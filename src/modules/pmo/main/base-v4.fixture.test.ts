import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { createProjectRepository } from './repository';
import { pmoMigrations } from './schema';
import { dumpAll } from './test-base-v2';
import { seedBaseV4, V5_PROJECT_COLUMNS } from './test-base-v4';

// Ejemplo versionado de una base de la versión 4 (spec pmo-v1-2-cambios T509, constitución 8a): `fixtures/base-v4/pulse.db`.
// Para regenerarlo (solo si cambia `seedBaseV4`):
//   PULSE_REGENERATE_FIXTURES=1 npx vitest run src/modules/pmo/main/base-v4.fixture.test.ts

const FIXTURE = path.resolve(__dirname, '../../../../fixtures/base-v4/pulse.db');

let dir: string;
const open: DatabaseSync[] = [];

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-fixture-'));
});
afterEach(() => {
  for (const db of open.splice(0)) if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('ejemplo fixtures/base-v4/pulse.db (8a)', () => {
  it.runIf(process.env.PULSE_REGENERATE_FIXTURES === '1')('regenera el ejemplo', () => {
    const file = path.join(dir, 'pulse.db');
    const db = openDatabase(file);
    expect(migrate(db, pmoMigrations.slice(0, 4)).ok).toBe(true);
    seedBaseV4(db);
    // Un solo archivo, sin `-wal` aparte, para que el ejemplo se copie y se abra tal cual.
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    db.exec('PRAGMA journal_mode = DELETE');
    db.close();
    mkdirSync(path.dirname(FIXTURE), { recursive: true });
    copyFileSync(file, FIXTURE);
  });

  it('8a: el ejemplo abre en la versión 4 y migra a la 5 sin perder ni cambiar nada; los proyectos quedan «con»', () => {
    const file = path.join(dir, 'pulse.db');
    copyFileSync(FIXTURE, file);
    const db = openDatabase(file);
    open.push(db);

    expect(db.prepare('SELECT version FROM schema_version WHERE id = 1').get()).toEqual({ version: 4 });
    const before = dumpAll(db);
    // El ejemplo es exactamente lo que genera `seedBaseV4`: no puede quedar hueco ni desfasado.
    const fresh = openDatabase(path.join(dir, 'fresca.db'));
    open.push(fresh);
    expect(migrate(fresh, pmoMigrations.slice(0, 4)).ok).toBe(true);
    seedBaseV4(fresh);
    expect(before).toEqual(dumpAll(fresh));
    expect(before.tables.project).toHaveLength(2);
    expect(before.tables.transfer).toHaveLength(1);

    expect(migrate(db, pmoMigrations.slice(0, 5))).toEqual({ ok: true, from: 4, to: 5 });

    const after = dumpAll(db);
    const { project: oldProject, ...oldRest } = before.tables;
    const { project: newProject, ...newRest } = after.tables;
    expect({ ...newRest, schema_version: [] }).toEqual({ ...oldRest, schema_version: [] });
    (newProject as Record<string, unknown>[]).forEach((row, i) => {
      const copy = Object.fromEntries(Object.entries(row).filter(([k]) => !V5_PROJECT_COLUMNS.includes(k)));
      expect(copy).toEqual((oldProject as Record<string, unknown>[])[i]);
      expect(row.schedule_mode).toBe('con');
      expect(row.actual_start_date).toBeNull();
      expect(row.actual_end_date).toBeNull();
    });

    // Y la app (ya en su última versión) lo lee con su repositorio: modo «con», sin fechas reales, transferencia intacta.
    expect(migrate(db, pmoMigrations).ok).toBe(true);
    const repo = createProjectRepository(db, () => '2027-03-01T10:00:00Z');
    const p1 = repo.get('P-001');
    expect(p1?.general).toMatchObject({ scheduleMode: 'con', actualStartDate: null, actualEndDate: null });
    expect(p1?.transfer).not.toBeNull();
    expect(p1?.schedule.tasks).toHaveLength(3);
  });
});
