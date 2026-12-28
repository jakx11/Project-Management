import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PDF_WINDOW_OPTIONS, renderReportPdf, type PdfWindow } from './pdf-window';

// Ventana oculta del PDF (spec reportes-gerencia, D-2): aislada, sin red y sin dejar temporales.

let root: string;
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'pulse-pdf-test-'));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function fake(
  print: () => Promise<Uint8Array>,
  ownUrl: (file: string) => string = (file) => pathToFileURL(file).href,
) {
  const seen = { destroyed: false, html: '', file: '', blocked: [] as string[] };
  let filter: Parameters<PdfWindow['webContents']['session']['webRequest']['onBeforeRequest']>[0];
  const window: PdfWindow = {
    loadFile: (file) => {
      seen.file = file;
      seen.html = readFileSync(file, 'utf8');
      for (const url of [ownUrl(file), 'data:image/png;base64,x', 'https://x.test/a', 'file:///c:/x'])
        filter({ url }, ({ cancel }) => cancel && seen.blocked.push(url));
      return Promise.resolve();
    },
    destroy: () => {
      seen.destroyed = true;
    },
    webContents: {
      printToPDF: print,
      on: () => undefined,
      setWindowOpenHandler: () => undefined,
      session: { webRequest: { onBeforeRequest: (listener) => (filter = listener) } },
    },
  };
  return { seen, create: () => window };
}

describe('renderReportPdf', () => {
  it('la ventana va oculta, aislada, sin preload ni guion', () => {
    expect(PDF_WINDOW_OPTIONS.show).toBe(false);
    expect(PDF_WINDOW_OPTIONS.webPreferences).toMatchObject({
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      javascript: false,
    });
    expect(PDF_WINDOW_OPTIONS.webPreferences?.preload).toBeUndefined();
  });

  it('carga el HTML, bloquea todo lo demás y no deja temporales', async () => {
    const { seen, create } = fake(() => Promise.resolve(new Uint8Array([1])));
    const pdf = await renderReportPdf('<p>hola</p>', create, { landscape: true, tmpRoot: root });
    expect([...pdf]).toEqual([1]);
    expect(seen.html).toBe('<p>hola</p>');
    expect(seen.blocked).toEqual(['https://x.test/a', 'file:///c:/x']);
    expect(seen.destroyed).toBe(true);
    expect(readdirSync(root)).toEqual([]);
  });

  it('reconoce su propio archivo aunque la ruta temporal lleve «~» (nombres cortos de Windows)', async () => {
    const short = mkdtempSync(path.join(root, 'USUARIO~1-'));
    const { seen, create } = fake(
      () => Promise.resolve(new Uint8Array([1])),
      (file) => pathToFileURL(file).href.replaceAll('%7E', '~'),
    );
    await renderReportPdf('<p></p>', create, { landscape: true, tmpRoot: short });
    expect(seen.blocked).toEqual(['https://x.test/a', 'file:///c:/x']);
  });

  it('si falla o no termina, cierra la ventana y borra el temporal', async () => {
    for (const print of [
      () => Promise.reject(new Error('x')),
      () => new Promise<Uint8Array>(() => undefined),
    ]) {
      const { seen, create } = fake(print);
      await expect(
        renderReportPdf('<p></p>', create, { landscape: true, tmpRoot: root, timeoutMs: 20 }),
      ).rejects.toThrow();
      expect(seen.destroyed).toBe(true);
      expect(readdirSync(root)).toEqual([]);
    }
  });
});
