import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { Page } from 'playwright-core';
import { go, launch, Sandbox, SCADA_ID, seedScada } from './harness';

// CR-16 (spec cambios-2-3): los párrafos de instrucción van justificados en pantalla y en PDF; las tablas, las
// etiquetas y los botones no. Datos inventados.

const sandbox = new Sandbox();
afterEach(() => sandbox.cleanup());

const SHOTS = path.resolve(import.meta.dirname, '../02-DOCS/wiki/sdd/progress/img/cambios-2-3');
const ROUTES = ['clasificacion', 'pc', 'cronograma', 'hitos', 'raid', 'transferencia'];

const INSTRUCTIONS = 'p:not([class]), p.sub, p.note, p.hint, p.desc, p.lead-sub, p.muted, span.hint';

/** Párrafos visibles fuera de tablas, etiquetas y botones, con su alineación calculada. */
const paragraphs = (page: Page) =>
  page.evaluate(
    (INSTRUCTIONS) =>
      [...document.querySelectorAll<HTMLElement>(INSTRUCTIONS)]
        .filter((e) => e.offsetParent !== null && !e.closest('th, td, label, button, .finding'))
        .map((e) => ({ text: (e.textContent ?? '').slice(0, 60), align: getComputedStyle(e).textAlign })),
    INSTRUCTIONS,
  );

describe('texto de instrucción justificado', () => {
  it('en pantalla y al imprimir', async () => {
    mkdirSync(SHOTS, { recursive: true });
    const { page } = await launch({
      userData: sandbox.make('justificado-datos'),
      teamFolder: sandbox.make('justificado-equipo'),
    });
    await seedScada(page);

    let seen = 0;
    for (const route of ROUTES) {
      await go(page, `#/p/${SCADA_ID}/${route}`);
      await page.locator('.tabs a[aria-current="page"]').waitFor();
      for (const media of ['screen', 'print'] as const) {
        await page.emulateMedia({ media });
        const found = await paragraphs(page);
        seen += found.length;
        expect(
          found.filter((f) => f.align !== 'justify'),
          `${route} (${media})`,
        ).toEqual([]);
      }
      await page.emulateMedia({ media: 'screen' });
    }
    expect(seen).toBeGreaterThan(10);

    // Las celdas de tabla no heredan el justificado.
    await go(page, `#/p/${SCADA_ID}/cronograma`);
    const cells = await page.evaluate(
      () =>
        [...document.querySelectorAll('td')].filter((e) => getComputedStyle(e).textAlign === 'justify')
          .length,
    );
    expect(cells).toBe(0);
    // Ni los rótulos de las tarjetas.
    const labels = await page.evaluate(
      () =>
        [...document.querySelectorAll('.kl')].filter((e) => getComputedStyle(e).textAlign === 'justify')
          .length,
    );
    expect(labels).toBe(0);

    await go(page, `#/p/${SCADA_ID}/clasificacion`);
    await page.locator('main').screenshot({ path: path.join(SHOTS, 'justificado-clasificacion.png') });
  });
});
