import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BrowserWindowConstructorOptions } from 'electron';

// PDF de un reporte HTML (spec reportes-gerencia, D-2): el mismo HTML cargado en una ventana oculta, aislada, sin
// preload, sin guion y sin red, con sus estilos de impresión. El archivo temporal se borra siempre. La política de
// la ventana principal no se toca.

/** Plazo para cargar e imprimir; pasado, el PDF se da por fallido. */
export const PDF_TIMEOUT_MS = 30_000;

export interface PdfWindow {
  loadFile(file: string): Promise<void>;
  destroy(): void;
  webContents: {
    printToPDF(options: Electron.PrintToPDFOptions): Promise<Uint8Array>;
    on(event: 'will-navigate', listener: (event: { preventDefault(): void }) => void): void;
    setWindowOpenHandler(handler: () => { action: 'deny' }): void;
    session: {
      webRequest: {
        onBeforeRequest(
          listener: (details: { url: string }, callback: (response: { cancel: boolean }) => void) => void,
        ): void;
      };
    };
  };
}

export const PDF_WINDOW_OPTIONS: BrowserWindowConstructorOptions = {
  show: false,
  width: 1280,
  height: 900,
  webPreferences: {
    contextIsolation: true,
    sandbox: true,
    nodeIntegration: false,
    javascript: false,
    webSecurity: true,
    webviewTag: false,
    spellcheck: false,
    // Sesión propia en memoria: su bloqueo de red no toca la de la ventana principal.
    partition: 'pulse-report-pdf',
  },
};

export async function renderReportPdf(
  html: string,
  create: (options: BrowserWindowConstructorOptions) => PdfWindow,
  {
    landscape,
    timeoutMs = PDF_TIMEOUT_MS,
    tmpRoot = tmpdir(),
  }: { landscape: boolean; timeoutMs?: number; tmpRoot?: string },
): Promise<Uint8Array> {
  const dir = await mkdtemp(path.join(tmpRoot, 'pulse-reporte-'));
  let window: PdfWindow | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const file = path.join(dir, 'reporte.html');
    await writeFile(file, html, 'utf8');
    // Se comparan rutas, no textos: Chromium deja «~» (nombres cortos de Windows) y `pathToFileURL` lo codifica.
    const isOwn = (url: string): boolean =>
      url.startsWith('file:') && path.resolve(fileURLToPath(url)) === path.resolve(file);
    window = create(PDF_WINDOW_OPTIONS);
    const contents = window.webContents;
    // Solo el propio archivo y lo que trae dentro: nada de red ni de otros archivos.
    contents.session.webRequest.onBeforeRequest(({ url }, callback) =>
      callback({ cancel: !(url.startsWith('data:') || isOwn(url)) }),
    );
    contents.on('will-navigate', (event) => event.preventDefault());
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    const loaded = window;
    const work = loaded.loadFile(file).then(() =>
      loaded.webContents.printToPDF({
        landscape,
        pageSize: 'A4',
        printBackground: true,
        preferCSSPageSize: true,
      }),
    );
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('El PDF tardó demasiado.')), timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    window?.destroy();
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}
