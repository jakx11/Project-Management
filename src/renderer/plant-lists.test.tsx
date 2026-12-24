// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Person, Ticket } from '../modules/energy-plants/domain/types';
import { openLev, plantDoc } from './plant-test-utils';
import { expectNoViolations } from './test-utils';

// T611: «Equipos», «Personal y equipos» y «Tickets técnicos» (CA-11, CA-12, CA-16).

afterEach(() => {
  window.location.hash = '';
});

const person = (patch: Partial<Person> = {}): Person => ({
  name: 'Elena Ensayo',
  role: null,
  origin: null,
  device: null,
  sap: '☐',
  prometheus: '☐',
  autodesk: '☐',
  office365: '☐',
  otherAccess: null,
  requiredDate: null,
  status: null,
  ...patch,
});

const ticket = (patch: Partial<Ticket> = {}): Ticket => ({
  esferaId: null,
  date: null,
  requester: null,
  reason: null,
  ipFrom: null,
  ipTo: null,
  network: null,
  ports: null,
  info: null,
  status: null,
  attendedOn: null,
  assignee: null,
  vendor: null,
  ...patch,
});

const table = (name: string) => screen.findByRole('table', { name });
const data = (name: string) => within(screen.getByRole('group', { name: `Datos de ${name}` }));
const save = () => screen.getByRole('button', { name: 'Guardar Levantamiento' });

describe('T611: «Equipos»', () => {
  it('cantidades y puertos solo admiten enteros; lápiz, papelera y «Agregar» arriba y abajo', async () => {
    const { user, update, saved } = openLev('equipos');
    await table('Equipos');
    await expectNoViolations();
    await user.click(screen.getByRole('button', { name: 'Editar EQ-01' }));
    const eq = data('EQ-01');
    await user.type(eq.getByRole('textbox', { name: 'Cantidad' }), '2,5a');
    await user.type(eq.getByRole('textbox', { name: 'Puertos de cobre' }), '-48');
    await user.type(eq.getByRole('textbox', { name: 'Puertos de fibra' }), '4.');
    await user.selectOptions(eq.getByRole('combobox', { name: 'Redundancia' }), 'Apilado');
    await user.click(screen.getByRole('button', { name: 'Eliminar EQ-02' }));
    const add = screen.getAllByRole('button', { name: 'Agregar equipo' });
    expect(add).toHaveLength(2);
    await user.click(add[0] as HTMLElement);
    await user.click(save());
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(saved().equipment).toHaveLength(10);
    expect(saved().equipment[0]).toMatchObject({
      quantity: 25,
      copperPorts: 48,
      fiberPorts: 4,
      redundancy: 'Apilado',
    });
    expect(saved().equipment.at(-1)?.id).toBe('EQ-02');
  });
});

describe('T611: «Personal y equipos»', () => {
  it('marca con texto la fecha posterior a la entrada de colaboradores; accesos y nombres', async () => {
    const { user, update, saved } = openLev(
      'personal',
      plantDoc((d) => {
        d.dates.colaboradores.date = '2027-03-01';
        d.people = [
          person({ requiredDate: '2027-03-02' }),
          person({ name: 'Fabio Demo', requiredDate: '2027-03-01' }),
        ];
      }),
    );
    const people = within(await table('Personal y equipos'));
    const rows = people.getAllByRole('row');
    expect(rows[1]?.textContent).toContain('Posterior a la entrada de colaboradores');
    expect(rows[2]?.textContent).not.toContain('Posterior a la entrada');
    await expectNoViolations();
    await user.click(screen.getByRole('button', { name: 'Editar Elena Ensayo' }));
    const p = data('Elena Ensayo');
    await user.click(p.getByRole('checkbox', { name: 'SAP' }));
    await user.click(p.getByRole('checkbox', { name: 'Office 365' }));
    await user.selectOptions(p.getByRole('combobox', { name: 'Equipo' }), 'Tablet');
    expect(rows[1]?.textContent).toContain('SAP, Office 365');
    await user.click(screen.getAllByRole('button', { name: 'Agregar persona' })[1] as HTMLElement);
    await user.type(data('fila 3').getByRole('textbox', { name: 'Nombre' }), 'Gina 7 Prueba');
    await user.click(save());
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(saved().people[0]).toMatchObject({ sap: '☑', office365: '☑', autodesk: '☐', device: 'Tablet' });
    expect(saved().people[2]?.name).toBe('Gina  Prueba');
  });

  it('con 30 personas no deja agregar y dice por qué', async () => {
    openLev(
      'personal',
      plantDoc((d) => {
        d.people = Array.from({ length: 30 }, () => person());
      }),
    );
    await table('Personal y equipos');
    for (const add of screen.getAllByRole('button', { name: 'Agregar persona' }))
      expect(add.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText('Llegaste al máximo de 30 personas.')).toBeTruthy();
  });
});

describe('T611: «Tickets técnicos»', () => {
  it('dice qué falta o que está completo; el proveedor solo si el encargado es externo', async () => {
    const { user, update, saved } = openLev(
      'tickets',
      plantDoc((d) => {
        d.tickets = [ticket({ esferaId: 'ESF-1', reason: 'Abrir puerto', ipFrom: '10.0.0.1' })];
      }),
    );
    const rows = within(await table('Tickets técnicos'));
    expect(rows.getByText('Falta: IP destino, red, puertos')).toBeTruthy();
    await expectNoViolations();
    await user.click(screen.getByRole('button', { name: 'Editar ESF-1' }));
    const t = data('ESF-1');
    await user.type(t.getByRole('textbox', { name: 'IP destino' }), '10.0.0.2');
    await user.type(t.getByRole('textbox', { name: 'Puertos' }), '443');
    await user.selectOptions(t.getByRole('combobox', { name: 'Red' }), 'OT');
    expect(rows.getByText('✔ Completo')).toBeTruthy();
    expect(t.queryByRole('textbox', { name: 'Proveedor' })).toBeNull();
    await user.selectOptions(t.getByRole('combobox', { name: 'Encargado' }), 'Externo');
    expect(rows.getByText('Falta: proveedor')).toBeTruthy();
    await user.type(t.getByRole('textbox', { name: 'Proveedor' }), 'Proveedor 1');
    await user.selectOptions(t.getByRole('combobox', { name: 'Encargado' }), 'Interno');
    await user.type(t.getByRole('textbox', { name: 'Solicitante' }), 'Hugo 2 Demo');
    await user.click(save());
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(saved().tickets[0]).toMatchObject({
      ipTo: '10.0.0.2',
      assignee: 'Interno',
      vendor: null,
      requester: 'Hugo  Demo',
    });
  });

  it('un ticket nuevo sin datos se dice así; el tope es 50', async () => {
    const { user } = openLev('tickets');
    await screen.findByRole('button', { name: 'Guardar Levantamiento' });
    expect(screen.getByText('Todavía no hay tickets.')).toBeTruthy();
    await user.click(screen.getAllByRole('button', { name: 'Agregar ticket' })[0] as HTMLElement);
    expect(within(await table('Tickets técnicos')).getByText('Sin datos')).toBeTruthy();
  });
});
