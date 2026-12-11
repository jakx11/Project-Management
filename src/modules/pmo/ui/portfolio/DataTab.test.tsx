// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoViolations, fakeClient, ok, setupState } from '../../../../renderer/test-utils';
import { NO_FILTERS } from '../../portfolio/aggregate-types';
import { summarize } from '../../portfolio/aggregate';
import type { FileInfo, LoadResult } from '../../portfolio/model';
import { DataTab } from './DataTab';
import { PortfolioScreen } from './PortfolioScreen';
import { dataNoticeCount } from './portfolio-state';
import type { TabProps } from './tab-types';
import { loadResult, portfolioProject } from './test-fixtures';

// T118: pestaña Datos del Tablero (boceto aprobado 2026-12-06; AC1, AC3, AC4 y los bordes de ID repetido y
// del mismo autor en dos formatos). Solo lectura: la pestaña no tiene acciones que cambien la carpeta.

const CUTOFF = '2026-12-06';

function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('Falta un dato de la prueba.');
  return value;
}

function propsOf(load: LoadResult, patch: Partial<TabProps> = {}): TabProps {
  return {
    summary: summarize(load.projects, { cutoff: CUTOFF, filters: NO_FILTERS, includeClosed: true }),
    projects: load.projects,
    load,
    cutoff: CUTOFF,
    filters: NO_FILTERS,
    includeClosed: false,
    projectKey: null,
    openProject: () => undefined,
    goTab: () => undefined,
    ...patch,
  };
}

const show = (load: LoadResult, patch: Partial<TabProps> = {}) => {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  return render(
    <main>
      <DataTab {...propsOf(load, patch)} />
    </main>,
  );
};

const file = (patch: Partial<FileInfo> & Pick<FileInfo, 'file'>): FileInfo => ({
  kind: 'proyectos',
  label: patch.file,
  author: 'Autor Uno',
  updatedAt: '2026-12-05T08:55:00',
  format: 'xlsx',
  projectCount: 1,
  idRange: null,
  ...patch,
});

/** Un libro original y uno exportado, de autores distintos, con un proyecto cada uno. */
function twoFiles(): LoadResult {
  const a = portfolioProject('P-006', {
    source: { file: 'PULSE_Quintero.xlsx', label: 'Quintero', author: 'Laura Quintero' },
  });
  const b = portfolioProject('P-022', {
    source: { file: 'PULSE_Mejia_exportado.xlsx', label: 'Mejía', author: 'Andrés Mejía' },
  });
  return loadResult([a, b], {
    files: [
      file({
        file: 'PULSE_Quintero.xlsx',
        author: 'Laura Quintero',
        updatedAt: '2026-12-04T16:20:00',
        projectCount: 1,
        idRange: ['P-006', 'P-006'],
      }),
      file({
        file: 'PULSE_Mejia_exportado.xlsx',
        author: 'Andrés Mejía',
        updatedAt: '2026-12-05T08:55:00',
        projectCount: 1,
        idRange: ['P-022', 'P-022'],
      }),
    ],
  });
}

const MACRO_REASON = 'Este formato (.xlsm, con macros) no se admite. Guarda el libro como .xlsx.';

/** Proyectos de dos autores con el mismo ID: el lector les puso sufijo y avisó (en cada proyecto, no en la lectura). */
function duplicated(): LoadResult {
  const warning =
    'El ID P-031 está en «Ortega» y en «Pardo». Aparecen como P-031·A y P-031·B para no mezclarlos; corrígelo en el archivo.';
  const a = portfolioProject('P-031', {
    key: 'P-031·A',
    general: { name: 'Portal de autogestión' },
    source: { file: 'PULSE_COrtega.xlsx', label: 'Ortega', author: 'Camila Ortega' },
    warnings: [warning],
  });
  const b = portfolioProject('P-031', {
    key: 'P-031·B',
    general: { name: 'Órdenes de campo' },
    source: { file: 'PULSE_JPardo.xlsx', label: 'Pardo', author: 'Julián Pardo' },
    warnings: [warning],
  });
  return loadResult([a, b]);
}

