import { afterEach, describe, expect, it } from 'vitest';
import type { Page } from 'playwright-core';
import { closeGracefully, launch, pulse, Sandbox, type Session } from './harness';

// Look and feel de CMI en la app real (fase B, parte 1): el botón de panel esconde y muestra la barra lateral, el
// estado se recuerda por persona, y el logo y la fuente Archivo cargan sin ninguna petición de red.

const sandbox = new Sandbox();
afterEach(() => sandbox.cleanup());

const NO_NETWORK = [
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost',
  '--proxy-server=http://127.0.0.1:9',
];
const isLocal = (url: string): boolean => /^(file|data|blob|devtools|chrome-extension):/i.test(url);

async function resize(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.waitForFunction((w) => window.innerWidth === w, width);
}

const canvasWidth = (page: Page): Promise<number> =>
  page.evaluate(() => (document.querySelector('main.canvas') as HTMLElement).getBoundingClientRect().width);

const sidebar = (page: Page) => page.locator('aside.sb');
const headerToggle = (page: Page) => page.locator('[data-sidebar-toggle="header"]');
const sideToggle = (page: Page) => page.locator('[data-sidebar-toggle="side"]');
const activeToggle = (page: Page): Promise<string | null> =>
  page.evaluate(() => document.activeElement?.getAttribute('data-sidebar-toggle') ?? null);

async function expectHidden(page: Page): Promise<void> {
  await expect.poll(() => sidebar(page).getAttribute('inert')).not.toBeNull();
  // La transición dura 200 ms; al terminar, la barra deja de existir para el teclado y el lector de pantalla.
  await expect.poll(() => sidebar(page).evaluate((el) => getComputedStyle(el).visibility)).toBe('hidden');
}

describe('e2e: barra lateral con botón para esconderla', () => {
  it('el botón esconde y muestra la barra: aria-expanded, foco, sin foco dentro de la barra escondida y el lienzo ocupa el ancho', async () => {
    const session = await launch({ userData: sandbox.make('perfil') });
    const { page } = session;
    try {
      await resize(page, 1440);
      const hide = sideToggle(page);
      expect(await hide.getAttribute('aria-label')).toBe('Esconder barra lateral');
      expect(await hide.getAttribute('aria-expanded')).toBe('true');
      expect(await hide.getAttribute('aria-controls')).toBe(await sidebar(page).getAttribute('id'));
      const withBar = await canvasWidth(page);

      await hide.click();
      await expectHidden(page);
      expect(await headerToggle(page).getAttribute('aria-expanded')).toBe('false');
      expect(await headerToggle(page).getAttribute('aria-label')).toBe('Mostrar barra lateral');
      expect(await activeToggle(page)).toBe('header');
      await expect.poll(() => canvasWidth(page)).toBeGreaterThan(withBar + 200);

      // Recorrer toda la página con Tab: el foco nunca entra en la barra escondida.
      for (let i = 0; i < 14; i++) {
        await page.keyboard.press('Tab');
        const inside = await page.evaluate(() => document.activeElement?.closest('aside.sb') !== null);
        expect(inside, `Tab ${String(i + 1)}: el foco entró en la barra escondida`).toBe(false);
      }

      await headerToggle(page).click();
      await expect.poll(() => sidebar(page).getAttribute('inert')).toBeNull();
      expect(await sideToggle(page).getAttribute('aria-expanded')).toBe('true');
      expect(await activeToggle(page)).toBe('side');
      await expect.poll(() => canvasWidth(page)).toBeLessThan(withBar + 2);
      await expect.poll(() => canvasWidth(page)).toBeGreaterThan(withBar - 2);
    } finally {
      await closeGracefully(session);
    }
  });

  it('en ≤ 1100 px el botón de panel no aplica: queda la barra superior con «Menú»', async () => {
    const session = await launch({ userData: sandbox.make('perfil') });
    const { page } = session;
    try {
      await resize(page, 768);
      expect(await sideToggle(page).isVisible()).toBe(false);
      await expect(page.getByRole('button', { name: 'Menú' }).isVisible()).resolves.toBe(true);
      await page.getByRole('button', { name: 'Menú' }).click();
      await page.getByRole('link', { name: 'Parámetros del equipo' }).waitFor({ state: 'visible' });
      // Aunque el estado guardado sea «escondida», en tableta la barra superior sigue usable.
      await pulse(page, 'setup.setSidebar', true);
      await page.reload();
      await page.locator('aside.sb').waitFor();
      expect(await page.getByRole('button', { name: 'Menú' }).isVisible()).toBe(true);
      expect(await sidebar(page).getAttribute('inert')).toBeNull();
    } finally {
      await closeGracefully(session);
    }
  });

  it('el estado persiste al reabrir con el mismo perfil (y la preferencia llegó a la base)', async () => {
    const userData = sandbox.make('perfil');
    const first = await launch({ userData });
    try {
      await resize(first.page, 1440);
      await sideToggle(first.page).click();
      await expectHidden(first.page);
      await expect
        .poll(
          async () =>
            (await pulse<{ value: { sidebarCollapsed: boolean } }>(first.page, 'setup.getState')).value
              .sidebarCollapsed,
        )
        .toBe(true);
    } finally {
      await closeGracefully(first);
    }

    const second: Session = await launch({ userData });
    try {
      await resize(second.page, 1440);
      await expectHidden(second.page);
      expect(await headerToggle(second.page).getAttribute('aria-expanded')).toBe('false');
      await headerToggle(second.page).click();
      await expect.poll(() => sidebar(second.page).getAttribute('inert')).toBeNull();
    } finally {
      await closeGracefully(second);
    }

    const third = await launch({ userData });
    try {
      await resize(third.page, 1440);
      expect(await sideToggle(third.page).getAttribute('aria-expanded')).toBe('true');
      expect(await sidebar(third.page).getAttribute('inert')).toBeNull();
    } finally {
      await closeGracefully(third);
    }
  });
});

