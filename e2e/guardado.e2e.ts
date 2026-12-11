import { existsSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { Locator, Page } from 'playwright-core';
import { scadaProject } from '../src/modules/pmo/ui/test-fixtures';
import { closeGracefully, go, launch, pulse, Sandbox, seedScada, SCADA_ID, type Session } from './harness';

// Bloque 8 con la app Electron real: lo que la persona ve de verdad. Las pruebas de componente no bastan porque el
// aviso de guardado existía en el DOM pero quedaba arriba del panel, fuera de pantalla, al pulsar «Guardar».

const sandbox = new Sandbox();
afterEach(() => sandbox.cleanup());

const SAVED = 'Guardado exitosamente';

/** Espera a que el elemento esté visible (como `toBeVisible` de Playwright, que Vitest no trae). */
const shown = (target: Locator): Promise<void> => target.waitFor({ state: 'visible', timeout: 5000 });

/** Comprueba que no hay ningún elemento así en la página (tras dejar pasar un momento al repintado). */
const absent = (target: Locator): Promise<void> =>
  expect.poll(() => target.count(), { timeout: 3000 }).toBe(0);

/** El elemento está dentro del área visible de la ventana (no solo presente en el DOM). */
async function expectInViewport(page: Page, target: Locator): Promise<void> {
  await shown(target);
  const inside = await target.evaluate((el) => {
    const box = el.getBoundingClientRect();
    return (
      box.top >= 0 && box.bottom <= window.innerHeight && box.left >= 0 && box.right <= window.innerWidth
    );
  });
  expect(inside, 'el mensaje debe verse en pantalla sin desplazarse').toBe(true);
  void page;
}

async function openProject(session: Session, tab: string): Promise<void> {
  await seedScada(session.page);
  await go(session.page, `#/p/${SCADA_ID}/${tab}`);
}

describe('e2e: mensaje de guardado en la app real (bloque 8)', () => {
  it('Datos generales: «Guardado exitosamente» a la vista junto a Guardar, y se va al editar', async () => {
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    const { page } = session;
    try {
      await openProject(session, 'datos');
      await page.setViewportSize({ width: 1440, height: 800 });
      await page.getByLabel('Nombre del proyecto').fill('Modernización SCADA (e2e)');
      const save = page.getByRole('button', { name: 'Guardar datos generales' });
      // La persona baja hasta el botón, como en la app: ahí tiene que ver el mensaje.
      await save.scrollIntoViewIfNeeded();
      await save.click();
      const message = page.getByText(SAVED);
      await expectInViewport(page, message);
      expect(await message.evaluate((el) => el.closest('[role="status"]') !== null)).toBe(true);
      await absent(page.getByText('Sin cambios.'));
      // Sigue ahí aunque pase el tiempo (el repintado tras guardar no lo borra).
      await page.waitForTimeout(1500);
      await expectInViewport(page, message);
      // Volver a editar lo quita.
      await page.getByLabel('Nombre del proyecto').fill('Modernización SCADA (e2e) 2');
      await absent(message);
    } finally {
      await closeGracefully(session);
    }
  });

  it('Clasificación, Puntos de Control y las listas (Hitos, RAID) muestran el guardado', async () => {
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    const { page } = session;
    try {
      await openProject(session, 'clasificacion');
      await page.setViewportSize({ width: 1440, height: 800 });

      // Clasificación
      await page
        .getByRole('radiogroup', { name: 'Dependencias' })
        .getByRole('radio', { name: '5', exact: true })
        .click();
      const saveClass = page.getByRole('button', { name: 'Guardar clasificación' });
      await saveClass.scrollIntoViewIfNeeded();
      await saveClass.click();
      await expectInViewport(page, page.getByText(SAVED));

      // Puntos de Control
      await go(page, `#/p/${SCADA_ID}/pc`);
      await page.getByLabel('PC3 · Observaciones').fill('Nota e2e');
      const savePc = page.getByRole('button', { name: 'Guardar Puntos de Control' });
      await savePc.scrollIntoViewIfNeeded();
      await savePc.click();
      await expectInViewport(page, page.getByText(SAVED));

      // Una fila de la lista (los hitos ya no se capturan: D-6, son de solo lectura)
      for (const tab of ['raid']) {
        await go(page, `#/p/${SCADA_ID}/${tab}`);
        await page.locator('table.data button.rowlink').first().click();
        await page
          .getByRole('dialog')
          .getByRole('button', { name: /^Guardar / })
          .click();
        await expectInViewport(page, page.getByText(SAVED));
      }
    } finally {
      await closeGracefully(session);
    }
  });

  it('Pruebas y Beneficios: tras guardar una fila nueva se ve el mensaje', async () => {
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    const { page } = session;
    try {
      await openProject(session, 'pruebas');
      await page.getByRole('button', { name: 'Agregar prueba' }).click();
      await page.getByRole('dialog').getByLabel('Prueba').fill('Lazo de señales');
      await page
        .getByRole('dialog')
        .getByRole('button', { name: /^Guardar / })
        .click();
      await expectInViewport(page, page.getByText(SAVED));

      await go(page, `#/p/${SCADA_ID}/beneficios`);
      await page.getByRole('button', { name: 'Agregar beneficio' }).first().click();
      await page.getByRole('dialog').getByRole('textbox', { name: 'Beneficio' }).fill('Ahorro anual');
      await page
        .getByRole('dialog')
        .getByRole('button', { name: /^Guardar / })
        .click();
      await expectInViewport(page, page.getByText(SAVED));
    } finally {
      await closeGracefully(session);
    }
  });

  it('RAID: la sección se titula «RAID (Risk, Assumption, Issue, Dependency)»', async () => {
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    try {
      await openProject(session, 'raid');
      await shown(
        session.page.getByRole('heading', { level: 2, name: 'RAID (Risk, Assumption, Issue, Dependency)' }),
      );
    } finally {
      await closeGracefully(session);
    }
  });
});

describe('e2e: exportar a Excel en la app real (bloque 8)', () => {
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
    session.app.evaluate(() => (globalThis as { __saveOptions?: { defaultPath?: string }[] }).__saveOptions);

  it('exportar muestra «Proyecto exportado exitosamente» a la vista y el diálogo abre en la carpeta del equipo con su subcarpeta', async () => {
    const teamFolder = sandbox.make('equipo');
    const outDir = sandbox.make('salida');
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder });
    const { page } = session;
    try {
      await openProject(session, 'resumen');
      // La subcarpeta propia existe en disco al publicar el proyecto en ella.
      await pulse(page, 'setup.setSubfolder', 'ana');
      await pulse(page, 'projects.update', SCADA_ID, 'general', scadaProject().general);
      const target = path.join(outDir, 'P-014 e2e.xlsx');
      await fakeSaveDialog(session, target);
      await page.getByRole('button', { name: 'Exportar a Excel' }).click();
      const message = page.getByText('Proyecto exportado exitosamente');
      await expectInViewport(page, message);
      expect(await message.evaluate((el) => el.closest('[role="status"]') !== null)).toBe(true);
      expect(existsSync(target)).toBe(true);

      const options = await savedOptions(session);
      expect(options).toHaveLength(1);
      const start = path.dirname(options?.[0]?.defaultPath ?? '');
      expect(path.basename(options?.[0]?.defaultPath ?? '')).toBe('P-014.xlsx');
      expect(start).toBe(path.join(teamFolder, 'ana'));
    } finally {
      await closeGracefully(session);
    }
  });

  it('cancelar el diálogo no muestra ni éxito ni error', async () => {
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    const { page } = session;
    try {
      await openProject(session, 'resumen');
      await fakeSaveDialog(session, null);
      await page.getByRole('button', { name: 'Exportar a Excel' }).click();
      await expect.poll(() => page.getByRole('button', { name: 'Exportar a Excel' }).isEnabled()).toBe(true);
      await absent(page.getByText('Proyecto exportado exitosamente'));
      await absent(page.getByText('No se pudo exportar el proyecto'));
    } finally {
      await closeGracefully(session);
    }
  });

  it('si no se puede escribir el archivo, dice con claridad que no se exportó', async () => {
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    const { page } = session;
    try {
      await openProject(session, 'resumen');
      // Una ruta cuya carpeta no existe: el exportador no puede crear el archivo.
      await fakeSaveDialog(session, path.join(sandbox.make('salida'), 'no-existe', 'P-014.xlsx'));
      await page.getByRole('button', { name: 'Exportar a Excel' }).click();
      const alert = page.getByRole('alert').filter({ hasText: 'No se pudo exportar el proyecto' });
      await expectInViewport(page, alert);
      await absent(page.getByText('Proyecto exportado exitosamente'));
    } finally {
      await closeGracefully(session);
    }
  });
});

