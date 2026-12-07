import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { Page } from 'playwright-core';
import { afterAll, describe, expect, it } from 'vitest';
import {
  buildWorkbook,
  type ImportBook,
  importBooks,
  sampleProject,
} from '../src/modules/pmo/portfolio/test-fixtures';
import { ERROR_TEXTS, UI_TEXTS } from '../src/modules/pmo/import/reasons';
import { closeGracefully, go, launch, pulse, Sandbox, type Session, waitForFirstScreen } from './harness';

// T236 (AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8, AC9, AC11, AC12, AC13, AC14, AC15; EDGE-2, EDGE-5) con la app
// Electron real: el cuadro «Importar desde Excel» está sustituido por una cola de rutas (harness `workbooks`); los
// libros salen de `buildWorkbook`/`importBooks` (sintéticos, sin datos reales) y la carpeta del equipo es temporal.
// Cada recorrido vigila la red (detector del proceso principal `net-hook.cjs` + peticiones de la página).
// Las capturas van a `PULSE_IMPORTACION_SHOTS` (por defecto, la carpeta de progreso del plan; vacío = no guardar).

const sandbox = new Sandbox();
afterAll(() => sandbox.cleanup());

const root = path.resolve(import.meta.dirname, '..');
const shotsDir =
  process.env.PULSE_IMPORTACION_SHOTS ??
  path.join(root, '02-DOCS', 'wiki', 'sdd', 'progress', 'img', 'pmo-importacion-pantallas');
const WIDTHS = [1440, 768, 375] as const;
const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

/** Texto de la interfaz que nunca debe verse: rutas, carpetas temporales, errores crudos. */
const TECHNICAL = /[A-Za-z]:\\|pulse-e2e|ENOENT|EACCES|\bat \w+ \(|Error:/;

interface Response<T> {
  ok: boolean;
  value?: T;
  code?: string;
  message?: string;
}

interface ProjectData {
  id: string;
  general: Record<string, unknown> & { name: string; projectManager: string | null };
  milestones: { milestoneId: string | null; name: string }[];
  publicationStatus: string;
  [section: string]: unknown;
}

const SECTIONS = ['general', 'classification', 'controlPoints', 'milestones', 'raid', 'tests', 'benefits'];
/** Las siete secciones capturadas (el comparador «igual» del plan §5: ignora fechas, estado y caché). */
const sectionsOf = (p: ProjectData): unknown => Object.fromEntries(SECTIONS.map((s) => [s, p[s]]));

// ------------------------------------------------------------------------------------------------- ayudas

/** Escribe el libro en una carpeta temporal propia y devuelve su ruta. */
function writeBook(book: ImportBook): string {
  const file = path.join(sandbox.make('libro'), book.name);
  writeFileSync(file, book.bytes);
  return file;
}

/** Foto (archivo → tamaño y mtime) de una carpeta: para afirmar que algo no la tocó. */
function snapshot(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (d: string) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else {
        const s = statSync(full);
        out[path.relative(dir, full)] = `${String(s.size)}:${String(s.mtimeMs)}`;
      }
    }
  };
  walk(dir);
  return out;
}

/** Una copia publicada de otra persona (`ana.perez`) en la carpeta del equipo con el ID dado. */
function foreignCopy(team: string, id: string): void {
  const source = path.join(root, 'fixtures', 'copia-publicada-v1', 'ana', 'pmo-proyecto', 'P-001.json');
  const dir = path.join(team, 'ana', 'pmo-proyecto');
  mkdirSync(dir, { recursive: true });
  if (id === 'P-001') {
    cpSync(source, path.join(dir, 'P-001.json'));
    return;
  }
  const copy = JSON.parse(readFileSync(source, 'utf8')) as { meta: { projectId: string } };
  copy.meta.projectId = id;
  writeFileSync(path.join(dir, `${id}.json`), JSON.stringify(copy, null, 2));
}

const attemptsIn = (file: string): unknown[] =>
  existsSync(file)
    ? readFileSync(file, 'utf8')
        .split('\n')
        .filter((l) => l !== '')
        .map((l) => JSON.parse(l) as unknown)
    : [];

interface Watched {
  session: Session;
  page: Page;
  /** AC15: 0 intentos del proceso principal y 0 peticiones de la página fuera de `file:`/`data:`/`blob:`; sin errores. */
  expectOffline: () => Promise<void>;
}

