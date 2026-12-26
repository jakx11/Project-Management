// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { ProjectView } from '../../../../renderer/api';
import { expectNoViolations, requiredFields } from '../../../../renderer/test-utils';
import { ANNEX_A_PARAMS } from '../../domain/types';
import { computeProject } from '../../main/compute';
import type { Project } from '../../model';
import { setModality } from '../../transfer/edit';
import { summarize } from '../../transfer/summary';
import { newTransfer } from '../../transfer/template';
import { ctx, punch } from '../../transfer/test-fixtures';
import { TEXTS } from '../../transfer/texts';
import type { Phase, TransferData } from '../../transfer/types';
import { scadaProject, TODAY } from '../test-fixtures';
import { DeliveryView } from './DeliveryView';

// T429 · Entrega y fases (boceto 07, 08, 09 y 41; CT-09, CT-16, CT-28).

const viewOf = (patch: Partial<Project> = {}): ProjectView => {
  const project = scadaProject(patch);
  return { ...project, computed: computeProject(project, ANNEX_A_PARAMS, TODAY), notices: [] };
};

const phase = (over: Partial<Phase> & { phaseId: string; name: string }): Phase => ({
  scope: null,
  transferDate: null,
  goLiveDate: null,
  status: 'Por entregar',
  transferActSigned: false,
  transferActDate: null,
  acceptance: null,
  finalActSigned: false,
  finalActDate: null,
  ...over,
});

const parcial = (): TransferData => {
  const t = setModality(newTransfer(), 'Parcial');
  return {
    ...t,
    phases: [
      phase({ phaseId: 'F-01', name: 'Fase 1 · Sala de control' }),
      phase({ phaseId: 'F-02', name: 'Fase 2 · Subestación', scope: 'Subestación norte' }),
    ],
    counters: { ...t.counters, phase: 3 },
    punchList: [
      punch({ itemId: 'P-01', phaseId: 'F-02' }),
      punch({ itemId: 'P-02', phaseId: 'F-02' }),
      punch({ itemId: 'P-03', phaseId: 'F-01' }),
    ],
    points: t.points.map((p, i) => (i < 3 ? { ...p, phaseId: 'F-02' } : p)),
  };
};

let latest: TransferData = newTransfer();

function Harness({
  initial,
  view = viewOf(),
  readOnly = false,
  errors = {},
}: {
  initial: TransferData;
  view?: ProjectView;
  readOnly?: boolean;
  errors?: Record<string, string>;
}) {
  const [transfer, setTransfer] = useState(initial);
  useEffect(() => {
    latest = transfer;
  });
  return (
    <main>
      <DeliveryView
        transfer={transfer}
        summary={summarize(transfer, ctx())}
        today={TODAY}
        view={view}
        readOnly={readOnly}
        errors={errors}
        edit={(fn) => setTransfer((t) => fn(t))}
        flush={() => Promise.resolve()}
        go={() => undefined}
      />
    </main>
  );
}

const show = (props: Parameters<typeof Harness>[0]) => {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  return render(<Harness {...props} />);
};

describe('T429: datos del proyecto (CT-16)', () => {
  it('se leen del proyecto, no son campos, y cambian cuando cambia el proyecto', () => {
    const { rerender } = show({ initial: newTransfer() });
    expect(screen.getByText('P-014')).toBeTruthy();
    expect(screen.getByText('Modernización SCADA Planta Umaña')).toBeTruthy();
    expect(screen.getByText('Infraestructura OT')).toBeTruthy();
    expect(screen.getByText('Planta Umaña')).toBeTruthy();
    expect(screen.getByText('Lucía Andino')).toBeTruthy();
    expect(screen.getByText('Ramón Castellanos')).toBeTruthy();
    expect(screen.queryByDisplayValue('Lucía Andino')).toBeNull();
    expect(screen.getByText(TEXTS.t053)).toBeTruthy();
    expect(screen.getByRole('link', { name: TEXTS.t054 }).getAttribute('href')).toBe('#/p/P-014/datos');

    const other = viewOf({ general: { ...scadaProject().general, projectManager: 'Marta Pineda' } });
    rerender(<Harness initial={newTransfer()} view={other} />);
    expect(screen.getByText('Marta Pineda')).toBeTruthy();
    expect(screen.queryByText('Lucía Andino')).toBeNull();
  });
});

