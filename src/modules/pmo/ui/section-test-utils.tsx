import { render } from '@testing-library/react';
import { vi } from 'vitest';
import type { Client, ProjectView, Result, Section } from '../../../renderer/api';
import { fakeClient, ok } from '../../../renderer/test-utils';
import { SectionView } from './sections';
import { scadaView, TODAY } from './test-fixtures';

// Ayudas de las pruebas de las secciones de captura (T024): un cliente con espías y la sección montada sola.

export interface SectionClient {
  client: Client;
  update: ReturnType<typeof vi.fn>;
  saveDraft: ReturnType<typeof vi.fn>;
  discardDraft: ReturnType<typeof vi.fn>;
}

/** `update` responde, por defecto, con el proyecto SCADA al que se le puso la sección guardada. */
export function sectionClient(
  opts: {
    draft?: Record<string, unknown> | null;
    update?: (id: string, section: Section, rows: unknown) => Promise<Result<ProjectView>>;
  } = {},
): SectionClient {
  const update = vi.fn(
    opts.update ?? ((_id: string, section: Section, rows: unknown) => ok(scadaView({ [section]: rows }))),
  );
  const saveDraft = vi.fn(() => ok(null));
  const discardDraft = vi.fn(() => ok(null));
  const client = fakeClient({
    projects: { update },
    drafts: { get: () => ok(opts.draft ?? null), save: saveDraft, discard: discardDraft },
  });
  return { client, update, saveDraft, discardDraft };
}

export function showSection(
  client: Client,
  tab: string,
  view: ProjectView = scadaView(),
  onSaved: (view: ProjectView) => void = () => undefined,
) {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  return render(
    <main>
      <SectionView client={client} view={view} tab={tab} today={TODAY} onSaved={onSaved} />
    </main>,
  );
}
