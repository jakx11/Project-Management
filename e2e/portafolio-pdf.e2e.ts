import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { Page } from 'playwright-core';
import { buildWorkbook, sampleProject } from '../src/modules/pmo/portfolio/test-fixtures';
import { closeGracefully, go, launch, pulse, Sandbox, type Session, savePreview } from './harness';

// T119 (AC14) con la app Electron real: «Imprimir o guardar como PDF» del Tablero. El cuadro nativo de «Guardar como»
// se sustituye igual que en las pruebas de exportar a Excel (`dialog.showSaveDialog`); lo demás es el camino real:
// botón → `portfolio.exportPdf` → `webContents.printToPDF` en el proceso principal → archivo en disco.

const sandbox = new Sandbox();
afterAll(() => sandbox.cleanup());

const PRINT = 'Exportar reporte';

/** Carpeta de ejemplo: dos libros de autores distintos, uno con proyecto cerrado, y un archivo que no se puede leer. */
async function sampleFolder(): Promise<string> {
  const team = sandbox.make('equipo');
  const put = (rel: string, bytes: Uint8Array) => {
    const full = path.join(team, ...rel.split('/'));
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, bytes);
  };
  const closed = sampleProject('P-203');
  closed.general = { ...closed.general, status: 'Cerrado', name: 'Proyecto cerrado de ejemplo' };
  const other = sampleProject('P-301');
  other.general = { ...other.general, projectManager: 'Gerente Dos', name: 'Proyecto del gerente dos' };
  put(
    'ana/PULSE_Ana.xlsx',
    await buildWorkbook({
      layout: 'original',
      author: 'Ana Pérez',
      projects: [sampleProject('P-201'), sampleProject('P-202'), closed],
    }),
  );
  put('marta/P-301.xlsx', await buildWorkbook({ layout: 'app', author: 'Marta Ruiz', projects: [other] }));
  put('pedro/roto.xlsx', await buildWorkbook({ layout: 'broken', projects: [sampleProject('P-900')] }));
  return team;
}

/** Sustituye el diálogo de guardar: anota con qué opciones se abrió y devuelve `filePath` (o cancela). */
async function fakeSaveDialog(session: Session, filePath: string | null): Promise<void> {
  await session.app.evaluate(({ dialog }, chosen) => {
    const calls: unknown[] = [];
    (globalThis as { __saveOptions?: unknown[] }).__saveOptions = calls;
    dialog.showSaveDialog = ((...args: unknown[]) => {
      calls.push(args.at(-1));
      return Promise.resolve(
        chosen === null ? { canceled: true, filePath: '' } : { canceled: false, filePath: chosen },
      );
    }) as typeof dialog.showSaveDialog;
  }, filePath);
}

const savedOptions = (session: Session) =>
  session.app.evaluate(
    () =>
      (globalThis as { __saveOptions?: { defaultPath?: string; filters?: { extensions: string[] }[] }[] })
        .__saveOptions,
  );

/** Abre el Tablero con la carpeta de ejemplo ya leída. */
async function openBoard(session: Session): Promise<Page> {
  const { page } = session;
  await pulse(page, 'setup.chooseTeamFolder');
  await page.reload();
  await go(page, '#/portafolio');
  await page.getByRole('tablist', { name: 'Secciones del Tablero' }).waitFor({ state: 'visible' });
  return page;
}

/** Los `/MediaBox [x0 y0 x1 y1]` de las páginas del PDF (Chromium no comprime los diccionarios de página). */
function mediaBoxes(pdf: Buffer): { width: number; height: number }[] {
  const text = pdf.toString('latin1');
  return [...text.matchAll(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/g)].map((m) => ({
    width: Number(m[3]) - Number(m[1]),
    height: Number(m[4]) - Number(m[2]),
  }));
}

