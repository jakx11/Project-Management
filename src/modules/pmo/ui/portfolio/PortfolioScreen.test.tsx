// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Client, Result } from '../../../../renderer/api';
import {
  err,
  expectNoViolations,
  fakeClient,
  ok,
  renderApp,
  setupState,
  PDF_DOC,
} from '../../../../renderer/test-utils';
import { NO_FILTERS } from '../../portfolio/aggregate-types';
import { mergeProjects } from '../../portfolio/merge';
import type { LoadResult } from '../../portfolio/model';
import { sampleSet } from './plant-fixtures';
import { PortfolioScreen } from './PortfolioScreen';
import { TABS } from './tabs';
import { highRisk, loadResult, portfolioProject } from './test-fixtures';

// T115: armazón del Tablero (boceto aprobado 2026-12-06; AC8, AC11, EDGE-2): carga al abrir, al volver y cada 3 min,
// estados, pestañas por teclado, filtros que se reinician y última pestaña recordada.

const THREE_MINUTES = 3 * 60 * 1000;

const two = [
  portfolioProject('P-001', { general: { projectManager: 'Ana' }, raid: [highRisk('R-1')] }),
  portfolioProject('P-002', { general: { projectManager: 'Beto' } }),
  portfolioProject('P-003', { general: { status: 'Cerrado', projectManager: 'Ana' } }),
];
const good = (): LoadResult => loadResult(two);

const folderReady = setupState({ teamFolder: 'C:\\Equipo\\PMO', teamFolderAvailable: true });

const clientWith = (load: () => Promise<Result<LoadResult>>, extra: Parameters<typeof fakeClient>[0] = {}) =>
  fakeClient({ ...extra, portfolio: { load } });

function show(client: Client, onChanged: () => void = () => undefined) {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  return render(
    <main>
      <PortfolioScreen client={client} onChanged={onChanged} />
    </main>,
  );
}

const tab = (name: RegExp | string) => screen.getByRole('tab', { name });
const selected = () => screen.getAllByRole('tab').find((t) => t.getAttribute('aria-selected') === 'true');

/** Una lectura que el test resuelve cuando quiere. */
function deferred() {
  let resolve!: (r: Result<LoadResult>) => void;
  const promise = new Promise<Result<LoadResult>>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

beforeEach(() => {
  window.localStorage.clear();
  // Solo el reloj de pared: así «Leído hoy 09:42» es estable y los temporizadores reales siguen andando.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 6, 9, 42) });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.location.hash = '';
  delete document.documentElement.dataset.theme;
  vi.restoreAllMocks();
});

describe('T115: carga del Tablero', () => {
  it('al abrir lee una vez y muestra titular, fecha de corte, hora de lectura y archivos', async () => {
    const load = vi.fn(() => ok(good()));
    show(clientWith(load));
    expect(await screen.findByRole('heading', { level: 1, name: 'Tablero del portafolio' })).toBeTruthy();
    await screen.findByRole('tablist', { name: 'Secciones del Tablero' });
    expect(load).toHaveBeenCalledTimes(1);
    // Titular de los no cerrados: 2 proyectos, el de riesgo Alto es Crítico.
    expect(screen.getByRole('heading', { level: 2, name: /1 crítico/ })).toBeTruthy();
    const header = screen.getByRole('banner');
    expect(header.textContent).toContain('2 proyectos visibles de 3');
    expect(header.textContent).toContain('Fecha de corte: 6 dic 2026');
    expect(header.textContent).toContain('Leído hoy 09:42');
    expect(header.textContent).toContain('1 archivo');
  });

  it('al volver a la ventana (foco) y al hacerse visible el documento vuelve a leer; oculto no', async () => {
    const load = vi.fn(() => ok(good()));
    show(clientWith(load));
    await screen.findByRole('tablist');
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    visibility.mockReturnValue('hidden');
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(load).toHaveBeenCalledTimes(2);
    visibility.mockReturnValue('visible');
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await waitFor(() => expect(load).toHaveBeenCalledTimes(3));
  });

  it('cada 3 minutos vuelve a leer, y deja de hacerlo al cerrar la pantalla', async () => {
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'], now: new Date(2026, 11, 6, 9, 42) });
    const load = vi.fn(() => ok(good()));
    const view = show(clientWith(load));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(load).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(THREE_MINUTES - 1);
    });
    expect(load).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(load).toHaveBeenCalledTimes(2);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(THREE_MINUTES);
    });
    expect(load).toHaveBeenCalledTimes(3);
    view.unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(THREE_MINUTES * 2);
    });
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('no lanza otra lectura si hay una en curso (foco, botón Actualizar y reloj incluidos)', async () => {
    const first = deferred();
    const load = vi.fn<() => Promise<Result<LoadResult>>>().mockReturnValueOnce(first.promise);
    load.mockImplementation(() => ok(good()));
    show(clientWith(load));
    expect(load).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status').textContent).toContain('Leyendo la carpeta del equipo');
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
      window.dispatchEvent(new Event('focus'));
    });
    expect(load).toHaveBeenCalledTimes(1);
    await act(async () => {
      first.resolve({ ok: true, value: good() });
    });
    await screen.findByRole('tablist');
    await userEvent
      .setup({ advanceTimers: vi.advanceTimersByTime })
      .click(screen.getByRole('button', { name: 'Actualizar' }));
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
  });

  it('una lectura que falla con excepción no rompe la pantalla y se trata como carpeta no disponible', async () => {
    show(clientWith(() => Promise.reject(new Error('EBUSY C:\\ruta\\interna'))));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('No pudimos abrir la carpeta del equipo');
    expect(document.body.textContent).not.toContain('EBUSY');
  });
});

