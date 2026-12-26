// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { NO_PLANT_FILTERS, plantsView, type PlantFilters } from '../../portfolio/plants';
import { CUT, sampleSet } from './plant-fixtures';
import { PlantSheets, PortfolioReading } from './PlantsTabPrint';

// T906: lo que solo sale en el PDF (CR-09, CR-11). Corte 2027-03-01.

afterEach(cleanup);

const view = (filters: Partial<PlantFilters> = {}) =>
  plantsView(sampleSet(), {
    cutoff: CUT,
    includeClosed: false,
    filters: { ...NO_PLANT_FILTERS, ...filters },
  });

const sheets = () => screen.getAllByRole('region', { name: /^Detalle de / });

describe('T906: detalle por planta', () => {
  it('CR-11: una sección por planta visible, con todo su contenido', () => {
    render(<PlantSheets view={view()} />);
    expect(sheets().map((s) => s.getAttribute('aria-label'))).toEqual([
      'Detalle de Solar de Ejemplo',
      'Detalle de Eólica de Ejemplo',
    ]);
    const solar = sheets()[0] as HTMLElement;
    for (const title of [
      'Pasos',
      'Fechas clave',
      'Puntos atrasados',
      'Siguientes puntos del paso actual',
      'Requerimientos por área',
      'Requerimientos de prioridad Alta por confirmar',
      'Tickets abiertos',
      'Personal',
      'Equipos',
      'Firmas',
    ]) {
      expect(within(solar).getByRole('heading', { level: 3, name: new RegExp(`^${title}`) })).toBeTruthy();
    }
    for (const text of [
      'PL-101',
      'Gerente Uno',
      '3 puntos atrasados',
      'Requerimiento de ejemplo',
      'Regla de ejemplo',
      'puertos',
      'Persona de ejemplo',
      'Switch',
      'Sponsor',
      'Pendiente',
      'Cuestionario',
    ]) {
      expect(solar.textContent).toContain(text);
    }
  });

  it('CR-09: el PDF incluye solo las plantas filtradas', () => {
    render(<PlantSheets view={view({ manager: 'Gerente Dos' })} />);
    expect(sheets().map((s) => s.getAttribute('aria-label'))).toEqual(['Detalle de Eólica de Ejemplo']);
  });

  it('la lectura del portafolio resume estatus, atrasos y puntos sin fecha', () => {
    render(<PortfolioReading view={view()} />);
    const items = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(items[0]).toBe('1 planta en rojo, 0 en ámbar y 1 en verde.');
    expect(items.join(' ')).toContain('puntos pendientes no tienen fecha compromiso');
  });
});