describe('e2e: calificación 1-5 en una sola fila (bloque 8)', () => {
  /** Posición vertical de los cinco botones de cada grupo 1-5 de la pantalla: dentro de un grupo, todos igual. */
  const rowsOfRateGroups = (page: Page) =>
    page.evaluate(() =>
      [...document.querySelectorAll('.rate')].map((group) => ({
        name: group.getAttribute('aria-label') ?? '',
        unrated: group.classList.contains('unrated'),
        tops: [...group.querySelectorAll('button')].map((b) => Math.round(b.getBoundingClientRect().top)),
        height: Math.round(group.getBoundingClientRect().height),
      })),
    );

  it.each([1440, 768])(
    'sin calificar, los cinco botones de cada factor y ancla comparten fila a %i px',
    async (width) => {
      const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
      const { page } = session;
      try {
        await seedScada(page);
        // Un proyecto sin calificar (antes de hacer clic en ningún número).
        await pulse(page, 'projects.create', 'P-015', {
          ...scadaProject().general,
          name: 'Sin calificar',
        });
        await page.setViewportSize({ width, height: 900 });
        await go(page, '#/p/P-015/clasificacion');
        await page.getByRole('heading', { name: 'Factores' }).waitFor();
        const groups = await rowsOfRateGroups(page);
        // 7 factores calificados a mano (Complejidad tecnológica ahora sale de la lista) + 4 anclas.
        expect(groups).toHaveLength(11);
        for (const g of groups) {
          expect(g.unrated, g.name).toBe(true);
          expect(g.tops, `${g.name} a ${String(width)} px: botones en una sola fila`).toEqual(
            Array(5).fill(g.tops[0]),
          );
          // Los botones miden 40 px (boceto de CMI): una fila son 40, dos serían más de 80.
          expect(g.height, `${g.name}: alto de una sola fila`).toBeLessThanOrEqual(44);
        }
      } finally {
        await closeGracefully(session);
      }
    },
  );
});
