// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PlantData } from '../modules/energy-plants/domain/types';
import type { Client, ProjectView } from './api';
import { plantClient, plantDoc, plantView } from './plant-test-utils';
import { expectNoViolations, ok, renderApp } from './test-utils';

// T607: estado y guardado del Levantamiento; «Proyecto» y «Fechas» (CA-05, CA-06, CA-14, CA-16, CA-24).

import { requiredFields } from './test-utils';
afterEach(() => {
  window.location.hash = '';
});

/** Abre una sub-pantalla y recoge lo que se manda a guardar. */
function open(sub: string, view: ProjectView = plantView(), drafts: Parameters<typeof plantClient>[1] = {}) {
  const update = vi.fn((_id: string, section: string, data: unknown) =>
    ok(
      section === 'plant'
        ? plantView(data as PlantData, { general: view.general })
        : { ...view, general: data as ProjectView['general'] },
    ),
  );
  const save = vi.fn(() => ok(null));
  renderApp(
    plantClient(view, {
      ...drafts,
      projects: { update: update as unknown as Client['projects']['update'] },
      drafts: { save, ...drafts.drafts },
    }),
    `#/p/P-007/levantamiento/${sub}`,
  );
  return { update, save, user: userEvent.setup() };
}

const field = (name: string) => screen.getByLabelText(name) as HTMLInputElement;
const saveButton = () => screen.getByRole('button', { name: 'Guardar Levantamiento' });

