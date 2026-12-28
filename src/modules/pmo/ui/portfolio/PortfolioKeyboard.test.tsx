// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Client, Result } from '../../../../renderer/api';
import {
  err,
  expectNoViolations,
  fakeClient,
  ok,
  setupState,
  PDF_DOC,
} from '../../../../renderer/test-utils';
import type { LoadResult } from '../../portfolio/model';
import { PortfolioScreen } from './PortfolioScreen';
import { TABS } from './tabs';
import { highRisk, loadResult, portfolioProject } from './test-fixtures';

// T120 (AC10): todo el Tablero se maneja con teclado, con foco visible y sin estados que dependan solo del color.
// Recorre PortfolioScreen y las pestañas Portafolio, Proyecto y Datos con Tab y con las teclas de cada patrón.

const projects = [
  portfolioProject('P-001', {
    general: { projectManager: 'Ana', name: 'Modernización SCADA' },
    raid: [highRisk('R-1')],
    source: { file: 'ana.xlsx', label: 'Ana Pérez', author: 'Ana Pérez' },
  }),
  portfolioProject('P-002', { general: { projectManager: 'Beto' } }),
  portfolioProject('P-003', { general: { status: 'Cerrado', projectManager: 'Ana' } }),
  portfolioProject('P-031·A', { sourceId: 'P-031', source: { file: 'a.xlsx', label: 'A' } }),
  portfolioProject('P-031·B', { sourceId: 'P-031', source: { file: 'b.xlsx', label: 'B' } }),
];
const rich = (): LoadResult =>
  loadResult(projects, {
    problems: [{ file: 'roto.xlsx', reason: 'El archivo está dañado.' }],
    warnings: ['Falta la hoja Parámetros: se usaron los estándar.'],
  });

const folderReady = setupState({ teamFolder: 'C:\\Equipo\\PMO', teamFolderAvailable: true });

function show(
  load: () => Promise<Result<LoadResult>> = () => ok(rich()),
  extra: Parameters<typeof fakeClient>[0] = {},
) {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  const client: Client = fakeClient({ ...extra, portfolio: { load, exportPdf: () => ok(PDF_DOC) } });
  return render(
    <main>
      <PortfolioScreen client={client} onChanged={() => undefined} />
    </main>,
  );
}

