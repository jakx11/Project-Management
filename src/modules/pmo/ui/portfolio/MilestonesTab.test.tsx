// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoViolations } from '../../../../renderer/test-utils';
import {
  benefitsByProject,
  benefitsByType,
  calendarEntries,
  milestoneAlerts,
  summarize,
} from '../../portfolio/aggregate';
import { NO_FILTERS, type Filters } from '../../portfolio/aggregate-types';
import type { PortfolioProject } from '../../portfolio/model';
import { MilestonesTab } from './MilestonesTab';
import type { TabProps } from './tab-types';
import { loadResult, portfolioProject } from './test-fixtures';

// T122: pestaña Hitos y beneficios del Tablero (boceto aprobado 2026-12-06; AC6, AC10, EDGE-1): alertas de hitos,
// calendario con avance y línea de corte, beneficios por tipo y por proyecto. Los datos salen de los agregados.

afterEach(cleanup);

const CUTOFF = '2026-12-06';
const LATER = '2026-12-20';

const ms = (
  name: string,
  date: string | null,
  status: PortfolioProject['milestones'][number]['status'],
  owner: string | null = 'Dueña Uno',
  milestoneId: string | null = null,
): PortfolioProject['milestones'][number] => ({
  milestoneId,
  name,
  owner,
  date,
  acceptanceCriteria: null,
  status,
});

const ben = (
  name: string,
  type: PortfolioProject['benefits'][number]['type'],
  baseline: number | null,
  target: number | null,
  actual: number | null,
  kpi: string | null = null,
): PortfolioProject['benefits'][number] => ({
  name,
  type,
  kpi,
  baseline,
  target,
  measurementDate: actual === null ? null : '2026-11-30',
  actual,
  status: null,
});

const projects: PortfolioProject[] = [
  portfolioProject('P-001', {
    general: {
      name: 'Facturación',
      startDate: '2026-10-05',
      plannedEndDate: '2027-03-31',
      scheduleProgressPct: 40,
    },
    milestones: [
      ms('Diseño aprobado', '2026-12-10', 'Saludable', 'Ana', 'H-1'),
      ms('Pruebas de carga', '2026-11-20', 'Atención', null),
      ms('Arranque', '2026-10-10', 'Completado'),
      ms('Sin fecha todavía', null, 'Saludable'),
    ],
    benefits: [
      ben('Costo de cobranza', 'Ahorro de costos', 100, 50, 75, 'USD por factura'),
      ben('Horas manuales', 'Reducción de ineficiencias', 0, 10, null),
    ],
  }),
  portfolioProject('P-002', {
    general: {
      name: 'Portal',
      startDate: '2026-11-01',
      plannedEndDate: '2027-06-30',
      scheduleProgressPct: 10,
    },
    milestones: [ms('Salida a producción', '2027-02-01', 'Saludable')],
    benefits: [
      ben('Ahorro de soporte', 'Ahorro de costos', 0, 100, 20),
      ben('Sin clasificar', null, 1, 2, 2),
    ],
  }),
  portfolioProject('P-003', {
    general: {
      name: 'Archivo viejo',
      status: 'Cerrado',
      startDate: '2026-01-01',
      plannedEndDate: '2026-09-01',
    },
    milestones: [ms('Cierre contable', '2026-08-01', 'Atención')],
    benefits: [ben('Beneficio cerrado', 'Cumplimiento normativo', 0, 10, 5)],
  }),
  portfolioProject('P-004', {
    general: { name: 'Sin fechas', startDate: null, plannedEndDate: null },
  }),
];

