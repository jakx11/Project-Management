import { afterAll, describe, expect, it } from 'vitest';
import type { Page } from 'playwright-core';
import { expectNoContrastViolationsBothThemes } from './contraste';
import { closeGracefully, go, launch, Sandbox, seedScada, SCADA_ID, waitForFirstScreen } from './harness';

// Fase B (look and feel de CMI): en cada ruta de la app la página no se desborda a lo ancho (375, 768 y 1440 px), hay un
// único h1, el logo está en la cabecera y la barra lateral ocupa todo el alto de la ventana y se queda fija al hacer scroll.

const sandbox = new Sandbox();
afterAll(() => sandbox.cleanup());

const TABS = ['resumen', 'datos', 'clasificacion', 'pc', 'hitos', 'raid', 'pruebas', 'beneficios'] as const;
const ROUTES: readonly string[] = [
  '#/',
  '#/parametros',
  '#/recuperar',
  ...TABS.map((t) => `#/p/${SCADA_ID}/${t}`),
];

// Contraste: portada, Parámetros y las pestañas del proyecto con más píldoras y tablas (axe tarda; las demás repiten estilos).
const CONTRAST_ROUTES: readonly string[] = [
  '#/',
  '#/parametros',
  ...(['resumen', 'datos', 'pc', 'hitos', 'raid'] as const).map((t) => `#/p/${SCADA_ID}/${t}`),
];

const settle = async (page: Page): Promise<void> => {
  await page.locator('main.canvas:not([aria-busy="true"]) h1').first().waitFor({ state: 'visible' });
  await page.locator('main.canvas [aria-busy="true"]').first().waitFor({ state: 'detached' });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
};

/** Los elementos que se salen del ancho de la ventana (para que el fallo diga cuál es). */
const overflowing = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const limit = document.documentElement.clientWidth;
    return [...document.querySelectorAll('body *')]
      .filter((el) => el.getBoundingClientRect().right > limit + 1)
      .filter((el) => !el.closest('.tablewrap, .tabs, [inert]'))
      .slice(0, 5)
      .map(
        (el) =>
          `${el.tagName.toLowerCase()}.${el.className.toString()} → ${String(Math.round(el.getBoundingClientRect().right))}px`,
      );
  });

async function checkRoutes(page: Page, label: string, routes: readonly string[]): Promise<void> {
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(width);
    for (const hash of routes) {
      await go(page, hash);
      await settle(page);
      const where = `${label} ${hash} a ${String(width)} px`;
      const scroll = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(
        scroll.scrollWidth,
        `desborde horizontal en ${where}: ${(await overflowing(page)).join(' | ')}`,
      ).toBeLessThanOrEqual(scroll.clientWidth);
      expect(await page.locator('h1').count(), `h1 en ${where}`).toBe(1);
      expect(
        await page.locator('main.canvas header.top .plate img[alt="SomosCMI"]').count(),
        `logo en ${where}`,
      ).toBe(1);
    }
  }
}

describe('e2e: pantallas del look and feel de CMI', () => {
  it('con proyectos: sin desborde horizontal y un solo h1 en cada ruta, a 375, 768 y 1440 px', async () => {
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    try {
      await seedScada(session.page);
      await checkRoutes(session.page, 'con datos', ROUTES);
    } finally {
      await closeGracefully(session);
    }
  });

  it('contraste real (WCAG 2.2 AA, oscuro y claro) en la portada, Parámetros y cada pestaña del proyecto', async () => {
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: sandbox.make('equipo') });
    try {
      await seedScada(session.page);
      await session.page.setViewportSize({ width: 1440, height: 900 });
      for (const hash of CONTRAST_ROUTES) {
        await go(session.page, hash);
        await settle(session.page);
        await expectNoContrastViolationsBothThemes(session.page, hash);
      }
    } finally {
      await closeGracefully(session);
    }
  }, 300_000);

  it('sin carpeta (primera vez) y con carpeta sin proyectos: lo mismo', async () => {
    const first = await launch({ userData: sandbox.make('perfil-a') });
    try {
      await checkRoutes(first.page, 'primera vez', ['#/', '#/parametros', '#/recuperar']);
    } finally {
      await closeGracefully(first);
    }
    const second = await launch({ userData: sandbox.make('perfil-b'), teamFolder: sandbox.make('equipo-b') });
    try {
      await second.page.evaluate(() => window.pulse.setup.chooseTeamFolder());
      await second.page.reload();
      await waitForFirstScreen(second.page);
      await checkRoutes(second.page, 'sin proyectos', ['#/', '#/parametros', '#/recuperar']);
    } finally {
      await closeGracefully(second);
    }
  });

  it('la barra lateral mide el alto de la ventana y se queda arriba aunque la página haga scroll', async () => {
    const session = await launch({
      userData: sandbox.make('perfil-c'),
      teamFolder: sandbox.make('equipo-c'),
    });
    const { page } = session;
    try {
      await seedScada(page);
      await page.setViewportSize({ width: 1440, height: 700 });
      await expect.poll(() => page.evaluate(() => window.innerHeight)).toBe(700);
      await go(page, `#/p/${SCADA_ID}/clasificacion`);
      await settle(page);
      const measure = (): Promise<{
        aside: { top: number; bottom: number };
        fillsPage: boolean;
        scrolled: number;
      }> =>
        page.evaluate(() => {
          const aside = document.querySelector('aside.sb') as HTMLElement;
          const inner = document.querySelector('.sb-in') as HTMLElement;
          const r = inner.getBoundingClientRect();
          return {
            // `+ 0` normaliza -0 (un top de -0,3 px redondea a -0 y `toEqual` distingue -0 de 0).
            aside: { top: Math.round(r.top) + 0, bottom: Math.round(r.bottom) },
            // La columna de la barra cubre toda la altura del documento (la barra clara no termina a media página).
            fillsPage: aside.offsetHeight >= document.documentElement.scrollHeight - 1,
            scrolled: Math.round(window.scrollY),
          };
        });
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const bottom = await measure();
      expect(bottom.scrolled).toBeGreaterThan(300);
      expect(bottom.aside).toEqual({ top: 0, bottom: 700 });
      expect(bottom.fillsPage).toBe(true);
    } finally {
      await closeGracefully(session);
    }
  });
});
