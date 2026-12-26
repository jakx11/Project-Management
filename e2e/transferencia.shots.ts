import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { Page } from 'playwright-core';
import { newTransfer } from '../src/modules/pmo/transfer/template';
import { contract, punch } from '../src/modules/pmo/transfer/test-fixtures';
import { closeGracefully, go, launch, pulse, Sandbox, seedScada, SCADA_ID } from './harness';

// T447 · capturas fechadas de cada pantalla nueva de pmo-transferencia-cierre, por ancho (1440, 768 y 375 px), para
// compararlas con el boceto aprobado. Salida: `PULSE_TRANSFER_DIR` (por omisión, la carpeta de pantallas de la
// spec); el nombre lleva la fecha: `app-AAAA-MM-DD-<pantalla>-<ancho>.png`.
//   PULSE_SHOTS_DIR=x npx vitest run --config vitest.e2e.config.mts e2e/transferencia.shots.ts

const outDir =
  process.env.PULSE_TRANSFER_DIR ?? '02-DOCS/wiki/sdd/progress/img/pmo-transferencia-cierre-pantallas';
const day = process.env.PULSE_TRANSFER_DATE ?? new Date().toISOString().slice(0, 10);
const widths = [1440, 768, 375] as const;
const sandbox = new Sandbox();
afterAll(() => sandbox.cleanup());

const settle = async (page: Page): Promise<void> => {
  await page.locator('main.canvas:not([aria-busy="true"]) h1').first().waitFor({ state: 'visible' });
  await page.locator('main.canvas [aria-busy="true"]').first().waitFor({ state: 'detached' });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
};

describe('capturas: transferencia y cierre (T447)', () => {
  it('captura cada pantalla nueva a 1440, 768 y 375 px', async () => {
    mkdirSync(outDir, { recursive: true });
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    const { page } = session;
    try {
      await seedScada(page);
      const t = newTransfer();
      const data = {
        ...t,
        delivery: {
          ...t.delivery,
          modality: 'Parcial' as const,
          system: 'Sistema de monitoreo',
          goLive: '2027-03-15',
        },
        points: t.points.map((p, i) =>
          i < 30 ? { ...p, status: 'cumplido' as const, date: '2027-02-20' } : p,
        ),
        punchList: [
          punch({ itemId: 'P-01', severity: 'Alta', description: 'Ajustar alarmas de la subestación' }),
          punch({ itemId: 'P-02', severity: 'Media', description: 'Completar el manual de operación' }),
        ],
        contracts: [
          contract({ contractId: 'C-01', type: 'Soporte y mantenimiento', end: '2027-04-10' }),
          contract({ contractId: 'C-02', type: 'Garantía de equipos', end: '2026-11-30' }),
        ],
        counters: { ...t.counters, punch: 3, contract: 3 },
      };
      const saved = await pulse<{ ok: boolean }>(page, 'projects.update', SCADA_ID, 'transfer', data);
      expect(saved.ok).toBe(true);
      await page.reload();

      const shoot = async (name: string, width: number): Promise<void> => {
        await page.setViewportSize({ width, height: 900 });
        await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(width);
        await page.screenshot({
          path: path.join(outDir, `app-${day}-${name}-${String(width)}.png`),
          fullPage: true,
        });
      };
      const views = [
        ['resumen', 'Resumen'],
        ['entrega', 'Entrega'],
        ['paquete', 'Verificación'],
        ['pendientes', 'Pendientes'],
        ['contratos', 'Contratos y servicios'],
        ['cierre', 'Cierre y firmas'],
      ] as const;
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        await go(page, `#/p/${SCADA_ID}/transferencia`);
        await settle(page);
        for (const [name, label] of views) {
          await page
            .getByRole('group', { name: 'Vista de la transferencia' })
            .getByRole('button', { name: label, exact: true })
            .click();
          await shoot(`tab-${name}`, width);
        }
        await go(page, '#/portafolio');
        await page.getByRole('tablist', { name: 'Secciones del Tablero' }).waitFor({ state: 'visible' });
        await page.getByRole('tab', { name: /^Portafolio/ }).click();
        const panel = page.getByRole('region', { name: 'Transferencia y cierre por proyecto' });
        await panel.waitFor({ state: 'visible' });
        await shoot('tablero-panel', width);
        await page.getByRole('tab', { name: /^Proyecto/ }).click();
        await page.locator('#f-proj').selectOption(SCADA_ID);
        await page.locator('section[aria-labelledby="prj-h-transferencia"]').waitFor({ state: 'visible' });
        await shoot('tablero-ficha', width);
      }
    } finally {
      await closeGracefully(session);
    }
  });
});