/** Lanza la app con la carpeta del equipo y la cola de libros; la carpeta queda elegida y la app recargada. */
async function start(team: string, workbooks: string[]): Promise<Watched> {
  const netLog = path.join(sandbox.make('red'), 'net.log');
  // Escala 1 fija: con la pantalla al 175 % el ancho de `.app` salía fraccionario (375,43 px) y el body desbordaba 1 px
  // a 375 px según el equipo; así las medidas y las capturas no dependen de la escala de Windows.
  const session = await launch({
    userData: sandbox.make('perfil'),
    teamFolder: team,
    workbooks,
    netLog,
    args: ['--force-device-scale-factor=1'],
  });
  const { page } = session;
  const requested: string[] = [];
  const problems: string[] = [];
  page.on('request', (r) => requested.push(r.url()));
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console: ${m.text()}`);
  });
  expect((await pulse<Response<string>>(page, 'setup.chooseTeamFolder')).ok).toBe(true);
  await page.reload();
  await waitForFirstScreen(page);
  return {
    session,
    page,
    expectOffline: async () => {
      const resources = await page.evaluate(() =>
        performance.getEntriesByType('resource').map((e) => e.name),
      );
      const outside = [...requested, ...resources].filter((u) => !/^(file|data|blob|devtools):/i.test(u));
      expect(outside, 'peticiones de la página fuera del paquete').toEqual([]);
      expect(attemptsIn(netLog), 'intentos de conexión del proceso principal').toEqual([]);
      expect(problems).toEqual([]);
    },
  };
}

const heading = (page: Page, name: string | RegExp, level = 2) =>
  page.getByRole('heading', { level, name }).first();

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true });

/** Mis proyectos → «Importar desde Excel» → pantalla de inicio de la importación (modo crear). */
async function openImport(page: Page): Promise<void> {
  await go(page, '#/');
  await heading(page, 'Mis proyectos', 1).waitFor({ state: 'visible' });
  await button(page, UI_TEXTS.importFromExcel).first().click();
  await heading(page, UI_TEXTS.chooseBook).waitFor({ state: 'visible' });
}

/** Vuelve a entrar a la importación de un proyecto (sale primero: el mismo hash no vuelve a montar la pantalla). */
async function reenter(page: Page, id: string): Promise<void> {
  await go(page, `#/p/${id}/resumen`);
  await page.getByRole('link', { name: UI_TEXTS.importFromExcel }).waitFor({ state: 'visible' });
  await go(page, `#/p/${id}/importar`);
  await heading(page, UI_TEXTS.chooseBook).waitFor({ state: 'visible' });
}

/** «Elegir archivo .xlsx» (o el botón dado) y espera la vista previa. */
async function choose(page: Page, label: string = UI_TEXTS.chooseFile): Promise<void> {
  await button(page, label).first().click();
  await page.locator('#h-libro:not([aria-busy]), #imp-detalle').first().waitFor({ state: 'visible' });
  await page.locator('[aria-busy="true"]').waitFor({ state: 'detached' });
}

/** «Qué hacer con P-###»: el grupo de controles de una fila de la lista. */
const rowControls = (page: Page, id: string) => page.getByRole('group', { name: UI_TEXTS.whatToDo(id) });

/** Pulsa el botón de aplicar del resumen (su texto lleva el número) y espera el encabezado del resultado. */
async function applyImport(page: Page, label: string): Promise<string> {
  await page
    .getByRole('region', { name: UI_TEXTS.summaryRegion })
    .getByRole('button', { name: label })
    .click();
  const result = page.locator('#h-res');
  await result.waitFor({ state: 'visible' });
  return result.innerText();
}

/** IDs de los proyectos de la app (`projects.list`), ordenados. */
async function projectIds(page: Page): Promise<string[]> {
  const list = await pulse<Response<{ id: string }[]>>(page, 'projects.list');
  expect(list.ok).toBe(true);
  return (list.value ?? []).map((p) => p.id).sort();
}

/** Las filas de «Mis proyectos» (texto de cada una). */
async function myProjects(page: Page): Promise<string[]> {
  await go(page, '#/');
  await heading(page, 'Mis proyectos', 1).waitFor({ state: 'visible' });
  // La lista está leída cuando su cabecera dice cuántos proyectos hay (con cero, no hay tabla sino el vacío).
  const meta = page.locator('section[aria-labelledby="h-lista"] .panel-h .meta');
  await expect.poll(() => meta.innerText()).toMatch(/\d+ proyectos?/);
  return page.locator('table.tbl-proyectos tbody tr').allInnerTexts();
}

