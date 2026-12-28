// Contrato de `window.pulse` (plan §3.2): los nombres de las operaciones y la forma de cada respuesta. Lo
// comparten el preload (que solo reenvía) y el proceso principal (que valida y actúa). Sin dependencias: el
// preload corre en sandbox.

export const OPERATIONS = [
  'setup.getState',
  'setup.chooseTeamFolder',
  'setup.setTheme',
  'setup.setSidebar',
  'setup.setSubfolder',
  'setup.setExecutiveReport',
  'projects.list',
  'projects.proposeId',
  'projects.create',
  'projects.get',
  'projects.update',
  'projects.reassignId',
  'projects.delete',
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
  'import.inspect',
  'import.apply',
  'import.undo',
  'import.status',
  'scheduleImport.inspect',
  'scheduleImport.apply',
  'schedule.exportExcel',
  'plant.exportExcel',
  'schedule.report',
  'transfer.exportExcel',
  'transfer.exportPdf',
  'pdf.save',
  'pdf.discard',
  'report.saveHtml',
  'report.project',
  'report.risks',
  'report.milestones',
  'report.plants',
  'report.saveExecutiveHtml',
] as const;

export type Operation = (typeof OPERATIONS)[number];

/**
 * Operaciones que cambian los datos de proyectos (plan pmo-importacion §3.1): tras una respuesta `ok`, `handle` sube
 * la revisión de datos una vez (`import.apply` solo si aplicó algo). La comparten `handle` y sus pruebas.
 */
export const DATA_CHANGING_OPERATIONS: readonly Operation[] = [
  'projects.create',
  'projects.update',
  'projects.reassignId',
  'projects.delete',
  'recovery.apply',
  // Se mantiene como defensa: `recovery.rebuild` solo corre sin base, cuando no hay vista previa ni deshacer
  // abiertos, y `wire` crea un importador nuevo; subir la revisión no tiene efecto observable hoy. La prueba que
  // fija estas siete operaciones (api.test.ts) lo cubre; sin prueba de comportamiento observable por diseño.
  'recovery.rebuild',
  'import.apply',
  'import.undo',
  // Sube solo si aplicó algo (`value.applied`), como `import.apply`.
  'scheduleImport.apply',
];

/** Prefijo de los canales IPC: `pulse:projects.get`. */
export const channelOf = (operation: Operation): string => `pulse:${operation}`;

export interface IssueDto {
  field: string;
  message: string;
}

/** Toda respuesta: `ok` con el valor, o error con código y mensaje en español. */
export type IpcResult<T> =
  { ok: true; value: T } | { ok: false; code: string; message: string; issues?: IssueDto[] };
