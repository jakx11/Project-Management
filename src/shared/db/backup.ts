import { constants, copyFileSync, existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { currentVersion } from './migrations';

/**
 * Respaldo previo a migrar (plan pmo-cronograma D-7, §4.5; plan pmo-transferencia-cierre §4.5). Las migraciones 3, 4 y 6
 * solo agregan tablas, pero la base es el único lugar donde viven los datos de la persona hasta que se publican:
 * antes de tocarla, se guarda una copia entera. Solo hacia adelante (8a): la vuelta atrás es restaurar esta copia.
 * La 7 (fechas de las pruebas) y la 8 (historial del avance) también respaldan. El nombre lleva la versión de destino (8); una base de la v1 a la v7 se respalda una sola vez, antes de las
 * migraciones que faltan. La 5 solo agrega columnas a `project`, pero se respalda igual.
 */
export const BACKUP_BEFORE_VERSION = 8;

const two = (n: number): string => String(n).padStart(2, '0');

/** `pulse.antes-v8-AAAA-MM-DD-HHMMSS.db`, con la fecha y la hora locales del equipo (D-12). */
export function backupName(at: Date): string {
  const day = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
  const time = `${two(at.getHours())}${two(at.getMinutes())}${two(at.getSeconds())}`;
  return `pulse.antes-v${BACKUP_BEFORE_VERSION}-${day}-${time}.db`;
}

export interface BackupOptions {
  /** Ruta de la base abierta en `db`; el respaldo queda en la misma carpeta (la de datos de la app, nunca la del equipo, 4a). */
  dbFile: string;
  at: Date;
  /** Última versión que conoce la app: con menos de la 8 no hay nada que respaldar. */
  latest: number;
  /** Solo para pruebas: sustituir la copia (por defecto, copia sin pisar nada existente). */
  copy?: (from: string, to: string) => void;
}

export type BackupResult =
  { ok: true; /** `null` = no hacía falta respaldo. */ file: string | null } | { ok: false; message: string };

const FAILED: BackupResult = {
  ok: false,
  message:
    'Sus datos no cambiaron: no se pudo hacer la copia de seguridad previa a la actualización. ' +
    'Vuelva a intentarlo; si sigue fallando, avise a TI.',
};

const copyWithoutOverwriting = (from: string, to: string): void =>
  copyFileSync(from, to, constants.COPYFILE_EXCL);

/**
 * Si la base guardada es una versión anterior a la 8 (y no está vacía), la copia antes de migrar. Nunca lanza.
 * `ok: false` significa «no migres»: el motivo va en español y sin rutas.
 */
export function backupBeforeMigration(db: DatabaseSync, options: BackupOptions): BackupResult {
  let stored: number;
  try {
    stored = currentVersion(db);
  } catch {
    // Una base que no se puede leer no se respalda aquí: `migrate` la clasifica (dañada o pasajera).
    return { ok: true, file: null };
  }
  const needs =
    Number.isInteger(stored) &&
    stored >= 1 &&
    stored < BACKUP_BEFORE_VERSION &&
    options.latest >= BACKUP_BEFORE_VERSION;
  if (!needs) return { ok: true, file: null };

  const target = path.join(path.dirname(options.dbFile), backupName(options.at));
  const existed = existsSync(target);
  try {
    // La base usa WAL: lo último escrito puede estar aún en `pulse.db-wal`. Se vuelca al archivo principal y se
    // comprueba que quedó completo; si otra conexión lo impide, mejor no copiar que copiar una base a medias.
    const checkpoint = db.prepare('PRAGMA wal_checkpoint(TRUNCATE)').get() as { busy: number } | undefined;
    if (checkpoint === undefined || checkpoint.busy !== 0) return FAILED;
    (options.copy ?? copyWithoutOverwriting)(options.dbFile, target);
    return { ok: true, file: target };
  } catch {
    // Un archivo a medias parecería un respaldo bueno: se quita, salvo que ya existiera uno propio.
    if (!existed) {
      try {
        rmSync(target, { force: true });
      } catch {
        // Sin más remedio: el aviso ya dice que no se actualizó nada.
      }
    }
    return FAILED;
  }
}
