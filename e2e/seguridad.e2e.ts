import { afterEach, describe, expect, it } from 'vitest';
import { PRODUCTION_CSP } from '../src/main/security';
import { OPERATIONS } from '../src/shared/ipc/channels';
import { closeGracefully, launch, Sandbox } from './harness';

// Recorrido 3 (constitución 16): la ventana real está aislada, la página no toca Node, solo existe `window.pulse`,
// no se navega fuera ni se abren ventanas, y la CSP está puesta.

const sandbox = new Sandbox();
afterEach(() => sandbox.cleanup());

describe('e2e: seguridad de la ventana (constitución 16)', () => {
  it('aísla la ventana, solo expone window.pulse y bloquea navegación, ventanas nuevas y código evaluado', async () => {
    const session = await launch({ userData: sandbox.make('perfil') });
    const { app, page } = session;
    try {
      // 1. Opciones de la ventana, leídas del proceso principal.
      const prefs = await app.evaluate(({ BrowserWindow }) => {
        // Existe en tiempo de ejecución (Electron lo usa para depurar), pero no está en los tipos.
        const contents = BrowserWindow.getAllWindows()[0]?.webContents as unknown as
          { getLastWebPreferences: () => Record<string, unknown> } | undefined;
        const wp = contents?.getLastWebPreferences();
        return {
          contextIsolation: wp?.contextIsolation,
          nodeIntegration: wp?.nodeIntegration,
          sandbox: wp?.sandbox,
          webviewTag: wp?.webviewTag,
        };
      });
      expect(prefs).toEqual({
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webviewTag: false,
      });

      // 2. La página no tiene Node.
      const globals = await page.evaluate(() => ({
        require: typeof (window as unknown as Record<string, unknown>).require,
        process: typeof (window as unknown as Record<string, unknown>).process,
        module: typeof (window as unknown as Record<string, unknown>).module,
        Buffer: typeof (window as unknown as Record<string, unknown>).Buffer,
        electron: typeof (window as unknown as Record<string, unknown>).electron,
        ipcRenderer: typeof (window as unknown as Record<string, unknown>).ipcRenderer,
      }));
      expect(globals).toEqual({
        require: 'undefined',
        process: 'undefined',
        module: 'undefined',
        Buffer: 'undefined',
        electron: 'undefined',
        ipcRenderer: 'undefined',
      });

      // 3. Lo único que el preload deja pasar es window.pulse, con exactamente las operaciones del contrato.
      const exposed = await page.evaluate(() => {
        const api = window.pulse as unknown as Record<string, Record<string, unknown>>;
        return {
          groups: Object.keys(api).sort(),
          operations: Object.entries(api)
            .flatMap(([group, methods]) =>
              Object.entries(methods).map(([name, fn]) => `${group}.${name}:${typeof fn}`),
            )
            .sort(),
        };
      });
      expect(OPERATIONS).toHaveLength(35);
      expect(exposed.operations).toEqual(OPERATIONS.map((op) => `${op}:function`).sort());
      expect(exposed.groups).toEqual([...new Set(OPERATIONS.map((op) => op.split('.')[0]))].sort());

      // 3b. `pulse` es lo ÚNICO que el preload añade a `window`: se compara con un marco en blanco del mismo
      // Chromium (sin preload) y la única propiedad propia de más debe ser `pulse`.
      const added = await page.evaluate(() => {
        const frame = document.createElement('iframe');
        frame.style.display = 'none';
        document.body.append(frame);
        const baseline = new Set(Object.getOwnPropertyNames(frame.contentWindow));
        frame.remove();
        return Object.getOwnPropertyNames(window)
          .filter((name) => !baseline.has(name))
          .sort();
      });
      // zod (validación en la interfaz) deja sus dos registros en `globalThis`; no son parte del preload.
      expect(added.filter((name) => !name.startsWith('__zod_'))).toEqual(['pulse']);

      // 4. Navegación y ventanas nuevas bloqueadas.
      const home = page.url();
      await page.evaluate(() => {
        window.location.href = 'https://example.com/';
      });
      await page.evaluate(() => {
        window.location.href = 'file:///C:/Windows/win.ini';
      });
      await page.waitForTimeout(800);
      expect(page.url()).toBe(home);
      const opened = await page.evaluate(() => window.open('https://example.com/', '_blank') === null);
      expect(opened).toBe(true);
      await page.waitForTimeout(500);
      expect(app.windows()).toHaveLength(1);
      expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1);

      // 5. CSP: está en la página y de verdad bloquea (red y código evaluado).
      const csp = await page.evaluate(
        () =>
          document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content') ??
          null,
      );
      expect(csp).toBe(PRODUCTION_CSP);
      expect(csp).toContain("connect-src 'none'");
      const blocked = await page.evaluate(async () => {
        const fetched = await fetch('https://example.com/').then(
          () => 'permitido',
          () => 'bloqueado',
        );
        // Un script en línea metido en la página (lo que haría una inyección) no debe ejecutarse.
        const script = document.createElement('script');
        script.textContent = 'window.__inyectado = true';
        document.head.append(script);
        const evaluated =
          (window as unknown as Record<string, unknown>).__inyectado === true ? 'permitido' : 'bloqueado';
        script.remove();
        return { fetched, evaluated };
      });
      expect(blocked).toEqual({ fetched: 'bloqueado', evaluated: 'bloqueado' });
    } finally {
      await closeGracefully(session);
    }
  });
});