const selected = () => screen.getAllByRole('tab').find((t) => t.getAttribute('aria-selected') === 'true');
/** Nombre accesible simplificado: aria-labelledby, aria-label, `<label>` o el texto (suficiente para estos controles). */
function nameOf(el: Element): string {
  const by = el.getAttribute('aria-labelledby');
  if (by !== null) {
    const text = by
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ');
    if (text.trim() !== '') return text.trim();
  }
  const label = el.getAttribute('aria-label');
  if (label !== null && label.trim() !== '') return label.trim();
  if (
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement
  ) {
    const text = [...(el.labels ?? [])].map((l) => l.textContent ?? '').join(' ');
    if (text.trim() !== '') return text.trim();
  }
  return (el.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** Elementos que Tab alcanza: lo enfocable y no escondido ni con tabindex negativo. */
const tabbables = (root: ParentNode = document): HTMLElement[] =>
  [
    ...root.querySelectorAll<HTMLElement>(
      'a[href], button, input, select, textarea, [tabindex], summary, [contenteditable="true"]',
    ),
  ].filter(
    (el) =>
      !el.hasAttribute('disabled') &&
      el.getAttribute('tabindex') !== '-1' &&
      el.closest('[hidden], [inert]') === null &&
      !(el instanceof HTMLInputElement && el.type === 'hidden'),
  );

/** Pulsa Tab hasta volver al primer elemento (o salir de la pantalla) y devuelve el recorrido. */
async function walk(user: ReturnType<typeof userEvent.setup>, limit = 200): Promise<HTMLElement[]> {
  const path: HTMLElement[] = [];
  for (let i = 0; i < limit; i++) {
    await user.tab();
    const at = document.activeElement as HTMLElement;
    if (at === document.body || path.includes(at)) return path;
    path.push(at);
  }
  throw new Error(`Tab no terminó el recorrido en ${String(limit)} pasos: posible trampa de foco.`);
}

// Recorrer toda la pantalla con Tab pulsa decenas de veces: con la suite completa en paralelo tarda más de 5 s.
vi.setConfig({ testTimeout: 30_000 });

beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 6, 9, 42) });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('T120: orden de foco y recorrido con Tab', () => {
  it('Portafolio: acciones, pestaña activa, filtros, avisos y contenido, en el orden en que se ven', async () => {
    const user = userEvent.setup();
    show();
    await screen.findByRole('tablist');
    const order = await walk(user);
    const names = order.map(nameOf);

    const at = (name: string | RegExp) =>
      names.findIndex((n) => (typeof name === 'string' ? n === name : name.test(n)));
    // Cabecera y titular antes que las pestañas; pestañas antes que filtros; filtros antes que avisos y contenido.
    expect(at('Actualizar')).toBeGreaterThanOrEqual(0);
    expect(at('Actualizar')).toBeLessThan(at('Exportar reporte'));
    expect(at('Exportar reporte')).toBeLessThan(at(/^Portafolio/));
    expect(at(/^Portafolio/)).toBeLessThan(at('Archivo'));
    const filters = ['Archivo', 'Gerente', 'Tipo de proyecto', 'Nivel', 'Salud', 'Fecha de corte'].map(at);
    expect(filters).toEqual([...filters].sort((a, b) => a - b));
    expect(filters.every((i) => i >= 0)).toBe(true);
    expect(at('Fecha de corte')).toBeLessThan(at('Incluir cerrados'));
    expect(at('Incluir cerrados')).toBeLessThan(at('Quitar filtros'));
    expect(at('Quitar filtros')).toBeLessThan(at('Ver en Datos'));
    expect(at('Ver en Datos')).toBeLessThan(at(/^Ordenar por Proyecto/));
    expect(at(/^Ordenar por Proyecto/)).toBeLessThan(at(/^P-001 /));

    // Solo la pestaña activa está en el orden de Tab (el resto, con flechas), y el panel visible se puede enfocar.
    expect(order.filter((el) => el.getAttribute('role') === 'tab')).toEqual([selected()]);
    expect(order.some((el) => el.getAttribute('role') === 'tabpanel' && !el.hidden)).toBe(true);
  });

  it('Tab alcanza cada elemento enfocable de la pantalla, una sola vez y sin trampas de foco', async () => {
    const user = userEvent.setup();
    show();
    await screen.findByRole('tablist');
    const expected = tabbables();
    const order = await walk(user);
    expect(new Set(order).size).toBe(order.length);
    expect(order).toEqual(expected);
  });

  it('Maýus+Tab recorre lo mismo al revés', async () => {
    const user = userEvent.setup();
    show();
    await screen.findByRole('tablist');
    const forward = await walk(user);
    const back: HTMLElement[] = [];
    for (let i = 0; i < forward.length; i++) {
      await user.tab({ shift: true });
      back.push(document.activeElement as HTMLElement);
    }
    expect(back).toEqual([...forward].reverse());
  });

  it.each([
    ['Proyecto', /^Proyecto/],
    ['Datos', /^Datos/],
  ])('%s: Tab llega a todo sin repetir ni quedarse atrapado', async (_name, label) => {
    const user = userEvent.setup();
    show();
    const tab = await screen.findByRole('tab', { name: label });
    await user.click(tab);
    (document.activeElement as HTMLElement).blur();
    const expected = tabbables();
    const order = await walk(user);
    expect(new Set(order).size).toBe(order.length);
    expect(order).toEqual(expected);
    expect(order.length).toBeGreaterThanOrEqual(4);
  });
});

describe('T120: pestañas con flechas', () => {
  it('flechas, Inicio y Fin mueven selección y foco; el foco no se pierde', async () => {
    const user = userEvent.setup();
    show();
    const first = await screen.findByRole('tab', { name: /^Portafolio/ });
    first.focus();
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
    expect(document.activeElement).toBe(selected());
  });

  it('cada pestaña tiene panel asociado y nombre accesible; el contador no oculta el nombre', async () => {
    show();
    await screen.findByRole('tablist');
    for (const t of screen.getAllByRole('tab')) {
      const panel = document.getElementById(t.getAttribute('aria-controls') ?? '');
      expect(panel?.getAttribute('role')).toBe('tabpanel');
      expect(panel?.getAttribute('aria-labelledby')).toBe(t.id);
      expect(nameOf(t)).not.toBe('');
    }
    expect(screen.getAllByRole('tab')).toHaveLength(TABS.length);
    expect(screen.getByRole('tab', { name: /^Datos.*aviso/ })).toBeTruthy();
  });
});