describe('T429: datos de la entrega y modalidad (CT-09)', () => {
  it('la etiqueta de modalidad la da el resumen en los tres casos', async () => {
    const user = userEvent.setup();
    show({ initial: newTransfer() });
    const select = screen.getByRole('combobox', { name: 'Modalidad de entrega' });
    expect(screen.getByText(/Modalidad por definir/)).toBeTruthy();
    await user.selectOptions(select, 'Parcial');
    expect(latest.delivery.modality).toBe('Parcial');
    expect(screen.getByText(/Entrega parcial/)).toBeTruthy();
    await user.selectOptions(select, 'Definitiva');
    expect(latest.delivery.modality).toBe('Definitiva');
    expect(screen.getByText(/Entrega definitiva \(one-shot\)/)).toBeTruthy();
    expect(latest.phases.map((f) => f.name)).toEqual(['Proyecto completo']);
  });

  it('captura y vacía los campos de la entrega', async () => {
    const user = userEvent.setup();
    show({ initial: newTransfer() });
    await user.type(screen.getByLabelText('Sistema, servicio o activo entregado'), 'SCADA');
    await user.type(screen.getByLabelText('Fecha de entrada en operación (Go-Live)'), '2027-03-15');
    await user.type(screen.getByLabelText('Entrega · Líder técnico (TI/OT)'), 'Ana');
    expect(latest.delivery.system).toBe('SCADA');
    expect(latest.delivery.goLive).toBe('2027-03-15');
    expect(latest.delivery.deliveredBy.techLead).toBe('Ana');
    await user.clear(screen.getByLabelText('Sistema, servicio o activo entregado'));
    expect(latest.delivery.system).toBeNull();
  });

  it('el error del guardado sale junto al campo', () => {
    show({
      initial: newTransfer(),
      errors: { 'delivery.goLive': 'La fecha 2027-13-40 no es válida. Use el formato AAAA-MM-DD.' },
    });
    const field = screen.getByLabelText('Fecha de entrada en operación (Go-Live)');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText(/2027-13-40 no es válida/)).toBeTruthy();
  });
});

