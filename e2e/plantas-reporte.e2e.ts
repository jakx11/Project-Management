import { copyFileSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { Page } from 'playwright-core';
import { plantCopyText } from '../src/main/plant-report-fixtures';
import { scadaProject } from '../src/modules/pmo/ui/test-fixtures';
import { expectNoContrastViolationsBothThemes } from './contraste';
import {
  closeGracefully,
  go,
  launch,
  pulse,
  Sandbox,
  type Session,
  waitForFirstScreen,
  savePreview,
} from './harness';

// T907 (spec plantas-reporte) con la app Electron real: se crean y publican plantas inventadas desde la app, se abre la
// pestaña «Plantas», se revisa a dos anchos, se filtra, se abre una ficha y se guarda el PDF. CR-01 a CR-13.
// `PULSE_PDF_KEEP=<carpeta>` deja una copia del PDF para revisarlo a ojo.

const sandbox = new Sandbox();
afterAll(() => sandbox.cleanup());

const SHOTS = path.resolve(import.meta.dirname, '../02-DOCS/wiki/sdd/progress/img/plantas-reporte');
const CUT = '2027-03-01';

interface Doc {
  info: Record<string, unknown>;
  dates: Record<string, { date: string | null }>;
  checklist: Record<string, { mark: string; due: string | null }>;
}

interface PlantSpec {
  id: string;
  name: string;
  manager: string;
  types: string[];
  mw: number;
  /** Puntos atrasados al corte. */
  late: number;
  /** Cuántos puntos quedan hechos. */
  done: number;
  dates: Record<string, string>;
}

const PLANTS: PlantSpec[] = [
  {
    id: 'P-201',
    name: 'Solar Ejemplo Norte',
    manager: 'Gerente A',
    types: ['Solar'],
    mw: 120,
    late: 4,
    done: 30,
    dates: { internet: '2027-03-20', cod: '2027-07-30' },
  },
  {
    id: 'P-202',
    name: 'BESS Ejemplo Costa',
    manager: 'Gerente B',
    types: ['BESS'],
    mw: 50,
    late: 0,
    done: 100,
    dates: { energizacion: '2027-03-12', cod: '2027-03-23' },
  },
  {
    id: 'P-203',
    name: 'Híbrida Ejemplo Valle',
    manager: 'Gerente A',
    types: ['Solar', 'BESS'],
    mw: 80,
    late: 1,
    done: 20,
    dates: { construccion: '2027-04-15', cod: '2027-11-09' },
  },
  {
    id: 'P-204',
    name: 'Eólica Ejemplo Sur',
    manager: 'Gerente C',
    types: ['Eólico'],
    mw: 200,
    late: 0,
    done: 6,
    dates: {},
  },
];

async function publish(page: Page, spec: PlantSpec): Promise<void> {
  const general = { ...scadaProject().general, name: spec.name, projectManager: spec.manager };
  expect(await pulse(page, 'projects.create', spec.id, general, true)).toMatchObject({ ok: true });
  const view = await pulse<{ value: { plant: Doc } }>(page, 'projects.get', spec.id);
  const doc = view.value.plant;
  doc.info = { ...doc.info, types: spec.types, capacityMw: spec.mw };
  for (const [key, date] of Object.entries(spec.dates)) doc.dates[key] = { ...doc.dates[key], date };
  Object.values(doc.checklist).forEach((entry, i) => {
    if (i < spec.done) entry.mark = '☑';
    else if (i < spec.done + spec.late) entry.due = '2027-02-10';
  });
  expect(await pulse(page, 'projects.update', spec.id, 'plant', doc)).toMatchObject({ ok: true });
}

/** Cada archivo de la carpeta con su fecha y su contenido. */
const snapshot = (dir: string) =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .sort()
    .map((f) => {
      const full = path.join(dir, f);
      const info = statSync(full);
      return [f, info.mtimeMs, info.isFile() ? readFileSync(full, 'utf8') : ''];
    });

async function savePdf(session: Session, target: string): Promise<void> {
  await session.app.evaluate(({ dialog }, chosen) => {
    dialog.showSaveDialog = (() =>
      Promise.resolve({ canceled: false, filePath: chosen })) as typeof dialog.showSaveDialog;
  }, target);
  await session.page.getByRole('button', { name: 'Exportar reporte' }).click();
  await session.page.getByRole('button', { name: 'PDF', exact: true }).click();
  await savePreview(session.page);
  await session.page.getByText('PDF guardado.').waitFor({ state: 'visible', timeout: 60_000 });
}

/** Solo el contenido: la barra lateral lleva el usuario de Windows y las capturas se versionan en un repositorio público. */
const content = (page: Page) => page.locator('main.canvas');

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

describe('e2e: reporte de plantas (T907)', () => {
  it('publica plantas, compara en la pestaña, filtra, abre la ficha y guarda el PDF', async () => {
    mkdirSync(SHOTS, { recursive: true });
    const team = sandbox.make('plantas-equipo');
    const session = await launch({ userData: sandbox.make('plantas-datos'), teamFolder: team });
    const { page } = session;
    await pulse(page, 'setup.chooseTeamFolder');
    for (const spec of PLANTS) await publish(page, spec);
    // Un proyecto que no es planta (CR-01) y una copia con el Levantamiento ilegible (CR-12).
    const normal = { ...scadaProject().general, name: 'Proyecto que no es planta' };
    expect(await pulse(page, 'projects.create', 'P-205', normal)).toMatchObject({ ok: true });
    const other = path.join(team, 'otra.persona', 'pmo-proyecto');
    mkdirSync(other, { recursive: true });
    writeFileSync(
      path.join(other, 'P-206.json'),
      plantCopyText('P-206', { name: 'Planta Ilegible', plant: { schemaVersion: 1, info: 'roto' } }),
    );

    await page.reload();
    await waitForFirstScreen(page);
    const before = snapshot(team);
    await go(page, '#/portafolio');
    await page.getByRole('tab', { name: 'Plantas' }).click();
    await page.getByLabel('Fecha de corte').fill(CUT);
    const panel = page.locator('#panel-plantas');
    const status = panel.getByRole('table', { name: 'Estatus por planta' });
    await status.waitFor({ state: 'visible' });

    expect(await status.locator('tbody tr').count()).toBe(4);
    const text = await panel.innerText();
    expect(text).not.toContain('Proyecto que no es planta');
    expect(text).toContain('Planta Ilegible');
    expect(await status.locator('tbody tr').first().innerText()).toMatch(/Rojo/);
    expect(await page.locator('header.top').innerText()).toContain('450');
    // En pantalla no salen ni la lectura ni el detalle por planta: son del PDF.
    expect(await panel.getByRole('heading', { name: 'Lectura del portafolio' }).isVisible()).toBe(false);

    await page.setViewportSize({ width: 1440, height: 900 });
    await expect.poll(() => overflow(page)).toBeLessThanOrEqual(0);
    await content(page).screenshot({ path: path.join(SHOTS, '01-pestana-1440.png') });
    await expectNoContrastViolationsBothThemes(page, 'Tablero · Plantas');
    await page.setViewportSize({ width: 375, height: 800 });
    await expect.poll(() => overflow(page)).toBeLessThanOrEqual(0);
    await content(page).screenshot({ path: path.join(SHOTS, '02-pestana-375.png') });
    await page.setViewportSize({ width: 1280, height: 800 });

    await panel.getByRole('button', { name: 'Mapa de pasos' }).click();
    await panel
      .getByRole('region', { name: 'Mapa de pasos del Checklist' })
      .screenshot({ path: path.join(SHOTS, '03-mapa-de-pasos.png') });
    await page.getByRole('button', { name: 'Volver arriba' }).click();

    await page.getByLabel('Tipo de planta').selectOption('BESS');
    await expect.poll(() => status.locator('tbody tr').count()).toBe(2);
    await page.getByLabel('Tipo de planta').selectOption('');
    await expect.poll(() => status.locator('tbody tr').count()).toBe(4);

    // Impreso, los signos del mapa y el aviso de las ilegibles se explican; la ayuda de clic sobra.
    await page.emulateMedia({ media: 'print' });
    expect(await panel.getByText(/compuerta lista · número = % hecho/).isVisible()).toBe(true);
    expect(await panel.getByText('No entran en las cifras').isVisible()).toBe(true);
    expect(await panel.getByText('Un clic en la planta abre su ficha').isVisible()).toBe(false);
    await page.emulateMedia({ media: 'screen' });

    const out = sandbox.make('plantas-pdf');
    const pdf = path.join(out, 'plantas.pdf');
    await savePdf(session, pdf);
    const bytes = readFileSync(pdf);
    expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    const boxes = [
      ...bytes.toString('latin1').matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g),
    ];
    // Conjunto más una sección por planta (4), todas en A4 horizontal.
    expect(boxes.length).toBeGreaterThanOrEqual(6);
    for (const box of boxes) expect(Number(box[1])).toBeGreaterThan(Number(box[2]));
    const keep = process.env.PULSE_PDF_KEEP;
    if (keep !== undefined && keep !== '') copyFileSync(pdf, path.join(keep, 'plantas.pdf'));

    // CR-12: abrir el reporte y guardar el PDF no modifica ningún archivo de la carpeta.
    expect(snapshot(team)).toEqual(before);

    await status.getByRole('button', { name: 'Solar Ejemplo Norte' }).click();
    await page.locator('#panel-proyecto').waitFor({ state: 'visible' });
    expect(await page.getByRole('region', { name: 'Levantamiento de la planta' }).isVisible()).toBe(true);
    await closeGracefully(session);
  });
});
