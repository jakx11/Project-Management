// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PdfRequest, Result } from '../../../../renderer/api';
import { err, expectNoViolations, fakeClient, ok, PDF_DOC } from '../../../../renderer/test-utils';
import { NO_FILTERS } from '../../portfolio/aggregate-types';
import { printFiltersText } from './portfolio-state';
import { PortfolioScreen } from './PortfolioScreen';
import { highRisk, loadResult, portfolioProject } from './test-fixtures';

// T119 (AC14): «Imprimir o guardar como PDF». El botón pide `portfolio.exportPdf` con la pestaña visible, los filtros y
// el corte activos; la hoja impresa lleva su propio encabezado con esos mismos datos.

const projects = [
  portfolioProject('P-001', {
    general: { projectManager: 'Ana' },
    raid: [highRisk('R-1')],
    source: { file: 'ana.xlsx', label: 'Ana Pérez' },
  }),
  portfolioProject('P-002', { general: { projectManager: 'Beto' } }),
];

const PRINT = 'Exportar reporte';

type ExportPdf = (r: PdfRequest) => Promise<Result<typeof PDF_DOC>>;

function show(
  exportPdf: ExportPdf,
  savePdf: () => Promise<Result<{ saved: boolean }>> = () => ok({ saved: true }),
) {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  const client = fakeClient({
    portfolio: { load: () => ok(loadResult(projects)), exportPdf },
    pdf: { save: savePdf, discard: () => ok(null) },
  });
  return render(
    <main>
      <PortfolioScreen client={client} onChanged={() => undefined} />
    </main>,
  );
}

const printButton = () => screen.getByRole('button', { name: new RegExp(`^(${PRINT}|Preparando)`) });

function deferred() {
  let resolve!: (r: Result<typeof PDF_DOC>) => void;
  const promise = new Promise<Result<typeof PDF_DOC>>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 6, 9, 42) });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** El Portafolio ya tiene su propio reporte (CR-16): la hoja impresa se prueba desde Datos. */
async function onData() {
  await screen.findByRole('tablist');
  await userEvent.click(screen.getByRole('tab', { name: /^Datos/ }));
}

