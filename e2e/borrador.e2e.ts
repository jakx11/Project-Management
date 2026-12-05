import { afterEach, describe, expect, it } from 'vitest';
import { closeGracefully, go, killHard, launch, Sandbox, seedScada, SCADA_ID } from './harness';

// Recorrido 1 (CA-16): lo escrito en un campo sobrevive a un cierre forzado y reaparece como borrador.

const sandbox = new Sandbox();
afterEach(() => sandbox.cleanup());

describe('e2e: borrador tras cierre forzado (CA-16)', () => {
  it('escribe en Datos generales, mata el proceso y recupera el borrador al relanzar con el mismo perfil', async () => {
    const userData = sandbox.make('perfil');
    const teamFolder = sandbox.make('equipo');
    const first = await launch({ userData, teamFolder });
    await seedScada(first.page);
    await go(first.page, `#/p/${SCADA_ID}/datos`);

    const name = first.page.getByLabel('Nombre del proyecto');
    await name.waitFor();
    await name.fill('SCADA Umaña (borrador e2e)');
    // El borrador se guarda a los 400 ms: se espera el sello en pantalla, no solo a haber tecleado.
    await first.page.getByText(/Borrador guardado \d{2}:\d{2}/).waitFor();
    await killHard(first);

    const second = await launch({ userData, teamFolder });
    try {
      await go(second.page, `#/p/${SCADA_ID}/datos`);
      const again = second.page.getByLabel('Nombre del proyecto');
      await again.waitFor();
      await expect.poll(() => again.inputValue()).toBe('SCADA Umaña (borrador e2e)');
      await second.page
        .getByText('Lo que escribías quedó guardado como borrador y se recuperó.', { exact: false })
        .waitFor();
      // Lo guardado de verdad no cambió: el borrador no es un guardado.
      const saved = await second.page.evaluate(() =>
        window.pulse.projects
          .get('P-014')
          .then((r) => (r as { value: { general: { name: string } } }).value.general.name),
      );
      expect(saved).toBe('Modernización SCADA Planta Umaña');
    } finally {
      await closeGracefully(second);
    }
  });
});
