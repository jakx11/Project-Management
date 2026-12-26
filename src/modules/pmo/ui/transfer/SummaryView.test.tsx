// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoViolations } from '../../../../renderer/test-utils';
import { summarize } from '../../transfer/summary';
import { TEXTS } from '../../transfer/texts';
import { newTransfer } from '../../transfer/template';
import type { TransferData } from '../../transfer/types';
import {
  allCriticalDone,
  contract,
  ctx,
  must,
  punch,
  TODAY,
  withPoints,
  withPunch,
} from '../../transfer/test-fixtures';
import { SummaryView } from './SummaryView';
import type { TransferViewProps } from './view-props';

// T428 · el Resumen: dos veredictos lado a lado (D3), seis indicadores, avance por grupo y fase, críticos
// pendientes. Las cifras salen de `summarize` (CT-02..CT-12b, CT-07, CT-08).

function show(transfer: TransferData, go: TransferViewProps['go'] = () => undefined) {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  const summary = summarize(transfer, ctx());
  const props = {
    transfer,
    summary,
    today: TODAY,
    readOnly: false,
    errors: {},
    edit: () => undefined,
    flush: () => Promise.resolve(),
    go,
  } as unknown as TransferViewProps;
  const utils = render(
    <main>
      <SummaryView {...props} />
    </main>,
  );
  return { summary, ...utils };
}

const panel = (name: string | RegExp) => within(screen.getByRole('region', { name }));
const TRANSFER_V = `${TEXTS.t001}`;
const FINAL_V = TEXTS.t156;

describe('T428: veredictos', () => {
  it('plantilla recién abierta: los dos «Aún no» con su frase y su «Falta:»', () => {
    const { summary } = show(newTransfer());
    const a = panel(new RegExp(TRANSFER_V));
    const b = panel(new RegExp(FINAL_V));
    expect(a.getByText(TEXTS.t002)).toBeTruthy();
    expect(b.getByText(TEXTS.t002)).toBeTruthy();
    expect(a.getByText(summary.verdictTransfer.text)).toBeTruthy();
    expect(b.getByText(summary.verdictFinal.text)).toBeTruthy();
    expect(a.getByText(TEXTS.t011)).toBeTruthy();
    expect(a.getByText(TEXTS.t012)).toBeTruthy();
    expect(b.getByText(TEXTS.t015)).toBeTruthy();
    expect(screen.getByText(TEXTS.t016)).toBeTruthy();
    expect(screen.getByText(TEXTS.t017)).toBeTruthy();
    expect(screen.getByText(TEXTS.t019)).toBeTruthy();
  });

  it('CT-03: un solo crítico pendiente, y se lista con su ID', () => {
    const t = allCriticalDone();
    const first = must(t.points.find((p) => p.critical && !p.isFinalActPoint));
    const one = {
      ...t,
      points: t.points.map((p) => (p === first ? { ...p, status: 'pendiente' as const } : p)),
    };
    const { summary } = show(one);
    expect(summary.verdictTransfer.text).toContain('puntos críticos sin cumplir: 1');
    expect(panel(new RegExp(TRANSFER_V)).getByText(summary.verdictTransfer.text)).toBeTruthy();
    expect(screen.getByText(TEXTS.t040)).toBeTruthy();
    const list = panel(TEXTS.t023);
    expect(list.getByText(first.pointId)).toBeTruthy();
    expect(list.getByText(first.text)).toBeTruthy();
  });

  it('CT-04: «SÍ» con pendientes registrados: pastilla «Lista para firmar» y la frase literal', () => {
    const t = withPunch(allCriticalDone(), punch({ itemId: 'P-01', severity: 'Media' }));
    const { summary } = show(t);
    expect(summary.verdictTransfer.text).toBe('SÍ: se puede firmar (con pendientes registrados)');
    const a = panel(new RegExp(TRANSFER_V));
    expect(a.getByText(TEXTS.t041)).toBeTruthy();
    expect(a.getByText(summary.verdictTransfer.text)).toBeTruthy();
    expect(a.queryByText(TEXTS.t011)).toBeNull();
    expect(a.getByText(/Hay 1 pendiente no crítico abierto/)).toBeTruthy();
    expect(screen.getByText(TEXTS.t046)).toBeTruthy();
  });

  it('CT-05: críticos cumplidos con un pendiente Alta abierto: «Aún no» y el motivo', () => {
    const t = withPunch(allCriticalDone(), punch({ itemId: 'P-01', severity: 'Alta' }));
    show(t);
    const a = panel(new RegExp(TRANSFER_V));
    expect(a.getByText(TEXTS.t002)).toBeTruthy();
    expect(a.getByText(TEXTS.t028)).toBeTruthy();
    expect(screen.getByText(/1 Alta/)).toBeTruthy();
  });

  it('CT-06: sin puntos críticos activos, el motivo lo dice', () => {
    const t = withPoints('na', newTransfer(), (p) => p.critical);
    const { summary } = show(t);
    expect(summary.critical.active).toBe(0);
    expect(panel(new RegExp(TRANSFER_V)).getByText('no hay puntos críticos activos')).toBeTruthy();
    expect(screen.getByText(TEXTS.t049)).toBeTruthy();
    expect(screen.getByText(TEXTS.t047)).toBeTruthy();
  });

  it('CT-11 y CT-12: el acta final sin firmar dice por qué; firmada, «SÍ (con observaciones menores registradas)»', () => {
    const base = withPunch(allCriticalDone(), punch({ itemId: 'P-01', severity: 'Baja' }));
    const { summary, unmount } = show(base);
    expect(summary.verdictFinal.ok).toBe(false);
    expect(panel(new RegExp(FINAL_V)).getByText(TEXTS.t015)).toBeTruthy();
    unmount();

    const signed = { ...base, phases: base.phases.map((f) => ({ ...f, transferActSigned: true })) };
    const done = show(signed);
    expect(done.summary.verdictFinal.text).toBe(
      'SÍ: se puede firmar (con observaciones menores registradas)',
    );
    const b = panel(new RegExp(FINAL_V));
    expect(b.getByText(TEXTS.t041)).toBeTruthy();
    expect(b.getByText(done.summary.verdictFinal.text)).toBeTruthy();
    expect(b.getByText(/Hay 1 pendiente no crítico abierto/)).toBeTruthy();
  });

  it('CT-12b: sin el punto T-36 ni críticos, el acta final dice que no hay puntos críticos activos', () => {
    const t = withPoints('na', newTransfer(), (p) => p.critical);
    const signed = { ...t, phases: t.phases.map((f) => ({ ...f, transferActSigned: true })) };
    const { summary } = show(signed);
    expect(summary.verdictFinal.ok).toBe(false);
    expect(panel(new RegExp(FINAL_V)).getByText('no hay puntos críticos activos')).toBeTruthy();
  });
});

