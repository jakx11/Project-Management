// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoViolations } from '../../../../renderer/test-utils';
import { NO_FILTERS, type Filters } from '../../portfolio/aggregate-types';
import { riskMatrix, summarize } from '../../portfolio/aggregate';
import type { PortfolioProject } from '../../portfolio/model';
import type { RaidRecord } from '../../model';
import { RisksTab } from './RisksTab';
import type { TabProps } from './tab-types';
import { loadResult, portfolioProject } from './test-fixtures';

// T121: pestaña Riesgos del Tablero (boceto aprobado 2026-12-06; AC5, AC10): matriz 5×5 de probabilidad por impacto,
// filtros de estado y nivel, detalle del riesgo y tabla del RAID.

afterEach(cleanup);

const CUTOFF = '2026-12-06';

const raid = (itemId: string, patch: Partial<RaidRecord> = {}): RaidRecord => ({
  itemId,
  type: 'Riesgo',
  description: `Descripción ${itemId}`,
  probability: 2,
  impact: 2,
  affectedAnchor: null,
  owner: 'Laura Quintero',
  mitigation: `Mitigación ${itemId}`,
  triggerEvent: `Disparador ${itemId}`,
  contingency: `Contingencia ${itemId}`,
  reviewDate: '2026-12-20',
  status: 'Abierto',
  ...patch,
});

const projects: PortfolioProject[] = [
  portfolioProject('P-001', {
    general: { name: 'Facturación' },
    raid: [
      // Alto vigente: P5 × I4 = 20.
      raid('R-01', { probability: 5, impact: 4, reviewDate: '2026-12-12' }),
      // Alto en mitigación, con la revisión vencida.
      raid('R-02', { probability: 3, impact: 5, status: 'En mitigación', reviewDate: '2026-11-28' }),
      // Medio.
      raid('R-03', { probability: 3, impact: 3 }),
      // Bajo y cerrado.
      raid('R-04', { probability: 2, impact: 2, status: 'Cerrado', reviewDate: '2026-11-01' }),
      // Sin probabilidad ni impacto, Alto por el ancla afectada.
      raid('R-05', { probability: null, impact: null, affectedAnchor: 'cyber' }),
      // Medio materializado.
      raid('R-06', { type: 'Incidencia', probability: 4, impact: 2, status: 'Materializado' }),
    ],
  }),
  portfolioProject('P-002', {
    general: { name: 'Portal' },
    raid: [
      raid('R-07', { type: 'Supuesto', probability: 2, impact: 3 }),
      // Sin probabilidad, impacto ni ancla: no tiene nivel.
      raid('R-08', { probability: null, impact: null, description: 'Dato pendiente' }),
    ],
  }),
  portfolioProject('P-003', {
    general: { name: 'Archivo viejo', status: 'Cerrado' },
    raid: [raid('R-09', { probability: 5, impact: 5 })],
  }),
];

