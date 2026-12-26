// @vitest-environment jsdom
// En las pruebas, los puntos del documento inicial existen siempre.
/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { gateItemIds } from '../modules/energy-plants/domain/rules';
import type { PlantData } from '../modules/energy-plants/domain/types';
import type { Client, ProjectView } from './api';
import { plantClient, plantDoc, plantView } from './plant-test-utils';
import { expectNoViolations, ok, renderApp } from './test-utils';

// T608: Cuestionario y Checklist con compuertas (CA-07, CA-08, CA-10).

afterEach(() => {
  window.location.hash = '';
});

function open(sub: string, view: ProjectView = plantView()) {
  const update = vi.fn((_id: string, _section: string, data: unknown) => ok(plantView(data as PlantData)));
  renderApp(
    plantClient(view, { projects: { update: update as unknown as Client['projects']['update'] } }),
    `#/p/P-007/levantamiento/${sub}`,
  );
  return { update, user: userEvent.setup() };
}

describe('CR-05: lo que falta en cada tarjeta de paso', () => {
  it('dice «✓ Lista», «Falta 1 punto» o «Faltan N puntos»', async () => {
    const doc = plantDoc((d) => {
      const mark = (step: number, pending: number) => {
        const ids = gateItemIds(step);
        ids.forEach((id, i) => {
          d.checklist[id] = { ...d.checklist[id]!, mark: i < pending ? '☐' : '☑' };
        });
      };
      mark(1, 0);
      mark(2, 1);
      mark(3, 2);
    });
    open('checklist/1', plantView(doc));
    const steps = within(await screen.findByRole('navigation', { name: 'Pasos' })).getAllByRole('link');
    expect(steps.slice(0, 3).map((a) => a.querySelector('small')?.textContent)).toEqual([
      '✓ Lista',
      'Falta 1 punto',
      'Faltan 2 puntos',
    ]);
  });
});

describe('CA-08: fechas de un punto', () => {
  it('«Fecha compromiso» y «Fecha real» se guardan cada una en su dato', async () => {
    const { update, user } = open('checklist/1');
    fireEvent.change(await screen.findByLabelText('Fecha compromiso de 1.1'), {
      target: { value: '2027-04-01' },
    });
    fireEvent.change(screen.getByLabelText('Fecha real de 1.1'), { target: { value: '2027-05-02' } });
    await user.click(screen.getByRole('button', { name: 'Guardar Levantamiento' }));
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(saved(update).checklist['1.1']).toMatchObject({ due: '2027-04-01', done: '2027-05-02' });
  });
});

const select = (name: RegExp) => screen.getByRole<HTMLSelectElement>('combobox', { name });
const saved = (update: ReturnType<typeof open>['update']) => update.mock.calls[0]?.[2] as PlantData;

describe('T608: «Cuestionario»', () => {
  it('CA-07: 8 bloques; A1, A2 y A6 salen de «Proyecto» y G1–G3 cuentan personas', async () => {
    const doc = plantDoc((d) => {
      d.info.types = ['Solar', 'BESS'];
      d.people.push({
        name: 'Elena Ensayo',
        role: null,
        origin: 'Nueva contratación',
        device: 'Laptop',
        sap: '☐',
        prometheus: '☐',
        autodesk: '☐',
        office365: '☐',
        otherAccess: null,
        requiredDate: null,
        status: null,
      });
    });
    open('cuestionario', plantView(doc));
    await screen.findByRole('heading', { name: 'A · El proyecto' });
    expect(screen.getByRole('heading', { name: 'H · Otros elementos' })).toBeTruthy();
    const a1 = screen.getByRole('group', { name: /^A1 · / });
    expect(a1.textContent).toContain('Solar + BESS');
    expect(screen.getByRole('group', { name: /^A2 · / }).textContent).toContain('Pueblo de ejemplo');
    expect(within(a1).queryByRole('combobox')).toBeNull();
    expect(screen.getByRole('group', { name: /^G1 · / }).textContent).toContain('1 persona');
    expect(screen.getByRole('group', { name: /^G2 · / }).textContent).toContain('0 personas');
    await expectNoViolations();
  });

  it('opciones oficiales y «otro texto»', async () => {
    const { update, user } = open('cuestionario');
    await screen.findByRole('combobox', { name: /^A3 · / });
    await user.selectOptions(select(/^A3 · /), 'Otro (escribir)');
    await user.type(screen.getByRole('textbox', { name: 'Otro texto de A3' }), 'Satélite');
    await user.click(screen.getByRole('button', { name: 'Guardar Levantamiento' }));
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(saved(update).answers.A3).toEqual({ answer: 'Satélite', detail: null });
  });

  it('atenúa las dependientes y dice por qué; CA-10: cambia los requerimientos y lo avisa', async () => {
    const { update, user } = open('cuestionario');
    await screen.findByRole('combobox', { name: /^B1 · / });
    expect(screen.queryByText(/No aplica: B1/)).toBeNull();
    expect(screen.queryByText(/requerimientos? cambi/)).toBeNull();
    await user.selectOptions(select(/^B1 · /), 'No');
    expect(screen.getByRole('group', { name: /^B2 · / }).textContent).toContain('No aplica: B1 es «No»');
    const notice = screen.getByRole('status', { name: 'Requerimientos' });
    expect(notice.textContent).toMatch(/\d+ requerimientos? cambi/);
    await user.click(screen.getByRole('button', { name: 'Guardar Levantamiento' }));
    await waitFor(() => expect(update).toHaveBeenCalled());
    const auto = saved(update).requirements.filter((r) => r.auto);
    expect(auto.length).toBeGreaterThan(0);
    expect(auto.every((r) => r.status === 'No')).toBe(true);
  });

  it('volver atrás la respuesta deja todo como estaba, sin borrador', async () => {
    const { user } = open('cuestionario');
    await screen.findByRole('combobox', { name: /^B1 · / });
    await user.selectOptions(select(/^B1 · /), 'No');
    await user.selectOptions(select(/^B1 · /), '');
    expect(screen.getByText('Sin cambios.')).toBeTruthy();
  });
});