describe('e2e: Imprimir o guardar como PDF del Tablero (T119, AC14)', () => {
  it('con filtros y corte activos genera un PDF no vacío, en horizontal (A4), y pide el nombre del archivo', async () => {
    const team = await sampleFolder();
    const out = sandbox.make('salida');
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: team });
    try {
      const page = await openBoard(session);
      await page.getByLabel('Gerente', { exact: true }).selectOption('Gerente Uno');
      await page.getByLabel('Incluir cerrados').check();
      await page.getByLabel('Fecha de corte').fill('2027-02-15');
      const target = path.join(out, 'tablero.pdf');
      await fakeSaveDialog(session, target);

      // CR-09 (riesgo del sondeo): las páginas se dibujan con la CSP de producción, antes de escribir nada.
      const policy: string[] = [];
      page.on('console', (message) => {
        if (/Content Security Policy|Refused to/i.test(message.text())) policy.push(message.text());
      });
      await page.getByRole('button', { name: PRINT }).click();
      await page.getByRole('button', { name: 'PDF', exact: true }).click();
      const preview = page.getByRole('dialog', { name: 'Vista previa del PDF' });
      await preview.locator('canvas').first().waitFor({ state: 'visible', timeout: 60_000 });
      expect(existsSync(target)).toBe(false);
      expect(await savedOptions(session)).toHaveLength(0);
      expect(await preview.getByRole('alert').count()).toBe(0);
      // Hay tinta: la página no está en blanco.
      const inked = await preview
        .locator('canvas')
        .first()
        .evaluate((canvas: HTMLCanvasElement) => {
          const data = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data;
          return data?.some((v, i) => i % 4 !== 3 && v < 200 && data[i - (i % 4) + 3] === 255) === true;
        });
      expect(inked).toBe(true);
      expect(policy).toEqual([]);
      await savePreview(page);
      await page.getByText('PDF guardado.').waitFor({ state: 'visible', timeout: 30_000 });

      expect(existsSync(target)).toBe(true);
      // Para la verificación visual a mano: `PULSE_PDF_KEEP=<carpeta>` deja una copia del PDF.
      const keep = process.env.PULSE_PDF_KEEP;
      if (keep !== undefined && keep !== '') copyFileSync(target, path.join(keep, 'portafolio.pdf'));
      expect(statSync(target).size).toBeGreaterThan(1000);
      const pdf = readFileSync(target);
      expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
      const boxes = mediaBoxes(pdf);
      expect(boxes.length).toBeGreaterThan(0);
      for (const box of boxes) expect(box.width).toBeGreaterThan(box.height);

      const options = await savedOptions(session);
      expect(options).toHaveLength(1);
      expect(path.basename(options?.[0]?.defaultPath ?? '')).toBe(
        'Reporte ejecutivo (filtrado)-2027-02-15.pdf',
      );
      expect(options?.[0]?.filters?.[0]?.extensions).toEqual(['pdf']);
      // El botón vuelve a estar disponible.
      expect(await page.getByRole('button', { name: PRINT }).getAttribute('aria-disabled')).toBeNull();
    } finally {
      await closeGracefully(session);
    }
  });

  it('imprime también las otras pestañas, cada una en horizontal', async () => {
    const team = await sampleFolder();
    const out = sandbox.make('salida');
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: team });
    try {
      const page = await openBoard(session);
      for (const [name, file] of [
        ['Proyecto', 'proyecto.pdf'],
        ['Datos', 'datos.pdf'],
      ] as const) {
        await page.getByRole('tab', { name: new RegExp(`^${name}`) }).click();
        const target = path.join(out, file);
        await fakeSaveDialog(session, target);
        await page.getByRole('button', { name: PRINT }).click();
        await page.getByRole('button', { name: 'PDF', exact: true }).click();
        await savePreview(page);
        await expect.poll(() => existsSync(target), { timeout: 30_000 }).toBe(true);
        await page.getByText('PDF guardado.').waitFor({ state: 'visible' });
        const boxes = mediaBoxes(readFileSync(target));
        expect(boxes.length).toBeGreaterThan(0);
        for (const box of boxes) expect(box.width).toBeGreaterThan(box.height);
        const keep = process.env.PULSE_PDF_KEEP;
        if (keep !== undefined && keep !== '') copyFileSync(target, path.join(keep, file));
      }
    } finally {
      await closeGracefully(session);
    }
  });

  it('cancelar el cuadro devuelve saved: false, no escribe nada y no muestra ni error ni confirmación', async () => {
    const team = await sampleFolder();
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: team });
    try {
      const page = await openBoard(session);
      await fakeSaveDialog(session, null);
      const request = {
        tab: 'portafolio',
        filters: {
          file: null,
          manager: null,
          projectType: null,
          level: null,
          health: null,
          includeClosed: false,
        },
        cutoff: '2027-02-15',
      };
      const made = await pulse<{ value: { id: string } }>(page, 'portfolio.exportPdf', request);
      expect(await pulse(page, 'pdf.save', { id: made.value.id })).toEqual({
        ok: true,
        value: { saved: false },
      });

      await page.getByRole('button', { name: PRINT }).click();
      await page.getByRole('button', { name: 'PDF', exact: true }).click();
      await savePreview(page);
      await expect.poll(async () => (await savedOptions(session))?.length).toBe(2);
      await page.getByRole('button', { name: 'Cerrar' }).click();
      await expect
        .poll(() => page.getByRole('button', { name: PRINT }).getAttribute('aria-disabled'))
        .toBeNull();
      expect(await page.getByRole('alert').count()).toBe(0);
      expect(await page.getByText('PDF guardado.').count()).toBe(0);
    } finally {
      await closeGracefully(session);
    }
  });

  it('un argumento mal formado se rechaza antes de abrir ningún cuadro', async () => {
    const team = await sampleFolder();
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: team });
    try {
      const page = await openBoard(session);
      await fakeSaveDialog(session, path.join(sandbox.make('salida'), 'x.pdf'));
      const bad = await pulse<{ ok: boolean; code?: string }>(page, 'portfolio.exportPdf', {
        tab: 'otra',
        filters: {},
        cutoff: 'ayer',
      });
      expect(bad).toMatchObject({ ok: false, code: 'InvalidArgs' });
      expect(await savedOptions(session)).toHaveLength(0);
    } finally {
      await closeGracefully(session);
    }
  });

  it('si no se puede escribir el archivo, el aviso es visible, en español y sin la ruta', async () => {
    const team = await sampleFolder();
    const out = sandbox.make('salida');
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: team });
    try {
      const page = await openBoard(session);
      await fakeSaveDialog(session, path.join(out, 'no-existe', 'tablero.pdf'));
      await page.getByRole('button', { name: PRINT }).click();
      await page.getByRole('button', { name: 'PDF', exact: true }).click();
      await savePreview(page);
      const alert = page.getByRole('alert');
      await alert.waitFor({ state: 'visible', timeout: 30_000 });
      const text = (await alert.textContent()) ?? '';
      expect(text).toMatch(/No se pudo guardar el PDF/);
      expect(text).not.toContain('no-existe');
      expect(text).not.toMatch(/ENOENT|[A-Za-z]:\\|\bat \w+ \(/);
    } finally {
      await closeGracefully(session);
    }
  });
});
