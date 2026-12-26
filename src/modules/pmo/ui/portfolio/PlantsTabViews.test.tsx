// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { expectNoViolations } from '../../../../renderer/test-utils';
import { NO_PLANT_FILTERS, plantsView } from '../../portfolio/plants';
import { CUT, sampleSet, samplePlant } from './plant-fixtures';
import { Jump, PlantViews } from './PlantsTabViews';

// T905: mapa de pasos, fechas clave, atrasos, alertas y criterios (CR-05, CR-07, CR-08). Corte 2027-03-01.

afterEach(cleanup);
beforeAll(() => {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
});

const show = (projects = sampleSet()) =>
  render(
    <main>
      <PlantViews
        view={plantsView(projects, { cutoff: CUT, includeClosed: false, filters: NO_PLANT_FILTERS })}
        openProject={() => undefined}
      />
    </main>,
  );

const region = (name: string | RegExp) => screen.getByRole('region', { name });
const cellsOf = (name: string) =>
  [
    ...within(region('Mapa de pasos del Checklist'))
      .getByRole('row', { name: new RegExp(name) })
      .querySelectorAll('td'),
  ].map((td) => td.textContent);

describe('T905', () => {
  it('CR-07: el mapa marca atraso con ⚠ y porcentaje, lista con ✓, avance con su % y sin avance con –', async () => {
    const step = (id: string, mark: '☐' | '☑', due: string | null) => ({
      id,
      text: id,
      gate: false,
      mark,
      due,
      owner: 'x',
    });
    show([
      samplePlant('P-1', {
        name: 'Atrasada y lista',
        manager: 'G',
        ready: 1,
        points: [step('1.1', '☐', '2027-02-01'), step('1.2', '☐', null)],
      }),
      samplePlant('P-2', {
        name: 'Con avance',
        manager: 'G',
        points: [step('1.1', '☑', null), step('1.2', '☐', null), step('1.3', '☐', null)],
      }),
      samplePlant('P-3', { name: 'Lista', manager: 'G', ready: 2 }),
    ]);
    expect(cellsOf('Atrasada y lista')[0]).toBe('⚠ 0');
    expect(cellsOf('Con avance').slice(0, 2)).toEqual(['33', '–']);
    expect(cellsOf('Lista').slice(0, 3)).toEqual(['✓', '✓', '–']);
    await expectNoViolations();
  });

  it('CR-08: una fecha dentro de 30 días se resalta y entra en próximos hitos; una vacía dice «sin fecha»', () => {
    show();
    const dates = region('Fechas clave de construcción');
    const row = within(dates).getByRole('row', { name: /Eólica de Ejemplo/ });
    expect(row.querySelector('.plt-warn')?.textContent).toBe('21 mar 2027');
    expect(within(row).getAllByText('sin fecha').length).toBe(6);
    const upcoming = region('Próximos hitos (30 días)');
    expect(upcoming.textContent).toContain('21 mar 2027');
    expect(upcoming.textContent).toContain('20 d');
    expect(upcoming.textContent).not.toContain('15 feb 2027');
  });

  it('atrasados de mayor a menor, y alertas por planta con sus puntos sin fecha', () => {
    show();
    const late = region(/^Puntos atrasados \(3\)/);
    expect(within(late).getAllByRole('row')).toHaveLength(4);
    expect(late.textContent).toContain('Punto de ejemplo 1.1');
    expect(late.textContent).toContain('28 d');
    const alerts = region('Alertas por planta');
    const green = within(alerts).getByRole('row', { name: /Eólica/ });
    // Req. Alta, abiertos, incompletos, fechas sin recibir, firmas pendientes, sin fecha compromiso.
    expect([...green.querySelectorAll('td')].map((td) => td.textContent).slice(1)).toEqual([
      '1',
      '1',
      '1',
      '6',
      '1',
      '13',
    ]);
  });

  it('explica cómo se calcula', () => {
    show();
    const rules = region('Cómo se calcula');
    expect(rules.textContent).toContain('3 o más puntos atrasados');
    expect(rules.textContent).toContain('90 días o menos con avance menor a 70 %');
  });

  it('los atajos llevan a cada sección sin cambiar la ruta de la app', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    render(<Jump />);
    show();
    const before = window.location.hash;
    await userEvent.click(
      within(screen.getByRole('navigation', { name: 'Secciones del reporte' })).getByRole('button', {
        name: 'Mapa de pasos',
      }),
    );
    expect(scroll).toHaveBeenCalledOnce();
    expect(window.location.hash).toBe(before);
  });
});
