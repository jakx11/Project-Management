// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Client, ProjectSummary } from '../../../renderer/api';
import { err, expectNoViolations, fakeClient, ok, renderApp, setupState } from '../../../renderer/test-utils';

import { requiredFields } from '../../../renderer/test-utils';
afterEach(() => {
  window.location.hash = '';
});

const READY = setupState({ teamFolder: 'C:\\Equipo', teamFolderAvailable: true });

const summary = (patch: Partial<ProjectSummary> & Pick<ProjectSummary, 'id' | 'name'>): ProjectSummary => ({
  level: 'Estándar',
  health: 'Saludable',
  healthCause: null,
  projectType: null,
  status: 'Activo',
  publicationStatus: 'Publicado',
  lastPublishedAt: null,
  ...patch,
});

const PROJECTS: ProjectSummary[] = [
  summary({ id: 'P-016', name: 'Segmentación de red OT/IT', level: 'Estratégico' }),
  summary({
    id: 'P-014',
    name: 'Modernización SCADA Planta Umaña',
    level: 'Estratégico',
    health: 'Atención',
    healthCause: { signal: 'Riesgos', reason: '1 riesgo Medio sin cerrar' },
  }),
  summary({
    id: 'P-011',
    name: 'Historiador de datos de generación',
    health: 'Crítico',
    healthCause: { signal: 'Presupuesto', reason: '40,0 % ejecutado − 10,0 % de avance = 30,0 puntos' },
    publicationStatus: 'Pendiente de publicar',
  }),
  summary({ id: 'P-017', name: 'Telemetría de pozos', level: 'Sin clasificar', status: null }),
];

const ids = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((r) => within(r).getAllByRole('cell')[0]?.textContent);

