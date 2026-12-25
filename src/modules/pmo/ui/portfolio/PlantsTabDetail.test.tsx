// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { summarize } from '../../portfolio/aggregate';
import { NO_FILTERS } from '../../portfolio/aggregate-types';
import { detailSet } from './plant-detail-fixtures';
import { PlantsTab } from './PlantsTab';
import { loadResult } from './test-fixtures';

// Celda a celda: lo que la pestaña «Plantas» y su PDF muestran (CR-05 a CR-11). Corte 2027-03-01.

afterEach(cleanup);

const CUT = '2027-03-01';

const projects = detailSet();
const tabAt = (cutoff: string, openProject: (key: string) => void = () => undefined) => (
  <PlantsTab
    summary={summarize(projects, { cutoff, filters: NO_FILTERS, includeClosed: true })}
    projects={projects}
    load={loadResult(projects)}
    cutoff={cutoff}
    filters={NO_FILTERS}
    includeClosed
    projectKey={null}
    openProject={openProject}
    goTab={() => undefined}
  />
);
const show = (openProject?: (key: string) => void) => render(tabAt(CUT, openProject));

const region = (name: string | RegExp) => screen.getByRole('region', { name });
const table = (scope: HTMLElement, name: string | RegExp) => within(scope).getByRole('table', { name });
/** Las filas del cuerpo, cada una como la lista de textos de sus celdas. */
const body = (t: HTMLElement) =>
  [...t.querySelectorAll('tbody tr')].map((tr) => [...tr.children].map((c) => c.textContent));
const rowsIn = (name: string, title: string | RegExp = name) => body(table(region(name), title));

describe('pestaña «Plantas»: contenido', () => {
  it('CR-06: cada cifra con su valor', () => {
    show();
    const list = screen.getByRole('list', { name: 'Indicadores de las plantas' });
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((li) => [...li.children].map((c) => c.textContent)),
    ).toEqual([
      ['Plantas', '2', '20,5 MW · 1 sin dato de MW'],
      ['Estatus', '1/0/1', '1 rojo · 0 ámbar · 1 verde'],
      ['Avance promedio del Checklist', '35,4 %', '13 de 24 compuertas'],
      ['Puntos atrasados', '3', '5 pendientes sin fecha'],
      ['Requerimientos Alta', '3', 'de prioridad Alta por confirmar'],
      ['Tickets abiertos', '5', '2 incompletos'],
    ]);
  });

  it('al mover el corte con las mismas plantas, recalcula', () => {
    const { rerender } = show();
    rerender(tabAt('2027-01-01'));
    expect(screen.getByRole('region', { name: 'Puntos atrasados (0)' })).toBeTruthy();
  });

  it('CR-05: el estatus, la atención y las alertas por planta', () => {
    show();
    expect(rowsIn('Estatus por planta')).toEqual([
      [
        'Rojo',
        'AlfaPL-A · Solar + BESS · 20,5 MW',
        'Gerente Uno',
        '2 · Paso 2',
        '37,5 %',
        '1/12',
        '3',
        '1',
        '2',
        '30 abr 2027en 60 d',
      ],
      [
        'Verde',
        'BetaP-2 · Cerrada',
        'Gerente Dos',
        'Las 12 listas',
        '33,3 %',
        '12/12',
        '0',
        '4',
        '1',
        'sin fecha',
      ],
    ]);
    expect(rowsIn('Requieren atención')[0]?.[3]).toBe(
      '2 req. Alta · 1 ticket incompleto · 1 punto sin fecha',
    );
    expect(rowsIn('Alertas por planta')).toEqual([
      ['Alfa', '2', '4', '1', '0', '1', '1'],
      ['Beta', '1', '1', '1', '2', '0', '4'],
    ]);
  });

  it('CR-07: el mapa muestra el porcentaje del paso atrasado y el color de cada celda', () => {
    show();
    const first = table(region('Mapa de pasos del Checklist'), /Mapa/).querySelector('tbody tr');
    const cells = [...(first?.children ?? [])];
    expect(cells.slice(1, 6).map((c) => [c.textContent, c.className])).toEqual([
      ['✓', 'plt-c ready'],
      ['⚠ 25', 'plt-c late'],
      ['⚠ 0', 'plt-c late'],
      ['50', 'plt-c partial'],
      ['–', 'plt-c none'],
    ]);
  });

  it('CR-08: hitos con su planta, atrasados con responsable y atajos a las secciones', () => {
    show();
    expect(rowsIn('Próximos hitos (30 días)')).toEqual([
      ['11 mar 2027', '10 d', 'Alfa', 'Enlace de internet'],
    ]);
    expect(rowsIn('Puntos atrasados (3)', 'Puntos atrasados').map((r) => r[3])).toEqual([
      'Responsable 3.1',
      'Responsable 2.2',
      'Responsable 2.3',
    ]);
    expect(screen.getByRole('navigation', { name: 'Secciones del reporte' })).toBeTruthy();
  });

  it('CR-10: la ficha se abre también desde el mapa y las fechas clave', async () => {
    const open = vi.fn();
    show(open);
    for (const name of ['Mapa de pasos del Checklist', 'Fechas clave de construcción']) {
      open.mockClear();
      await userEvent.click(within(region(name)).getByRole('button', { name: 'Alfa' }));
      expect(open).toHaveBeenCalledWith('P-1');
    }
  });
});

