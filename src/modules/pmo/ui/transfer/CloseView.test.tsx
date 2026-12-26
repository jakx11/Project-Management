// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { ProjectView } from '../../../../renderer/api';
import { expectNoViolations } from '../../../../renderer/test-utils';
import { ANNEX_A_PARAMS } from '../../domain/types';
import { computeProject } from '../../main/compute';
import type { Project } from '../../model';
import { addDays } from '../../schedule/dates';
import { schedule, task } from '../../schedule/test-fixtures';
import { newTransfer } from '../../transfer/template';
import { summarize } from '../../transfer/summary';
import { TEXTS } from '../../transfer/texts';
import type { TransferData } from '../../transfer/types';
import { scadaProject } from '../test-fixtures';
import { CloseView } from './CloseView';
import type { TransferViewProps } from './view-props';

// T432 · Cierre y firmas: indicadores (CT-17 cronograma calculado, CT-10 variación del costo), firmas como
// registro (no cambian ningún veredicto) y lecciones aprendidas.

const TODAY = '2027-03-01';
const START = '2027-01-01';
const END = addDays(START, 200);

const withBaseline = (deviation: number) =>
  schedule([
    task({ id: '1', baselineStart: START, baselineEnd: addDays(START, 100), plannedEnd: START }),
    task({
      id: '2',
      baselineStart: addDays(START, 100),
      baselineEnd: END,
      plannedEnd: addDays(END, deviation),
    }),
  ]);

const viewOf = (patch: Partial<Project> = {}, budget: number | null = 100_000): ProjectView => {
  const base = scadaProject(patch);
  const project = { ...base, general: { ...base.general, approvedBudgetUsd: budget } };
  return { ...project, computed: computeProject(project, ANNEX_A_PARAMS, TODAY), notices: [] };
};

let last: { summary: TransferViewProps['summary']; transfer: TransferData } | null = null;

function Host({
  view,
  initial = newTransfer(),
  readOnly = false,
  errors = {},
}: {
  view: ProjectView;
  initial?: TransferData;
  readOnly?: boolean;
  errors?: Record<string, string>;
}) {
  const [transfer, setTransfer] = useState(initial);
  const summary = summarize(transfer, {
    today: TODAY,
    approvedBudgetUsd: view.general.approvedBudgetUsd,
    schedule: view.schedule,
  });
  useEffect(() => {
    last = { summary, transfer };
  });
  return (
    <main>
      <CloseView
        transfer={transfer}
        summary={summary}
        today={TODAY}
        view={view}
        readOnly={readOnly}
        errors={errors}
        edit={(fn) => {
          setTransfer(fn);
        }}
        flush={() => Promise.resolve()}
        go={() => undefined}
      />
    </main>
  );
}

function show(props: Parameters<typeof Host>[0]) {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  return render(<Host {...props} />);
}

const CRON = 'Cumplimiento del cronograma (real contra planificado, %)';

describe('T432: cumplimiento del cronograma (CT-17)', () => {
  it('línea base de 200 días y +20 ⇒ 91 %, no editable, con su fórmula', () => {
    show({ view: viewOf({ schedule: withBaseline(20) }) });
    expect(screen.getByText(TEXTS.t122)).toBeTruthy();
    expect(screen.getByText(TEXTS.t123)).toBeTruthy();
    expect(screen.getByText(TEXTS.t124)).toBeTruthy();
    expect(screen.queryByLabelText(CRON)).toBeNull();
  });

  it('desviación −10 ⇒ 105 % y «Terminó antes»', () => {
    show({ view: viewOf({ schedule: withBaseline(-10) }) });
    expect(screen.getByText(TEXTS.t132)).toBeTruthy();
    expect(screen.getByText(TEXTS.t133)).toBeTruthy();
    expect(screen.queryByLabelText(CRON)).toBeNull();
  });

  it('sin línea base: campo 0–100 editable que guarda el valor', async () => {
    show({ view: viewOf({ schedule: schedule([task({ id: '1', plannedEnd: END })]) }) });
    const input = screen.getByLabelText(CRON);
    await userEvent.type(input, '87');
    expect(last?.transfer.indicators.scheduleCompliancePct).toBe(87);
    expect(screen.queryByText(TEXTS.t123)).toBeNull();
  });
});

describe('T432: presupuesto y variación del costo (CT-10)', () => {
  it('presupuesto 100.000 y costo real 105.000 ⇒ +5,0 % con su cuenta', async () => {
    show({ view: viewOf() });
    expect(screen.getByText(TEXTS.t125)).toBeTruthy();
    await userEvent.type(screen.getByLabelText(/Costo real/), '105000');
    expect(last?.summary.costVariationPct).toBe(5);
    expect(screen.getByText(TEXTS.t126)).toBeTruthy();
    // El presupuesto aprobado no es un campo.
    expect(screen.queryByLabelText(/Presupuesto aprobado/)).toBeNull();
  });

  it('presupuesto 0 o vacío ⇒ variación vacía con su explicación', async () => {
    for (const budget of [0, null]) {
      const { unmount } = show({ view: viewOf({}, budget) });
      await userEvent.type(screen.getByLabelText(/Costo real/), '105000');
      expect(screen.getByText(TEXTS.t135)).toBeTruthy();
      expect(last?.summary.costVariationPct).toBeNull();
      unmount();
    }
  });
});