function props(over: Partial<TabProps> = {}): TabProps {
  const cutoff = over.cutoff ?? CUTOFF;
  const filters: Filters = over.filters ?? NO_FILTERS;
  const includeClosed = over.includeClosed ?? false;
  const list = over.projects ?? projects;
  return {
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
}

const show = (over: Partial<TabProps> = {}) => render(<MilestonesTab {...props(over)} />);

const region = (name: string) => screen.getByRole('region', { name });
const bodyRows = (name: string) => within(region(name)).getAllByRole('row').slice(1);
const opts = (cutoff = CUTOFF, includeClosed = false) => ({ cutoff, filters: NO_FILTERS, includeClosed });

describe('MilestonesTab: estructura', () => {
  it('no deja el marcador provisional y empieza en h2', () => {
    const { container } = show();
    expect(container.querySelector('[data-tab-placeholder]')).toBeNull();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    const names = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(names).toEqual([
      'Calendario del portafolio',
      'Hitos vencidos',
      'Próximos 30 días',
      'Beneficios por tipo',
      'Beneficios por proyecto',
    ]);
  });
});

describe('MilestonesTab: alertas de hitos (AC6)', () => {
  it('lista vencidos y próximos 30 días tal como los dan los agregados', () => {
    show();
    const alerts = milestoneAlerts(projects, opts());
    expect(alerts.overdue.map((a) => a.name)).toEqual(['Pruebas de carga']);
    expect(alerts.upcoming.map((a) => a.name)).toEqual(['Diseño aprobado']);

    const late = bodyRows('Hitos vencidos');
    expect(late).toHaveLength(1);
    expect(late[0]?.textContent).toContain('Pruebas de carga');
    expect(late[0]?.textContent).toContain('20 nov');
    expect(late[0]?.textContent).toContain('vencido hace 16 d');
    expect(late[0]?.textContent).toContain('Atención');
    expect(late[0]?.textContent).toContain('Sin responsable');
    expect(within(late[0] as HTMLElement).getByRole('button', { name: /P-001/ })).toBeTruthy();

    const next = bodyRows('Próximos 30 días');
    expect(next).toHaveLength(1);
    expect(next[0]?.textContent).toContain('Diseño aprobado');
    expect(next[0]?.textContent).toContain('10 dic');
    expect(next[0]?.textContent).toContain('en 4 d');
    expect(next[0]?.textContent).toContain('Ana');
    expect(next[0]?.textContent).toContain('Saludable');
    expect(next[0]?.textContent).not.toContain('vencido');
  });

  it('al mover el corte un hito pendiente pasa a vencido y aparece en la alerta', () => {
    const { rerender } = show();
    expect(bodyRows('Próximos 30 días').map((r) => r.textContent)).toEqual([
      expect.stringContaining('Diseño aprobado'),
    ]);
    rerender(<MilestonesTab {...props({ cutoff: LATER })} />);
    const late = bodyRows('Hitos vencidos').map((r) => r.textContent ?? '');
    expect(late).toHaveLength(2);
    expect(late[0]).toContain('Pruebas de carga');
    expect(late[1]).toContain('Diseño aprobado');
    expect(late[1]).toContain('vencido hace 10 d');
    expect(within(region('Hitos vencidos')).getByText('2')).toBeTruthy();
    expect(screen.getByText('No hay hitos en los próximos 30 días.')).toBeTruthy();
  });

  it('el día del corte es «hoy» y no vencido', () => {
    const list = [
      portfolioProject('P-009', {
        general: { name: 'Hoy', startDate: '2026-10-01', plannedEndDate: '2027-01-01' },
        milestones: [ms('Entrega hoy', CUTOFF, 'Saludable')],
      }),
    ];
    show({ projects: list });
    expect(screen.getByText('No hay hitos vencidos.')).toBeTruthy();
    expect(bodyRows('Próximos 30 días')[0]?.textContent).toContain('hoy');
  });

  it('un hito completado o sin fecha no es alerta', () => {
    show();
    const text = region('Hitos vencidos').textContent + (region('Próximos 30 días').textContent ?? '');
    expect(text).not.toContain('Arranque');
    expect(text).not.toContain('Sin fecha todavía');
  });

  it('sin hitos pendientes muestra los dos vacíos', () => {
    show({ projects: [projects[3] as PortfolioProject] });
    expect(screen.getByText('No hay hitos vencidos.')).toBeTruthy();
    expect(screen.getByText('No hay hitos en los próximos 30 días.')).toBeTruthy();
  });

  it('un hito sin estado se rotula «Sin estado»', () => {
    const list = [
      portfolioProject('P-008', {
        general: { name: 'Sin estado', startDate: '2026-10-01', plannedEndDate: '2027-01-01' },
        milestones: [ms('Hito libre', '2026-12-08', null)],
      }),
    ];
    show({ projects: list });
    expect(bodyRows('Próximos 30 días')[0]?.textContent).toContain('Sin estado');
  });

  it('el estado de cada hito tiene texto y glifo, nunca solo color (AC10)', () => {
    show();
    for (const name of ['Hitos vencidos', 'Próximos 30 días']) {
      const pill = bodyRows(name)[0]?.querySelector('.pill');
      expect(pill?.textContent).toMatch(/Saludable|Atención|En riesgo|Crítico/);
      expect(pill?.querySelector('svg')).not.toBeNull();
    }
  });

  it('el proyecto de una alerta abre la pestaña Proyecto', async () => {
    const openProject = vi.fn();
    show({ openProject });
    await userEvent.click(within(bodyRows('Hitos vencidos')[0] as HTMLElement).getByRole('button'));
    expect(openProject).toHaveBeenCalledWith('P-001');
  });
});

describe('MilestonesTab: calendario (AC6, EDGE-1)', () => {
  const calendar = () => region('Calendario del portafolio');
  const cal = () => calendarEntries(projects, opts());

  it('dibuja una barra por proyecto con fechas, ordenadas por inicio, y cuenta cuántos', () => {
    show();
    const result = cal();
    expect(result.entries.map((e) => e.key)).toEqual(['P-001', 'P-002']);
    const rows = within(
      within(calendar()).getByRole('list', { name: 'Proyectos del calendario' }),
    ).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]?.textContent).toContain('Facturación');
    expect(rows[1]?.textContent).toContain('Portal');
    expect(within(calendar()).getByText('2 proyectos con fechas')).toBeTruthy();
  });

  it('posiciona cada barra en el eje del agregado y pinta el avance dentro', () => {
    const { container } = show();
    const { range, entries } = cal();
    const from = Date.parse(`${range?.from ?? ''}T00:00:00Z`);
    const to = Date.parse(`${range?.to ?? ''}T00:00:00Z`);
    const pct = (d: string) => ((Date.parse(`${d}T00:00:00Z`) - from) / (to - from)) * 100;
    for (const e of entries) {
      const bar = container.querySelector<HTMLElement>(`[data-bar="${e.key}"]`);
      expect(bar).not.toBeNull();
      expect(parseFloat(bar?.style.left ?? '')).toBeCloseTo(pct(e.startDate), 1);
      expect(parseFloat(bar?.style.width ?? '')).toBeCloseTo(pct(e.endDate) - pct(e.startDate), 1);
      const fill = bar?.querySelector<HTMLElement>('i');
      expect(parseFloat(fill?.style.width ?? '')).toBe(e.progressPct);
    }
  });

  it('un avance mayor que 100 o ausente no se sale de la barra', () => {
    const list = [
      portfolioProject('P-010', {
        general: {
          name: 'Pasado',
          startDate: '2026-10-01',
          plannedEndDate: '2027-01-01',
          scheduleProgressPct: 140,
        },
      }),
      portfolioProject('P-011', {
        general: {
          name: 'Sin avance',
          startDate: '2026-10-01',
          plannedEndDate: '2027-01-01',
          scheduleProgressPct: null,
        },
      }),
    ];
    const { container } = show({ projects: list });
    expect(container.querySelector<HTMLElement>('[data-bar="P-010"] i')?.style.width).toBe('100%');
    expect(container.querySelector<HTMLElement>('[data-bar="P-011"] i')?.style.width).toBe('0%');
    expect(container.querySelector('[data-bar="P-011"]')?.getAttribute('title')).toContain('avance sin dato');
  });

  it('traza la línea de corte rotulada en su posición y la mueve con el corte', () => {
    const { container, rerender } = show();
    const line = () => container.querySelector<HTMLElement>('[data-cutline]');
    expect(line()?.textContent).toBe('Corte 6 dic 2026');
    const place = (cutoff: string) => {
      const { range } = calendarEntries(projects, opts(cutoff));
      const from = Date.parse(`${range?.from ?? ''}T00:00:00Z`);
      const to = Date.parse(`${range?.to ?? ''}T00:00:00Z`);
      return ((Date.parse(`${cutoff}T00:00:00Z`) - from) / (to - from)) * 100;
    };
    expect(parseFloat(line()?.style.left ?? '')).toBeCloseTo(place(CUTOFF), 1);
    rerender(<MilestonesTab {...props({ cutoff: LATER })} />);
    expect(line()?.textContent).toBe('Corte 20 dic 2026');
    expect(parseFloat(line()?.style.left ?? '')).toBeCloseTo(place(LATER), 1);
    expect(place(LATER)).toBeGreaterThan(place(CUTOFF));
  });

  it('con el corte pegado al final del eje, el rótulo se voltea para no salirse', () => {
    const list = [
      portfolioProject('P-012', {
        general: { name: 'Corto', startDate: '2026-11-01', plannedEndDate: '2026-11-30' },
      }),
    ];
    const { container } = show({ projects: list, cutoff: '2026-12-31' });
    expect(container.querySelector('[data-cutline]')?.className).toContain('flip');
  });

  it('marca los hitos con fecha: vencido, completado y pendiente, con forma y texto', () => {
    const { container } = show();
    const marks = [...container.querySelectorAll<HTMLElement>('[data-milestone]')];
    const byName = (n: string) => marks.find((m) => m.getAttribute('title')?.startsWith(n));
    expect(marks).toHaveLength(4);
    expect(byName('Pruebas de carga')?.dataset.state).toBe('overdue');
    expect(byName('Pruebas de carga')?.getAttribute('title')).toBe(
      'Pruebas de carga · 20 nov · Atención · vencido',
    );
    expect(byName('Arranque')?.dataset.state).toBe('done');
    expect(byName('Diseño aprobado')?.dataset.state).toBe('pending');
    expect(byName('Salida a producción')?.dataset.state).toBe('pending');
    expect(marks.some((m) => m.getAttribute('title')?.startsWith('Sin fecha todavía'))).toBe(false);
  });

  it('un hito vencido por el corte nuevo cambia de marca', () => {
    const { container, rerender } = show();
    const state = () =>
      [...container.querySelectorAll<HTMLElement>('[data-milestone]')].find((m) =>
        m.getAttribute('title')?.startsWith('Diseño aprobado'),
      )?.dataset.state;
    expect(state()).toBe('pending');
    rerender(<MilestonesTab {...props({ cutoff: LATER })} />);
    expect(state()).toBe('overdue');
  });

  it('dibuja el eje de meses con el año', () => {
    const { container } = show();
    const axis = container.querySelector('.mtab-axis');
    expect(axis?.textContent).toContain('2026');
    expect(axis?.textContent).toContain('2027');
    for (const m of ['oct', 'nov', 'dic', 'ene', 'jul']) expect(axis?.textContent).toContain(m);
  });

  it('ofrece el calendario como tabla para lector de pantalla, con las mismas cifras', async () => {
    const { container } = show();
    const details = container.querySelector('details');
    expect(details?.querySelector('summary')?.textContent).toBe('Ver el calendario como tabla');
    await userEvent.click(screen.getByText('Ver el calendario como tabla'));
    const table = within(calendar()).getByRole('table', {
      name: /Calendario del portafolio al corte 6 dic 2026/,
    });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    const first = rows[0]?.textContent ?? '';
    const e = cal().entries[0];
    expect(first).toContain('P-001');
    expect(first).toContain('5 oct 2026');
    expect(first).toContain('31 mar 2027');
    expect(first).toContain(`${String(e?.progressPct)} %`);
    expect(first).toContain('Pruebas de carga · 20 nov · Atención · vencido');
    expect(first).toContain('Arranque · 10 oct · Completado');
    expect(first).toContain('Diseño aprobado · 10 dic · Saludable');
    expect(rows[1]?.textContent).toContain('Salida a producción');
  });

  it('en la tabla, un proyecto sin hitos con fecha lo dice y uno sin avance dice «Sin dato»', async () => {
    const list = [
      portfolioProject('P-013', {
        general: {
          name: 'Pelado',
          startDate: '2026-10-01',
          plannedEndDate: '2027-01-01',
          scheduleProgressPct: null,
        },
      }),
    ];
    show({ projects: list });
    await userEvent.click(screen.getByText('Ver el calendario como tabla'));
    const row = within(calendar()).getAllByRole('row')[1];
    expect(row?.textContent).toContain('Sin hitos con fecha');
    expect(row?.textContent).toContain('Sin dato');
  });

  it('un proyecto sin fechas NO entra en el calendario y se lista con aviso (EDGE-1)', () => {
    const { container } = show();
    expect(cal().withoutDates.map((p) => p.key)).toEqual(['P-004']);
    expect(container.querySelector('[data-bar="P-004"]')).toBeNull();
    const rows = within(calendar()).getByRole('list', { name: 'Proyectos del calendario' });
    expect(rows.textContent).not.toContain('Sin fechas');
    const notice = within(calendar()).getByRole('heading', {
      level: 3,
      name: 'Sin fechas: no entran en el calendario (1)',
    });
    const list = notice.parentElement?.querySelector('ul');
    expect(list?.textContent).toContain('P-004');
    expect(list?.textContent).toContain('Sin fechas');
    expect(list?.textContent).toContain('sin fecha de inicio o de fin');
  });

  it('el proyecto sin fechas también abre su pestaña', async () => {
    const openProject = vi.fn();
    show({ openProject });
    const heading = screen.getByRole('heading', { level: 3 });
    await userEvent.click(
      within(heading.parentElement as HTMLElement).getByRole('button', { name: /P-004/ }),
    );
    expect(openProject).toHaveBeenCalledWith('P-004');
  });

  it('el cerrado queda fuera salvo «Incluir cerrados»', () => {
    const { container, rerender } = show();
    expect(container.querySelector('[data-bar="P-003"]')).toBeNull();
    expect(screen.queryByText('Beneficio cerrado')).toBeNull();
    rerender(<MilestonesTab {...props({ includeClosed: true })} />);
    expect(container.querySelector('[data-bar="P-003"]')).not.toBeNull();
    expect(calendarEntries(projects, opts(CUTOFF, true)).entries.map((e) => e.key)).toContain('P-003');
    expect(bodyRows('Hitos vencidos').map((r) => r.textContent)).toContainEqual(
      expect.stringContaining('Cierre contable'),
    );
    expect(screen.getByText('Beneficio cerrado')).toBeTruthy();
  });

  it('los filtros recortan el calendario', () => {
    const filters = { ...NO_FILTERS, projectType: 'Otro tipo' };
    const { container } = show({ filters });
    expect(container.querySelector('[data-bar]')).toBeNull();
    expect(screen.getByText('Ningún proyecto visible tiene fechas de inicio y fin.')).toBeTruthy();
  });

  it('si ninguno tiene fechas no dibuja eje ni tabla y aun así lista los sin fechas', () => {
    const { container } = show({ projects: [projects[3] as PortfolioProject] });
    expect(container.querySelector('[data-cutline]')).toBeNull();
    expect(container.querySelector('details')).toBeNull();
    expect(screen.getByText('Ningún proyecto visible tiene fechas de inicio y fin.')).toBeTruthy();
    expect(screen.getByText('Sin fechas: no entran en el calendario (1)')).toBeTruthy();
  });

  it('sin proyectos visibles el calendario y las listas quedan vacíos sin romper', () => {
    show({ projects: [] });
    expect(screen.getByText('Ningún proyecto visible tiene fechas de inicio y fin.')).toBeTruthy();
    expect(screen.queryByText(/Sin fechas: no entran/)).toBeNull();
  });

  it('el nombre del proyecto abre su pestaña desde la etiqueta del calendario', async () => {
    const openProject = vi.fn();
    show({ openProject });
    const rows = within(calendar()).getByRole('list', { name: 'Proyectos del calendario' });
    await userEvent.click(within(rows).getByRole('button', { name: /P-002/ }));
    expect(openProject).toHaveBeenCalledWith('P-002');
  });

  it('la leyenda explica barra, línea de corte y los tres estados de hito', () => {
    show();
    const legend = within(calendar()).getByRole('list', { name: 'Leyenda del calendario' });
    const text = legend.textContent ?? '';
    for (const t of ['Barra', 'Línea de corte', 'Hito pendiente', 'Hito completado', 'Hito vencido']) {
      expect(text).toContain(t);
    }
  });
});

