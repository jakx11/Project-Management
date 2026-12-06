import { afterEach, describe, expect, it } from 'vitest';
import type { Page } from 'playwright-core';
import {
  closeGracefully,
  go,
  launch,
  pulse,
  Sandbox,
  seedScada,
  SCADA_ID,
  waitForFirstScreen,
} from './harness';

// Fase A con la app Electron real: lista de verificación de Complejidad tecnológica. Marcar casillas, ver el puntaje,
// guardar, forzar el valor, volver a automático y recargar (lo guardado sobrevive al reinicio de la página).

const sandbox = new Sandbox();
afterEach(() => sandbox.cleanup());

const GROUP = 'Lista de verificación · Complejidad tecnológica';
const box = (page: Page) => page.getByRole('group', { name: GROUP });
const item = (page: Page, name: string) => box(page).getByRole('checkbox', { name: new RegExp(`^${name}`) });
const counter = (page: Page) => box(page).locator('.tech-count');
const level = (page: Page) => page.locator('aside .lead').first();
const save = (page: Page) => page.getByRole('button', { name: 'Guardar clasificación' });

async function reopen(page: Page): Promise<void> {
  await page.reload();
  await waitForFirstScreen(page);
  await go(page, `#/p/${SCADA_ID}/clasificacion`);
  await box(page).waitFor({ state: 'visible' });
}

describe('e2e: Complejidad tecnológica por lista de verificación (fase A)', () => {
  it('marcar casillas cambia el puntaje y se guarda; sobrevive a recargar', async () => {
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    const { page } = session;
    try {
      await seedScada(page);
      await page.setViewportSize({ width: 1440, height: 900 });
      await go(page, `#/p/${SCADA_ID}/clasificacion`);
      await box(page).waitFor({ state: 'visible' });
      expect(await counter(page).textContent()).toBe('3 de 6 · puntaje 4');

      await item(page, 'Tecnología nueva').click();
      await item(page, 'Migración o corte').click();
      expect(await counter(page).textContent()).toBe('5 de 6 · puntaje 5');
      expect(await item(page, 'Migración o corte').getAttribute('aria-checked')).toBe('true');

      await save(page).scrollIntoViewIfNeeded();
      await save(page).click();
      await page.getByText('Guardado exitosamente').waitFor({ state: 'visible' });

      await reopen(page);
      expect(await counter(page).textContent()).toBe('5 de 6 · puntaje 5');
      expect(await item(page, 'Tecnología nueva').getAttribute('aria-checked')).toBe('true');
      expect(await item(page, 'Arquitectura o proveedor').getAttribute('aria-checked')).toBe('false');
    } finally {
      await closeGracefully(session);
    }
  });

  it('forzar un valor a mano, guardarlo, recargar y volver a automático conserva la lista', async () => {
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    const { page } = session;
    try {
      await seedScada(page);
      await page.setViewportSize({ width: 1440, height: 900 });
      await go(page, `#/p/${SCADA_ID}/clasificacion`);
      await box(page).waitFor({ state: 'visible' });

      await box(page).getByRole('button', { name: 'Forzar valor' }).click();
      await page.getByText('Forzado a mano', { exact: true }).waitFor({ state: 'visible' });
      const manual = page.getByRole('radiogroup', { name: 'Complejidad tecnológica' });
      // Se precarga el puntaje de ahora (4).
      expect(await manual.getByRole('radio', { name: '4', exact: true }).getAttribute('aria-checked')).toBe(
        'true',
      );
      await manual.getByRole('radio', { name: '2', exact: true }).click();
      await save(page).scrollIntoViewIfNeeded();
      await save(page).click();
      await page.getByText('Guardado exitosamente').waitFor({ state: 'visible' });

      await reopen(page);
      expect(await page.getByText('Forzado a mano', { exact: true }).count()).toBe(1);
      expect(
        await page
          .getByRole('radiogroup', { name: 'Complejidad tecnológica' })
          .getByRole('radio', { name: '2', exact: true })
          .getAttribute('aria-checked'),
      ).toBe('true');
      expect(await box(page).textContent()).toContain('Puntaje forzado a mano.');

      await box(page).getByRole('button', { name: 'Volver a automático' }).click();
      expect(await counter(page).textContent()).toBe('3 de 6 · puntaje 4');
      await save(page).scrollIntoViewIfNeeded();
      await save(page).click();
      await page.getByText('Guardado exitosamente').waitFor({ state: 'visible' });
      await reopen(page);
      expect(await counter(page).textContent()).toBe('3 de 6 · puntaje 4');
      expect(await item(page, 'Integraciones').getAttribute('aria-checked')).toBe('true');
    } finally {
      await closeGracefully(session);
    }
  });

  it('reiniciar la lista deja el proyecto sin clasificar y «Ninguno aplica» lo clasifica con puntaje 1', async () => {
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    const { page } = session;
    try {
      await seedScada(page);
      await page.setViewportSize({ width: 1440, height: 900 });
      await go(page, `#/p/${SCADA_ID}/clasificacion`);
      await box(page).waitFor({ state: 'visible' });

      await box(page).getByRole('button', { name: 'Reiniciar lista' }).click();
      expect(await counter(page).textContent()).toBe('sin evaluar');
      expect(await level(page).textContent()).toBe('Sin clasificar');
      await box(page).getByRole('button', { name: 'Ninguno aplica (puntaje 1)' }).click();
      expect(await counter(page).textContent()).toBe('0 de 6 · puntaje 1');
      expect(await level(page).textContent()).not.toBe('Sin clasificar');
    } finally {
      await closeGracefully(session);
    }
  });

  it('un proyecto de antes (valor manual, sin lista) abre «Forzado a mano» y conserva su nivel', async () => {
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    const { page } = session;
    try {
      await seedScada(page);
      // Como quedó guardado antes de la lista: valor manual 3, sin lista, forzado (lo que hace la migración).
      const before = await pulse<{ ok: true; value: { classification: Record<string, unknown> } }>(
        page,
        'projects.get',
        SCADA_ID,
      );
      const c = before.value.classification as { factors: Record<string, number> };
      const legacy = {
        ...c,
        factors: { ...c.factors, techComplexity: 3 },
        techChecklist: null,
        techForced: true,
      };
      await pulse(page, 'projects.update', SCADA_ID, 'classification', legacy);
      await go(page, `#/p/${SCADA_ID}/clasificacion`);
      await page.reload();
      await waitForFirstScreen(page);
      await go(page, `#/p/${SCADA_ID}/clasificacion`);
      await box(page).waitFor({ state: 'visible' });
      expect(await page.getByText('Forzado a mano', { exact: true }).count()).toBe(1);
      expect(
        await page
          .getByRole('radiogroup', { name: 'Complejidad tecnológica' })
          .getByRole('radio', { name: '3', exact: true })
          .getAttribute('aria-checked'),
      ).toBe('true');
    } finally {
      await closeGracefully(session);
    }
  });
});