describe('T432: firmas y lecciones', () => {
  it('seis firmas; firmar cambia el contador pero ningún veredicto', async () => {
    show({ view: viewOf() });
    expect(screen.getAllByRole('checkbox', { name: 'Firmado' })).toHaveLength(6);
    expect(screen.getByText(/0 de 6 recogidas · son registro, no cambian ningún veredicto/)).toBeTruthy();
    const before = last?.summary;
    await userEvent.click(screen.getAllByRole('checkbox', { name: 'Firmado' })[0] as HTMLElement);
    await userEvent.type(screen.getAllByLabelText('Nombre')[0] as HTMLElement, 'Lucía');
    await userEvent.type(screen.getAllByLabelText('Fecha de firma')[0] as HTMLElement, '2027-02-28');
    expect(screen.getByText(/1 de 6 recogidas/)).toBeTruthy();
    expect(last?.summary.signaturesDone).toBe(1);
    expect(last?.summary.verdictTransfer).toEqual(before?.verdictTransfer);
    expect(last?.summary.verdictFinal).toEqual(before?.verdictFinal);
  });

  it('agregar y quitar lecciones, con contador', async () => {
    show({ view: viewOf() });
    expect(screen.getByText('0 registradas')).toBeTruthy();
    await userEvent.click(screen.getAllByRole('button', { name: TEXTS.t131 })[0] as HTMLElement);
    await userEvent.click(screen.getAllByRole('button', { name: TEXTS.t131 })[0] as HTMLElement);
    expect(screen.getByText('2 registradas')).toBeTruthy();
    await userEvent.type(screen.getAllByLabelText('Lección aprendida')[0] as HTMLElement, 'Probar antes');
    expect(last?.transfer.lessons[0]?.lesson).toBe('Probar antes');
    await userEvent.click(screen.getAllByRole('button', { name: /Eliminar lección/ })[0] as HTMLElement);
    expect(screen.getByText('1 registradas')).toBeTruthy();
  });
});

describe('T432: errores, solo lectura y accesibilidad', () => {
  it('un % fuera de rango muestra el error junto al campo', () => {
    show({
      view: viewOf({ schedule: schedule([]) }),
      errors: { 'indicators.availabilityPct': 'La disponibilidad debe estar entre 0 y 100.' },
    });
    const input = screen.getByLabelText(/Disponibilidad del sistema/);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const err = screen.getByText('La disponibilidad debe estar entre 0 y 100.');
    expect(err.closest('.field')?.contains(input)).toBe(true);
  });

  it('cada porcentaje trae su ayuda «Valor entre 0 y 100.»', () => {
    show({ view: viewOf({ schedule: schedule([]) }) });
    expect(screen.getAllByText(TEXTS.t121).length).toBe(3);
  });

  it('solo lectura: todo deshabilitado y sin agregar lección', () => {
    show({ view: viewOf({ schedule: schedule([]) }), readOnly: true });
    const main = screen.getByRole('main');
    for (const el of within(main).getAllByRole('textbox')) expect(el.matches(':disabled')).toBe(true);
    for (const el of within(main).getAllByRole('checkbox')) expect(el.matches(':disabled')).toBe(true);
    expect((screen.getAllByRole('button', { name: TEXTS.t131 })[0] as HTMLElement).matches(':disabled')).toBe(
      true,
    );
  });

  it('0 violaciones de axe (con lecciones y errores)', async () => {
    const t = newTransfer();
    t.lessons = [{ topic: 'Pruebas', lesson: 'Probar antes', owner: 'Ana', date: '2027-02-01' }];
    const { container } = show({
      view: viewOf({ schedule: withBaseline(20) }),
      initial: t,
      errors: { 'indicators.availabilityPct': 'Fuera de rango.' },
    });
    await expectNoViolations(container);
  });
});

describe('T432: costo real con coma de miles (hallazgo del revisor)', () => {
  it('«105,000» se lee como 105 000, no como 105', async () => {
    show({ view: viewOf() });
    await userEvent.type(screen.getByLabelText(/Costo real/), '105,000');
    expect(last?.transfer.indicators.actualCost).toBe(105000);
    expect(last?.summary.costVariationPct).toBe(5);
  });

  it('una coma decimal sigue siendo decimal: «12,5»', async () => {
    show({ view: viewOf() });
    await userEvent.type(screen.getByLabelText(/Costo real/), '12,5');
    expect(last?.transfer.indicators.actualCost).toBe(12.5);
  });
});

describe('T432: la coma de miles solo vale en el costo real (revisión del panel)', () => {
  it('«99,999» en Disponibilidad es 99,999 %, no 99 999', async () => {
    show({ view: viewOf({ schedule: schedule([]) }) });
    await userEvent.type(screen.getByLabelText(/Disponibilidad del sistema/), '99,999');
    expect(last?.transfer.indicators.availabilityPct).toBe(99.999);
  });
});
