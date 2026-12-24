import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, describe, it } from 'vitest';
import type { Page } from 'playwright-core';
import { scheduleBook } from '../src/modules/pmo/schedule-import/test-book';
import { closeGracefully, go, launch, queueWorkbook, Sandbox, seedScada, SCADA_ID } from './harness';
import { addTask, openTab, saveSchedule, showView } from './cronograma-helpers';

// T362 (CR-49): capturas de la app real de cada pantalla nueva del cronograma, a 1440, 768 y 375 px, con la fecha en
// el nombre, para compararlas con el boceto aprobado (`progress/pmo-cronograma-boceto.md`; los números son los suyos).
//   PULSE_SHOTS_DIR=x npx vitest run --config vitest.e2e.config.mts e2e/cronograma.shots.ts
// Salida: `PULSE_CRONOGRAMA_DIR` (por defecto, `02-DOCS/wiki/sdd/progress/img/pmo-cronograma-pantallas`); nombre
// `app-<AAAA-MM-DD>-<n.º del boceto>-<pantalla>-<ancho>.png`.

const outDir =
  process.env.PULSE_CRONOGRAMA_DIR ??
  path.join(
    import.meta.dirname,
    '..',
    '02-DOCS',
    'wiki',
    'sdd',
    'progress',
    'img',
    'pmo-cronograma-pantallas',
  );
const day = new Date().toISOString().slice(0, 10);
const WIDTHS = [1440, 768, 375] as const;
const sandbox = new Sandbox();
afterAll(() => sandbox.cleanup());

async function shoot(page: Page, name: string): Promise<void> {
  mkdirSync(outDir, { recursive: true });
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.screenshot({
      path: path.join(outDir, `app-${day}-${name}-${String(width)}.png`),
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}

describe('capturas: cronograma (T362)', () => {
  it('captura cada pantalla nueva con la app real', async () => {
    const teamFolder = sandbox.make('equipo');
    const book = await scheduleBook('full');
    const bookPath = path.join(sandbox.make('libro'), book.fileName);
    writeFileSync(bookPath, book.bytes);
    writeFileSync(path.join(teamFolder, 'Cronograma-heredado.xlsx'), book.bytes);
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder });
    const { page } = session;
    try {
      await seedScada(page);
      await go(page, `#/p/${SCADA_ID}/hitos`);
      await page.locator('main.canvas h1').first().waitFor({ state: 'visible' });
      await shoot(page, '56-proyecto-sin-cronograma');

      await openTab(page);
      await page.getByRole('button', { name: 'Agregar tarea', exact: true }).first().click();
      const first = page.getByRole('button', { name: 'Agregar la primera tarea' });
      if (await first.isVisible().catch(() => false)) {
        await shoot(page, '07-primera-tarea');
        await first.click();
      }
      await page.getByRole('dialog', { name: 'Agregar tarea' }).waitFor({ state: 'visible' });
      await shoot(page, '04-agregar');
      await page.keyboard.press('Escape');
      await addTask(page, {
        activity: 'Definir alcance',
        start: '2027-01-04',
        end: '2027-01-29',
        milestone: false,
      });
      await addTask(page, {
        activity: 'Entrega final',
        start: '2027-03-01',
        end: '2027-03-31',
        milestone: true,
      });
      await shoot(page, '09-borrador');
      await saveSchedule(page);
      await shoot(page, '10-guardado');
      await page.locator('table.data button.rowlink').first().click();
      await page.getByRole('dialog').waitFor({ state: 'visible' });
      await shoot(page, '02-editor');
      await page.keyboard.press('Escape');

      await showView(page, 'Resumen');
      await shoot(page, '16-resumen-sin-base');
      await showView(page, 'Fechas clave');
      await shoot(page, '18-fechas');
      await showView(page, 'Gantt');
      await shoot(page, '21-gantt');
      await showView(page, 'Tabla');

      await page.getByRole('button', { name: 'Fijar línea base', exact: true }).click();
      await page.getByRole('dialog', { name: 'Fijar línea base' }).waitFor({ state: 'visible' });
      await shoot(page, '24-base-fijar');
      await page.getByLabel(/Versión/).fill('v1');
      await page
        .getByRole('dialog')
        .getByRole('button', { name: /^Fijar línea base v1/ })
        .click();
      await page.getByText(/v1 · fijada el/).waitFor({ state: 'visible' });
      await showView(page, 'Resumen');
      await shoot(page, '15-resumen');
      await showView(page, 'Tabla');
      await page.getByRole('button', { name: 'Reemplazar línea base', exact: true }).click();
      await page.getByRole('dialog').waitFor({ state: 'visible' });
      await shoot(page, '25-base-reemplazar');
      await page.keyboard.press('Escape');

      await go(page, `#/p/${SCADA_ID}/hitos`);
      await page.locator('main.canvas h1').first().waitFor({ state: 'visible' });
      await shoot(page, '53-proyecto-hitos');

      await openTab(page);
      await queueWorkbook(session.app, bookPath);
      await page.getByRole('button', { name: 'Importar cronograma desde Excel' }).click();
      const apply = page.getByRole('button', { name: 'Importar cronograma', exact: true });
      await apply.waitFor({ state: 'visible' });
      await shoot(page, '32-import-vista-previa');
      await apply.click();
      const confirm = page.getByRole('dialog');
      if (await confirm.isVisible().catch(() => false)) {
        await shoot(page, '33-import-confirmar-id');
        await confirm.locator('.btn.primary').click();
      }
      await page.locator('#h-res').waitFor({ state: 'visible' });
      await shoot(page, '36-import-resultado');
      await page.getByRole('button', { name: 'Deshacer importación' }).click();
      await page.getByRole('dialog').waitFor({ state: 'visible' });
      await shoot(page, '38-deshacer-confirmar');
      await page.getByRole('dialog').getByRole('button', { name: 'Deshacer importación' }).click();
      await page.getByRole('heading', { name: 'Importación deshecha' }).first().waitFor({ state: 'visible' });
      await shoot(page, '39-deshecho');

      await page.reload();
      await go(page, '#/portafolio');
      await page.getByRole('tablist', { name: 'Secciones del Tablero' }).waitFor({ state: 'visible' });
      await page.getByRole('tab', { name: /^Datos/ }).click();
      await page
        .getByText('Libro de cronograma: no se muestra en el Tablero.')
        .first()
        .waitFor({ state: 'visible' });
      await shoot(page, '59-tablero-datos');
    } finally {
      await closeGracefully(session);
    }
  });
});
