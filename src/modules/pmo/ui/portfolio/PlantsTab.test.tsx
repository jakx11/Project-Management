// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { expectNoViolations } from '../../../../renderer/test-utils';
import { summarize } from '../../portfolio/aggregate';
import { NO_FILTERS, type Filters } from '../../portfolio/aggregate-types';
import type { PortfolioProject } from '../../portfolio/model';
import type { PlantStatus } from '../../portfolio/plants';
import { CUT, sampleSet } from './plant-fixtures';
import { PlantsTab } from './PlantsTab';
import { loadResult, portfolioProject } from './test-fixtures';

// T904 y T905: la pestaña «Plantas» del Tablero (CR-01, CR-05 a CR-10).

afterEach(cleanup);
beforeAll(() => {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
});

interface Extra {
  filters?: Filters;
  plantFilters?: { type: string | null; status: PlantStatus | null };
  openProject?: (key: string) => void;
}

function show(projects: PortfolioProject[] = sampleSet(), extra: Extra = {}) {
  const filters = extra.filters ?? NO_FILTERS;
  return render(
    <main>
      <PlantsTab
        summary={summarize(projects, { cutoff: CUT, filters, includeClosed: false })}
        projects={projects}
        load={loadResult(projects)}
        cutoff={CUT}
        filters={filters}
        includeClosed={false}
        projectKey={null}
        openProject={extra.openProject ?? (() => undefined)}
        goTab={() => undefined}
        {...(extra.plantFilters === undefined ? {} : { plantFilters: extra.plantFilters })}
      />
    </main>,
  );
}

const region = (name: string | RegExp) => screen.getByRole('region', { name });
const kpis = () => screen.getByRole('list', { name: 'Indicadores de las plantas' });

describe('T904: cifras, estatus y atención', () => {
  it('CR-01: muestra las plantas publicadas y no los proyectos; la ilegible, con su aviso', async () => {
    show();
    const table = within(region('Estatus por planta')).getByRole('table');
    expect(within(table).getByRole('button', { name: 'Solar de Ejemplo' })).toBeTruthy();
    expect(within(table).getByRole('button', { name: 'Eólica de Ejemplo' })).toBeTruthy();
    expect(screen.queryByText('Proyecto normal')).toBeNull();
    const bad = region('Plantas que no se pudieron leer');
    expect(bad.textContent).toContain('Planta Ilegible');
    expect(bad.textContent).toContain('El Levantamiento no se pudo leer.');
    await expectNoViolations();
  });

  it('CR-01: sin ninguna planta lo dice', () => {
    show([portfolioProject('P-104')]);
    expect(screen.getByText(/No hay plantas publicadas en la carpeta del equipo/)).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('si la única planta es ilegible, no culpa a los filtros', () => {
    show(sampleSet().slice(2, 3));
    expect(region('Plantas que no se pudieron leer')).toBeTruthy();
    expect(screen.queryByText('Ninguna planta cumple los filtros.')).toBeNull();
  });

  it('CR-05 y CR-06: las cifras son la suma de las plantas visibles', () => {
    show();
    const items = within(kpis())
      .getAllByRole('listitem')
      .map((li) => li.textContent);
    expect(items).toHaveLength(6);
    expect(items[0]).toContain('2');
    expect(items[0]).toContain('150 MW');
    expect(items[1]).toContain('1 rojo · 0 ámbar · 1 verde');
    expect(items[2]).toContain('12 de 24 compuertas');
    expect(items[3]).toContain('3');
    expect(items[3]).toContain('pendientes sin fecha');
    expect(items[4]).toContain('2');
    expect(items[5]).toContain('2 incompletos');
  });

  it('estatus con texto, motivo y COD; «requieren atención» solo rojas y ámbar', () => {
    show();
    const status = region('Estatus por planta');
    const green = within(status).getByRole('row', { name: /Eólica de Ejemplo/ });
    expect(green.textContent).toContain('Verde');
    expect(green.textContent).toContain('21 mar 2027');
    expect(green.textContent).toContain('en 20 d');
    const attention = region('Requieren atención');
    expect(attention.textContent).toContain('Solar de Ejemplo');
    expect(attention.textContent).toContain('3 puntos atrasados');
    expect(attention.textContent).toContain('Paso 1 · Paso de ejemplo 1');
    expect(attention.textContent).not.toContain('Eólica de Ejemplo');
  });

  it('CR-09: filtra por gerente, tipo y estatus; un filtro de nivel o salud no quita plantas', () => {
    const names = () =>
      within(region('Estatus por planta'))
        .queryAllByRole('button', { name: /de Ejemplo$/ })
        .map((b) => b.textContent);
    show(sampleSet(), { filters: { ...NO_FILTERS, level: 'Simple', health: 'Saludable' } });
    expect(names()).toEqual(['Solar de Ejemplo', 'Eólica de Ejemplo']);
    cleanup();
    show(sampleSet(), { filters: { ...NO_FILTERS, manager: 'Gerente Dos' } });
    expect(names()).toEqual(['Eólica de Ejemplo']);
    cleanup();
    show(sampleSet(), { plantFilters: { type: 'BESS', status: null } });
    expect(names()).toEqual(['Solar de Ejemplo']);
    cleanup();
    show(sampleSet(), { plantFilters: { type: 'BESS', status: 'Verde' } });
    expect(screen.getByText('Ninguna planta cumple los filtros.')).toBeTruthy();
  });

  it('CR-10: elegir una planta abre su ficha', async () => {
    const open = vi.fn();
    show(sampleSet(), { openProject: open });
    await userEvent.click(
      within(region('Estatus por planta')).getByRole('button', { name: 'Solar de Ejemplo' }),
    );
    expect(open).toHaveBeenCalledWith('P-101');
    open.mockClear();
    const inAttention = within(region('Requieren atención')).getByRole('button', {
      name: 'Solar de Ejemplo',
    });
    inAttention.focus();
    await userEvent.keyboard('{Enter}');
    expect(open).toHaveBeenCalledWith('P-101');
  });
});
