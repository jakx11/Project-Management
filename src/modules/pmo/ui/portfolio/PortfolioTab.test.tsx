// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoViolations } from '../../../../renderer/test-utils';
import { NO_FILTERS, type Filters } from '../../portfolio/aggregate-types';
import { summarize } from '../../portfolio/aggregate';
import type { PortfolioProject } from '../../portfolio/model';
import { PortfolioTab } from './PortfolioTab';
import type { TabProps } from './tab-types';
import { highRisk, loadResult, portfolioProject } from './test-fixtures';

// T116: pestaña Portafolio del Tablero (boceto aprobado 2026-12-06; AC5, AC6, AC7, AC10): seis indicadores, tabla
// ordenable, próximos Puntos de Control, riesgos Altos vigentes, dispersión y ciclo de vida.

afterEach(cleanup);

const CUTOFF = '2026-12-06';

const base = portfolioProject('base').classification;
const noDates = { startDate: null, plannedEndDate: null };

const projects: PortfolioProject[] = [
  // Crítico por el riesgo Alto vigente.
  portfolioProject('P-001', {
    general: { name: 'Facturación', projectManager: 'Ana', phase: 'Ejecución' },
    raid: [highRisk('R-1')],
    controlPoints: [
      {
        n: 1,
        plannedDate: '2026-12-01',
        actualDate: null,
        decision: 'Pendiente',
        approver: null,
        cyberOtConformity: 'Veto',
        notes: null,
      },
    ],
    classification: { ...base, anchors: { cyber: 4, ot: 1, regulatory: 1, continuity: 1 } },
  }),
  portfolioProject('P-002', {
    general: { name: 'Portal', projectManager: 'Beto', phase: 'Planificación' },
    benefits: [],
  }),
  portfolioProject('P-003', {
    general: { name: 'Archivo viejo', status: 'Cerrado', projectManager: 'Ana', phase: 'Cierre' },
  }),
  // Sin clasificar y sin fechas, sin avance: queda fuera de la dispersión.
  portfolioProject('P-004', {
    general: { name: 'Sin datos', ...noDates, scheduleProgressPct: null, phase: null },
    classification: { ...base, factors: { ...base.factors, businessImpact: null } },
  }),
];

function props(
  over: Partial<TabProps> & { cutoff?: string; filters?: Filters; includeClosed?: boolean } = {},
) {
  const cutoff = over.cutoff ?? CUTOFF;
  const filters = over.filters ?? NO_FILTERS;
  const includeClosed = over.includeClosed ?? false;
  const list = over.projects ?? projects;
  const p: TabProps = {
    summary: summarize(list, { cutoff, filters, includeClosed }),
    projects: list,
    load: loadResult(list),
    cutoff,
    filters,
    includeClosed,
    projectKey: list[0]?.key ?? null,
    openProject: () => undefined,
    goTab: () => undefined,
    ...over,
  };
  return p;
}

const show = (over: Parameters<typeof props>[0] = {}) => render(<PortfolioTab {...props(over)} />);

const region = (name: string) => screen.getByRole('region', { name });
const tableRows = () => within(region('Estatus por proyecto')).getAllByRole('row').slice(1);
const rowKeys = () => tableRows().map((r) => /P-\d{3}/.exec(r.textContent ?? '')?.[0]);
const kpis = () =>
  within(screen.getByRole('list', { name: 'Indicadores del portafolio' })).getAllByRole('listitem');

