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

  it('descarga de la página justo tras teclear (sin esperar los 400 ms): el texto se vacía en pagehide y reaparece (T033)', async () => {
    const userData = sandbox.make('perfil-cierre');
    const teamFolder = sandbox.make('equipo-cierre');
    const first = await launch({ userData, teamFolder });
    try {
      await seedScada(first.page);
      await go(first.page, `#/p/${SCADA_ID}/datos`);
      await first.page.getByLabel('Nombre del proyecto').waitFor();
      // Teclear y descargar la página en el mismo turno: la espera de 400 ms no llega a vencer, así que
      // lo único que puede guardar el texto es el vaciado de `pagehide`. (Con window.close() el mensaje del
      // IPC no llega al proceso principal: ver informe de T033.)
      await first.page.evaluate(() => {
        const field = [...document.querySelectorAll<HTMLInputElement>('input')].find(
          (el) => document.querySelector(`label[for="${el.id}"]`)?.textContent === 'Nombre del proyecto',
        );
        if (!field) throw new Error('Sin campo Nombre del proyecto');
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
        set?.call(field, 'Cierre inmediato e2e');
        field.dispatchEvent(new Event('input', { bubbles: true }));
        setTimeout(() => window.location.reload(), 0);
      });
      await first.page.waitForLoadState('load');
      await first.page.getByLabel('Nombre del proyecto').waitFor();
      await expect
        .poll(() => first.page.getByLabel('Nombre del proyecto').inputValue())
        .toBe('Cierre inmediato e2e');
    } finally {
      await closeGracefully(first);
    }
  });
});
