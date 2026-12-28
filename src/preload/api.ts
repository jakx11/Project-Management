import { channelOf, type IpcResult, type Operation } from '../shared/ipc/channels';

// `window.pulse`: cada método reenvía sus argumentos al canal de su operación y devuelve la respuesta tal cual.
// No valida ni toca disco: eso lo hace el proceso principal (constitución 16).

export type Invoke = (channel: string, ...args: unknown[]) => Promise<unknown>;

type Call = (...args: unknown[]) => Promise<IpcResult<unknown>>;

export interface PulseApi {
  setup: {
    getState: Call;
    chooseTeamFolder: Call;
    setTheme: Call;
    setSidebar: Call;
    setSubfolder: Call;
    setExecutiveReport: Call;
  };
  projects: {
    list: Call;
    proposeId: Call;
    create: Call;
    get: Call;
    update: Call;
    reassignId: Call;
    delete: Call;
  };
  drafts: { save: Call; get: Call; discard: Call };
  params: { get: Call; save: Call };
  export: { toExcel: Call };
  recovery: { scan: Call; apply: Call; rebuild: Call };
  teamFolder: { problems: Call };
  portfolio: { load: Call; exportPdf: Call };
  import: { inspect: Call; apply: Call; undo: Call; status: Call };
  plant: { exportExcel: Call };
  schedule: { exportExcel: Call; report: Call };
  scheduleImport: { inspect: Call; apply: Call };
  transfer: { exportExcel: Call; exportPdf: Call };
  pdf: { save: Call; discard: Call };
  report: {
    saveHtml: Call;
    saveExecutiveHtml: Call;
    project: Call;
    risks: Call;
    milestones: Call;
    plants: Call;
  };
}

export function createPulseApi(invoke: Invoke): PulseApi {
  const call =
    (operation: Operation): Call =>
    (...args) =>
      invoke(channelOf(operation), ...args) as Promise<IpcResult<unknown>>;
  return {
    setup: {
      getState: call('setup.getState'),
      chooseTeamFolder: call('setup.chooseTeamFolder'),
      setTheme: call('setup.setTheme'),
      setSidebar: call('setup.setSidebar'),
      setSubfolder: call('setup.setSubfolder'),
      setExecutiveReport: call('setup.setExecutiveReport'),
    },
    projects: {
      list: call('projects.list'),
      proposeId: call('projects.proposeId'),
      create: call('projects.create'),
      get: call('projects.get'),
      update: call('projects.update'),
      reassignId: call('projects.reassignId'),
      delete: call('projects.delete'),
    },
    drafts: { save: call('drafts.save'), get: call('drafts.get'), discard: call('drafts.discard') },
    params: { get: call('params.get'), save: call('params.save') },
    export: { toExcel: call('export.toExcel') },
    recovery: {
      scan: call('recovery.scan'),
      apply: call('recovery.apply'),
      rebuild: call('recovery.rebuild'),
    },
    teamFolder: { problems: call('teamFolder.problems') },
    portfolio: { load: call('portfolio.load'), exportPdf: call('portfolio.exportPdf') },
    import: {
      inspect: call('import.inspect'),
      apply: call('import.apply'),
      undo: call('import.undo'),
      status: call('import.status'),
    },
    plant: { exportExcel: call('plant.exportExcel') },
    schedule: { exportExcel: call('schedule.exportExcel'), report: call('schedule.report') },
    scheduleImport: { inspect: call('scheduleImport.inspect'), apply: call('scheduleImport.apply') },
    transfer: { exportExcel: call('transfer.exportExcel'), exportPdf: call('transfer.exportPdf') },
    pdf: { save: call('pdf.save'), discard: call('pdf.discard') },
    report: {
      saveHtml: call('report.saveHtml'),
      saveExecutiveHtml: call('report.saveExecutiveHtml'),
      project: call('report.project'),
      risks: call('report.risks'),
      milestones: call('report.milestones'),
      plants: call('report.plants'),
    },
  };
}