describe('T115: estados', () => {
  it('mientras lee muestra «Leyendo…» sin tabs ni titular', async () => {
    const pending = deferred();
    show(clientWith(() => pending.promise));
    expect(screen.getByRole('status').textContent).toContain('Leyendo la carpeta del equipo');
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(document.querySelector('[aria-busy="true"]')).toBeTruthy();
    await expectNoViolations();
  });

  it('carpeta sin proyectos: mensaje con los pasos para cargarlos, no error', async () => {
    show(clientWith(() => ok(loadResult([]))));
    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'La carpeta del equipo todavía no tiene proyectos',
      }),
    ).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.getByText(/Publicar/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Actualizar' })).toBeTruthy();
    // Sin archivos ilegibles no se pinta la tabla «No se pudo leer» vacía (C2).
    expect(screen.queryByRole('table', { name: 'No se pudo leer' })).toBeNull();
    await expectNoViolations();
  });

  it('carpeta sin proyectos pero con archivos ilegibles: lista cada archivo con su motivo y mantiene los pasos', async () => {
    const problems = [
      { file: 'Equipo/Plan antiguo.xlsm', reason: 'Los libros .xlsm no se leen: guárdalo como .xlsx.' },
      { file: 'C:\\Equipo\\Con clave.xlsx', reason: 'El libro tiene contraseña.' },
    ];
    show(clientWith(() => ok(loadResult([], { problems }))));
    await screen.findByRole('heading', {
      level: 2,
      name: 'La carpeta del equipo todavía no tiene proyectos',
    });
    const table = screen.getByRole('table', { name: 'No se pudo leer' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['Archivo', 'Estado', 'Motivo']);
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.textContent).toContain('Equipo/Plan antiguo.xlsm');
    expect(rows[0]?.textContent).toContain('Los libros .xlsm no se leen: guárdalo como .xlsx.');
    expect(rows[0]?.textContent).toContain('No se pudo leer');
    expect(rows[1]?.textContent).toContain('Con clave.xlsx');
    expect(rows[1]?.textContent).not.toContain('C:');
    expect(rows[1]?.textContent).toContain('El libro tiene contraseña.');
    expect(screen.getByText(/Publicar/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Actualizar' })).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
    await expectNoViolations();
  });

  it('sin carpeta configurada ofrece «Elegir carpeta», la elige y vuelve a leer', async () => {
    let calls = 0;
    const load = vi.fn(() => (calls++ === 0 ? err('NoTeamFolder', 'sin carpeta') : ok(good())));
    const chooseTeamFolder = vi.fn(() => ok('C:\\Equipo'));
    const onChanged = vi.fn();
    show(clientWith(load, { setup: { chooseTeamFolder } }), onChanged);
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Elija la carpeta del equipo' }),
    ).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    await expectNoViolations();
    await userEvent.click(screen.getByRole('button', { name: 'Elegir carpeta' }));
    expect(chooseTeamFolder).toHaveBeenCalledTimes(1);
    expect(onChanged).toHaveBeenCalledTimes(1);
    await screen.findByRole('tablist');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('si la persona cancela el cuadro de carpeta no pasa nada ni se muestra error', async () => {
    const chooseTeamFolder = vi.fn(() => err('Cancelled', 'cancelado'));
    const onChanged = vi.fn();
    show(
      clientWith(() => err('NoTeamFolder', 'x'), { setup: { chooseTeamFolder } }),
      onChanged,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Elegir carpeta' }));
    expect(onChanged).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('si elegir la carpeta falla muestra el motivo en español', async () => {
    const chooseTeamFolder = vi.fn(() => err('Invalid', 'Esa carpeta no se puede usar.'));
    show(clientWith(() => err('NoTeamFolder', 'x'), { setup: { chooseTeamFolder } }));
    await userEvent.click(await screen.findByRole('button', { name: 'Elegir carpeta' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Esa carpeta no se puede usar.');
  });

  it('carpeta no disponible explica qué revisar sin ruta ni error crudo y ofrece reintentar', async () => {
    let calls = 0;
    const load = vi.fn(() =>
      calls++ === 0 ? err('Unavailable', 'ENOENT: C:\\Users\\x\\OneDrive\\equipo') : ok(good()),
    );
    show(clientWith(load));
    const alert = await screen.findByRole('alert');
    expect(
      within(alert).getByRole('heading', { name: 'No pudimos abrir la carpeta del equipo' }),
    ).toBeTruthy();
    expect(alert.textContent).toContain('OneDrive');
    expect(document.body.textContent).not.toContain('ENOENT');
    expect(document.body.textContent).not.toContain('C:\\');
    await expectNoViolations();
    await userEvent.click(within(alert).getByRole('button', { name: 'Reintentar' }));
    await screen.findByRole('tablist');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('un error tras una lectura buena conserva los datos y avisa que son de la última lectura', async () => {
    let calls = 0;
    const load = vi.fn(() => (calls++ === 0 ? ok(good()) : err('Unavailable', 'ENOENT: C:\\x')));
    show(clientWith(load));
    await screen.findByRole('tablist');
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    const notice = await screen.findByRole('status');
    expect(notice.textContent).toContain('Última lectura');
    expect(notice.textContent).toContain('No se pudo leer la carpeta ahora');
    expect(notice.textContent).toContain('hoy 09:42');
    expect(document.body.textContent).not.toContain('ENOENT');
    // Los datos siguen ahí.
    expect(screen.getByRole('tablist')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: /1 crítico/ })).toBeTruthy();
    await expectNoViolations();
    // Y al volver la carpeta el aviso desaparece.
    load.mockImplementation(() => ok(good()));
    await userEvent.click(within(notice).getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(screen.queryByText('Última lectura')).toBeNull());
  });

  it('si la carpeta deja de estar configurada tras una lectura buena, vuelve al estado «Elegir carpeta»', async () => {
    let calls = 0;
    const load = vi.fn(() => (calls++ === 0 ? ok(good()) : err('NoTeamFolder', 'x')));
    show(clientWith(load));
    await screen.findByRole('tablist');
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(await screen.findByRole('button', { name: 'Elegir carpeta' })).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
  });
});

describe('T115: pestañas, filtros y avisos', () => {
  it('registra las seis pestañas con sus rótulos y un componente cada una', () => {
    expect(TABS.map((t) => [t.key, t.label])).toEqual([
      ['portafolio', 'Portafolio'],
      ['proyecto', 'Proyecto'],
      ['riesgos', 'Riesgos'],
      ['hitos', 'Hitos y beneficios'],
      ['plantas', 'Plantas'],
      ['datos', 'Datos'],
    ]);
    expect(new Set(TABS.map((t) => t.Component)).size).toBe(6);
  });

  it('cada pestaña pinta un panel con su título y recibe las propiedades acordadas', async () => {
    show(clientWith(() => ok(good())));
    await screen.findByRole('tablist');
    for (const { key, label } of TABS) {
      await userEvent.click(tab(new RegExp(`^${label}`)));
      const panel = screen.getByRole('tabpanel');
      expect(panel.id).toBe(`panel-${key}`);
      expect(panel.getAttribute('aria-labelledby')).toBe(`tab-${key}`);
      // Las cinco pestañas ya tienen su contenido real: ninguna conserva el marcador provisional.
      expect(panel.querySelector('[data-tab-placeholder]')).toBeNull();
      expect(panel.querySelector('h2')).not.toBeNull();
    }
  });

  it('con flechas, Inicio y Fin cambia de pestaña con el foco, y da la vuelta', async () => {
    const user = userEvent.setup();
    show(clientWith(() => ok(good())));
    await screen.findByRole('tablist');
    expect(selected()?.textContent).toContain('Portafolio');
    expect(screen.getAllByRole('tab').map((t) => t.getAttribute('tabindex'))).toEqual([
      '0',
      '-1',
      '-1',
      '-1',
      '-1',
      '-1',
    ]);
    tab('Portafolio').focus();
    await user.keyboard('{ArrowRight}');
    expect(selected()?.textContent).toContain('Proyecto');
    expect(document.activeElement).toBe(selected());
    await user.keyboard('{End}');
    expect(selected()?.textContent).toContain('Datos');
    await user.keyboard('{ArrowRight}');
    expect(selected()?.textContent).toContain('Portafolio');
    await user.keyboard('{ArrowLeft}');
    expect(selected()?.textContent).toContain('Datos');
    await user.keyboard('{Home}');
    expect(selected()?.textContent).toContain('Portafolio');
    await user.keyboard('{Enter}');
    expect(selected()?.textContent).toContain('Portafolio');
  });

  it('los contadores de Riesgos, Hitos y Datos llevan número y nombre accesible', async () => {
    const withWarnings = loadResult(two, {
      problems: [{ file: 'roto.xlsx', reason: 'No es un libro de Excel válido.' }],
      warnings: ['Falta la hoja Parámetros: se usaron los estándar.'],
    });
    show(clientWith(() => ok(withWarnings)));
    await screen.findByRole('tablist');
    expect(within(tab(/^Riesgos/)).getByLabelText('1 riesgo Alto vigente').textContent).toBe('1');
    expect(within(tab(/^Datos/)).getByLabelText('2 avisos').textContent).toBe('2');
    expect(within(tab(/^Hitos y beneficios/)).queryByLabelText(/hito/)).toBeNull();
    expect(within(tab(/^Portafolio/)).queryByLabelText(/\d/)).toBeNull();
  });

  it('CR-14: con cronograma, el hito vencido del cronograma (no el de referencia) llega a la pestaña Hitos', async () => {
    const withSchedule = portfolioProject('P-010', {
      scheduleDigest: {
        taskCount: 2,
        globalPct: 10,
        started: true,
        milestones: [
          {
            id: 'H1',
            activity: 'Entrega',
            owner: null,
            plannedStart: null,
            plannedEnd: '2026-11-20',
            actualStart: null,
            effectivePct: 0,
            acceptanceCriteria: null,
          },
        ],
      },
    });
    show(clientWith(() => ok(loadResult([withSchedule]))));
    await screen.findByRole('tablist');
    expect(within(tab(/^Hitos y beneficios/)).getByLabelText('1 hito vencido').textContent).toBe('1');
    await userEvent.click(tab(/^Proyecto/));
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByText('Entrega')).toBeTruthy();
  });

  it('la barra de filtros cambia por pestaña: completa, selector de proyecto y ninguna en Datos', async () => {
    show(clientWith(() => ok(good())));
    await screen.findByRole('tablist');
    const bar = () => screen.queryByRole('form', { name: 'Filtros del Tablero' });
    for (const label of ['Archivo', 'Gerente', 'Tipo de proyecto', 'Nivel', 'Salud', 'Fecha de corte']) {
      expect(within(bar() as HTMLElement).getByLabelText(label)).toBeTruthy();
    }
    expect(within(bar() as HTMLElement).getByLabelText('Incluir cerrados')).toBeTruthy();
    expect(within(bar() as HTMLElement).queryByLabelText('Proyecto')).toBeNull();

    await userEvent.click(tab(/^Proyecto/));
    expect(within(bar() as HTMLElement).getByLabelText('Proyecto')).toBeTruthy();
    expect(within(bar() as HTMLElement).getByLabelText('Fecha de corte')).toBeTruthy();
    expect(within(bar() as HTMLElement).queryByLabelText('Gerente')).toBeNull();
    expect(within(bar() as HTMLElement).queryByLabelText('Incluir cerrados')).toBeNull();

    await userEvent.click(tab(/^Riesgos/));
    expect(within(bar() as HTMLElement).getByLabelText('Gerente')).toBeTruthy();

    await userEvent.click(tab(/^Datos/));
    expect(bar()).toBeNull();
  });

  it('los filtros recalculan lo que se ve y «Quitar filtros» los devuelve a su valor inicial', async () => {
    const user = userEvent.setup();
    show(clientWith(() => ok(good())));
    await screen.findByRole('tablist');
    const header = screen.getByRole('banner');
    await user.selectOptions(screen.getByLabelText('Gerente'), 'Ana');
    expect(header.textContent).toContain('1 proyecto visible de 3');
    await user.click(screen.getByLabelText('Incluir cerrados'));
    expect(header.textContent).toContain('2 proyectos visibles de 3');
    expect((screen.getByLabelText('Gerente') as HTMLSelectElement).options.length).toBeGreaterThan(2);
    await user.click(screen.getByRole('button', { name: 'Quitar filtros' }));
    expect((screen.getByLabelText('Gerente') as HTMLSelectElement).value).toBe('');
    expect((screen.getByLabelText('Incluir cerrados') as HTMLInputElement).checked).toBe(false);
    expect(header.textContent).toContain('2 proyectos visibles de 3');
  });

  it('archivo, tipo, nivel y salud filtran; el selector de proyecto de la pestaña Proyecto lista todos', async () => {
    const user = userEvent.setup();
    const mixed = loadResult([
      portfolioProject('P-001', { source: { file: 'a.xlsx', label: 'Equipo A' }, raid: [highRisk('R-1')] }),
      portfolioProject('P-002', {
        source: { file: 'b.xlsx', label: 'Equipo B' },
        general: { projectType: 'ERP' },
      }),
      portfolioProject('P-003', { general: { status: 'Cerrado' } }),
    ]);
    show(clientWith(() => ok(mixed)));
    await screen.findByRole('tablist');
    const header = screen.getByRole('banner');
    await user.selectOptions(screen.getByLabelText('Archivo'), 'Equipo B');
    expect(header.textContent).toContain('1 proyecto visible de 3');
    await user.click(screen.getByRole('button', { name: 'Quitar filtros' }));
    await user.selectOptions(screen.getByLabelText('Tipo de proyecto'), 'ERP');
    expect(header.textContent).toContain('1 proyecto visible de 3');
    await user.click(screen.getByRole('button', { name: 'Quitar filtros' }));
    await user.selectOptions(screen.getByLabelText('Nivel'), 'Estándar');
    expect(header.textContent).toContain('2 proyectos visibles de 3');
    await user.selectOptions(screen.getByLabelText('Salud'), 'Crítico');
    expect(header.textContent).toContain('1 proyecto visible de 3');

    await user.click(tab(/^Proyecto/));
    const picker = screen.getByRole('combobox', { name: 'Proyecto' }) as HTMLSelectElement;
    expect([...picker.options].map((o) => o.value)).toEqual(['P-001', 'P-002', 'P-003']);
    expect(picker.value).toBe('P-001');
    // La lista dice solo ID y nombre (spec reporte-ejecutivo); el cerrado se avisa en la ayuda de la opción.
    expect(picker.options[2]?.textContent).toMatch(/^P-003 · [^()]+$/);
    expect(picker.options[2]?.title).toBe('Proyecto cerrado');
    await user.selectOptions(picker, 'P-002');
    expect((screen.getByRole('combobox', { name: 'Proyecto' }) as HTMLSelectElement).value).toBe('P-002');
  });

  it('cambiar la fecha de corte la refleja en la cabecera; vaciarla vuelve a hoy', async () => {
    show(clientWith(() => ok(good())));
    await screen.findByRole('tablist');
    const cut = screen.getByLabelText('Fecha de corte') as HTMLInputElement;
    expect(cut.value).toBe('2026-12-06');
    fireEvent.change(cut, { target: { value: '2026-12-20' } });
    expect(screen.getByRole('banner').textContent).toContain('Fecha de corte: 20 dic 2026');
    fireEvent.change(cut, { target: { value: '' } });
    expect(screen.getByRole('banner').textContent).toContain('Fecha de corte: 6 dic 2026');
  });

  it('avisa del ID repetido y de los archivos que no se pudieron leer, con enlace a Datos', async () => {
    const a = portfolioProject('P-031·A', { sourceId: 'P-031', source: { file: 'a.xlsx', label: 'A' } });
    const b = portfolioProject('P-031·B', { sourceId: 'P-031', source: { file: 'b.xlsx', label: 'B' } });
    const result = loadResult([a, b], {
      problems: [
        { file: 'x.xlsx', reason: 'uno' },
        { file: 'y.xlsx', reason: 'dos' },
      ],
    });
    show(clientWith(() => ok(result)));
    await screen.findByRole('tablist');
    const notices = screen.getByRole('region', { name: 'Avisos del Tablero' });
    expect(notices.textContent).toContain('P-031 está en 2 archivos de autores distintos');
    expect(notices.textContent).toContain('P-031·A y P-031·B');
    expect(notices.textContent).toContain('2 archivos de la carpeta no se leyeron');
    await userEvent.click(within(notices).getByRole('button', { name: 'Ver en Datos' }));
    expect(selected()?.textContent).toContain('Datos');
  });

  it('un ID repetido entre dos archivos suma UN aviso en la pestaña Datos y se lista una vez (defecto T118)', async () => {
    const base = (author: string, file: string) =>
      portfolioProject('P-031', {
        sourceId: 'P-031',
        source: { file, label: author, author },
      });
    const merged = mergeProjects([base('Ortega', 'a.xlsx'), base('Pardo', 'b.xlsx')]);
    // Misma forma que entrega el lector: el aviso vive en los proyectos, no en `warnings`.
    const result = loadResult(merged.projects);
    show(clientWith(() => ok(result)));
    await screen.findByRole('tablist');
    const badge = within(tab(/^Datos/)).getByLabelText(/avisos?$/);
    expect(badge.textContent).toBe('1');
    await userEvent.click(tab(/^Datos/));
    const panel = screen.getByRole('tabpanel');
    expect(panel.querySelectorAll('[data-notice]')).toHaveLength(1);
  });

  it('sin avisos no hay región de avisos', async () => {
    show(clientWith(() => ok(good())));
    await screen.findByRole('tablist');
    expect(screen.queryByRole('region', { name: 'Avisos del Tablero' })).toBeNull();
  });

  it('axe: sin violaciones con datos, en cada pestaña', async () => {
    show(clientWith(() => ok(good())));
    await screen.findByRole('tablist');
    for (const { label } of TABS) {
      await userEvent.click(tab(new RegExp(`^${label}`)));
      await expectNoViolations();
    }
  }, 30_000); // cinco pestañas con contenido real y axe en cada una: con la suite en paralelo supera los 5 s por defecto
});

describe('T115: lo que se recuerda al reabrir', () => {
  it('restaura la última pestaña y deja los filtros en su valor inicial', async () => {
    const user = userEvent.setup();
    const client = clientWith(() => ok(good()));
    const first = show(client);
    await screen.findByRole('tablist');
    await user.click(tab(/^Riesgos/));
    await user.selectOptions(screen.getByLabelText('Gerente'), 'Ana');
    await user.click(screen.getByLabelText('Incluir cerrados'));
    first.unmount();

    show(client);
    await screen.findByRole('tablist');
    expect(selected()?.textContent).toContain('Riesgos');
    expect((screen.getByLabelText('Gerente') as HTMLSelectElement).value).toBe('');
    expect((screen.getByLabelText('Incluir cerrados') as HTMLInputElement).checked).toBe(false);
    expect((screen.getByLabelText('Fecha de corte') as HTMLInputElement).value).toBe('2026-12-06');
    expect(NO_FILTERS.manager).toBeNull();
  });

  it('un valor guardado que no es una pestaña se ignora y abre en Portafolio', async () => {
    window.localStorage.setItem('pulse.portfolio.tab', 'inventada');
    show(clientWith(() => ok(good())));
    await screen.findByRole('tablist');
    expect(selected()?.textContent).toContain('Portafolio');
  });

  it('si no se puede guardar la preferencia la pantalla sigue funcionando', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('cuota');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    show(clientWith(() => ok(good())));
    await screen.findByRole('tablist');
    await userEvent.click(tab(/^Datos/));
    expect(selected()?.textContent).toContain('Datos');
  });

  it('en la app: entrada «Tablero del portafolio» en la barra, tema y pestaña vuelven al reabrir', async () => {
    const user = userEvent.setup();
    let theme: 'dark' | 'light' = 'dark';
    const setTheme = vi.fn((t: 'dark' | 'light') => {
      theme = t;
      return ok(null);
    });
    const client = clientWith(() => ok(good()), {
      setup: { getState: () => ok({ ...folderReady, theme }), setTheme },
    });
    const first = renderApp(client, '#/portafolio');
    await screen.findByRole('tablist');
    const link = within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('link', {
      name: 'Tablero del portafolio',
    });
    expect(link.getAttribute('href')).toBe('#/portafolio');
    expect(link.getAttribute('aria-current')).toBe('page');
    expect(document.documentElement.dataset.theme).toBe('dark');

    await user.click(screen.getByRole('button', { name: 'Cambiar a fondo claro' }));
    expect(setTheme).toHaveBeenCalledWith('light');
    await user.click(tab(/^Hitos y beneficios/));
    first.unmount();
    delete document.documentElement.dataset.theme;

    renderApp(client, '#/portafolio');
    await screen.findByRole('tablist');
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'));
    expect(selected()?.textContent).toContain('Hitos y beneficios');
  });

  it('en la app: el resto de las pantallas no marcan el Tablero como actual', async () => {
    renderApp(
      clientWith(() => ok(good()), { setup: { getState: () => ok(folderReady) } }),
      '#/parametros',
    );
    const nav = await screen.findByRole('navigation', { name: 'Pantallas' });
    expect(
      within(nav).getByRole('link', { name: 'Tablero del portafolio' }).getAttribute('aria-current'),
    ).toBe(null);
  });
});

describe('T904: pestaña Plantas en la pantalla', () => {
  const open = async () => {
    const plantsReport = vi.fn(() => ok(PDF_DOC));
    const client = fakeClient({
      portfolio: { load: () => ok(loadResult(sampleSet())) },
      report: { plants: plantsReport } as never,
    });
    show(client);
    await screen.findByRole('tablist');
    await userEvent.click(tab(/^Plantas/));
    return plantsReport;
  };
  const filterBar = () => screen.getByRole('form', { name: 'Filtros del Tablero' });

  it('tiene sus filtros propios, sin archivo, tipo de proyecto, nivel ni salud; y su cabecera', async () => {
    await open();
    const bar = within(filterBar());
    for (const label of ['Gerente', 'Tipo de planta', 'Estatus', 'Fecha de corte', 'Incluir cerrados']) {
      expect(bar.getByLabelText(label)).toBeTruthy();
    }
    for (const label of ['Archivo', 'Tipo de proyecto', 'Nivel', 'Salud']) {
      expect(bar.queryByLabelText(label)).toBeNull();
    }
    expect(screen.getByRole('banner').textContent).toContain('2 plantas');
    expect(screen.getByRole('banner').textContent).toContain('150 MW');
    expect(screen.queryByRole('heading', { level: 2, name: /crítico/ })).toBeNull();
  });

  it('CR-09: los filtros de la pestaña cambian las cifras; «Quitar filtros» los devuelve', async () => {
    const user = userEvent.setup();
    await open();
    await user.selectOptions(within(filterBar()).getByLabelText('Tipo de planta'), 'BESS');
    expect(screen.getByRole('banner').textContent).toContain('1 planta');
    expect(screen.queryByRole('button', { name: 'Eólica de Ejemplo' })).toBeNull();
    await user.selectOptions(within(filterBar()).getByLabelText('Estatus'), 'Rojo');
    expect(screen.getByText('Ninguna planta cumple los filtros.')).toBeTruthy();
    await user.click(within(filterBar()).getByRole('button', { name: 'Quitar filtros' }));
    expect(screen.getAllByRole('button', { name: 'Eólica de Ejemplo' }).length).toBeGreaterThan(0);
  });

  it('CR-11: la portada del PDF es la del reporte y no lleva logotipo', async () => {
    await open();
    const cover = document.querySelector('.print-head') as HTMLElement;
    expect(cover.textContent).toContain('Reporte de plantas nuevas');
    expect(cover.textContent).toContain('2 plantas · 150 MW');
    expect(cover.querySelector('img')).toBeNull();
    await userEvent.click(tab(/^Portafolio/));
    expect(document.querySelector('.print-head img')).not.toBeNull();
  });

  it('«Guardar en PDF» pide el reporte de plantas con sus filtros (reportes-gerencia CR-17)', async () => {
    const user = userEvent.setup();
    const plantsReport = await open();
    await user.selectOptions(within(filterBar()).getByLabelText('Tipo de planta'), 'BESS');
    await user.click(screen.getByRole('button', { name: 'Exportar reporte' }));
    await user.click(screen.getByRole('button', { name: 'PDF' }));
    expect(plantsReport).toHaveBeenCalledWith(
      expect.objectContaining({ format: 'pdf', plants: { type: 'BESS', status: null } }),
    );
  });
});

describe('botón HTML (spec reporte-ejecutivo, criterio 9)', () => {
  const html = async (extra: Parameters<typeof fakeClient>[0], tabName?: RegExp) => {
    const user = userEvent.setup();
    show(clientWith(() => ok(good()), extra));
    await screen.findByRole('tablist', { name: 'Secciones del Tablero' });
    if (tabName !== undefined) await user.click(tab(tabName));
    await user.click(screen.getByRole('button', { name: 'Exportar reporte' }));
    await user.click(screen.getByRole('button', { name: 'HTML' }));
    return user;
  };

  it('en la pestaña Portafolio guarda el reporte ejecutivo y avisa', async () => {
    const portfolio = vi.fn(() => ok({ saved: true }));
    const saveHtml = vi.fn(() => ok({ saved: true }));
    await html({ report: { portfolio, saveHtml } as never }, /^Portafolio/);
    expect(await screen.findByText('Reporte HTML guardado.')).toBeTruthy();
    expect(portfolio).toHaveBeenCalledTimes(1);
    expect(saveHtml).not.toHaveBeenCalled();
  });

  it('en Portafolio, PDF pide su reporte con el corte y los filtros, no imprime la pestaña (CR-16, CR-17)', async () => {
    const portfolio = vi.fn(() => ok(PDF_DOC));
    const exportPdf = vi.fn(() => ok(PDF_DOC));
    const user = userEvent.setup();
    show(
      clientWith(() => ok(good()), {
        report: { portfolio } as never,
        portfolio: { load: () => ok(good()), exportPdf },
      }),
    );
    await screen.findByRole('tablist', { name: 'Secciones del Tablero' });
    await user.click(screen.getByLabelText('Incluir cerrados'));
    await user.click(screen.getByRole('button', { name: 'Exportar reporte' }));
    await user.click(screen.getByRole('button', { name: 'PDF' }));
    expect(await screen.findByRole('dialog', { name: 'Vista previa del PDF' })).toBeTruthy();
    expect(portfolio).toHaveBeenCalledWith(
      expect.objectContaining({
        format: 'pdf',
        cutoff: expect.any(String) as string,
        filters: expect.objectContaining({ includeClosed: true }) as object,
      }),
    );
    expect(exportPdf).not.toHaveBeenCalled();
  });

  it('en Proyecto con uno elegido pide su reporte con el corte (reportes-gerencia CR-12, CR-17)', async () => {
    const project = vi.fn(() => ok({ saved: true }));
    const saveHtml = vi.fn(() => ok({ saved: true }));
    const user = userEvent.setup();
    show(clientWith(() => ok(good()), { report: { project, saveHtml } as never }));
    await screen.findByRole('tablist', { name: 'Secciones del Tablero' });
    await user.click(tab(/^Proyecto/));
    await user.selectOptions(
      screen.getByRole('combobox', { name: /Proyecto/ }),
      good().projects[0]?.key ?? '',
    );
    await user.click(screen.getByRole('button', { name: 'Exportar reporte' }));
    await user.click(screen.getByRole('button', { name: 'HTML' }));
    expect(await screen.findByText('Reporte HTML guardado.')).toBeTruthy();
    expect(project).toHaveBeenCalledWith(
      expect.objectContaining({ key: good().projects[0]?.key, format: 'html' }),
    );
    expect(saveHtml).not.toHaveBeenCalled();
  });

  it('en Proyecto, PDF también pide su reporte y no imprime la pestaña (CR-17)', async () => {
    const project = vi.fn(() => err('PdfFailed', 'No se pudo generar el PDF.'));
    const saveHtml = vi.fn(() => ok({ saved: true }));
    const user = userEvent.setup();
    show(clientWith(() => ok(good()), { report: { project, saveHtml } as never }));
    await screen.findByRole('tablist', { name: 'Secciones del Tablero' });
    await user.click(tab(/^Proyecto/));
    await user.selectOptions(
      screen.getByRole('combobox', { name: /Proyecto/ }),
      good().projects[0]?.key ?? '',
    );
    await user.click(screen.getByRole('button', { name: 'Exportar reporte' }));
    await user.click(screen.getByRole('button', { name: 'PDF' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(project).toHaveBeenCalledWith(
      expect.objectContaining({ key: good().projects[0]?.key, format: 'pdf' }),
    );
    expect(saveHtml).not.toHaveBeenCalled();
  });

  it('en Riesgos pide su reporte con los filtros de la pestaña (reportes-gerencia CR-17)', async () => {
    const risks = vi.fn(() => ok({ saved: true }));
    const saveHtml = vi.fn(() => ok({ saved: true }));
    const user = userEvent.setup();
    show(clientWith(() => ok(good()), { report: { risks, saveHtml } as never }));
    await screen.findByRole('tablist', { name: 'Secciones del Tablero' });
    await user.click(tab(/^Riesgos/));
    await user.click(screen.getByRole('button', { name: /^Todos \d/ }));
    await user.click(screen.getByRole('button', { name: 'Alto' }));
    await user.click(screen.getByRole('button', { name: 'Exportar reporte' }));
    await user.click(screen.getByRole('button', { name: 'HTML' }));
    expect(await screen.findByText('Reporte HTML guardado.')).toBeTruthy();
    expect(risks).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'todos', level: 'Alto', format: 'html' }),
    );
    expect(saveHtml).not.toHaveBeenCalled();
  });

  it('en Hitos pide su reporte con el tipo de beneficio de la pestaña (CR-17)', async () => {
    const milestones = vi.fn(() => ok({ saved: true }));
    const user = userEvent.setup();
    show(clientWith(() => ok(good()), { report: { milestones } as never }));
    await screen.findByRole('tablist', { name: 'Secciones del Tablero' });
    await user.click(tab(/^Hitos/));
    await user.click(screen.getByRole('button', { name: 'Exportar reporte' }));
    await user.click(screen.getByRole('button', { name: 'HTML' }));
    expect(await screen.findByText('Reporte HTML guardado.')).toBeTruthy();
    expect(milestones).toHaveBeenCalledWith(expect.objectContaining({ benefitType: null, format: 'html' }));
  });

  it('en Hitos, el tipo de beneficio elegido viaja al reporte (CR-17)', async () => {
    const milestones = vi.fn(() => ok({ saved: true }));
    const user = userEvent.setup();
    const data = good();
    const [first] = data.projects;
    if (first === undefined) throw new Error('sin proyectos');
    first.benefits = [
      {
        name: 'Menos reprocesos',
        type: 'Reducción de ineficiencias',
        kpi: null,
        baseline: null,
        target: null,
        measurementDate: null,
        actual: null,
        status: 'En medición',
      },
    ];
    show(clientWith(() => ok(data), { report: { milestones } as never }));
    await screen.findByRole('tablist', { name: 'Secciones del Tablero' });
    await user.click(tab(/^Hitos/));
    await user.click(screen.getByRole('button', { name: /^Reducción de ineficiencias/ }));
    await user.click(screen.getByRole('button', { name: 'Exportar reporte' }));
    await user.click(screen.getByRole('button', { name: 'HTML' }));
    expect(await screen.findByText('Reporte HTML guardado.')).toBeTruthy();
    expect(milestones).toHaveBeenCalledWith(
      expect.objectContaining({ benefitType: 'Reducción de ineficiencias' }),
    );
  });

  it('en Datos conserva su reporte de siempre', async () => {
    const portfolio = vi.fn(() => ok({ saved: true }));
    const saveHtml = vi.fn(() => ok({ saved: true }));
    await html({ report: { portfolio, saveHtml } as never }, /^Datos/);
    await waitFor(() => expect(saveHtml).toHaveBeenCalledTimes(1));
    expect(portfolio).not.toHaveBeenCalled();
  });

  it('cancelar el cuadro no avisa nada; un fallo avisa sin datos técnicos', async () => {
    await html({ report: { portfolio: () => ok({ saved: false }) } as never }, /^Portafolio/);
    expect(screen.queryByText('Reporte HTML guardado.')).toBeNull();
    cleanup();
    await html(
      { report: { portfolio: () => err('ReportNotSaved', 'C:\\x\\y falló') } as never },
      /^Portafolio/,
    );
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('No se pudo guardar el reporte HTML. Vuelva a intentarlo.');
  });
});
