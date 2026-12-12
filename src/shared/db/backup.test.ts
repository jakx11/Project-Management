import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { dumpAll, seedBaseV2 } from '../../modules/pmo/main/test-base-v2';
import { seedBaseV3 } from '../../modules/pmo/main/test-base-v3';
import { pmoMigrations } from '../../modules/pmo/main/schema';
import { BACKUP_BEFORE_VERSION, backupBeforeMigration, backupName } from './backup';
import { openDatabase } from './connection';
import { migrate } from './migrations';

let dir: string;
let dbFile: string;
const open: DatabaseSync[] = [];

const AT = new Date(2027, 2, 9, 19, 5, 7); // 9 de marzo de 2027, 19:05:07 hora local

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-backup-'));
  dbFile = path.join(dir, 'pulse.db');
});
afterEach(() => {
  for (const db of open.splice(0)) if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
});

function baseV2(): DatabaseSync {
  const db = openDatabase(dbFile);
  open.push(db);
  expect(migrate(db, pmoMigrations.slice(0, 2)).ok).toBe(true);
  seedBaseV2(db);
  return db;
}

function baseV3(): DatabaseSync {
  const db = openDatabase(dbFile);
  open.push(db);
  expect(migrate(db, pmoMigrations.slice(0, 3)).ok).toBe(true);
  seedBaseV3(db);
  return db;
}

const backups = (): string[] => readdirSync(dir).filter((name) => name.startsWith('pulse.antes-'));

