import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Page } from 'playwright-core';
import { afterAll, describe, expect, it } from 'vitest';
import { buildWorkbook, sampleProject } from '../src/modules/pmo/portfolio/test-fixtures';
import { closeGracefully, go, launch, pulse, Sandbox, seedScada, SCADA_ID, type Session } from './harness';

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
      await page.getByRole('tab', { name: /^Hitos/ }).click();
      screenRows = await page.locator('main table').first().locator('tbody tr').count();
      await saveHtml(session, target);
    } finally {
      await closeGracefully(session);
    }
    expect(screenRows).toBeGreaterThan(1);
    expect(readFileSync(target, 'utf8')).not.toContain(EVIL);
    await inBrowser(target, async (page) => {
      expect(await page.locator('header h1').textContent()).toBe(
        'Tablero del portafolio · Hitos y beneficios',
      );
      expect(await page.locator('header dl').textContent()).toContain('Fecha de corte');
      expect(await firstColumn(page)).toHaveLength(screenRows);
      expect(await page.locator('body').innerText()).toContain(EVIL);
      expect(await page.locator('img').count()).toBe(0);
      expect(await page.locator('script').count()).toBe(1);
      const box = page.locator('[data-table]').first();
      await box.getByLabel('Buscar').fill('zeta');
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

  it('Cronograma en Gantt: los dibujos no pasan y sus tareas van en tabla', async () => {
    const team = sandbox.make('equipo');
    const target = path.join(sandbox.make('salida'), 'cronograma.html');
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: team });
    try {
      const { page } = session;
      await seedScada(page);
      const saved = await pulse<{ ok: boolean }>(page, 'projects.update', SCADA_ID, 'schedule', {
        cutoffDate: '2027-03-10',
        baseline: null,
        keyDates: [],
        tasks: [
          {
            id: '1',
            phase: 2,
            front: null,
            baselineStart: null,
            baselineEnd: null,
            notes: null,
            acceptanceCriteria: null,
            activity: `Tarea ${EVIL}`,
            owner: 'PMO',
            isMilestone: false,
            dependsOn: null,
            durationDays: 3,
            plannedStart: '2027-03-01',
            plannedEnd: '2027-03-05',
            actualStart: null,
            actualEnd: null,
            progressPct: 20,
          },
        ],
      });
      expect(saved).toMatchObject({ ok: true });
      await page.reload();
      await go(page, `#/p/${SCADA_ID}/cronograma`);
      await page
        .getByRole('group', { name: 'Vista del cronograma' })
        .getByRole('button', { name: 'Gantt' })
        .click();
      await saveHtml(session, target);
    } finally {
      await closeGracefully(session);
    }
    await inBrowser(target, async (page) => {
      expect(await page.locator('header h1').textContent()).toContain(SCADA_ID);
      expect(await page.locator('header dl').textContent()).toContain('2027-03-10');
      expect(await firstColumn(page)).toEqual([expect.stringContaining(`Tarea ${EVIL}`)]);
      expect(await page.locator('svg').count()).toBe(0);
    });
  });

  it('Fechas clave: la tabla que sale en el PDF sale también en el HTML', async () => {
    const team = sandbox.make('equipo');
    const target = path.join(sandbox.make('salida'), 'fechas.html');
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: team });
    try {
      const { page } = session;
      await seedScada(page);
      const saved = await pulse(page, 'projects.update', SCADA_ID, 'schedule', {
        cutoffDate: '2027-03-10',
        baseline: null,
        tasks: [],
        keyDates: [
          {
            name: 'Energización de ejemplo',
            plannedDate: '2027-04-01',
            actualDate: null,
            linkedTaskId: null,
          },
        ],
      });
      expect(saved).toMatchObject({ ok: true });
      await page.reload();
      await go(page, `#/p/${SCADA_ID}/cronograma`);
      await page
        .getByRole('group', { name: 'Vista del cronograma' })
        .getByRole('button', { name: 'Fechas clave' })
        .click();
      await saveHtml(session, target);
    } finally {
      await closeGracefully(session);
    }
    await inBrowser(target, async (page) => {
      expect((await firstColumn(page)).join()).toContain('Energización de ejemplo');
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
      // Arriba, solo los indicadores del portafolio de plantas; los de cada hoja, en la tabla de su planta.
      const text = await page.locator('main').innerText();
      const north = text.indexOf('Planta Norte de ejemplo\n');
      expect(north).toBeGreaterThan(-1);
      expect(await page.locator('th button', { hasText: 'Indicador' }).count()).toBe(2);
    });
  });

  it('las listas filtran por el valor principal, y el paso de una planta es su propia columna', async () => {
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
      await go(page, '#/p/P-301/cronograma');
      await saveHtml(session, path.join(out, 'planta.html'));
    } finally {
      await closeGracefully(session);
    }
    const choices = (page: Page, column: string) =>
      page.getByLabel(`Filtrar ${column}`, { exact: true }).first().locator('option').allTextContents();
    await inBrowser(path.join(out, 'tablero.html'), async (page) => {
      expect(await choices(page, 'Salud')).not.toContainEqual(expect.stringContaining('Señal'));
    });
    await inBrowser(path.join(out, 'planta.html'), async (page) => {
      expect(await choices(page, 'ID')).not.toContainEqual(expect.stringContaining('Paso'));
      const steps = await choices(page, 'Paso');
      expect(steps.length).toBeGreaterThan(2);
      const list = page.getByLabel('Filtrar Paso', { exact: true });
      const rows = page.locator('[data-table] tbody tr:visible');
      const all = await rows.count();
      await list.selectOption({ index: 1 });
      expect(await rows.count()).toBeGreaterThan(0);
      expect(await rows.count()).toBeLessThan(all);
    });
  });
});