describe('T428: cifras', () => {
  it('CT-07 y CT-08: contratos por vencer / vencidos y servicios sin monitoreo, idénticos a summarize', () => {
    const t = {
      ...newTransfer(),
      contracts: [
        contract({ contractId: 'C-01', end: '2027-02-28' }),
        contract({ contractId: 'C-02', end: '2027-03-01' }),
        contract({ contractId: 'C-03', end: '2027-05-30' }),
        contract({ contractId: 'C-04', end: '2027-05-31' }),
        contract({
          contractId: 'C-05',
          type: 'Servicio con monitoreo',
          deliveryDate: '2027-02-10',
          monitored: 'Sí',
        }),
        contract({
          contractId: 'C-06',
          type: 'Servicio con monitoreo',
          deliveryDate: '2027-02-10',
          monitored: 'No',
        }),
      ],
    };
    const { summary } = show(t);
    expect(summary.contracts).toEqual({ total: 6, dueSoon: 2, expired: 1 });
    expect(summary.services).toEqual({ delivered: 2, monitored: 1, unmonitored: 1 });
    const k = within(screen.getByRole('list', { name: 'Indicadores de la transferencia' }));
    expect(k.getByText('1 vencidos · 6 registrados')).toBeTruthy();
    expect(k.getByText('1 entregado sin monitoreo')).toBeTruthy();
    expect(k.getByText('Servicios en monitoreo').closest('li')?.textContent).toContain('1/2');
  });

  it('avance por grupo: cada grupo con sus cifras de summarize', () => {
    const t = withPoints(
      'cumplido',
      newTransfer(),
      (p) => p.groupId === must(newTransfer().groups[0]).groupId,
    );
    const { summary } = show(t);
    const list = panel(TEXTS.t020);
    for (const g of summary.byGroup) {
      const li = must(list.getByText(g.name).closest('li') ?? undefined);
      expect(li.textContent).toContain(`${String(g.done)} / ${String(g.active)}`);
      expect(li.textContent).toContain(`${String(g.pct)} %`);
    }
  });

  it('avance por fase solo con más de una fase', () => {
    const base = newTransfer();
    const { unmount } = show(base);
    expect(screen.queryByRole('region', { name: TEXTS.t033 })).toBeNull();
    unmount();
    const phase = must(base.phases[0]);
    const two = { ...base, phases: [phase, { ...phase, phaseId: 'F-02', name: 'Fase 2 · Subestación' }] };
    show(two);
    expect(panel(TEXTS.t033).getByText('Fase 2 · Subestación')).toBeTruthy();
  });

  it('«Ver en la Verificación» cambia a la vista del paquete', async () => {
    const go = vi.fn();
    show(newTransfer(), go);
    await userEvent.click(screen.getByRole('button', { name: TEXTS.t026 }));
    expect(go).toHaveBeenCalledWith('paquete');
  });

  it('con más de 8 críticos pendientes lista 8 y dice cuántos faltan', () => {
    const { summary } = show(newTransfer());
    expect(summary.critical.pending).toBeGreaterThan(8);
    expect(screen.getByText(`Y ${String(summary.critical.pending - 8)} más…`)).toBeTruthy();
  });

  it('0 violaciones de axe', async () => {
    const t = withPunch(newTransfer(), punch({ itemId: 'P-01', severity: 'Alta' }));
    show(t);
    await expectNoViolations();
  });
});