describe('respaldo previo a migrar (CR-18, CT-19, D-7)', () => {
  it('CR-18: el nombre lleva la versión de destino y la fecha y hora locales', () => {
    expect(BACKUP_BEFORE_VERSION).toBe(4);
    expect(backupName(AT)).toBe('pulse.antes-v4-2027-03-09-190507.db');
    expect(backupName(new Date(2027, 11, 1, 0, 0, 0))).toBe('pulse.antes-v4-2027-12-01-000000.db');
  });

  it('CT-19: base v3 → copia con el contenido igual al original (cronograma incluido) antes de pasar a la v4', () => {
    const db = baseV3();
    const before = dumpAll(db);

    const result = backupBeforeMigration(db, { dbFile, at: AT, latest: pmoMigrations.length });

    expect(result).toEqual({ ok: true, file: path.join(dir, 'pulse.antes-v4-2027-03-09-190507.db') });
    expect(backups()).toEqual(['pulse.antes-v4-2027-03-09-190507.db']);
    const copy = openDatabase(path.join(dir, backups()[0] as string));
    open.push(copy);
    expect(dumpAll(copy)).toEqual(before);
    expect(copy.prepare('SELECT version FROM schema_version WHERE id = 1').get()).toEqual({ version: 3 });
    expect(copy.prepare('SELECT COUNT(*) AS n FROM schedule_task').get()).toEqual({ n: 3 });
  });

  it('CT-19: base v4 (ya migrada) → no se crea respaldo', () => {
    const db = baseV3();
    expect(migrate(db, pmoMigrations).ok).toBe(true);
    expect(backupBeforeMigration(db, { dbFile, at: AT, latest: pmoMigrations.length })).toEqual({
      ok: true,
      file: null,
    });
    expect(backups()).toEqual([]);
  });

  it('CT-19: base de una versión más nueva (5) → no se respalda: la rechaza la migración', () => {
    const db = baseV3();
    expect(migrate(db, pmoMigrations).ok).toBe(true);
    db.exec('UPDATE schema_version SET version = 5 WHERE id = 1');
    expect(backupBeforeMigration(db, { dbFile, at: AT, latest: pmoMigrations.length })).toEqual({
      ok: true,
      file: null,
    });
    expect(backups()).toEqual([]);
  });

  it('CT-19: base v3 con la copia fallida → avisa en español, sin ruta ni archivo a medias', () => {
    const db = baseV3();
    const result = backupBeforeMigration(db, {
      dbFile,
      at: AT,
      latest: pmoMigrations.length,
      copy: (_from, to) => {
        writeFileSync(to, 'a medias');
        throw Object.assign(new Error(`ENOSPC: no space left on device, copyfile '${dbFile}'`), {
          code: 'ENOSPC',
        });
      },
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.message).toMatch(/copia de seguridad/);
    expect(result.message).not.toContain(dir);
    expect(result.message).not.toMatch(/ENOSPC|copyfile/);
    expect(backups()).toEqual([]);
  });

  it('CR-18: base v2 → copia con el contenido igual al original, incluido lo que aún estaba en el WAL (ahora «antes de v4»)', () => {
    const db = baseV2();
    const before = dumpAll(db);

    const result = backupBeforeMigration(db, { dbFile, at: AT, latest: pmoMigrations.length });

    expect(result).toEqual({ ok: true, file: path.join(dir, 'pulse.antes-v4-2027-03-09-190507.db') });
    expect(backups()).toEqual(['pulse.antes-v4-2027-03-09-190507.db']);
    const copy = openDatabase(path.join(dir, backups()[0] as string));
    open.push(copy);
    expect(dumpAll(copy)).toEqual(before);
    expect(copy.prepare('SELECT version FROM schema_version WHERE id = 1').get()).toEqual({ version: 2 });
  });

  it('CR-18: base ya en la versión actual → no se crea respaldo', () => {
    const db = baseV2();
    expect(migrate(db, pmoMigrations).ok).toBe(true);
    expect(backupBeforeMigration(db, { dbFile, at: AT, latest: pmoMigrations.length })).toEqual({
      ok: true,
      file: null,
    });
    expect(backups()).toEqual([]);
  });

  it('CR-18: base vacía (sin versión, recién creada) → no se crea respaldo', () => {
    const db = openDatabase(dbFile);
    open.push(db);
    expect(backupBeforeMigration(db, { dbFile, at: AT, latest: pmoMigrations.length })).toEqual({
      ok: true,
      file: null,
    });
    expect(backups()).toEqual([]);
  });

  it('CR-18: si la app no llega a la versión 4 (migraciones de prueba), no hay respaldo', () => {
    const db = baseV2();
    expect(backupBeforeMigration(db, { dbFile, at: AT, latest: 3 })).toEqual({ ok: true, file: null });
    expect(backups()).toEqual([]);
  });

  it('CR-18: una base sin versión legible no se respalda: de eso se encarga la migración', () => {
    const db = openDatabase(dbFile);
    open.push(db);
    db.exec('CREATE TABLE schema_version (id INTEGER PRIMARY KEY, other TEXT)');
    expect(backupBeforeMigration(db, { dbFile, at: AT, latest: pmoMigrations.length })).toEqual({
      ok: true,
      file: null,
    });
    expect(backups()).toEqual([]);
  });

  it('CR-18: una versión guardada que no es un entero no se respalda: la rechaza la migración', () => {
    const db = baseV2();
    db.exec('UPDATE schema_version SET version = 2.5 WHERE id = 1');
    expect(backupBeforeMigration(db, { dbFile, at: AT, latest: pmoMigrations.length })).toEqual({
      ok: true,
      file: null,
    });
    expect(backups()).toEqual([]);
  });

  it('CR-18: si la copia falla, avisa en español sin la ruta y no deja un archivo a medias', () => {
    const db = baseV2();
    const result = backupBeforeMigration(db, {
      dbFile,
      at: AT,
      latest: pmoMigrations.length,
      copy: (_from, to) => {
        writeFileSync(to, 'a medias');
        throw Object.assign(new Error(`EBUSY: resource busy or locked, copyfile '${dbFile}'`), {
          code: 'EBUSY',
        });
      },
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.message).toMatch(/copia de seguridad/);
    expect(result.message).not.toContain(dir);
    expect(result.message).not.toMatch(/EBUSY|copyfile/);
    expect(backups()).toEqual([]);
  });

  it('CR-18: nunca pisa un respaldo que ya existe con el mismo nombre', () => {
    const db = baseV2();
    const existing = path.join(dir, 'pulse.antes-v4-2027-03-09-190507.db');
    writeFileSync(existing, 'respaldo anterior');

    const result = backupBeforeMigration(db, { dbFile, at: AT, latest: pmoMigrations.length });

    expect(result.ok).toBe(false);
    expect(existsSync(existing)).toBe(true);
    expect(readdirSync(dir).includes('pulse.antes-v4-2027-03-09-190507.db')).toBe(true);
  });

  it('CR-18: si otra conexión impide vaciar el WAL, no se copia una base incompleta', () => {
    const db = baseV2();
    // Otro lector con una lectura a medias: el WAL no se puede vaciar del todo.
    const reader = openDatabase(dbFile);
    open.push(reader);
    reader.exec('BEGIN');
    reader.prepare('SELECT COUNT(*) FROM project').get();
    db.prepare("INSERT INTO preference (key, value) VALUES ('nueva', 'si')").run();

    const result = backupBeforeMigration(db, { dbFile, at: AT, latest: pmoMigrations.length });

    expect(result.ok).toBe(false);
    expect(backups()).toEqual([]);
    reader.exec('ROLLBACK');
  });
});
