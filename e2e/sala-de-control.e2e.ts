import { afterAll, describe, expect, it } from 'vitest';
import type { Page } from 'playwright-core';
import { closeGracefully, go, launch, Sandbox, SCADA_ID, seedScada } from './harness';

// T018 (AC6, AC13) con la app Electron real: el rediseño «sala de control» no desborda a 390 ni a 768 px, y la matriz
// del Resumen es una lista vertical por fases. Las acciones existentes (exportar, importar, decisión, filtros, imprimir)
// siguen cubiertas por sus e2e (pantallas, importacion, portafolio, portafolio-pdf, guardado).

const sandbox = new Sandbox();
afterAll(() => sandbox.cleanup());

const WIDTHS = [390, 768] as const;

async function resize(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.waitForFunction((w) => window.innerWidth === w, width);
}

const overflow = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

describe('e2e: rediseño «sala de control»', () => {
  it('Resumen: sin desplazamiento horizontal a 390 y 768; franja, cabecera nueva y matriz en lista', async () => {
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    const { page } = session;
    try {
      await seedScada(page);
      await go(page, `#/p/${SCADA_ID}/resumen`);
      await page.getByRole('list', { name: 'Indicadores del proyecto' }).waitFor({ state: 'visible' });
      for (const width of WIDTHS) {
        await resize(page, width);
        expect(await overflow(page), `desborde a ${String(width)} px`).toBeLessThanOrEqual(0);
        expect(await page.locator('header.ctl-top').count()).toBe(1);
        expect(await page.locator('.strip-hero').count()).toBe(1);
        const matrix = await page.locator('.matrix').evaluate((el) => ({
          display: getComputedStyle(el).display,
          labels: getComputedStyle(el.querySelector('.col.labels') as Element).display,
          pulse: getComputedStyle(el.querySelector('.pulse-track') as Element).display,
          columns: el.querySelectorAll(':scope > .col:not(.labels)').length,
        }));
        // A 390 px es una lista vertical; entre 761 y 1100 px, dos columnas de fases (cada una sigue siendo una entrada).
        expect(matrix).toEqual({
          display: width === 390 ? 'block' : 'grid',
          labels: 'none',
          pulse: 'none',
          columns: 7,
        });
      }
    } finally {
      await closeGracefully(session);
    }
  });

  it('Resumen a 1440 px: el pulso se ve sobre la matriz en tabla, con las 8 filas', async () => {
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    const { page } = session;
    try {
      await seedScada(page);
      await go(page, `#/p/${SCADA_ID}/resumen`);
      await resize(page, 1440);
      const track = page.getByRole('img', { name: /^Pulso: / });
      await track.waitFor({ state: 'visible' });
      const labels = await page.locator('.col.labels .cell').allTextContents();
      expect(labels).toHaveLength(8);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    } finally {
      await closeGracefully(session);
    }
  });

  it('Tablero: sin desplazamiento horizontal a 390 y 768, con la franja de seis indicadores', async () => {
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    const { page } = session;
    try {
      await seedScada(page);
      await page.getByRole('link', { name: 'Tablero del portafolio' }).click();
      await page.getByRole('tablist', { name: 'Secciones del Tablero' }).waitFor({ state: 'visible' });
      await page.getByRole('list', { name: 'Indicadores del portafolio' }).waitFor({ state: 'visible' });
      for (const width of WIDTHS) {
        await resize(page, width);
        expect(await overflow(page), `desborde a ${String(width)} px`).toBeLessThanOrEqual(0);
        expect(
          await page.getByRole('list', { name: 'Indicadores del portafolio' }).locator('> li').count(),
        ).toBe(6);
      }
    } finally {
      await closeGracefully(session);
    }
  });
});