afterEach(() => {
  cleanup();
});

describe('T118: archivos leídos (AC1)', () => {
  it('lista el libro original y el exportado con autor, fecha, formato, proyectos y rango de ID', () => {
    show(twoFiles());
    expect(screen.getByRole('heading', { level: 2, name: 'Archivos leídos' })).toBeTruthy();
    const table = screen.getByRole('table', { name: 'Archivos leídos' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    const [first, second] = rows;
    expect(first?.textContent).toContain('PULSE_Quintero.xlsx');
    expect(first?.textContent).toContain('Laura Quintero');
    expect(first?.textContent).toContain('4 dic 2026, 16:20');
    expect(first?.textContent).toContain('P-006 – P-006');
    expect(first?.textContent).toContain('Libro Excel (.xlsx)');
    expect(second?.textContent).toContain('PULSE_Mejia_exportado.xlsx');
    expect(second?.textContent).toContain('Andrés Mejía');
    expect(second?.textContent).toContain('5 dic 2026, 08:55');
  });

  it('rotula la copia publicada como .json y dice cuánto hace de la última actualización', () => {
    const load = twoFiles();
    load.files[1] = file({ ...must(load.files[1]), file: 'copia.json', format: 'json' });
    show(load);
    const rows = within(screen.getByRole('table', { name: 'Archivos leídos' })).getAllByRole('row');
    expect(rows[2]?.textContent).toContain('Copia publicada (.json)');
    expect(rows[1]?.textContent).toContain('hace 2 días');
    expect(rows[2]?.textContent).toContain('hace 1 día');
  });

  it('avisa con texto y glifo de un archivo sin actualizar hace más de 30 días, sin contarlo entre los avisos', () => {
    const load = twoFiles();
    load.files[0] = file({ ...must(load.files[0]), updatedAt: '2026-10-21T11:10:00' });
    show(load);
    const row = within(screen.getByRole('table', { name: 'Archivos leídos' })).getAllByRole('row')[1];
    expect(row?.textContent).toContain('Sin actualizar hace 46 días');
    expect(row?.querySelector('svg.ico')).toBeTruthy();
    expect(dataNoticeCount(load)).toBe(0);
    expect(screen.getByText('Todo en orden')).toBeTruthy();
  });

  it('muestra los contadores de la lectura', () => {
    const load = twoFiles();
    load.projects[1] = portfolioProject('P-022', {
      general: { status: 'Cerrado' },
      source: must(load.projects[1]).source,
    });
    load.problems = [{ file: 'vieja.xlsm', reason: MACRO_REASON }];
    show(load);
    const counts = screen.getByRole('list', { name: 'Contadores de la lectura' });
    const text = (label: string) => within(counts).getByText(label).closest('li')?.textContent ?? '';
    expect(text('Archivos leídos')).toContain('2');
    expect(text('Archivos leídos')).toContain('de 3 archivos .xlsx y .json');
    expect(text('No se pudo leer')).toContain('1');
    expect(text('Proyectos')).toContain('2');
    expect(text('Proyectos')).toContain('1 cerrado');
    expect(text('Avisos de calidad')).toContain('0');
  });

  it('es de solo lectura: no ofrece ningún botón que cambie la carpeta', () => {
    show(duplicated());
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});

describe('T118: archivo que no se pudo leer (AC3)', () => {
  const withProblem = (reason: string, name = 'PULSE_DVargas.xlsx'): LoadResult => ({
    ...twoFiles(),
    problems: [{ file: name, reason }],
  });

  it('lo lista como «No se pudo leer» con su motivo y los archivos válidos siguen visibles', () => {
    show(withProblem('El libro está protegido con contraseña. Quita la contraseña y vuelve a guardarlo.'));
    const section = screen.getByRole('region', { name: 'No se pudo leer' });
    expect(within(section).getByRole('heading', { level: 2, name: 'No se pudo leer' })).toBeTruthy();
    const row = within(section).getAllByRole('row')[1];
    expect(row?.textContent).toContain('PULSE_DVargas.xlsx');
    expect(row?.textContent).toContain('No se pudo leer');
    expect(row?.textContent).toContain('protegido con contraseña');
    // Los válidos siguen en su tabla.
    const valid = screen.getByRole('table', { name: 'Archivos leídos' });
    expect(within(valid).getAllByRole('row')).toHaveLength(3);
    expect(within(valid).queryByText('PULSE_DVargas.xlsx')).toBeNull();
  });

  it('con un archivo ilegible muestra el motivo conocido y nunca una ruta técnica', () => {
    show(withProblem(MACRO_REASON, 'subcarpeta/Plantilla.xlsm'));
    const section = screen.getByRole('region', { name: 'No se pudo leer' });
    expect(section.textContent).toContain('subcarpeta/Plantilla.xlsm');
    expect(section.textContent).toContain(MACRO_REASON);
  });

  it('muestra tal cual el motivo de un libro a más de 4 carpetas, con su ruta relativa', () => {
    const reason = 'Está a más de 4 carpetas de profundidad: muévelo más arriba.';
    show(withProblem(reason, 'a/b/c/d/e/n5.xlsx'));
    const row = within(screen.getByRole('region', { name: 'No se pudo leer' })).getAllByRole('row')[1];
    expect(row?.textContent).toContain('a/b/c/d/e/n5.xlsx');
    expect(row?.textContent).toContain(reason);
  });

  it.each([
    ['una ruta de Windows', 'ENOENT: no such file C:\\Users\\ana\\OneDrive\\equipo\\a.xlsx'],
    ['una ruta de usuario', 'Fallo al abrir /Users/ana/equipo/a.xlsx'],
    ['una pila de llamadas', 'TypeError: x is undefined\n    at readSheet (read-workbook.ts:12:3)'],
    ['un error crudo', 'Error: EPERM: operation not permitted'],
  ])('si el motivo trae %s, lo cambia por un texto en español sin la ruta ni el error', (_n, raw) => {
    const { container } = show(withProblem(raw, 'C:\\Equipo\\PMO\\roto.xlsx'));
    const text = container.textContent;
    expect(text).not.toContain('\\');
    expect(text).not.toContain('/Users');
    expect(text).not.toMatch(/^\s+at /m);
    expect(text).not.toMatch(/\bat \S+ \(/);
    expect(text).not.toContain('Error');
    expect(text).not.toContain('ENOENT');
    const row = within(screen.getByRole('region', { name: 'No se pudo leer' })).getAllByRole('row')[1];
    expect(row?.textContent).toContain('roto.xlsx');
    expect(row?.textContent).toContain('No se pudo leer este archivo');
  });
});

describe('T118: ID repetido (AC4) y mismo autor en dos formatos', () => {
  it('avisa de forma visible del ID repetido, con sufijo ·A y ·B, y de quién tiene cada uno', () => {
    show(duplicated());
    const notice = screen.getByRole('region', { name: 'ID repetido P-031' });
    expect(within(notice).getByText('ID repetido')).toBeTruthy();
    const items = within(notice).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]?.textContent).toContain('P-031·A');
    expect(items[0]?.textContent).toContain('Portal de autogestión');
    expect(items[0]?.textContent).toContain('PULSE_COrtega.xlsx');
    expect(items[0]?.textContent).toContain('Camila Ortega');
    expect(items[1]?.textContent).toContain('P-031·B');
    expect(items[1]?.textContent).toContain('Julián Pardo');
  });

  it('un autor sin identificar se dice con palabras', () => {
    const load = duplicated();
    load.projects[1] = {
      ...must(load.projects[1]),
      source: { ...must(load.projects[1]).source, author: null },
    };
    show(load);
    const notice = screen.getByRole('region', { name: 'ID repetido P-031' });
    expect(within(notice).getAllByRole('listitem')[1]?.textContent).toContain('autor sin identificar');
  });

  it('sin repetidos no hay aviso de ID repetido', () => {
    show(twoFiles());
    expect(screen.queryByText('ID repetido')).toBeNull();
  });

  it('el mismo autor en dos formatos se cuenta una vez, con una nota informativa y sin alarma', () => {
    const p = portfolioProject('P-044', {
      source: { file: 'copia.json', label: 'S. Ramírez', author: 'Sofía Ramírez', format: 'json' },
    });
    const load = loadResult([p], {
      files: [
        file({
          file: 'copia.json',
          label: 'S. Ramírez',
          author: 'Sofía Ramírez',
          format: 'json',
          updatedAt: '2026-12-05T09:30:00',
        }),
        file({
          file: 'PULSE_SRamirez_exportado.xlsx',
          author: 'sofía ramírez',
          updatedAt: '2026-12-02T18:05:00',
        }),
      ],
    });
    show(load);
    const rows = within(screen.getByRole('table', { name: 'Archivos leídos' })).getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(rows[2]?.textContent).toContain('Mismo autor y mismos proyectos que «copia.json»');
    expect(rows[1]?.textContent).not.toContain('Mismo autor');
    expect(screen.queryByText('ID repetido')).toBeNull();
    // Sin alarma: ni aviso, ni contador de avisos, y la pestaña dice que todo está en orden.
    expect(dataNoticeCount(load)).toBe(0);
    expect(screen.getByText('Todo en orden')).toBeTruthy();
  });
});

describe('T118: avisos de calidad y contador de la pestaña', () => {
  it('lista los avisos por proyecto y los de la lectura, con la clave del proyecto', () => {
    const a = portfolioProject('P-022', {
      general: { name: 'Medidores inteligentes' },
      warnings: ['Un hito sin responsable asignado'],
    });
    const b = portfolioProject('P-040', { warnings: ['Usa los rangos estándar de presupuesto y duración'] });
    show(loadResult([a, b], { warnings: ['La hoja «Hitos» no tiene la columna «Estado».'] }));
    const section = screen.getByRole('region', { name: 'Avisos de calidad' });
    const items = within(section).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]?.textContent).toContain('P-022');
    expect(items[0]?.textContent).toContain('Un hito sin responsable asignado');
    expect(items[0]?.textContent).toContain('Medidores inteligentes');
    expect(items[1]?.textContent).toContain('P-040');
    expect(items[2]?.textContent).toContain('Lectura');
    expect(items[2]?.textContent).toContain('no tiene la columna «Estado»');
    expect(screen.queryByText('Todo en orden')).toBeNull();
  });

  it('las entradas listadas son exactamente las que cuenta la pestaña (archivos ilegibles + lectura + proyectos)', () => {
    const base = duplicated();
    const load: LoadResult = {
      ...base,
      warnings: [...base.warnings, 'Otro aviso de la lectura.'],
      problems: [
        { file: 'a.xlsm', reason: MACRO_REASON },
        {
          file: 'b.xls',
          reason: 'Este formato (.xls, Excel antiguo) no se admite. Guarda el libro como .xlsx.',
        },
      ],
    };
    const { container } = show(load);
    // El ID repetido es UN hecho aunque lo lleven dos proyectos: 2 ilegibles + 1 aviso de calidad + 1 de la lectura.
    expect(dataNoticeCount(load)).toBe(2 + 1 + 1);
    expect(container.querySelectorAll('[data-notice]')).toHaveLength(dataNoticeCount(load));
    // Y los dos resúmenes visibles suman lo mismo.
    expect(screen.getByRole('region', { name: 'No se pudo leer' }).textContent).toContain('2 archivos');
    expect(screen.getByRole('region', { name: 'Avisos de calidad' }).textContent).toContain('2 avisos');
  });

  it('un ID repetido entre dos archivos cuenta y se lista UNA vez, con las dos claves (defecto T118)', () => {
    const load = duplicated();
    const { container } = show(load);
    expect(dataNoticeCount(load)).toBe(1);
    const items = container.querySelectorAll('[data-notice]');
    expect(items).toHaveLength(1);
    expect(items[0]?.textContent).toContain('P-031·A');
    expect(items[0]?.textContent).toContain('P-031·B');
    expect(items[0]?.textContent).toContain('El ID P-031 está en «Ortega» y en «Pardo»');
    expect(screen.getByRole('region', { name: 'Avisos de calidad' }).textContent).toContain('1 aviso');
  });

  it('un aviso de la lectura que ya está en un proyecto no se cuenta dos veces', () => {
    const load = duplicated();
    const text = load.projects[0]?.warnings[0] ?? '';
    const both: LoadResult = { ...load, warnings: [text] };
    const { container } = show(both);
    expect(dataNoticeCount(both)).toBe(1);
    expect(container.querySelectorAll('[data-notice]')).toHaveLength(1);
  });

  it('sin avisos ni archivos ilegibles dice «Todo en orden» con texto y glifo', () => {
    show(twoFiles());
    const ok = screen.getByText('Todo en orden');
    expect(ok.closest('[data-state="ok"]')?.querySelector('svg.ico')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'No se pudo leer' })).toBeNull();
    expect(screen.getByText('Sin archivos ilegibles ni avisos de calidad.')).toBeTruthy();
  });

  it('con archivos ilegibles pero sin avisos de calidad no dice «Todo en orden»', () => {
    show({ ...twoFiles(), problems: [{ file: 'a.xlsm', reason: MACRO_REASON }] });
    expect(screen.queryByText('Todo en orden')).toBeNull();
    expect(screen.getByText('Sin avisos de calidad en los archivos leídos.')).toBeTruthy();
  });

  it('el contador de la pestaña en la pantalla coincide con lo que lista la pestaña', async () => {
    window.localStorage.clear();
    const base = duplicated();
    const load: LoadResult = { ...base, problems: [{ file: 'a.xlsm', reason: MACRO_REASON }] };
    vi.spyOn(window, 'setInterval').mockImplementation(() => 0 as unknown as ReturnType<typeof setInterval>);
    const client = fakeClient({
      setup: { getState: () => ok(setupState({ teamFolder: 'C:\\Equipo\\PMO', teamFolderAvailable: true })) },
      portfolio: { load: () => ok(load) },
    });
    render(
      <main>
        <PortfolioScreen client={client} onChanged={() => undefined} />
      </main>,
    );
    const tab = await screen.findByRole('tab', { name: /^Datos/ });
    const badge = within(tab).getByLabelText(/avisos?$/);
    await userEvent.click(tab);
    const panel = screen.getByRole('tabpanel');
    expect(panel.querySelectorAll('[data-notice]')).toHaveLength(Number(badge.textContent));
    expect(panel.querySelector('[data-tab-placeholder]')).toBeNull();
    vi.restoreAllMocks();
  });
});

