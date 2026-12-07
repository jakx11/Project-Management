import { afterEach, describe, expect, it } from 'vitest';
import type { Page } from 'playwright-core';
import { closeGracefully, launch, pulse, Sandbox } from './harness';

// Recorrido 2 (CA-30): el tema es oscuro la primera vez, se puede cambiar y se recuerda al relanzar.

const sandbox = new Sandbox();
afterEach(() => sandbox.cleanup());

const themeOf = (page: Page): Promise<string | undefined> =>
  page.evaluate(() => document.documentElement.dataset.theme);

describe('e2e: tema persistente (CA-30)', () => {
  it('arranca oscuro, cambia a claro y sigue claro tras cerrar y abrir con el mismo perfil', async () => {
    const userData = sandbox.make('perfil');
    const first = await launch({ userData });
    try {
      expect(await themeOf(first.page)).toBe('dark');
      await first.page.getByRole('button', { name: 'Cambiar a fondo claro' }).click();
      await expect.poll(() => themeOf(first.page)).toBe('light');
      // La preferencia llegó a la base (no solo a la pantalla).
      await expect
        .poll(
          async () => (await pulse<{ value: { theme: string } }>(first.page, 'setup.getState')).value.theme,
        )
        .toBe('light');
    } finally {
      await closeGracefully(first);
    }

    const second = await launch({ userData });
    try {
      expect(await themeOf(second.page)).toBe('light');
      await second.page.getByRole('button', { name: 'Cambiar a fondo oscuro' }).waitFor();
    } finally {
      await closeGracefully(second);
    }
  });
});
