import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MAX_BOOK_BYTES, readBook } from './read-book';

// Lectura del archivo elegido (T217, plan pmo-importacion §3.1): extensión `.xlsx` y tamaño antes de leer bytes,
// con archivos reales en disco.

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-readbook-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const file = (name: string, bytes: Uint8Array | number): string => {
  const target = path.join(dir, name);
  writeFileSync(target, typeof bytes === 'number' ? Buffer.alloc(bytes) : bytes);
  return target;
};

describe('readBook — archivo real (AC11)', () => {
  it('un .xlsx devuelve sus bytes tal cual; la extensión no distingue mayúsculas', async () => {
    const bytes = Buffer.from([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]);
    expect(await readBook(file('libro.xlsx', bytes))).toEqual({ ok: true, bytes: new Uint8Array(bytes) });
    expect(await readBook(file('LIBRO.XLSX', bytes))).toMatchObject({ ok: true });
  });

  it('AC11: .xlsm, .xls, .csv y sin extensión → NotXlsx, sin leer el contenido', async () => {
    for (const name of ['libro.xlsm', 'libro.xls', 'libro.csv', 'libro', 'libro.xlsx.xlsm', 'libroxlsx']) {
      expect(await readBook(file(name, 10))).toEqual({ ok: false, code: 'NotXlsx' });
    }
  });

  it('AC11: más de 10 MB → FileTooBig; exactamente 10 MB se acepta', async () => {
    expect(MAX_BOOK_BYTES).toBe(10 * 1024 * 1024);
    expect(await readBook(file('grande.xlsx', MAX_BOOK_BYTES + 1))).toEqual({
      ok: false,
      code: 'FileTooBig',
    });
    const exact = await readBook(file('justo.xlsx', MAX_BOOK_BYTES));
    expect(exact.ok && exact.bytes.byteLength).toBe(MAX_BOOK_BYTES);
  });

  it('un archivo vacío se lee (0 bytes): el lector dirá que está vacío', async () => {
    expect(await readBook(file('vacio.xlsx', 0))).toEqual({ ok: true, bytes: new Uint8Array(0) });
  });

  it('AC11: un archivo que no existe o una carpeta con nombre .xlsx → Unreadable, sin lanzar', async () => {
    expect(await readBook(path.join(dir, 'no-existe.xlsx'))).toEqual({ ok: false, code: 'Unreadable' });
    const folder = path.join(dir, 'carpeta.xlsx');
    mkdirSync(folder);
    expect(await readBook(folder)).toEqual({ ok: false, code: 'Unreadable' });
  });
});
