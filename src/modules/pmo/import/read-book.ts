import { open } from 'node:fs/promises';
import path from 'node:path';
import { LIMITS } from '../portfolio/read-workbook';

// Lectura del archivo que la persona eligió en el cuadro nativo (T217; plan pmo-importacion §3.1). Un libro es
// entrada no confiable: primero la extensión (`.xlsx`, sin distinguir mayúsculas) y el tamaño, y solo después los
// bytes. El tamaño se comprueba sobre el archivo ya abierto y la lectura nunca pasa de ese tamaño, así que un archivo
// que crece entre la comprobación y la lectura no entra. Nunca lanza; la ruta no sale de aquí.

export const MAX_BOOK_BYTES = LIMITS.bytes;

export type ReadBookResult =
  { ok: true; bytes: Uint8Array } | { ok: false; code: 'NotXlsx' | 'FileTooBig' | 'Unreadable' };

export async function readBook(filePath: string): Promise<ReadBookResult> {
  if (path.extname(filePath).toLowerCase() !== '.xlsx') return { ok: false, code: 'NotXlsx' };
  let handle: Awaited<ReturnType<typeof open>> | null = null;
  try {
    handle = await open(filePath, 'r');
    const info = await handle.stat();
    if (!info.isFile()) return { ok: false, code: 'Unreadable' };
    if (info.size > MAX_BOOK_BYTES) return { ok: false, code: 'FileTooBig' };
    // Un byte más que el tamaño comprobado: si llega a leerse, el archivo cambió mientras se leía y no se usa.
    const buffer = Buffer.alloc(info.size + 1);
    let total = 0;
    for (;;) {
      const { bytesRead } = await handle.read(buffer, total, buffer.length - total, total);
      if (bytesRead === 0) break;
      total += bytesRead;
      if (total > info.size) return { ok: false, code: 'Unreadable' };
    }
    return { ok: true, bytes: new Uint8Array(buffer.buffer, buffer.byteOffset, total) };
  } catch {
    return { ok: false, code: 'Unreadable' };
  } finally {
    await handle?.close().catch(() => undefined);
  }
}