describe('T120: acciones con Enter y Espacio', () => {
  it('ordenar por encabezado con Enter y con Espacio cambia aria-sort y lo dice el nombre', async () => {
    const user = userEvent.setup();
    show();
    await screen.findByRole('tablist');
    const header = screen.getByRole('button', { name: /^Ordenar por Proyecto/ });
    header.focus();
    await user.keyboard('{Enter}');
    const table = screen.getByRole('table', { name: 'Estatus por proyecto' });
    const th = () => within(table).getByRole('columnheader', { name: /Proyecto/ });
    const first = th().getAttribute('aria-sort');
    expect(first === 'ascending' || first === 'descending').toBe(true);
    expect(
      screen.getByRole('button', { name: /^Ordenar por Proyecto, (ascendente|descendente)$/ }),
    ).toBeTruthy();
    expect(document.activeElement?.getAttribute('aria-label')).toMatch(/^Ordenar por Proyecto/);
    await user.keyboard(' ');
    expect(th().getAttribute('aria-sort')).not.toBe(first);
  });

  it('abrir un proyecto con Enter lleva a la pestaña Proyecto y deja el foco dentro de ella', async () => {
    const user = userEvent.setup();
    show();
    await screen.findByRole('tablist');
    const row = screen.getAllByRole('button').find((b) => /^P-001 /.test(nameOf(b)));
    expect(row).toBeTruthy();
    row?.focus();
    await user.keyboard('{Enter}');
    expect(selected()?.textContent).toContain('Proyecto');
    const panel = screen.getByRole('tabpanel');
    expect(panel.contains(document.activeElement) || document.activeElement === panel).toBe(true);
    expect((screen.getByRole('combobox', { name: 'Proyecto' }) as HTMLSelectElement).value).toBe('P-001');
  });

  it.each(['Ver en Datos', 'Ver motivos'])(
    '«%s» con Enter abre Datos y no deja el foco perdido',
    async (label) => {
      const user = userEvent.setup();
      show();
      await screen.findByRole('tablist');
      const link = screen.getByRole('button', { name: label });
      link.focus();
      await user.keyboard('{Enter}');
      expect(selected()?.textContent).toContain('Datos');
      expect(document.activeElement).not.toBe(document.body);
      const panel = screen.getByRole('tabpanel');
      expect(panel.contains(document.activeElement) || document.activeElement === panel).toBe(true);
    },
  );

  it('Actualizar con teclado vuelve a leer y conserva el foco en el botón', async () => {
    const user = userEvent.setup();
    const load = vi.fn(() => ok(rich()));
    show(load);
    await screen.findByRole('tablist');
    const refresh = screen.getByRole('button', { name: 'Actualizar' });
    refresh.focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Actualizar' }));
  });

  it('Imprimir con teclado pide el PDF; ocupado sigue enfocable (aria-disabled, no disabled)', async () => {
    const user = userEvent.setup();
    const exportPdf = vi.fn(() => new Promise<Result<typeof PDF_DOC>>(() => undefined));
    document.documentElement.lang = 'es';
    render(
      <main>
        <PortfolioScreen
          client={fakeClient({ portfolio: { load: () => ok(rich()), exportPdf } })}
          onChanged={() => undefined}
        />
      </main>,
    );
    await screen.findByRole('tablist');
    // El Portafolio tiene su propio reporte: la hoja se imprime desde Datos.
    await user.click(screen.getByRole('tab', { name: /^Datos/ }));
    const print = screen.getByRole('button', { name: 'Exportar reporte' });
    print.focus();
    await user.keyboard('{Enter}');
    // En el diálogo: Cancelar → HTML → PDF.
    await user.keyboard('{Tab}{Tab}{Enter}');
    expect(exportPdf).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /Preparando/ }));
    expect(tabbables()).toContain(screen.getByRole('button', { name: /Preparando/ }));
  });

  it('Quitar filtros con teclado restablece los filtros', async () => {
    const user = userEvent.setup();
    show();
    await screen.findByRole('tablist');
    const manager = screen.getByLabelText('Gerente');
    manager.focus();
    await user.keyboard('{ArrowDown}');
    await user.selectOptions(manager, 'Ana');
    expect((manager as HTMLSelectElement).value).toBe('Ana');
    const clear = screen.getByRole('button', { name: 'Quitar filtros' });
    clear.focus();
    await user.keyboard(' ');
    expect((screen.getByLabelText('Gerente') as HTMLSelectElement).value).toBe('');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Quitar filtros' }));
  });

  it('«Incluir cerrados» se marca con Espacio', async () => {
    const user = userEvent.setup();
    show();
    await screen.findByRole('tablist');
    const box = screen.getByLabelText('Incluir cerrados') as HTMLInputElement;
    box.focus();
    await user.keyboard(' ');
    expect(box.checked).toBe(true);
  });
});