describe('MilestonesTab: beneficios por tipo', () => {
  const typeRows = () => bodyRows('Beneficios por tipo');

  it('lista los siete tipos y «Sin tipo» con conteos y promedios de benefitsByType', () => {
    show();
    const expected = benefitsByType(projects, opts());
    expect(expected).toHaveLength(8);
    expect(typeRows()).toHaveLength(expected.length);
    typeRows().forEach((row, i) => {
      const e = expected[i];
      const cells = within(row).getAllByRole('cell');
      expect(row.querySelector('th')?.textContent ?? cells[0]?.textContent).toContain(e?.type);
    });
    const ahorro = typeRows().find((r) => r.textContent?.includes('Ahorro de costos'));
    const cells = within(ahorro as HTMLElement).getAllByRole('cell');
    // P-001 50 % y P-002 20 % dan 35 %; 2 beneficios en 2 proyectos.
    expect(cells[0]?.textContent).toBe('2');
    expect(cells[1]?.textContent).toBe('2');
    expect(cells[2]?.textContent).toContain('35 %');
    expect(ahorro?.querySelector('.meter i')?.getAttribute('style')).toContain('width: 35%');
    expect(within(region('Beneficios por tipo')).getByText('4 beneficios')).toBeTruthy();
  });

  it('un tipo sin beneficios queda atenuado con raya y uno sin medir dice «Sin medir»', () => {
    show();
    const none = typeRows().find((r) => r.textContent?.includes('Prevención de pérdidas'));
    expect(none?.className).toContain('dim');
    expect(none?.textContent).toContain('—');
    const unmeasured = typeRows().find((r) => r.textContent?.includes('Reducción de ineficiencias'));
    expect(unmeasured?.textContent).toContain('Sin medir');
    expect(unmeasured?.className).not.toContain('dim');
  });

  it('«Sin tipo» solo aparece si algún beneficio no tiene tipo', () => {
    show({ projects: [projects[0] as PortfolioProject] });
    expect(typeRows()).toHaveLength(7);
    expect(typeRows().some((r) => r.textContent?.includes('Sin tipo'))).toBe(false);
  });

  it('sin ningún beneficio muestra el vacío en lugar de las dos tablas', () => {
    show({ projects: [projects[3] as PortfolioProject] });
    expect(screen.getAllByText('Ningún proyecto visible tiene beneficios registrados.')).toHaveLength(2);
  });
});

