// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { err, expectNoViolations, fakeClient, ok, renderApp, setupState } from '../test-utils';

// Barra lateral tonal con botón para esconderla (boceto look-and-feel-cmi.html, variante A): nombres accesibles,
// aria-expanded/aria-controls compartidos, inert, foco, estado recordado por persona y barra superior en tableta.

afterEach(() => {
  window.location.hash = '';
  delete document.documentElement.dataset.theme;
  vi.unstubAllGlobals();
});

const withFolder = (patch = {}) =>
  setupState({ teamFolder: 'C:\\Equipo\\PMO TI Energía', teamFolderAvailable: true, ...patch });

const open = async (patch = {}, overrides: Parameters<typeof fakeClient>[0] = {}) => {
  const setSidebar = vi.fn(() => ok(null));
  const client = fakeClient({
    setup: { getState: () => ok(withFolder(patch)), setSidebar, ...overrides.setup },
    ...overrides,
  });
  renderApp(client, '#/');
  const side = await screen.findByRole('complementary', { name: 'Navegación' });
  return { client, setSidebar, side };
};

const toggleIn = (root: HTMLElement, name: string) => within(root).getByRole('button', { name });
const app = () => document.querySelector('.app') as HTMLElement;

describe('barra lateral con botón para esconderla', () => {
  it('visible al empezar: botón «Esconder barra lateral» arriba de la barra, aria-expanded y aria-controls apuntan a ella', async () => {
    const { side } = await open();
    const button = toggleIn(side, 'Esconder barra lateral');
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.getAttribute('aria-controls')).toBe(side.id);
    expect(side.hasAttribute('inert')).toBe(false);
    expect(app().classList.contains('collapsed')).toBe(false);
    // El segundo botón (en el lienzo) existe, comparte aria-controls y no hace falta mientras la barra se ve.
    const main = screen.getByRole('main');
    const second = toggleIn(main, 'Esconder barra lateral');
    expect(second.getAttribute('aria-controls')).toBe(side.id);
    expect(second.classList.contains('hdr-toggle')).toBe(true);
  });

  it('esconder: guarda la preferencia, la barra queda inert, los dos botones cambian de nombre y el foco pasa al del lienzo', async () => {
    const { side, setSidebar } = await open();
    await userEvent.click(toggleIn(side, 'Esconder barra lateral'));

    expect(setSidebar).toHaveBeenCalledWith(true);
    expect(app().classList.contains('collapsed')).toBe(true);
    expect(side.hasAttribute('inert')).toBe(true);
    const shown = toggleIn(screen.getByRole('main'), 'Mostrar barra lateral');
    expect(shown.getAttribute('aria-expanded')).toBe('false');
    expect(toggleIn(side, 'Mostrar barra lateral').getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(shown);
  });

  it('mostrar: el foco vuelve al botón de la barra y la barra deja de ser inert', async () => {
    const { side, setSidebar } = await open({ sidebarCollapsed: true });
    expect(side.hasAttribute('inert')).toBe(true);
    await userEvent.click(toggleIn(screen.getByRole('main'), 'Mostrar barra lateral'));

    expect(setSidebar).toHaveBeenCalledWith(false);
    expect(side.hasAttribute('inert')).toBe(false);
    const hide = toggleIn(side, 'Esconder barra lateral');
    expect(hide.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(hide);
  });

  it('el estado recordado se aplica al abrir: sidebarCollapsed = true abre con la barra escondida', async () => {
    const { side } = await open({ sidebarCollapsed: true });
    expect(app().classList.contains('collapsed')).toBe(true);
    expect(side.hasAttribute('inert')).toBe(true);
  });

  it('si no se puede guardar la preferencia, vuelve a leer el estado de la app', async () => {
    const getState = vi
      .fn()
      .mockReturnValueOnce(ok(withFolder()))
      .mockReturnValue(ok(withFolder({ sidebarCollapsed: false })));
    const setSidebar = vi.fn(() => err('Unexpected', 'No.'));
    renderApp(fakeClient({ setup: { getState, setSidebar } }), '#/');
    const side = await screen.findByRole('complementary', { name: 'Navegación' });
    await userEvent.click(toggleIn(side, 'Esconder barra lateral'));
    await waitFor(() => expect(getState).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(app().classList.contains('collapsed')).toBe(false));
  });

  it('en pantallas angostas (≤ 1100 px) el botón de panel no aplica: la barra no queda inert y no se mueve el foco', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('max-width: 1100px'),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const { side } = await open({ sidebarCollapsed: true });
    expect(side.hasAttribute('inert')).toBe(false);
    expect(screen.getByRole('button', { name: 'Menú' })).toBeTruthy();
  });

  it('«Menú» (tableta) abre y cierra la navegación y controla la lista de pantallas', async () => {
    const { side } = await open();
    const menu = within(side).getByRole('button', { name: 'Menú' });
    const nav = within(side).getByRole('navigation', { name: 'Pantallas' });
    expect(menu.getAttribute('aria-controls')).toBe(nav.id);
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    await userEvent.click(menu);
    expect(menu.getAttribute('aria-expanded')).toBe('true');
    expect(side.className).toContain('open');
    await userEvent.click(menu);
    expect(side.className).not.toContain('open');
  });

  it('el botón de tema vive en la cabecera (no en la barra) y conserva su nombre', async () => {
    const { side } = await open();
    expect(within(side).queryByRole('button', { name: 'Cambiar a fondo claro' })).toBeNull();
    expect(
      within(screen.getByRole('main')).getByRole('button', { name: 'Cambiar a fondo claro' }),
    ).toBeTruthy();
  });

  it('el logo de CMI está en la cabecera y no en la barra lateral', async () => {
    const { side } = await open();
    expect(within(side).queryByRole('img', { name: 'SomosCMI' })).toBeNull();
    expect(within(screen.getByRole('main')).getByRole('img', { name: 'SomosCMI' })).toBeTruthy();
  });

  it('no tiene violaciones axe, con la barra visible ni escondida', async () => {
    const { side } = await open();
    await expectNoViolations();
    await userEvent.click(toggleIn(side, 'Esconder barra lateral'));
    await expectNoViolations();
  });
});

describe('v1.2 (CA-18, CA-02, CA-06)', () => {
  it('CA-18: muestra la versión de la app abajo de la columna izquierda', async () => {
    const { side } = await open({ appVersion: '1.0.0' });
    expect(within(side).getByText('v1.0.0')).toBeTruthy();
  });

  it.each([
    ['conectada', {}],
    ['sin elegir', { teamFolder: undefined, teamFolderAvailable: false }],
    ['no disponible', { teamFolderAvailable: false }],
  ])('CA-02: botón «Cambiar» junto al estatus (%s) que lleva a elegir carpeta', async (_n, patch) => {
    const { side } = await open(patch, {});
    const button = within(side).getByRole('link', { name: 'Cambiar carpeta del equipo' });
    expect(button.getAttribute('href')).toBe('#/carpeta');
    expect(button.textContent).toBe('Cambiar');
  });

  it('CA-06: «Volver arriba» aparece tras bajar ~300 px y lleva al inicio', async () => {
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    window.scrollTo = scrollTo as never;
    await open();
    expect(screen.queryByRole('button', { name: 'Volver arriba' })).toBeNull();
    Object.defineProperty(window, 'scrollY', { value: 400, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    const button = await screen.findByRole('button', { name: 'Volver arriba' });
    await userEvent.click(button);
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  });
});
