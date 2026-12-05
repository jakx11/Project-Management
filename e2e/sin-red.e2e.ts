import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { closeGracefully, go, launch, Sandbox, seedScada, SCADA_ID } from './harness';

// Recorrido 4 (CA-31, parte automática): la app no necesita red.
// - Página: ninguna petición fuera del paquete, sin errores (la CSP los mostraría) y todas las pantallas cargan.
// - Proceso principal: el detector `net-hook.cjs` anota todo intento de conexión no local (fetch, http/https, sockets,
//   DNS, net.request/net.fetch de Electron, webRequest); se exigen 0. Una prueba de control demuestra que SÍ detecta.
// - Los interruptores de Chromium (sin resolución de nombres, proxy muerto) no prueban nada por sí solos: hacen que la
//   app, además, tenga que funcionar sin ningún camino a la red.

const sandbox = new Sandbox();
afterEach(() => sandbox.cleanup());

const isLocal = (url: string): boolean => /^(file|data|blob|devtools|chrome-extension):/i.test(url);

const NO_NETWORK = [
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost',
  '--proxy-server=http://127.0.0.1:9',
];

interface Attempt {
  kind: string;
  target: string;
}
const attemptsIn = (file: string): Attempt[] =>
  existsSync(file)
    ? readFileSync(file, 'utf8')
        .split('\n')
        .filter((line) => line !== '')
        .map((line) => JSON.parse(line) as Attempt)
    : [];

/** El título de cada pantalla (texto que debe contener su h1): la pantalla cargó la correcta, no otra. */
const SCREENS: [hash: string, heading: string][] = [
  ['#/', 'Mis proyectos'],
  ['#/carpeta', 'Mis proyectos'],
  ['#/parametros', 'Parámetros del equipo'],
  ['#/recuperar', 'Recuperar mis proyectos'],
  ...(['resumen', 'clasificacion', 'pc', 'hitos', 'raid', 'pruebas', 'beneficios', 'datos'] as const).map(
    (tab): [string, string] => [`#/p/${SCADA_ID}/${tab}`, 'Modernización SCADA Planta Umaña'],
  ),
];

describe('e2e: sin red (CA-31)', () => {
  it('con la red cortada carga todas las pantallas, la página no pide nada fuera y el proceso principal no intenta conectarse', async () => {
    const netLog = path.join(sandbox.make('red'), 'net.log');
    const session = await launch({
      userData: sandbox.make('perfil'),
      teamFolder: sandbox.make('equipo'),
      args: NO_NETWORK,
      netLog,
    });
    const { page } = session;
    const requested: string[] = [];
    const problems: string[] = [];
    page.on('request', (request) => requested.push(request.url()));
    page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(`console: ${message.text()}`);
    });
    try {
      // Recarga con los oyentes puestos: se ven también los recursos de la carga inicial.
      await page.reload();
      await page.locator('aside.side').waitFor();
      await seedScada(page);

      for (const [hash, heading] of SCREENS) {
        await go(page, hash);
        await page.locator('main.canvas:not([aria-busy="true"]) h1').first().waitFor({ state: 'visible' });
        // La pantalla terminó de cargar sus datos (sin esqueletos) antes de pasar a la siguiente.
        await page.locator('main.canvas [aria-busy="true"]').first().waitFor({ state: 'detached' });
        const title = (await page.locator('main.canvas h1').first().innerText()).replace(/\s+/g, ' ').trim();
        expect(title, `título de ${hash}`).toContain(heading);
        expect(await page.locator('main.canvas [role="alert"]').count(), `alerta en ${hash}`).toBe(0);
      }

      const resources = await page.evaluate(() =>
        performance.getEntriesByType('resource').map((e) => e.name),
      );
      const outside = [...requested, ...resources].filter((url) => !isLocal(url));
      expect(outside, 'peticiones fuera del paquete').toEqual([]);
      expect(requested.filter((url) => /^https?:|^wss?:|^ftp:/i.test(url))).toEqual([]);
      expect(problems).toEqual([]);

      // El proceso principal (arranque incluido, porque el detector se carga antes que la app) no intentó salir.
      expect(attemptsIn(netLog), 'intentos de conexión del proceso principal').toEqual([]);
    } finally {
      await closeGracefully(session);
    }
  });

  it('control positivo: el detector del proceso principal SÍ ve un fetch y un net.request externos', async () => {
    const netLog = path.join(sandbox.make('red'), 'net.log');
    const session = await launch({ userData: sandbox.make('perfil'), args: NO_NETWORK, netLog });
    try {
      expect(attemptsIn(netLog)).toEqual([]);
      await session.app.evaluate(async ({ net }) => {
        await fetch('https://example.com/control-fetch').catch(() => undefined);
        try {
          net
            .request('https://example.org/control-net')
            .on('error', () => undefined)
            .end();
        } catch {
          // Lo que importa es que el intento quede anotado.
        }
      });
      await expect
        .poll(() => attemptsIn(netLog).map((a) => a.kind))
        .toEqual(expect.arrayContaining(['fetch', 'electron.net.request']));
      expect(attemptsIn(netLog).map((a) => a.target)).toEqual(
        expect.arrayContaining(['https://example.com/control-fetch']),
      );
    } finally {
      await closeGracefully(session);
    }
  });
});
