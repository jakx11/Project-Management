// @vitest-environment jsdom
// En las pruebas, los puntos del documento inicial existen siempre.
/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProjectSummary } from './api';
import { gateItemIds } from '../modules/energy-plants/domain/rules';
import { plantClient, plantDoc, plantView, TODAY } from './plant-test-utils';
import { expectNoViolations, fakeClient, ok, renderApp, setupState } from './test-utils';

// T606: crear una planta, sus pestañas, botón principal, KPIs, Resumen y la lista (CA-01 a CA-04, CA-09).

afterEach(() => {
  window.location.hash = '';
  vi.useRealTimers();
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

  it('CA-09: cada cifra del Resumen y las fechas clave vencidas, por su valor', async () => {
    const doc = plantDoc((d) => {
      d.info.types = ['Solar'];
      d.answers.A3 = { answer: 'Fibra', detail: null };
      d.checklist['1.1']!.mark = '☑';
      d.checklist['1.2']!.mark = 'N/A';
      for (const step of [2, 6]) for (const id of gateItemIds(step)) d.checklist[id]!.mark = '☑';
      // Hoy es 2026-12-02. Vencidas sin compuerta: internet y equipos. No cuentan la del paso 6 (lista),
      // la de hoy ni la futura.
      d.dates.construccion.date = '2026-11-01';
      d.dates.internet.date = '2026-11-02';
      d.dates.equipos.date = '2026-11-03';
      d.dates.colaboradores.date = TODAY;
      d.dates.cod.date = '2027-06-30';
      const base = d.requirements[0]!;
      d.requirements = [
        { ...base, id: 'R-1', status: 'Sí', priority: 'Alta', trace: ['☑', '☑', '☐', 'N/A', 'N/A'] },
        { ...base, id: 'R-2', status: 'Por confirmar', priority: 'Alta' },
        { ...base, id: 'R-3', status: 'Por confirmar', priority: 'Media' },
        { ...base, id: 'R-4', status: 'No', priority: 'Alta', trace: ['☑', '☑', '☑', '☑', '☑'] },
      ];
      const equipment = d.equipment[0]!;
      d.equipment = ['Definido', 'Aprobado', 'Pendiente'].map((status, i) => ({
        ...equipment,
        id: `EQ-${String(i)}`,
        status,
      }));
      const person = {
        role: null,
        origin: null,
        device: null,
        sap: '☐' as const,
        prometheus: '☐' as const,
        autodesk: '☐' as const,
        office365: '☐' as const,
        otherAccess: null,
        requiredDate: null,
        status: null,
      };
      d.people = ['Uno', 'Dos', null].map((name) => ({ ...person, name }));
      const ticket = {
        esferaId: 'T',
        date: null,
        requester: null,
        reason: 'r',
        ipFrom: null,
        ipTo: null,
        network: null,
        ports: null,
        info: null,
        status: null,
        attendedOn: null,
        assignee: null,
        vendor: null,
      };
      const complete = { ...ticket, ipFrom: 'a', ipTo: 'b', network: 'OT', ports: '1' };
      d.tickets = [
        { ...complete, status: 'Abierto' },
        { ...ticket, status: 'En revisión' },
        { ...ticket, status: 'Cerrado' },
        ticket,
      ];
      d.approvals[0]!.signed = '☑';
      d.approvals[1]!.signed = '☑';
    });
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(`${TODAY}T12:00:00`));
    renderApp(plantClient(plantView(doc)), '#/p/P-007/resumen');
    const panel = await screen.findByRole('region', { name: 'Resumen del Levantamiento' });
    const figures = Object.fromEntries(
      [...panel.querySelectorAll('dt')].map((dt) => [dt.textContent, dt.nextElementSibling?.textContent]),
    );
    expect(figures).toEqual({
      'Avance del Checklist': '7,9 % (11 hechos, 129 por hacer)',
      'Compuertas listas': '2 de 12',
      'Preguntas respondidas': '3 de 45',
      'Fechas clave recibidas': '5 de 8',
      'Requerimientos confirmados': '1 de 3 (33,3 %)',
      'De prioridad Alta por confirmar': '1',
      Trazabilidad: '15,4 %',
      'Equipos definidos': '2 de 3',
      'Personas en el listado': '2',
      'Tickets abiertos': '2',
      'Tickets incompletos': '3',
      'Firmas de aprobación': '2 de 7',
    });
    const overdue = within(screen.getByRole('list', { name: 'Indicadores de la planta' }))
      .getByText('Fechas clave vencidas')
      .closest('li')!;
    expect(overdue.textContent).toContain('2Vencidas y sin sus compuertas listas');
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
