import { readFileSync } from 'node:fs';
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
      await save(html, 'Reporte HTML');
      await page.getByText('Reporte HTML guardado.').waitFor({ state: 'visible', timeout: 30_000 });
      await save(pdf, 'Reporte PDF');
      await savePreview(page);
      await page.getByText('PDF guardado.').waitFor({ state: 'visible', timeout: 30_000 });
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
    } finally {
      await browser.close();
    }
  });
});
