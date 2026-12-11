import { timingSafeEqual } from 'node:crypto';
import type { ProjectContent } from '../portfolio/model';
import type { ImportMode, ImportSession } from './types';

// Ranura de la importación, genérica en su contenido (T340: la del libro de portafolio y la del libro 25 son dos
// instancias). (T216; plan pmo-importacion §2, §3.1 y §4.4). Una sola, en memoria del proceso principal:
// el contenido ya leído del libro, la revisión de datos de ese momento y un token aleatorio. Entre `inspect` y `apply`
// el renderer solo lleva el token, nunca el contenido (principios 16 y 4c). Caduca a los 15 min desde que se abre, se
// reemplaza con cada `inspect` y se borra con `clear()` (el servicio lo llama cuando un `apply` aplicó algo). Leerla
// no la consume: «Importar los demás» es una segunda llamada con el mismo token. Nada de esto cruza el IPC.

export const SESSION_TTL_MS = 15 * 60 * 1000;

export interface ImportSessionDeps {
  /** Milisegundos (reloj inyectable). */
  now(): number;
  /** `crypto.randomUUID` en producción. */
  newToken(): string;
}

export interface ImportSessionStore<C = ProjectContent[]> {
  /** Abre la ranura (reemplaza la anterior) y responde solo el token. */
  open(input: { mode: ImportMode; fileName: string; content: C; revision: number }): string;
  /** La ranura de ese token, o `null` si no existe o caducó (→ `PreviewExpired`). No la consume. */
  get(token: string): Readonly<ImportSession<C>> | null;
  clear(): void;
}

/** Congela en profundidad: lo leído del libro no cambia entre la vista previa y el guardado. */
function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/** Comparación en tiempo constante (para iguales longitudes): no filtra el token por tiempo de respuesta. */
function sameToken(a: string, b: string): boolean {
  const left = Buffer.from(a, 'utf8');
  const right = Buffer.from(b, 'utf8');
  return left.length === right.length && timingSafeEqual(left, right);
}

export function createImportSession<C = ProjectContent[]>(deps: ImportSessionDeps): ImportSessionStore<C> {
  let slot: { session: Readonly<ImportSession<C>>; openedAt: number } | null = null;

  return {
    open({ mode, fileName, content, revision }) {
      const token = deps.newToken();
      if (typeof token !== 'string' || token.length === 0) throw new Error('No se pudo generar el token.');
      const openedAt = deps.now();
      slot = {
        openedAt,
        session: deepFreeze({
          token,
          mode: structuredClone(mode),
          fileName,
          content: structuredClone(content),
          revision,
          expiresAt: openedAt + SESSION_TTL_MS,
        }),
      };
      return token;
    },

    get(token) {
      if (slot === null || typeof token !== 'string' || token.length === 0) return null;
      const at = deps.now();
      // Caducada, o el reloj retrocedió antes de la apertura: la ranura muere (no se alarga la vida del token).
      if (at >= slot.session.expiresAt || at < slot.openedAt) {
        slot = null;
        return null;
      }
      return sameToken(token, slot.session.token) ? slot.session : null;
    },

    clear() {
      slot = null;
    },
  };
}