/** Abre el Tablero (monta la pantalla: `portfolio.load`) y devuelve las filas de «Estatus por proyecto» (o [] si está vacío). */
async function boardRows(page: Page): Promise<string[]> {
  await go(page, '#/');
  await heading(page, 'Mis proyectos', 1).waitFor({ state: 'visible' });
  await page.getByRole('link', { name: 'Tablero del portafolio' }).click();
  const table = page.getByRole('table', { name: 'Estatus por proyecto' });
  const empty = heading(page, 'La carpeta del equipo todavía no tiene proyectos');
  await table.or(empty).first().waitFor({ state: 'visible' });
  if (await empty.isVisible()) return [];
  // El Tablero oculta los cerrados por omisión; aquí interesan todos los proyectos de la carpeta.
  const closed = page.getByLabel('Incluir cerrados');
  if (!(await closed.isChecked())) await closed.check();
  await table.locator('tbody tr').first().waitFor({ state: 'visible' });
  return table.locator('tbody tr').allInnerTexts();
}

/** Exceso de ancho del documento y los elementos que se salen sin un contenedor que los recorte. */
const overflow = (page: Page) =>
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

/** IDs de proyecto (lista del libro y tabla del resultado) que se parten en más de una línea, p. ej. «P-» / «022». */
const brokenIds = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.imp-row .c-id, table.tbl-res td:first-child .mono')]
      .filter((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1;
      })
      .map((el) => el.textContent ?? ''),
  );

/** A 1440, 768 y 375 px: sin desborde horizontal ni IDs partidos y, si se piden, capturas `e2e-<nombre>-<ancho>.png`. */
async function atWidths(page: Page, name: string): Promise<void> {
  if (process.env.PULSE_IMPORTACION_SHOTS !== '') mkdirSync(shotsDir, { recursive: true });
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(width);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    expect(await overflow(page), `desborde horizontal en «${name}» a ${String(width)} px`).toEqual({
      html: 0,
      body: 0,
      offenders: [],
    });
    expect(await brokenIds(page), `ID partido en «${name}» a ${String(width)} px`).toEqual([]);
    if (process.env.PULSE_IMPORTACION_SHOTS !== '')
      await page.screenshot({
        path: path.join(shotsDir, `e2e-${name}-${String(width)}.png`),
        fullPage: true,
      });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}

