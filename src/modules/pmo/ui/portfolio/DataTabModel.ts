import type { FileInfo, LoadResult } from '../../portfolio/model';
import { daysBetween, longDate } from '../../../../renderer/ui/format';

// Lógica pura de la pestaña Datos (T118): textos seguros para pantalla, fechas de lectura y archivos que no cuentan.

/** Lo que se muestra cuando el motivo del lector trae algo técnico (ruta, pila de llamadas, código de error). */
export const GENERIC_REASON =
  'No se pudo leer este archivo. Comprueba que se abre en Excel y vuelve a guardarlo como .xlsx.';

const TECHNICAL = new RegExp(
  [
    String.raw`\\`, // ruta de Windows
    String.raw`\b[A-Za-z]:/`, // unidad
    String.raw`(^|\s)/(?:Users|home|var|tmp|mnt|opt|etc)\b`, // ruta de usuario o del sistema
    String.raw`^\s*at\s`, // línea de una pila de llamadas
    String.raw`\bat \S+ \(`,
    String.raw`\w+Error\b|\bError:`, // TypeError, «Error: ...»
    String.raw`\b(?:ENOENT|EPERM|EACCES|EBUSY|EISDIR|ENOTDIR|EMFILE|EIO)\b`,
    String.raw`node_modules|\.(?:ts|tsx|js|mjs|cjs):\d+`,
  ].join('|'),
  'm',
);

/** ¿El texto trae una ruta, una pila de llamadas o un código de error crudo? */
export const looksTechnical = (text: string): boolean => TECHNICAL.test(text);

/** El motivo tal cual si es una frase para personas; si trae una ruta o un error crudo, el texto genérico. */
export function safeReason(reason: string): string {
  const text = reason.trim();
  return text === '' || TECHNICAL.test(text) ? GENERIC_REASON : text;
}

/** Nombre relativo con «/»; una ruta absoluta se reduce a su último tramo. Nunca una ruta de la máquina. */
export function safeFileName(file: string): string {
  const slashed = file.trim().replace(/\\/g, '/');
  const name = /^[A-Za-z]:\/|^\//.test(slashed) ? (slashed.split('/').pop() ?? '') : slashed;
  return name === '' ? 'Archivo sin nombre' : name;
}

const two = (n: number): string => String(n).padStart(2, '0');

export interface Stamp {
  /** `AAAA-MM-DD` local, para contar días contra el corte. */
  day: string;
  /** `4 dic 2026, 16:20`. */
  text: string;
}

/** Instante ISO → fecha y hora locales; `null` si no es una fecha. */
export function stampOf(iso: string): Stamp | null {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return null;
  const day = `${String(at.getFullYear())}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
  return { day, text: `${longDate(day)}, ${two(at.getHours())}:${two(at.getMinutes())}` };
}

/** Días sin actualizar el archivo al corte (nunca negativos). */
export const staleDays = (stamp: Stamp, cutoff: string): number =>
  Math.max(0, daysBetween(stamp.day, cutoff));

/** Más allá de estos días un archivo se marca «sin actualizar». */
export const STALE_AFTER_DAYS = 30;

export const daysAgo = (days: number): string =>
  days === 0 ? 'hoy' : `hace ${String(days)} ${days === 1 ? 'día' : 'días'}`;

const sameAuthor = (a: string | null, b: string | null): boolean =>
  a !== null && b !== null && a.trim().toLowerCase() === b.trim().toLowerCase() && a.trim() !== '';

/**
 * Archivos que no aportaron ningún proyecto porque el mismo autor ya está en otro formato (copia publicada y su libro
 * exportado): se cuentan una vez, con la lectura más reciente y sin aviso. Devuelve archivo → nombre del que quedó.
 */
export function supersededFiles(load: LoadResult): Map<string, string> {
  const used = (f: FileInfo): boolean => load.projects.some((p) => p.source.file === f.file);
  const out = new Map<string, string>();
  for (const f of load.files) {
    if (f.projectCount === 0 || used(f)) continue;
    const winner = load.files
      .filter((g) => g.file !== f.file && g.format !== f.format && sameAuthor(g.author, f.author) && used(g))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    if (winner !== undefined) out.set(f.file, safeFileName(winner.file));
  }
  return out;
}
