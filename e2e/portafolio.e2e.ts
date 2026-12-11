import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { Page } from 'playwright-core';
import { buildWorkbook, sampleProject } from '../src/modules/pmo/portfolio/test-fixtures';
import { expectNoContrastViolationsBothThemes } from './contraste';
import { closeGracefully, go, launch, Sandbox, type Session, waitForFirstScreen } from './harness';

// T123 (AC1, AC3, AC4, AC9, AC10, AC11, EDGE-2) con la app Electron real: el Tablero del portafolio sobre una carpeta de
// equipo de ejemplo en disco (libro original, libro exportado por la app, copia JSON publicada, un .xlsx ilegible).
// Cubre: lectura y cifras, pestaña Datos sin rutas, ID repetido, las cinco pestañas con ratón y teclado, fecha de corte,
// filtro de salud, ausencia de desborde horizontal a 1440, 768 y 375 px, sin conexiones de red (detector del
// proceso principal de `net-hook.cjs` + peticiones de la página) y los estados «sin carpeta» y «carpeta vacía».
// Las capturas van a `PULSE_PORTAFOLIO_SHOTS` (por defecto, la carpeta de progreso del plan; vacío = no guardar).

const sandbox = new Sandbox();
afterAll(() => sandbox.cleanup());

const root = path.resolve(import.meta.dirname, '..');
const shotsDir =
  process.env.PULSE_PORTAFOLIO_SHOTS ??
  path.join(root, '02-DOCS', 'wiki', 'sdd', 'progress', 'img', 'pmo-portafolio-pantallas');

const TABS = [
  { label: 'Portafolio', key: 'portafolio', heading: 'Estatus por proyecto' },
  { label: 'Proyecto', key: 'proyecto', heading: 'Salud: la peor de cuatro señales' },
  { label: 'Riesgos', key: 'riesgos', heading: 'Riesgos y otros elementos del RAID' },
  { label: 'Hitos y beneficios', key: 'hitos', heading: 'Hitos vencidos' },
  { label: 'Datos', key: 'datos', heading: 'Archivos leídos' },
] as const;
const WIDTHS = [1440, 768, 375] as const;

/** Carpeta de ejemplo: libro original (2 proyectos), libro exportado por la app, copia JSON y un .xlsx cortado. */
async function sampleFolder(): Promise<string> {
  const team = sandbox.make('equipo');
  const put = (rel: string, bytes: Uint8Array) => {
    const full = path.join(team, ...rel.split('/'));
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, bytes);
  };
  put(
    'ana/PULSE_Ana.xlsx',
    await buildWorkbook({
      layout: 'original',
      author: 'Ana Pérez',
      projects: [sampleProject('P-201'), sampleProject('P-202')],
    }),
  );
  const other = sampleProject('P-301');
  other.general = { ...other.general, projectManager: 'Gerente Dos', name: 'Proyecto del gerente dos' };
  put('marta/P-301.xlsx', await buildWorkbook({ layout: 'app', author: 'Marta Ruiz', projects: [other] }));
  put('pedro/roto.xlsx', await buildWorkbook({ layout: 'broken', projects: [sampleProject('P-900')] }));
  // Copia publicada tal como la deja la app (fixtures versionados).
  cpSync(
    path.join(root, 'fixtures', 'copia-publicada-v1', 'ana', 'pmo-proyecto'),
    path.join(team, 'luis', 'pmo-proyecto'),
    { recursive: true },
  );
  return team;
}

async function openBoard(session: Session): Promise<Page> {
  const { page } = session;
  const chosen = await page.evaluate(() => window.pulse.setup.chooseTeamFolder());
  expect(chosen.ok).toBe(true);
  await page.reload();
  await waitForFirstScreen(page);
  await page.getByRole('link', { name: 'Tablero del portafolio' }).click();
  await page.getByRole('tablist', { name: 'Secciones del Tablero' }).waitFor({ state: 'visible' });
  return page;
}

const attemptsIn = (file: string): unknown[] =>
  existsSync(file)
    ? readFileSync(file, 'utf8')
        .split('\n')
        .filter((l) => l !== '')
        .map((l) => JSON.parse(l) as unknown)
    : [];

