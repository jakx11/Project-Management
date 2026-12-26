import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { Page } from 'playwright-core';
import { scheduleBook } from '../src/modules/pmo/schedule-import/test-book';
import {
  closeGracefully,
  go,
  killHard,
  launch,
  pulse,
  queueWorkbook,
  Sandbox,
  seedScada,
  SCADA_ID,
  type Session,
  savePreview,
} from './harness';
import { addTask, openTab, saveSchedule, showView } from './cronograma-helpers';
import { expectNoContrastViolationsBothThemes } from './contraste';

// T360 (CR-27, CR-34, CR-48, CR-50) con la app Electron real: crear tareas, ver el Resumen, fijar la línea base,
// importar un libro 25 sintético con vista previa y deshacerlo (el Tablero vuelve a lo de antes), el PDF de cada
// vista en horizontal, el cierre forzado con una tarea a medio capturar, el detector de red y los anchos
// 375/768/1440 sin desborde. Los cuadros nativos (carpeta, libro, «Guardar como») se sustituyen igual que en los demás
// recorridos; lo demás es el camino real.

const sandbox = new Sandbox();
afterEach(() => sandbox.cleanup());

const WIDTHS = [1440, 768, 375] as const;
const VIEWS = ['Tabla', 'Resumen', 'Fechas clave', 'Gantt'] as const;

const NO_NETWORK = [
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost',
  '--proxy-server=http://127.0.0.1:9',
];
const isLocal = (url: string): boolean => /^(file|data|blob|devtools|chrome-extension):/i.test(url);

interface Response<T> {
  ok: boolean;
  value?: T;
  code?: string;
}

/** Lo que el Tablero muestra de P-014 en su pestaña «Proyecto»: las filas del panel «Hitos» (cronograma vigente). */
async function boardHitos(page: Page): Promise<string[]> {
  await page.reload();
  await go(page, '#/portafolio');
  await page.getByRole('tablist', { name: 'Secciones del Tablero' }).waitFor({ state: 'visible' });
  await page.getByRole('tab', { name: /^Proyecto/ }).click();
  await page.locator('#f-proj').selectOption(SCADA_ID);
  const panel = page.locator('section[aria-labelledby="prj-h-hitos"]');
  await panel.waitFor({ state: 'visible' });
  return (await panel.locator('tbody tr').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
}

/** Sustituye el cuadro de «Guardar como»: devuelve `filePath` y anota cada llamada. */
async function fakeSaveDialog(session: Session, filePath: string): Promise<void> {
  await session.app.evaluate(({ dialog }, chosen) => {
    dialog.showSaveDialog = (() =>
      Promise.resolve({ canceled: false, filePath: chosen })) as typeof dialog.showSaveDialog;
  }, filePath);
}

/** Los `/MediaBox` de las páginas del PDF. */
function mediaBoxes(pdf: Buffer): { width: number; height: number }[] {
  const text = pdf.toString('latin1');
  return [...text.matchAll(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/g)].map((m) => ({
    width: Number(m[3]) - Number(m[1]),
    height: Number(m[4]) - Number(m[2]),
  }));
}

/** Sin desborde horizontal de la página a cada ancho (1440, 768 y 375 px). */
async function expectNoOverflow(page: Page, where: string): Promise<void> {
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
async function tabTour(
  page: Page,
  scope: string,
  max = 250,
): Promise<{ unreached: string[]; noRing: string[]; reached: number }> {
  const selector = `${scope} :is(button, a[href], input, select, textarea, [tabindex="0"]):not([disabled]):not([type="hidden"]):not([tabindex="-1"])`;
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
      // Por elemento y no por nombre: hay controles repetidos («Agregar tarea» arriba y abajo).
      const tagged = el as HTMLElement;
      tagged.dataset.tour ??= String(document.querySelectorAll('[data-tour]').length);
      const name = `${el.tagName.toLowerCase()}:${(el.getAttribute('aria-label') ?? el.textContent ?? el.id).trim().slice(0, 40)}#${el.id}@${tagged.dataset.tour}`;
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
    return (
      [...document.querySelectorAll<HTMLElement>(sel)]
        .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden')
        // En un grupo de radios, Tab para solo en el marcado; a los demás se llega con las flechas.
        .filter((el) => !(el instanceof HTMLInputElement && el.type === 'radio' && !el.checked))
        .map(
          (el) =>
            `${el.tagName.toLowerCase()}:${(el.getAttribute('aria-label') ?? el.textContent ?? el.id).trim().slice(0, 40)}#${el.id}@${el.dataset.tour ?? '-'}`,
        )
    );
  }, selector);
  return { unreached: all.filter((k) => !seen.has(k)), noRing: [...noRing], reached: seen.size };
}