describe('PDF: contenido completo por planta (CR-11)', () => {
  const sheet = () => region('Detalle de Alfa');
  const block = (title: RegExp) => body(table(sheet(), title));

  it('monta la lectura y una sección por planta', () => {
    show();
    expect(screen.getAllByRole('region', { name: /^Detalle de / })).toHaveLength(2);
    expect(
      within(region('Lectura del portafolio'))
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      '1 planta en rojo, 0 en ámbar y 1 en verde.',
      '3 puntos atrasados en 1 planta; el mayor, de 50 días.',
      'Próximo COD: Alfa, 30/04/2027, con 1 de 12 compuertas listas.',
      '5 puntos pendientes no tienen fecha compromiso.',
    ]);
  });

  it('identificación, también de una cerrada, y cifras', () => {
    show();
    expect(sheet().querySelector('.plt-id')?.textContent).toBe(
      'PL-A · Solar + BESS · 20,5 MW · Gerente: Gerente Uno · Modalidad: Llave en mano · Secciones: 2 · ' +
        'Representante de Operaciones: Ops Uno · Representante EPC: Epc Dos',
    );
    expect(region('Detalle de Beta').querySelector('.plt-id')?.textContent).toBe(
      'P-2 · sin dato de MW · Gerente: Gerente Dos · Cerrada',
    );
    expect(
      [...sheet().querySelectorAll('.kpi')].map((k) => [...k.children].map((c) => c.textContent)),
    ).toEqual([
      ['Avance del Checklist', '37,5 %', '3 de 8 puntos'],
      ['Compuertas', '1/12', 'paso actual 2'],
      ['Cuestionario', '7/45', 'preguntas respondidas'],
      ['Requerimientos', '25 %', 'confirmados'],
      ['Puntos atrasados', '3', '1 pendientes sin fecha'],
      ['COD', '30 abr 2027', 'en 60 d'],
    ]);
  });

  it('pasos, fechas, atrasados y siguientes puntos del paso actual', () => {
    show();
    expect(block(/^Pasos/).slice(0, 4)).toEqual([
      ['1', 'Paso 1', '100 %', '✓ Lista', '0'],
      ['2', 'Paso 2', '25 %', 'Pendiente', '2'],
      ['3', 'Paso 3', '0 %', 'Pendiente', '1'],
      ['4', 'Paso 4', '50 %', 'Pendiente', '0'],
    ]);
    expect(block(/^Fechas clave/)).toEqual([
      ['Enlace de internet', '11 mar 2027'],
      ['COD', '30 abr 2027'],
    ]);
    expect(block(/^Puntos atrasados/).map((r) => [r[0], r[4]])).toEqual([
      ['3.1', '50 d'],
      ['2.2', '28 d'],
      ['2.3', '9 d'],
    ]);
    expect(block(/^Siguientes puntos/)).toEqual([
      ['2.2', 'Punto 2.2', 'Compuerta', 'Responsable 2.2', '1 feb 2027'],
      ['2.3', 'Punto 2.3', 'Acción', 'Responsable 2.3', '20 feb 2027'],
      ['2.4', 'Punto 2.4', 'Acción', 'Responsable 2.4', 'sin fecha'],
    ]);
  });

  it('requerimientos, tickets, personal, equipos y firmas', () => {
    show();
    expect(block(/^Requerimientos por área/)).toEqual([['Área X', '1', '2', '3', '33,3 %']]);
    expect(block(/^Requerimientos de prioridad Alta/)).toEqual([
      ['R1', 'Área X', 'Requisito uno'],
      ['R2', 'Área Y', 'Requisito dos'],
    ]);
    expect(block(/^Tickets abiertos/)).toEqual([
      ['E-1', 'Regla uno', 'Abierto', 'Completo'],
      ['—', '—', 'En revisión', 'red, puertos'],
    ]);
    expect(block(/^Personal/)).toEqual([
      ['Persona Uno', 'Operador', 'Activo'],
      ['Persona Dos', '—', '—'],
    ]);
    expect(block(/^Equipos/)).toEqual([
      ['EQ-1', 'Switch', 'Sala', '3', 'Definido'],
      ['EQ-2', '—', '—', '—', '—'],
    ]);
    expect(block(/^Firmas/)).toEqual([
      ['Sponsor', 'Persona Tres', '2 ene 2027', '☑ Firmado'],
      ['Gerencia', '—', 'sin fecha', 'Pendiente'],
    ]);
  });
});
