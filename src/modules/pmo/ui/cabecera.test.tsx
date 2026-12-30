// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { fakeClient, ok } from '../../../renderer/test-utils';
import { PortfolioScreen } from './portfolio/PortfolioScreen';
import { loadResult, portfolioProject } from './portfolio/test-fixtures';
import { ProjectScreen } from './ProjectScreen';
import { scadaView, TODAY } from './test-fixtures';

// AC11: la cabecera nueva es solo del Resumen y del Tablero; el resto de pantallas conserva la de siempre.

afterEach(() => {
  window.location.hash = '';
});

const projectClient = () =>
  fakeClient({
    projects: { get: () => ok(scadaView()) },
    drafts: { get: () => ok(null), save: () => ok(null), discard: () => ok(null) },
  });

function project(tab: string) {
  document.documentElement.lang = 'es';
  return render(
    <main>
      <ProjectScreen client={projectClient()} id="P-014" tab={tab} today={TODAY} />
    </main>,
  );
}

describe('cabecera nueva solo en Resumen y Tablero', () => {
  it('el Resumen del proyecto usa la cabecera nueva', async () => {
    const { container } = project('resumen');
    await screen.findByRole('heading', { level: 1 });
    expect(container.querySelector('header.ctl-top')).not.toBeNull();
    expect(container.querySelector('.eyebrow')).toBeNull();
  });

  it('otra pestaña del proyecto conserva el PageHeader de siempre', async () => {
    const { container } = project('clasificacion');
    await screen.findByRole('heading', { level: 1 });
    expect(container.querySelector('header.ctl-top')).toBeNull();
    expect(container.querySelector('.eyebrow')).not.toBeNull();
    expect(container.querySelector('h1 .acc')).not.toBeNull();
  });

  it('el Tablero usa la cabecera nueva', async () => {
    const client = fakeClient({
      portfolio: { load: () => Promise.resolve(ok(loadResult([portfolioProject('P-001')]))) },
    });
    const { container } = render(
      <main>
        <PortfolioScreen client={client} onChanged={() => undefined} />
      </main>,
    );
    await waitFor(() => expect(container.querySelector('header.ctl-top')).not.toBeNull());
    expect(container.querySelector('.eyebrow')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Tablero del portafolio');
  });
});
