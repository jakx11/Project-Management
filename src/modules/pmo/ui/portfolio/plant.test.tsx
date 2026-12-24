// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { PlantDigest } from '../../../../shared/plant/types';
import { expectNoViolations } from '../../../../renderer/test-utils';
import { summarize } from '../../portfolio/aggregate';
import { NO_FILTERS, type Filters } from '../../portfolio/aggregate-types';
import type { PortfolioProject } from '../../portfolio/model';
import { TODAY } from '../test-fixtures';
import { ProjectTable } from './PortfolioTabTable';
import { ProjectTab } from './ProjectTab';
import { loadResult, portfolioProject } from './test-fixtures';

// T609: la planta de cualquier persona en el Tablero y en su ficha de solo lectura (CA-17, CA-22).

afterEach(cleanup);
beforeAll(() => {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
});

const digest: PlantDigest = {
  plantName: 'Planta de ejemplo',
  modality: null,
  sections: null,
  opsRep: null,
  checklistPct: 12.5,
  done: 16,
  pending: 112,
  gatesReady: 2,
  nextStep: {
    n: 3,
    name: 'Crear el cronograma',
    approver: 'Sponsor Ejecutivo',
    gatePending: 3,
    gateTotal: 4,
  },
  keyDates: [
    {
      key: 'construccion',
      name: 'Inicio de construcción de la planta',
      date: '2026-11-01',
      stepsReady: false,
    },
    { key: 'cod', name: 'Fecha de COD', date: null, stepsReady: false },
  ],
  cod: null,
  answered: 9,
  steps: Array.from({ length: 12 }, (_, i) => ({
    n: i + 1,
    name: `Paso de ejemplo ${String(i + 1)}`,
    done: i < 2 ? 8 : 0,
    active: 10,
    gateReady: i < 2,
  })),
};

const plant = (patch: Partial<PortfolioProject> = {}) =>
  portfolioProject('P-007', {
    classification: {
      factors: {
        businessImpact: null,
        techComplexity: null,
        implementationComplexity: null,
        dependencies: null,
        operationalCriticality: null,
        areasInvolved: null,
        vendorCount: null,
        residualRisk: null,
      },
      techChecklist: null,
      techForced: false,
      anchors: { cyber: null, ot: null, regulatory: null, continuity: null },
    },
    general: { name: 'Planta Eólica de ejemplo', scheduleProgressPct: null, approvedBudgetUsd: null },
    plantDigest: digest,
    ...patch,
  });

const summaryOf = (projects: PortfolioProject[], filters: Filters = NO_FILTERS) =>
  summarize(projects, { cutoff: TODAY, filters, includeClosed: false });

const props = (projects: PortfolioProject[]) => ({
  summary: summaryOf(projects),
  projects,
  load: loadResult(projects),
  cutoff: TODAY,
  filters: NO_FILTERS,
  includeClosed: false,
  openProject: () => undefined,
  goTab: () => undefined,
});

describe('T609: agregados', () => {
  it('CA-22: avance del Checklist, sin contar como «sin clasificar» ni avisarlo', () => {
    const summary = summaryOf([plant()]);
    const row = summary.rows[0];
    expect(row?.isPlant).toBe(true);
    expect(row?.progressPct).toBe(12.5);
    expect(row?.health).toBe('Atención');
    expect(row?.unclassifiedReason).toBeNull();
    expect(row?.warnings.join(' ')).not.toMatch(/clasific/i);
    expect(summary.kpis.projects).toMatchObject({ total: 1, unclassified: 0, plants: 1 });
  });

  it('el filtro «Sin clasificar» no trae plantas; una ilegible sigue siendo planta', () => {
    expect(summaryOf([plant()], { ...NO_FILTERS, level: 'Sin clasificar' }).rows).toEqual([]);
    const broken = plant({ plantIssue: 'El Levantamiento no se pudo leer.' });
    delete broken.plantDigest;
    expect(summaryOf([broken]).rows[0]?.isPlant).toBe(true);
  });
});

describe('T609: tabla y ficha', () => {
  it('la tabla dice «Planta nueva» y la siguiente compuerta en el lugar del próximo PC', async () => {
    render(
      <main>
        <ProjectTable {...props([plant()])} />
      </main>,
    );
    const row = screen.getByRole('row', { name: /Planta Eólica/ });
    expect(within(row).getByText('Planta nueva')).toBeTruthy();
    expect(row.textContent).toContain('Compuerta paso 3');
    expect(row.textContent).toContain('Faltan 3 de 4');
    expect(row.textContent).not.toContain('Sin clasificar');
    await expectNoViolations();
  });

  it('CA-17: la ficha de solo lectura muestra avance, paso, compuertas y fechas clave', async () => {
    const projects = [plant()];
    render(
      <main>
        <ProjectTab {...props(projects)} projectKey="P-007" />
      </main>,
    );
    const levantamiento = screen.getByRole('region', { name: 'Levantamiento de la planta' });
    expect(levantamiento.textContent).toContain('12,5 %');
    expect(levantamiento.textContent).toContain('Del Levantamiento');
    expect(levantamiento.textContent).toContain('Paso 3 · Crear el cronograma');
    expect(levantamiento.textContent).toContain('2 de 12');
    const gates = screen.getByRole('region', { name: 'Compuertas de los 12 pasos' });
    expect(within(gates).getAllByRole('listitem')).toHaveLength(12);
    expect(within(gates).getAllByText('Lista')).toHaveLength(2);
    const dates = screen.getByRole('region', { name: 'Fechas clave' });
    expect(dates.textContent).toContain('1 nov 2026');
    expect(dates.textContent).toContain('Vencida');
    expect(screen.queryByRole('region', { name: /Nivel de gobierno/ })).toBeNull();
    expect(screen.queryByRole('region', { name: /Beneficios|Pruebas/ })).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    await expectNoViolations();
  });
});
