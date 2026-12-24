// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { openLev, plantDoc } from './plant-test-utils';
import { expectNoViolations } from './test-utils';

// T612: «Supuestos», «Aprobaciones» y «Cambios» (CA-13, CA-16).

afterEach(() => {
  window.location.hash = '';
});

const table = (name: string) => screen.findByRole('table', { name });
const text = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });
const save = () => screen.getByRole('button', { name: 'Guardar Levantamiento' });
const addButtons = (noun: string) => screen.getAllByRole('button', { name: `Agregar ${noun}` });

describe('T612: «Supuestos»', () => {
  it('agrega con ID libre, se escribe en la fila, solo nombres, y se quita', async () => {
    const { user, update, saved } = openLev('supuestos');
    await screen.findByText('Todavía no hay supuestos.');
    expect(addButtons('supuesto')).toHaveLength(2);
    await user.click(addButtons('supuesto')[0] as HTMLElement);
    await user.click(addButtons('supuesto')[1] as HTMLElement);
    await user.type(text('Supuesto de S-02'), 'Habrá fibra en el sitio');
    await user.type(text('Responsable de S-02'), 'Irene 4 Demo');
    await expectNoViolations();
    await user.click(screen.getByRole('button', { name: 'Eliminar S-01' }));
    await user.click(save());
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(saved().assumptions).toEqual([
      { id: 'S-02', text: 'Habrá fibra en el sitio', owner: 'Irene  Demo', reviewDate: null },
    ]);
  });

  it('con 30 no deja agregar y dice por qué', async () => {
    openLev(
      'supuestos',
      plantDoc((d) => {
        d.assumptions = Array.from({ length: 30 }, (_, i) => ({
          id: `S-${String(i)}`,
          text: null,
          owner: null,
          reviewDate: null,
        }));
      }),
    );
    await table('Supuestos');
    expect(addButtons('supuesto')[0]?.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText('Llegaste al máximo de 30 supuestos.')).toBeTruthy();
  });
});

describe('T612: «Aprobaciones»', () => {
  it('los 7 roles; la firma es un registro que se dice con texto; tope 10', async () => {
    const { user, update, saved } = openLev('aprobaciones');
    const rows = within(await table('Aprobaciones'));
    expect(rows.getAllByRole('row')).toHaveLength(8);
    await expectNoViolations();
    await user.type(text('Nombre de Sponsor Ejecutivo'), 'Julia 5 Prueba');
    await user.click(screen.getByRole('checkbox', { name: 'Firmado por Sponsor Ejecutivo' }));
    expect(rows.getByText('☑ Firmado')).toBeTruthy();
    for (let i = 0; i < 3; i++) await user.click(addButtons('firma')[0] as HTMLElement);
    expect(screen.getByText('Llegaste al máximo de 10 firmas.')).toBeTruthy();
    await user.click(save());
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(saved().approvals).toHaveLength(10);
    expect(saved().approvals[6]).toMatchObject({ name: 'Julia  Prueba', signed: '☑' });
  });
});

describe('T612: «Cambios»', () => {
  it('registra versión, fecha, descripción y quién aprobó; tope 15', async () => {
    const { user, update, saved } = openLev('cambios');
    await screen.findByText('Todavía no hay cambios registrados.');
    await user.click(addButtons('cambio')[0] as HTMLElement);
    await user.type(text('Versión de fila 1'), '1.1');
    await user.type(text('Descripción de 1.1'), 'Se agrega BESS');
    await user.type(text('Aprobado por de 1.1'), 'Kevin 6 Demo');
    await user.click(save());
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(saved().changes).toEqual([
      { version: '1.1', date: null, description: 'Se agrega BESS', approvedBy: 'Kevin  Demo' },
    ]);
  });
});

describe('T612: «Resumen» (CA-09)', () => {
  it('cuenta lo de estas listas', async () => {
    const doc = plantDoc((d) => {
      d.approvals[0] = { role: 'Rol', name: 'Laura Demo', date: null, signed: '☑' };
    });
    openLev('aprobaciones', doc);
    await table('Aprobaciones');
    window.location.hash = '#/p/P-007/resumen';
    const panel = await screen.findByRole('region', { name: 'Resumen del Levantamiento' });
    for (const label of [
      'Requerimientos confirmados',
      'De prioridad Alta por confirmar',
      'Trazabilidad',
      'Equipos definidos',
      'Personas en el listado',
      'Tickets abiertos',
      'Tickets incompletos',
    ])
      expect(within(panel).getByText(label)).toBeTruthy();
    expect(panel.textContent).toContain('Firmas de aprobación1 de 7');
  });
});

describe('CA-16: un dato rechazado en una fila cerrada', () => {
  it('abre la fila, marca el campo y no guarda nada', async () => {
    const { user, update } = openLev(
      'equipos',
      plantDoc((d) => {
        (d.equipment[2] as { description: string }).description = 'x'.repeat(2001);
      }),
    );
    await table('Equipos');
    expect(screen.queryByRole('group', { name: 'Datos de EQ-03' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Eliminar EQ-10' }));
    await user.click(save());
    const detail = within(await screen.findByRole('group', { name: 'Datos de EQ-03' }));
    expect(detail.getByRole('textbox', { name: 'Descripción' }).getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('alert').textContent).toContain('Equipos, fila 3');
    expect(update).not.toHaveBeenCalled();
  });
});
