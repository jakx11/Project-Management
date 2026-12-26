// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FolderProblem, ProjectSummary, ScanResult, SetupState } from '../../../renderer/api';
import { err, expectNoViolations, fakeClient, ok, renderApp, setupState } from '../../../renderer/test-utils';

afterEach(() => {
  window.location.hash = '';
});

const READY = setupState({ teamFolder: 'C:\\Equipo', teamFolderAvailable: true });
const FOLDER = 'C:\\Equipo\\landino\\pmo-proyecto';

const SCAN: ScanResult = {
  found: [
    {
      id: 'P-005',
      name: 'Reemplazo de relés en Subestación Norte',
      publishedAt: '2026-12-01T17:05:00',
      file: `${FOLDER}\\P-005.json`,
      transferIssue: null,
    },
    {
      id: 'P-011',
      name: 'Historiador de datos de generación',
      publishedAt: '2026-11-28T16:04:00',
      file: `${FOLDER}\\P-011.json`,
      transferIssue: null,
    },
    {
      id: 'P-014',
      name: 'Modernización SCADA Planta Umaña',
      publishedAt: '2026-12-02T14:32:00',
      file: `${FOLDER}\\P-014.json`,
      transferIssue: null,
    },
  ],
  conflicts: ['P-011'],
  invalid: [{ file: `${FOLDER}\\P-007.json`, reason: 'El archivo no es un JSON válido.' }],
};

const LOCAL: ProjectSummary[] = [
  {
    id: 'P-011',
    name: 'Historiador de datos de generación',
    level: 'Estándar',
    health: 'Crítico',
    healthCause: null,
    projectType: null,
    status: 'Activo',
    publicationStatus: 'Pendiente de publicar',
    lastPublishedAt: null,
  },
];

const PROBLEMS: FolderProblem[] = [
  { file: `${FOLDER}\\P-007.json`, reason: 'El archivo no es un JSON válido.' },
  {
    file: 'C:\\Equipo\\luis\\pmo-proyecto\\P-014.json',
    reason: 'El ID P-014 está repetido en la carpeta del equipo (landino, luis.mora).',
    duplicateId: 'P-014',
  },
];

const applied = (
  restored: string[],
  failed: { id: string; reason: string }[] = [],
  transferIssues: { id: string; reason: string }[] = [],
) => ok({ restored, failed, transferIssues });

const scanning = (scan: ScanResult = SCAN, apply = vi.fn(() => applied(['P-005', 'P-014']))) =>
  fakeClient({
    setup: { getState: () => ok(READY) },
    projects: { list: () => ok(LOCAL) },
    teamFolder: { problems: () => ok(PROBLEMS) },
    recovery: { scan: () => ok(scan), apply },
  });

const open = async (client = scanning()) => {
  renderApp(client, '#/recuperar');
  await screen.findByRole('table');
  return client;
};