describe('T022: Mis proyectos (CA-01)', () => {
  it('CA-01, CR-04: lista los proyectos por ID, con la frase de lo más urgente y el motivo de la salud bajo la píldora', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(READY) },
      projects: { list: () => ok(PROJECTS) },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/');
    await screen.findByRole('table');
    expect(ids()).toEqual(['P-011', 'P-014', 'P-016', 'P-017']);
    expect(screen.getByText(/Presupuesto: 40,0 % ejecutado/)).toBeTruthy();
    expect(screen.getByText(/Riesgos: 1 riesgo Medio sin cerrar/)).toBeTruthy();
    expect(screen.getByText('Pendiente de publicar')).toBeTruthy();
    expect(screen.getByText('Sin clasificar')).toBeTruthy();
    expect(screen.getByText('4 proyectos · 1 pendiente de publicar')).toBeTruthy();
    // La frase bajo el título responde la pregunta de la pantalla.
    expect(document.querySelector('.sub')?.textContent).toBe(
      'Primero P-011: está en Crítico por la señal de presupuesto (40,0 % ejecutado − 10,0 % de avance = 30,0 puntos). 1 más en Atención.',
    );
    expect(screen.getByRole('link', { name: 'Modernización SCADA Planta Umaña' }).getAttribute('href')).toBe(
      '#/p/P-014/resumen',
    );
    await expectNoViolations();
  });

  it('muestra el tipo bajo el nombre y la hora de publicación', async () => {
    const at = new Date(2026, 11, 2, 14, 32).toISOString();
    const client = fakeClient({
      setup: { getState: () => ok(READY) },
      projects: {
        list: () =>
          ok([summary({ id: 'P-001', name: 'Red', projectType: 'Infraestructura OT', lastPublishedAt: at })]),
      },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/');
    await screen.findByRole('table');
    expect(screen.getByText('Infraestructura OT')).toBeTruthy();
    expect(screen.getByText('Publicado 2026-12-02 14:32')).toBeTruthy();
  });

  it('si el IPC lanza una excepción, sale el estado de error con «Reintentar» (no se queda cargando)', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(READY) },
      projects: { list: () => Promise.reject(new Error('canal caído')) },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/');
    expect((await screen.findByRole('alert')).textContent).toContain('No se pudo leer la lista');
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
  });

  it('el estado de salud va en texto, no solo en color', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(READY) },
      projects: { list: () => ok(PROJECTS) },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/');
    await screen.findByRole('table');
    const row = within(screen.getByRole('table')).getByText('P-011').closest('tr') as HTMLElement;
    expect(within(row).getByText('Crítico')).toBeTruthy();
  });

  it('ordena por la columna que se pulsa y marca aria-sort', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(READY) },
      projects: { list: () => ok(PROJECTS) },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/');
    await screen.findByRole('table');
    // CR-04: abre ya ordenado por ID ascendente.
    expect(ids()).toEqual(['P-011', 'P-014', 'P-016', 'P-017']);
    expect(screen.getByRole('columnheader', { name: 'ID' }).getAttribute('aria-sort')).toBe('ascending');
    await userEvent.click(screen.getByRole('button', { name: 'ID' }));
    expect(ids()).toEqual(['P-017', 'P-016', 'P-014', 'P-011']);
    expect(screen.getByRole('columnheader', { name: 'ID' }).getAttribute('aria-sort')).toBe('descending');
  });

  it('todos Saludables: la frase lo dice', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(READY) },
      projects: { list: () => ok([PROJECTS[0] as ProjectSummary]) },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/');
    await screen.findByRole('table');
    expect(document.querySelector('.sub')?.textContent).toBe('Todos sus proyectos están Saludables.');
  });

  it('vacío: dice qué hacer y enlaza a recuperar', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(READY) },
      projects: { list: () => ok([]) },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/');
    expect(await screen.findByText('Aún no tiene proyectos en esta app.')).toBeTruthy();
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: 'Recuperar mis proyectos' }),
    ).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    await expectNoViolations();
  });

  it('cargando: esqueleto con la forma final, marcado como ocupado', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(READY) },
      projects: { list: () => new Promise(() => undefined) },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/');
    await screen.findByRole('heading', { name: 'Proyectos en su app' });
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect((screen.getByRole('button', { name: 'Nuevo proyecto' }) as HTMLButtonElement).disabled).toBe(true);
    await expectNoViolations();
  });

  it('error al leer: dice qué pasó y «Reintentar» vuelve a pedir la lista', async () => {
    const list = vi
      .fn()
      .mockImplementationOnce(() => err('Unexpected', 'No se pudo leer la lista.'))
      .mockImplementation(() => ok(PROJECTS));
    const client = fakeClient({
      setup: { getState: () => ok(READY) },
      projects: { list },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/');
    expect((await screen.findByRole('alert')).textContent).toContain('No se pudo leer la lista.');
    await expectNoViolations();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('table')).toBeTruthy();
  });

  it('base dañada: mensaje en español, sin tocar la lista, y enlace a «Recuperar mis proyectos»', async () => {
    const list = vi.fn();
    const client = fakeClient({
      setup: {
        getState: () =>
          ok(
            setupState({
              dbState: 'MigrationFailed',
              dbCause: 'corrupt',
              dbError: 'No se pudo actualizar la base a la versión 2.',
            }),
          ),
      },
      projects: { list },
    });
    renderApp(client, '#/');
    expect(await screen.findByText('Base no disponible')).toBeTruthy();
    expect(screen.getByText(/No se pudo actualizar la base a la versión 2\./)).toBeTruthy();
    expect(
      within(screen.getByRole('main'))
        .getByRole('link', { name: 'Recuperar mis proyectos' })
        .getAttribute('href'),
    ).toBe('#/recuperar');
    expect((screen.getByRole('button', { name: 'Nuevo proyecto' }) as HTMLButtonElement).disabled).toBe(true);
    expect(list).not.toHaveBeenCalled();
    await expectNoViolations();
  });

  it('T031: base de una versión más nueva: pide actualizar la app y no enlaza a reconstruir', async () => {
    const client = fakeClient({
      setup: {
        getState: () =>
          ok(
            setupState({
              dbState: 'MigrationFailed',
              dbCause: 'newerVersion',
              dbError: 'La base de datos es de una versión más nueva (3) que la que entiende esta app (1).',
            }),
          ),
      },
    });
    renderApp(client, '#/');
    expect(await screen.findByText('Actualice la app')).toBeTruthy();
    const main = within(screen.getByRole('main'));
    expect(main.queryByRole('link', { name: 'Recuperar mis proyectos' })).toBeNull();
    expect(main.queryByRole('button', { name: 'Reintentar' })).toBeNull();
    expect(screen.getByText(/no se movió ni se borró nada/)).toBeTruthy();
    await expectNoViolations();
  });

  it('T031: fallo pasajero: «Reintentar» vuelve a leer el estado y, si la base abre, muestra la lista', async () => {
    const getState = vi
      .fn()
      .mockReturnValueOnce(
        ok(
          setupState({ dbState: 'MigrationFailed', dbCause: 'transient', dbError: 'La base está ocupada.' }),
        ),
      )
      .mockReturnValue(ok(READY));
    const client = fakeClient({
      setup: { getState },
      projects: { list: () => ok(PROJECTS) },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/');
    expect(await screen.findByText('Problema pasajero')).toBeTruthy();
    const main = within(screen.getByRole('main'));
    expect(main.queryByRole('link', { name: 'Recuperar mis proyectos' })).toBeNull();
    await expectNoViolations();
    await userEvent.click(main.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('table')).toBeTruthy();
    expect(getState).toHaveBeenCalledTimes(2);
  });

  it('con la carpeta no disponible: avisa, no deja crear y enlaza a elegirla', async () => {
    const client = fakeClient({
      setup: { getState: () => ok({ ...READY, teamFolderAvailable: false }) },
      projects: { list: () => ok(PROJECTS) },
      teamFolder: { problems: () => err('NoTeamFolder', 'La carpeta del equipo no está disponible.') },
    });
    renderApp(client, '#/');
    await screen.findByRole('table');
    expect(screen.getByText('Sin carpeta')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Elegir carpeta' }).getAttribute('href')).toBe('#/carpeta');
    expect((screen.getByRole('button', { name: 'Nuevo proyecto' }) as HTMLButtonElement).disabled).toBe(true);
    await expectNoViolations();
  });
});

describe('T022: nuevo proyecto (CA-01, CA-25)', () => {
  const open = async (create = vi.fn(() => ok({ id: 'P-018' } as never)), proposeId = () => ok('P-018')) => {
    const client = fakeClient({
      setup: { getState: () => ok(READY) },
      projects: { list: () => ok(PROJECTS), proposeId, create },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/');
    await screen.findByRole('table');
    await userEvent.click(screen.getByRole('button', { name: 'Nuevo proyecto' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo proyecto' });
    await waitFor(() =>
      expect((within(dialog).getByLabelText('ID del proyecto') as HTMLInputElement).value).toBe('P-018'),
    );
    return { dialog, create };
  };

  it('CA-25: propone el siguiente ID libre, el foco va al primer campo y crea con el nombre', async () => {
    const { dialog, create } = await open();
    expect(document.activeElement).toBe(within(dialog).getByLabelText('ID del proyecto'));
    await userEvent.type(within(dialog).getByLabelText('Nombre del proyecto'), '  Red nueva ');
    await userEvent.type(within(dialog).getByLabelText('Tipo de proyecto'), 'Infraestructura OT');
    await expectNoViolations();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crear proyecto' }));
    expect(create).toHaveBeenCalledWith(
      'P-018',
      expect.objectContaining({
        name: 'Red nueva',
        projectType: 'Infraestructura OT',
        businessOwner: null,
        status: 'Activo',
      }),
    );
    await waitFor(() => expect(window.location.hash).toBe('#/p/P-018/resumen'));
  });

  it('sin nombre no llama al servicio y lo dice bajo el campo', async () => {
    const { dialog, create } = await open();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crear proyecto' }));
    expect(create).not.toHaveBeenCalled();
    const field = within(dialog).getByLabelText('Nombre del proyecto');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(within(dialog).getByText('El nombre del proyecto es obligatorio.')).toBeTruthy();
    await expectNoViolations();
  });

  it('un ID repetido dice cuál es el siguiente libre y no cierra el diálogo', async () => {
    const create = vi.fn(() => err('DuplicateId', 'Ese ID ya lo usa otro proyecto.'));
    const { dialog } = await open(create as never);
    await userEvent.type(within(dialog).getByLabelText('Nombre del proyecto'), 'Red');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crear proyecto' }));
    expect(await within(dialog).findByText('P-018 ya existe. El siguiente libre es P-018.')).toBeTruthy();
    expect(within(dialog).getByLabelText('ID del proyecto').getAttribute('aria-invalid')).toBe('true');
    expect(window.location.hash).toBe('#/');
  });

  it('errores de validación del servicio salen bajo el nombre', async () => {
    const create = vi.fn(() =>
      Promise.resolve({
        ok: false as const,
        code: 'Validation',
        message: 'Corrija los datos para guardar.',
        issues: [{ field: 'general.name', message: 'El nombre del proyecto es obligatorio.' }],
      }),
    );
    const { dialog } = await open(create as never);
    await userEvent.type(within(dialog).getByLabelText('Nombre del proyecto'), 'x');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crear proyecto' }));
    expect(await within(dialog).findByText('El nombre del proyecto es obligatorio.')).toBeTruthy();
  });

  it('Escape cierra el diálogo', async () => {
    await open();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('T022: ID repetido en la carpeta del equipo (CA-26)', () => {
  const clash = {
    file: 'C:\\Equipo\\jmejia\\pmo-proyecto\\P-005.json',
    reason: 'El ID P-005 está repetido en la carpeta del equipo (jmejia, landino).',
    duplicateId: 'P-005',
  };
  const start = (reassignId = vi.fn(() => ok(null))) => {
    const list = vi.fn(() =>
      ok([summary({ id: 'P-005', name: 'Reemplazo de relés' }), PROJECTS[0] as ProjectSummary]),
    );
    const client = fakeClient({
      setup: { getState: () => ok(READY) },
      projects: { list, proposeId: () => ok('P-019'), reassignId },
      teamFolder: { problems: () => ok([clash]) },
    });
    renderApp(client, '#/');
    return { reassignId, list };
  };

  it('CA-26: avisa del choque y deja reasignar con el siguiente ID libre; después recarga la lista', async () => {
    const { reassignId, list } = start();
    expect(await screen.findByText('ID repetido')).toBeTruthy();
    await expectNoViolations();
    await userEvent.click(screen.getByRole('button', { name: 'Reasignar ID' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect((within(dialog).getByLabelText('ID nuevo') as HTMLInputElement).value).toBe('P-019'),
    );
    expect(requiredFields(dialog)).toEqual(['ID nuevo']);
    expect(within(dialog).getByText('Campo obligatorio')).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cambiar a P-019' }));
    expect(reassignId).toHaveBeenCalledWith('P-005', 'P-019');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('si el choque no es de la persona, el motivo del servicio se ve en el diálogo', async () => {
    start(vi.fn(() => err('NotOwnConflict', 'El choque es entre copias de otras personas.')));
    await userEvent.click(await screen.findByRole('button', { name: 'Reasignar ID' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect((within(dialog).getByLabelText('ID nuevo') as HTMLInputElement).value).toBe('P-019'),
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cambiar a P-019' }));
    expect((await within(dialog).findByRole('alert')).textContent).toContain('otras personas');
  });

  it('hallazgo (a): una sola copia, de otra persona, con el ID del proyecto dice que quedó pendiente y qué hacer', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(READY) },
      projects: { list: () => ok([summary({ id: 'P-005', name: 'Reemplazo de relés' })]) },
      teamFolder: {
        problems: () =>
          ok([
            {
              file: 'C:\\Equipo\\pmo-proyecto\\P-005.json',
              reason: 'El ID P-005 ya lo usa una copia publicada de luis.mora.',
              duplicateId: 'P-005',
            },
          ]),
      },
    });
    renderApp(client, '#/');

    expect(await screen.findByText('ID repetido')).toBeTruthy();
    expect(
      screen.getByText(
        /ya lo usa una copia publicada de otra persona\. Su proyecto queda pendiente de publicar/,
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reasignar ID' })).toBeTruthy();
    await expectNoViolations();
  });

  it('un choque de un ID que no es de la app no se ofrece reasignar', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(READY) },
      projects: { list: () => ok([PROJECTS[0] as ProjectSummary]) },
      teamFolder: { problems: () => ok([clash]) },
    });
    renderApp(client, '#/');
    await screen.findByRole('table');
    expect(screen.queryByText('ID repetido')).toBeNull();
  });
});

describe('T233: entradas «Importar desde Excel» en Mis proyectos y en «Nuevo proyecto» (D1)', () => {
  const importClient = (inspect: Client['import']['inspect']) =>
    fakeClient({
      setup: { getState: () => ok(READY) },
      projects: { list: () => ok(PROJECTS), proposeId: () => ok('P-020') },
      teamFolder: { problems: () => ok([]) },
      import: { status: () => ok({ undo: null }), inspect },
    });

  it('el botón junto a «Nuevo proyecto» abre la importación y llama a import.inspect con target null', async () => {
    const user = userEvent.setup();
    const inspect = vi.fn(() => ok({ canceled: true as const }));
    renderApp(importClient(inspect), '#/');
    await screen.findByRole('table');
    await user.click(screen.getByRole('button', { name: 'Importar desde Excel' }));
    await waitFor(() => expect(window.location.hash).toBe('#/importar'));
    await user.click(await screen.findByRole('button', { name: 'Elegir archivo .xlsx' }));
    expect(inspect).toHaveBeenCalledWith({ target: null });
    await expectNoViolations();
  });

  it('el diálogo «Nuevo proyecto» ofrece «Desde Excel» y lleva a la misma importación', async () => {
    const user = userEvent.setup();
    const inspect = vi.fn(() => ok({ canceled: true as const }));
    renderApp(importClient(inspect), '#/');
    await screen.findByRole('table');
    await user.click(screen.getByRole('button', { name: 'Nuevo proyecto' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo proyecto' });
    expect(within(dialog).getByText('Desde Excel')).toBeTruthy();
    expect(within(dialog).getByText('¿Ya lo tiene en un libro PULSE?')).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Importar desde Excel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(window.location.hash).toBe('#/importar');
    await user.click(await screen.findByRole('button', { name: 'Elegir archivo .xlsx' }));
    expect(inspect).toHaveBeenCalledWith({ target: null });
  });
});

describe('CA-03: eliminar desde «Mis proyectos»', () => {
  const start = (del = vi.fn(() => ok(null))) => {
    const list = vi
      .fn()
      .mockReturnValueOnce(
        ok([summary({ id: 'P-003', name: 'Planta Norte' }), PROJECTS[0] as ProjectSummary]),
      )
      .mockReturnValue(ok([PROJECTS[0] as ProjectSummary]));
    const client = fakeClient({
      setup: { getState: () => ok(READY) },
      projects: { list, proposeId: () => ok('P-019'), delete: del },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/');
    return { del, list };
  };

  it('cada fila trae un botón «Eliminar proyecto <ID>» con title, en una columna final', async () => {
    start();
    const button = await screen.findByRole('button', { name: 'Eliminar proyecto P-003' });
    expect(button.getAttribute('title')).toBe('Eliminar proyecto P-003');
    const row = button.closest('tr') as HTMLElement;
    const cells = within(row).getAllByRole('cell');
    expect(cells[cells.length - 1]?.contains(button)).toBe(true);
    expect(screen.getAllByRole('button', { name: /^Eliminar proyecto / })).toHaveLength(2);
  });

  it('«No» no elimina; «Sí» + «Eliminar por completo» elimina y recarga la lista', async () => {
    const { del, list } = start();
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar proyecto P-003' }));
    await userEvent.click(screen.getByRole('button', { name: 'No' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(del).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Eliminar proyecto P-003' }));
    await userEvent.click(screen.getByRole('button', { name: 'Sí' }));
    expect(await screen.findByText(/Usted está eliminando el proyecto P-003 · Planta Norte,/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar por completo' }));
    expect(del).toHaveBeenCalledWith('P-003');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('button', { name: 'Eliminar proyecto P-003' })).toBeNull();
  });
});

describe('CA-17: «Nuevo proyecto» pregunta si es de Plantas Nuevas', () => {
  const open = async () => {
    const create = vi.fn(() => ok({ id: 'P-019' }));
    const client = fakeClient({
      setup: { getState: () => ok(READY) },
      projects: { list: () => ok([]), proposeId: () => ok('P-019'), create: create as never },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/');
    await userEvent.click(await screen.findByRole('button', { name: 'Nuevo proyecto' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo proyecto' });
    await waitFor(() =>
      expect((within(dialog).getByLabelText('ID del proyecto') as HTMLInputElement).value).toBe('P-019'),
    );
    return { dialog, create };
  };

  it('por defecto es «No», sin error y con «Crear proyecto» habilitado', async () => {
    const { dialog } = await open();
    const toggle = within(dialog).getByRole('switch', { name: '¿Es proyecto de Plantas Nuevas?' });
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(
      (within(dialog).getByRole('button', { name: 'Crear proyecto' }) as HTMLButtonElement).disabled,
    ).toBe(false);
  });

  it('«Sí» explica que nace con el Levantamiento, sin modo de cronograma, y deja crear; «No» lo restablece', async () => {
    const { dialog } = await open();
    const toggle = within(dialog).getByRole('switch', { name: '¿Es proyecto de Plantas Nuevas?' });
    await userEvent.click(toggle);
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(within(dialog).getByText(/Nace con el Levantamiento en blanco/)).toBeTruthy();
    expect(within(dialog).queryByRole('radio', { name: 'Sin cronograma' })).toBeNull();
    const submit = within(dialog).getByRole('button', { name: 'Crear proyecto' }) as HTMLButtonElement;
    expect(submit.disabled).toBe(false);
    await userEvent.click(toggle);
    expect(within(dialog).getByRole('radio', { name: 'Sin cronograma' })).toBeTruthy();
  });
});

describe('CA-04, CA-12: «Nuevo proyecto» lleva todos los datos generales y el modo de cronograma', () => {
  const open = async () => {
    const create = vi.fn(() => ok({ id: 'P-019' }));
    const client = fakeClient({
      setup: { getState: () => ok(READY) },
      projects: { list: () => ok([]), proposeId: () => ok('P-019'), create: create as never },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/');
    await userEvent.click(await screen.findByRole('button', { name: 'Nuevo proyecto' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo proyecto' });
    await waitFor(() =>
      expect((within(dialog).getByLabelText('ID del proyecto') as HTMLInputElement).value).toBe('P-019'),
    );
    return { dialog, create };
  };

  it('CA-04: trae los campos de Datos generales, agrupados como allí', async () => {
    const { dialog } = await open();
    for (const group of ['Proyecto', 'Personas', 'Fechas y presupuesto', 'Seguimiento'])
      expect(within(dialog).getByText(group)).toBeTruthy();
    for (const label of [
      'Nombre del proyecto',
      'Tipo de proyecto',
      'Fase actual',
      'Estado',
      'Ubicación',
      'Dueño del negocio',
      'Patrocinador',
      'Gerente de proyecto',
      'Socio de negocio de TI',
      'Inicio planificado del proyecto',
      'Fin planificado del proyecto',
      'Presupuesto aprobado',
      'Presupuesto ejecutado',
      'Decisión pendiente',
      'Comentario de estado',
    ])
      expect(within(dialog).getByLabelText(label)).toBeTruthy();
    await expectNoViolations();
  });

  it('CA-04: con todos los campos se guarda lo mismo que guardaría «Datos generales»', async () => {
    const { dialog, create } = await open();
    const type = (label: string, text: string) => userEvent.type(within(dialog).getByLabelText(label), text);
    await type('Nombre del proyecto', 'Red nueva');
    await type('Tipo de proyecto', 'Infraestructura OT');
    await userEvent.selectOptions(within(dialog).getByLabelText('Fase actual'), 'Ejecución');
    await userEvent.selectOptions(within(dialog).getByLabelText('Estado'), 'En pausa');
    await type('Ubicación', 'Planta Umaña');
    await type('Dueño del negocio', 'Ana Pérez');
    await type('Patrocinador', 'Luis Mora');
    await type('Gerente de proyecto', 'Rosa Díaz');
    await type('Socio de negocio de TI', 'Kevin Matute');
    await type('Inicio planificado del proyecto', '2027-01-04');
    await type('Fin planificado del proyecto', '2027-07-03');
    await type('Presupuesto aprobado', '420.000');
    await type('Presupuesto ejecutado', '31,5');
    await type('Decisión pendiente', 'Aprobar FAT');
    await type('Comentario de estado', 'En pruebas');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crear proyecto' }));
    expect(create).toHaveBeenCalledWith('P-019', {
      name: 'Red nueva',
      projectType: 'Infraestructura OT',
      phase: 'Ejecución',
      status: 'En pausa',
      location: 'Planta Umaña',
      businessOwner: 'Ana Pérez',
      sponsor: 'Luis Mora',
      projectManager: 'Rosa Díaz',
      itBusinessPartner: 'Kevin Matute',
      startDate: '2027-01-04',
      plannedEndDate: '2027-07-03',
      approvedBudgetUsd: 420000,
      executedBudgetUsd: 31.5,
      pendingDecision: 'Aprobar FAT',
      statusComment: 'En pruebas',
      scheduleProgressPct: null,
      scheduleMode: 'con',
      actualStartDate: null,
      actualEndDate: null,
    });
  });

  it('CA-04: un número mal escrito se marca bajo su campo y no llama al servicio', async () => {
    const { dialog, create } = await open();
    await userEvent.type(within(dialog).getByLabelText('Nombre del proyecto'), 'Red');
    await userEvent.type(within(dialog).getByLabelText('Presupuesto aprobado'), '1.2');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crear proyecto' }));
    expect(create).not.toHaveBeenCalled();
    expect(within(dialog).getByLabelText('Presupuesto aprobado').getAttribute('aria-invalid')).toBe('true');
  });

  it('CA-04: el diálogo se desplaza por dentro en pantallas bajas (el cuadro no se sale de la ventana)', async () => {
    const { dialog } = await open();
    // jsdom no calcula estilos de hojas CSS: se comprueba que el cuadro es el `.dialog` con desplazamiento propio.
    expect(dialog.className).toContain('dialog');
    const css = readFileSync(path.resolve(__dirname, '../../../renderer/pulse.css'), 'utf8');
    expect(css).toMatch(/\.dialog \{[^}]*max-height: calc\(100vh - 32px\);[^}]*overflow: auto;/);
  });

  it('CA-12: por defecto es «Con cronograma», accesible como grupo de opciones, y no pide fechas reales', async () => {
    const { dialog } = await open();
    const group = within(dialog).getByRole('group', { name: 'Cronograma del proyecto' });
    expect((within(group).getByLabelText('Con cronograma') as HTMLInputElement).checked).toBe(true);
    expect((within(group).getByLabelText('Sin cronograma') as HTMLInputElement).checked).toBe(false);
    expect(within(dialog).queryByLabelText('Inicio real')).toBeNull();
    expect(within(dialog).queryByLabelText('Fin real')).toBeNull();
  });

  it('CA-12: con «Sin cronograma» aparecen Inicio real y Fin real y el proyecto se crea en modo «sin»', async () => {
    const { dialog, create } = await open();
    await userEvent.type(within(dialog).getByLabelText('Nombre del proyecto'), 'Sin plan');
    await userEvent.click(within(dialog).getByLabelText('Sin cronograma'));
    await userEvent.type(within(dialog).getByLabelText('Inicio real'), '2027-02-01');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crear proyecto' }));
    expect(create).toHaveBeenCalledWith(
      'P-019',
      expect.objectContaining({
        name: 'Sin plan',
        scheduleMode: 'sin',
        actualStartDate: '2027-02-01',
        actualEndDate: null,
      }),
    );
  });
});

describe('CR-01 a CR-03: proyecto nuevo y reasignar ID dicen qué es obligatorio', () => {
  it('solo el ID y el nombre, con su leyenda, y el texto nuevo', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(READY) },
      projects: { list: () => ok(PROJECTS), proposeId: () => ok('P-018') },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/');
    await screen.findByRole('table');
    await userEvent.click(screen.getByRole('button', { name: 'Nuevo proyecto' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo proyecto' });
    expect(requiredFields(dialog)).toEqual(['ID del proyecto', 'Nombre del proyecto']);
    expect(within(dialog).getAllByText('Campo obligatorio')).toHaveLength(1);
    expect(dialog.textContent).toContain(
      'Cree un nuevo proyecto (con el nombre es suficiente para empezar).',
    );
    expect(dialog.textContent).not.toContain('Con el nombre basta');
  });
});

describe('reporte ejecutivo (spec reporte-ejecutivo, criterio 8)', () => {
  const show = (patch: Partial<typeof READY>) => {
    const client = fakeClient({
      setup: { getState: () => ok({ ...READY, ...patch }) },
      projects: { list: () => ok(PROJECTS) },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client, '#/');
  };

  it('si la última escritura falló, avisa y dice que se reintenta sola', async () => {
    show({ executiveReport: true, executiveReportFailed: true });
    const alert = await screen.findByText(/No se pudo actualizar el reporte ejecutivo/);
    expect(alert.textContent).toMatch(/reintenta sola/);
  });

  it('sin fallo no muestra nada', async () => {
    show({ executiveReport: true, executiveReportFailed: false });
    await screen.findByText('Segmentación de red OT/IT');
    expect(screen.queryByText(/No se pudo actualizar el reporte ejecutivo/)).toBeNull();
  });
});