describe('T120: nombres y estados que no dependen del color', () => {
  it.each(TABS.map((t) => [t.label] as const))(
    '%s: todo control interactivo tiene nombre accesible',
    async (label) => {
      const user = userEvent.setup();
      show();
      await user.click(await screen.findByRole('tab', { name: new RegExp(`^${label}`) }));
      const controls = tabbables().filter((el) => el.getAttribute('role') !== 'tabpanel');
      expect(controls.length).toBeGreaterThanOrEqual(3);
      for (const el of controls) {
        expect(nameOf(el), `${el.tagName.toLowerCase()}.${el.className}`).not.toBe('');
      }
    },
  );

  it('cada estado de salud lleva glifo y texto, no solo color', async () => {
    show();
    await screen.findByRole('tablist');
    const table = screen.getByRole('table', { name: 'Estatus por proyecto' });
    for (const pill of table.querySelectorAll('.pill')) {
      expect(pill.querySelector('svg'), pill.textContent ?? '').toBeTruthy();
      expect((pill.textContent ?? '').trim()).not.toBe('');
    }
  });

  it('el estado de la pestaña seleccionada se dice con aria-selected, no solo con el subrayado', async () => {
    show();
    await screen.findByRole('tablist');
    expect(screen.getAllByRole('tab').filter((t) => t.getAttribute('aria-selected') === 'true')).toHaveLength(
      1,
    );
  });
});