function props(
  over: Partial<TabProps> & { cutoff?: string; filters?: Filters; includeClosed?: boolean } = {},
): TabProps {
  const cutoff = over.cutoff ?? CUTOFF;
  const filters = over.filters ?? NO_FILTERS;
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

const show = (over: Parameters<typeof props>[0] = {}) => render(<RisksTab {...props(over)} />);

const region = (name: string) => screen.getByRole('region', { name });
const cell = (p: number, i: number) =>
  screen.getByRole('button', { name: new RegExp(`^Probabilidad ${String(p)}, impacto ${String(i)}:`) });
const tableIds = () =>
  within(region('Riesgos y otros elementos del RAID'))
    .getAllByRole('row')
    .slice(1)
    .map((r) => /R-\d{2}/.exec(r.textContent ?? '')?.[0]);
const chip = (name: RegExp | string) =>
  screen.getByRole('button', { name: typeof name === 'string' ? new RegExp(`^${name}`) : name });
const detail = () => region('Detalle del riesgo');

describe('RisksTab: AC5, riesgo Alto vigente en matriz, detalle y tabla', () => {
  it('muestra el riesgo Alto en la celda P5 × I4, en el detalle y en la tabla', () => {
    show();
    expect(cell(5, 4).getAttribute('aria-label')).toBe('Probabilidad 5, impacto 4: 1 riesgo, nivel Alto');
    expect(cell(5, 4).textContent).toContain('Alto');
    expect(within(detail()).getByText('R-01')).toBeTruthy();
    expect(within(detail()).getByText('Descripción R-01')).toBeTruthy();
    expect(tableIds()).toContain('R-01');
  });

  it('la tabla va por puntaje, de mayor a menor, y los vigentes no incluyen los cerrados', () => {
    show();
    // R-01 20, R-02 15, R-06 8, R-03 9, R-07 6, y los sin puntaje al final.
    expect(tableIds()).toEqual(['R-01', 'R-02', 'R-03', 'R-06', 'R-07', 'R-05', 'R-08']);
  });

  it('las celdas coinciden con riskMatrix del agregado (cuenta, puntaje y zona)', () => {
    const p = props();
    render(<RisksTab {...p} />);
    const m = riskMatrix(p.projects, { cutoff: p.cutoff, filters: p.filters, includeClosed: false });
    expect(m.cells).toHaveLength(25);
    for (const c of m.cells) {
      const word = c.count === 1 ? 'riesgo' : 'riesgos';
      expect(cell(c.probability, c.impact).getAttribute('aria-label')).toBe(
        `Probabilidad ${String(c.probability)}, impacto ${String(c.impact)}: ${String(c.count)} ${word}, nivel ${c.zone}`,
      );
      expect(cell(c.probability, c.impact).textContent).toContain(String(c.score));
    }
  });

  it('cada celda dice su zona con texto además del color, y la leyenda sale de las zonas del dominio', () => {
    show();
    expect(cell(1, 1).textContent).toContain('Bajo');
    expect(cell(3, 3).textContent).toContain('Medio');
    expect(cell(5, 5).textContent).toContain('Alto');
    const legend = screen.getByRole('list', { name: 'Zonas de la matriz' });
    expect(legend.textContent).toContain('Alto');
    expect(legend.textContent).toContain('puntaje 15 o más');
    expect(legend.textContent).toContain('Medio');
    expect(legend.textContent).toContain('de 7 a 14');
    expect(legend.textContent).toContain('Bajo');
    expect(legend.textContent).toContain('menos de 7');
    expect(screen.getByText(/El número pequeño es el puntaje de la celda/)).toBeTruthy();
  });

  it('rotula los ejes de probabilidad e impacto', () => {
    show();
    const panel = region('Matriz de probabilidad e impacto');
    expect(within(panel).getByText('Probabilidad')).toBeTruthy();
    expect(within(panel).getByText('Impacto')).toBeTruthy();
  });
});

describe('RisksTab: riesgos fuera de la matriz', () => {
  it('lista los que no tienen probabilidad o impacto, cuenta en el total y no cae en ninguna celda', () => {
    show();
    const note = screen.getByText(/Fuera de la matriz/);
    expect(note.textContent).toContain('R-05 (Alto por ancla)');
    expect(note.textContent).toContain('R-08 (sin nivel)');
    // 7 vigentes: 5 en celdas y 2 fuera.
    expect(within(region('Matriz de probabilidad e impacto')).getByText('7 riesgos')).toBeTruthy();
    const inCells = screen
      .getAllByRole('button', { name: /^Probabilidad \d, impacto \d:/ })
      .map((b) => Number(/: (\d+) riesgo/.exec(b.getAttribute('aria-label') ?? '')?.[1]))
      .reduce((a, b) => a + b, 0);
    expect(inCells).toBe(5);
  });

  it('el ancla afectada se nombra en la descripción y el puntaje queda en guion', () => {
    show();
    const row = within(region('Riesgos y otros elementos del RAID'))
      .getAllByRole('row')
      .find((r) => r.textContent?.includes('R-05')) as HTMLElement;
    expect(row.textContent).toContain('Ancla afectada: Ciberseguridad');
    expect(within(row).getByText('Alto')).toBeTruthy();
  });

  it('un elemento sin nivel muestra «Sin nivel» en texto', () => {
    show();
    const row = within(region('Riesgos y otros elementos del RAID'))
      .getAllByRole('row')
      .find((r) => r.textContent?.includes('R-08')) as HTMLElement;
    expect(row.textContent).toContain('Sin nivel');
  });

  it('sin elementos fuera de la matriz no hay nota', () => {
    show({ projects: [projects[2] as PortfolioProject], includeClosed: true });
    expect(screen.queryByText(/Fuera de la matriz/)).toBeNull();
  });
});

describe('RisksTab: filtros de estado y de nivel', () => {
  it('Vigentes es el estado inicial y los chips traen su contador', () => {
    show();
    expect(chip('Vigentes').getAttribute('aria-pressed')).toBe('true');
    expect(chip('Vigentes').textContent).toContain('7');
    expect(chip('Cerrados').textContent).toContain('1');
    expect(chip('Cerrados').getAttribute('aria-pressed')).toBe('false');
    expect(chip('Todos 8').getAttribute('aria-pressed')).toBe('false');
  });

  it('Cerrados cambia la matriz y la tabla', async () => {
    const user = userEvent.setup();
    show();
    await user.click(chip('Cerrados'));
    expect(chip('Cerrados').getAttribute('aria-pressed')).toBe('true');
    expect(tableIds()).toEqual(['R-04']);
    expect(cell(2, 2).getAttribute('aria-label')).toContain('1 riesgo');
    expect(cell(5, 4).getAttribute('aria-label')).toContain('0 riesgos');
    expect(within(region('Matriz de probabilidad e impacto')).getByText('1 riesgo')).toBeTruthy();
  });

  it('Todos junta vigentes y cerrados', async () => {
    const user = userEvent.setup();
    show();
    await user.click(chip('Todos 8'));
    expect(tableIds()).toHaveLength(8);
    expect(tableIds()).toContain('R-04');
  });

  it('el filtro de nivel deja solo ese nivel en matriz y tabla, y Todos lo quita', async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'Alto' }));
    expect(screen.getByRole('button', { name: 'Alto' }).getAttribute('aria-pressed')).toBe('true');
    expect(tableIds()).toEqual(['R-01', 'R-02', 'R-05']);
    expect(cell(3, 3).getAttribute('aria-label')).toContain('0 riesgos');
    await user.click(screen.getByRole('button', { name: 'Bajo' }));
    expect(tableIds()).toEqual(['R-07']);
    await user.click(screen.getByRole('button', { name: 'Medio' }));
    expect(tableIds()).toEqual(['R-03', 'R-06']);
    await user.click(screen.getByRole('button', { name: 'Todos' }));
    expect(tableIds()).toHaveLength(7);
  });

  it('los contadores de estado no dependen del nivel elegido', async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'Alto' }));
    expect(chip('Vigentes').textContent).toContain('7');
  });

  it('respeta los filtros del Tablero y «Incluir cerrados» (el proyecto cerrado entra solo con él)', () => {
    show({ includeClosed: true });
    expect(tableIds()).toContain('R-09');
    cleanup();
    show({ filters: { ...NO_FILTERS, file: 'otro.xlsx' } });
    expect(screen.getByText(/No hay riesgos ni otros elementos del RAID/)).toBeTruthy();
  });
});