describe('MilestonesTab: beneficios por proyecto', () => {
  const chips = () => within(screen.getByRole('group', { name: 'Filtrar por tipo de beneficio' }));
  const projectGroups = () => within(region('Beneficios por proyecto')).getAllByRole('rowgroup').slice(1);

  it('muestra cada beneficio con base, meta, real y avance, y el promedio del proyecto', () => {
    show();
    const expected = benefitsByProject(projects, opts());
    expect(expected.map((p) => p.key)).toEqual(['P-001', 'P-002']);
    const groups = projectGroups();
    expect(groups).toHaveLength(2);
    const first = within(groups[0] as HTMLElement).getAllByRole('row');
    expect(first).toHaveLength(2);
    const line = first[0]?.textContent ?? '';
    expect(line).toContain('P-001');
    expect(line).toContain('Facturación');
    expect(line).toContain('Promedio: 50 %');
    expect(line).toContain('Costo de cobranza');
    expect(line).toContain('Ahorro de costos · USD por factura');
    expect(line).toContain('100');
    expect(line).toContain('50');
    expect(line).toContain('75');
    expect(line).toContain('30 nov');
    expect(line).toContain('50 %');
    const second = first[1]?.textContent ?? '';
    expect(second).toContain('Horas manuales');
    expect(second).toContain('sin medir');
    expect(second).toContain('Sin medir');
    expect(second).not.toContain('Facturación');
    expect(within(region('Beneficios por proyecto')).getByText('2 proyectos')).toBeTruthy();
  });

  it('el promedio de un proyecto sin ninguna medición dice «sin medir»', () => {
    const list = [
      portfolioProject('P-020', {
        general: { name: 'A ciegas', startDate: '2026-10-01', plannedEndDate: '2027-01-01' },
        benefits: [ben('Horas', 'Ahorro de costos', 5, 5, 1)],
      }),
    ];
    show({ projects: list });
    expect(projectGroups()[0]?.textContent).toContain('Promedio: sin medir');
  });

  it('formatea decimales con coma y miles con punto', () => {
    const list = [
      portfolioProject('P-021', {
        general: { name: 'Cifras', startDate: '2026-10-01', plannedEndDate: '2027-01-01' },
        benefits: [ben('Lecturas', 'Ahorro de costos', 42000, 6000, 41000.5)],
      }),
    ];
    show({ projects: list });
    const text = projectGroups()[0]?.textContent ?? '';
    expect(text).toContain('42.000');
    expect(text).toContain('6.000');
    expect(text).toContain('41.000,5');
  });

  it('un beneficio sin tipo se rotula «Sin tipo»', () => {
    show();
    expect(projectGroups()[1]?.textContent).toContain('Sin tipo');
  });

  it('filtra por tipo con chips que dicen cuál está activo', async () => {
    show();
    const all = chips().getByRole('button', { name: /Todos/ });
    expect(all.getAttribute('aria-pressed')).toBe('true');
    const ahorro = chips().getByRole('button', { name: /Ahorro de costos/ });
    expect(ahorro.getAttribute('aria-pressed')).toBe('false');
    await userEvent.click(ahorro);
    expect(ahorro.getAttribute('aria-pressed')).toBe('true');
    expect(all.getAttribute('aria-pressed')).toBe('false');

    const expected = benefitsByProject(projects, { ...opts(), benefitType: 'Ahorro de costos' });
    expect(projectGroups()).toHaveLength(expected.length);
    const text = region('Beneficios por proyecto').textContent ?? '';
    expect(text).toContain('Costo de cobranza');
    expect(text).toContain('Ahorro de soporte');
    expect(text).not.toContain('Horas manuales');
    expect(text).toContain('Promedio: 50 %');
    // El filtro sólo toca la tabla por proyecto: la de tipos sigue completa.
    expect(bodyRows('Beneficios por tipo')).toHaveLength(8);

    await userEvent.click(all);
    expect(region('Beneficios por proyecto').textContent).toContain('Horas manuales');
  });

  it('el chip de un tipo sin beneficios está desactivado y los demás muestran su conteo', () => {
    show();
    const empty = chips().getByRole('button', { name: /Prevención de pérdidas/ });
    expect((empty as HTMLButtonElement).disabled).toBe(true);
    expect(chips().getByRole('button', { name: /Ahorro de costos/ }).textContent).toContain('2');
    expect(chips().getByRole('button', { name: /Todos/ }).textContent).toContain('4');
  });

  it('el chip «Sin tipo» filtra a los beneficios sin tipo', async () => {
    show();
    await userEvent.click(chips().getByRole('button', { name: /Sin tipo/ }));
    expect(projectGroups()).toHaveLength(1);
    expect(projectGroups()[0]?.textContent).toContain('Sin clasificar');
  });

  it('si el tipo elegido deja de existir con otro corte o filtro, vuelve a «Todos»', async () => {
    const { rerender } = show();
    await userEvent.click(chips().getByRole('button', { name: /Sin tipo/ }));
    rerender(<MilestonesTab {...props({ projects: [projects[0] as PortfolioProject] })} />);
    expect(chips().getByRole('button', { name: /Todos/ }).getAttribute('aria-pressed')).toBe('true');
    expect(projectGroups()).toHaveLength(1);
  });

  it('el proyecto de una fila abre su pestaña', async () => {
    const openProject = vi.fn();
    show({ openProject });
    await userEvent.click(within(projectGroups()[1] as HTMLElement).getByRole('button', { name: /P-002/ }));
    expect(openProject).toHaveBeenCalledWith('P-002');
  });
});