describe('T118: accesibilidad', () => {
  it('axe: sin violaciones con archivos, ilegibles, repetidos y avisos', async () => {
    const base = duplicated();
    const { container } = show({
      ...base,
      files: [...twoFiles().files, file({ file: 'copia.json', format: 'json' })],
      problems: [{ file: 'a.xlsm', reason: MACRO_REASON }],
    });
    await expectNoViolations(container);
  });

  it('axe: sin violaciones en el estado «Todo en orden»', async () => {
    const { container } = show(twoFiles());
    await expectNoViolations(container);
  });

  it('el título de la pestaña es un h2 y las secciones tienen nombre', () => {
    show(duplicated());
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThanOrEqual(2);
  });
});

// T359 (CR-45; cambios-excel-proyecto-y-copia §4.4, boceto aprobado pantalla «Datos»): un libro de cronograma en la
// carpeta se lista como archivo leído, con su frase, sin contarse como ilegible ni como aviso.
describe('T359: libro de cronograma en Datos (CR-45)', () => {
  const SUB = 'Libro de cronograma: no se muestra en el Tablero.';
  const withScheduleBooks = (): LoadResult => {
    const load = twoFiles();
    return {
      ...load,
      files: [
        ...load.files,
        file({
          file: 'P-014-cronograma.xlsx',
          kind: 'cronograma',
          author: 'yankel.hernandez',
          updatedAt: '2026-12-05T08:00:00',
          projectCount: 0,
          idRange: null,
        }),
        file({
          file: 'Cronograma_Telemetria_AMI.xlsx',
          kind: 'cronograma',
          author: null,
          updatedAt: '2026-11-21T08:00:00',
          projectCount: 0,
          idRange: null,
        }),
      ],
    };
  };
  const row = (name: string) => {
    const table = screen.getByRole('table', { name: 'Archivos leídos' });
    const found = within(table)
      .getAllByRole('row')
      .find((r) => r.textContent.includes(name));
    if (found === undefined) throw new Error(`falta la fila ${name}`);
    return found;
  };

  it('CR-45: la fila sale en archivos leídos con Formato «Libro de cronograma (.xlsx)», su frase, Proyectos «—» y Rango «—»', () => {
    show(withScheduleBooks());
    const r = row('P-014-cronograma.xlsx');
    const cells = within(r).getAllByRole('cell');
    expect(cells[0]?.textContent).toContain(SUB);
    expect(cells[1]?.textContent).toBe('Libro de cronograma (.xlsx)');
    expect(cells[2]?.textContent).toBe('yankel.hernandez');
    expect(within(cells[4] as HTMLElement).getByRole('img', { name: 'Sin dato' }).textContent).toBe('—');
    expect(within(cells[5] as HTMLElement).getByRole('img', { name: 'Sin dato' }).textContent).toBe('—');
    // El heredado no trae autor: «Sin autor», sin aviso.
    expect(within(row('Cronograma_Telemetria_AMI.xlsx')).getByText('Sin autor')).toBeTruthy();
    // Un libro de proyectos no lleva la frase.
    expect(row('PULSE_Quintero.xlsx').textContent).not.toContain(SUB);
    expect(row('PULSE_Quintero.xlsx').textContent).toContain('Libro Excel (.xlsx)');
  });

  it('CR-45: no cuenta como ilegible ni como aviso; el contador de avisos de Datos no cambia', () => {
    const base = twoFiles();
    const withBooks = withScheduleBooks();
    expect(dataNoticeCount(withBooks)).toBe(dataNoticeCount(base));
    show(withBooks);
    const counts = screen.getByRole('list', { name: 'Contadores de la lectura' });
    const text = (label: string) => within(counts).getByText(label).closest('li')?.textContent ?? '';
    expect(text('No se pudo leer')).toContain('0');
    expect(text('No se pudo leer')).toContain('todos se leyeron');
    expect(text('Avisos de calidad')).toContain('0');
    expect(text('Proyectos')).toContain('2');
    expect(screen.queryByRole('region', { name: 'No se pudo leer' })).toBeNull();
  });

  it('CR-45: la fila de un libro de cronograma no se confunde con «mismo autor y mismos proyectos»', () => {
    show(withScheduleBooks());
    expect(row('P-014-cronograma.xlsx').textContent).not.toContain('se cuenta una vez');
  });

  it('CR-45: axe en 0 violaciones con libros de cronograma', async () => {
    const { container } = show(withScheduleBooks());
    await expectNoViolations(container);
  });
});
