// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { expectNoViolations } from '../../../../renderer/test-utils';
import { ANNEX_A_PARAMS } from '../../domain/types';
import { computeProject } from '../../main/compute';
import { summarize } from '../../transfer/summary';
import { ctx, punch, TODAY, withPunch } from '../../transfer/test-fixtures';
import { TEXTS } from '../../transfer/texts';
import { newTransfer } from '../../transfer/template';
import type { TransferData } from '../../transfer/types';
import { scadaProject } from '../test-fixtures';
import { PunchView } from './PunchView';

// T431 · Pendientes: lista con severidad y estado en texto, contadores, agregar/editar/quitar en diálogo,
// cerrar sin fecha toma hoy (CT-13), solo lectura.

import { requiredFields } from '../../../../renderer/test-utils';
const view = () => {
  const project = scadaProject();
  return { ...project, computed: computeProject(project, ANNEX_A_PARAMS, TODAY), notices: [] };
};

let last: TransferData;

function Host({ initial, readOnly = false }: { initial: TransferData; readOnly?: boolean }) {
  const [transfer, setTransfer] = useState(initial);
  return (
    <main>
      <PunchView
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

const three = () =>
  withPunch(
    newTransfer(),
    punch({ itemId: 'P-01', description: 'Cable sin etiquetar', severity: 'Alta', owner: 'Ana' }),
    punch({ itemId: 'P-02', description: 'Manual incompleto', severity: 'Media', status: 'En proceso' }),
    punch({
      itemId: 'P-04',
      description: 'Pantalla sin traducir',
      severity: 'Baja',
      status: 'Abierto',
      commitDate: '2027-03-10',
    }),
    punch({
      itemId: 'P-03',
      description: 'Alarma duplicada',
      severity: 'Baja',
      status: 'Cerrado',
      closeDate: '2027-02-20',
    }),
  );

const show = (initial: TransferData, readOnly = false) => {
  last = initial;
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  return render(<Host initial={initial} readOnly={readOnly} />);
};

describe('T431: Pendientes', () => {
  it('lista con severidad y estado en texto, y los contadores', () => {
    show(three());
    const row = screen.getByRole('button', { name: 'Cable sin etiquetar' }).closest('tr') as HTMLElement;
    expect(within(row).getByText('Alta')).toBeTruthy();
    expect(within(row).getByText('Abierto')).toBeTruthy();
    expect(within(row).getByText('P-01')).toBeTruthy();
    const closed = screen.getByRole('button', { name: 'Alarma duplicada' }).closest('tr') as HTMLElement;
    expect(within(closed).getByText('Cerrado')).toBeTruthy();
    expect(within(closed).getByText('2027-02-20')).toBeTruthy();
    expect(screen.getByText('3 abiertos · 1 cerrados')).toBeTruthy();
    expect(screen.getByText('Abiertos: 1 Alta · 1 Media · 1 Baja.')).toBeTruthy();
  });

  it('vacío: dice cómo empezar y ofrece agregar', () => {
    show(newTransfer());
    expect(screen.getByText(TEXTS.t104)).toBeTruthy();
    expect(screen.getByText('0 abiertos · 0 cerrados')).toBeTruthy();
    expect(screen.getByText('Abiertos: 0 Alta · 0 Media · 0 Baja.')).toBeTruthy();
  });

  it('CT-13: al cerrar sin fecha de cierre se pone la de hoy y se avisa', async () => {
    const user = userEvent.setup();
    show(three());
    await user.click(screen.getByRole('button', { name: 'Pantalla sin traducir' }));
    const dlg = screen.getByRole('dialog', { name: 'Editar pendiente P-04' });
    await user.selectOptions(within(dlg).getByLabelText('Estado'), 'Cerrado');
    expect(within(dlg).getByText(TEXTS.t098)).toBeTruthy();
    expect(within(dlg).getByText(TEXTS.t099)).toBeTruthy();
    expect(within(dlg).getByText(TEXTS.t097)).toBeTruthy();
    await user.click(within(dlg).getByRole('button', { name: 'Aplicar al pendiente P-04' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    const saved = last.punchList.find((i) => i.itemId === 'P-04');
    expect(saved?.status).toBe('Cerrado');
    expect(saved?.closeDate).toBe('2027-03-01');
    expect(screen.getByText('2 abiertos · 2 cerrados')).toBeTruthy();
  });

  it('con fecha de cierre escrita se respeta', async () => {
    const user = userEvent.setup();
    show(three());
    await user.click(screen.getByRole('button', { name: 'Pantalla sin traducir' }));
    const dlg = screen.getByRole('dialog');
    await user.selectOptions(within(dlg).getByLabelText('Estado'), 'Cerrado');
    fireEvent.change(within(dlg).getByLabelText('Fecha de cierre'), { target: { value: '2027-02-25' } });
    await user.click(within(dlg).getByRole('button', { name: 'Aplicar al pendiente P-04' }));
    expect(last.punchList.find((i) => i.itemId === 'P-04')?.closeDate).toBe('2027-02-25');
  });

  it('agregar usa el siguiente ID libre y no reutiliza el de uno quitado', async () => {
    const user = userEvent.setup();
    const base = three();
    show({ ...base, counters: { ...base.counters, punch: 7 } });
    await user.click(screen.getAllByRole('button', { name: 'Agregar pendiente' })[0] as HTMLElement);
    const dlg = screen.getByRole('dialog', { name: 'Agregar pendiente' });
    await user.type(within(dlg).getByLabelText('Descripción del pendiente'), 'Falta licencia');
    await user.selectOptions(within(dlg).getByLabelText('Severidad'), 'Alta');
    await user.click(within(dlg).getByRole('button', { name: 'Aplicar al pendiente P-07' }));
    const added = last.punchList.find((i) => i.itemId === 'P-07');
    expect(added?.description).toBe('Falta licencia');
    expect(added?.severity).toBe('Alta');
    expect(added?.status).toBe('Abierto');
    expect(last.counters.punch).toBe(8);
    expect(screen.getByText('4 abiertos · 1 cerrados')).toBeTruthy();
  });

  it('quitar un pendiente lo saca de la lista y el contador no retrocede', async () => {
    const user = userEvent.setup();
    show(three());
    await user.click(screen.getByRole('button', { name: 'Cable sin etiquetar' }));
    await user.click(screen.getByRole('button', { name: 'Quitar pendiente P-01' }));
    expect(last.punchList.some((i) => i.itemId === 'P-01')).toBe(false);
    expect(screen.queryByText('Cable sin etiquetar')).toBeNull();
    expect(last.counters.punch).toBe(1);
  });

  it('solo lectura: sin agregar y los controles del diálogo deshabilitados', async () => {
    const user = userEvent.setup();
    show(three(), true);
    expect(screen.queryByRole('button', { name: 'Agregar pendiente' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Cable sin etiquetar' }));
    const dlg = screen.getByRole('dialog');
    expect((within(dlg).getByLabelText('Estado') as HTMLSelectElement).matches(':disabled')).toBe(true);
    expect(
      (within(dlg).getByLabelText('Descripción del pendiente') as HTMLInputElement).matches(':disabled'),
    ).toBe(true);
    expect(within(dlg).queryByRole('button', { name: /Aplicar|Quitar/ })).toBeNull();
  });

  it('0 violaciones de accesibilidad (lista y diálogo)', async () => {
    const user = userEvent.setup();
    const { container } = show(three());
    await expectNoViolations(container);
    await user.click(screen.getByRole('button', { name: 'Pantalla sin traducir' }));
    await expectNoViolations(document.body);
  });
});

describe('T431: «Aplicar» valida el pendiente antes de cerrar (hallazgo del revisor)', () => {
  it('sin descripción no se aplica y el error sale junto al campo', async () => {
    const user = userEvent.setup();
    show(three());
    await user.click(screen.getAllByRole('button', { name: 'Agregar pendiente' })[0] as HTMLElement);
    const dlg = screen.getByRole('dialog', { name: 'Agregar pendiente' });
    await user.click(within(dlg).getByRole('button', { name: /^Aplicar al pendiente/ }));
    expect(screen.getByRole('dialog', { name: 'Agregar pendiente' })).toBeTruthy();
    expect(within(dlg).getByText('Escriba la descripción del pendiente.')).toBeTruthy();
    expect(within(dlg).getByLabelText('Descripción del pendiente').getAttribute('aria-invalid')).toBe('true');
    expect(last.punchList).toHaveLength(4);
  });

  it('un impacto demasiado largo no se aplica y el mensaje lo explica', async () => {
    const user = userEvent.setup();
    show(three());
    await user.click(screen.getByRole('button', { name: 'Cable sin etiquetar' }));
    const dlg = screen.getByRole('dialog', { name: 'Editar pendiente P-01' });
    fireEvent.change(within(dlg).getByLabelText('Impacto en la operación'), {
      target: { value: 'x'.repeat(2001) },
    });
    await user.click(within(dlg).getByRole('button', { name: 'Aplicar al pendiente P-01' }));
    expect(screen.getByRole('dialog', { name: 'Editar pendiente P-01' })).toBeTruthy();
    expect(within(dlg).getByText(/El texto es demasiado largo/)).toBeTruthy();
    expect(last.punchList.find((i) => i.itemId === 'P-01')?.impact).toBeNull();
  });
});

describe('CR-02 y CR-03: pendiente', () => {
  it('solo la descripción es obligatoria', async () => {
    show(newTransfer());
    await userEvent.click(screen.getAllByRole('button', { name: 'Agregar pendiente' })[0] as HTMLElement);
    expect(requiredFields(screen.getByRole('dialog'))).toEqual(['Descripción del pendiente']);
    expect(within(screen.getByRole('dialog')).getByText('Campo obligatorio')).toBeTruthy();
  });
});
