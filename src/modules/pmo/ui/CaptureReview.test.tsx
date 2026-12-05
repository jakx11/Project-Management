// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { BenefitRecord, RaidRecord } from '../model';
import { raidToForm } from './row-forms';
import { sectionClient, showSection } from './section-test-utils';
import { SectionView } from './sections';
import { scadaProject, scadaView, TODAY } from './test-fixtures';

// Hallazgos de la revisión de T024: borrador pendiente, ida y vuelta de decimales, foco, orden y vista previa.

const bodyRows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1);
const dialog = () => screen.getByRole('dialog');
const field = (name: string) => within(dialog()).getByLabelText(name) as HTMLInputElement | HTMLSelectElement;

const r03Draft = () => ({
  ...raidToForm(scadaProject().raid[2] as RaidRecord),
  editing: '2',
  mitigation: 'Acordar dos ventanas',
});

describe('M1 y S1: borrador pendiente', () => {
  it('con un borrador pendiente de R-03, abrir R-05 o Agregar fila no lo pisa', async () => {
    const user = userEvent.setup();
    const { client, saveDraft } = sectionClient({ draft: r03Draft() });
    showSection(client, 'raid');
    await screen.findByText(/Lo que escribiste quedó guardado como borrador/);
    await user.click(screen.getByRole('button', { name: 'Rotación del integrador' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Agregar fila' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('R-03');
    expect(saveDraft).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Seguir editando' }));
    expect(field('Mitigación').value).toBe('Acordar dos ventanas');
  });

  it('tras descartar el borrador, otra fila se abre normal', async () => {
    const user = userEvent.setup();
    showSection(sectionClient({ draft: r03Draft() }).client, 'raid');
    await user.click(await screen.findByRole('button', { name: 'Descartar' }));
    await user.click(screen.getByRole('button', { name: 'Rotación del integrador' }));
    expect(screen.getByRole('dialog', { name: 'Editar R-05' })).toBeTruthy();
  });

  it('abrir y cerrar sin cambios no deja borrador ni aviso', async () => {
    const user = userEvent.setup();
    const { client, discardDraft } = sectionClient();
    showSection(client, 'raid');
    await user.click(screen.getByRole('button', { name: 'Rotación del integrador' }));
    await user.click(within(dialog()).getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByText(/Lo que escribiste quedó guardado|Dejaste sin guardar/)).toBeNull();
    await waitFor(() => expect(discardDraft).toHaveBeenCalledWith('P-014:raid'));
    await user.click(screen.getByRole('button', { name: 'Ventana de parada de planta sin confirmar' }));
    expect(screen.getByRole('dialog', { name: 'Editar R-03' })).toBeTruthy();
  });
});

describe('M2: decimales finos en beneficios', () => {
  it('0,004 / 0,035 / 0,125 hacen ida y vuelta; abrir y guardar no cambia el dato', async () => {
    const user = userEvent.setup();
    const row: BenefitRecord = {
      name: 'Fino',
      type: null,
      kpi: null,
      baseline: 0.004,
      target: 0.125,
      measurementDate: null,
      actual: 0.035,
      status: null,
    };
    const { client, update } = sectionClient();
    showSection(client, 'beneficios', scadaView({ benefits: [row] }));
    expect(bodyRows()[0]?.textContent).toContain('0,004');
    expect(bodyRows()[0]?.textContent).toContain('0,125');
    await user.click(screen.getByRole('button', { name: 'Fino' }));
    expect(field('Línea base').value).toBe('0,004');
    expect(field('Valor real medido').value).toBe('0,035');
    await user.click(within(dialog()).getByRole('button', { name: /^Guardar/ }));
    expect(update).toHaveBeenCalledWith('P-014', 'benefits', [row]);
  });
});

describe('S4: el foco no se pierde al terminar un guardado', () => {
  it('con error de red el foco queda en el diálogo, no en el cuerpo', async () => {
    const user = userEvent.setup();
    const { client } = sectionClient({ update: () => Promise.reject(new Error('sin red')) });
    showSection(client, 'raid');
    await user.click(screen.getByRole('button', { name: 'Ventana de parada de planta sin confirmar' }));
    await user.type(field('Mitigación'), 'x');
    await user.click(within(dialog()).getByRole('button', { name: 'Guardar R-03' }));
    await within(dialog()).findByText(/No se pudo guardar/);
    await waitFor(() => expect(dialog().contains(document.activeElement)).toBe(true));
    expect(document.activeElement).not.toBe(document.body);
  });

  it('guardar la primera fila de una lista vacía deja el foco en la lista, no en el cuerpo', async () => {
    const user = userEvent.setup();
    const { client } = sectionClient();
    function Harness() {
      const [view, setView] = useState(scadaView({ tests: [] }));
      return <SectionView client={client} view={view} tab="pruebas" today={TODAY} onSaved={setView} />;
    }
    render(
      <main>
        <Harness />
      </main>,
    );
    await user.click(screen.getByRole('button', { name: 'Agregar prueba' }));
    await user.type(field('Prueba'), 'Lazo');
    await user.click(within(dialog()).getByRole('button', { name: 'Guardar PR-01' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement?.textContent).toBe('Lazo'));
  });
});

describe('S5, N2 y N6: orden, fila cerrada y vista previa', () => {
  it('Nivel ordena por rango (Alto antes que Medio) y desempata por puntaje', async () => {
    const user = userEvent.setup();
    const raid: RaidRecord[] = [
      ...scadaProject().raid,
      {
        ...(scadaProject().raid[0] as RaidRecord),
        itemId: 'R-09',
        description: 'Ancla',
        probability: 1,
        impact: 1,
        affectedAnchor: 'cyber',
        status: 'Abierto',
      },
    ];
    showSection(sectionClient().client, 'raid', scadaView({ raid }));
    expect(bodyRows().map((r) => r.textContent?.slice(0, 4))).toEqual([
      'R-09',
      'R-03',
      'R-01',
      'R-02',
      'R-05',
    ]);
    await user.click(screen.getByRole('button', { name: /Nivel/ }));
    expect(bodyRows().map((r) => r.textContent?.slice(0, 4))).toEqual([
      'R-02',
      'R-01',
      'R-03',
      'R-09',
      'R-05',
    ]);
  });

  it('una fila RAID Cerrada dice en vivo que no cuenta para la salud', async () => {
    const user = userEvent.setup();
    showSection(sectionClient().client, 'raid');
    await user.click(screen.getByRole('button', { name: 'Rotación del integrador' }));
    expect(within(dialog()).getByRole('status').textContent).toContain('Cerrado: no cuenta para la salud');
  });

  it('la señal de hitos en vivo no espera a que haya nombre', async () => {
    const user = userEvent.setup();
    showSection(sectionClient().client, 'hitos');
    await user.click(screen.getAllByRole('button', { name: 'Agregar hito' })[0] as HTMLElement);
    await user.selectOptions(field('Estado'), 'Crítico');
    expect(within(dialog()).getByRole('status').textContent).toContain('Crítico');
  });

  it('la señal de calidad en vivo no espera a que haya nombre', async () => {
    const user = userEvent.setup();
    showSection(sectionClient().client, 'pruebas');
    await user.click(screen.getByRole('button', { name: 'Agregar prueba' }));
    await user.selectOptions(field('Resultado'), 'No pasa');
    await user.selectOptions(field('Severidad si falla'), 'Alta');
    expect(within(dialog()).getByRole('status').textContent).toContain('Crítico');
  });
});

describe('S3: un veto en un PC sin Ciber/OT se ignora', () => {
  it('un borrador restaurado con «Veto» en PC1 no bloquea ni avisa', async () => {
    const { client } = sectionClient({
      draft: {
        rows: [
          {
            n: 1,
            plannedDate: '2026-08-14',
            actualDate: '',
            decision: 'Aprobar',
            cyberOtConformity: 'Veto',
            approver: '',
            notes: '',
          },
        ],
      },
    });
    showSection(client, 'pc');
    await screen.findByText(/se recuperó/);
    expect(screen.queryByText(/vetó/)).toBeNull();
    expect(screen.queryByText('Bloqueado por veto Ciber/OT')).toBeNull();
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    expect(rows[2]?.className).toContain('pcrow-next');
  });
});
