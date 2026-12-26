// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { err, expectNoViolations, fakeClient, ok, renderApp, setupState } from './test-utils';
import { requiredFields } from './test-utils';

afterEach(() => {
  window.location.hash = '';
  delete document.documentElement.dataset.theme;
});

const withFolder = (patch = {}) =>
  setupState({ teamFolder: 'C:\\Equipo\\PMO TI Energía', teamFolderAvailable: true, ...patch });

describe('CA-30: tema', () => {
  it('CA-30: abre en fondo oscuro, cambia a claro, lo guarda y la próxima apertura sale en claro', async () => {
    const setTheme = vi.fn(() => ok(null));
    const client = fakeClient({ setup: { getState: () => ok(withFolder()), setTheme } });
    const first = renderApp(client, '#/');
    await screen.findByRole('button', { name: 'Cambiar a fondo claro' });
    expect(document.documentElement.dataset.theme).toBe('dark');

    await userEvent.click(screen.getByRole('button', { name: 'Cambiar a fondo claro' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(setTheme).toHaveBeenCalledWith('light');
    expect(screen.getByRole('button', { name: 'Cambiar a fondo oscuro' })).toBeTruthy();
    first.unmount();

    // La app guardó «light»: la siguiente lectura del estado lo devuelve.
    const reopened = fakeClient({ setup: { getState: () => ok(withFolder({ theme: 'light' })) } });
    renderApp(reopened, '#/');
    await screen.findByRole('button', { name: 'Cambiar a fondo oscuro' });
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('si no se puede guardar el tema, vuelve a leer el estado de la app', async () => {
    const getState = vi.fn(() => ok(withFolder()));
    const client = fakeClient({ setup: { getState, setTheme: () => err('Unexpected', 'No.') } });
    renderApp(client, '#/');
    await userEvent.click(await screen.findByRole('button', { name: 'Cambiar a fondo claro' }));
    await waitFor(() => expect(getState).toHaveBeenCalledTimes(2));
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});

describe('shell', () => {
  it('muestra la navegación, la carpeta conectada y quién es la persona', async () => {
    renderApp(fakeClient({ setup: { getState: () => ok(withFolder()) } }), '#/');
    const nav = await screen.findByRole('navigation', { name: 'Pantallas' });
    expect(within(nav).getByRole('link', { name: 'Mis proyectos' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(within(nav).getByRole('link', { name: 'Parámetros del equipo' })).toBeTruthy();
    expect(within(nav).getByRole('link', { name: 'Recuperar mis proyectos' })).toBeTruthy();
    expect(screen.getByText('Conectada')).toBeTruthy();
    expect(screen.getByText('PMO TI Energía')).toBeTruthy();
    expect(screen.getByText('landino')).toBeTruthy();
  });

  it('con la carpeta no disponible lo dice con texto', async () => {
    renderApp(
      fakeClient({ setup: { getState: () => ok(withFolder({ teamFolderAvailable: false })) } }),
      '#/',
    );
    expect(await screen.findByText('No disponible')).toBeTruthy();
    expect(screen.getByText(/Se publica cuando vuelva/)).toBeTruthy();
  });

  it('el botón Menú abre y cierra la barra lateral en pantallas angostas', async () => {
    renderApp(fakeClient({ setup: { getState: () => ok(withFolder()) } }), '#/');
    const menu = await screen.findByRole('button', { name: 'Menú' });
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    await userEvent.click(menu);
    expect(menu.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById('side')?.className).toContain('open');
  });

  it('si el estado no se puede leer, lo dice sin esconderlo', async () => {
    renderApp(
      fakeClient({ setup: { getState: () => err('Unexpected', 'No se pudo leer el estado.') } }),
      '#/',
    );
    expect((await screen.findByRole('alert')).textContent).toBe('No se pudo leer el estado.');
  });
});

describe('T021: primera ejecución (CA-30, comportamiento «Carpeta del equipo e ID»)', () => {
  it('sin carpeta: explica el paso 1, bloquea el paso 2 y no tiene violaciones axe', async () => {
    renderApp(fakeClient({ setup: { getState: () => ok(setupState()) } }), '#/');
    expect(await screen.findByRole('heading', { name: 'Carpeta del equipo' })).toBeTruthy();
    expect(screen.getByText('0 de 2 pasos listos')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Elegir carpeta' })).toBeTruthy();
    expect(
      (screen.getAllByRole('button', { name: 'Elegir subcarpeta' })[0] as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(screen.getByText('Disponible después del paso 1.')).toBeTruthy();
    await expectNoViolations();
  });

  it('elegir carpeta: la guarda, muestra la ruta y el próximo ID libre, y pasa al paso 2', async () => {
    let chosen = false;
    const chooseTeamFolder = vi.fn(() => {
      chosen = true;
      return ok('C:\\Equipo\\PMO TI Energía');
    });
    const client = fakeClient({
      setup: { getState: () => ok(chosen ? withFolder() : setupState()), chooseTeamFolder },
      projects: { proposeId: () => ok('P-018') },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/');
    await userEvent.click(await screen.findByRole('button', { name: 'Elegir carpeta' }));
    expect(chooseTeamFolder).toHaveBeenCalledOnce();
    expect(await screen.findByText('P-018')).toBeTruthy();
    expect(screen.getByText('1 de 2 pasos listos')).toBeTruthy();
    expect(document.querySelector('.path span')?.textContent).toBe('C:\\Equipo\\PMO TI Energía');
    expect(screen.getByRole('button', { name: 'Publicar en la raíz' })).toBeTruthy();
    await expectNoViolations();
  });

  it('cancelar el diálogo de carpeta no muestra ningún error', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(setupState()), chooseTeamFolder: () => err('Cancelled', 'Cancelado.') },
    });
    renderApp(client, '#/');
    await userEvent.click(await screen.findByRole('button', { name: 'Elegir carpeta' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('una ruta que no es carpeta muestra el motivo en español', async () => {
    const client = fakeClient({
      setup: {
        getState: () => ok(setupState()),
        chooseTeamFolder: () => err('NotAFolder', 'La ruta elegida no es una carpeta.'),
      },
    });
    renderApp(client, '#/');
    await userEvent.click(await screen.findByRole('button', { name: 'Elegir carpeta' }));
    expect((await screen.findByRole('alert')).textContent).toContain('La ruta elegida no es una carpeta.');
  });

  it('carpeta elegida que ya no existe: dice «No disponible» y ofrece elegir otra', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(withFolder({ teamFolderAvailable: false })) },
    });
    renderApp(client, '#/carpeta');
    expect(await screen.findByRole('button', { name: 'Elegir otra carpeta' })).toBeTruthy();
    expect(screen.getByText(/ya no existe en este equipo/)).toBeTruthy();
    await expectNoViolations();
  });

  it('lista los archivos de la carpeta que no sirven, con su motivo', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(withFolder()) },
      projects: { proposeId: () => ok('P-018') },
      teamFolder: {
        problems: () =>
          ok([
            {
              file: 'C:\\Equipo\\pmo-proyecto\\P-007.json',
              reason: 'El archivo no está descargado en este equipo.',
            },
            { file: 'C:\\Equipo\\notas.json', reason: 'No tiene la sección «meta».' },
          ]),
      },
    });
    renderApp(client, '#/carpeta');
    expect(await screen.findByText('2 archivos no sirven')).toBeTruthy();
    expect(screen.getByText('P-007.json')).toBeTruthy();
    expect(screen.getByText('No tiene la sección «meta».')).toBeTruthy();
    await expectNoViolations();
  });

  it('«Publicar en la raíz» guarda la subcarpeta vacía y vuelve a Mis proyectos', async () => {
    const setSubfolder = vi.fn(() => ok(null));
    const client = fakeClient({
      setup: { getState: () => ok(withFolder()), setSubfolder },
      projects: { proposeId: () => ok('P-001') },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/carpeta');
    await userEvent.click(await screen.findByRole('button', { name: 'Publicar en la raíz' }));
    expect(setSubfolder).toHaveBeenCalledWith('');
    await waitFor(() => expect(window.location.hash).toBe('#/'));
  });

  it('«Elegir subcarpeta» abre un diálogo con el foco en el campo, valida el nombre y lo guarda', async () => {
    const setSubfolder = vi.fn(() => ok(null));
    const client = fakeClient({
      setup: { getState: () => ok(withFolder()), setSubfolder },
      projects: { proposeId: () => ok('P-001') },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/carpeta');
    await userEvent.click(await screen.findByRole('button', { name: 'Elegir subcarpeta' }));
    const dialog = screen.getByRole('dialog', { name: 'Su subcarpeta' });
    const field = within(dialog).getByLabelText('Nombre de la subcarpeta');
    expect(document.activeElement).toBe(field);
    expect(requiredFields(dialog)).toEqual(['Nombre de la subcarpeta']);
    expect(within(dialog).getByText('Campo obligatorio')).toBeTruthy();
    const save = within(dialog).getByRole('button', { name: 'Guardar subcarpeta' }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);

    await userEvent.type(field, 'a/b');
    expect(save.disabled).toBe(true);
    expect(within(dialog).getByText(/sin barras/)).toBeTruthy();
    await userEvent.clear(field);
    await userEvent.type(field, 'landino');
    expect(save.disabled).toBe(false);
    await expectNoViolations();
    await userEvent.click(save);
    expect(setSubfolder).toHaveBeenCalledWith('landino');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('Escape cierra el diálogo y el foco vuelve al botón que lo abrió', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(withFolder()) },
      projects: { proposeId: () => ok('P-001') },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/carpeta');
    const opener = await screen.findByRole('button', { name: 'Elegir subcarpeta' });
    await userEvent.click(opener);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('si no se puede guardar la subcarpeta, el diálogo sigue abierto y se ve el motivo', async () => {
    const client = fakeClient({
      setup: {
        getState: () => ok(withFolder()),
        setSubfolder: () => err('InvalidArgs', 'Datos no válidos para «setup.setSubfolder».'),
      },
      projects: { proposeId: () => ok('P-001') },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/carpeta');
    await userEvent.click(await screen.findByRole('button', { name: 'Elegir subcarpeta' }));
    await userEvent.type(screen.getByLabelText('Nombre de la subcarpeta'), 'ana');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar subcarpeta' }));
    const dialog = screen.getByRole('dialog');
    expect((await within(dialog).findByRole('alert')).textContent).toContain('Datos no válidos');
  });

  it('un doble clic en «Guardar subcarpeta» guarda una sola vez y el botón queda ocupado', async () => {
    let release: () => void = () => undefined;
    const setSubfolder = vi.fn(
      () =>
        new Promise<{ ok: true; value: null }>((resolve) => {
          release = () => resolve({ ok: true, value: null });
        }),
    );
    const client = fakeClient({
      setup: { getState: () => ok(withFolder()), setSubfolder },
      projects: { proposeId: () => ok('P-001') },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/carpeta');
    await userEvent.click(await screen.findByRole('button', { name: 'Elegir subcarpeta' }));
    await userEvent.type(screen.getByLabelText('Nombre de la subcarpeta'), 'ana');
    const save = screen.getByRole('button', { name: 'Guardar subcarpeta' }) as HTMLButtonElement;
    await userEvent.dblClick(save);
    expect(setSubfolder).toHaveBeenCalledTimes(1);
    expect(save.disabled).toBe(true);
    release();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('un nombre reservado de Windows se avisa antes de enviar', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(withFolder()) },
      projects: { proposeId: () => ok('P-001') },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/carpeta');
    await userEvent.click(await screen.findByRole('button', { name: 'Elegir subcarpeta' }));
    await userEvent.type(screen.getByLabelText('Nombre de la subcarpeta'), 'CON');
    expect(screen.getByText(/reservado por Windows/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Guardar subcarpeta' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });
});

describe('T032: tras reconstruir la base sin saber la subcarpeta', () => {
  it('Mis proyectos pide elegir la subcarpeta antes de publicar, y la elección vuelve a la lista', async () => {
    const getState = vi
      .fn()
      .mockReturnValueOnce(ok(withFolder({ subfolderMissing: true })))
      .mockReturnValue(ok(withFolder({ subfolder: 'ana' })));
    const setSubfolder = vi.fn(() => ok(null));
    const client = fakeClient({
      setup: { getState, setSubfolder },
      projects: { proposeId: () => ok('P-002'), list: () => ok([]) },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/');

    const notice = await screen.findByText(/no se pudo saber en qué subcarpeta publicaba/);
    expect(notice).toBeTruthy();
    expect(screen.queryByText(/^Opcional\./)).toBeNull();
    await expectNoViolations();
    await userEvent.click(screen.getByRole('button', { name: 'Elegir subcarpeta' }));
    await userEvent.type(screen.getByLabelText('Nombre de la subcarpeta'), 'ana');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar subcarpeta' }));

    expect(setSubfolder).toHaveBeenCalledWith('ana');
    await waitFor(() => expect(window.location.hash).toBe('#/'));
    expect(await screen.findByText('Aún no tiene proyectos en esta app.')).toBeTruthy();
  });

  it('la pantalla de recuperar sigue disponible mientras falta la subcarpeta', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(withFolder({ subfolderMissing: true })) },
      projects: { list: () => ok([]) },
      teamFolder: { problems: () => ok([]) },
      recovery: { scan: () => ok({ found: [], conflicts: [], invalid: [] }) },
    });
    renderApp(client, '#/recuperar');
    expect(await screen.findByRole('heading', { level: 1, name: 'Recuperar mis proyectos' })).toBeTruthy();
    expect(screen.queryByText(/no se pudo saber en qué subcarpeta publicaba/)).toBeNull();
  });

  it('sin la marca, la subcarpeta sigue siendo opcional y Mis proyectos no la pide', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(withFolder()) },
      projects: { list: () => ok([]) },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/');
    expect(await screen.findByText('Aún no tiene proyectos en esta app.')).toBeTruthy();
    expect(screen.queryByText(/no se pudo saber en qué subcarpeta publicaba/)).toBeNull();
  });
});

describe('CA-02: cambiar carpeta con una ya elegida', () => {
  it('muestra la elegida, ofrece «Cancelar y volver» sin tocar nada y cancelar el diálogo no cambia nada', async () => {
    const chooseTeamFolder = vi.fn(() => err('Cancelled', 'Cancelado'));
    const client = fakeClient({
      setup: { getState: () => ok(withFolder()), chooseTeamFolder },
      projects: { proposeId: () => ok('P-001') },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/carpeta');
    await userEvent.click(await screen.findByRole('button', { name: 'Cambiar carpeta' }));
    expect(chooseTeamFolder).toHaveBeenCalledOnce();
    expect(screen.queryByRole('alert')).toBeNull();
    const cancel = screen.getByRole('link', { name: 'Cancelar y volver' });
    expect(cancel.getAttribute('href')).toBe('#/');
  });
});
