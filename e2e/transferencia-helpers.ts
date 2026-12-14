import type { Page } from 'playwright-core';
import { expect } from 'vitest';
import type { Session } from './harness';

// Ayudantes del recorrido de transferencia y cierre (T444, T447): mismos que los del cronograma (T360), aparte para no
// tocar ese recorrido.

export const WIDTHS = [1440, 768, 375] as const;
export const NO_NETWORK = [
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost',
  '--proxy-server=http://127.0.0.1:9',
];
export const isLocal = (url: string): boolean => /^(file|data|blob|devtools|chrome-extension):/i.test(url);

/** Sustituye el cuadro de «Guardar como»: devuelve `filePath` y anota cada llamada. */
export async function fakeSaveDialog(session: Session, filePath: string): Promise<void> {
  await session.app.evaluate(({ dialog }, chosen) => {
    dialog.showSaveDialog = (() =>
      Promise.resolve({ canceled: false, filePath: chosen })) as typeof dialog.showSaveDialog;
  }, filePath);
}

/** Los `/MediaBox` de las páginas del PDF. */
export function mediaBoxes(pdf: Buffer): { width: number; height: number }[] {
  const text = pdf.toString('latin1');
  return [...text.matchAll(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/g)].map((m) => ({
    width: Number(m[3]) - Number(m[1]),
    height: Number(m[4]) - Number(m[2]),
  }));
}

/** Cantidad de páginas de un PDF: los objetos `/Type /Page` (no `/Pages`). */
export const pageCount = (pdf: Buffer): number =>
  (pdf.toString('latin1').match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;

/** Sin desborde horizontal de la página a cada ancho (1440, 768 y 375 px). */
export async function expectNoOverflow(page: Page, where: string): Promise<void> {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(width);
    const over = await page.evaluate(() => ({
      html: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      body: document.body.scrollWidth - document.documentElement.clientWidth,
    }));
    expect(over, `desborde horizontal en «${where}» a ${String(width)} px`).toEqual({ html: 0, body: 0 });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}

/**
 * Recorre con Tab toda la página (hasta `max` pulsaciones o hasta volver a un control ya visto) y devuelve los
 * controles visibles de la zona dada que nunca recibieron el foco y los que lo recibieron sin indicador visible
 * (contorno o sombra).
 */
export async function tabTour(
  page: Page,
  scope: string,
  max = 250,
): Promise<{ unreached: string[]; noRing: string[]; reached: number }> {
  const selector = `${scope} :is(button, a[href], input, select, textarea, [tabindex="0"]):not([disabled]):not([type="hidden"])`;
  // El punto de partida de Tab es el inicio del documento (si no, sigue desde el último control con foco).
  await page.evaluate(() => {
    document.body.tabIndex = -1;
    document.body.focus();
    document.body.removeAttribute('tabindex');
  });
  const seen = new Set<string>();
  const noRing = new Set<string>();
  let last = '';
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate((sel) => {
      const el = document.activeElement;
      if (el === null || el === document.body) return null;
      const style = getComputedStyle(el);
      const ring =
        (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) || style.boxShadow !== 'none';
      const name = `${el.tagName.toLowerCase()}:${(el.getAttribute('aria-label') ?? el.textContent ?? el.id).trim().slice(0, 40)}#${el.id}@${String([...document.querySelectorAll('*')].indexOf(el))}`;
      return { key: name, inScope: el.matches(sel), ring };
    }, selector);
    if (info === null) continue;
    // Un campo de fecha tiene tres partes: Tab repite el mismo control sin que sea una vuelta.
    if (info.key === last) continue;
    if (seen.has(info.key)) break;
    last = info.key;
    seen.add(info.key);
    if (info.inScope && !info.ring) noRing.add(info.key);
  }
  const all = await page.evaluate((sel) => {
    return [...document.querySelectorAll<HTMLElement>(sel)]
      .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden')
      .map(
        (el) =>
          `${el.tagName.toLowerCase()}:${(el.getAttribute('aria-label') ?? el.textContent ?? el.id).trim().slice(0, 40)}#${el.id}@${String([...document.querySelectorAll('*')].indexOf(el))}`,
      );
  }, selector);
  return { unreached: all.filter((k) => !seen.has(k)), noRing: [...noRing], reached: seen.size };
}
