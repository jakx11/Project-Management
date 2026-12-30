import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { Page } from 'playwright-core';
import { expect } from 'vitest';

// Guardia de contraste en el navegador real (WCAG 2.2 AA, 1.4.3 y 1.4.11): jsdom no calcula estilos, así que las
// pruebas de componente desactivan `color-contrast`. Aquí axe-core corre sobre la pantalla pintada de verdad.

const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

export type Theme = 'dark' | 'light';

/** Pone el tema con el botón de la barra (el mismo que usa la persona). No hace nada si ya está puesto. */
export async function setTheme(page: Page, theme: Theme): Promise<void> {
  const current = await page.evaluate(() => document.documentElement.dataset.theme);
  if (current === theme) return;
  await page
    .getByRole('button', { name: theme === 'light' ? 'Cambiar a fondo claro' : 'Cambiar a fondo oscuro' })
    .click();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe(theme);
}

/** Axe con solo la regla `color-contrast` sobre la pantalla visible: la regla se midió (pasó o falló) y no falla. */
export async function expectNoContrastViolations(page: Page, where: string): Promise<void> {
  // Tras cambiar de tema los colores tardan ~200 ms en llegar: se espera a que acaben (la CSP de la página no deja
  // inyectar estilos para apagarlas) y axe mide los finales, no uno a medio camino.
  // Las animaciones infinitas (el latido del pulso del Resumen) nunca terminan: solo se espera a las que acaban.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const loaded = await page.evaluate(() => typeof (window as unknown as { axe?: unknown }).axe);
  // `evaluate` de CDP no pasa por la CSP de la página: se inyecta el código de axe sin abrirla.
  if (loaded === 'undefined') await page.evaluate(axeSource);
  const result = await page.evaluate(async () => {
    interface Node {
      target: string[];
      any: { data?: { contrastRatio?: number; fgColor?: string; bgColor?: string } }[];
    }
    interface AxeResults {
      violations: { nodes: Node[] }[];
      passes: { nodes: unknown[] }[];
    }
    const axe = (window as unknown as { axe: { run: (c: unknown, o: unknown) => Promise<AxeResults> } }).axe;
    const r = await axe.run(document, { runOnly: { type: 'rule', values: ['color-contrast'] } });
    return {
      measured: r.passes.reduce((n, p) => n + p.nodes.length, 0),
      violations: r.violations.flatMap((v) =>
        v.nodes.map((n) => {
          const d = n.any[0]?.data;
          return `${n.target.join(' ')} → ${String(d?.contrastRatio)}:1 (${String(d?.fgColor)} sobre ${String(d?.bgColor)})`;
        }),
      ),
    };
  });
  // La auditoría midió de verdad (no se saltó todo por falta de estilos) y no hay texto bajo 4,5:1 (3:1 el grande).
  expect(result.measured, `contraste medido en ${where}`).toBeGreaterThan(0);
  expect(result.violations, `contraste en ${where}`).toEqual([]);
}

/** El contraste en los dos temas, dejando el que había. */
export async function expectNoContrastViolationsBothThemes(page: Page, where: string): Promise<void> {
  const original =
    (await page.evaluate(() => document.documentElement.dataset.theme)) === 'light' ? 'light' : 'dark';
  for (const theme of ['dark', 'light'] as const) {
    await setTheme(page, theme);
    await expectNoContrastViolations(page, `${where} (${theme})`);
  }
  await setTheme(page, original);
}