describe('T607: «Proyecto»', () => {
  it('CA-05/CA-24: los 13 campos, con los datos generales en su sitio y pedidos una sola vez', async () => {
    open('proyecto');
    expect((await screen.findByLabelText<HTMLInputElement>('Nombre del proyecto')).value).toBe(
      'Planta Solar de ejemplo',
    );
    expect(field('Ubicación (país, departamento, municipio)').value).toBe('Pueblo de ejemplo');
    expect(field('Inicio planificado del proyecto').value).toBe('2026-07-06');
    expect(field('Gerente de Proyecto de Tecnología').value).toBe('Ana Prueba');
    expect(field('Sponsor Ejecutivo').value).toBe('Beto Ejemplo');
    for (const label of [
      'Proyecto / PID',
      'Planta',
      'Capacidad (MW)',
      'Modalidad de entrega',
      'Representante de Operaciones',
      'Representante EPC',
      'Versión y fecha',
    ])
      expect(screen.getByLabelText(label)).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Tipo de proyecto' })).toBeTruthy();
    expect(screen.queryByLabelText('N.º de secciones (si la entrega es parcial)')).toBeNull();
    const subs = within(screen.getByRole('navigation', { name: 'Secciones del Levantamiento' }));
    expect(subs.getAllByRole('link').map((a) => a.textContent)).toEqual([
      'Proyecto',
      'Fechas',
      'Cuestionario',
      'Checklist',
      'Requerimientos',
      'Equipos',
      'Personal y equipos',
      'Tickets técnicos',
      'Supuestos',
      'Aprobaciones',
      'Cambios',
    ]);
    expect(subs.getByRole('link', { name: 'Proyecto' }).getAttribute('aria-current')).toBe('page');
    await expectNoViolations();
  });

  it('guarda los datos generales por su sección y lo propio en el documento de la planta', async () => {
    const { update, save, user } = open('proyecto');
    const manager = await screen.findByLabelText('Gerente de Proyecto de Tecnología');
    await user.clear(manager);
    await user.type(manager, 'Carla 9 Muestra');
    await user.type(field('Capacidad (MW)'), '1.250,5abc');
    await user.click(screen.getByRole('checkbox', { name: 'Solar' }));
    await user.click(screen.getByRole('checkbox', { name: 'BESS' }));
    await user.selectOptions(field('Modalidad de entrega'), 'Parcial (por secciones)');
    await user.type(field('N.º de secciones (si la entrega es parcial)'), '3x');
    fireEvent.blur(field('Capacidad (MW)'));
    await waitFor(() => expect(save).toHaveBeenCalledWith('P-007:plant', expect.anything()));
    expect(screen.getByText(/sin guardar/)).toBeTruthy();
    await user.click(saveButton());
    await waitFor(() => expect(update).toHaveBeenCalledTimes(2));
    const [general, plant] = update.mock.calls;
    expect(general?.[1]).toBe('general');
    expect(general?.[2]).toMatchObject({ projectManager: 'Carla  Muestra', name: 'Planta Solar de ejemplo' });
    expect(plant?.[1]).toBe('plant');
    expect((plant?.[2] as PlantData).info).toMatchObject({
      capacityMw: 1250.5,
      types: ['Solar', 'BESS'],
      sections: 3,
    });
    expect(plant?.[2]).not.toHaveProperty('gProjectManager');
  });

  it('sin tocar los datos generales, solo se guarda el documento', async () => {
    const { update, user } = open('proyecto');
    await user.type(await screen.findByLabelText('Planta'), 'Central de ejemplo');
    await user.click(saveButton());
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    expect(update.mock.calls[0]?.[1]).toBe('plant');
  });

  it('CA-16: un número mal escrito no se guarda; el campo lo dice en español', async () => {
    const { update, user } = open('proyecto');
    await user.type(await screen.findByLabelText('Capacidad (MW)'), '1.5');
    await user.click(saveButton());
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Capacidad (MW): escriba un número, 0 o más.',
    );
    expect(field('Capacidad (MW)').getAttribute('aria-invalid')).toBe('true');
    expect(update).not.toHaveBeenCalled();
  });

  it('el nombre del proyecto es obligatorio', async () => {
    const { update, user } = open('proyecto');
    await user.clear(await screen.findByLabelText('Nombre del proyecto'));
    await user.click(saveButton());
    expect((await screen.findByRole('alert')).textContent).toContain(
      'El nombre del proyecto es obligatorio.',
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('CA-14: recupera el borrador de la sesión anterior', async () => {
    const view = plantView();
    const info = { ...(view.plant as PlantData).info, plantName: 'Del borrador' };
    open('proyecto', view, { drafts: { get: () => ok({ info }) } });
    await waitFor(() => expect(field('Planta').value).toBe('Del borrador'));
    expect(screen.getByText(/se recuperó/i)).toBeTruthy();
  });

  it('«Descartar cambios» vuelve a lo guardado', async () => {
    const { user } = open('proyecto');
    const name = await screen.findByLabelText<HTMLInputElement>('Nombre del proyecto');
    await user.type(name, ' 2');
    await user.click(screen.getByRole('button', { name: 'Descartar cambios' }));
    await waitFor(() => expect(name.value).toBe('Planta Solar de ejemplo'));
  });
});

describe('CA-05: guardar desde «Proyecto» con un borrador de «Editar datos» pendiente', () => {
  const KEY = 'P-007:general';
  const typed = (view: ProjectView) => ({
    name: view.general.name,
    location: view.general.location ?? '',
    startDate: view.general.startDate ?? '',
    projectManager: view.general.projectManager ?? '',
    sponsor: view.general.sponsor ?? '',
    plannedEndDate: '',
    approvedBudgetUsd: '123.456',
    statusComment: 'A medias',
  });

  /** Como el servicio: guardar «general» borra su borrador. */
  function openWithDraft(rejectPlant = false) {
    const view = plantView();
    const drafts = new Map<string, unknown>([[KEY, typed(view)]]);
    let general = view.general;
    const update = vi.fn((_id: string, section: string, data: unknown) => {
      if (section === 'plant')
        return rejectPlant
          ? { ok: false as const, code: 'Internal', message: 'No se pudo.' }
          : ok(plantView(data as PlantData, { general }));
      drafts.delete(KEY);
      general = data as ProjectView['general'];
      return ok({ ...view, general });
    });
    renderApp(
      plantClient(view, {
        projects: { update: update as unknown as Client['projects']['update'] },
        drafts: {
          get: ((key: string) => ok(drafts.get(key) ?? null)) as Client['drafts']['get'],
          save: ((key: string, value: unknown) => {
            drafts.set(key, value);
            return ok(null);
          }) as Client['drafts']['save'],
          discard: ((key: string) => {
            drafts.delete(key);
            return ok(null);
          }) as Client['drafts']['discard'],
        },
      }),
      '#/p/P-007/levantamiento/proyecto',
    );
    return { view, drafts, update, user: userEvent.setup() };
  }

  it.each([
    ['', false],
    [', aunque falle el guardado del Levantamiento', true],
  ])('el borrador sobrevive y solo cambia lo cambiado aquí%s', async (_label, rejectPlant) => {
    const { view, drafts, update, user } = openWithDraft(rejectPlant);
    const sponsor = await screen.findByLabelText('Sponsor Ejecutivo');
    await user.clear(sponsor);
    await user.type(sponsor, 'Nueva Persona');
    await user.click(saveButton());
    await waitFor(() => expect(update).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(drafts.get(KEY)).toEqual({ ...typed(view), sponsor: 'Nueva Persona' }));
  });
});

describe('inicio y COD cambiados en el mismo guardado', () => {
  it.each([
    ['hacia adelante: primero el documento', '2028-01-10', '2028-06-30', ['plant', 'general']],
    ['hacia atrás: primero los datos generales', '2025-01-10', '2025-06-30', ['general', 'plant']],
  ])('%s', async (_label, start, cod, order) => {
    const doc = plantDoc((d) => {
      d.dates.cod.date = '2027-06-30';
    });
    const { update, user } = open('proyecto', plantView(doc));
    fireEvent.change(await screen.findByLabelText('Inicio planificado del proyecto'), {
      target: { value: start },
    });
    await user.click(screen.getByRole('link', { name: 'Fechas' }));
    fireEvent.change(await screen.findByLabelText(/^Fecha: Fecha de COD/), { target: { value: cod } });
    await user.click(saveButton());
    await waitFor(() => expect(update).toHaveBeenCalledTimes(2));
    expect(update.mock.calls.map((c) => c[1])).toEqual(order);
    expect(update.mock.calls.find((c) => c[1] === 'general')?.[2]).toMatchObject({
      startDate: start,
      plannedEndDate: cod,
    });
  });
});

describe('borrar el COD y mover el inicio', () => {
  it('no manda como fin planificado el COD borrado', async () => {
    const doc = plantDoc((d) => {
      d.dates.cod.date = '2027-06-30';
    });
    const view = plantView(doc);
    const { update, user } = open('proyecto', {
      ...view,
      general: { ...view.general, plannedEndDate: '2027-06-30' },
    });
    fireEvent.change(await screen.findByLabelText('Inicio planificado del proyecto'), {
      target: { value: '2027-09-01' },
    });
    await user.click(screen.getByRole('link', { name: 'Fechas' }));
    fireEvent.change(await screen.findByLabelText(/^Fecha: Fecha de COD/), { target: { value: '' } });
    await user.click(saveButton());
    await waitFor(() => expect(update).toHaveBeenCalledTimes(2));
    expect(update.mock.calls.find((c) => c[1] === 'general')?.[2]).toMatchObject({ plannedEndDate: null });
  });
});

describe('T607: «Fechas»', () => {
  it('CA-06: 8 fechas con paso y compromiso; «¿Recibida?» es automática', async () => {
    const { update, user } = open('fechas');
    const table = await screen.findByRole('table', { name: 'Fechas clave' });
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(9);
    const last = rows[8] as HTMLElement;
    expect(last.textContent).toContain('Paso 11, 12');
    expect(within(last).getByText('Pendiente')).toBeTruthy();
    fireEvent.change(within(last).getByLabelText(/^Fecha: /), { target: { value: '2027-06-30' } });
    expect(within(last).getByText('Recibida')).toBeTruthy();
    await user.type(within(last).getByLabelText(/^Quién la entregó: /), 'Dora Modelo 7');
    await user.click(saveButton());
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    expect((update.mock.calls[0]?.[2] as PlantData).dates.cod).toEqual({
      date: '2027-06-30',
      deliveredBy: 'Dora Modelo ',
      receivedOn: null,
    });
    await expectNoViolations();
  });

  it('no guarda un COD anterior al inicio del proyecto', async () => {
    const doc = plantDoc((d) => {
      d.dates.cod.date = '2026-01-01';
    });
    const { update, user } = open('fechas', plantView(doc));
    await user.type(await screen.findByLabelText(/^Quién la entregó: Fecha de COD/), 'X');
    await user.click(saveButton());
    expect((await screen.findByRole('alert')).textContent).toContain('debe ser igual o posterior');
    expect(update).not.toHaveBeenCalled();
  });
});

describe('CR-02 y CR-03: Levantamiento', () => {
  it('en «Proyecto» solo el nombre es obligatorio', async () => {
    open('proyecto');
    await screen.findByLabelText('Nombre del proyecto');
    expect(requiredFields(document.body)).toEqual(['Nombre del proyecto']);
    expect(screen.getByText('Campo obligatorio')).toBeTruthy();
  });
});