const tableRows = (page: Page) =>
  page.getByRole('table', { name: 'Estatus por proyecto' }).locator('tbody tr');

const selectTab = async (page: Page, label: string) => {
  await page.getByRole('tab', { name: new RegExp(`^${label}`) }).click();
};

/** Exceso de ancho del documento y, para el aviso de fallo, los elementos que se salen y no los recorta ningún contenedor. */
const noHorizontalOverflow = (page: Page) =>
  page.evaluate(() => {
    const cw = document.documentElement.clientWidth;
    const clipped = (el: Element): boolean => {
      for (let p = el.parentElement; p !== null; p = p.parentElement) {
        const ox = getComputedStyle(p).overflowX;
        if (ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip') return true;
      }
      return false;
    };
    const offenders = [...document.body.querySelectorAll('*')]
      .filter((el) => el.getBoundingClientRect().right > cw + 1 && !clipped(el))
      .slice(0, 6)
      .map(
        (el) => `${el.tagName.toLowerCase()}.${String(el.getAttribute('class') ?? '').replace(/\s+/g, '.')}`,
      );
    return {
      html: document.documentElement.scrollWidth - cw,
      body: document.body.scrollWidth - cw,
      offenders,
    };
  });

const resize = async (page: Page, width: number) => {
  await page.setViewportSize({ width, height: 900 });
  await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(width);
};

describe('e2e: Tablero del portafolio (T123)', () => {
  it('lee la carpeta, recorre las cinco pestañas y no abre ninguna conexión de red', async () => {
    const team = await sampleFolder();
    const netLog = path.join(sandbox.make('red'), 'net.log');
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: team, netLog });
    const { page } = session;
    const requested: string[] = [];
    const problems: string[] = [];
    page.on('request', (r) => requested.push(r.url()));
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') problems.push(`console: ${m.text()}`);
    });
    try {
      await openBoard(session);

      // AC1: proyectos de los libros original, exportado y de la copia JSON, con sus cifras.
      await tableRows(page).first().waitFor({ state: 'visible' });
      const table = await tableRows(page).allInnerTexts();
      for (const id of ['P-201', 'P-202', 'P-301', 'P-001'])
        expect(
          table.filter((t) => t.includes(id)),
          id,
        ).toHaveLength(1);
      expect(table).toHaveLength(4);
      const row201 = table.find((t) => t.includes('P-201')) ?? '';
      expect(row201).toMatch(/Proyecto de ejemplo P-201/);
      expect(row201).toMatch(/Gerente Uno/);
      expect(table.find((t) => t.includes('P-301'))).toMatch(/Gerente Dos/);
      expect(await page.locator('#panel-portafolio').innerText()).toMatch(/1,68 M/);

      // Las cinco pestañas con el ratón: cada una pinta su h2 y su contenido, sin alertas.
      for (const tab of TABS) {
        await selectTab(page, tab.label);
        const panel = page.locator(`#panel-${tab.key}`);
        await panel.waitFor({ state: 'visible' });
        await panel
          .getByRole('heading', { level: 2, name: tab.heading })
          .first()
          .waitFor({ state: 'visible' });
        expect((await panel.innerText()).trim().length, tab.label).toBeGreaterThan(50);
        expect(await panel.getByRole('alert').count(), `alerta en ${tab.label}`).toBe(0);
        await expectNoContrastViolationsBothThemes(page, `Tablero · ${tab.label}`);
        expect(
          await page.getByRole('tab', { name: new RegExp(`^${tab.label}`) }).getAttribute('aria-selected'),
        ).toBe('true');
      }

      // AC3: la pestaña Datos lista los archivos y el ilegible, con motivo y sin ruta técnica.
      await selectTab(page, 'Datos');
      const datos = page.locator('#panel-datos');
      const filesText = await datos.getByRole('table', { name: 'Archivos leídos' }).innerText();
      for (const name of ['PULSE_Ana.xlsx', 'P-301.xlsx', 'P-001.json'])
        expect(filesText, name).toContain(name);
      expect(filesText).toMatch(/Libro Excel \(\.xlsx\)/);
      expect(filesText).toMatch(/Copia publicada \(\.json\)/);
      const bad = datos.getByRole('table', { name: 'No se pudo leer' });
      await bad.waitFor({ state: 'visible' });
      const badText = await bad.innerText();
      expect(badText).toContain('roto.xlsx');
      expect(badText).toMatch(/No se pudo leer/);
      const badRow = await bad.locator('tbody tr').first().locator('td').nth(2).innerText();
      expect(badRow.trim().length).toBeGreaterThan(10);
      const datosText = await datos.innerText();
      expect(datosText).not.toMatch(/[A-Za-z]:\\|pulse-e2e|ENOENT|\bat \w+ \(|\/ana\/|\\ana\\/);
      expect(badRow).not.toMatch(/[A-Za-z]:\\|pulse-e2e|ENOENT|\bat \w+ \(/);

      // Teclado: flechas, Inicio y Fin entre pestañas; Tab sale de la lista hacia el contenido.
      await selectTab(page, 'Portafolio');
      await page.getByRole('tab', { name: /^Portafolio/ }).focus();
      const selected = () =>
        page.evaluate(() => document.querySelector('[role="tab"][aria-selected="true"]')?.textContent ?? '');
      const focusedTab = () => page.evaluate(() => document.activeElement?.id ?? '');
      await page.keyboard.press('ArrowRight');
      await expect.poll(selected).toMatch(/^Proyecto/);
      await expect.poll(focusedTab).toBe('tab-proyecto');
      await page.keyboard.press('End');
      await expect.poll(selected).toMatch(/^Datos/);
      await page.keyboard.press('ArrowRight');
      await expect.poll(selected).toMatch(/^Portafolio/);
      await page.keyboard.press('ArrowLeft');
      await expect.poll(selected).toMatch(/^Datos/);
      await page.keyboard.press('Home');
      await expect.poll(selected).toMatch(/^Portafolio/);
      await page.keyboard.press('Tab');
      const afterTab = await page.evaluate(() => {
        const a = document.activeElement;
        return { id: a?.id ?? '', tag: a?.tagName ?? '', inTabs: a?.closest('[role="tablist"]') !== null };
      });
      expect(afterTab.inTabs).toBe(false);
      expect(afterTab.tag).not.toBe('BODY');

      // Fecha de corte (AC10): con un corte posterior a H-02 (2027-04-20, «Atención») el hito pasa a vencido.
      await selectTab(page, 'Hitos y beneficios');
      await page.getByLabel('Fecha de corte').fill('2027-02-15');
      const badge = page.getByRole('tab', { name: /^Hitos y beneficios/ }).locator('.cnt');
      await expect.poll(() => badge.count()).toBe(0);
      const before = await page.locator('#panel-hitos').innerText();
      await page.getByLabel('Fecha de corte').fill('2027-06-01');
      await expect.poll(() => badge.getAttribute('aria-label')).toMatch(/hitos? vencidos?/);
      await expect.poll(() => badge.innerText()).toBe('4');
      expect(await page.locator('#panel-hitos').innerText()).not.toBe(before);
      await page.getByLabel('Fecha de corte').fill('2027-02-15');
      await expect.poll(() => badge.count()).toBe(0);

      // Filtro de salud: las tres opciones reparten las filas y «Todas» las devuelve.
      await selectTab(page, 'Portafolio');
      const total = await tableRows(page).count();
      let sum = 0;
      for (const health of ['Saludable', 'Atención', 'Crítico']) {
        await page.getByLabel('Salud', { exact: true }).selectOption(health);
        const keys = await tableRows(page).allInnerTexts();
        sum += keys.filter((t) => /P-\d{3}/.test(t)).length;
      }
      expect(sum).toBe(total);
      await page.getByLabel('Salud', { exact: true }).selectOption('');
      expect(await tableRows(page).count()).toBe(total);

      // AC9: sin desborde horizontal en cada pestaña a 1440, 768 y 375 px (viewport emulado en la ventana real).
      mkdirSync(shotsDir, { recursive: true });
      for (const width of WIDTHS) {
        await resize(page, width);
        for (const tab of TABS) {
          await selectTab(page, tab.label);
          await page.locator(`#panel-${tab.key}`).getByRole('heading', { level: 2 }).first().waitFor();
          await page.evaluate(() => document.fonts.ready.then(() => undefined));
          const over = await noHorizontalOverflow(page);
          expect(over, `desborde horizontal en «${tab.label}» a ${String(width)} px`).toEqual({
            html: 0,
            body: 0,
            offenders: [],
          });
          if (process.env.PULSE_PORTAFOLIO_SHOTS !== '')
            await page.screenshot({
              path: path.join(shotsDir, `e2e-${tab.key}-${String(width)}.png`),
              fullPage: true,
            });
        }
      }
      await page.setViewportSize({ width: 1280, height: 800 });

      // Sin red: la página no pidió nada fuera del paquete y el proceso principal no intentó ninguna conexión.
      const resources = await page.evaluate(() =>
        performance.getEntriesByType('resource').map((e) => e.name),
      );
      const outside = [...requested, ...resources].filter((u) => !/^(file|data|blob|devtools):/i.test(u));
      expect(outside, 'peticiones fuera del paquete').toEqual([]);
      expect(problems).toEqual([]);
      expect(attemptsIn(netLog), 'intentos de conexión del proceso principal').toEqual([]);
    } finally {
      await closeGracefully(session);
    }
  });

  it('un mismo ID con autores distintos se conserva con sufijo ·A y ·B y un aviso visible (AC4)', async () => {
    const team = sandbox.make('equipo');
    for (const [dir, author] of [
      ['ana', 'Ana Pérez'],
      ['marta', 'Marta Ruiz'],
    ] as const) {
      mkdirSync(path.join(team, dir), { recursive: true });
      writeFileSync(
        path.join(team, dir, `PULSE_${author.split(' ')[0] ?? dir}.xlsx`),
        await buildWorkbook({ layout: 'original', author, projects: [sampleProject('P-401')] }),
      );
    }
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: team });
    try {
      const page = await openBoard(session);
      await tableRows(page).first().waitFor({ state: 'visible' });
      const rows = await tableRows(page).allInnerTexts();
      expect(rows.filter((t) => t.startsWith('P-401·A'))).toHaveLength(1);
      expect(rows.filter((t) => t.startsWith('P-401·B'))).toHaveLength(1);
      const notice = page.getByRole('region', { name: 'Avisos del Tablero' });
      await notice.waitFor({ state: 'visible' });
      expect(await notice.innerText()).toMatch(/P-401/);
      await selectTab(page, 'Datos');
      const dup = page.getByRole('region', { name: 'ID repetido P-401' });
      await dup.waitFor({ state: 'visible' });
      expect(await dup.innerText()).toMatch(/dos archivos de autores\s+distintos/);
    } finally {
      await closeGracefully(session);
    }
  });

  it('sin carpeta configurada ofrece elegirla, y una carpeta sin proyectos muestra el vacío, no un error (AC11, EDGE-2)', async () => {
    const team = sandbox.make('equipo');
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: team });
    const { page } = session;
    try {
      // Sin carpeta, la app abre su primera pantalla (guardia de App.tsx, antes de cualquier ruta): ofrece elegirla.
      await go(page, '#/portafolio');
      await page.getByRole('heading', { level: 1, name: 'Mis proyectos' }).waitFor({ state: 'visible' });
      expect(await page.getByRole('tablist', { name: 'Secciones del Tablero' }).count()).toBe(0);
      expect(await page.getByRole('alert').count()).toBe(0);
      await page.getByRole('button', { name: 'Elegir carpeta' }).click();
      await go(page, '#/portafolio');
      await page
        .getByRole('heading', { level: 2, name: 'La carpeta del equipo todavía no tiene proyectos' })
        .waitFor({ state: 'visible' });
      expect(await page.getByRole('alert').count()).toBe(0);
      expect(await page.getByRole('button', { name: 'Actualizar' }).count()).toBeGreaterThan(0);
      for (const width of WIDTHS) {
        await resize(page, width);
        expect(await noHorizontalOverflow(page), `vacío a ${String(width)} px`).toEqual({
          html: 0,
          body: 0,
          offenders: [],
        });
      }
    } finally {
      await closeGracefully(session);
    }
  });
});
