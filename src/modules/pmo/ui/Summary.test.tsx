// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Summary } from './Summary';
import { scadaView } from './test-fixtures';

afterEach(() => vi.unstubAllGlobals());

function motion(reduce: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduce && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

describe('Resumen: matriz con línea de pulso', () => {
  it('conserva las 8 filas de la matriz (AC12)', () => {
    motion(false);
    const { container } = render(<Summary view={scadaView()} />);
    const labels = [...container.querySelectorAll('.col.labels .cell')].map((c) => c.textContent);
    expect(labels).toEqual([
      '',
      'Punto de Control',
      'Modo de aprobación',
      'Quién aprueba',
      'Conformidad Ciber/OT',
      'Fecha planificada',
      'Fecha real',
      'Decisión',
    ]);
    expect(container.querySelectorAll('.matrix > .col:not(.labels)')).toHaveLength(7);
  });

  it('pinta el pulso con la salud y los aprobados reales del proyecto (AC3)', () => {
    motion(false);
    const view = scadaView();
    render(<Summary view={view} />);
    const track = screen.getByRole('img', { name: /^Pulso: / });
    expect(track.getAttribute('aria-label')).toContain(`${view.computed.health.status.toLowerCase()}`);
    expect(track.getAttribute('aria-label')).toMatch(/2 de 7 aprobados/);
    const kinds = [...track.querySelectorAll('path[data-kind]')].map((p) => p.getAttribute('data-kind'));
    expect(kinds.filter((k) => k === 'live')).toHaveLength(1);
    expect(kinds[0]).toBe('approved');
    expect(kinds[kinds.length - 1]).toBe('future');
  });

  it('con «reducir movimiento» el pulso no se anima (AC4)', () => {
    motion(true);
    const { container } = render(<Summary view={scadaView()} />);
    expect(container.querySelector('.pulse-anim')).toBeNull();
  });

  it('sin preferencia de movimiento reducido, el tramo vivo se anima', () => {
    motion(false);
    const { container } = render(<Summary view={scadaView()} />);
    expect(container.querySelectorAll('.pulse-anim')).toHaveLength(1);
  });

  it('sin nivel de gobierno no hay matriz ni pulso, solo el aviso', () => {
    motion(false);
    const view = scadaView();
    view.computed = { ...view.computed, controlPoints: null };
    const { container } = render(<Summary view={view} />);
    expect(container.querySelector('.pulse-track')).toBeNull();
    expect(container.querySelector('.empty-matrix')).not.toBeNull();
  });

  it('en pantalla estrecha la matriz es una lista: una entrada por fase, cada celda con su etiqueta (AC6)', () => {
    motion(false);
    const { container } = render(<Summary view={scadaView()} />);
    const cols = [...container.querySelectorAll('.matrix > .col:not(.labels)')];
    expect(cols).toHaveLength(7);
    for (const col of cols) {
      expect(col.getAttribute('role')).toBe('group');
      expect(col.querySelector('.phase b')?.textContent).toBeTruthy();
      expect(col.querySelector('.cell[data-label="Punto de Control"]')).not.toBeNull();
    }
  });

  it('el CSS pasa la matriz a bloque bajo 1100 px y esconde la columna de etiquetas y el pulso', () => {
    const css = readFileSync(path.resolve(import.meta.dirname, '../../../renderer/matrix.css'), 'utf8');
    const narrow = css.slice(css.indexOf('@media (max-width: 1100px)'));
    expect(narrow).toMatch(/\.matrix \{\s*display: block;/);
    expect(narrow).toMatch(/\.col\.labels \{\s*display: none;/);
    expect(narrow).toMatch(/\.pulse-track \{\s*display: none;/);
  });
});
