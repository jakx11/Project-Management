import { render } from '@testing-library/react';
import { vi } from 'vitest';
import type { Client, ProjectView, Result } from '../../../../renderer/api';
import { fakeClient, ok } from '../../../../renderer/test-utils';
import { computeProject } from '../../main/compute';
import { ANNEX_A_PARAMS } from '../../domain/types';
import type { ScheduleData } from '../../schedule/types';
import { schedule as scheduleOf } from '../../schedule/test-fixtures';
import { scadaProject } from '../test-fixtures';
import type { Project } from '../../model';
import { ScheduleTab } from './ScheduleTab';

// Ayudas de las pruebas del bloque D: un proyecto con cronograma, un cliente con espías y la pestaña montada sola.

export const SCHEDULE_TODAY = '2027-03-10';

/** `projects.get`/`update` devuelven el proyecto SCADA con el cronograma y la fecha de la prueba. */
export function viewWith(
  schedule: ScheduleData = scheduleOf([]),
  patch: Partial<Project> = {},
  today: string = SCHEDULE_TODAY,
): ProjectView {
  const project = scadaProject({ schedule, ...patch });
  return { ...project, computed: computeProject(project, ANNEX_A_PARAMS, today), notices: [] };
}

export interface ScheduleClient {
  client: Client;
  update: ReturnType<typeof vi.fn>;
  saveDraft: ReturnType<typeof vi.fn>;
  discardDraft: ReturnType<typeof vi.fn>;
  exportPdf: ReturnType<typeof vi.fn>;
}

/** `update` responde, por defecto, con el proyecto al que se le puso el cronograma enviado. */
export function scheduleClient(
  opts: {
    draft?: Record<string, unknown> | null;
    update?: (id: string, section: string, rows: unknown) => Promise<Result<ProjectView>>;
    exportPdf?: (args: { projectId: string; view: string }) => Promise<Result<{ saved: boolean }>>;
  } = {},
): ScheduleClient {
  const update = vi.fn(
    opts.update ?? ((_id: string, _section: string, rows: unknown) => ok(viewWith(rows as ScheduleData))),
  );
  const saveDraft = vi.fn(() => ok(null));
  const discardDraft = vi.fn(() => ok(null));
  const exportPdf = vi.fn(opts.exportPdf ?? (() => ok({ saved: true })));
  const client = fakeClient({
    projects: { update: update as Client['projects']['update'] },
    drafts: { get: () => ok(opts.draft ?? null), save: saveDraft, discard: discardDraft },
    schedule: { exportPdf: exportPdf as Client['schedule']['exportPdf'] },
  });
  return { client, update, saveDraft, discardDraft, exportPdf };
}

export function showSchedule(
  client: Client,
  view: ProjectView = viewWith(),
  opts: { today?: string; onSaved?: (view: ProjectView) => void } = {},
) {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  return render(
    <main>
      <ScheduleTab
        client={client}
        view={view}
        today={opts.today ?? SCHEDULE_TODAY}
        onSaved={opts.onSaved ?? (() => undefined)}
      />
    </main>,
  );
}
