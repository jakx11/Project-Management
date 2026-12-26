import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { Page } from 'playwright-core';
import { go, launch, Sandbox, SCADA_ID, seedScada } from './harness';

// CR-15 (spec cambios-2-3): al escribir 60 caracteres en una tarea nueva, nada tapa el texto en ningún ancho de
// ventana con la tabla en columnas (más de 760 px; por debajo se apila). Datos inventados.

const sandbox = new Sandbox();
afterEach(() => sandbox.cleanup());

const SHOTS = path.resolve(import.meta.dirname, '../02-DOCS/wiki/sdd/progress/img/cambios-2-3');
const TEXT = 'Instalar y configurar el servidor principal de la estación 1';
const WIDTHS = [761, 900, 1024, 1280] as const;

/** Puntos a lo largo del campo del nombre que NO pertenecen al propio campo (algo se pinta encima). */
const covered = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const input = document.querySelector<HTMLTextAreaElement>('tr.cr-entry [data-field="activity"]');
    if (input === null) return ['sin campo'];
    input.scrollIntoView({ block: 'center', inline: 'nearest' });
    const r = input.getBoundingClientRect();
    const out: string[] = [];
    // Todo lo escrito cabe a la vista: ni recortado a lo ancho ni a lo alto.
    if (input.scrollWidth > input.clientWidth || input.scrollHeight > input.clientHeight)
      out.push('recortado');
    for (let i = 1; i < 20; i++) {
      const x = r.left + (r.width * i) / 20;
      const top = document.elementFromPoint(x, r.top + r.height / 2);
      if (top !== input)
        out.push(`${String(Math.round(x))}: ${top?.getAttribute('aria-label') ?? top?.tagName ?? '?'}`);
    }
    return out;
  });

describe('campo del nombre de una tarea nueva', () => {
  it('se ve completo mientras se escribe, en cualquier ancho', async () => {
    mkdirSync(SHOTS, { recursive: true });
    expect(TEXT.length).toBe(60);
    const { page } = await launch({
      userData: sandbox.make('campo-datos'),
      teamFolder: sandbox.make('campo-equipo'),
    });
    await seedScada(page);
    await go(page, `#/p/${SCADA_ID}/cronograma`);
    await page.getByRole('button', { name: 'Agregar tarea', exact: true }).last().click();
    const first = page.getByRole('button', { name: 'Agregar la primera tarea' });
    if (await first.isVisible().catch(() => false)) await first.click();
    await page.locator('tr.cr-entry [data-field="activity"]').fill(TEXT);

    const failures: Record<number, string[]> = {};
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(width);
      const hidden = await covered(page);
      if (hidden.length > 0) failures[width] = hidden;
      // Solo la tabla: la barra lateral lleva el usuario de Windows (el repositorio es público).
      await page.locator('tr.cr-entry').screenshot({ path: path.join(SHOTS, `campo-${String(width)}.png`) });
    }
    expect(failures).toEqual({});
  });
});