describe('PortfolioTab: indicadores', () => {
  it('muestra los seis indicadores (la salud como protagonista) con las cifras de summary', () => {
    const p = props();
    show(p);
    const k = p.summary.kpis;
    const items = kpis();
    expect(items).toHaveLength(6);
    const text = items.map((i) => i.textContent ?? '');
    expect(text[0]).toContain('Salud');
    expect(text[0]).toContain('Crítico');
    expect(text[0]).toContain(`${k.health.Crítico} crítico`);
    expect(text[0]).toContain(`${k.health.Atención} en atención`);
    expect(items[0]?.className).toBe('strip-hero');
    expect(text[1]).toContain('Proyectos');
    expect(text[1]).toContain(String(k.projects.total));
    expect(text[1]).toContain('1 sin clasificar');
    expect(text[2]).toContain('Presupuesto ejecutado');
    expect(text[2]).toContain(`${Math.round(k.budget.executedPct ?? 0)}% del aprobado`);
    expect(text[2]).toContain('USD 0,30 M de 1,20 M');
    expect(text[3]).toContain('Riesgos Altos vigentes');
    expect(text[3]).toContain(`${k.highRisks.count}`);
    expect(text[3]).toContain('en 1 proyecto');
    expect(text[4]).toContain('Hitos vencidos');
    expect(text[5]).toContain('Beneficios');
    expect(text[5]).toContain('—');
  });

  it('AC5: los totales de la franja cuadran con las filas de la tabla', () => {
    const p = props();
    show(p);
    const rows = p.summary.rows;
    const by = Object.fromEntries(kpis().map((i) => [i.querySelector('.strip-label')?.textContent, i]));
    expect(by['Proyectos']?.querySelector('.strip-value')?.textContent).toBe(String(rows.length));
    const risks = rows.reduce((n, r) => n + r.highRisks, 0);
    expect(by['Riesgos Altos vigentes']?.querySelector('.strip-value')?.textContent).toBe(String(risks));
    const late = rows.reduce((n, r) => n + r.overdueMilestones, 0);
    expect(by['Hitos vencidos']?.querySelector('.strip-value')?.textContent).toBe(String(late));
    const worst = rows.some((r) => r.health === 'Crítico')
      ? 'Crítico'
      : rows.some((r) => r.health === 'Atención')
        ? 'Atención'
        : 'Saludable';
    expect(by['Salud']?.querySelector('.state-text')?.textContent).toBe(worst);
    const executed = rows.reduce((n, r) => n + (r.executedBudgetUsd ?? 0), 0);
    const approved = rows.reduce((n, r) => n + (r.approvedBudgetUsd ?? 0), 0);
    expect(p.summary.kpis.budget.executedUsd).toBe(executed);
    expect(p.summary.kpis.budget.approvedUsd).toBe(approved);
  });

  it('con riesgos Altos o hitos vencidos el indicador lleva forma además del color (AC2)', () => {
    show();
    const risk = kpis()[3];
    expect(risk?.querySelector('svg[aria-hidden="true"]')?.getAttribute('data-shape')).toBe('diamond');
  });
});