describe('e2e: cronograma del proyecto (T360)', () => {
  it('crea tareas, ve el Resumen, fija la línea base, importa el libro 25 y lo deshace, y genera el PDF de cada vista sin red', async () => {
    const userData = sandbox.make('perfil');
    const teamFolder = sandbox.make('equipo');
    const out = sandbox.make('salida');
    const book = await scheduleBook('full');
    const bookPath = path.join(sandbox.make('libro'), book.fileName);
    writeFileSync(bookPath, book.bytes);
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

      // Crear tareas y guardar (la segunda es un hito).
      await addTask(page, {
        activity: 'Definir alcance e2e',
        start: '2027-01-04',
        end: '2027-01-08',
        milestone: false,
      });
      await addTask(page, {
        activity: 'Entrega final e2e',
        start: '2027-03-01',
        end: '2027-03-31',
        milestone: true,
      });
      await saveSchedule(page);
      const rows = page.locator('table.data tbody tr');
      // Las 4 tareas macro con las que nace el proyecto, más las dos agregadas.
      await expect.poll(() => rows.count()).toBe(6);

      // Contraste real (WCAG 2.2 AA) de cada vista con tareas, en oscuro y en claro: tabla, Resumen, fechas y Gantt.
      for (const view of VIEWS) {
        await showView(page, view);
        await expectNoContrastViolationsBothThemes(page, `Cronograma · ${view}`);
      }
      await showView(page, 'Tabla');

      // Resumen: avance global y fases.
      await showView(page, 'Resumen');
      await page
        .getByRole('heading', { name: /Resumen|Avance|Fases/ })
        .first()
        .waitFor({ state: 'visible' });
      await expectNoOverflow(page, 'Resumen');
      await showView(page, 'Tabla');

      // Línea base.
      await page.getByRole('button', { name: 'Fijar línea base', exact: true }).click();
      const baseline = page.getByRole('dialog', { name: 'Fijar línea base' });
      await baseline.getByLabel(/Versión/).fill('v1 e2e');
      await baseline.getByRole('button', { name: /^Fijar línea base v1 e2e/ }).click();
      await baseline.waitFor({ state: 'detached' });
      await page.getByText(/v1 e2e · fijada el/).waitFor({ state: 'visible' });

      // El Tablero ve el cronograma publicado: el hito es el de la tarea.
      const before = await boardHitos(page);
      expect(before.join('|')).toContain('Entrega final e2e');
      await openTab(page);

      // Importar el libro 25 sintético: vista previa, confirmaciones y aplicar.
      await queueWorkbook(session.app, bookPath);
      await page.getByRole('button', { name: 'Importar cronograma desde Excel' }).click();
      const apply = page.getByRole('button', { name: 'Importar cronograma', exact: true });
      await apply.waitFor({ state: 'visible' });
      await expectNoOverflow(page, 'Vista previa de la importación');
      await apply.click();
      const confirm = page.getByRole('dialog');
      if (await confirm.isVisible().catch(() => false)) await confirm.locator('.btn.primary').click();
      await page.locator('#h-res').waitFor({ state: 'visible' });
      expect(await boardHitos(page)).not.toEqual(before);
      await openTab(page);

      // CR-34: al volver al cronograma se ofrece deshacer; devuelve el cronograma y el Tablero a lo de antes.
      await page.getByRole('button', { name: 'Deshacer importación' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Deshacer importación' }).click();
      await page.getByRole('heading', { name: 'Importación deshecha' }).first().waitFor({
        state: 'visible',
      });
      expect(await boardHitos(page)).toEqual(before);

      // CR-27: el PDF de cada vista, en horizontal; cada vista da un PDF distinto (no un archivo vacío o repetido).
      const pdfs = new Map<string, string>();
      await openTab(page);
      for (const view of VIEWS) {
        await showView(page, view);
        const target = path.join(out, `${view}.pdf`);
        await fakeSaveDialog(session, target);
        await page.getByRole('button', { name: 'Exportar reporte' }).click();
        await page.getByRole('button', { name: 'PDF', exact: true }).click();
        await savePreview(page);
        await page.getByText('PDF guardado.').waitFor({ state: 'visible', timeout: 30_000 });
        expect(existsSync(target), `PDF de ${view}`).toBe(true);
        const pdf = readFileSync(target);
        expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
        const boxes = mediaBoxes(pdf);
        expect(boxes.length).toBeGreaterThan(0);
        for (const box of boxes) expect(box.width).toBeGreaterThan(box.height);
        pdfs.set(view, createHash('sha256').update(pdf).digest('hex'));
        const keep = process.env.PULSE_PDF_KEEP;
        if (keep !== undefined && keep !== '')
          copyFileSync(target, path.join(keep, `cronograma-${view}.pdf`));
        await expectNoOverflow(page, view);
      }

      expect(new Set(pdfs.values()).size).toBe(VIEWS.length);

      // CR-50: ningún intento de conexión del proceso principal ni petición fuera de file:/data:/blob:.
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

  it('CR-48: cierre forzado con una tarea a medio capturar y reapertura: se recupera todo menos, como máximo, el último campo', async () => {
    const userData = sandbox.make('perfil-cierre');
    const teamFolder = sandbox.make('equipo-cierre');
    const first = await launch({ userData, teamFolder });
    await seedScada(first.page);
    await openTab(first.page);
    await addTask(first.page, {
      activity: 'Tarea sin guardar e2e',
      start: '2027-02-01',
      end: '2027-02-12',
      milestone: false,
    });
    // El último campo editado: la fecha de corte. El borrador se guarda a los 400 ms: se espera su sello.
    await first.page.getByLabel('Fecha de corte del cronograma').fill('2027-02-15');
    await first.page.getByText(/Borrador guardado \d{2}:\d{2}/).waitFor();
    await killHard(first);

    const second = await launch({ userData, teamFolder });
    try {
      await openTab(second.page);
      await second.page.getByText('Tarea sin guardar e2e').first().waitFor({ state: 'visible' });
      await second.page
        .getByText('Lo que escribía quedó guardado como borrador y se recuperó.', { exact: false })
        .waitFor();
      // Lo guardado de verdad no cambió: el borrador no es un guardado.
      const saved = await pulse<Response<{ schedule: { tasks: unknown[] } }>>(
        second.page,
        'projects.get',
        SCADA_ID,
      );
      expect(saved.value?.schedule.tasks).toHaveLength(4); // solo las macro
    } finally {
      await closeGracefully(second);
    }
  });

  it('CR-49: cada vista, el editor de tarea y la línea base se recorren solo con teclado, con el foco visible', async () => {
    const session = await launch({
      userData: sandbox.make('perfil-teclado'),
      teamFolder: sandbox.make('equipo-teclado'),
    });
    const { page } = session;
    try {
      await seedScada(page);
      await openTab(page);
      await addTask(page, {
        activity: 'Tarea teclado e2e',
        start: '2027-01-04',
        end: '2027-01-08',
        milestone: true,
      });
      await saveSchedule(page);

      for (const view of VIEWS) {
        await showView(page, view);
        const tour = await tabTour(page, 'main.canvas');
        expect(tour.reached, `controles alcanzados en ${view}`).toBeGreaterThan(3);
        expect(tour.unreached, `sin alcanzar con Tab en ${view}`).toEqual([]);
        expect(tour.noRing, `sin foco visible en ${view}`).toEqual([]);
      }

      // El editor de tarea se abre con Enter sobre el enlace de la fila, se recorre y Escape devuelve el foco.
      await showView(page, 'Tabla');
      const link = page.locator('table.data button.rowlink').first();
      await link.focus();
      await page.keyboard.press('Enter');
      const editor = page.getByRole('dialog');
      await editor.waitFor({ state: 'visible' });
      const editorTour = await tabTour(page, '[role="dialog"]');
      expect(editorTour.unreached).toEqual([]);
      expect(editorTour.noRing).toEqual([]);
      await page.keyboard.press('Escape');
      await editor.waitFor({ state: 'detached' });
      await expect.poll(() => link.evaluate((el) => el === document.activeElement)).toBe(true);

      // Línea base.
      await page.getByRole('button', { name: 'Fijar línea base', exact: true }).focus();
      await page.keyboard.press('Enter');
      const baseline = page.getByRole('dialog', { name: 'Fijar línea base' });
      await baseline.waitFor({ state: 'visible' });
      const baselineTour = await tabTour(page, '[role="dialog"]');
      expect(baselineTour.unreached).toEqual([]);
      expect(baselineTour.noRing).toEqual([]);
      await page.keyboard.press('Escape');
      await baseline.waitFor({ state: 'detached' });
    } finally {
      await closeGracefully(session);
    }
  });
});