describe('T026: Recuperar mis proyectos (CA-18)', () => {
  it('lista las copias del autor con casillas: las que ya están en la app quedan sin marcar', async () => {
    await open();

    expect(screen.getByRole('heading', { level: 1, name: 'Recuperar mis proyectos' })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Recuperar P-005' })).toHaveProperty('checked', true);
    expect(screen.getByRole('checkbox', { name: 'Recuperar P-014' })).toHaveProperty('checked', true);
    expect(screen.getByRole('checkbox', { name: 'Recuperar P-011' })).toHaveProperty('checked', false);
    expect(screen.getByText(/Ya existe/)).toBeTruthy();
    expect(screen.getByText(/Se pregunta antes de reemplazarlo/)).toBeTruthy();
    expect(screen.getByText(/3 encontradas · 1 ya está en su app/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Recuperar 2 proyectos' })).toBeTruthy();
    expect(screen.getByText(/2 elegidas\. P-011 no está marcada porque ya existe en su app\./)).toBeTruthy();
    await expectNoViolations();
  });

  it('recupera lo elegido y muestra el resultado con enlace a Mis proyectos', async () => {
    const apply = vi.fn(() => applied(['P-005', 'P-014']));
    await open(scanning(SCAN, apply));
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Recuperar 2 proyectos' }));

    expect(apply).toHaveBeenCalledWith(['P-005', 'P-014'], []);
    const done = await screen.findByRole('status');
    expect(within(done).getByText('Recuperados')).toBeTruthy();
    expect(done.textContent).toContain('2 proyectos están otra vez en su app: P-005 y P-014.');
    expect(done.textContent).toContain('P-011 se mantuvo como estaba.');
    expect(within(done).getByRole('link', { name: 'Ir a Mis proyectos' }).getAttribute('href')).toBe('#/');
    expect(screen.queryByRole('button', { name: /^Recuperar \d/ })).toBeNull();
    await expectNoViolations();
  });

  it('hallazgo (c): los que fallan salen aparte, con su motivo, y no se cuentan como recuperados', async () => {
    const reason =
      'No se pudo guardar P-014 en la base de datos; lo que ya estaba en su app no cambió. Vuelva a intentarlo.';
    await open(
      scanning(
        SCAN,
        vi.fn(() => applied(['P-005'], [{ id: 'P-014', reason }])),
      ),
    );
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Recuperar 2 proyectos' }));

    const done = await screen.findByRole('status');
    expect(done.textContent).toContain('1 proyecto está otra vez en su app: P-005.');
    expect(done.textContent).not.toContain('P-014');
    const failed = screen.getByRole('region', { name: 'No se recuperaron' });
    expect(within(failed).getByText('P-014')).toBeTruthy();
    expect(within(failed).getByText(reason)).toBeTruthy();
    await expectNoViolations();
  });

  it('si ninguno se recupera, no dice «Recuperados»: solo los que fallaron', async () => {
    const reason = 'No se encontró una copia tuya de P-005 en la carpeta del equipo.';
    await open(
      scanning(
        SCAN,
        vi.fn(() =>
          applied(
            [],
            [
              { id: 'P-005', reason },
              { id: 'P-014', reason: 'Otro motivo.' },
            ],
          ),
        ),
      ),
    );

    await userEvent.setup().click(screen.getByRole('button', { name: 'Recuperar 2 proyectos' }));

    const failed = await screen.findByRole('region', { name: 'No se recuperaron' });
    expect(failed.textContent).toContain('2 proyectos no se recuperaron');
    expect(screen.queryByText('Recuperados')).toBeNull();
  });

  it('marcar un proyecto que ya existe pregunta antes de reemplazarlo; «Mantener» lo deja como estaba', async () => {
    await open();
    const user = userEvent.setup();

    await user.click(screen.getByRole('checkbox', { name: 'Recuperar P-011' }));

    const dialog = screen.getByRole('dialog', { name: '¿Reemplazar P-011 en su app?' });
    expect(dialog.textContent).toContain('Historiador de datos de generación');
    expect(within(dialog).getByText('Pendiente de publicar')).toBeTruthy();
    expect(document.activeElement).toBe(
      within(dialog).getByRole('button', { name: 'Mantener el de la app' }),
    );
    await expectNoViolations();

    await user.click(within(dialog).getByRole('button', { name: 'Mantener el de la app' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('checkbox', { name: 'Recuperar P-011' })).toHaveProperty('checked', false);
    expect(document.activeElement).toBe(screen.getByRole('checkbox', { name: 'Recuperar P-011' }));
  });

  it('Escape en la pregunta equivale a mantener', async () => {
    await open();
    const user = userEvent.setup();
    await user.click(screen.getByRole('checkbox', { name: 'Recuperar P-011' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('checkbox', { name: 'Recuperar P-011' })).toHaveProperty('checked', false);
  });

  it('«Reemplazar» marca el proyecto y lo manda en la lista de reemplazos', async () => {
    const apply = vi.fn(() => applied(['P-005', 'P-011', 'P-014']));
    await open(scanning(SCAN, apply));
    const user = userEvent.setup();

    await user.click(screen.getByRole('checkbox', { name: 'Recuperar P-011' }));
    await user.click(screen.getByRole('button', { name: 'Reemplazar P-011' }));
    expect(screen.getByRole('checkbox', { name: 'Recuperar P-011' })).toHaveProperty('checked', true);
    await user.click(screen.getByRole('button', { name: 'Recuperar 3 proyectos' }));

    expect(apply).toHaveBeenCalledWith(['P-005', 'P-011', 'P-014'], ['P-011']);
    expect((await screen.findByRole('status')).textContent).toContain('3 proyectos están otra vez en su app');
  });

  it('desmarcar un reemplazo lo quita de la lista de reemplazos', async () => {
    const apply = vi.fn(() => applied(['P-005', 'P-014']));
    await open(scanning(SCAN, apply));
    const user = userEvent.setup();
    await user.click(screen.getByRole('checkbox', { name: 'Recuperar P-011' }));
    await user.click(screen.getByRole('button', { name: 'Reemplazar P-011' }));
    expect(screen.getByText('Se reemplazará por la copia publicada')).toBeTruthy();
    await user.click(screen.getByRole('checkbox', { name: 'Recuperar P-011' }));

    expect(screen.queryByText('Se reemplazará por la copia publicada')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Recuperar 2 proyectos' }));

    expect(apply).toHaveBeenCalledWith(['P-005', 'P-014'], []);
  });

  it('«Elegir todas» marca y desmarca las nuevas; sin ninguna elegida no hay qué recuperar', async () => {
    await open();
    const user = userEvent.setup();

    await user.click(screen.getByRole('checkbox', { name: 'Elegir todas las nuevas' }));

    expect(screen.getByRole('checkbox', { name: 'Recuperar P-005' })).toHaveProperty('checked', false);
    expect(screen.getByRole('button', { name: 'Recuperar 0 proyectos' })).toHaveProperty('disabled', true);
    expect(screen.getByText(/Ninguna elegida/)).toBeTruthy();

    await user.click(screen.getByRole('checkbox', { name: 'Elegir todas las nuevas' }));
    expect(screen.getByRole('checkbox', { name: 'Recuperar P-014' })).toHaveProperty('checked', true);
  });

  it('lista los archivos que no se pueden usar, con el choque de ID señalado', async () => {
    await open();

    const section = screen.getByRole('region', { name: 'Archivos que no se pueden usar' });
    expect(section.textContent).toContain('2 archivos');
    expect(within(section).getByText('P-007.json')).toBeTruthy();
    expect(within(section).getByText('El archivo no es un JSON válido.')).toBeTruthy();
    expect(within(section).getByText('ID repetido P-014')).toBeTruthy();
    expect(within(section).getByText(/está repetido en la carpeta del equipo/)).toBeTruthy();
  });

  it('si la lista de problemas falla, usa los archivos inválidos del escaneo', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(READY) },
      projects: { list: () => ok([]) },
      teamFolder: { problems: () => err('NoTeamFolder', 'La carpeta del equipo no está disponible.') },
      recovery: { scan: () => ok(SCAN), apply: () => applied(['P-005']) },
    });
    await open(client);
    const section = screen.getByRole('region', { name: 'Archivos que no se pueden usar' });
    expect(within(section).getByText('P-007.json')).toBeTruthy();
  });

  it('sin copias: lo dice y no ofrece recuperar', async () => {
    renderApp(scanning({ found: [], conflicts: [], invalid: [] }), '#/recuperar');
    await screen.findByText(/No hay copias publicadas por landino/);
    expect(screen.getByText(/0 encontradas/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Recuperar \d/ })).toBeNull();
    await expectNoViolations();
  });

  it('sin carpeta del equipo: avisa y ofrece elegirla, sin escanear', async () => {
    const scan = vi.fn(() => ok(SCAN));
    renderApp(
      fakeClient({
        setup: { getState: () => ok(setupState({ teamFolder: 'C:\\Equipo', teamFolderAvailable: false })) },
        recovery: { scan },
      }),
      '#/recuperar',
    );

    const notice = await screen.findByText(
      /La carpeta del equipo no está disponible\. Vuelva a conectar OneDrive o elija la carpeta otra vez para buscar copias\./,
    );
    expect(notice).toBeTruthy();
    expect(screen.getByText('Sin carpeta')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Elegir carpeta' }).getAttribute('href')).toBe('#/carpeta');
    expect(scan).not.toHaveBeenCalled();
    await expectNoViolations();
  });

  it('mientras busca: esqueleto con aria-busy y el texto «Buscando»', async () => {
    renderApp(
      fakeClient({
        setup: { getState: () => ok(READY) },
        projects: { list: () => ok([]) },
        teamFolder: { problems: () => ok([]) },
        recovery: { scan: () => new Promise(() => undefined) },
      }),
      '#/recuperar',
    );

    await screen.findByText(/Buscando en la carpeta del equipo/);
    expect(document.querySelector('[aria-busy="true"] table')).not.toBeNull();
    await expectNoViolations();
  });

  it('si el escaneo falla, muestra el motivo y «Buscar otra vez» reintenta', async () => {
    const scan = vi
      .fn<() => ReturnType<typeof ok<ScanResult>> | ReturnType<typeof err>>()
      .mockReturnValueOnce(err('Unexpected', 'Ocurrió un error inesperado. Lo ya guardado no se perdió.'))
      .mockReturnValue(ok(SCAN));
    renderApp(
      fakeClient({
        setup: { getState: () => ok(READY) },
        projects: { list: () => ok(LOCAL) },
        teamFolder: { problems: () => ok([]) },
        recovery: { scan: scan as never, apply: () => applied(['P-005']) },
      }),
      '#/recuperar',
    );

    expect((await screen.findByRole('alert')).textContent).toContain('Ocurrió un error inesperado');
    await expectNoViolations();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('table')).toBeTruthy();
    expect(scan).toHaveBeenCalledTimes(2);
  });

  it('si el canal IPC se cae (promesa rechazada), también se muestra', async () => {
    renderApp(
      fakeClient({
        setup: { getState: () => ok(READY) },
        projects: { list: () => ok([]) },
        teamFolder: { problems: () => ok([]) },
        recovery: { scan: () => Promise.reject(new Error('IPC roto')) },
      }),
      '#/recuperar',
    );
    expect((await screen.findByRole('alert')).textContent).toContain(
      'No se pudo buscar en la carpeta del equipo',
    );
  });

  it('si recuperar falla, muestra el motivo y conserva la selección', async () => {
    const apply = vi.fn(() =>
      err('NoTeamFolder', 'La carpeta del equipo no está disponible. Elíjala o vuelva a conectar OneDrive.'),
    );
    await open(scanning(SCAN, apply as never));
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Recuperar 2 proyectos' }));

    expect((await screen.findByRole('alert')).textContent).toContain(
      'La carpeta del equipo no está disponible',
    );
    expect(screen.getByRole('checkbox', { name: 'Recuperar P-005' })).toHaveProperty('checked', true);
    expect(screen.getByRole('button', { name: 'Recuperar 2 proyectos' })).toHaveProperty('disabled', false);
  });

  it('«Buscar otra vez» vuelve a escanear', async () => {
    const scan = vi.fn(() => ok(SCAN));
    renderApp(
      fakeClient({
        setup: { getState: () => ok(READY) },
        projects: { list: () => ok(LOCAL) },
        teamFolder: { problems: () => ok(PROBLEMS) },
        recovery: { scan, apply: () => applied(['P-005']) },
      }),
      '#/recuperar',
    );
    await screen.findByRole('table');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Buscar otra vez' }));
    await waitFor(() => expect(scan).toHaveBeenCalledTimes(2));
    await screen.findByRole('table');
  });
});

describe('T026: migración fallida → «Recuperar mis proyectos»', () => {
  const BROKEN: SetupState = setupState({
    dbState: 'MigrationFailed',
    dbCause: 'corrupt',
    dbError: 'No se pudo actualizar la base de datos a la versión 2 (rota).',
  });

  it('avisa en español y ofrece el botón; la copia de datos no se menciona como borrada', async () => {
    renderApp(fakeClient({ setup: { getState: () => ok(BROKEN) } }), '#/recuperar');

    expect(await screen.findByText('Base no disponible')).toBeTruthy();
    expect(screen.getByText(/No se pudo actualizar la base de datos a la versión 2/)).toBeTruthy();
    expect(screen.getByText(/la base dañada se guarda aparte; la app crea una nueva/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Recuperar mis proyectos' })).toBeTruthy();
    await expectNoViolations();
  });

  it('el botón aparta la base, y con la base nueva busca las copias', async () => {
    const getState = vi.fn().mockReturnValueOnce(ok(BROKEN)).mockReturnValue(ok(READY));
    const rebuild = vi.fn(() => ok({ archivedAs: 'C:\\Datos\\pulse.db.rota-2026-12-04-153000' }));
    renderApp(
      fakeClient({
        setup: { getState },
        projects: { list: () => ok([]) },
        teamFolder: { problems: () => ok([]) },
        recovery: {
          scan: () => ok({ ...SCAN, conflicts: [] }),
          apply: () => applied(['P-005', 'P-011', 'P-014']),
          rebuild,
        },
      }),
      '#/recuperar',
    );
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Recuperar mis proyectos' }));

    expect(rebuild).toHaveBeenCalledTimes(1);
    await screen.findByRole('table');
    const kept = screen.getByRole('status');
    expect(kept.textContent).toContain('pulse.db.rota-2026-12-04-153000');
    expect(kept.textContent).toContain('Base dañada guardada aparte');
    expect(screen.getByRole('button', { name: 'Recuperar 3 proyectos' })).toBeTruthy();
    await expectNoViolations();
  });

  it('si la persona cancela la carpeta, lo dice y no cambia nada', async () => {
    const rebuild = vi.fn(() => err('Cancelled', 'Cancelado.'));
    renderApp(
      fakeClient({ setup: { getState: () => ok(BROKEN) }, recovery: { rebuild: rebuild as never } }),
      '#/recuperar',
    );
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Recuperar mis proyectos' }));

    expect((await screen.findByRole('alert')).textContent).toContain('No se eligió ninguna carpeta');
    expect(screen.getByRole('button', { name: 'Recuperar mis proyectos' })).toHaveProperty('disabled', false);
  });

  it('si reconstruir falla, muestra el motivo', async () => {
    const rebuild = vi.fn(() =>
      err('RebuildFailed', 'Se apartó la base dañada, pero no se pudo crear una nueva.'),
    );
    renderApp(
      fakeClient({ setup: { getState: () => ok(BROKEN) }, recovery: { rebuild: rebuild as never } }),
      '#/recuperar',
    );
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Recuperar mis proyectos' }));
    expect((await screen.findByRole('alert')).textContent).toContain('no se pudo crear una nueva');
  });

  it('si reconstruir falla, vuelve a leer el estado y muestra el motivo nuevo de la base', async () => {
    const getState = vi
      .fn()
      .mockReturnValueOnce(ok(BROKEN))
      .mockReturnValue(ok({ ...BROKEN, dbError: 'No se pudo crear la base de datos nueva.' }));
    const rebuild = vi.fn(() =>
      err('RebuildFailed', 'Se apartó la base dañada, pero no se pudo crear una nueva.'),
    );
    renderApp(fakeClient({ setup: { getState }, recovery: { rebuild: rebuild as never } }), '#/recuperar');
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Recuperar mis proyectos' }));

    expect(await screen.findByText(/No se pudo crear la base de datos nueva\./)).toBeTruthy();
    expect(screen.queryByText(/No se pudo actualizar la base de datos a la versión 2/)).toBeNull();
    expect(screen.getByRole('alert').textContent).toContain('no se pudo crear una nueva');
  });

  it('desde Mis proyectos, el aviso lleva a esta pantalla', async () => {
    renderApp(fakeClient({ setup: { getState: () => ok(BROKEN) } }), '#/');
    const links = await screen.findAllByRole('link', { name: 'Recuperar mis proyectos' });
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['#/recuperar', '#/recuperar']);
  });
});

describe('T031: solo una base rota ofrece «Recuperar mis proyectos»', () => {
  const NEWER: SetupState = setupState({
    dbState: 'MigrationFailed',
    dbCause: 'newerVersion',
    dbError:
      'La base de datos es de una versión más nueva (3) que la que entiende esta app (1). Actualice la app.',
  });
  const TRANSIENT: SetupState = setupState({
    dbState: 'MigrationFailed',
    dbCause: 'transient',
    dbError: 'No se pudo actualizar la base de datos a la versión 1 (esquema inicial del proyecto PMO).',
  });
  const main = () => within(screen.getByRole('main'));

  it('base de una versión más nueva: pide actualizar la app, sin botón para reconstruir ni reintentar', async () => {
    const rebuild = vi.fn();
    renderApp(fakeClient({ setup: { getState: () => ok(NEWER) }, recovery: { rebuild } }), '#/recuperar');

    expect(await screen.findByText('Actualice la app')).toBeTruthy();
    expect(screen.getByText(/versión más nueva \(3\)/)).toBeTruthy();
    expect(screen.getByText(/sus proyectos siguen intactos en su base/)).toBeTruthy();
    expect(main().queryByRole('button', { name: 'Recuperar mis proyectos' })).toBeNull();
    expect(main().queryByRole('button', { name: 'Reintentar' })).toBeNull();
    expect(screen.queryByText(/la base dañada se guarda aparte/)).toBeNull();
    expect(rebuild).not.toHaveBeenCalled();
    await expectNoViolations();
  });

  it('fallo pasajero: ofrece «Reintentar» (no reconstruir) y, si la base ya abre, muestra la pantalla normal', async () => {
    const getState = vi.fn().mockReturnValueOnce(ok(TRANSIENT)).mockReturnValue(ok(READY));
    const rebuild = vi.fn();
    renderApp(
      fakeClient({
        setup: { getState },
        projects: { list: () => ok([]) },
        teamFolder: { problems: () => ok([]) },
        recovery: { scan: () => ok({ ...SCAN, conflicts: [] }), rebuild },
      }),
      '#/recuperar',
    );

    expect(await screen.findByText('Problema pasajero')).toBeTruthy();
    expect(screen.getByText(/no se movió ni se borró nada/)).toBeTruthy();
    expect(main().queryByRole('button', { name: 'Recuperar mis proyectos' })).toBeNull();
    await expectNoViolations();
    await userEvent.setup().click(main().getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('table')).toBeTruthy();
    expect(getState).toHaveBeenCalledTimes(2);
    expect(rebuild).not.toHaveBeenCalled();
  });

  it('fallo pasajero que sigue: lo dice después de reintentar', async () => {
    const getState = vi.fn(() => ok(TRANSIENT));
    renderApp(fakeClient({ setup: { getState } }), '#/recuperar');

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Reintentar' }));

    expect((await screen.findByRole('status')).textContent).toContain(
      'La base sigue sin abrirse. Cierre los programas que puedan usarla y vuelva a intentarlo.',
    );
    expect(getState).toHaveBeenCalledTimes(2);
  });

  it('sin causa conocida no se ofrece reconstruir (ante la duda, no se aparta nada)', async () => {
    const unknown = setupState({ dbState: 'MigrationFailed', dbError: 'No se pudo abrir la base de datos.' });
    renderApp(fakeClient({ setup: { getState: () => ok(unknown) } }), '#/recuperar');
    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeTruthy();
    expect(main().queryByRole('button', { name: 'Recuperar mis proyectos' })).toBeNull();
  });
});

describe('T421: una copia con la transferencia ilegible se recupera sin ella y se dice (CT-25)', () => {
  const REASON =
    'La transferencia de esta copia no se puede leer: el campo «indicators» no es válido. El resto del proyecto sí se lee.';
  const withIssue: ScanResult = {
    ...SCAN,
    found: SCAN.found.map((f) => (f.id === 'P-005' ? { ...f, transferIssue: REASON } : f)),
  };

  it('la lista muestra el motivo junto al proyecto, con texto y no solo color', async () => {
    await open(scanning(withIssue));

    const row = screen.getByRole('row', { name: /P-005/ });
    expect(within(row).getByText('Sin transferencia')).toBeTruthy();
    expect(within(row).getByText(REASON)).toBeTruthy();
    expect(within(screen.getByRole('row', { name: /P-014/ })).queryByText('Sin transferencia')).toBeNull();
    await expectNoViolations();
  });

  it('tras recuperar, el resultado avisa qué proyectos quedaron sin su transferencia y por qué', async () => {
    const apply = vi.fn(() => applied(['P-005', 'P-014'], [], [{ id: 'P-005', reason: REASON }]));
    await open(scanning(withIssue, apply));
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Recuperar 2 proyectos' }));

    const warning = await screen.findByRole('region', { name: 'Recuperados sin su transferencia' });
    expect(within(warning).getByText('P-005')).toBeTruthy();
    expect(within(warning).getByText(new RegExp(REASON.slice(0, 40)))).toBeTruthy();
    await expectNoViolations();
  });
});

describe('plantas: una copia con el Levantamiento ilegible se recupera sin él y se dice (CA-16)', () => {
  const REASON = 'El Levantamiento de esta copia no se puede leer. El resto del proyecto sí se lee.';

  it('lo marca al buscar y lo lista después de recuperar', async () => {
    const scan: ScanResult = {
      ...SCAN,
      found: SCAN.found.map((f) => (f.id === 'P-005' ? { ...f, plantIssue: REASON } : f)),
    };
    const apply = vi.fn(() =>
      ok({
        restored: ['P-005'],
        failed: [],
        transferIssues: [],
        plantIssues: [{ id: 'P-005', reason: REASON }],
      }),
    );
    await open(scanning(scan, apply));
    expect(screen.getByText('Sin Levantamiento')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Recuperar 2 proyectos' }));
    expect(await screen.findByRole('heading', { name: 'Recuperados sin su Levantamiento' })).toBeTruthy();
  });
});