describe('RisksTab: selección de celda', () => {
  it('un clic filtra la tabla a esa celda y «Ver todos» la quita', async () => {
    const user = userEvent.setup();
    show();
    await user.click(cell(3, 3));
    expect(cell(3, 3).getAttribute('aria-pressed')).toBe('true');
    expect(tableIds()).toEqual(['R-03']);
    expect(within(region('Riesgos y otros elementos del RAID')).getByText(/Celda P3 × I3/)).toBeTruthy();
    expect(within(detail()).getByText('R-03')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Ver todos' }));
    expect(tableIds()).toHaveLength(7);
    expect(cell(3, 3).getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByRole('button', { name: 'Ver todos' })).toBeNull();
  });

  it('un segundo clic en la misma celda la suelta', async () => {
    const user = userEvent.setup();
    show();
    await user.click(cell(3, 3));
    await user.click(cell(3, 3));
    expect(tableIds()).toHaveLength(7);
  });

  it('una celda vacía deja la tabla sin filas con un mensaje claro y el detalle sin riesgo', async () => {
    const user = userEvent.setup();
    show();
    await user.click(cell(1, 5));
    expect(screen.getByText('Ningún elemento cumple los filtros.')).toBeTruthy();
    expect(within(detail()).getByText(/No hay un riesgo para mostrar/)).toBeTruthy();
  });

  it('con el teclado: una sola parada de tabulación, flechas mueven el foco y Enter selecciona', async () => {
    const user = userEvent.setup();
    show();
    const buttons = screen.getAllByRole('button', { name: /^Probabilidad \d, impacto \d:/ });
    expect(buttons.filter((b) => b.tabIndex === 0)).toHaveLength(1);
    // La celda inicial es la de más puntaje con riesgos: P5 × I4.
    expect(cell(5, 4).tabIndex).toBe(0);
    cell(5, 4).focus();
    await user.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(cell(4, 4));
    expect(cell(4, 4).tabIndex).toBe(0);
    expect(cell(5, 4).tabIndex).toBe(-1);
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(cell(4, 3));
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(document.activeElement).toBe(cell(4, 5));
    await user.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(cell(4, 5));
    await user.keyboard('{End}');
    expect(document.activeElement).toBe(cell(5, 5));
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(cell(5, 5));
    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(cell(1, 5));
    await user.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(cell(1, 5));
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(document.activeElement).toBe(cell(1, 1));
    await user.keyboard('{ArrowRight}{ArrowRight}');
    await user.keyboard('{Enter}');
    expect(cell(3, 1).getAttribute('aria-pressed')).toBe('true');
    // Otra tecla no mueve el foco.
    await user.keyboard('a');
    expect(document.activeElement).toBe(cell(3, 1));
  });

  it('sin riesgos en la matriz la parada de tabulación queda en la primera celda', () => {
    show({
      projects: [portfolioProject('P-009', { raid: [raid('R-90', { probability: null, impact: null })] })],
    });
    expect(cell(1, 5).tabIndex).toBe(0);
  });

  it('con una celda elegida la parada de tabulación es esa celda', async () => {
    const user = userEvent.setup();
    show();
    await user.click(cell(3, 3));
    expect(cell(3, 3).tabIndex).toBe(0);
    expect(cell(5, 4).tabIndex).toBe(-1);
  });
});

describe('RisksTab: detalle del riesgo', () => {
  it('muestra id, proyecto, nivel, descripción, mitigación, disparador, contingencia, escalamiento y responsable', () => {
    show();
    const d = detail();
    expect(within(d).getByText('R-01')).toBeTruthy();
    expect(within(d).getByRole('button', { name: /^P-001, Facturación/ })).toBeTruthy();
    expect(within(d).getByText('Nivel Alto')).toBeTruthy();
    expect(within(d).getByText('Descripción R-01')).toBeTruthy();
    expect(within(d).getByText('Mitigación R-01')).toBeTruthy();
    expect(within(d).getByText('Disparador R-01')).toBeTruthy();
    expect(within(d).getByText('Contingencia R-01')).toBeTruthy();
    expect(d.textContent).toContain('Escalamiento:');
    expect(d.textContent).toContain('Patrocinador de inmediato');
    expect(d.textContent).toContain('Responsable: Laura Quintero');
    expect(d.textContent).toContain('Estado: Abierto');
  });

  it('el escalamiento sigue al nivel (Medio y Bajo)', async () => {
    const user = userEvent.setup();
    show();
    await user.click(cell(3, 3));
    expect(detail().textContent).toContain('Nivel Medio');
    expect(detail().textContent).toContain('Se informa al Patrocinador');
    await user.click(screen.getByRole('button', { name: 'Ver todos' }));
    await user.click(screen.getByRole('button', { name: 'R-07' }));
    expect(detail().textContent).toContain('Nivel Bajo');
    expect(detail().textContent).toContain('Lo gestiona el Gerente de proyecto');
  });

  it('un elemento sin nivel no muestra escalamiento y los datos que faltan dicen «Sin dato»', async () => {
    const user = userEvent.setup();
    const sparse = portfolioProject('P-050', {
      raid: [
        raid('R-80', {
          probability: null,
          impact: null,
          description: null,
          owner: null,
          mitigation: null,
          triggerEvent: null,
          contingency: null,
          status: null,
        }),
      ],
    });
    show({ projects: [sparse] });
    expect(detail().textContent).not.toContain('Escalamiento');
    expect(detail().textContent).not.toContain('Nivel ');
    expect(within(detail()).getAllByText('Sin dato').length).toBeGreaterThanOrEqual(3);
    expect(detail().textContent).toContain('Estado: Abierto');
    void user;
  });

  it('un elemento sin ID se muestra como «Sin ID»', () => {
    const noId = portfolioProject('P-051', { raid: [raid('x', { itemId: null })] });
    show({ projects: [noId] });
    expect(within(detail()).getByText('Sin ID')).toBeTruthy();
  });

  it('el proyecto del detalle abre la pestaña Proyecto', async () => {
    const user = userEvent.setup();
    const openProject = vi.fn();
    show({ openProject });
    await user.click(within(detail()).getByRole('button', { name: /^P-001/ }));
    expect(openProject).toHaveBeenCalledWith('P-001');
  });

  it('si el proyecto no está en summary.rows muestra su nombre sin marca', () => {
    const p = props();
    render(<RisksTab {...p} summary={{ ...p.summary, rows: [] }} />);
    expect(within(detail()).getByText('Facturación')).toBeTruthy();
    expect(within(detail()).queryByRole('button')).toBeNull();
  });
});

describe('RisksTab: tabla del RAID', () => {
  it('cada fila trae nivel con texto y glifo, estado con texto y glifo, responsable y revisión', () => {
    show();
    const rows = within(region('Riesgos y otros elementos del RAID')).getAllByRole('row');
    const r1 = rows.find((r) => r.textContent?.includes('R-01')) as HTMLElement;
    expect(r1.textContent).toContain('20');
    expect(r1.textContent).toContain('5 × 4');
    expect(r1.textContent).toContain('Riesgo');
    expect(within(r1).getByText('Alto').closest('.pill')?.querySelector('svg')).toBeTruthy();
    expect(within(r1).getByText('Abierto').closest('.pill')?.querySelector('svg')).toBeTruthy();
    expect(r1.textContent).toContain('Laura Quintero');
    expect(r1.textContent).toContain('12 dic');
    const r6 = rows.find((r) => r.textContent?.includes('R-06')) as HTMLElement;
    expect(within(r6).getByText('Materializado').closest('.pill')?.querySelector('svg')).toBeTruthy();
    expect(r6.textContent).toContain('Incidencia');
  });

  it('el estado Cerrado y En mitigación también llevan texto y glifo', async () => {
    const user = userEvent.setup();
    show();
    expect(
      within(region('Riesgos y otros elementos del RAID'))
        .getByText('En mitigación')
        .closest('.pill')
        ?.querySelector('svg'),
    ).toBeTruthy();
    await user.click(chip('Cerrados'));
    expect(
      within(region('Riesgos y otros elementos del RAID'))
        .getByText('Cerrado')
        .closest('.pill')
        ?.querySelector('svg'),
    ).toBeTruthy();
  });

  it('la revisión vencida se marca con texto; la vigente y la cerrada no', async () => {
    const user = userEvent.setup();
    show();
    const rows = within(region('Riesgos y otros elementos del RAID')).getAllByRole('row');
    const r2 = rows.find((r) => r.textContent?.includes('R-02')) as HTMLElement;
    expect(within(r2).getByText('vencida')).toBeTruthy();
    expect(r2.textContent).toContain('28 nov');
    const r1 = rows.find((r) => r.textContent?.includes('R-01')) as HTMLElement;
    expect(within(r1).queryByText('vencida')).toBeNull();
    await user.click(chip('Cerrados'));
    expect(screen.queryByText('vencida')).toBeNull();
  });

  it('una revisión sin fecha queda en guion', () => {
    const p = portfolioProject('P-052', { raid: [raid('R-70', { reviewDate: null })] });
    show({ projects: [p] });
    expect(
      within(region('Riesgos y otros elementos del RAID')).getAllByRole('row')[1]?.textContent,
    ).toContain('—');
  });

  it('elegir un riesgo con su ID (clic y teclado) lo muestra en el detalle', async () => {
    const user = userEvent.setup();
    show();
    expect(screen.getByRole('button', { name: 'R-01' }).getAttribute('aria-pressed')).toBe('true');
    await user.click(screen.getByRole('button', { name: 'R-02' }));
    expect(within(detail()).getByText('Descripción R-02')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'R-02' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'R-01' }).getAttribute('aria-pressed')).toBe('false');
    screen.getByRole('button', { name: 'R-03' }).focus();
    await user.keyboard('{Enter}');
    expect(within(detail()).getByText('Descripción R-03')).toBeTruthy();
  });

  it('un clic en la fila también elige el riesgo', async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByText('Descripción R-06'));
    expect(within(detail()).getByText('Descripción R-06')).toBeTruthy();
  });

  it('si el riesgo elegido sale del filtro, el detalle pasa al primero de la lista', async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'R-03' }));
    await user.click(screen.getByRole('button', { name: 'Alto' }));
    expect(within(detail()).getByText('Descripción R-01')).toBeTruthy();
  });

  it('el clic en el proyecto de una fila llama a openProject con su clave', async () => {
    const user = userEvent.setup();
    const openProject = vi.fn();
    show({ openProject });
    const row = within(region('Riesgos y otros elementos del RAID'))
      .getAllByRole('row')
      .find((r) => r.textContent?.includes('R-07')) as HTMLElement;
    await user.click(within(row).getByRole('button', { name: /^P-002/ }));
    expect(openProject).toHaveBeenCalledWith('P-002');
  });

  it('elementos sin ID siguen siendo elegibles de forma independiente', async () => {
    const user = userEvent.setup();
    const p = portfolioProject('P-053', {
      raid: [
        raid('a', { itemId: null, description: 'Uno', probability: 5, impact: 5 }),
        raid('b', { itemId: null, description: 'Dos', probability: 1, impact: 1 }),
      ],
    });
    show({ projects: [p] });
    const buttons = screen.getAllByRole('button', { name: 'Sin ID' });
    expect(buttons).toHaveLength(2);
    await user.click(buttons[1] as HTMLElement);
    expect(within(detail()).getByText('Dos')).toBeTruthy();
  });
});

