import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Page } from 'playwright-core';
import { afterAll, describe, expect, it } from 'vitest';
import { buildWorkbook, sampleProject } from '../src/modules/pmo/portfolio/test-fixtures';
import { closeGracefully, go, launch, pulse, Sandbox, type Session } from './harness';

// Spec cambios-2-4, CR-11 a CR-13: el reporte HTML que guarda la app se abre en un navegador real (Edge), sin red,
// con las mismas filas que la pantalla; busca y ordena, y lo capturado con marcado se ve como texto.

const sandbox = new Sandbox();
afterAll(() => sandbox.cleanup());

const EVIL = '<script>alert(1)</script>';
const IMG = '<img src=x onerror=alert(2)>';

async function teamFolder(): Promise<string> {
  const team = sandbox.make('equipo');
  const first = sampleProject('P-201');
  first.general = { ...first.general, name: EVIL, projectManager: IMG };
  const second = sampleProject('P-202');
  second.general = { ...second.general, name: 'Zeta de ejemplo' };
  mkdirSync(path.join(team, 'ana'), { recursive: true });
  writeFileSync(
    path.join(team, 'ana', 'PULSE_Ana.xlsx'),
    await buildWorkbook({ layout: 'original', author: 'Ana Pérez', projects: [first, second] }),
  );
  // Un segundo archivo: la pestaña Datos lista uno por fila.
  mkdirSync(path.join(team, 'luis'), { recursive: true });
  writeFileSync(
    path.join(team, 'luis', 'PULSE_Luis.xlsx'),
    await buildWorkbook({ layout: 'original', author: IMG, projects: [sampleProject('P-203')] }),
  );
  return team;
}

async function saveHtml(session: Session, target: string): Promise<void> {
  await session.app.evaluate(({ dialog }, chosen) => {
    dialog.showSaveDialog = (() =>
      Promise.resolve({ canceled: false, filePath: chosen })) as typeof dialog.showSaveDialog;
  }, target);
  await session.page.getByRole('button', { name: 'Exportar reporte' }).click();
  await session.page.getByRole('button', { name: 'HTML', exact: true }).click();
  await session.page.getByText('Reporte HTML guardado.').waitFor({ state: 'visible', timeout: 30_000 });
}

/** Abre el archivo en Edge sin red y entrega la página con lo que intentó pedir, avisar o ejecutar. */
async function inBrowser(file: string, check: (page: Page) => Promise<void>): Promise<void> {
  const browser = await chromium.launch({ channel: 'msedge' });
  try {
    const context = await browser.newContext({ offline: true });
    const page = await context.newPage();
    const requests: string[] = [];
    const problems: string[] = [];
    page.on('request', (r) => requests.push(r.url()));
    page.on('dialog', (d) => {
      problems.push(`diálogo: ${d.message()}`);
      void d.dismiss();
    });
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (m) => {
      if (m.type() === 'error') problems.push(m.text());
    });
    await page.goto(pathToFileURL(file).href);
    await check(page);
    expect(problems).toEqual([]);
    expect(requests).toEqual([pathToFileURL(file).href]);
  } finally {
    await browser.close();
  }
}

/** Las filas visibles de la primera tabla, como texto. */
const firstColumn = (page: Page) =>
  page
    .locator('table')
    .first()
    .locator('tbody tr:not([hidden])')
    .evaluateAll((rows) => rows.map((r) => r.textContent ?? ''));