describe('e2e: logo y fuente Archivo sin red', () => {
  it('con la red cortada el logo y Archivo (600 y 700) cargan desde el paquete, sin peticiones fuera ni errores de CSP', async () => {
    const session = await launch({ userData: sandbox.make('perfil'), args: NO_NETWORK });
    const { page } = session;
    const requested: string[] = [];
    const problems: string[] = [];
    page.on('request', (request) => requested.push(request.url()));
    page.on('requestfailed', (request) => problems.push(`requestfailed: ${request.url()}`));
    page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning')
        problems.push(`console ${message.type()}: ${message.text()}`);
    });
    try {
      await page.reload();
      await page.locator('aside.sb').waitFor();
      await page.locator('main.canvas:not([aria-busy="true"]) h1').first().waitFor({ state: 'visible' });

      const logo = await page.evaluate(async () => {
        const img = document.querySelector<HTMLImageElement>('.plate img');
        if (img === null) return { found: false, naturalWidth: 0, complete: false, alt: '' };
        await img.decode().catch(() => undefined);
        return { found: true, naturalWidth: img.naturalWidth, complete: img.complete, alt: img.alt };
      });
      expect(logo).toMatchObject({ found: true, complete: true, alt: 'SomosCMI' });
      expect(logo.naturalWidth).toBeGreaterThan(0);

      const fonts = await page.evaluate(async () => {
        await Promise.all([
          document.fonts.load('600 18px Archivo'),
          document.fonts.load('700 30px Archivo'),
          document.fonts.load('400 15px "IBM Plex Sans"'),
        ]);
        const loaded = [...document.fonts]
          .filter((f) => f.status === 'loaded')
          .map((f) => `${f.family.replace(/"/g, '')} ${f.weight}`);
        const h1 = document.querySelector('main.canvas h1');
        return {
          loaded,
          h1Family: h1 === null ? '' : getComputedStyle(h1).fontFamily,
          archivo700: document.fonts.check('700 30px Archivo'),
        };
      });
      expect(fonts.loaded).toEqual(expect.arrayContaining(['Archivo 600', 'Archivo 700']));
      expect(fonts.archivo700).toBe(true);
      expect(fonts.h1Family).toMatch(/^"?Archivo"?,/);

      const resources = await page.evaluate(() =>
        performance.getEntriesByType('resource').map((e) => e.name),
      );
      // Los archivos de Archivo y el logo se pidieron al paquete (file://), no a internet.
      const own = [...requested, ...resources];
      expect(own.some((url) => /archivo-latin-700-normal.*\.woff2$/i.test(url))).toBe(true);
      expect(own.some((url) => /somoscmi.*\.png$/i.test(url))).toBe(true);
      const outside = [...requested, ...resources].filter((url) => !isLocal(url));
      expect(outside, 'peticiones fuera del paquete').toEqual([]);
      expect(problems).toEqual([]);
    } finally {
      await closeGracefully(session);
    }
  });
});