describe('RisksTab: vacíos', () => {
  it('sin ningún elemento del RAID dice que no hay y no pinta la matriz', () => {
    show({ projects: [portfolioProject('P-060')] });
    expect(
      screen.getByRole('heading', { level: 2, name: 'Riesgos y otros elementos del RAID' }),
    ).toBeTruthy();
    expect(screen.getByText(/No hay riesgos ni otros elementos del RAID/)).toBeTruthy();
    expect(screen.queryByRole('group', { name: /Matriz de 5 por 5/ })).toBeNull();
  });

  it('sin proyectos visibles también', () => {
    show({ projects: [] });
    expect(screen.getByText(/No hay riesgos ni otros elementos del RAID/)).toBeTruthy();
  });

  it('con filtros sin resultados deja la matriz, vacía la tabla y el detalle y lo dice', async () => {
    const user = userEvent.setup();
    const onlyLow = portfolioProject('P-061', { raid: [raid('R-60', { probability: 1, impact: 1 })] });
    show({ projects: [onlyLow] });
    await user.click(screen.getByRole('button', { name: 'Alto' }));
    expect(screen.getByText('Ningún elemento cumple los filtros.')).toBeTruthy();
    expect(within(detail()).getByText(/No hay un riesgo para mostrar/)).toBeTruthy();
    expect(within(region('Matriz de probabilidad e impacto')).getByText('0 riesgos')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });
});

describe('RisksTab: estructura y accesibilidad (AC10)', () => {
  it('empieza en h2 y no trae h1; los chips son grupos con nombre', () => {
    show();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Matriz de probabilidad e impacto',
      'Detalle del riesgo',
      'Riesgos y otros elementos del RAID',
    ]);
    expect(screen.getByRole('group', { name: 'Estado del riesgo' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Nivel del riesgo' })).toBeTruthy();
  });

  it('el orden de foco es lógico: chips, matriz, detalle y tabla', async () => {
    const user = userEvent.setup();
    show();
    const order: string[] = [];
    for (let n = 0; n < 7; n++) {
      await user.tab();
      order.push((document.activeElement as HTMLElement).textContent ?? '');
    }
    expect(order[0]).toMatch(/^Vigentes/);
    expect(order[3]).toBe('Todos');
    expect(order[6]).toBe('Bajo');
    // Tras los siete chips (3 de estado + 4 de nivel) va la matriz (una parada) y luego el detalle.
    await user.tab();
    expect(document.activeElement?.getAttribute('aria-label')).toMatch(/^Probabilidad 5, impacto 4/);
    await user.tab();
    expect((document.activeElement as HTMLElement).textContent).toContain('P-001');
    await user.tab();
    expect((document.activeElement as HTMLElement).textContent).toBe('R-01');
  });

  it('axe: sin violaciones con datos', async () => {
    const { container } = show();
    await expectNoViolations(container);
  });

  it('axe: con una celda elegida, filtro Cerrados y proyectos cerrados incluidos', async () => {
    const user = userEvent.setup();
    const { container } = show({ includeClosed: true });
    await user.click(cell(3, 3));
    await expectNoViolations(container);
    await user.click(chip(/^Todos \d/));
    await user.click(screen.getByRole('button', { name: 'Ver todos' }));
    await expectNoViolations(container);
    await user.click(chip('Cerrados'));
    await expectNoViolations(container);
  });

  it('axe: vacíos', async () => {
    const user = userEvent.setup();
    const a = show({ projects: [portfolioProject('P-070')] });
    await expectNoViolations(a.container);
    cleanup();
    const b = show();
    await user.click(cell(1, 5));
    await expectNoViolations(b.container);
  });
});