/** WCAG 2.2 AA con axe-core sobre la pantalla real (contraste incluido: aquí sí hay estilos calculados). */
async function expectNoAxeViolations(page: Page, where: string): Promise<void> {
  const loaded = await page.evaluate(() => typeof (window as unknown as { axe?: unknown }).axe);
  // `evaluate` de CDP no pasa por la CSP de la página: se inyecta el código de axe sin abrirla.
  if (loaded === 'undefined') await page.evaluate(axeSource);
  const { violations, passed } = await page.evaluate(async () => {
    interface AxeResults {
      violations: { id: string; help: string; nodes: { target: string[] }[] }[];
      passes: { id: string }[];
    }
    const axe = (window as unknown as { axe: { run: (c: unknown, o: unknown) => Promise<AxeResults> } }).axe;
    const results = await axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    });
    return {
      violations: results.violations.map(
        (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(' | ')})`,
      ),
      passed: results.passes.map((p) => p.id),
    };
  });
  // La auditoría corrió de verdad sobre la pantalla: el contraste se midió y pasó.
  expect(passed, `axe en ${where}`).toContain('color-contrast');
  expect(violations, `axe en ${where}`).toEqual([]);
}

/** Describe el elemento con el foco: etiqueta, rol, texto o nombre accesible corto. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const a = document.activeElement;
    if (a === null) return { tag: 'NONE', text: '', legend: '', type: '' };
    const legend = a.closest('fieldset')?.querySelector('legend')?.textContent ?? '';
    return {
      tag: a.tagName,
      text: (a.textContent ?? '').trim().replace(/\s+/g, ' '),
      legend,
      type: (a as HTMLInputElement).type ?? '',
    };
  });

/** Pulsa Tab hasta que el foco cumpla `matches` (máximo `max` veces). El foco nunca cae en <body>. */
async function tabTo(
  page: Page,
  what: string,
  matches: (f: Awaited<ReturnType<typeof focused>>) => boolean,
  max = 60,
): Promise<void> {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    const f = await focused(page);
    expect(f.tag, `el foco cayó en <body> buscando «${what}»`).not.toBe('BODY');
    if (matches(f)) return;
  }
  throw new Error(`Con ${String(max)} Tab no se llegó a «${what}».`);
}

// ------------------------------------------------------------------------------------------------ recorridos

describe('e2e: importación desde Excel (T236)', () => {
  it('crea dos proyectos de un libro original, salen en Mis proyectos y el Tablero, y al volver se deshace (AC1, AC7, AC9, AC13, AC15)', async () => {
    const team = sandbox.make('equipo');
    const file = writeBook(await importBooks.severalProjects());
    const { session, page, expectOffline } = await start(team, [file]);
    try {
      await openImport(page);
      await atWidths(page, 'crear-inicio');
      await choose(page);

      // Vista previa (AC1, AC6): tres nuevos marcados, nada escrito todavía; se desmarca P-012.
      expect(await page.locator('.imp-file').first().innerText()).toBe('PULSE_Importacion.xlsx');
      const list = page.getByRole('region', { name: UI_TEXTS.summaryRegion });
      await expect.poll(() => list.innerText()).toMatch(/Importar 3 proyectos/);
      expect(await projectIds(page)).toEqual([]);
      expect(snapshot(team)).toEqual({});
      await rowControls(page, 'P-012').getByRole('checkbox', { name: 'Crear' }).uncheck();
      await expect.poll(() => list.innerText()).toMatch(/Se crearán 2/);
      expect(await list.innerText()).toMatch(/No se importa 1/);
      expect(await page.locator('main').innerText()).not.toMatch(TECHNICAL);
      await atWidths(page, 'crear-vista-previa');

      // Aplicar: resultado con foco en su encabezado, dos creados y publicados.
      expect(await applyImport(page, 'Importar 2 proyectos')).toBe(UI_TEXTS.applied);
      await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('h-res');
      const result = await page.locator('table.tbl-res tbody').innerText();
      expect(result).toMatch(/P-010[\s\S]*Creado[\s\S]*Publicado/);
      expect(result).toMatch(/P-011[\s\S]*Creado[\s\S]*Publicado/);
      expect(result).not.toMatch(/P-012/);
      await atWidths(page, 'crear-resultado');

      // AC1 y AC13: en Mis proyectos y en el Tablero (copias publicadas en la carpeta del equipo), P-012 no.
      await button(page, UI_TEXTS.goToMyProjects).click();
      const mine = await myProjects(page);
      expect(mine.filter((t) => /P-010|P-011/.test(t))).toHaveLength(2);
      expect(mine.join('\n')).not.toMatch(/P-012/);
      expect(mine.find((t) => t.includes('P-011'))).toMatch(/Proyecto cerrado/);
      const board = await boardRows(page);
      expect(board.filter((t) => t.startsWith('P-010'))).toHaveLength(1);
      expect(board.filter((t) => t.startsWith('P-011'))).toHaveLength(1);
      expect(board.join('\n')).not.toMatch(/P-012/);
      expect(board.find((t) => t.startsWith('P-010'))).toMatch(/Gerente Uno/);

      // AC7 y D13: al volver a la importación sin otro cambio, se ofrece deshacer lo que creó.
      await openImport(page);
      const offer = page.getByRole('status').filter({ hasText: UI_TEXTS.canUndo });
      await offer.waitFor({ state: 'visible' });
      expect(await offer.innerText()).toContain(UI_TEXTS.undoOffer(['P-010', 'P-011'], []));
      await atWidths(page, 'crear-oferta-deshacer');
      await offer.getByRole('button', { name: UI_TEXTS.undoImport }).click();
      const dialog = page.getByRole('dialog', { name: UI_TEXTS.undoConfirmTitle });
      await dialog.waitFor({ state: 'visible' });
      expect(await dialog.innerText()).toMatch(/P-010 · P-011/);
      await atWidths(page, 'deshacer-confirmar');
      await dialog.getByRole('button', { name: UI_TEXTS.undoImport }).click();
      await heading(page, UI_TEXTS.undone).waitFor({ state: 'visible' });
      expect(await page.locator('.res-list').innerText()).toMatch(/Se quitaron\s+P-010 · P-011/);
      await atWidths(page, 'crear-deshecho');

      // AC7, AC9, L-25: ni en la app ni en el Tablero (las copias se retiraron de la carpeta del equipo).
      expect(await projectIds(page)).toEqual([]);
      expect(await myProjects(page)).toEqual([]);
      expect(await boardRows(page)).toEqual([]);
      expect(Object.keys(snapshot(team)).filter((f) => f.endsWith('.json'))).toEqual([]);
      expect((await pulse<Response<{ undo: unknown }>>(page, 'import.status')).value).toEqual({ undo: null });

      await expectOffline();
    } finally {
      await closeGracefully(session);
    }
  });

  it('completa un proyecto con un libro exportado por la app sin pisar valores, deshace, y la oferta se pierde tras otro cambio (AC2, AC4, AC5, AC7, AC9, EDGE-5)', async () => {
    const team = sandbox.make('equipo');
    const book = sampleProject('P-001');
    const file = writeBook({
      name: 'P-001.xlsx',
      bytes: await buildWorkbook({ layout: 'app', author: 'Responsable Uno', projects: [book] }),
    });
    const { session, page, expectOffline } = await start(team, [file, file, file]);
    try {
      // La app ya tiene P-001 con otro nombre, sin gerente ni dueño, y su H-01 con otro nombre.
      const [h01] = book.milestones;
      if (h01 === undefined) throw new Error('sampleProject sin H-01');
      const general = {
        ...book.general,
        name: 'Proyecto en la app',
        projectManager: null,
        businessOwner: null,
      };
      expect((await pulse<Response<unknown>>(page, 'projects.create', 'P-001', general)).ok).toBe(true);
      const milestones = [{ ...h01, name: 'Arranque en la app' }];
      expect(
        (await pulse<Response<unknown>>(page, 'projects.update', 'P-001', 'milestones', milestones)).ok,
      ).toBe(true);
      const before = (await pulse<Response<ProjectData>>(page, 'projects.get', 'P-001')).value as ProjectData;
      const initial = (await boardRows(page)).find((t) => t.startsWith('P-001')) ?? '';
      expect(initial).toMatch(/Proyecto en la app/);
      expect(initial).not.toMatch(/Gerente Uno/);

      // Entrada desde el proyecto (D2) y vista previa en modo completar.
      await go(page, '#/p/P-001');
      await page.getByRole('link', { name: UI_TEXTS.importFromExcel }).click();
      await heading(page, UI_TEXTS.chooseBook).waitFor({ state: 'visible' });
      await choose(page);
      const detail = page.locator('#imp-detalle');
      const text = await detail.innerText();
      expect(text).toMatch(/Se llenará[\s\S]*Gerente de proyecto[\s\S]*Gerente Uno/);
      expect(text).toMatch(/Se agregará[\s\S]*H-02/);
      // AC5: H-01 distinto, con los dos valores; el nombre del proyecto tampoco se aplica.
      expect(text).toMatch(/Distinto en el Excel/);
      expect(text).toContain('En la app: Arranque en la app');
      expect(text).toContain('En el Excel: Arranque');
      expect(text).toContain('En la app: Proyecto en la app');
      expect(await page.getByRole('region', { name: UI_TEXTS.summaryRegion }).innerText()).toMatch(
        /Completar P-001/,
      );
      await atWidths(page, 'completar-vista-previa');

      expect(await applyImport(page, 'Completar P-001')).toBe(UI_TEXTS.applied);
      expect(await page.locator('table.tbl-res tbody').innerText()).toMatch(
        /P-001[\s\S]*Completado[\s\S]*Publicado/,
      );
      await atWidths(page, 'completar-resultado');

      // AC4: lo que la app tenía no cambia; lo vacío se llenó y H-02 se agregó.
      const after = (await pulse<Response<ProjectData>>(page, 'projects.get', 'P-001')).value as ProjectData;
      expect(after.general.name).toBe('Proyecto en la app');
      expect(after.general.projectManager).toBe('Gerente Uno');
      expect(after.milestones.map((m) => [m.milestoneId, m.name])).toEqual([
        ['H-01', 'Arranque en la app'],
        ['H-02', 'Entrega parcial'],
      ]);
      expect((await boardRows(page)).find((t) => t.startsWith('P-001'))).toMatch(/Gerente Uno/);

      // Deshacer desde la pantalla de la importación (al volver): el Tablero muestra el valor restaurado.
      await reenter(page, 'P-001');
      const offer = page.getByRole('status').filter({ hasText: UI_TEXTS.canUndo });
      await offer.waitFor({ state: 'visible' });
      expect(await offer.innerText()).toContain(UI_TEXTS.undoOffer([], ['P-001']));
      await offer.getByRole('button', { name: UI_TEXTS.undoImport }).click();
      const dialog = page.getByRole('dialog', { name: UI_TEXTS.undoConfirmTitle });
      await dialog.getByRole('button', { name: UI_TEXTS.undoImport }).click();
      await heading(page, UI_TEXTS.undone).waitFor({ state: 'visible' });
      expect(await page.locator('.res-list').innerText()).toMatch(
        /Volvió a su estado anterior\s+P-001\s+Publicado/,
      );
      const restored = (await pulse<Response<ProjectData>>(page, 'projects.get', 'P-001'))
        .value as ProjectData;
      expect(sectionsOf(restored)).toEqual(sectionsOf(before));
      const row = (await boardRows(page)).find((t) => t.startsWith('P-001'));
      expect(row).toMatch(/Proyecto en la app/);
      expect(row).not.toMatch(/Gerente Uno/);

      // El mismo libro dos veces: completar otra vez y, tras eso, el libro ya no trae nada (EDGE-5).
      await reenter(page, 'P-001');
      await choose(page);
      expect(await applyImport(page, 'Completar P-001')).toBe(UI_TEXTS.applied);
      await reenter(page, 'P-001');
      await page.getByRole('status').filter({ hasText: UI_TEXTS.canUndo }).waitFor({ state: 'visible' });
      await choose(page);
      expect(await page.locator('main').innerText()).toContain(
        'Nada que importar: la app ya tiene todo lo que trae este libro.',
      );
      expect(await page.getByRole('button', { name: 'Completar P-001' }).isDisabled()).toBe(true);
      await atWidths(page, 'completar-nada-que-importar');

      // Otro cambio de datos: la oferta de deshacer se pierde (al volver no aparece y `undo` responde UndoStale).
      const current = (await pulse<Response<ProjectData>>(page, 'projects.get', 'P-001'))
        .value as ProjectData;
      const changed = { ...current.general, statusComment: 'Cambio posterior a la importación' };
      expect((await pulse<Response<unknown>>(page, 'projects.update', 'P-001', 'general', changed)).ok).toBe(
        true,
      );
      await go(page, '#/p/P-001');
      await page.getByRole('link', { name: UI_TEXTS.importFromExcel }).click();
      await heading(page, UI_TEXTS.chooseBook).waitFor({ state: 'visible' });
      expect((await pulse<Response<{ undo: unknown }>>(page, 'import.status')).value).toEqual({ undo: null });
      expect(await page.getByText(UI_TEXTS.canUndo).count()).toBe(0);
      const stale = await pulse<Response<unknown>>(page, 'import.undo');
      expect(stale.code).toBe('UndoStale');

      await expectOffline();
    } finally {
      await closeGracefully(session);
    }
  });

  it('conflicto con la copia de otra persona, actualizar el existente, ID nuevo e «Importar los demás» (AC3, AC8, AC12)', async () => {
    const team = sandbox.make('equipo');
    foreignCopy(team, 'P-001');
    const base = sampleProject('P-001');
    const file = writeBook({
      name: 'PULSE_Equipo.xlsx',
      bytes: await buildWorkbook({
        layout: 'original',
        author: 'Responsable Uno',
        idRange: [1, 99],
        projects: [
          sampleProject('P-001', { general: { ...base.general, name: 'Proyecto que choca' } }),
          sampleProject('P-020', { general: { ...base.general, name: 'Proyecto del libro' } }),
          sampleProject('P-021', { general: { ...base.general, name: 'Proyecto nuevo' } }),
          sampleProject('PROY-7', { general: { ...base.general, name: 'Proyecto con ID inválido' } }),
        ],
      }),
    });
    const { session, page, expectOffline } = await start(team, [file]);
    try {
      const general = { ...base.general, name: 'Proyecto de la app', projectManager: null };
      expect((await pulse<Response<unknown>>(page, 'projects.create', 'P-020', general)).ok).toBe(true);

      await openImport(page);
      await choose(page);
      const list = page.locator('ul.imp-list');
      const rowOf = (id: string) => list.locator('li.imp-row').filter({ hasText: id });
      expect(await rowOf('P-001').innerText()).toMatch(/ID ocupado por otra persona/);
      expect(await rowOf('P-020').innerText()).toMatch(/Ya existe en la app/);
      expect(await rowOf('P-021').innerText()).toMatch(/Nuevo/);
      expect(await rowOf('PROY-7').innerText()).toMatch(/No se puede importar[\s\S]*/);
      expect(await rowOf('PROY-7').innerText()).toContain(
        'El ID «PROY-7» no tiene el formato P-### de la app.',
      );
      expect(await rowOf('PROY-7').getByRole('checkbox').count()).toBe(0);
      expect(await rowOf('PROY-7').getByRole('radio').count()).toBe(0);
      // AC8: con la copia ajena solo se ofrece «Crear con ID nuevo»; AC3: el existente, completar o ID nuevo.
      const conflict = rowControls(page, 'P-001');
      expect(await conflict.innerText()).toMatch(/No importar[\s\S]*Crear con ID nuevo \(P-022\)/);
      expect(await conflict.innerText()).not.toMatch(/Completar/);
      expect(await rowControls(page, 'P-020').innerText()).toMatch(
        /No importar[\s\S]*Completar el existente[\s\S]*Crear con ID nuevo \(P-023\)/,
      );
      await conflict.getByRole('radio', { name: 'Crear con ID nuevo (P-022)' }).check();
      await rowControls(page, 'P-020').getByRole('radio', { name: 'Completar el existente' }).check();
      const summary = page.getByRole('region', { name: UI_TEXTS.summaryRegion });
      await expect
        .poll(() => summary.innerText())
        .toMatch(/Se crearán 2[\s\S]*Se completará 1[\s\S]*Importar 3 proyectos/);
      await atWidths(page, 'conflicto-vista-previa');

      // Entre la vista previa y el aplicar, otra persona publica P-021: ese falla y nada se escribe (AC12).
      foreignCopy(team, 'P-021');
      expect(await applyImport(page, 'Importar 3 proyectos')).toBe(UI_TEXTS.nothingImported);
      const failed = await page.locator('table.tbl-res tbody').innerText();
      expect(failed).toMatch(
        /P-021[\s\S]*No se importó[\s\S]*Este proyecto no admite esa acción: ID ocupado por otra persona\./,
      );
      const waiting = page.getByRole('status').filter({ hasText: UI_TEXTS.waiting });
      expect(await waiting.innerText()).toMatch(
        /2 proyectos válidos quedaron sin importar[\s\S]*P-001 · P-020/,
      );
      expect(await projectIds(page)).toEqual(['P-020']);
      await atWidths(page, 'conflicto-nada-importado');

      // «Importar los demás»: el mismo token, uno por uno; P-001 entra como P-022 y P-020 se completa sin pisar.
      await button(page, UI_TEXTS.importTheRest).click();
      await expect.poll(() => page.locator('#h-res').innerText()).toBe(UI_TEXTS.appliedPartly);
      const partial = await page.locator('table.tbl-res tbody').innerText();
      expect(partial).toMatch(/P-022[\s\S]*Proyecto que choca[\s\S]*En el libro: P-001[\s\S]*Creado/);
      expect(partial).toMatch(/P-020[\s\S]*Completado/);
      expect(partial).toMatch(/P-021[\s\S]*No se importó/);
      await atWidths(page, 'conflicto-aplicado-en-parte');
      const ids = await projectIds(page);
      expect(ids).toEqual(['P-020', 'P-022']);
      const p020 = (await pulse<Response<ProjectData>>(page, 'projects.get', 'P-020')).value as ProjectData;
      expect(p020.general.name).toBe('Proyecto de la app');
      expect(p020.general.projectManager).toBe('Gerente Uno');
      // La copia ajena sigue siendo de su autora; la app no publicó nada con P-001 ni con P-021.
      const files = Object.keys(snapshot(team)).filter((f) => f.endsWith('.json'));
      expect(files.filter((f) => f.endsWith('P-001.json'))).toEqual([
        path.join('ana', 'pmo-proyecto', 'P-001.json'),
      ]);
      expect(files.filter((f) => f.endsWith('P-021.json'))).toEqual([
        path.join('ana', 'pmo-proyecto', 'P-021.json'),
      ]);

      await expectOffline();
    } finally {
      await closeGracefully(session);
    }
  });

  it('.xlsm, .xls, ilegible y muy grande: motivo en español sin ruta y nada cambia (AC11)', async () => {
    const team = sandbox.make('equipo');
    const files = [
      writeBook(await importBooks.xlsm()),
      writeBook(await importBooks.xls()),
      writeBook(await importBooks.damaged()),
      writeBook(await importBooks.tooBig()),
    ];
    const { session, page, expectOffline } = await start(team, files);
    try {
      const folderBefore = snapshot(team);
      await openImport(page);
      const alert = page.getByRole('alert');
      const expected: (string | RegExp)[] = [
        ERROR_TEXTS.NotXlsx,
        ERROR_TEXTS.NotXlsx,
        /^No se pudo leer el libro: .+\.$/,
        ERROR_TEXTS.FileTooBig,
      ];
      for (const [i, message] of expected.entries()) {
        // El aviso anterior se marca: el nuevo es otro elemento (la lectura desmonta la pantalla de inicio).
        if (i > 0) await alert.evaluate((el) => el.setAttribute('data-visto', ''));
        await button(page, i === 0 ? UI_TEXTS.chooseFile : UI_TEXTS.chooseOtherFile)
          .first()
          .click();
        await page.locator('[role="alert"]:not([data-visto])').waitFor({ state: 'visible' });
        const text = await alert.innerText();
        expect(text).toContain(UI_TEXTS.cannotRead);
        const reason = await alert.locator('p').innerText();
        if (typeof message === 'string') expect(reason).toBe(message);
        else expect(reason).toMatch(message);
        expect(text).not.toMatch(TECHNICAL);
        expect(text).not.toMatch(/PULSE_Importacion/);
        // El aviso recibe el foco (D15): su botón queda a un Tab.
        await expect
          .poll(() => page.evaluate(() => document.activeElement?.getAttribute('role')))
          .toBe('alert');
        if (i === 0) await atWidths(page, 'error-xlsm');
        if (i === 2) await atWidths(page, 'error-ilegible');
      }
      expect(await projectIds(page)).toEqual([]);
      expect(snapshot(team)).toEqual(folderBefore);
      await expectOffline();
    } finally {
      await closeGracefully(session);
    }
  });

  it('solo con el teclado, de Mis proyectos al deshacer, con axe sin violaciones en la pantalla real (AC14)', async () => {
    const team = sandbox.make('equipo');
    const file = writeBook(await importBooks.severalProjects());
    const { session, page, expectOffline } = await start(team, [file]);
    try {
      await go(page, '#/');
      await heading(page, 'Mis proyectos', 1).waitFor({ state: 'visible' });
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await tabTo(
        page,
        'Importar desde Excel',
        (f) => f.tag === 'BUTTON' && f.text === UI_TEXTS.importFromExcel,
      );
      await page.keyboard.press('Enter');
      await heading(page, UI_TEXTS.chooseBook).waitFor({ state: 'visible' });
      await expectNoAxeViolations(page, 'inicio');

      await tabTo(page, 'Elegir archivo .xlsx', (f) => f.tag === 'BUTTON' && f.text === UI_TEXTS.chooseFile);
      await page.keyboard.press('Enter');
      await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('h-libro');
      await expectNoAxeViolations(page, 'vista previa');

      // Abrir el detalle de P-012 con Enter y desmarcar su casilla con Espacio.
      await tabTo(page, 'nombre de P-012', (f) => f.tag === 'BUTTON' && f.text === 'Proyecto en pausa');
      await page.keyboard.press('Enter');
      await expect.poll(() => page.locator('#imp-detalle h2').innerText()).toMatch(/P-012/);
      await tabTo(
        page,
        'casilla Crear de P-012',
        (f) => f.type === 'checkbox' && f.legend === UI_TEXTS.whatToDo('P-012'),
      );
      await page.keyboard.press('Space');
      await expect
        .poll(() => page.getByRole('region', { name: UI_TEXTS.summaryRegion }).innerText())
        .toMatch(/Importar 2 proyectos/);

      await tabTo(
        page,
        'Importar 2 proyectos',
        (f) => f.tag === 'BUTTON' && f.text === 'Importar 2 proyectos',
      );
      await page.keyboard.press('Enter');
      await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('h-res');
      expect(await page.locator('#h-res').innerText()).toBe(UI_TEXTS.applied);
      await expectNoAxeViolations(page, 'resultado');

      await tabTo(page, 'Deshacer importación', (f) => f.tag === 'BUTTON' && f.text === UI_TEXTS.undoImport);
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog', { name: UI_TEXTS.undoConfirmTitle });
      await dialog.waitFor({ state: 'visible' });
      expect(await focused(page)).toMatchObject({ tag: 'BUTTON', text: UI_TEXTS.cancel });
      await expectNoAxeViolations(page, 'confirmar deshacer');
      await page.keyboard.press('Tab');
      expect(await focused(page)).toMatchObject({ tag: 'BUTTON', text: UI_TEXTS.undoImport });
      await page.keyboard.press('Enter');
      await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('h-res');
      expect(await page.locator('#h-res').innerText()).toBe(UI_TEXTS.undone);
      await expectNoAxeViolations(page, 'importación deshecha');
      expect(await projectIds(page)).toEqual([]);

      await expectOffline();
    } finally {
      await closeGracefully(session);
    }
  });
});
