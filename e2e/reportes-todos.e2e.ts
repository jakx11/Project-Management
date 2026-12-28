import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Browser } from 'playwright-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildWorkbook, sampleProject } from '../src/modules/pmo/portfolio/test-fixtures';
import { scadaProject } from '../src/modules/pmo/ui/test-fixtures';
import {
  closeGracefully,
  go,
  launch,
  pulse,
  Sandbox,
  savePreview,
  SCADA_ID,
  seedScada,
  type Session,
} from './harness';

// Spec reportes-gerencia (CR-17, CR-18) con la app real: de cada pestaña y del cronograma salen HTML y PDF; del HTML
// se comprueban filtros y corte (el PDF sale del mismo armado; aquí solo que es A4 horizontal). Cada HTML se abre en un navegador (Edge) sin red y sin errores, en claro y oscuro, a 1440 y
// 375 px. `PULSE_PDF_KEEP=<carpeta>` deja copia de los PDF para revisarlos a ojo.

const CUT = '2027-02-15';
const EVIL = '<img src=x onerror=alert(1)>';
const LONG = 'Subestación_de_ejemplo_con_nombre_larguísimo_sin_espacios';
/** El otro gerente: con el filtro puesto, nada suyo sale en ningún reporte. */
const HIDDEN = ['Zeta de ejemplo', 'Planta Oculta de ejemplo'];

/**
 * Pestaña, nombre del archivo, algo que su reporte filtrado tiene que mostrar y un dato que tiene que llevar (así
 * un reporte vacío no pasa). `project` es el que se elige en la pestaña Proyecto.
 */
const TABS = [
  { tab: 'Portafolio', file: 'portafolio', shows: 'P-201', holds: 'P-201' },
  { tab: 'Proyecto', file: 'proyecto', project: 'P-201', shows: EVIL, holds: 'class="route"' },
  {
    tab: 'Proyecto',
    file: 'proyecto-planta',
    project: 'P-301',
    shows: 'Planta Visible de ejemplo',
    holds: 'class="steps"',
  },
  { tab: 'Riesgos', file: 'riesgos', shows: 'Gerente: Gerente Uno', holds: 'Retraso de un proveedor' },
  { tab: 'Hitos y beneficios', file: 'hitos', shows: 'Gerente: Gerente Uno', holds: 'Menos reprocesos' },
  {
    tab: 'Plantas',
    file: 'plantas',
    shows: 'Planta Visible de ejemplo',
    holds: 'Planta Visible de ejemplo',
  },
];

const sandbox = new Sandbox();
const out = sandbox.make('salida');
const htmlOf = (name: string) => path.join(out, `${name}.html`);
const pdfOf = (name: string) => path.join(out, `${name}.pdf`);
let browser: Browser;

/** Abre el menú de exportar, sustituye «Guardar como» y espera la confirmación. */
async function exportTab(session: Session, format: 'HTML' | 'PDF', target: string): Promise<string> {
  const { app, page } = session;
  await app.evaluate(({ dialog }, chosen) => {
    dialog.showSaveDialog = ((...args: unknown[]) => {
      const options = args.at(-1) as { defaultPath?: string };
      (globalThis as { __offered?: string }).__offered = options.defaultPath ?? '';
      return Promise.resolve({ canceled: false, filePath: chosen });
    }) as typeof dialog.showSaveDialog;
  }, target);
  await page.getByRole('button', { name: 'Exportar reporte' }).click();
  await page.getByRole('button', { name: format, exact: true }).click();
  if (format === 'PDF') await savePreview(page);
  await page
    .getByText(format === 'PDF' ? 'PDF guardado.' : 'Reporte HTML guardado.')
    .waitFor({ state: 'visible', timeout: 60_000 });
  return path.basename((await app.evaluate(() => (globalThis as { __offered?: string }).__offered)) ?? '');
}

/** A4 horizontal en todas las páginas. */
function expectLandscapePdf(name: string): void {
  const bytes = readFileSync(pdfOf(name));
  expect(bytes.subarray(0, 5).toString('latin1'), name).toBe('%PDF-');
  const boxes = [...bytes.toString('latin1').matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)];
  expect(boxes.length, name).toBeGreaterThan(0);
  for (const box of boxes) expect(Number(box[1]), name).toBeGreaterThan(Number(box[2]));
  const keep = process.env.PULSE_PDF_KEEP;
  if (keep !== undefined && keep !== '') copyFileSync(pdfOf(name), path.join(keep, `todos-${name}.pdf`));
}

/**
 * Abre el HTML sin red y comprueba lo común (CR-18): logo, fecha de corte, sin errores ni pedidos, detalle plegado,
 * tema claro y oscuro y sin desborde. Devuelve el texto de la página.
 */
async function openReport(name: string): Promise<string> {
  const url = pathToFileURL(htmlOf(name)).href;
  let text = '';
  for (const colorScheme of ['light', 'dark'] as const) {
    const context = await browser.newContext({ offline: true, colorScheme });
    try {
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
        if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text());
      });
      await page.goto(url);
      const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
      expect(await theme(), name).toBe(colorScheme);
      await page.locator('#theme').click();
      expect(await theme(), name).not.toBe(colorScheme);
      // La única imagen es el logo: el marcado capturado no crea elementos.
      expect(await page.locator('img').count(), name).toBe(1);
      expect(await page.locator('img').getAttribute('alt'), name).toBe('CMI');
      expect(await page.locator('header').innerText(), name).toMatch(/2027-02-15|15\/02\/2027/);
      expect(await page.locator('details').count(), `${name}: con detalle`).toBeGreaterThan(0);
      expect(await page.locator('details[open]').count(), `${name}: detalle plegado`).toBe(0);
      for (const width of [1440, 375]) {
        await page.setViewportSize({ width, height: 900 });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
          `${name}: desborde a ${String(width)}`,
        ).toBeLessThanOrEqual(0);
      }
      text = await page.locator('body').innerText();
      expect(problems, name).toEqual([]);
      expect(requests, name).toEqual([url]);
    } finally {
      await context.close();
    }
  }
  return text;
}