describe('PortfolioTab: tabla «Estatus por proyecto»', () => {
  it('lista los proyectos visibles, peor salud primero, con salud en texto y glifo', () => {
    show();
    expect(rowKeys()).toEqual(['P-001', 'P-002', 'P-004']);
    for (const row of tableRows()) {
      const cell = within(row).getAllByRole('cell')[3];
      expect(cell?.textContent).toMatch(/Crítico|Atención|Saludable/);
      expect(cell?.querySelector('svg')).not.toBeNull();
    }
    const first = tableRows()[0];
    expect(first?.textContent).toContain('Facturación');
    expect(first?.textContent).toContain('Señal: Riesgos');
    expect(first?.textContent).toContain('PC1');
    expect(first?.textContent).toContain('Bloqueado por veto Ciber/OT');
  });

  it('el orden inicial se anuncia en aria-sort y al pulsar un encabezado se ordena y cambia', async () => {
    const user = userEvent.setup();
    show();
    const header = (name: string) =>
      within(region('Estatus por proyecto')).getByRole('columnheader', { name: new RegExp(name) });
    expect(header('Salud').getAttribute('aria-sort')).toBe('descending');
    expect(header('Proyecto').hasAttribute('aria-sort')).toBe(false);

    await user.click(screen.getByRole('button', { name: /^Ordenar por Proyecto/ }));
    expect(header('Proyecto').getAttribute('aria-sort')).toBe('ascending');
    expect(header('Salud').hasAttribute('aria-sort')).toBe(false);
    expect(rowKeys()).toEqual(['P-001', 'P-002', 'P-004']); // Facturación, Portal, Sin datos
    expect(screen.getByRole('button', { name: 'Ordenar por Proyecto, ascendente' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /^Ordenar por Proyecto/ }));
    expect(header('Proyecto').getAttribute('aria-sort')).toBe('descending');
    expect(rowKeys()).toEqual(['P-004', 'P-002', 'P-001']);
    expect(within(region('Estatus por proyecto')).getByText(/orden: proyecto ↓/)).toBeTruthy();

    // Una columna nueva (no el nombre) arranca de mayor a menor.
    await user.click(screen.getByRole('button', { name: /^Ordenar por Altos/ }));
    expect(header('Altos').getAttribute('aria-sort')).toBe('descending');
    expect(rowKeys()[0]).toBe('P-001');
  });

  it('el encabezado se activa con el teclado', async () => {
    const user = userEvent.setup();
    show();
    screen.getByRole('button', { name: /^Ordenar por Fase/ }).focus();
    await user.keyboard('{Enter}');
    expect(
      within(region('Estatus por proyecto'))
        .getByRole('columnheader', { name: /Fase/ })
        .getAttribute('aria-sort'),
    ).toBe('descending');
  });

  it('avisa por fila: sin clasificar, sin fechas e ID repetido', () => {
    const dup = portfolioProject('P-009·A', {
      sourceId: 'P-009',
      general: { name: 'Doble' },
      warnings: ['El ID P-009 está en «Equipo A» y «Equipo B». Aparecen como P-009·A y P-009·B.'],
    });
    show(props({ projects: [...projects, dup] }));
    const row4 = tableRows().find((r) => r.textContent?.includes('P-004'));
    expect(row4?.textContent).toContain('Sin clasificar');
    expect(row4?.textContent).toMatch(/Sin inicio planificado o fin planificado del proyecto/);
    expect(
      within(row4 as HTMLElement)
        .getByText(/Sin inicio planificado o fin planificado del proyecto/)
        .closest('.warnline')
        ?.querySelector('svg'),
    ).not.toBeNull();
    const rowDup = tableRows().find((r) => r.textContent?.includes('P-009·A'));
    expect(rowDup?.textContent).toContain('El ID P-009 está en');
  });

  it('un clic o Enter en el proyecto abre la pestaña Proyecto con su clave', async () => {
    const user = userEvent.setup();
    const openProject = vi.fn();
    show({ openProject });
    await user.click(screen.getByRole('button', { name: /P-001 Facturación/ }));
    expect(openProject).toHaveBeenLastCalledWith('P-001');
    screen.getByRole('button', { name: /P-002 Portal/ }).focus();
    await user.keyboard('{Enter}');
    expect(openProject).toHaveBeenLastCalledWith('P-002');
  });

  it('muestra «N de M que aplican» del próximo Punto de Control', () => {
    show();
    const row = tableRows()[0];
    const p = props().summary.rows.find((r) => r.key === 'P-001');
    expect(row?.textContent).toContain(
      `${p?.nextControlPoint.approvedCount ?? -1} de ${p?.nextControlPoint.applicableCount ?? -1} que aplican`,
    );
  });
});

