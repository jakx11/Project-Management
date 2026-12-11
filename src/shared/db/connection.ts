import { DatabaseSync } from 'node:sqlite';

/**
 * Abre (o crea) la base local de la persona. Driver: `node:sqlite`, integrado en el Node de Electron
 * (decisión T002 en decisions.md). La base vive en la carpeta de datos de usuario, nunca en una carpeta
 * sincronizada (constitución 3a).
 */
export function openDatabase(filePath: string): DatabaseSync {
  const db = new DatabaseSync(filePath);
  try {
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA foreign_keys = ON;');
  } catch (error) {
    // Un archivo que no es una base (T026): soltarlo, o en Windows no se puede apartar ni reemplazar.
    db.close();
    throw error;
  }
  return db;
}

export type SelfCheckReport =
  | { ok: true; written: string; readAfterReopen: string }
  | { ok: false; written?: string; readAfterReopen?: string | null; error?: string };

/**
 * Comprobación de la app instalada (`--self-check`, T002): escribe en `filePath`, cierra, reabre y relee.
 * Demuestra que lo escrito quedó en disco con el SQLite del Node de Electron. Nunca lanza.
 * Usa un archivo propio, no `pulse.db`, para no dejar tablas fuera de las migraciones (T010).
 */
export function selfCheckFile(filePath: string, nowIso: string): SelfCheckReport {
  try {
    const writer = openDatabase(filePath);
    runSelfCheck(writer, nowIso);
    writer.close();

    const reader = openDatabase(filePath);
    const row = reader.prepare('SELECT checked_at FROM app_health ORDER BY id DESC LIMIT 1').get() as
      { checked_at: string } | undefined;
    reader.close();

    const readAfterReopen = row?.checked_at ?? null;
    return readAfterReopen === nowIso
      ? { ok: true, written: nowIso, readAfterReopen }
      : { ok: false, written: nowIso, readAfterReopen };
  } catch (error) {
    return { ok: false, error: `No se pudo comprobar la base: ${String(error)}` };
  }
}

/**
 * Comprobación de que la base escribe y lee en disco: guarda la marca de tiempo recibida y la relee.
 * La usa `--self-check` del instalador (T002) para probar la app instalada.
 */
export function runSelfCheck(db: DatabaseSync, nowIso: string): { written: string; read: string | null } {
  db.exec('CREATE TABLE IF NOT EXISTS app_health (id INTEGER PRIMARY KEY, checked_at TEXT NOT NULL);');
  db.prepare('INSERT INTO app_health (checked_at) VALUES (?)').run(nowIso);
  const row = db.prepare('SELECT checked_at FROM app_health ORDER BY id DESC LIMIT 1').get() as
    { checked_at: string } | undefined;
  return { written: nowIso, read: row?.checked_at ?? null };
}
