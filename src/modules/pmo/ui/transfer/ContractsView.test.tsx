// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { expectNoViolations } from '../../../../renderer/test-utils';
import { ANNEX_A_PARAMS } from '../../domain/types';
import { computeProject } from '../../main/compute';
import { summarize } from '../../transfer/summary';
import { contract, ctx, TODAY } from '../../transfer/test-fixtures';
import { TEXTS } from '../../transfer/texts';
import { newTransfer } from '../../transfer/template';
import type { TransferData } from '../../transfer/types';
import { scadaProject } from '../test-fixtures';
import { ContractsView } from './ContractsView';

// T431 · Contratos y servicios: pastillas con glifo y texto (D12), resumen con «hoy» (CT-07), monitoreo «Sí»
// copia la fecha de entrega (CT-14), errores en español junto al campo (CT-29), solo lectura.

const view = () => {
  const project = scadaProject();
  return { ...project, computed: computeProject(project, ANNEX_A_PARAMS, TODAY), notices: [] };
};

let last: TransferData;

function Host({ initial, readOnly = false }: { initial: TransferData; readOnly?: boolean }) {
  const [transfer, setTransfer] = useState(initial);
  return (
    <main>
      <ContractsView
        transfer={transfer}
        summary={summarize(transfer, ctx())}
        today={TODAY}
        view={view()}
        readOnly={readOnly}
        errors={{}}
        edit={(fn) => setTransfer((t) => (last = fn(t)))}
        flush={() => Promise.resolve()}
        go={() => undefined}
      />
    </main>
  );
}

const withContracts = (...contracts: TransferData['contracts']): TransferData => ({
  ...newTransfer(),
  contracts,
});

const spec = () =>
  withContracts(
    contract({ contractId: 'C-01', item: 'Garantía UPS', end: '2027-03-01' }),
    contract({ contractId: 'C-02', item: 'Soporte SCADA', end: '2027-05-30' }),
    contract({ contractId: 'C-03', item: 'Licencia historian', end: '2027-05-31' }),
    contract({ contractId: 'C-04', item: 'Enlace principal', start: '2027-02-01', end: '2027-02-28' }),
    contract({ contractId: 'C-05', item: 'Sin fin' }),
  );

const show = (initial: TransferData, readOnly = false) => {
  last = initial;
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  return render(<Host initial={initial} readOnly={readOnly} />);
};

const rowOf = (name: string) => screen.getByRole('button', { name }).closest('tr') as HTMLElement;

