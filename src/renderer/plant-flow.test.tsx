// @vitest-environment jsdom
// En las pruebas, las filas buscadas existen siempre.
/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { newTransfer } from '../modules/pmo/transfer/template';
import { emptySchedule } from '../modules/pmo/schedule/types';
import { plantClient, plantDoc, plantView } from './plant-test-utils';
import { renderApp } from './test-utils';

// T614: lo del Levantamiento llega a la transferencia (CA-23) y al cronograma (CA-20). Datos inventados.

afterEach(() => {
  window.location.hash = '';
});

const doc = () =>
  plantDoc((d) => {
    d.info.plantName = 'Planta de ejemplo';
    d.info.opsRep = 'Rosa Operaciones';
    d.info.modality = 'Parcial (por secciones)';
    d.info.sections = 2;
    d.dates.cod.date = '2027-09-30';
  });

const openDelivery = async () => {
  await userEvent.setup().click(await screen.findByRole('button', { name: /Entrega/ }));
};

describe('T614: transferencia prellenada (CA-23)', () => {
  it('sin guardar, nace con los datos de la planta', async () => {
    renderApp(plantClient(plantView(doc())), '#/p/P-007/transferencia');
    await openDelivery();
    for (const value of ['Planta de ejemplo', '2027-09-30', 'Ana Prueba', 'Rosa Operaciones'])
      expect(screen.getByDisplayValue(value)).toBeTruthy();
    expect((screen.getByLabelText(/Modalidad de entrega/) as HTMLSelectElement).value).toBe('Parcial');
    expect(screen.getAllByText('Sección 2').length).toBeGreaterThan(0);
  });

  it('una entrega definitiva nace «Definitiva»', async () => {
    const definitive = doc();
    definitive.info.modality = 'Definitiva (one-shot)';
    definitive.info.sections = null;
    renderApp(plantClient(plantView(definitive)), '#/p/P-007/transferencia');
    await openDelivery();
    expect((screen.getByLabelText(/Modalidad de entrega/) as HTMLSelectElement).value).toBe('Definitiva');
  });

  it('una transferencia guardada no se toca', async () => {
    const saved = newTransfer();
    saved.delivery.system = 'Sistema ya guardado';
    renderApp(plantClient(plantView(doc(), { transfer: saved })), '#/p/P-007/transferencia');
    await openDelivery();
    expect(screen.getByDisplayValue('Sistema ya guardado')).toBeTruthy();
    expect(screen.queryByDisplayValue('Planta de ejemplo')).toBeNull();
    expect(screen.queryByDisplayValue('2027-09-30')).toBeNull();
  });
});

describe('T614: fechas «del Levantamiento» en el cronograma (CA-20)', () => {
  const OFFICIAL = 'Fecha de COD (operación comercial)';
  const open = async () => {
    const schedule = {
      ...emptySchedule(),
      keyDates: [
        { name: OFFICIAL, plannedDate: '2027-09-30', actualDate: null, linkedTaskId: null },
        { name: 'Fecha propia', plannedDate: '2027-05-05', actualDate: null, linkedTaskId: null },
      ],
    };
    renderApp(plantClient(plantView(doc(), { schedule })), '#/p/P-007/cronograma');
    const user = userEvent.setup();
    const views = await screen.findByRole('group', { name: 'Vista del cronograma' });
    await user.click(within(views).getByRole('button', { name: 'Fechas clave' }));
    return user;
  };

  it('marca solo las oficiales', async () => {
    await open();
    const row = (name: string) => screen.getByRole('button', { name }).closest('tr')!;
    const mark = within(row(OFFICIAL)).getByText('del Levantamiento');
    // La celda del nombre recorta con «…» todo `span` (`.cut span`): la marca no puede ser uno, o se lee a medias.
    expect(mark.closest('span')).toBeNull();
    expect(within(row('Fecha propia')).queryByText('del Levantamiento')).toBeNull();
  });

  it('en la oficial no se edita el nombre ni la fecha plan ni se quita; la real y la actividad sí', async () => {
    const user = await open();
    await user.click(screen.getByRole('button', { name: OFFICIAL }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.queryByRole('textbox', { name: /^Fecha clave/ })).toBeNull();
    expect(dialog.queryByLabelText(/^Fecha planificada/)).toBeNull();
    expect(dialog.getByLabelText(/Fecha real/)).toBeTruthy();
    expect(dialog.getByLabelText(/Actividad ligada/)).toBeTruthy();
    expect(dialog.queryByRole('button', { name: 'Quitar fecha clave' })).toBeNull();
    expect(dialog.getByRole('link', { name: 'Levantamiento' }).getAttribute('href')).toBe(
      '#/p/P-007/levantamiento/fechas',
    );
  });

  it('una fecha propia se sigue editando entera', async () => {
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Fecha propia' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByLabelText(/^Fecha planificada/)).toBeTruthy();
    expect(dialog.getByRole('button', { name: 'Quitar fecha clave' })).toBeTruthy();
  });
});
