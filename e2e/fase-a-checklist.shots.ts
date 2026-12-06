import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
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

// Capturas de la fase A (lista de verificación de Complejidad tecnológica) en la pestaña Clasificación:
// oscuro y claro a 1440 px (automático sin evaluar, automático con 3 marcadas, forzado) y 375 px claro con 3 marcadas.
// Salida: `PULSE_FASE_A_DIR`.
//   PULSE_SHOTS_DIR=x PULSE_FASE_A_DIR=<carpeta> npx vitest run --config vitest.e2e.config.mts e2e/fase-a-checklist.shots.ts

const outDir = process.env.PULSE_FASE_A_DIR ?? '';
const sandbox = new Sandbox();
afterAll(() => sandbox.cleanup());

type Classification = { factors: Record<string, number | null> } & Record<string, unknown>;

describe.skipIf(outDir === '')('capturas de la fase A (lista de verificación)', () => {
  it('Clasificación en los tres estados, oscuro y claro, y a 375 px', async () => {
    mkdirSync(outDir, { recursive: true });
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    const { page } = session;
    try {
      await seedScada(page);
      const current = await pulse<{ value: { classification: Classification } }>(
        page,
        'projects.get',
        SCADA_ID,
      );
      const base = current.value.classification;
      const states: Record<string, Classification> = {
        'automatico-sin-evaluar': { ...base, techChecklist: null, techForced: false },
        'automatico-3-marcadas': {
          ...base,
          techChecklist: [true, false, true, false, false, true],
          techForced: false,
        },
        forzado: {
          ...base,
          factors: { ...base.factors, techComplexity: 2 },
          techChecklist: [true, false, true, false, false, true],
          techForced: true,
        },
      };
      const shoot = async (
        name: string,
        state: Classification,
        width: number,
        theme: string,
      ): Promise<void> => {
        await pulse(page, 'projects.update', SCADA_ID, 'classification', state);
        await page.setViewportSize({ width, height: 900 });
        await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(width);
        await page.reload();
        await waitForFirstScreen(page);
        await go(page, `#/p/${SCADA_ID}/clasificacion`);
        await page
          .getByRole('group', { name: 'Lista de verificación · Complejidad tecnológica' })
          .waitFor({ state: 'visible' });
        await page.evaluate((t) => {
          document.documentElement.dataset.theme = t;
        }, theme);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        await page.screenshot({
          path: path.join(outDir, `${name}-${String(width)}-${theme}.png`),
          fullPage: true,
        });
      };
      for (const theme of ['dark', 'light']) {
        for (const [name, state] of Object.entries(states)) await shoot(name, state, 1440, theme);
      }
      await shoot('automatico-3-marcadas', states['automatico-3-marcadas'] as Classification, 375, 'light');
    } finally {
      await closeGracefully(session);
    }
  });
});