describe('T120: foco visible (CSS del Tablero)', () => {
  const dirs = [path.resolve(__dirname), path.resolve(__dirname, '../../../../renderer')];
  const cssOf = (dir: string) =>
    readdirSync(dir)
      .filter((f) => f.endsWith('.css'))
      .map((f) => ({ file: f, text: readFileSync(path.join(dir, f), 'utf8') }));

  it('ningún CSS del Tablero quita el contorno con «outline: none» (o 0) sin un sustituto', () => {
    const offenders: string[] = [];
    for (const { file, text } of cssOf(dirs[0] ?? '')) {
      for (const rule of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const body = rule[2] ?? '';
        if (!/outline(-style)?\s*:\s*(none|0)\b/.test(body)) continue;
        const hasSubstitute = /box-shadow\s*:|border(-color|-bottom|-block)?\s*:/.test(body);
        if (!hasSubstitute) offenders.push(`${file}: ${(rule[1] ?? '').trim()}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('el Tablero hereda :focus-visible global de pulse.css y no lo anula en ningún selector de foco', () => {
    const pulse = cssOf(dirs[1] ?? '').find((f) => f.file === 'pulse.css')?.text ?? '';
    expect(pulse).toMatch(/:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--focus\)/);
    for (const { file, text } of cssOf(dirs[0] ?? '')) {
      for (const rule of text.matchAll(/([^{}]*:focus(?!-visible)[^{}]*)\{([^{}]*)\}/g)) {
        // `:focus` solo sin `:focus-visible`: nunca debe esconder el contorno.
        expect(rule[2] ?? '', `${file}: ${(rule[1] ?? '').trim()}`).not.toMatch(/outline[^;]*:\s*(none|0)\b/);
      }
    }
  });

  it('todo selector :focus-visible del Tablero dibuja un contorno visible', () => {
    for (const { file, text } of cssOf(dirs[0] ?? '')) {
      for (const rule of text.matchAll(/([^{}]*:focus-visible[^{}]*)\{([^{}]*)\}/g)) {
        expect(rule[2] ?? '', `${file}: ${(rule[1] ?? '').trim()}`).toMatch(/outline:\s*\d+px solid/);
      }
    }
  });
});

describe('T120: axe en cada pestaña y en cada estado', () => {
  it.each(TABS.map((t) => [t.label] as const))('pestaña %s: 0 violaciones', async (label) => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('tab', { name: new RegExp(`^${label}`) }));
    await expectNoViolations();
  });

  it('con un archivo sin leer, un aviso de lectura y un error de impresión visible', async () => {
    const user = userEvent.setup();
    document.documentElement.lang = 'es';
    render(
      <main>
        <PortfolioScreen
          client={fakeClient({
            portfolio: {
              load: () => ok(rich()),
              exportPdf: () => err('PdfFailed', 'No se pudo guardar el PDF.'),
            },
          })}
          onChanged={() => undefined}
        />
      </main>,
    );
    await screen.findByRole('tablist');
    // El Portafolio tiene su propio reporte: la hoja se imprime desde Datos.
    await user.click(screen.getByRole('tab', { name: /^Datos/ }));
    await user.click(screen.getByRole('button', { name: 'Exportar reporte' }));
    await user.click(screen.getByRole('button', { name: 'PDF' }));
    await screen.findByRole('alert');
    await expectNoViolations();
  });

  it('cargando', async () => {
    show(() => new Promise<Result<LoadResult>>(() => undefined));
    await screen.findByRole('status');
    await expectNoViolations();
  });

  it('carpeta sin proyectos', async () => {
    show(() => ok(loadResult([])));
    await screen.findByRole('heading', { level: 2 });
    await expectNoViolations();
  });

  it('sin carpeta del equipo', async () => {
    show(() => err('NoTeamFolder', 'La carpeta del equipo no está disponible.'));
    await screen.findByRole('heading', { level: 2 });
    await expectNoViolations();
  });

  it('carpeta no disponible (error de lectura)', async () => {
    show(() => err('Unavailable', 'La carpeta del equipo no está disponible ahora.'));
    await screen.findByRole('heading', { level: 2 });
    await expectNoViolations();
  });

  it('última lectura buena (la nueva falló)', async () => {
    let calls = 0;
    const user = userEvent.setup();
    show(() => {
      calls += 1;
      return calls === 1 ? ok(rich()) : err('Unavailable', 'No disponible.');
    });
    await screen.findByRole('tablist');
    await user.click(screen.getByRole('button', { name: 'Actualizar' }));
    await screen.findByText(/No se pudo leer la carpeta ahora/);
    await expectNoViolations();
  });
});

describe('T120: los estados sin datos se manejan con teclado', () => {
  it.each([
    ['sin carpeta', () => err('NoTeamFolder', 'La carpeta del equipo no está disponible.')],
    ['no disponible', () => err('Unavailable', 'La carpeta del equipo no está disponible ahora.')],
    ['sin proyectos', () => ok(loadResult([]))],
  ] as const)(
    '%s: sus acciones tienen nombre, se alcanzan con Tab y no atrapan el foco',
    async (_n, load) => {
      const user = userEvent.setup();
      show(load as () => Promise<Result<LoadResult>>, {
        setup: { getState: () => ok(folderReady), chooseTeamFolder: () => err('Cancelled', 'Cancelado.') },
      });
      await screen.findByRole('heading', { level: 2 });
      const order = await walk(user);
      expect(order.length).toBeGreaterThan(0);
      for (const el of order) expect(nameOf(el)).not.toBe('');
      const inCard = within(screen.getByRole('main'));
      expect(inCard.getAllByRole('button').length).toBeGreaterThan(0);
    },
  );
});
