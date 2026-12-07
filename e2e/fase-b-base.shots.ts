import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { Page } from 'playwright-core';
import { closeGracefully, go, launch, pulse, Sandbox, seedScada, SCADA_ID } from './harness';

// Capturas de la fase B (base del look and feel de CMI): «Mis proyectos» y un proyecto, en oscuro y claro, a 1440 y
// 768 px, con la barra lateral visible y escondida (a 768 px: barra superior cerrada y con «Menú» abierto).
// Salida: `PULSE_FASE_B_DIR`. Se corre a propósito, no en `npm run e2e`:
//   PULSE_SHOTS_DIR=x PULSE_FASE_B_DIR=<carpeta> npx vitest run --config vitest.e2e.config.mts e2e/fase-b-base.shots.ts

const outDir = process.env.PULSE_FASE_B_DIR ?? '';
const sandbox = new Sandbox();
afterAll(() => sandbox.cleanup());

const settle = async (page: Page): Promise<void> => {
  await page.locator('main.canvas:not([aria-busy="true"]) h1').first().waitFor({ state: 'visible' });
  await page.locator('main.canvas [aria-busy="true"]').first().waitFor({ state: 'detached' });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
};

describe.skipIf(outDir === '')('capturas de la fase B (base)', () => {
  it('guarda un PNG por pantalla, tema, ancho y estado de la barra', async () => {
    mkdirSync(outDir, { recursive: true });
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    const { page } = session;
    const files: string[] = [];
    const shoot = async (name: string): Promise<void> => {
      const file = path.join(outDir, `${name}.png`);
      await page.screenshot({ path: file, fullPage: true });
      files.push(file);
    };
    try {
      await seedScada(page);
      for (const width of [1440, 768] as const) {
        await page.setViewportSize({ width, height: 900 });
        await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(width);
        for (const theme of ['dark', 'light'] as const) {
          await page.evaluate((t) => {
            document.documentElement.dataset.theme = t;
          }, theme);
          for (const [screen, hash] of [
            ['mis-proyectos', '#/'],
            ['proyecto', `#/p/${SCADA_ID}/resumen`],
          ] as const) {
            await go(page, hash);
            await settle(page);
            if (width === 1440) {
              await pulse(page, 'setup.setSidebar', false);
              await page.reload();
              await settle(page);
              await page.evaluate((t) => {
                document.documentElement.dataset.theme = t;
              }, theme);
              await shoot(`${screen}-${String(width)}-${theme}-barra-visible`);
              await page.locator('[data-sidebar-toggle="side"]').click();
              await page.locator('aside.sb[inert]').waitFor({ state: 'attached' });
              await page.waitForTimeout(350);
              await shoot(`${screen}-${String(width)}-${theme}-barra-escondida`);
              await pulse(page, 'setup.setSidebar', false);
            } else {
              await shoot(`${screen}-${String(width)}-${theme}-menu-cerrado`);
              await page.getByRole('button', { name: 'Menú' }).click();
              await shoot(`${screen}-${String(width)}-${theme}-menu-abierto`);
              await page.getByRole('button', { name: 'Menú' }).click();
            }
          }
        }
      }
    } finally {
      await closeGracefully(session);
    }
    expect(files).toHaveLength(16);
  });
});
