import type { DatabaseSync } from 'node:sqlite';

/** Una versión del esquema: `up` lleva la base de `version - 1` a `version`. Solo hacia adelante (8a). */
export interface Migration {
  version: number;
  description: string;
  up(db: DatabaseSync): void;
}

/**
 * `message` es para la persona, solo en español. `detail` (si existe) es el texto técnico del motor, en inglés:
 * sirve para un registro o un reporte a TI, no para mostrarse tal cual en pantalla.
 */
export type MigrationResult =
  | { ok: true; from: number; to: number }
  | {
      ok: false;
      code: 'MigrationFailed';
      version: number;
      message: string;
      detail?: string;
      cause: DbFailureCause;
    };

/**
 * Por qué no se pudo usar la base (T031). Solo `corrupt` permite apartarla y crear otra («Recuperar mis
 * proyectos»): con `newerVersion` se pide actualizar la app y con `transient` se ofrece reintentar, sin mover nada.
 */
export type DbFailureCause = 'corrupt' | 'newerVersion' | 'transient';

/** SQLITE_CORRUPT (11) y SQLITE_NOTADB (26): el archivo está dañado o no es una base. */
const CORRUPT_CODES = new Set([11, 26]);

/**
 * Causa de un error del motor. Solo los códigos de SQLite que dicen «archivo dañado» cuentan como `corrupt`;
 * todo lo demás (bloqueo, disco, permisos, errores sin código) es `transient`: ante la duda no se aparta nada.
 */
export function causeOfError(error: unknown): DbFailureCause {
  const errcode =
    typeof error === 'object' && error !== null && 'errcode' in error ? error.errcode : undefined;
  // `node:sqlite` da el código extendido: el primario son los 8 bits bajos.
  return typeof errcode === 'number' && CORRUPT_CODES.has(errcode & 0xff) ? 'corrupt' : 'transient';
}

const hasVersionTable = (db: DatabaseSync): boolean =>
  db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'schema_version'").get() !==
  undefined;

/**
 * Versión guardada en la base; 0 = base vacía (sin tabla `schema_version`). Devuelve el valor tal como está:
 * la base es un archivo local que pudo dañarse, y `migrate` lo valida antes de usarlo.
 */
export function currentVersion(db: DatabaseSync): number {
  if (!hasVersionTable(db)) return 0;
  const row = db.prepare('SELECT version FROM schema_version WHERE id = 1').get() as
    { version: number } | undefined;
  return row?.version ?? 0;
}

const failed = (cause: DbFailureCause, version: number, message: string, detail?: string): MigrationResult =>
  detail === undefined
    ? { ok: false, code: 'MigrationFailed', version, message, cause }
    : { ok: false, code: 'MigrationFailed', version, message, detail, cause };

const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/**
 * Lleva la base a la última versión de `migrations`. Todas las migraciones pendientes corren en **una**
 * transacción: si una falla, se deshace todo y la base queda como estaba (spec, *Errores*). Nunca lanza.
 */
export function migrate(db: DatabaseSync, migrations: readonly Migration[]): MigrationResult {
  const latest = migrations.length;
  const misnumbered = migrations.findIndex((m, i) => m.version !== i + 1);
  if (misnumbered !== -1) {
    // Error de la app, no de la base: no hay nada que apartar.
    return failed(
      'transient',
      migrations[misnumbered]?.version ?? 0,
      `Las migraciones de la app están mal numeradas (se esperaba la versión ${misnumbered + 1}). No se tocó la base.`,
    );
  }

  let from: number;
  try {
    from = currentVersion(db);
  } catch (error) {
    return failed(
      causeOfError(error),
      0,
      'No se pudo leer la versión de la base de datos.',
      errorText(error),
    );
  }
  if (typeof from !== 'number' || !Number.isInteger(from) || from < 0) {
    return failed(
      'corrupt',
      0,
      `La versión guardada en la base de datos no es válida (${String(from)}). No se tocó la base.`,
    );
  }
  if (from > latest) {
    return failed(
      'newerVersion',
      from,
      `La base de datos es de una versión más nueva (${from}) que la que entiende esta app (${latest}). Actualiza la app.`,
    );
  }
  if (from === latest) return { ok: true, from, to: latest };

  let running = from + 1;
  try {
    db.exec('BEGIN IMMEDIATE');
    db.exec(
      'CREATE TABLE IF NOT EXISTS schema_version (id INTEGER PRIMARY KEY CHECK (id = 1), version INTEGER NOT NULL)',
    );
    for (const migration of migrations.slice(from)) {
      running = migration.version;
      migration.up(db);
    }
    db.prepare(
      'INSERT INTO schema_version (id, version) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET version = excluded.version',
    ).run(latest);
    db.exec('COMMIT');
    return { ok: true, from, to: latest };
  } catch (error) {
    const cause = causeOfError(error);
    let detail = errorText(error);
    try {
      if (db.isTransaction) db.exec('ROLLBACK');
    } catch (rollbackError) {
      // SQLite deshace solo la transacción si no puede terminar el ROLLBACK (p. ej., error de disco).
      detail += ` · al deshacer: ${errorText(rollbackError)}`;
    }
    const description = migrations[running - 1]?.description ?? '';
    return failed(
      cause,
      running,
      `No se pudo actualizar la base de datos a la versión ${running} (${description}).`,
      detail,
    );
  }
}