describe('e2e: reporte HTML (CR-11 a CR-13)', () => {
  it('Tablero: mismas filas que la pantalla, sin red, con búsqueda y orden; el marcado es texto', async () => {
    const team = await teamFolder();
    const target = path.join(sandbox.make('salida'), 'tablero.html');
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: team });
    let screenRows = 0;
    try {
      const { page } = session;
      await pulse(page, 'setup.chooseTeamFolder');
      await page.reload();
      await go(page, '#/portafolio');
      await page.getByRole('tablist', { name: 'Secciones del Tablero' }).waitFor({ state: 'visible' });
      // En la pestaña Portafolio el HTML es el reporte ejecutivo; la hoja en tabla sigue en las demás.
      await page.getByRole('tab', { name: /^Datos/ }).click();
      screenRows = await page.locator('main table').first().locator('tbody tr').count();
      await saveHtml(session, target);
    } finally {
      await closeGracefully(session);
    }
    expect(screenRows).toBeGreaterThan(1);
    expect(readFileSync(target, 'utf8')).not.toContain(EVIL);
    await inBrowser(target, async (page) => {
      expect(await page.locator('header h1').textContent()).toBe('Tablero del portafolio · Datos');
      expect(await page.locator('header dl').textContent()).toContain('Fecha de corte');
      expect(await firstColumn(page)).toHaveLength(screenRows);
      expect(await page.locator('body').innerText()).toContain(IMG);
      expect(await page.locator('img').count()).toBe(0);
      expect(await page.locator('script').count()).toBe(1);
      const box = page.locator('[data-table]').first();
      await box.getByLabel('Buscar').fill('luis');
      expect(await firstColumn(page)).toHaveLength(1);
      await box.getByLabel('Buscar').fill('');
      const header = box.locator('th button').first();
      await header.click();
      const ascending = await firstColumn(page);
      await header.click();
      expect(await firstColumn(page)).toEqual([...ascending].reverse());
      await box.locator('th select').first().selectOption({ index: 1 });
      expect(await firstColumn(page)).toHaveLength(1);
    });
  });

  it('Plantas: las cifras de cada planta quedan en su sección', async () => {
    const team = sandbox.make('equipo');
    const target = path.join(sandbox.make('salida'), 'plantas.html');
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: team });
    try {
      const { page } = session;
      await pulse(page, 'setup.chooseTeamFolder');
      const general = sampleProject('P-301').general;
      for (const [id, name] of [
        ['P-301', 'Planta Norte de ejemplo'],
        ['P-302', 'Planta Sur de ejemplo'],
      ] as const) {
        expect(await pulse(page, 'projects.create', id, { ...general, name }, true)).toMatchObject({
          ok: true,
        });
      }
      await page.reload();
      await go(page, '#/portafolio');
      await page.getByRole('tab', { name: /^Plantas/ }).click();
      await saveHtml(session, target);
    } finally {
      await closeGracefully(session);
    }
    await inBrowser(target, async (page) => {
      // Reporte de Plantas (reportes-gerencia CR-15): arriba lo ejecutivo y una ficha plegada por planta.
      expect(await page.locator('header h1').textContent()).toBe('Plantas nuevas');
      expect(await page.locator('.strip').count()).toBe(2);
      expect(await page.locator('.strip li').count()).toBe(24);
      expect(await page.locator('details').count()).toBe(2);
      const text = await page.locator('main').innerText();
      for (const name of ['Planta Norte de ejemplo', 'Planta Sur de ejemplo']) expect(text).toContain(name);
    });
  });

  it('las listas filtran por el valor principal', async () => {
    const team = sandbox.make('equipo');
    const out = sandbox.make('salida');
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: team });
    try {
      const { page } = session;
      await pulse(page, 'setup.chooseTeamFolder');
      const general = { ...sampleProject('P-301').general, name: 'Planta de ejemplo' };
      expect(await pulse(page, 'projects.create', 'P-301', general, true)).toMatchObject({ ok: true });
      await page.reload();
      await go(page, '#/portafolio');
      await page.getByRole('tablist', { name: 'Secciones del Tablero' }).waitFor({ state: 'visible' });
      await saveHtml(session, path.join(out, 'tablero.html'));
    } finally {
      await closeGracefully(session);
    }
    const choices = (page: Page, column: string) =>
      page.getByLabel(`Filtrar ${column}`, { exact: true }).first().locator('option').allTextContents();
    await inBrowser(path.join(out, 'tablero.html'), async (page) => {
      expect(await choices(page, 'Salud')).not.toContainEqual(expect.stringContaining('Señal'));
    });
  });
});
