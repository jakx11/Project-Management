import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { scadaProject } from '../src/modules/pmo/ui/test-fixtures';
import { closeGracefully, go, launch, pulse, Sandbox, seedScada, SCADA_ID } from './harness';

// Capturas de Clasificación a 1440, 768 y 375 px para el bloque 8 (fila única de impactos). La etiqueta
// `PULSE_SHOTS_LABEL` («antes» o «despues») va en el nombre del archivo. Salida: `PULSE_SHOTS_DIR`.

const outDir = process.env.PULSE_SHOTS_DIR ?? '';
const label = process.env.PULSE_SHOTS_LABEL ?? 'despues';
const sandbox = new Sandbox();
afterAll(() => sandbox.cleanup());

describe('capturas del bloque 8', () => {
  it('Clasificación a tres anchos', async () => {
    expect(outDir, 'falta PULSE_SHOTS_DIR').not.toBe('');
    mkdirSync(outDir, { recursive: true });
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    const { page } = session;
    try {
      // Sin calificar (antes de hacer clic): proyecto nuevo con solo los datos generales.
      await seedScada(page);
      await pulse(page, 'projects.create', 'P-015', {
        ...scadaProject().general,
        name: 'Proyecto nuevo sin calificar',
      });
      await page.reload();
      for (const width of [1440, 768, 375]) {
        await page.setViewportSize({ width, height: 900 });
        await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(width);
        await go(page, '#/p/P-015/clasificacion');
        await page.getByRole('heading', { name: 'Factores' }).waitFor();
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        await page.screenshot({
          path: path.join(outDir, `clasificacion-${String(width)}-${label}.png`),
          fullPage: true,
        });
      }
      if (label === 'despues') {
        // El mensaje de guardado, a la vista junto al botón Guardar de Datos generales.
        await page.setViewportSize({ width: 1440, height: 800 });
        await go(page, `#/p/${SCADA_ID}/datos`);
        await page.getByLabel('Nombre del proyecto').fill('Modernización SCADA Planta Umaña (editado)');
        const save = page.getByRole('button', { name: 'Guardar datos generales' });
        await save.scrollIntoViewIfNeeded();
        await save.click();
        await page.getByText('Guardado exitosamente').waitFor({ state: 'visible' });
        await page.screenshot({ path: path.join(outDir, 'datos-guardado-1440-despues.png') });
      }
    } finally {
      await closeGracefully(session);
    }
  });
});
