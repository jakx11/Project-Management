import { render } from '@testing-library/react';
import { vi } from 'vitest';
import type { Client, ProjectView, Result } from '../../../../renderer/api';
import { fakeClient, ok, PDF_DOC } from '../../../../renderer/test-utils';
import { computeProject } from '../../main/compute';
import { ANNEX_A_PARAMS } from '../../domain/types';
import type { ScheduleData } from '../../schedule/types';
import type { ScheduleImportPreview, ScheduleImportResult } from '../../schedule-import/types';
import type { ImportStatus } from '../../import/types';
import type { UndoResult } from '../../import/service';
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
  report: ReturnType<typeof vi.fn>;
  exportExcel: ReturnType<typeof vi.fn>;
  inspect: ReturnType<typeof vi.fn>;
  apply: ReturnType<typeof vi.fn>;
  status: ReturnType<typeof vi.fn>;
  undo: ReturnType<typeof vi.fn>;
  get: ReturnType<typeof vi.fn>;
}

/** `update` responde, por defecto, con el proyecto al que se le puso el cronograma enviado. */
export function scheduleClient(
  opts: {
    draft?: Record<string, unknown> | null;
    update?: (id: string, section: string, rows: unknown) => Promise<Result<ProjectView>>;
    report?: (args: {
      projectId: string;
      format: 'html' | 'pdf';
      comment: string;
    }) => Promise<Result<typeof PDF_DOC>>;
    savePdf?: () => Promise<Result<{ saved: boolean }>>;
    exportExcel?: (projectId: string) => Promise<Result<{ saved: boolean }>>;
    inspect?: (args: { projectId: string }) => Promise<Result<ScheduleImportPreview | { canceled: true }>>;
    apply?: (args: { token: string; confirmed: boolean }) => Promise<Result<ScheduleImportResult>>;
    status?: () => Promise<Result<ImportStatus>>;
    undo?: () => Promise<Result<UndoResult>>;
    get?: (id: string) => Promise<Result<ProjectView>>;
  } = {},
): ScheduleClient {
  const update = vi.fn(
    opts.update ?? ((_id: string, _section: string, rows: unknown) => ok(viewWith(rows as ScheduleData))),
  );
  const saveDraft = vi.fn(() => ok(null));
  const discardDraft = vi.fn(() => ok(null));
  const report = vi.fn(opts.report ?? (() => ok(PDF_DOC)));
  const exportExcel = vi.fn(opts.exportExcel ?? (() => ok({ saved: true })));
  const inspect = vi.fn(opts.inspect ?? (() => ok({ canceled: true as const })));
  const apply = vi.fn(opts.apply);
  const status = vi.fn(opts.status ?? (() => ok({ undo: null })));
  const undo = vi.fn(opts.undo);
  const get = vi.fn(opts.get ?? (() => ok(viewWith())));
  const client = fakeClient({
    ...(opts.savePdf === undefined ? {} : { pdf: { save: opts.savePdf, discard: () => ok(null) } }),
    projects: { update: update as Client['projects']['update'], get: get as Client['projects']['get'] },
    import: { status: status as Client['import']['status'], undo: undo as Client['import']['undo'] },
    scheduleImport: {
      inspect: inspect as Client['scheduleImport']['inspect'],
      apply: apply as Client['scheduleImport']['apply'],
    },
    drafts: { get: () => ok(opts.draft ?? null), save: saveDraft, discard: discardDraft },
    schedule: {
      report: report as Client['schedule']['report'],
      exportExcel: exportExcel as Client['schedule']['exportExcel'],
    },
  });
  return {
    client,
    update,
    saveDraft,
    discardDraft,
    report,
    exportExcel,
    inspect,
    apply,
    status,
    undo,
    get,
  };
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