describe('T429: fases', () => {
  it('con Definitiva «Agregar fase» sigue visible, sin acción y con su explicación', async () => {
    const user = userEvent.setup();
    show({ initial: setModality(newTransfer(), 'Definitiva') });
    const add = screen.getAllByRole('button', { name: TEXTS.t063 })[0] as HTMLElement;
    expect(add.getAttribute('aria-disabled')).toBe('true');
    expect(add.getAttribute('aria-describedby')).not.toBeNull();
    expect(screen.getByText(TEXTS.t064)).toBeTruthy();
    await user.click(add);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Proyecto completo')).toBeTruthy();
  });

  it('sin modalidad definida tampoco se puede agregar', () => {
    show({ initial: newTransfer() });
    expect(
      (screen.getAllByRole('button', { name: TEXTS.t063 })[0] as HTMLElement).getAttribute('aria-disabled'),
    ).toBe('true');
    expect(screen.getByText(/Defina la modalidad para agregar fases/)).toBeTruthy();
  });

  it('con Parcial se agrega una fase con su diálogo, validada antes de aplicar', async () => {
    const user = userEvent.setup();
    show({ initial: parcial() });
    await user.click(screen.getAllByRole('button', { name: TEXTS.t063 })[0] as HTMLElement);
    const dialog = screen.getByRole('dialog');
    const name = within(dialog).getByLabelText('Fase o módulo');
    expect(requiredFields(dialog)).toEqual(['Fase o módulo']);
    expect(document.activeElement).toBe(name);
    await user.click(within(dialog).getByRole('button', { name: TEXTS.t063 }));
    expect(within(dialog).getByText(/nombre de la fase es obligatorio/i)).toBeTruthy();
    expect(latest.phases).toHaveLength(2);

    await user.type(name, 'Fase 3 · Campo');
    await user.type(within(dialog).getByLabelText('Fecha de transferencia'), '2027-99-99');
    await user.click(within(dialog).getByRole('button', { name: TEXTS.t063 }));
    expect(within(dialog).getByText(/2027-99-99 no es válida/)).toBeTruthy();
    expect(latest.phases).toHaveLength(2);

    await user.clear(within(dialog).getByLabelText('Fecha de transferencia'));
    await user.type(within(dialog).getByLabelText('Fecha de transferencia'), '2027-04-01');
    await user.click(within(dialog).getByRole('button', { name: TEXTS.t063 }));
    expect(screen.queryByRole('dialog')).toBeNull();
    const added = latest.phases[2];
    expect(added?.phaseId).toBe('F-03');
    expect(added?.name).toBe('Fase 3 · Campo');
    expect(added?.transferDate).toBe('2027-04-01');
  });

  it('edita una fase y aplica', async () => {
    const user = userEvent.setup();
    show({ initial: parcial() });
    await user.click(screen.getByRole('button', { name: 'Fase 2 · Subestación' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Asignados a esta fase: 3 puntos y 2 pendientes.')).toBeTruthy();
    await user.selectOptions(within(dialog).getByLabelText('Estado'), 'Entregada');
    await user.click(within(dialog).getByLabelText('Acta de Transferencia firmada'));
    await user.click(within(dialog).getByRole('button', { name: TEXTS.t072 }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(latest.phases[1]?.status).toBe('Entregada');
    expect(latest.phases[1]?.transferActSigned).toBe(true);
  });

  it('CT-28: quitar una fase con 2 pendientes pide confirmación, enfoca Cancelar y deja los pendientes sin fase', async () => {
    const user = userEvent.setup();
    show({ initial: parcial() });
    await user.click(screen.getByRole('button', { name: 'Fase 2 · Subestación' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: TEXTS.t071 }));

    const confirm = screen.getByRole('dialog');
    expect(within(confirm).getByText('¿Quitar la fase «Fase 2 · Subestación»?')).toBeTruthy();
    expect(confirm.textContent).toContain('2 pendientes');
    expect(confirm.textContent).toContain('3 puntos');
    expect(document.activeElement).toBe(within(confirm).getByRole('button', { name: 'Cancelar' }));
    expect(latest.phases).toHaveLength(2);

    await user.click(within(confirm).getByRole('button', { name: TEXTS.t071 }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(latest.phases.map((f) => f.phaseId)).toEqual(['F-01']);
    expect(latest.punchList.filter((i) => i.phaseId === null).map((i) => i.itemId)).toEqual(['P-01', 'P-02']);
    expect(latest.punchList.find((i) => i.itemId === 'P-03')?.phaseId).toBe('F-01');
    expect(latest.points.filter((p) => p.phaseId !== null)).toHaveLength(0);
  });

  it('cancelar la confirmación no quita nada', async () => {
    const user = userEvent.setup();
    show({ initial: parcial() });
    await user.click(screen.getByRole('button', { name: 'Fase 2 · Subestación' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: TEXTS.t071 }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(latest.phases).toHaveLength(2);
  });
});

describe('T429: solo lectura y accesibilidad', () => {
  it('en solo lectura todo está deshabilitado y no hay «Agregar fase»', () => {
    show({ initial: parcial(), readOnly: true });
    for (const control of screen.getAllByRole('textbox')) expect(control.matches(':disabled')).toBe(true);
    expect(screen.getByRole('combobox').matches(':disabled')).toBe(true);
    expect(screen.queryByRole('button', { name: TEXTS.t063 })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Fase 2 · Subestación' })).toBeNull();
    expect(screen.getByText('Fase 2 · Subestación')).toBeTruthy();
  });

  it('0 violaciones de axe (vista, diálogo de fase y confirmación)', async () => {
    const user = userEvent.setup();
    show({ initial: parcial() });
    await expectNoViolations();
    await user.click(screen.getByRole('button', { name: 'Fase 2 · Subestación' }));
    await expectNoViolations();
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: TEXTS.t071 }));
    await expectNoViolations();
  });
});

describe('T429: pasar a Definitiva quita las demás fases (hallazgo del revisor)', () => {
  const select = () => screen.getByRole('combobox', { name: 'Modalidad de entrega' });

  it('pide confirmación con lo que se pierde, enfoca Cancelar y no cambia nada hasta confirmar', async () => {
    const user = userEvent.setup();
    show({ initial: parcial() });
    await user.selectOptions(select(), 'Definitiva');
    const confirm = screen.getByRole('dialog');
    expect(within(confirm).getByText('¿Cambiar a entrega Definitiva?')).toBeTruthy();
    expect(confirm.textContent).toContain('Fase 1 · Sala de control');
    expect(confirm.textContent).toContain('Fase 2 · Subestación');
    expect(confirm.textContent).toContain('3 pendientes');
    expect(confirm.textContent).toContain('3 puntos');
    expect(document.activeElement).toBe(within(confirm).getByRole('button', { name: 'Cancelar' }));
    expect(latest.delivery.modality).toBe('Parcial');
    expect(latest.phases).toHaveLength(2);
  });

  it('Cancelar deja la modalidad y las fases como estaban', async () => {
    const user = userEvent.setup();
    show({ initial: parcial() });
    await user.selectOptions(select(), 'Definitiva');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(latest.delivery.modality).toBe('Parcial');
    expect(latest.phases.map((f) => f.phaseId)).toEqual(['F-01', 'F-02']);
    expect((select() as HTMLSelectElement).value).toBe('Parcial');
  });

  it('Confirmar deja solo «Proyecto completo» y los pendientes y puntos sin fase', async () => {
    const user = userEvent.setup();
    show({ initial: parcial() });
    await user.selectOptions(select(), 'Definitiva');
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Cambiar a Definitiva' }),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(latest.delivery.modality).toBe('Definitiva');
    expect(latest.phases.map((f) => f.name)).toEqual(['Proyecto completo']);
    expect(latest.punchList.every((i) => i.phaseId === null)).toBe(true);
    expect(latest.points.every((p) => p.phaseId === null)).toBe(true);
  });

  it('sin otras fases que quitar no pregunta', async () => {
    const user = userEvent.setup();
    show({ initial: newTransfer() });
    await user.selectOptions(select(), 'Definitiva');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(latest.delivery.modality).toBe('Definitiva');
  });

  it('0 violaciones de axe en la confirmación', async () => {
    const user = userEvent.setup();
    show({ initial: parcial() });
    await user.selectOptions(select(), 'Definitiva');
    await expectNoViolations();
  });
});