describe('PortfolioTab: filtros, corte y cerrados', () => {
  it('AC5: con el filtro de salud Crítico, el proyecto con riesgo Alto sale en la tabla y en «Riesgos Altos vigentes»', () => {
    show(props({ filters: { ...NO_FILTERS, health: 'Crítico' } }));
    expect(rowKeys()).toEqual(['P-001']);
    const risks = within(region('Riesgos Altos vigentes'));
    expect(risks.getByText('R-1 · Riesgo')).toBeTruthy();
    expect(risks.getByText('Riesgo R-1')).toBeTruthy();
    expect(risks.getByText('20')).toBeTruthy();
    expect(risks.getAllByRole('row')).toHaveLength(2);
  });

  it('AC5: con el filtro Saludable no entra el proyecto con riesgo Alto ni su riesgo', () => {
    show(props({ filters: { ...NO_FILTERS, health: 'Saludable' } }));
    expect(rowKeys()).toEqual(['P-002', 'P-004']);
    expect(within(region('Riesgos Altos vigentes')).getByText(/No hay riesgos Altos vigentes/)).toBeTruthy();
  });

  it('AC6: un corte posterior al hito pendiente lo vuelve vencido y recalcula la salud', () => {
    const lone = portfolioProject('P-010', {
      general: { name: 'Con hito' },
      milestones: [
        {
          milestoneId: 'H-1',
          name: 'Entrega',
          owner: 'Ana',
          date: '2026-12-20',
          acceptanceCriteria: null,
          status: 'Saludable',
        },
      ],
    });
    const before = props({ projects: [lone], cutoff: '2026-12-06' });
    const after = props({ projects: [lone], cutoff: '2026-12-31' });
    expect(before.summary.kpis.overdueMilestones.count).toBe(0);
    expect(after.summary.kpis.overdueMilestones.count).toBe(1);

    const { unmount } = render(<PortfolioTab {...before} />);
    expect(kpis()[4]?.querySelector('.strip-value')?.textContent).toBe('0');
    expect(tableRows()[0]?.textContent).toContain(before.summary.rows[0]?.health);
    unmount();

    render(<PortfolioTab {...after} />);
    const overdueKpi = kpis()[4];
    expect(overdueKpi?.querySelector('.strip-value')?.textContent).toBe('1');
    expect(overdueKpi?.querySelector('svg[aria-hidden="true"]')?.getAttribute('data-shape')).toBe('triangle');
    expect(after.summary.rows[0]?.health).not.toBe(before.summary.rows[0]?.health);
    expect(tableRows()[0]?.textContent).toContain(after.summary.rows[0]?.health);
  });

  it('AC7: el proyecto cerrado se oculta y se avisa; con «Incluir cerrados» aparece', () => {
    const { unmount } = show();
    expect(rowKeys()).not.toContain('P-003');
    expect(within(region('Estatus por proyecto')).getByText(/1 cerrado oculto/)).toBeTruthy();
    unmount();

    show(props({ includeClosed: true }));
    expect(rowKeys()).toContain('P-003');
    const closed = tableRows().find((r) => r.textContent?.includes('P-003'));
    expect(closed?.textContent).toContain('Cerrado');
    expect(within(region('Estatus por proyecto')).queryByText(/cerrado oculto/)).toBeNull();
  });
});

describe('PortfolioTab: Puntos de Control, dispersión y ciclo de vida', () => {
  it('«Próximos Puntos de Control» marca el vencido y el veto, con su nota', () => {
    show();
    const panel = within(region('Próximos Puntos de Control'));
    expect(panel.getByText(/vencido hace 5 d/)).toBeTruthy();
    expect(panel.getByText('Bloqueado por veto Ciber/OT')).toBeTruthy();
    expect(panel.queryByText(/PC\d+ PC\d+/)).toBeNull(); // el nombre del dominio ya trae «PCn»
    expect(
      panel.getByText('Los Puntos de Control no entran en la salud; el veto Ciber/OT solo se muestra.'),
    ).toBeTruthy();
  });

  it('muestra hasta 7 próximos Puntos de Control', () => {
    const many = Array.from({ length: 9 }, (_, i) =>
      portfolioProject(`Q-${String(i)}`, {
        controlPoints: [
          {
            n: 1,
            plannedDate: `2027-01-${String(10 + i)}`,
            actualDate: null,
            decision: 'Pendiente',
            approver: null,
            cyberOtConformity: 'No aplica',
            notes: null,
          },
        ],
      }),
    );
    show(props({ projects: many }));
    const rows = within(region('Próximos Puntos de Control')).getAllByRole('row');
    expect(rows).toHaveLength(1 + 7);
  });

  it('«Ver matriz» lleva a la pestaña Riesgos', async () => {
    const user = userEvent.setup();
    const goTab = vi.fn();
    show({ goTab });
    await user.click(within(region('Riesgos Altos vigentes')).getByRole('button', { name: 'Ver matriz' }));
    expect(goTab).toHaveBeenCalledWith('riesgos');
  });

  it('la dispersión dibuja un punto por proyecto con datos, leyenda con tres formas y lista los que no tienen', () => {
    show();
    const panel = within(region('Avance frente a presupuesto ejecutado'));
    const svg = panel.getByRole('img', { name: /Dispersión de avance/ });
    expect(svg.getAttribute('aria-label')).toContain('P-001: 30 % de avance, 25 % de presupuesto');
    expect(svg.querySelectorAll('.shape').length).toBeGreaterThanOrEqual(2);
    expect(svg.textContent).toContain('Crítica: gasto > avance + 25 pts');
    expect(panel.getByText('2 de 3 con datos')).toBeTruthy();
    const legend = panel.getByRole('list', { name: 'Leyenda' });
    for (const h of ['Saludable', 'Atención', 'Crítico']) expect(legend.textContent).toContain(h);
    expect(legend.querySelectorAll('svg')).toHaveLength(3);
    const nodata = panel.getByRole('heading', { name: 'Sin datos para la dispersión (1)' });
    expect(nodata.parentElement?.textContent).toContain('sin avance del cronograma');
  });

  it('el ciclo de vida lista las siete fases, con cuántos proyectos hay y los sin fase', () => {
    show();
    const panel = within(region('Ciclo de vida PULSE'));
    expect(panel.getAllByRole('listitem')).toHaveLength(7);
    expect(panel.getByText(/Ejecución/).closest('li')?.textContent).toContain('P-001');
    expect(panel.getAllByText('Sin proyectos').length).toBeGreaterThan(0);
    expect(panel.getByText(/Sin fase:/).textContent).toContain('P-004');
  });
});

