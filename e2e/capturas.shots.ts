import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { Page } from 'playwright-core';
import { TABS } from '../src/renderer/route';
import { closeGracefully, go, launch, Sandbox, seedScada, SCADA_ID, type Session } from './harness';

// Capturas de cada pantalla con datos de muestra (proyecto SCADA creado por la API, carpeta temporal), a 375, 768
// y 1440 px de ancho, en tema claro y oscuro (T028). Salida: `PULSE_SHOTS_DIR` (lo pone `npm run e2e:shots`).
// Nombre de cada archivo: `<pantalla>-<ancho>-<tema>.png`.

const outDir = process.env.PULSE_SHOTS_DIR ?? '';
const WIDTHS = [375, 768, 1440] as const;
const THEMES = ['dark', 'light'] as const;
const HEIGHT = 900;

const sandbox = new Sandbox();
afterAll(() => sandbox.cleanup());

/** Fija el área de la página al ancho pedido (emulación exacta: el tamaño de la ventana varía con la escala de pantalla). */
async function resize(session: Session, width: number): Promise<void> {
  await session.page.setViewportSize({ width, height: HEIGHT });
  await expect.poll(() => session.page.evaluate(() => window.innerWidth)).toBe(width);
}

const setTheme = (page: Page, theme: string): Promise<void> =>
  page.evaluate((t) => {
    document.documentElement.dataset.theme = t;
  }, theme);

const settle = async (page: Page): Promise<void> => {
  await page.locator('main.canvas:not([aria-busy="true"]) h1').first().waitFor({ state: 'visible' });
  await page.locator('main.canvas [aria-busy="true"]').first().waitFor({ state: 'detached' });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
};

interface Screen {
  name: string;
  hash: string;
}

describe('capturas de pantallas (T028)', () => {
  it('guarda un PNG por pantalla, ancho y tema', async () => {
    expect(outDir, 'falta PULSE_SHOTS_DIR: usa npm run e2e:shots').not.toBe('');
    mkdirSync(outDir, { recursive: true });
    const session = await launch({
      userData: sandbox.make('perfil'),
      teamFolder: sandbox.make('equipo'),
    });
    const { page } = session;
    const files: string[] = [];

    const shoot = async (screens: Screen[]): Promise<void> => {
      for (const width of WIDTHS) {
        await resize(session, width);
        for (const theme of THEMES) {
          await setTheme(page, theme);
          for (const screen of screens) {
            await go(page, screen.hash);
            await settle(page);
            // Sin scroll horizontal de página a ningún ancho.
            const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
            expect(scrollWidth, `${screen.name} ${String(width)} ${theme}`).toBeLessThanOrEqual(width);
            const file = path.join(outDir, `${screen.name}-${String(width)}-${theme}.png`);
            await page.screenshot({ path: file, fullPage: true });
            files.push(file);
          }
        }
      }
    };

    try {
      // Sin carpeta elegida: la primera vez.
      await shoot([{ name: 'primera-vez', hash: '#/' }]);

      // Con el proyecto SCADA de muestra: el resto de las pantallas.
      await seedScada(page);
      await shoot([
        { name: 'mis-proyectos', hash: '#/' },
        ...TABS.map((tab) => ({ name: `proyecto-${tab}`, hash: `#/p/${SCADA_ID}/${tab}` })),
        { name: 'parametros', hash: '#/parametros' },
        { name: 'recuperar', hash: '#/recuperar' },
      ]);
    } finally {
      await closeGracefully(session);
    }
    expect(files).toHaveLength(WIDTHS.length * THEMES.length * (1 + 1 + TABS.length + 2));
  });
});
