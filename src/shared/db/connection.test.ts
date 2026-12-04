import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { openDatabase, runSelfCheck, selfCheckFile } from './connection';

const tempDbPath = (): string => path.join(mkdtempSync(path.join(tmpdir(), 'pulse-db-')), 'pulse.db');

describe('conexión SQLite (spike R-1, CA-01 / CA-19 persistencia)', () => {
  it('escribe una fila, cierra la base y la vuelve a leer desde el archivo', () => {
    const file = tempDbPath();

    const first = openDatabase(file);
    const result = runSelfCheck(first, '2026-12-04T13:00:00.000Z');
    first.close();

    expect(result).toEqual({ written: '2026-12-04T13:00:00.000Z', read: '2026-12-04T13:00:00.000Z' });

    const reopened = openDatabase(file);
    const row = reopened.prepare('SELECT checked_at FROM app_health ORDER BY id DESC LIMIT 1').get();
    reopened.close();
    expect(row).toEqual({ checked_at: '2026-12-04T13:00:00.000Z' });
  });

  it('en llamadas sucesivas relee siempre la última fila escrita', () => {
    const db = openDatabase(tempDbPath());
    runSelfCheck(db, '2026-12-04T13:00:00.000Z');
    const second = runSelfCheck(db, '2026-12-04T14:00:00.000Z');
    db.close();
    expect(second).toEqual({ written: '2026-12-04T14:00:00.000Z', read: '2026-12-04T14:00:00.000Z' });
  });

  it('abre con claves foráneas activas y diario WAL', () => {
    const db = openDatabase(tempDbPath());
    expect(db.prepare('PRAGMA foreign_keys').get()).toEqual({ foreign_keys: 1 });
    expect(db.prepare('PRAGMA journal_mode').get()).toEqual({ journal_mode: 'wal' });
    db.close();
  });
});

describe('selfCheckFile: comprobación de la app instalada (T002)', () => {
  it('escribe, cierra, reabre el archivo y confirma que la fila persiste', () => {
    const file = tempDbPath();
    expect(selfCheckFile(file, '2026-12-04T15:00:00.000Z')).toEqual({
      ok: true,
      written: '2026-12-04T15:00:00.000Z',
      readAfterReopen: '2026-12-04T15:00:00.000Z',
    });
    expect(selfCheckFile(file, '2026-12-04T16:00:00.000Z').readAfterReopen).toBe('2026-12-04T16:00:00.000Z');
  });

  it('informa el error en español sin lanzar si el archivo no se puede abrir', () => {
    const result = selfCheckFile(
      path.join(tmpdir(), 'no-existe-pulse', 'sub', 'x.db'),
      '2026-12-04T15:00:00.000Z',
    );
    expect(result).toEqual({ ok: false, error: expect.stringMatching(/^No se pudo comprobar la base: /) });
  });
});
