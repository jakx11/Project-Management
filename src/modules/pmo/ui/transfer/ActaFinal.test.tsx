// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DECLARATIONS, TEXTS } from '../../transfer/texts';
import { newTransfer } from '../../transfer/template';
import { contract, punch } from '../../transfer/test-fixtures';
import { actaInput, readyToSign } from './acta-test-utils';
import { buildActaFinal } from './acta-model';
import { ActaFinal } from './ActaFinal';

// T435 · CT-23: el Acta de Aceptación Final (A4 vertical, 2 hojas).

describe('buildActaFinal · modelo (CT-23)', () => {
  it('tiene las once secciones de la spec con los títulos aprobados', () => {
    const model = buildActaFinal(actaInput());
    expect(model.title).toBe(TEXTS.t156);
    expect(model.sections.map((s) => s.title)).toEqual([
      TEXTS.t157,
      TEXTS.t158,
      TEXTS.t159,
      TEXTS.t164,
      TEXTS.t165,
      TEXTS.t167,
      TEXTS.t168,
      TEXTS.t169,
      TEXTS.t170,
      TEXTS.t171,
      TEXTS.t174,
    ]);
  });

  it('el periodo de garantía va en blanco para llenar a mano', () => {
    const model = buildActaFinal(actaInput());
    expect(model.warranty.map((f) => [f.label, f.value])).toEqual([
      [TEXTS.t161, ''],
      [TEXTS.t162, ''],
      [TEXTS.t163, ''],
    ]);
  });

  it('con «NO todavía» el acta lo dice y lista los críticos sin cumplir', () => {
    const input = actaInput();
    const model = buildActaFinal(input);
    expect(model.verdict.text).toBe(input.summary.verdictFinal.text);
    expect(model.verdict.ok).toBe(false);
    expect(model.criticalUnmet.length).toBe(28);
  });

  it('sin críticos pendientes la lista queda vacía («Ninguno.») y el veredicto puede ser SÍ', () => {
    const t = {
      ...readyToSign(),
      phases: readyToSign().phases.map((f) => ({ ...f, transferActSigned: true })),
    };
    const model = buildActaFinal(actaInput(t));
    expect(model.criticalUnmet).toEqual([]);
    expect(model.verdict.ok).toBe(true);
    expect(model.declaration).toBe(DECLARATIONS.final);
  });

  it('verificación: cumplidos, actas, críticos, pendientes por severidad y firmas', () => {
    const t = {
      ...newTransfer(),
      punchList: [punch({ itemId: 'P-01', severity: 'Alta' }), punch({ itemId: 'P-02', severity: 'Baja' })],
    };
    const model = buildActaFinal(actaInput(t));
    const v = Object.fromEntries(model.verification.map((r) => [r.label, r.value]));
    expect(v['Puntos cumplidos']).toBe('0 de 44');
    expect(v['Actas de Transferencia firmadas']).toBe('0 de 1');
    expect(v['Pendientes abiertos de severidad Alta']).toBe('1');
    expect(v['Pendientes abiertos de severidad Baja']).toBe('1');
    expect(model.observations.map((o) => o.id)).toEqual(['P-01', 'P-02']);
  });

  it('garantías y servicios vigentes: no incluye los vencidos; los puntos de cierre salen del grupo G-07', () => {
    const t = {
      ...newTransfer(),
      contracts: [
        contract({ contractId: 'C-01', end: '2027-12-31' }),
        contract({ contractId: 'C-02', end: '2027-01-01' }),
        contract({ contractId: 'C-03' }),
      ],
    };
    const model = buildActaFinal(actaInput(t));
    expect(model.contracts.map((c) => c.id)).toEqual(['C-01', 'C-03']);
    expect(model.closing.length).toBe(t.points.filter((p) => p.groupId === 'G-07').length);
    expect(model.closing.length).toBeGreaterThan(0);
  });
});

describe('<ActaFinal /> · CT-23', () => {
  it('muestra las once secciones, el veredicto, el periodo en blanco y las 6 firmas', () => {
    const { container } = render(<ActaFinal input={actaInput()} />);
    const sheet = screen.getByRole('article', { name: TEXTS.t156 });
    for (const title of [
      TEXTS.t157,
      TEXTS.t158,
      TEXTS.t159,
      TEXTS.t164,
      TEXTS.t165,
      TEXTS.t167,
      TEXTS.t168,
      TEXTS.t169,
      TEXTS.t170,
      TEXTS.t171,
      TEXTS.t174,
    ])
      expect(within(sheet).getByRole('heading', { name: title })).toBeTruthy();
    expect(within(sheet).getByText(/^NO todavía/)).toBeTruthy();
    expect(container.querySelectorAll('.acta-page')).toHaveLength(2);
    expect(container.querySelectorAll('.acta-sign')).toHaveLength(6);
    const root = container.querySelector('.acta-sheet');
    expect(root?.getAttribute('data-orientation')).toBe('portrait');
    expect(root?.getAttribute('data-theme')).toBe('light');
    expect(container.innerHTML).not.toMatch(/https?:\/\//);
  });

  it('sin fases ni puntos de cierre las secciones dicen «Ninguno.» en vez de una tabla vacía', () => {
    const t = {
      ...newTransfer(),
      phases: [],
      points: newTransfer().points.filter((p) => p.groupId !== 'G-07'),
    };
    render(<ActaFinal input={actaInput(t)} />);
    expect(screen.queryByRole('table', { name: TEXTS.t158 })).toBeNull();
    expect(screen.queryByRole('table', { name: TEXTS.t168 })).toBeNull();
    expect(screen.getAllByText(TEXTS.t166).length).toBeGreaterThanOrEqual(2);
  });

  it('el contenido de las celdas: garantía por vencer, críticos N/A fuera, indicadores y glifos', () => {
    const base = newTransfer();
    const t = {
      ...base,
      points: base.points.map((p, i) =>
        i === 0 ? { ...p, critical: true, status: 'na' as const } : i === 1 ? { ...p, critical: true } : p,
      ),
      phases: base.phases.map((f) => ({ ...f, transferActSigned: true })),
      contracts: [contract({ contractId: 'C-01', end: '2027-03-31' })],
      indicators: { ...base.indicators, availabilityPct: 98, actualCost: 105_000 },
    };
    const input = actaInput(t);
    const model = buildActaFinal({
      ...input,
      general: { ...input.general, approvedBudgetUsd: 100_000 },
      summary: { ...input.summary, costVariationPct: 5 },
    });
    expect(model.contracts[0]?.state).toBe('Por vencer');
    expect(model.criticalUnmet.map((p) => p.id)).not.toContain(base.points[0]?.pointId);
    expect(model.criticalUnmet.map((p) => p.id)).toContain(base.points[1]?.pointId);
    const ind = Object.fromEntries(model.indicators.map((r) => [r.label, r.value]));
    expect(ind['Disponibilidad del sistema durante el periodo de estabilización (%)']).toBe('98 %');
    expect(ind['Variación del costo']).toBe('+5,0 %');
    expect(ind['Costo real']).toBe('105,000');
    expect(model.background[0]?.signed).toBe('☑');
  });

  it('la variación del costo negativa sale con su signo, sin «+»', () => {
    const input = actaInput();
    const model = buildActaFinal({ ...input, summary: { ...input.summary, costVariationPct: -3 } });
    const row = model.indicators.find((r) => r.label === 'Variación del costo');
    expect(row?.value).toBe('-3,0 %');
  });
});