describe('MilestonesTab: accesibilidad (AC10)', () => {
  it('axe sin violaciones con datos', async () => {
    const { container } = show();
    await expectNoViolations(container);
  });

  it('axe sin violaciones con la tabla del calendario abierta y un filtro de tipo', async () => {
    const { container } = show();
    await userEvent.click(screen.getByText('Ver el calendario como tabla'));
    await userEvent.click(screen.getByRole('button', { name: /Ahorro de costos/ }));
    await expectNoViolations(container);
  });

  it('axe sin violaciones con el corte movido y cerrados incluidos', async () => {
    const { container } = show({ cutoff: LATER, includeClosed: true });
    await expectNoViolations(container);
  });

  it('axe sin violaciones sin datos y sin fechas', async () => {
    const empty = show({ projects: [] });
    await expectNoViolations(empty.container);
    cleanup();
    const noDates = show({ projects: [projects[3] as PortfolioProject] });
    await expectNoViolations(noDates.container);
  });

  it('los elementos interactivos se alcanzan con teclado y en orden lógico', async () => {
    show();
    await userEvent.tab();
    const first = document.activeElement as HTMLElement;
    // El primero es la marca del primer proyecto del calendario; luego el resumen de la tabla.
    expect(first.getAttribute('aria-label')).toContain('P-001');
    await userEvent.tab();
    await userEvent.tab();
    expect(document.activeElement?.tagName).toBe('SUMMARY');
  });

  it('el calendario visual no deja nada enfocable oculto a lectores de pantalla', () => {
    const { container } = show();
    for (const hidden of container.querySelectorAll('[aria-hidden="true"]')) {
      expect(hidden.querySelector('button, a, input, select, [tabindex]')).toBeNull();
    }
  });
});
