// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { expectNoViolations } from '../../../renderer/test-utils';
import { InstrumentStrip } from './InstrumentStrip';
import { stripModel } from './strip-model';
import { scadaView, TODAY } from './test-fixtures';

const css = readFileSync(path.resolve(import.meta.dirname, '../../../renderer/pulse.css'), 'utf8');
const token = (name: string): number => Number(new RegExp(`${name}: (\\d+)px`).exec(css)?.[1]);

describe('InstrumentStrip', () => {
  const critical = scadaView();
  critical.computed = {
    ...critical.computed,
    health: { ...critical.computed.health, status: 'Crítico' },
  };
  const model = stripModel('project', { view: critical, today: TODAY });

  it('con salud crítica la protagonista es rombo + texto «Crítico» (AC1)', () => {
    const { container } = render(<InstrumentStrip label="Indicadores del proyecto" model={model} />);
    const hero = container.querySelector('.strip-hero') as HTMLElement;
    expect(within(hero).getByText('Crítico')).toBeTruthy();
    expect(hero.querySelector('svg')?.getAttribute('data-shape')).toBe('diamond');
  });

  it('la cifra protagonista es al menos 1,3 veces mayor que las demás (tokens del CSS)', () => {
    const hero = token('--fs-hero');
    const cell = token('--fs-cell');
    expect(hero / cell).toBeGreaterThanOrEqual(1.3);
    expect(css).toMatch(/\.strip-hero[^{]*\{[^}]*font-size: var\(--fs-hero\)/);
    expect(css).toMatch(/\.strip-cell [^{]*\.strip-value[^{]*\{[^}]*font-size: var\(--fs-cell\)/);
  });

  it('bajo 1100 px la protagonista ocupa su propia fila (no se encima con las lecturas)', () => {
    const narrow = css.slice(css.indexOf('@media (max-width: 1100px) {\n  /* La protagonista'));
    expect(narrow).toMatch(/\.strip > \.strip-hero \{[^}]*grid-column: 1 \/ -1/);
  });

  it('es una lista con nombre; hero + celdas como elementos, cifras en mono', () => {
    render(<InstrumentStrip label="Indicadores del proyecto" model={model} />);
    const list = screen.getByRole('list', { name: 'Indicadores del proyecto' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(5);
    expect(css).toMatch(/\.strip-value[^{]*\{[^}]*font-family: var\(--mono\)/);
  });

  it('«—» lleva su nota y nombre accesible; no se pinta un cero', () => {
    render(<InstrumentStrip label="Indicadores del proyecto" model={model} />);
    expect(screen.getByRole('img', { name: 'Sin datos' }).textContent).toBe('—');
    expect(screen.getByText('Sin valor real todavía')).toBeTruthy();
  });

  it('una celda con estado lleva forma decorativa y su nota en texto', () => {
    const m = stripModel('portfolio', {
      projects: { total: 1, byLevel: { Estratégico: 1, Estándar: 0, Simple: 0 }, unclassified: 0 },
      health: { Crítico: 1, Atención: 0, Saludable: 0 },
      budget: { approvedUsd: 1, executedUsd: 1, executedPct: 100 },
      highRisks: { count: 2, projects: 1 },
      overdueMilestones: { count: 0 },
      benefits: { averageProgressPct: null, projects: 0 },
    });
    const { container } = render(<InstrumentStrip label="Indicadores del portafolio" model={m} />);
    const risks = within(screen.getByText('Riesgos Altos vigentes').closest('li') as HTMLElement);
    expect(risks.getByText('en 1 proyecto')).toBeTruthy();
    expect(container.querySelectorAll('.strip-cell svg[aria-hidden="true"]').length).toBeGreaterThan(0);
  });

  it('no hay violaciones axe', async () => {
    const { container } = render(
      <main>
        <InstrumentStrip label="Indicadores del proyecto" model={model} />
      </main>,
    );
    await expectNoViolations(container);
  });
});
