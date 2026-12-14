import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { pmoMigrations } from './schema';
import { dumpAll } from './test-base-v2';
import { seedBaseV3, V4_TABLES } from './test-base-v3';

// Ejemplo versionado de una base de la versión 3 (plan pmo-transferencia-cierre T414, CT-19): `fixtures/base-v3/pulse.db`.
// Para regenerarlo (solo si cambia `seedBaseV3`):
//   PULSE_REGENERATE_FIXTURES=1 npx vitest run src/modules/pmo/main/base-v3.fixture.test.ts

const FIXTURE = path.resolve(__dirname, '../../../../fixtures/base-v3/pulse.db');

let dir: string;
const open: DatabaseSync[] = [];

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-fixture-'));
});
afterEach(() => {
  for (const db of open.splice(0)) if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('ejemplo fixtures/base-v3/pulse.db (CT-19)', () => {
  it.runIf(process.env.PULSE_REGENERATE_FIXTURES === '1')('regenera el ejemplo', () => {
    const file = path.join(dir, 'pulse.db');
    const db = openDatabase(file);
    expect(migrate(db, pmoMigrations.slice(0, 3)).ok).toBe(true);
    seedBaseV3(db);
    // Un solo archivo, sin `-wal` aparte, para que el ejemplo se copie y se abra tal cual.
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    db.exec('PRAGMA journal_mode = DELETE');
    db.close();
    mkdirSync(path.dirname(FIXTURE), { recursive: true });
    copyFileSync(file, FIXTURE);
  });

  it('CT-19: el ejemplo abre en la versión 3 y migra a la 4 sin perder ni cambiar nada', () => {
    // Se trabaja sobre una copia: el ejemplo versionado no se toca.
    const file = path.join(dir, 'pulse.db');
    copyFileSync(FIXTURE, file);
    const db = openDatabase(file);
    open.push(db);

    expect(db.prepare('SELECT version FROM schema_version WHERE id = 1').get()).toEqual({ version: 3 });
    const before = dumpAll(db);
    // El ejemplo es exactamente lo que genera `seedBaseV3`: no puede quedar hueco ni desfasado.
    const fresh = openDatabase(path.join(dir, 'fresca.db'));
    open.push(fresh);
    expect(migrate(fresh, pmoMigrations.slice(0, 3)).ok).toBe(true);
    seedBaseV3(fresh);
    expect(before).toEqual(dumpAll(fresh));
    expect(before.tables.project).toHaveLength(2);
    expect(before.tables.schedule_task).toHaveLength(3);
    for (const table of [
      'milestone',
      'control_point',
      'raid_item',
      'test_case',
      'benefit',
      'draft',
      'preference',
      'schedule_key_date',
    ]) {
      expect(before.tables[table]?.length ?? 0).toBeGreaterThan(0);
    }

    expect(migrate(db, pmoMigrations.slice(0, 4))).toEqual({ ok: true, from: 3, to: 4 });

    const after = dumpAll(db, V4_TABLES);
    expect(after.schema).toEqual(before.schema);
    expect({ ...after.tables, schema_version: [] }).toEqual({ ...before.tables, schema_version: [] });
    for (const table of V4_TABLES) {
      expect(db.prepare(`SELECT COUNT(*) AS n FROM "${table}"`).get()).toEqual({ n: 0 });
    }
  });
});
