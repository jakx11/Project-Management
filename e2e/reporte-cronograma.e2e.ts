import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { afterAll, describe, expect, it } from 'vitest';
import { closeGracefully, go, launch, pulse, Sandbox, savePreview, seedScada, SCADA_ID } from './harness';

// Spec reportes-gerencia (CR-01, CR-09, CR-10, CR-18): «Generar…» con la app real. El HTML se abre en un navegador
// (Edge) sin red, a 1440 y 375 px; el PDF sale de la ventana oculta real y pasa por la vista previa.

const sandbox = new Sandbox();
afterAll(() => sandbox.cleanup());

const EVIL = '<img src=x onerror=alert(1)>';
/** Solo el contenido (`main.canvas`): la barra lateral lleva el usuario de Windows y el repositorio es público. */
const SHOTS = path.resolve(import.meta.dirname, '../02-DOCS/wiki/sdd/progress/img/reportes-pantallas');

/** Las cifras sin espacios ni mayúsculas, para comparar pantalla y archivo. */
const plain = (text: string) => text.replace(/\s+/g, '').toLowerCase();

const task = (id: string, over: Record<string, unknown>) => ({
  id,
  phase: 4,
  front: null,
  notes: null,
  acceptanceCriteria: null,
  activity: `Tarea ${id}`,
  owner: 'PMO',
  isMilestone: false,
  dependsOn: null,
  durationDays: 10,
  plannedStart: '2027-03-01',
  plannedEnd: '2027-03-25',
  actualStart: '2027-03-01',
  actualEnd: null,
  baselineStart: '2027-03-01',
  baselineEnd: '2027-03-15',
  progressPct: 30,
  ...over,
});

describe('e2e: reporte del cronograma', () => {
  it('HTML sin red con filtros, y PDF en ventana oculta por la vista previa', async () => {
    const out = sandbox.make('salida');
    const html = path.join(out, 'reporte.html');
    const pdf = path.join(out, 'reporte.pdf');
    const project = path.join(out, 'proyecto.html');
    let screenFigures: string[];
    let screenStatus: string;
    mkdirSync(SHOTS, { recursive: true });
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    try {
      const { page } = session;
      await seedScada(page);
      const saved = await pulse(page, 'projects.update', SCADA_ID, 'schedule', {
        cutoffDate: '2027-03-10',
        baseline: { version: '1', date: '2027-02-01' },
        keyDates: [],
        tasks: [task('1', { activity: `Instalar ${EVIL}` }), task('2', { owner: 'Compras', phase: 3 })],
      });
      expect(saved).toMatchObject({ ok: true });
      await page.reload();
      await go(page, `#/p/${SCADA_ID}/cronograma`);
      const save = async (target: string, option: string) => {
        await session.app.evaluate(({ dialog }, chosen) => {
          dialog.showSaveDialog = (() =>
            Promise.resolve({ canceled: false, filePath: chosen })) as typeof dialog.showSaveDialog;
        }, target);
        await page.getByRole('button', { name: 'Generar…' }).click();
        await page.getByLabel(/Comentario para el comité/).fill('Decidir el proveedor');
        await page.getByRole('button', { name: option }).click();
      };
      // reportes-pantallas, CR-04: el Resumen, en claro y oscuro y a dos anchos.
      await page.getByRole('button', { name: 'Resumen', exact: true }).click();
      const figures = page.getByRole('list', { name: 'Indicadores del cronograma' }).locator('li');
      screenFigures = (await figures.allInnerTexts()).map(plain);
      screenStatus = plain(
        await page.getByRole('region', { name: 'Estado del cronograma' }).locator('b').innerText(),
      );
      expect(await page.getByRole('img', { name: /Curva S/ }).count()).toBe(1);
      for (const [width, name] of [
        [1440, '1440'],
        [375, '375'],
      ] as const) {
        await page.setViewportSize({ width, height: 900 });
        for (const theme of ['light', 'dark']) {
          await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
          await page
            .locator('main.canvas')
            .screenshot({ path: path.join(SHOTS, `resumen-${name}-${theme}.png`) });
        }
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
          `desborde del Resumen a ${name}`,
        ).toBeLessThanOrEqual(0);
      }
      await page.setViewportSize({ width: 1440, height: 900 });
      await save(html, 'Reporte HTML');
      await page.getByText('Reporte HTML guardado.').waitFor({ state: 'visible', timeout: 30_000 });
      await save(pdf, 'Reporte PDF');
      await savePreview(page);
      await page.getByText('PDF guardado.').waitFor({ state: 'visible', timeout: 30_000 });
      // El reporte de proyecto sale de la pestaña Proyecto del Tablero.
      await go(page, '#/portafolio');
      await page.getByRole('tab', { name: /^Proyecto/ }).click();
      await page.locator('#f-proj').selectOption(SCADA_ID);
      await session.app.evaluate(({ dialog }, chosen) => {
        dialog.showSaveDialog = (() =>
          Promise.resolve({ canceled: false, filePath: chosen })) as typeof dialog.showSaveDialog;
      }, project);
      await page.getByRole('button', { name: 'Exportar reporte' }).click();
      await page.getByRole('button', { name: 'HTML', exact: true }).click();
      await page.getByText('Reporte HTML guardado.').waitFor({ state: 'visible', timeout: 30_000 });
    } finally {
      await closeGracefully(session);
    }
    expect(readFileSync(pdf).subarray(0, 5).toString('latin1')).toBe('%PDF-');

    const browser = await chromium.launch({ channel: 'msedge' });
    try {
      const context = await browser.newContext({ offline: true });
      const page = await context.newPage();
      const problems: string[] = [];
      const requests: string[] = [];
      page.on('request', (r) => requests.push(r.url()));
      page.on('pageerror', (error) => problems.push(error.message));
      page.on('console', (m) => {
        if (m.type() === 'error') problems.push(m.text());
      });
      await page.goto(pathToFileURL(html).href);
      expect(await page.locator('body').innerText()).toContain('Decidir el proveedor');
      expect(await page.locator('img').count()).toBe(1);
      const rows = page.locator('#tasks tbody tr:not([hidden])');
      await page.locator('#tasks summary').click();
      await page.locator('#f-owner').selectOption('=Compras');
      expect(await rows.count()).toBe(1);
      await page.getByRole('button', { name: 'Quitar filtros' }).click();
      expect(await rows.count()).toBe(2);
      for (const width of [1440, 375]) {
        await page.setViewportSize({ width, height: 900 });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
          `desborde a ${String(width)}`,
        ).toBeLessThanOrEqual(0);
      }
      expect(problems).toEqual([]);
      expect(requests).toEqual([pathToFileURL(html).href]);
      // CR-05: las cifras de la pantalla son las del archivo.
      const inFile = (await page.locator('section.card.k').allInnerTexts()).map(plain);
      expect(screenFigures).toEqual(inFile.slice(0, 4));
      expect(plain(await page.locator('section.status b').innerText())).toBe(screenStatus);
      // La ficha del reporte de proyecto, en claro y oscuro.
      await page.goto(pathToFileURL(project).href);
      for (const width of [1440, 375]) {
        await page.setViewportSize({ width, height: 900 });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
          `desborde del reporte de proyecto a ${String(width)}`,
        ).toBeLessThanOrEqual(0);
        await page.screenshot({ path: path.join(SHOTS, `proyecto-${String(width)}.png`), fullPage: true });
      }
      expect(problems).toEqual([]);
    } finally {
      await browser.close();
    }
  });
});