describe('T431: Contratos y servicios', () => {
  it('CT-07: resumen y pastillas con hoy 2027-03-01 coinciden (2 por vencer, 1 vencido; sin fin no cuenta)', () => {
    show(spec());
    expect(screen.getByText('5 registrados · 2 por vencer · 1 vencidos')).toBeTruthy();
    expect(screen.getByText(TEXTS.t108)).toBeTruthy();
    expect(within(rowOf('Garantía UPS')).getByText('Vence en 0 d')).toBeTruthy();
    expect(within(rowOf('Soporte SCADA')).getByText('Vence en 90 d')).toBeTruthy();
    expect(within(rowOf('Licencia historian')).queryByText(/Vence|Vencido/)).toBeNull();
    expect(within(rowOf('Enlace principal')).getByText('Vencido hace 1 d')).toBeTruthy();
    expect(within(rowOf('Sin fin')).queryByText(/Vence|Vencido/)).toBeNull();
    expect(document.querySelectorAll('.pill.warn')).toHaveLength(2);
    expect(document.querySelectorAll('.pill.crit')).toHaveLength(1);
  });

  it('D12: servicios con monitoreo entregados llevan «Entregado sin monitoreo» o «En monitoreo»; N/A y sin entrega no', () => {
    show(
      withContracts(
        contract({
          contractId: 'C-01',
          item: 'Enlace A',
          type: 'Servicio con monitoreo',
          deliveryDate: '2027-02-10',
          monitored: 'No',
        }),
        contract({
          contractId: 'C-02',
          item: 'Enlace B',
          type: 'Servicio con monitoreo',
          deliveryDate: '2027-02-10',
          monitored: 'Sí',
          monitoringDate: '2027-02-11',
        }),
        contract({
          contractId: 'C-03',
          item: 'Enlace C',
          type: 'Servicio con monitoreo',
          deliveryDate: '2027-02-10',
          monitored: 'N/A',
        }),
        contract({ contractId: 'C-04', item: 'Enlace D', type: 'Servicio con monitoreo', monitored: 'No' }),
      ),
    );
    expect(within(rowOf('Enlace A')).getByText('Entregado sin monitoreo')).toBeTruthy();
    expect(within(rowOf('Enlace B')).getByText('En monitoreo')).toBeTruthy();
    expect(within(rowOf('Enlace C')).queryByText(/^(Entregado sin monitoreo|En monitoreo)$/)).toBeNull();
    expect(within(rowOf('Enlace D')).queryByText(/^(Entregado sin monitoreo|En monitoreo)$/)).toBeNull();
  });

  it('CT-14: marcar «Sí» sin fecha de alta copia la de entrega y lo dice', async () => {
    const user = userEvent.setup();
    show(
      withContracts(
        contract({
          contractId: 'C-01',
          item: 'Enlace A',
          type: 'Servicio con monitoreo',
          serviceClass: 'Principal',
          deliveryDate: '2027-02-10',
          monitored: 'No',
        }),
      ),
    );
    await user.click(screen.getByRole('button', { name: 'Enlace A' }));
    const dlg = screen.getByRole('dialog', { name: 'Editar contrato C-01' });
    await user.selectOptions(within(dlg).getByLabelText('¿En monitoreo?'), 'Sí');
    expect(within(dlg).getByText(TEXTS.t111)).toBeTruthy();
    await user.click(within(dlg).getByRole('button', { name: 'Aplicar al contrato C-01' }));
    const c = last.contracts[0];
    expect(c?.monitored).toBe('Sí');
    expect(c?.monitoringDate).toBe('2027-02-10');
    expect(within(rowOf('Enlace A')).getByText('En monitoreo')).toBeTruthy();
  });

  it('CT-29: fin antes del inicio no se guarda y el mensaje lo explica junto al campo', async () => {
    const user = userEvent.setup();
    show(spec());
    await user.click(screen.getByRole('button', { name: 'Enlace principal' }));
    const dlg = screen.getByRole('dialog', { name: 'Editar contrato C-04' });
    fireEvent.change(within(dlg).getByLabelText('Fin'), { target: { value: '2027-01-10' } });
    await user.click(within(dlg).getByRole('button', { name: 'Aplicar al contrato C-04' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(within(dlg).getByText(TEXTS.t116)).toBeTruthy();
    expect(within(dlg).getByLabelText('Fin').getAttribute('aria-invalid')).toBe('true');
    expect(last.contracts[3]?.end).toBe('2027-02-28');
    await expectNoViolations(document.body);
    fireEvent.change(within(dlg).getByLabelText('Fin'), { target: { value: '2027-04-10' } });
    await user.click(within(dlg).getByRole('button', { name: 'Aplicar al contrato C-04' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(last.contracts[3]?.end).toBe('2027-04-10');
  });

  it('CA-16: lápiz y papelera por fila en lugar de texto', async () => {
    const user = userEvent.setup();
    show(spec());
    const del = screen.getByRole('button', { name: 'Eliminar contrato C-01' });
    expect(del.getAttribute('title')).toBe('Eliminar contrato C-01');
    await user.click(screen.getByRole('button', { name: 'Editar contrato C-01' }));
    expect(screen.getByRole('dialog', { name: 'Editar contrato C-01' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    await user.click(del);
    expect(last.contracts.some((c) => c.contractId === 'C-01')).toBe(false);
  });

  it('CA-15: «+ Agregar contrato» arriba y debajo de la última fila', () => {
    show(spec());
    const adds = screen.getAllByRole('button', { name: 'Agregar contrato' });
    expect(adds).toHaveLength(2);
    expect(adds[1]?.textContent).toContain('+');
  });

  it('agregar contrato de servicio con monitoreo: empieza con «No», muestra sus campos y usa el siguiente ID', async () => {
    const user = userEvent.setup();
    show(spec());
    await user.click(screen.getAllByRole('button', { name: 'Agregar contrato' })[0] as HTMLElement);
    const dlg = screen.getByRole('dialog', { name: 'Agregar contrato' });
    expect(within(dlg).queryByLabelText('¿En monitoreo?')).toBeNull();
    await user.selectOptions(within(dlg).getByLabelText('Tipo'), 'Servicio con monitoreo');
    expect((within(dlg).getByLabelText('¿En monitoreo?') as HTMLSelectElement).value).toBe('No');
    await user.type(within(dlg).getByLabelText('Equipo o servicio'), 'Enlace nuevo');
    await user.click(within(dlg).getByRole('button', { name: 'Aplicar al contrato C-11' }));
    const added = last.contracts.at(-1);
    expect(added?.contractId).toBe('C-11');
    expect(added?.type).toBe('Servicio con monitoreo');
    expect(added?.monitored).toBe('No');
    expect(screen.getByText('6 registrados · 2 por vencer · 1 vencidos')).toBeTruthy();
  });

  it('quitar un contrato lo saca de la lista', async () => {
    const user = userEvent.setup();
    show(spec());
    await user.click(screen.getByRole('button', { name: 'Sin fin' }));
    await user.click(screen.getByRole('button', { name: 'Quitar contrato C-05' }));
    expect(last.contracts.some((c) => c.contractId === 'C-05')).toBe(false);
    expect(screen.getByText('4 registrados · 2 por vencer · 1 vencidos')).toBeTruthy();
  });

  it('solo lectura: sin agregar y los controles del diálogo deshabilitados', async () => {
    const user = userEvent.setup();
    show(spec(), true);
    expect(screen.queryByRole('button', { name: 'Agregar contrato' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Sin fin' }));
    const dlg = screen.getByRole('dialog');
    expect((within(dlg).getByLabelText('Fin') as HTMLInputElement).matches(':disabled')).toBe(true);
    expect(within(dlg).queryByRole('button', { name: /Aplicar|Quitar/ })).toBeNull();
  });

  it('0 violaciones de accesibilidad (lista y diálogo)', async () => {
    const user = userEvent.setup();
    const { container } = show(spec());
    await expectNoViolations(container);
    await user.click(screen.getByRole('button', { name: 'Enlace principal' }));
    await expectNoViolations(document.body);
  });
});
