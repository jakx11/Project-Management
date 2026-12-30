import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { Page } from 'playwright-core';
import { closeGracefully, go, launch, Sandbox, SCADA_ID, seedScada, type Session } from './harness';

// T019: 12 capturas del rediseño «sala de control» (Resumen y Tablero × 1440/768/390 × oscuro/claro) con datos
// inventados del proyecto SCADA de muestra. Salida: `PULSE_SHOTS_DIR`. Con `PULSE_SHOTS_HTML=1` guarda además una copia
// HTML autónoma (estilos y fuentes incluidos) de cada pantalla a 1440 para el medidor `inspect.mjs` del skill `design`.

const outDir = process.env.PULSE_SHOTS_DIR ?? '';
const saveHtml = process.env.PULSE_SHOTS_HTML === '1';
const WIDTHS = [1440, 768, 390] as const;
const THEMES = ['dark', 'light'] as const;
const SCREENS = [
  { name: 'resumen', hash: `#/p/${SCADA_ID}/resumen` },
  { name: 'tablero', hash: '#/portafolio' },
] as const;

const sandbox = new Sandbox();
afterAll(() => sandbox.cleanup());

async function resize(session: Session, width: number): Promise<void> {
  await session.page.setViewportSize({ width, height: 900 });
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

/** Copia autónoma de la pantalla: estilos en línea, sin scripts (para medirla fuera de Electron). */
const standalone = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const css = [...document.styleSheets]
      .map((s) => [...s.cssRules].map((r) => r.cssText).join('\n'))
      .join('\n');
    const root = document.documentElement.cloneNode(true) as HTMLElement;
    // Las imágenes (el logo) se incrustan: fuera de Electron su ruta ya no existe.
    const live = [...document.images];
    root.querySelectorAll('img').forEach((img, i) => {
      const src = live[i];
      if (src === undefined || src.naturalWidth === 0) return;
      const canvas = document.createElement('canvas');
      canvas.width = src.naturalWidth;
      canvas.height = src.naturalHeight;
      canvas.getContext('2d')?.drawImage(src, 0, 0);
      img.setAttribute('src', canvas.toDataURL('image/png'));
    });
    root
      .querySelectorAll('script,link[rel="stylesheet"],style,meta[http-equiv="Content-Security-Policy"]')
      .forEach((n) => n.remove());
    const style = document.createElement('style');
    style.textContent = css;
    root.querySelector('head')?.appendChild(style);
    return `<!doctype html>\n${root.outerHTML}`;
  });

describe('capturas del rediseño «sala de control» (T019)', () => {
  it('guarda 12 PNG: pantalla × ancho × tema', async () => {
    expect(outDir, 'falta PULSE_SHOTS_DIR').not.toBe('');
    mkdirSync(outDir, { recursive: true });
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    const { page } = session;
    const files: string[] = [];
    try {
      await seedScada(page);
      for (const width of WIDTHS) {
        await resize(session, width);
        for (const theme of THEMES) {
          await setTheme(page, theme);
          for (const screen of SCREENS) {
            await go(page, screen.hash);
            await settle(page);
            const overflow = await page.evaluate(
              () => document.documentElement.scrollWidth - window.innerWidth,
            );
            expect(overflow, `${screen.name} ${String(width)} ${theme}`).toBeLessThanOrEqual(0);
            const base = path.join(outDir, `${screen.name}-${String(width)}-${theme}`);
            await page.screenshot({ path: `${base}.png`, fullPage: true });
            files.push(`${base}.png`);
            if (saveHtml && width === 1440) writeFileSync(`${base}.html`, await standalone(page), 'utf8');
          }
        }
      }
    } finally {
      await closeGracefully(session);
    }
    expect(files).toHaveLength(12);
  });
});
