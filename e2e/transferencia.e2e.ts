import ExcelJS from 'exceljs';
import { copyFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { Page } from 'playwright-core';
import { createRng, randomTransfer } from '../src/modules/pmo/transfer/test-fixtures';
import { expectNoContrastViolationsBothThemes } from './contraste';
import {
  closeGracefully,
  go,
  killHard,
  launch,
  pulse,
  Sandbox,
  seedScada,
  SCADA_ID,
  savePreview,
} from './harness';
import {
  expectNoOverflow,
  fakeSaveDialog,
  isLocal,
  mediaBoxes,
  NO_NETWORK,
  pageCount,
  tabTour,
} from './transferencia-helpers';

// T444 (plan pmo-transferencia-cierre §5.5; CT-01, CT-03, CT-05, CT-18, CT-22, CT-23, CT-24, CT-26, CT-27) con la app
// Electron real: abrir la pestaña, marcar puntos, registrar un pendiente Alto, ver el veredicto pasar a «NO todavía» y
// luego a «SÍ», guardar, imprimir las dos actas, exportar y abrir el libro, ver el proyecto en el Tablero con el
// filtro, cierre forzado con un punto a medio editar, detector de red y anchos sin desborde. Los cuadros nativos
// (carpeta, «Guardar como») se sustituyen igual que en los demás recorridos; lo demás es el camino real.

const sandbox = new Sandbox();
afterEach(() => sandbox.cleanup());

const TAB = `#/p/${SCADA_ID}/transferencia`;
const SAVED = 'Guardado exitosamente';

async function openTab(page: Page): Promise<void> {
  await go(page, TAB);
  await page.getByRole('group', { name: 'Vista de la transferencia' }).waitFor({ state: 'visible' });
}
const showView = (page: Page, name: string) =>
  page
    .getByRole('group', { name: 'Vista de la transferencia' })
    .getByRole('button', { name, exact: true })
    .click();
const verdicts = async (page: Page): Promise<string[]> =>
  (await page.locator('.tc-verdict .big').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());

describe('e2e: transferencia y cierre (T444)', () => {
  it('de punta a punta: marca puntos, registra un pendiente Alto, el veredicto pasa a NO y luego a SÍ, guarda, imprime las dos actas, exporta, lo ve el Tablero y no usa la red', async () => {
    const userData = sandbox.make('perfil');
    const teamFolder = sandbox.make('equipo');
    const out = sandbox.make('salida');
    const netLog = path.join(sandbox.make('red'), 'net.log');

    const session = await launch({ userData, teamFolder, args: NO_NETWORK, netLog });
    const { page } = session;
    const requested: string[] = [];
    const problems: string[] = [];
    page.on('request', (request) => requested.push(request.url()));
    page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
    try {
      await seedScada(page);
      await openTab(page);

      // CT-01: pestaña recién abierta con la plantilla: aviso de creada, 44 puntos, los dos veredictos en «NO todavía».
      await page.getByText('Transferencia creada').waitFor({ state: 'visible' });
      expect((await verdicts(page)).every((v) => v.startsWith('NO todavía'))).toBe(true);
      await showView(page, 'Verificación');
      await expect.poll(() => page.getByText('44 de 44 puntos').count()).toBeGreaterThan(0);

      // CT-03: marcar todos los puntos como cumplidos desde la lista.
      const states = page.locator('select[aria-label^="Estado de "]');
      expect(await states.count()).toBe(44);
      for (let i = 0; i < 44; i += 1) await states.nth(i).selectOption('cumplido');
      await showView(page, 'Resumen');
      expect((await verdicts(page))[0]).toMatch(/^SÍ: se puede firmar/);

      // CT-05: un pendiente de severidad Alta abierto devuelve el veredicto a «NO todavía».
      await showView(page, 'Pendientes');
      await page.getByRole('button', { name: 'Agregar pendiente' }).first().click();
      const dialog = page.getByRole('dialog');
      await dialog.waitFor({ state: 'visible' });
      await dialog.getByLabel('Descripción del pendiente').fill('Ajustar alarmas de la subestación');
      await dialog.getByLabel('Severidad').selectOption('Alta');
      await dialog.getByRole('button', { name: /^Aplicar al pendiente/ }).click();
      await dialog.waitFor({ state: 'detached' });
      await showView(page, 'Resumen');
      expect((await verdicts(page))[0]).toMatch(/^NO todavía/);
      expect((await verdicts(page))[0]).toContain('pendientes de severidad Alta abiertos: 1');

      // Cerrar el pendiente: vuelve a «SÍ».
      await showView(page, 'Pendientes');
      await page.getByRole('button', { name: 'Ajustar alarmas de la subestación' }).click();
      await dialog.waitFor({ state: 'visible' });
      await dialog.getByLabel('Estado').selectOption('Cerrado');
      await dialog.getByRole('button', { name: /^Aplicar al pendiente/ }).click();
      await dialog.waitFor({ state: 'detached' });
      await showView(page, 'Resumen');
      expect((await verdicts(page))[0]).toMatch(/^SÍ: se puede firmar/);

      // CT-18, CT-27: guardar; el aviso de guardado y la copia v3 publicada en la carpeta del equipo.
      await page.getByRole('button', { name: 'Guardar transferencia' }).click();
      await page.getByText(SAVED).first().waitFor({ state: 'visible' });
      const copies = readdirSync(teamFolder, { recursive: true, encoding: 'utf8' }).filter((f) =>
        f.endsWith(`${SCADA_ID}.json`),
      );
      expect(copies).toHaveLength(1);
      const copy = JSON.parse(readFileSync(path.join(teamFolder, copies[0] ?? ''), 'utf8')) as {
        meta: { schemaVersion: number };
        data: { transfer: { points: unknown[] } | null };
      };
      expect(copy.meta.schemaVersion).toBe(3);
      expect(copy.data.transfer?.points).toHaveLength(44);

      // CT-23: las dos actas en PDF, la de Transferencia horizontal y la Final vertical, con su cantidad de hojas.
      const pdfs: Record<string, Buffer> = {};
      for (const [button, file] of [
        ['Imprimir Acta de Transferencia', 'transferencia.pdf'],
        ['Imprimir Acta de Aceptación Final', 'final.pdf'],
      ] as const) {
        const target = path.join(out, file);
        await fakeSaveDialog(session, target);
        await page.getByRole('button', { name: button }).click();
        await savePreview(page);
        await page.getByText('PDF guardado.').waitFor({ state: 'visible', timeout: 30_000 });
        expect(existsSync(target), file).toBe(true);
        const pdf = readFileSync(target);
        expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
        pdfs[file] = pdf;
        const keep = process.env.PULSE_PDF_KEEP;
        if (keep !== undefined && keep !== '') copyFileSync(target, path.join(keep, `transferencia-${file}`));
      }
      const transfer = pdfs['transferencia.pdf'] as Buffer;
      const final = pdfs['final.pdf'] as Buffer;
      for (const box of mediaBoxes(transfer)) expect(box.width).toBeGreaterThan(box.height);
      for (const box of mediaBoxes(final)) expect(box.height).toBeGreaterThan(box.width);
      process.stdout.write(
        `[T444] actas: Transferencia ${String(pageCount(transfer))} hojas (${String(transfer.length)} bytes), Final ${String(pageCount(final))} hojas (${String(final.length)} bytes)\n`,
      );
      // Con la plantilla de 44 puntos, el paquete no cabe en una hoja horizontal: Transferencia 4 hojas y Final 3 (medido).
      expect(pageCount(transfer)).toBe(4);
      expect(pageCount(final)).toBe(3);

      // CT-24: el libro 27 exportado se abre con exceljs.
      const xlsx = path.join(out, 'libro27.xlsx');
      await fakeSaveDialog(session, xlsx);
      await page.getByRole('button', { name: 'Exportar a Excel (libro 27)' }).click();
      await page
        .getByText('Transferencia exportada exitosamente')
        .waitFor({ state: 'visible', timeout: 30_000 });
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.readFile(xlsx);
      expect(wb.worksheets.map((w) => w.name)).toEqual(
        expect.arrayContaining(['Resumen', 'Entrega', 'Fases', 'Verificación', 'Pendientes', '_meta']),
      );
      expect(wb.getWorksheet('_meta')?.getCell('B3').value).toBe('pmo-transferencia');
      expect(wb.getWorksheet('_meta')?.getCell('B4').value).toBe(SCADA_ID);
      const packageSheet = wb.getWorksheet('Verificación');
      const filled = Array.from({ length: 60 }, (_, i) => packageSheet?.getCell(6 + i, 1).value).filter(
        (v) => v !== null && v !== undefined && v !== '',
      );
      expect(filled).toHaveLength(44);

      // CT-22: el Tablero ve el proyecto en el panel y el filtro «Listos para firmar» lo deja.
      await page.reload();
      await go(page, '#/portafolio');
      await page.getByRole('tablist', { name: 'Secciones del Tablero' }).waitFor({ state: 'visible' });
      const panel = page.getByRole('region', { name: 'Transferencia y cierre por proyecto' });
      await panel.waitFor({ state: 'visible' });
      await panel.getByRole('button', { name: /Listos para firmar/ }).click();
      await expect.poll(() => panel.locator('tbody tr').count()).toBe(1);
      expect(await panel.locator('tbody tr').innerText()).toContain(SCADA_ID);
      expect(await panel.locator('tbody tr').innerText()).toContain('SÍ: se puede firmar');

      // CT-26: contraste en los dos temas y sin desborde a 375, 768 y 1440 px.
      await expectNoContrastViolationsBothThemes(page, 'Tablero · panel de transferencia');
      await expectNoOverflow(page, 'Tablero con panel de transferencia');
      await openTab(page);
      for (const view of [
        'Resumen',
        'Entrega',
        'Verificación',
        'Pendientes',
        'Contratos y servicios',
        'Cierre y firmas',
      ]) {
        await showView(page, view);
        await expectNoContrastViolationsBothThemes(page, `Transferencia · ${view}`);
        await expectNoOverflow(page, `Transferencia · ${view}`);
      }

      // Sin red: ninguna petición fuera de file:/data:/blob: ni intento de conexión del proceso principal.
      const resources = await page.evaluate(() =>
        performance.getEntriesByType('resource').map((e) => e.name),
      );
      expect([...requested, ...resources].filter((url) => !isLocal(url))).toEqual([]);
      expect(problems).toEqual([]);
      expect(existsSync(netLog) ? readFileSync(netLog, 'utf8').trim() : '').toBe('');
    } finally {
      await closeGracefully(session);
    }
  });

  it('CT-23: con 80 puntos el Acta de Transferencia paginada tiene más hojas que con 44', async () => {
    const out = sandbox.make('salida-80');
    const session = await launch({
      userData: sandbox.make('perfil-80'),
      teamFolder: sandbox.make('equipo-80'),
    });
    const { page } = session;
    try {
      await seedScada(page);
      const generated = randomTransfer(createRng(80), { points: 80, punch: 10, contracts: 10 });
      const big = {
        ...generated,
        counters: { ...generated.counters, phase: generated.phases.length + 1 },
      };
      const saved = await pulse<{ ok: boolean; message?: string }>(
        page,
        'projects.update',
        SCADA_ID,
        'transfer',
        big,
      );
      expect(saved.ok, JSON.stringify(saved)).toBe(true);
      await page.reload();
      await openTab(page);
      await showView(page, 'Verificación');
      await expect.poll(() => page.getByText('80 de 80 puntos').count()).toBeGreaterThan(0);
      const target = path.join(out, 'transferencia-80.pdf');
      await fakeSaveDialog(session, target);
      await page.getByRole('button', { name: 'Imprimir Acta de Transferencia' }).click();
      await savePreview(page);
      await page.getByText('PDF guardado.').waitFor({ state: 'visible', timeout: 30_000 });
      const pages = pageCount(readFileSync(target));
      process.stdout.write(
        `[T444] Acta de Transferencia con 80 puntos: ${String(pages)} hojas (con 44: 4)\n`,
      );
      expect(pages).toBeGreaterThan(4);
    } finally {
      await closeGracefully(session);
    }
  });

  it('CT-27: cierre forzado con un punto a medio editar y reapertura: el borrador se recupera y lo guardado no cambia', async () => {
    const userData = sandbox.make('perfil-cierre');
    const teamFolder = sandbox.make('equipo-cierre');
    const first = await launch({ userData, teamFolder });
    await seedScada(first.page);
    await openTab(first.page);
    await showView(first.page, 'Verificación');
    await first.page.locator('select[aria-label^="Estado de "]').first().selectOption('cumplido');
    await first.page.getByText(/Borrador guardado \d{2}:\d{2}/).waitFor();
    await killHard(first);

    const second = await launch({ userData, teamFolder });
    try {
      await openTab(second.page);
      await second.page.getByText('Se recuperó 1 cambio', { exact: false }).waitFor({ state: 'visible' });
      await showView(second.page, 'Verificación');
      const firstState = second.page.locator('select[aria-label^="Estado de "]').first();
      await expect.poll(() => firstState.inputValue()).toBe('cumplido');
      // Nada se guardó de verdad: el borrador no es un guardado.
      const view = await pulse<{ ok: boolean; value?: { transfer: unknown } }>(
        second.page,
        'projects.get',
        SCADA_ID,
      );
      expect(view.value?.transfer ?? null).toBeNull();
    } finally {
      await closeGracefully(second);
    }
  });

  it('CT-26: cada vista de la pestaña se recorre solo con teclado, con el foco visible', async () => {
    const session = await launch({
      userData: sandbox.make('perfil-teclado'),
      teamFolder: sandbox.make('equipo-teclado'),
    });
    const { page } = session;
    try {
      await seedScada(page);
      await openTab(page);
      for (const view of [
        'Resumen',
        'Entrega',
        'Verificación',
        'Pendientes',
        'Contratos y servicios',
        'Cierre y firmas',
      ]) {
        await showView(page, view);
        const tour = await tabTour(page, 'main.canvas');
        expect(tour.reached, `controles alcanzados en ${view}`).toBeGreaterThan(3);
        expect(tour.unreached, `sin alcanzar con Tab en ${view}`).toEqual([]);
        expect(tour.noRing, `sin foco visible en ${view}`).toEqual([]);
      }
    } finally {
      await closeGracefully(session);
    }
  });
});
