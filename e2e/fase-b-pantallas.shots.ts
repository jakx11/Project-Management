import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { Page } from 'playwright-core';
import {
  closeGracefully,
  go,
  launch,
  pulse,
  Sandbox,
  seedScada,
  SCADA_ID,
  waitForFirstScreen,
} from './harness';

// Capturas de la fase B (todas las pantallas): primera vez, Mis proyectos con y sin datos, el proyecto en cada pestaña,
// Parámetros y Recuperar; oscuro y claro, a 1440, 768 y 375 px, con la barra visible y escondida donde aplica.
// Salida: `PULSE_FASE_B_DIR`. Filtros opcionales: `PULSE_FASE_B_WIDTHS=1440,375`, `PULSE_FASE_B_ONLY=resumen`.
//   PULSE_SHOTS_DIR=x PULSE_FASE_B_DIR=<carpeta> npx vitest run --config vitest.e2e.config.mts e2e/fase-b-pantallas.shots.ts

const outDir = process.env.PULSE_FASE_B_DIR ?? '';
const widths = (process.env.PULSE_FASE_B_WIDTHS ?? '1440,768,375').split(',').map(Number);
const only = process.env.PULSE_FASE_B_ONLY;
const sandbox = new Sandbox();
afterAll(() => sandbox.cleanup());

const settle = async (page: Page): Promise<void> => {
  await page.locator('main.canvas:not([aria-busy="true"]) h1').first().waitFor({ state: 'visible' });
  await page.locator('main.canvas [aria-busy="true"]').first().waitFor({ state: 'detached' });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
};

const TABS = ['resumen', 'datos', 'clasificacion', 'pc', 'hitos', 'raid', 'pruebas', 'beneficios'] as const;

async function run(
  page: Page,
  scenario: string,
  routes: readonly (readonly [string, string])[],
): Promise<number> {
  let count = 0;
  const shoot = async (name: string): Promise<void> => {
    await page.screenshot({ path: path.join(outDir, `${scenario}-${name}.png`), fullPage: true });
    count += 1;
  };
  const setTheme = (theme: string): Promise<void> =>
    page.evaluate((t) => {
      document.documentElement.dataset.theme = t;
    }, theme);
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(width);
    for (const theme of ['dark', 'light'] as const) {
      await setTheme(theme);
      for (const [name, hash] of routes) {
        if (only !== undefined && !name.includes(only)) continue;
        await go(page, hash);
        await settle(page);
        await setTheme(theme);
        const tag = `${name}-${String(width)}-${theme}`;
        if (width > 1100) {
          await shoot(`${tag}-barra-visible`);
          await page.locator('[data-sidebar-toggle="side"]').click();
          await page.locator('aside.sb[inert]').waitFor({ state: 'attached' });
          await page.waitForTimeout(350);
          await shoot(`${tag}-barra-escondida`);
          await page.locator('[data-sidebar-toggle="header"]').click();
          await page.locator('aside.sb:not([inert])').waitFor({ state: 'attached' });
          await page.waitForTimeout(350);
        } else {
          await shoot(`${tag}-menu-cerrado`);
          if (width === 768 || name === 'mis-proyectos') {
            await page.getByRole('button', { name: 'Menú' }).click();
            await shoot(`${tag}-menu-abierto`);
            await page.getByRole('button', { name: 'Menú' }).click();
          }
        }
      }
    }
  }
  return count;
}

describe.skipIf(outDir === '')('capturas de la fase B (todas las pantallas)', () => {
  it('con datos', async () => {
    mkdirSync(outDir, { recursive: true });
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    try {
      await seedScada(session.page);
      const routes = [
        ['mis-proyectos', '#/'],
        ...TABS.map((t) => [`proyecto-${t}`, `#/p/${SCADA_ID}/${t}`] as const),
        ['parametros', '#/parametros'],
        ['recuperar', '#/recuperar'],
      ] as const;
      expect(await run(session.page, 'datos', routes)).toBeGreaterThan(0);
    } finally {
      await closeGracefully(session);
    }
  });
  it('sin datos (carpeta elegida, sin proyectos)', async () => {
    const session = await launch({ userData: sandbox.make('perfil3'), teamFolder: sandbox.make('equipo3') });
    const { page } = session;
    try {
      await pulse(page, 'setup.chooseTeamFolder');
      await page.reload();
      await waitForFirstScreen(page);
      await run(page, 'vacio', [['mis-proyectos', '#/']]);
    } finally {
      await closeGracefully(session);
    }
  });
  it('primera vez (sin carpeta)', async () => {
    const session = await launch({ userData: sandbox.make('perfil2') });
    try {
      await run(session.page, 'primera-vez', [['primera-vez', '#/']]);
    } finally {
      await closeGracefully(session);
    }
  });
});