describe('PortfolioTab: columnas Diferencia y Recorrido', () => {
  it('cada fila trae la diferencia ejecutado − avance y el recorrido de 7 marcas con su nombre accesible', () => {
    const p = props();
    show(p);
    const heads = within(region('Estatus por proyecto'))
      .getAllByRole('columnheader')
      .map((h) => h.textContent);
    expect(heads.some((h) => h?.includes('Diferencia'))).toBe(true);
    expect(heads.some((h) => h?.includes('Recorrido'))).toBe(true);
    const first = tableRows()[0] as HTMLElement;
    const row = p.summary.rows[0];
    const route = within(first).getByRole('img', { name: /Puntos de Control aprobados/ });
    expect(route.querySelectorAll('i')).toHaveLength(7);
    expect(route.getAttribute('aria-label')).toBe(
      `${row?.nextControlPoint.approvedCount} de 7 Puntos de Control aprobados`,
    );
    const gap =
      row?.progressPct == null || row.executedPct == null ? null : row.executedPct - row.progressPct;
    expect(first.querySelector('.gap-pts')?.textContent ?? '—').toBe(
      gap === null
        ? '—'
        : `${gap >= 0 ? '+' : '−'}${Math.abs(Math.round(gap * 10) / 10).toLocaleString('es')} pts`,
    );
  });
});

describe('PortfolioTab: vacío y accesibilidad', () => {
  it('sin proyectos muestra los estados vacíos sin romperse', () => {
    show(props({ projects: [] }));
    expect(within(region('Estatus por proyecto')).getByText(/No hay proyectos que mostrar/)).toBeTruthy();
    expect(
      within(region('Próximos Puntos de Control')).getByText(/No hay Puntos de Control con fecha/),
    ).toBeTruthy();
    expect(kpis()[1]?.textContent).toContain('0');
  });

  it('con filtros que no dejan nada, lo dice distinto', () => {
    show(props({ filters: { ...NO_FILTERS, manager: 'Nadie' } }));
    expect(
      within(region('Estatus por proyecto')).getByText(/Ningún proyecto cumple los filtros/),
    ).toBeTruthy();
  });

  it('empieza con h2 por sección y no pinta h1', () => {
    show();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Estatus por proyecto',
      'Próximos Puntos de Control',
      'Riesgos Altos vigentes',
      'Avance frente a presupuesto ejecutado',
      'Ciclo de vida PULSE',
    ]);
  });

  it('axe: 0 violaciones con datos, con cerrados y vacía', async () => {
    const { container, unmount } = show(props({ includeClosed: true }));
    await expectNoViolations(container);
    unmount();
    const empty = show(props({ projects: [] }));
    await expectNoViolations(empty.container);
  });
});
