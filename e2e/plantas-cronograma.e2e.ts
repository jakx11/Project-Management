import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { Page } from 'playwright-core';
import { scadaProject } from '../src/modules/pmo/ui/test-fixtures';
import { expectNoContrastViolationsBothThemes } from './contraste';
import { closeGracefully, go, launch, pulse, Sandbox, waitForFirstScreen, savePreview } from './harness';

// T807 (spec plantas-cronograma) con la app Electron real: la planta nueva nace con las 73 actividades, se lee por los
// 12 pasos en Tabla y Gantt, al imprimir salen también los pasos plegados, se guarda el PDF, y una planta sin tareas
// las carga con el botón (y descartar la deja vacía). El Excel se prueba en main/plant-schedule.test.ts. Datos inventados.

const sandbox = new Sandbox();
afterEach(() => sandbox.cleanup());

const SHOTS = path.resolve(import.meta.dirname, '../02-DOCS/wiki/sdd/progress/img/plantas-cronograma');
const ID = 'P-030';
const LOAD = 'Cargar las 73 actividades';

const shot = (page: Page, name: string) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
const open = async (page: Page): Promise<void> => {
  await go(page, `#/p/${ID}/cronograma`);
  await page.getByRole('heading', { name: 'Tareas' }).waitFor({ state: 'visible' });
};
const headers = (page: Page) => page.locator('tbody tr.cr-step');

interface Stored {
  value: { schedule: { tasks: { id: string }[]; keyDates: { linkedTaskId: string | null }[] } };
}

describe('cronograma precargado de una planta', () => {
  it('nace con las 73, se ve por pasos y se recarga con el botón', async () => {
    mkdirSync(SHOTS, { recursive: true });
    const session = await launch({
      userData: sandbox.make('plantas-datos'),
      teamFolder: sandbox.make('plantas-equipo'),
    });
    const { page } = session;
    await pulse(page, 'setup.chooseTeamFolder');
    const general = {
      ...scadaProject().general,
      name: 'Planta Solar de Prueba',
      startDate: '2027-01-11',
      plannedEndDate: null,
      actualEndDate: null,
    };
    expect(await pulse(page, 'projects.create', ID, general, true)).toMatchObject({ ok: true });
    await page.reload();
    await waitForFirstScreen(page);

    await open(page);
    expect(await headers(page).count()).toBe(12);
    expect(await page.getByText('73 tareas · tope 250').isVisible()).toBe(true);
    // Desplegado el paso actual (el 1); los demás, plegados.
    expect(await page.locator('tr#fila-P1-04').count()).toBe(1);
    expect(await page.locator('tr#fila-P8-01').count()).toBe(0);
    await page.getByRole('table').first().scrollIntoViewIfNeeded();
    await shot(page, '01-tabla-por-pasos');
    await expectNoContrastViolationsBothThemes(page, 'Tabla por pasos');

    await page.getByRole('button', { name: /^Paso 8 ·/ }).click();
    await page.getByRole('button', { name: 'Agregar tarea al paso 8' }).scrollIntoViewIfNeeded();
    await shot(page, '02-tabla-paso-8');

    // Sin desborde horizontal de la página a cada ancho, con los pasos a la vista.
    for (const width of [768, 375]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(width);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBeLessThanOrEqual(0);
      await page.getByRole('button', { name: /^Paso 8 ·/ }).scrollIntoViewIfNeeded();
      await shot(page, `02-tabla-${String(width)}`);
    }
    await page.setViewportSize({ width: 1280, height: 800 });

    await page
      .getByRole('group', { name: 'Vista del cronograma' })
      .getByRole('button', { name: 'Gantt', exact: true })
      .click();
    expect(await page.locator('.cr-gph').count()).toBe(12);
    await page.locator('.cr-gantt').scrollIntoViewIfNeeded();
    await shot(page, '03-gantt-por-pasos');
    await expectNoContrastViolationsBothThemes(page, 'Gantt por pasos');

    // Al imprimir, un paso plegado (el 2) sale con sus actividades; y el PDF se guarda.
    const folded = page.locator('#gl-2');
    expect(await folded.isVisible()).toBe(false);
    await page.emulateMedia({ media: 'print' });
    expect(await folded.isVisible()).toBe(true);
    await page.emulateMedia({ media: null });
    const pdf = path.join(sandbox.make('plantas-pdf'), 'cronograma.pdf');
    await session.app.evaluate(({ dialog }, chosen) => {
      dialog.showSaveDialog = (() =>
        Promise.resolve({ canceled: false, filePath: chosen })) as typeof dialog.showSaveDialog;
    }, pdf);
    await page.getByRole('button', { name: 'Exportar reporte' }).click();
    await page.getByRole('button', { name: 'PDF', exact: true }).click();
    await savePreview(page);
    await page.getByText('PDF guardado.').waitFor({ state: 'visible', timeout: 30_000 });
    expect(existsSync(pdf)).toBe(true);
    expect(readFileSync(pdf).subarray(0, 5).toString('latin1')).toBe('%PDF-');

    // Una planta sin tareas (como las creadas con la 2.0): se vacía y se cargan con el botón.
    const stored = (await pulse<Stored>(page, 'projects.get', ID)).value.schedule;
    expect(
      await pulse(page, 'projects.update', ID, 'schedule', {
        cutoffDate: null,
        baseline: null,
        tasks: [],
        keyDates: stored.keyDates.map((k) => ({ ...k, linkedTaskId: null })),
      }),
    ).toMatchObject({ ok: true });
    await page.reload();
    await waitForFirstScreen(page);
    await open(page);
    await page.getByRole('button', { name: LOAD }).scrollIntoViewIfNeeded();
    await shot(page, '04-planta-sin-tareas');

    await page.getByRole('button', { name: LOAD }).click();
    await page.getByText(/cambios sin guardar/).waitFor({ state: 'visible' });
    await shot(page, '05-cargadas-sin-guardar');
    await page.getByRole('button', { name: 'Descartar cambios' }).click();
    await page.getByRole('button', { name: LOAD }).waitFor({ state: 'visible' });

    await page.getByRole('button', { name: LOAD }).click();
    await page.getByRole('button', { name: 'Guardar cronograma' }).click();
    await page.getByText('Guardado exitosamente').first().waitFor({ state: 'visible' });
    const saved = (await pulse<Stored>(page, 'projects.get', ID)).value.schedule;
    expect(saved.tasks).toHaveLength(73);
    expect(saved.keyDates.filter((k) => k.linkedTaskId !== null)).toHaveLength(8);

    await go(page, `#/p/${ID}/resumen`);
    await page.getByText('Del Levantamiento').first().waitFor({ state: 'visible' });
    await shot(page, '06-ficha-avance-del-checklist');
    await closeGracefully(session);
  });
});
