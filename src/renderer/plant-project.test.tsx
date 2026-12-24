// @vitest-environment jsdom
// En las pruebas, los puntos del documento inicial existen siempre.
/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProjectSummary } from './api';
import { plantClient, plantDoc, plantView } from './plant-test-utils';
import { expectNoViolations, fakeClient, ok, renderApp, setupState } from './test-utils';

// T606: crear una planta, sus pestañas, botón principal, KPIs, Resumen y la lista (CA-01 a CA-04, CA-09).

afterEach(() => {
  window.location.hash = '';
});

const tabs = () =>
  within(screen.getByRole('navigation', { name: 'Secciones del proyecto' }))
    .getAllByRole('link')
    .map((a) => a.textContent);

describe('T606: ficha de una planta', () => {
  it('CA-03/CA-04: pestañas propias, frase del paso y botón a la siguiente compuerta', async () => {
    renderApp(plantClient(plantView()), '#/p/P-007/resumen');
    expect(await screen.findByRole('heading', { level: 1, name: /Planta Solar de ejemplo/ })).toBeTruthy();
    expect(tabs()).toEqual([
      'Resumen',
      'Levantamiento',
      'Cronograma',
      'RAID',
      'Transferencia y cierre',
      'Editar datos',
    ]);
    expect(document.querySelector('.finding')?.textContent).toBe(
      'Paso 1 · Kickoff del proyecto. Aprueba Sponsor Ejecutivo. Faltan 4 de 4 puntos de la compuerta.',
    );
    expect(screen.getByRole('link', { name: 'Ir a la compuerta del paso 1' }).getAttribute('href')).toBe(
      '#/p/P-007/levantamiento/checklist/1',
    );
    expect(screen.queryByRole('link', { name: /Importar desde Excel/ })).toBeNull();
    await expectNoViolations();
  });

  it('CA-04: con las 12 compuertas listas lleva a Transferencia y cierre; cerrada, no hay botón', async () => {
    const doc = plantDoc((d) => {
      for (const item of Object.values(d.checklist)) item.mark = '☑';
    });
    const first = renderApp(plantClient(plantView(doc)), '#/p/P-007/resumen');
    const link = await screen.findByRole('link', { name: 'Ir a Transferencia y cierre' });
    expect(link.getAttribute('href')).toBe('#/p/P-007/transferencia');
    first.unmount();
    const closed = plantView();
    renderApp(
      plantClient({ ...closed, general: { ...closed.general, status: 'Cerrado' } }),
      '#/p/P-007/resumen',
    );
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('link', { name: /Ir a / })).toBeNull();
  });

  it('CA-09: KPIs y Resumen con las cifras de la hoja «Resumen»', async () => {
    const doc = plantDoc((d) => {
      d.checklist['1.1']!.mark = '☑';
      d.dates.cod.date = '2027-06-30';
    });
    renderApp(plantClient(plantView(doc)), '#/p/P-007/resumen');
    const kpis = await screen.findByRole('list', { name: 'Indicadores de la planta' });
    expect(kpis.textContent).toContain('Compuertas listas');
    expect(kpis.textContent).toContain('de 12');
    const panel = screen.getByRole('region', { name: 'Resumen del Levantamiento' });
    expect(panel.textContent).toContain('de 45');
    expect(panel.textContent).toContain('1 de 8');
    expect(panel.textContent).toContain('Trazabilidad');
    const gates = screen.getByRole('region', { name: 'Los 12 pasos y sus compuertas' });
    expect(within(gates).getAllByRole('row')).toHaveLength(13);
    expect(screen.queryByRole('heading', { name: 'Puntos de Control' })).toBeNull();
  });

  it('una pestaña que la planta no tiene muestra el Resumen', async () => {
    renderApp(plantClient(plantView()), '#/p/P-007/pc');
    expect(await screen.findByRole('region', { name: 'Resumen del Levantamiento' })).toBeTruthy();
  });
});

const summary = (patch: Partial<ProjectSummary>): ProjectSummary => ({
  id: 'P-007',
  name: 'Planta Solar de ejemplo',
  level: 'Sin clasificar',
  health: 'Saludable',
  healthCause: null,
  status: 'Activo',
  publicationStatus: 'Publicado',
  lastPublishedAt: null,
  projectType: null,
  ...patch,
});

describe('T606: lista y «Nuevo proyecto»', () => {
  it('CA-02: la planta lleva la etiqueta «Planta nueva» en el lugar del nivel', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(setupState({ teamFolder: 'C:/equipo', teamFolderAvailable: true })) },
      projects: { list: () => ok([summary({ isPlant: true })]) },
      teamFolder: { problems: () => ok([]) },
    });
    renderApp(client);
    const row = (await screen.findByRole('link', { name: /Planta Solar/ })).closest('tr') as HTMLElement;
    expect(within(row).getByText('Planta nueva')).toBeTruthy();
    expect(within(row).queryByText('Sin clasificar')).toBeNull();
  });

  it('CA-01: con «Sí» se crea la planta, sin elegir el modo de cronograma', async () => {
    const create = vi.fn(() => ok(plantView()));
    const client = fakeClient({
      setup: { getState: () => ok(setupState({ teamFolder: 'C:/equipo', teamFolderAvailable: true })) },
      projects: { list: () => ok([]), proposeId: () => ok('P-007'), create },
      teamFolder: { problems: () => ok([]) },
    });
    const user = userEvent.setup();
    renderApp(client);
    await user.click(await screen.findByRole('button', { name: 'Nuevo proyecto' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('switch', { name: '¿Es proyecto de Plantas Nuevas?' }));
    expect(within(dialog).queryByRole('radio', { name: 'Sin cronograma' })).toBeNull();
    await user.type(within(dialog).getByLabelText('Nombre del proyecto'), 'Planta de ejemplo');
    await user.click(within(dialog).getByRole('button', { name: 'Crear proyecto' }));
    expect(create).toHaveBeenCalledWith('P-007', expect.objectContaining({ scheduleMode: 'con' }), true);
  });
});

describe('T613: exportar una planta (CA-18)', () => {
  it('«Exportar a Excel» de la ficha pide el libro del Levantamiento, no el del portafolio', async () => {
    const exportExcel = vi.fn(() => ok({ saved: true }));
    const toExcel = vi.fn(() => ok('C:/no'));
    renderApp(plantClient(plantView(), { plant: { exportExcel }, export: { toExcel } }), '#/p/P-007/resumen');
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Exportar a Excel' }));
    expect(exportExcel).toHaveBeenCalledWith('P-007');
    expect(toExcel).not.toHaveBeenCalled();
    expect(await screen.findByText('Proyecto exportado exitosamente')).toBeTruthy();
  });
});