describe('T608: «Checklist»', () => {
  const steps = () => within(screen.getByRole('navigation', { name: 'Pasos' }));

  it('CA-08: sin paso en la ruta abre el siguiente pendiente, con quién aprueba, fechas y avance', async () => {
    open('checklist');
    expect(await screen.findByRole('heading', { name: 'Paso 1 · Kickoff del proyecto' })).toBeTruthy();
    expect(steps().getAllByRole('link')).toHaveLength(12);
    expect(
      steps()
        .getByRole('link', { name: /^1 Kickoff/ })
        .getAttribute('aria-current'),
    ).toBe('step');
    expect(document.querySelector('.plant-step-head')?.textContent).toContain('Aprueba: Sponsor Ejecutivo');
    expect(document.querySelector('.plant-step-head')?.textContent).toContain('0 de 10 puntos hechos');
    expect(screen.queryByText(/aún está pendiente/)).toBeNull();
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(11);
    await expectNoViolations();
  });

  it('un paso posterior se puede trabajar, con aviso; muestra sus fechas clave', async () => {
    const doc = plantDoc((d) => {
      d.dates.construccion.date = '2027-03-01';
    });
    open('checklist/6', plantView(doc));
    await screen.findByRole('heading', { name: /^Paso 6 · / });
    expect(screen.getByText(/La compuerta del paso 1 aún está pendiente/)).toBeTruthy();
    const head = document.querySelector('.plant-step-head') as HTMLElement;
    expect(head.textContent).toContain('Inicio de construcción de la planta: 1 mar 2027');
  });

  it('marcar los puntos de compuerta la deja lista; el documento lleva marca, nombre y notas', async () => {
    const { update, user } = open('checklist/1');
    await screen.findByRole('heading', { name: /^Paso 1 · / });
    const gates = within(screen.getByRole('table'))
      .getAllByRole('row')
      .filter((r) => within(r).queryByText('Compuerta') !== null && r.querySelector('select') !== null);
    expect(gates).toHaveLength(4);
    for (const row of gates) await user.selectOptions(within(row).getByRole('combobox'), '☑');
    expect(document.querySelector('.plant-step-head')?.textContent).toContain('Compuerta: Lista');
    expect(steps().getByRole('link', { name: /^1 Kickoff/ }).textContent).toContain('Lista');
    await user.type(screen.getByRole('textbox', { name: 'Nombre de 1.1' }), 'Fausto 3 Demo');
    await user.type(screen.getByRole('textbox', { name: 'Notas de 1.1' }), 'Acta 3');
    await user.click(screen.getByRole('button', { name: 'Guardar Levantamiento' }));
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(saved(update).checklist['1.1']).toMatchObject({ name: 'Fausto  Demo', notes: 'Acta 3' });
  });

  it('CA-04: «Ir a la compuerta del paso N» aterriza en ese paso y conserva lo no guardado al cambiar', async () => {
    const doc = plantDoc((d) => {
      for (const id of ['1.1', '1.2']) d.checklist[id]!.mark = '☑';
      for (const [id, item] of Object.entries(d.checklist)) if (id.startsWith('1.')) item.mark = '☑';
    });
    renderApp(plantClient(plantView(doc)), '#/p/P-007/resumen');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('link', { name: 'Ir a la compuerta del paso 2' }));
    await screen.findByRole('heading', { name: /^Paso 2 · / });
    await user.type(screen.getByRole('textbox', { name: 'Notas de 2.1' }), 'pendiente de firma');
    await user.click(steps().getByRole('link', { name: /^3 / }));
    await screen.findByRole('heading', { name: /^Paso 3 · / });
    await user.click(steps().getByRole('link', { name: /^2 / }));
    expect((await screen.findByRole<HTMLInputElement>('textbox', { name: 'Notas de 2.1' })).value).toBe(
      'pendiente de firma',
    );
  });
});
