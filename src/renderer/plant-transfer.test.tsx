// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { plantClient, plantView } from './plant-test-utils';
import { renderApp } from './test-utils';

// T702/T703 · «Transferencia y cierre» de una planta con la lista oficial (LE-01 a LE-07).

afterEach(() => {
  window.location.hash = '';
});

const openTab = () => '#/p/P-007/transferencia';

describe('T702: planta sin transferencia guardada', () => {
  it('LE-01/LE-07: abre con 33 puntos, 23 críticos y el mensaje cuenta la lista real', async () => {
    renderApp(plantClient(plantView()), openTab());
    expect(await screen.findByText('0 de 33 puntos activos')).toBeTruthy();
    expect(screen.getByText('0 de 23 cumplidos')).toBeTruthy();
    expect(screen.getByText(/33 puntos en 7 grupos \(23 críticos\)/)).toBeTruthy();
    expect(screen.queryByText(/44 puntos/)).toBeNull();
  });

  it('LE-01: un proyecto que no es planta abre con los 44 de siempre', async () => {
    renderApp(plantClient(plantView(undefined, { plant: null })), openTab());
    expect(await screen.findByText('0 de 44 puntos activos')).toBeTruthy();
    expect(screen.getByText(/44 puntos en 7 grupos \(28 críticos\)/)).toBeTruthy();
  });
});
