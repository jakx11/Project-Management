// Contrato de `window.pulse` (plan §3.2): los nombres de las operaciones y la forma de cada respuesta. Lo
// comparten el preload (que solo reenvía) y el proceso principal (que valida y actúa). Sin dependencias: el
// preload corre en sandbox.

export const OPERATIONS = [
  'setup.getState',
  'setup.chooseTeamFolder',
  'setup.setTheme',
  'setup.setSidebar',
  'setup.setSubfolder',
  'projects.list',
  'projects.proposeId',
  'projects.create',
  'projects.get',
  'projects.update',
  'projects.reassignId',
  'drafts.save',
  'drafts.get',
  'drafts.discard',
  'params.get',
  'params.save',
  'export.toExcel',
  'recovery.scan',
  'recovery.apply',
  'recovery.rebuild',
  'teamFolder.problems',
  'portfolio.load',
  'portfolio.exportPdf',
] as const;

export type Operation = (typeof OPERATIONS)[number];

/** Prefijo de los canales IPC: `pulse:projects.get`. */
export const channelOf = (operation: Operation): string => `pulse:${operation}`;

export interface IssueDto {
  field: string;
  message: string;
}

/** Toda respuesta: `ok` con el valor, o error con código y mensaje en español. */
export type IpcResult<T> =
  { ok: true; value: T } | { ok: false; code: string; message: string; issues?: IssueDto[] };