async function teamFolder(): Promise<string> {
  const team = sandbox.make('equipo');
  const first = sampleProject('P-201');
  first.general = { ...first.general, name: EVIL };
  const second = sampleProject('P-202');
  second.general = { ...second.general, name: HIDDEN[0] ?? '', projectManager: 'Gerente Dos' };
  mkdirSync(path.join(team, 'ana'), { recursive: true });
  writeFileSync(
    path.join(team, 'ana', 'PULSE_Ana.xlsx'),
    await buildWorkbook({ layout: 'original', author: 'Ana Pérez', projects: [first, second] }),
  );
  return team;
}

beforeAll(async () => {
  browser = await chromium.launch({ channel: 'msedge' });
});
afterAll(async () => {
  await browser.close();
  sandbox.cleanup();
});

describe('e2e: todos los reportes para gerencia (CR-17, CR-18)', () => {
  it('cada pestaña: HTML sin red y PDF, con los filtros y el corte puestos', async () => {
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: await teamFolder() });
    const offered: string[] = [];
    try {
      const { page } = session;
      await pulse(page, 'setup.chooseTeamFolder');
      for (const [id, name, projectManager] of [
        ['P-301', 'Planta Visible de ejemplo', 'Gerente Uno'],
        ['P-302', HIDDEN[1], 'Gerente Dos'],
      ] as const) {
        const general = { ...sampleProject(id).general, name, projectManager };
        expect(await pulse(page, 'projects.create', id, general, true)).toMatchObject({ ok: true });
      }
      await page.reload();
      await go(page, '#/portafolio');
      await page.getByRole('tablist', { name: 'Secciones del Tablero' }).waitFor({ state: 'visible' });
      await page.getByLabel('Gerente', { exact: true }).selectOption('Gerente Uno');
      await page.getByLabel('Fecha de corte').fill(CUT);
      for (const { tab, file, project } of TABS) {
        await page.getByRole('tab', { name: new RegExp(`^${tab}`) }).click();
        if (project !== undefined) await page.locator('#f-proj').selectOption(project);
        offered.push(await exportTab(session, 'HTML', htmlOf(file)));
        offered.push(await exportTab(session, 'PDF', pdfOf(file)));
      }
    } finally {
      await closeGracefully(session);
    }
    // La copia filtrada del ejecutivo no se ofrece con el nombre del publicado; los demás llevan el corte.
    expect(offered[0]).toBe('Reporte ejecutivo (filtrado).html');
    for (const name of offered.slice(1)) expect(name).toContain(CUT);
    for (const { file, shows, holds } of TABS) {
      const text = await openReport(file);
      expect(text, file).toContain(shows);
      expect(readFileSync(htmlOf(file), 'utf8'), file).toContain(holds);
      for (const hidden of HIDDEN) {
        expect(text, file).not.toContain(hidden);
        expect(readFileSync(htmlOf(file), 'utf8'), file).not.toContain(hidden);
      }
      expectLandscapePdf(file);
    }
  });

  it('cronograma: HTML sin red y PDF, con el corte del cronograma', async () => {
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    try {
      const { app, page } = session;
      await seedScada(page);
      // Un nombre con una palabra larga no puede ensanchar la página.
      const general = { ...scadaProject().general, name: LONG };
      expect(await pulse(page, 'projects.update', SCADA_ID, 'general', general)).toMatchObject({ ok: true });
      const task = {
        id: '1',
        phase: 4,
        front: null,
        notes: null,
        acceptanceCriteria: null,
        activity: `Instalar ${EVIL}`,
        owner: 'PMO',
        isMilestone: false,
        dependsOn: null,
        durationDays: 10,
        plannedStart: '2027-02-01',
        plannedEnd: '2027-02-25',
        actualStart: '2027-02-01',
        actualEnd: null,
        baselineStart: '2027-02-01',
        baselineEnd: '2027-02-12',
        progressPct: 30,
      };
      const saved = await pulse(page, 'projects.update', SCADA_ID, 'schedule', {
        cutoffDate: CUT,
        baseline: { version: '1', date: '2027-01-15' },
        keyDates: [],
        tasks: [task],
      });
      expect(saved).toMatchObject({ ok: true });
      await page.reload();
      await go(page, `#/p/${SCADA_ID}/cronograma`);
      for (const format of ['HTML', 'PDF'] as const) {
        const target = format === 'HTML' ? htmlOf('cronograma') : pdfOf('cronograma');
        await app.evaluate(({ dialog }, chosen) => {
          dialog.showSaveDialog = (() =>
            Promise.resolve({ canceled: false, filePath: chosen })) as typeof dialog.showSaveDialog;
        }, target);
        await page.getByRole('button', { name: 'Generar…' }).click();
        await page.getByRole('button', { name: `Reporte ${format}` }).click();
        if (format === 'PDF') await savePreview(page);
        await page
          .getByText(format === 'PDF' ? 'PDF guardado.' : 'Reporte HTML guardado.')
          .waitFor({ state: 'visible', timeout: 60_000 });
      }
    } finally {
      await closeGracefully(session);
    }
    const text = await openReport('cronograma');
    expect(text).toContain(EVIL);
    expect(text).toContain(LONG);
    expectLandscapePdf('cronograma');
  });
});