describe('T119: el botón', () => {
  it('queda habilitado y pide el PDF con la pestaña, los filtros y el corte por omisión', async () => {
    const exportPdf = vi.fn<ExportPdf>(() => ok(PDF_DOC));
    show(exportPdf);
    await onData();
    expect((printButton() as HTMLButtonElement).disabled).toBe(false);
    await userEvent.click(printButton());
    await userEvent.click(screen.getByRole('button', { name: 'PDF' }));
    expect(exportPdf).toHaveBeenCalledTimes(1);
    expect(exportPdf).toHaveBeenCalledWith({
      tab: 'datos',
      filters: {
        file: null,
        manager: null,
        projectType: null,
        level: null,
        health: null,
        includeClosed: false,
      },
      cutoff: '2026-12-06',
    });
    // El contrato de impresión es estricto: `readyToSign` no viaja (si viajara, el PDF se rechazaría).
    expect(Object.keys((exportPdf.mock.calls[0]?.[0] as { filters: object }).filters)).not.toContain(
      'readyToSign',
    );
  });

  it('manda la pestaña visible, los filtros activos, «Incluir cerrados» y el corte elegido', async () => {
    const user = userEvent.setup();
    const exportPdf = vi.fn<ExportPdf>(() => ok(PDF_DOC));
    show(exportPdf);
    await screen.findByRole('tablist');
    await user.selectOptions(screen.getByLabelText('Gerente'), 'Ana');
    await user.selectOptions(screen.getByLabelText('Nivel'), 'Estándar');
    await user.click(screen.getByLabelText('Incluir cerrados'));
    const cut = screen.getByLabelText('Fecha de corte');
    fireEvent.change(cut, { target: { value: '2027-01-15' } });
    await user.click(screen.getByRole('tab', { name: /^Datos/ }));
    await user.click(printButton());
    await user.click(screen.getByRole('button', { name: 'PDF' }));
    expect(exportPdf).toHaveBeenCalledWith({
      tab: 'datos',
      filters: {
        file: null,
        manager: 'Ana',
        projectType: null,
        level: 'Estándar',
        health: null,
        includeClosed: true,
      },
      cutoff: '2027-01-15',
    });
  });

  it('mientras trabaja dice «Preparando…», no se puede repetir y conserva el foco', async () => {
    const user = userEvent.setup();
    const pending = deferred();
    const exportPdf = vi.fn<ExportPdf>(() => pending.promise);
    show(exportPdf);
    await onData();
    printButton().focus();
    await user.keyboard('{Enter}');
    // En el diálogo: Cancelar → HTML → PDF.
    await user.keyboard('{Tab}{Tab}{Enter}');
    const busy = printButton();
    expect(busy.textContent).toContain('Preparando…');
    expect(busy.getAttribute('aria-disabled')).toBe('true');
    expect(busy.getAttribute('aria-busy')).toBe('true');
    expect(document.activeElement).toBe(busy);
    await user.click(busy);
    await user.keyboard('{Enter}');
    expect(exportPdf).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve({ ok: true, value: PDF_DOC });
      await pending.promise;
    });
    expect(printButton().textContent).toContain(PRINT);
    expect(printButton().getAttribute('aria-disabled')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(printButton());
  });

  it('se activa con Enter y con Espacio', async () => {
    const user = userEvent.setup();
    const exportPdf = vi.fn<ExportPdf>(() => ok(PDF_DOC));
    show(exportPdf);
    await onData();
    printButton().focus();
    await user.keyboard('{Enter}');
    // En el diálogo: Cancelar → HTML → PDF.
    await user.keyboard('{Tab}{Tab}{Enter}');
    await waitFor(() => expect(printButton().getAttribute('aria-disabled')).toBeNull());
    // La vista previa queda abierta: Escape la cierra y el foco vuelve al botón.
    await user.keyboard('{Escape}');
    await user.keyboard(' ');
    // En el diálogo: Cancelar → HTML → PDF.
    await user.keyboard('{Tab}{Tab}{Enter}');
    expect(exportPdf).toHaveBeenCalledTimes(2);
  });

  it('CR-10: cancelar el cuadro (saved: false) no muestra ni error ni confirmación', async () => {
    show(
      () => ok(PDF_DOC),
      () => ok({ saved: false }),
    );
    await onData();
    await userEvent.click(printButton());
    await userEvent.click(screen.getByRole('button', { name: 'PDF' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar PDF' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/PDF guardado/)).toBeNull();
  });

  it('al guardar confirma en una región de estado', async () => {
    show(() => ok(PDF_DOC));
    await onData();
    await userEvent.click(printButton());
    await userEvent.click(screen.getByRole('button', { name: 'PDF' }));
    await expectNoViolations();
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar PDF' }));
    const status = await screen.findByText('PDF guardado.');
    expect(status.closest('[role="status"]')).toBeTruthy();
  });

  it('un fallo muestra el mensaje en un aviso visible (sin ruta) y se quita al reintentar', async () => {
    const user = userEvent.setup();
    const message = 'No se pudo guardar el PDF. Comprueba que la carpeta existe y vuelve a intentarlo.';
    const exportPdf = vi
      .fn<ExportPdf>()
      .mockImplementationOnce(() => err('PdfFailed', message))
      .mockImplementation(() => ok(PDF_DOC));
    show(exportPdf);
    await onData();
    await user.click(printButton());
    await user.click(screen.getByRole('button', { name: 'PDF' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(message);
    await expectNoViolations();
    await user.click(printButton());
    await user.click(screen.getByRole('button', { name: 'PDF' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('un mensaje con ruta técnica se cambia por uno genérico en español', async () => {
    show(() => err('PdfFailed', 'ENOENT: no such file C:\\Users\\ana\\secreto.pdf'));
    await onData();
    await userEvent.click(printButton());
    await userEvent.click(screen.getByRole('button', { name: 'PDF' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/No se pudo/);
    expect(alert.textContent).not.toMatch(/ENOENT|secreto|Users/);
  });

  it('si la llamada se rechaza, el aviso es genérico y en español, sin el texto técnico', async () => {
    show(() => Promise.reject(new Error('ENOENT C:\\secreto\\x.pdf')));
    await onData();
    await userEvent.click(printButton());
    await userEvent.click(screen.getByRole('button', { name: 'PDF' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/No se pudo/);
    expect(alert.textContent).not.toMatch(/ENOENT|secreto/);
  });
});

describe('T119: encabezado de la hoja impresa', () => {
  const head = () => document.querySelector('.print-head') as HTMLElement;

  it('lleva logo, pestaña, corte y filtros activos; es solo de papel (aria-hidden, sin h1 extra)', async () => {
    const user = userEvent.setup();
    show(() => ok(PDF_DOC));
    await screen.findByRole('tablist');
    await user.selectOptions(screen.getByLabelText('Gerente'), 'Ana');
    await user.selectOptions(screen.getByLabelText('Archivo'), 'ana.xlsx');
    expect(head()).toBeTruthy();
    expect(head().textContent).toContain('Tablero del portafolio');
    expect(head().textContent).toContain('Portafolio');
    expect(head().textContent).toContain('6 dic 2026');
    expect(head().textContent).toContain('Gerente: Ana');
    expect(head().textContent).toContain('Archivo: Ana Pérez');
    expect(head().querySelector('img')).toBeTruthy();
    expect(head().getAttribute('aria-hidden')).toBe('true');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('AC9: el encabezado del Tablero usa el aspecto nuevo: título entero, sin parte naranja', async () => {
    show(() => ok(PDF_DOC));
    await screen.findByRole('tablist');
    expect(head().querySelector('.ttl .acc')).toBeNull();
    expect(head().querySelector('.ttl')?.textContent).toMatch(/^Tablero del portafolio · /);
  });

  it('AC9, AC2: en la hoja la salud de cada fila lleva forma y texto (se distingue en blanco y negro)', async () => {
    show(() => ok(PDF_DOC));
    await screen.findByRole('tablist');
    const marks = [...document.querySelectorAll('table.data .state-mark')];
    expect(marks.length).toBeGreaterThan(0);
    for (const m of marks) {
      expect(m.querySelector('svg[data-shape]')).not.toBeNull();
      expect(m.querySelector('.state-text')?.textContent).toMatch(/^(Crítico|Atención|Saludable)$/);
    }
  });

  it('sigue a la pestaña visible', async () => {
    const user = userEvent.setup();
    show(() => ok(PDF_DOC));
    await screen.findByRole('tablist');
    await user.click(screen.getByRole('tab', { name: /^Hitos y beneficios/ }));
    expect(within(head()).getByText('Hitos y beneficios')).toBeTruthy();
    await user.click(screen.getByRole('tab', { name: /^Datos/ }));
    expect(head().textContent).toContain('Datos');
    expect(head().textContent).toContain('No aplican');
  });

  it('en Proyecto indica el proyecto elegido en vez de los filtros', async () => {
    const user = userEvent.setup();
    show(() => ok(PDF_DOC));
    await screen.findByRole('tablist');
    await user.click(screen.getByRole('tab', { name: /^Proyecto/ }));
    expect(head().textContent).toContain('Proyecto: P-001');
  });
});

describe('T119: printFiltersText', () => {
  const opts = { files: [{ value: 'a.xlsx', label: 'Ana' }] };
  const base = { filters: NO_FILTERS, includeClosed: false };

  it('sin filtros dice «Sin filtros» y sin cerrados', () => {
    expect(printFiltersText('portafolio', base, opts, null)).toBe('Sin filtros · sin proyectos cerrados');
  });

  it('lista cada filtro activo y los cerrados', () => {
    const text = printFiltersText(
      'riesgos',
      {
        filters: {
          file: 'a.xlsx',
          manager: 'Ana',
          projectType: 'TI',
          level: 'Simple',
          health: 'Crítico',
          readyToSign: false,
        },
        includeClosed: true,
      },
      opts,
      null,
    );
    expect(text).toBe(
      'Archivo: Ana · Gerente: Ana · Tipo: TI · Nivel: Simple · Salud: Crítico · con proyectos cerrados',
    );
  });

  it('Proyecto y Datos no usan los filtros', () => {
    expect(printFiltersText('proyecto', base, opts, 'P-009')).toBe('Proyecto: P-009');
    expect(printFiltersText('datos', base, opts, null)).toBe('No aplican a esta pestaña');
  });
});
