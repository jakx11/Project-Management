import {
  bookText,
  ERROR_TEXTS,
  errorText,
  formatValue,
  GROUP_LABELS,
  NOTHING_TO_IMPORT,
} from '../import/reasons';

// Textos en español de la importación del cronograma (T344). Fuente vinculante:
// `02-DOCS/wiki/pmo/formato-libro-cronograma.md` §8.1 a §8.4 y D-10 (plan pmo-cronograma §3.3). Sin rutas ni errores
// crudos (principio 11). El texto del libro (ID, actividad, nombre, valor) entra siempre por `bookText`: sin
// caracteres de control y recortado a 200 con «…»; los números salen en es-ES con `formatValue`.

/** Topes por cronograma (spec, CR-36): los textos de rechazo los citan. */
export const MAX_TASKS = 250;
export const MAX_KEY_DATES = 12;

/** Tope de ID de tareas que lista el aviso agrupado de «Hito» vacío antes del «…». */
const MAX_LISTED_IDS = 10;

// ---------------------------------------------------------------------------------------------------------------
// §8.1 Rechazos (nada cambia)
// ---------------------------------------------------------------------------------------------------------------

export const SCHEDULE_ERROR_CODES = [
  'NotXlsx',
  'FileTooBig',
  'Unreadable',
  'ProjectsBook',
  'NewerScheduleBook',
  'TooManyTasks',
  'TooManyKeyDates',
  'TargetNotInApp',
  'DraftPending',
  'ConfirmationRequired',
  'PreviewExpired',
  'PreviewStale',
  'Unexpected',
  'NothingToUndo',
  'UndoStale',
] as const;

export type ScheduleErrorCode = (typeof SCHEDULE_ERROR_CODES)[number];

/** `have`/`adds`: cifras de `TooManyTasks` y `TooManyKeyDates`; `id`: `TargetNotInApp`; `reason`: `Unreadable`. */
export interface ScheduleErrorValues {
  id?: string;
  reason?: string;
  have?: number;
  adds?: number;
}

/** Cada código con su texto literal de la página; los aprobados son los de la importación de proyectos. */
export const SCHEDULE_ERROR_TEXTS: Record<ScheduleErrorCode, string> = {
  NotXlsx: ERROR_TEXTS.NotXlsx,
  FileTooBig: ERROR_TEXTS.FileTooBig,
  Unreadable: ERROR_TEXTS.Unreadable,
  ProjectsBook:
    'Este es un libro de proyectos, no de cronograma. Impórtalo desde Mis proyectos con «Importar desde Excel».',
  NewerScheduleBook:
    'Este libro de cronograma es de una versión más nueva de PULSE PMO. Actualiza la app para importarlo.',
  TooManyTasks: `No se puede importar: el proyecto tiene {n} tareas y el libro trae {m} nuevas; el tope es ${String(MAX_TASKS)} por cronograma. No cambió nada.`,
  TooManyKeyDates: `No se puede importar: el proyecto tiene {n} fechas clave y el libro trae {m} nuevas; el tope es ${String(MAX_KEY_DATES)} por cronograma. No cambió nada.`,
  TargetNotInApp: ERROR_TEXTS.TargetNotInApp,
  // D-10 (2026-12-07).
  DraftPending: 'Tienes cambios sin guardar en el cronograma. Guárdalos o descártalos y vuelve a importar.',
  ConfirmationRequired: 'Confirma la importación para continuar.',
  PreviewExpired: ERROR_TEXTS.PreviewExpired,
  PreviewStale: ERROR_TEXTS.PreviewStale,
  Unexpected: ERROR_TEXTS.Unexpected,
  NothingToUndo: ERROR_TEXTS.NothingToUndo,
  UndoStale: ERROR_TEXTS.UndoStale,
};

const num = (n: number): string => formatValue(n);

/** «No se puede importar: el proyecto tiene {have} tareas y el libro trae {adds} nuevas; el tope es 250…». */
export const tooManyTasks = (have: number, adds: number): string =>
  SCHEDULE_ERROR_TEXTS.TooManyTasks.replace('{n}', num(have)).replace('{m}', num(adds));

export const tooManyKeyDates = (have: number, adds: number): string =>
  SCHEDULE_ERROR_TEXTS.TooManyKeyDates.replace('{n}', num(have)).replace('{m}', num(adds));

/** El texto de un rechazo con sus valores. `reason` va sin la ruta del archivo (la pone quien llama, ya en español). */
export function scheduleErrorText(code: ScheduleErrorCode, values: ScheduleErrorValues = {}): string {
  switch (code) {
    case 'TooManyTasks':
      return tooManyTasks(values.have ?? 0, values.adds ?? 0);
    case 'TooManyKeyDates':
      return tooManyKeyDates(values.have ?? 0, values.adds ?? 0);
    case 'Unreadable':
    case 'TargetNotInApp':
      return errorText(code, { id: bookText(values.id ?? ''), reason: values.reason ?? '' });
    default:
      return SCHEDULE_ERROR_TEXTS[code];
  }
}

/** Motivos nuevos del lector (van dentro de `Unreadable`); terminan en punto, como los aprobados de `REASONS`. */
export const READER_REASONS = {
  noSheet: 'No es un libro de cronograma: no tiene la hoja «Cronograma».',
  noHeaderRow:
    'No es un libro de cronograma: en la hoja «Cronograma» falta la fila de encabezados (debe tener las columnas «ID» y «Actividad»).',
  missingColumn: (name: string): string =>
    `No es un libro de cronograma: la hoja «Cronograma» no tiene la columna «${bookText(name)}».`,
} as const;

// ---------------------------------------------------------------------------------------------------------------
// §8.2 Grupos de la vista previa y «no se importa»
// ---------------------------------------------------------------------------------------------------------------

/** Etiquetas de los cinco grupos: las cuatro aprobadas más la nueva «No se importa». */
export const GROUP_SKIPPED_LABEL = 'No se importa';
export const SCHEDULE_GROUP_LABELS = { ...GROUP_LABELS, skipped: GROUP_SKIPPED_LABEL } as const;

export const SCHEDULE_NOTHING_TO_IMPORT = NOTHING_TO_IMPORT;

export const addTaskLabel = (id: string, activity: string): string =>
  `Tarea ${bookText(id)} · ${bookText(activity)}`;

export const addKeyDateLabel = (name: string): string => `Fecha clave «${bookText(name)}»`;

/** «Tarea {id} · {campo}»: también sirve para «Distinto en el Excel». `field` es la etiqueta del campo en pantalla. */
export const fillTaskLabel = (id: string, field: string): string => `Tarea ${bookText(id)} · ${field}`;

export const fillKeyDateLabel = (name: string, field: string): string =>
  `Fecha clave «${bookText(name)}» · ${field}`;

export const FILL_CUTOFF_LABEL = 'Fecha de corte';

export const baselineFillLabel = (version: string): string => `Línea base ${bookText(version)}`;

export const skippedTaskLabel = (row: number, id: string): string =>
  `Fila ${String(row)} del Excel · Tarea ${bookText(id)}`;

export const skippedKeyDateLabel = (row: number, name: string): string =>
  `Fila ${String(row)} del Excel · Fecha clave «${bookText(name)}»`;

/** La línea completa «{etiqueta}: {motivo}» (en el DTO `SkippedLine` van separados). */
export const skipLine = (label: string, reason: string): string => `${label}: ${reason}`;

/** Motivos de «No se importa»; cada uno termina en punto y va tras «: ». */
export const skipReasonDuplicateId = (id: string): string =>
  `el ID ${bookText(id)} está repetido en el libro; no se importa ninguna de sus filas.`;

/** `value` vacío: «sin fase.». */
export const skipReasonPhase = (value: string): string =>
  bookText(value) === '' ? 'sin fase.' : `la fase «${bookText(value)}» no es un número del 1 al 7.`;

export const skipReasonNoActivity = (): string => 'sin actividad.';

export const skipReasonNoId = (): string => 'sin ID: no se puede comparar con las tareas que ya hay.';

/** Fechas en `AAAA-MM-DD`. */
export const skipReasonPlanDates = (end: string, start: string): string =>
  `el fin planificado (${bookText(end)}) es anterior al inicio planificado (${bookText(start)}).`;

export const skipReasonActualDates = (end: string, start: string): string =>
  `el fin real (${bookText(end)}) es anterior al inicio real (${bookText(start)}).`;

export const KEY_DATE_NO_NAME = 'sin nombre.';

// ---------------------------------------------------------------------------------------------------------------
// §8.3 Avisos
// ---------------------------------------------------------------------------------------------------------------

const days = (n: number): string => `${num(n)} ${n === 1 ? 'día' : 'días'}`;

export const noticePercentCorrected = (id: string, value: number): string =>
  `Tarea ${bookText(id)}: el % de avance era ${num(value)} %; se importa como 100 %.`;

/** `value`: la duración del libro; `result`: la que se importa. «{v} días» es literal de la página. */
export const noticeDurationCorrected = (id: string, value: number, result: number): string =>
  `Tarea ${bookText(id)}: la duración era ${num(value)} días; se importa como ${days(result)}.`;

export const noticeDurationInvalid = (id: string, value: string): string =>
  `Tarea ${bookText(id)}: la duración «${bookText(value)}» no es válida; se importa vacía.`;

/** Una sola tarea o agrupado; con más de 10 lista las 10 primeras y termina en «…». */
export function noticeMilestoneEmpty(ids: readonly string[]): string {
  const [first] = ids;
  if (ids.length === 1 && first !== undefined) {
    return `La tarea ${bookText(first)} no tiene valor en «Hito»; se importa como No.`;
  }
  const listed = ids.slice(0, MAX_LISTED_IDS).map(bookText).join(', ');
  const tail = ids.length > MAX_LISTED_IDS ? '…' : '.';
  return `${String(ids.length)} tareas sin valor en «Hito» se importan como No: ${listed}${tail}`;
}

export const noticeMilestoneUnknown = (id: string, value: string): string =>
  `Tarea ${bookText(id)}: «Hito» dice «${bookText(value)}»; se importa como No.`;

export const noticeNotMilestoneCriterion = (id: string): string =>
  `Tarea ${bookText(id)}: el criterio de aceptación solo se guarda en tareas hito; no se importa.`;

export const noticeDependencyMissing = (id: string, dep: string): string =>
  `Tarea ${bookText(id)}: depende de ${bookText(dep)}, que no existe; se importa sin dependencia.`;

export const noticeDependencyToSelf = (id: string): string =>
  `Tarea ${bookText(id)}: depende de sí misma; se importa sin dependencia.`;

/** El ciclo se muestra como «{a} → {b} → {a}». */
export const noticeCycle = (id: string, a: string, b: string): string =>
  `Tarea ${bookText(id)}: su dependencia forma un ciclo (${bookText(a)} → ${bookText(b)} → ${bookText(a)}); se importa sin dependencia.`;

/** CR-38: la dependencia apunta a una actividad que en el libro es otra. */
export const noticeDependencyOtherActivity = (
  id: string,
  dep: string,
  appActivity: string,
  bookActivity: string,
): string =>
  `Tarea ${bookText(id)}: depende de ${bookText(dep)}, que en el proyecto es «${bookText(appActivity)}» y en el libro es «${bookText(bookActivity)}». Revisa la dependencia.`;

export const noticeKeyDateLinkMissing = (name: string, id: string): string =>
  `Fecha clave «${bookText(name)}»: la actividad ligada ${bookText(id)} no existe; queda «Sin actividad ligada».`;

export const noticeDuplicateKeyDate = (name: string): string =>
  `Fecha clave «${bookText(name)}» repetida en el libro: se usa la primera.`;

/** CR-39. */
export const noticeBaselineOtherVersion = (bookVersion: string, appVersion: string): string =>
  `El libro trae la línea base «${bookText(bookVersion)}» y el proyecto tiene «${bookText(appVersion)}»: no se importa ninguna fecha base.`;

export const noticeBaselineNoVersion = (): string =>
  'El libro trae fechas base sin versión de línea base: se importan y la versión queda vacía.';

/** CR-40; debajo va `diffText(app, book)` de la importación de proyectos. */
export const noticeProjectDatumDiffers = (label: string): string =>
  `El dato «${bookText(label)}» del proyecto es distinto en el libro y no se importa.`;

export const noticeBookProjectMismatch = (bookId: string, appId: string): string =>
  `Este libro es del proyecto ${bookText(bookId)} y lo vas a importar en ${bookText(appId)}.`;

export const noticeMetaMismatch = (id: string): string =>
  `La hoja «_meta» indica el proyecto ${bookText(id)}, pero la hoja «Proyecto» trae otro; se usa el de la hoja.`;

export const noticeNoProjectSheet = (): string =>
  'El libro no trae la hoja «Proyecto»: no se importan la fecha de corte ni la versión de la línea base.';

export const noticeNoKeyDatesSheet = (): string =>
  'El libro no trae la hoja «Fechas clave»; se importan solo las tareas.';

export const noticeMissingColumn = (name: string): string =>
  `La hoja «Cronograma» no tiene la columna «${bookText(name)}».`;

export const noticeDuplicateColumn = (name: string): string =>
  `La hoja «Cronograma» tiene dos columnas «${bookText(name)}»; se usa la primera.`;

/** Singular y plural con la misma forma que los avisos aprobados del Tablero. */
export const noticeUnexpectedType = (rows: number, column: string): string =>
  rows === 1
    ? `En la hoja «Cronograma», 1 fila tiene un «${bookText(column)}» que no se reconoce; se lee como vacía.`
    : `En la hoja «Cronograma», ${String(rows)} filas tienen un «${bookText(column)}» que no se reconoce; se leen como vacías.`;

export const noticeTextClipped = (n: number): string =>
  n === 1
    ? 'En la hoja «Cronograma», 1 texto era demasiado largo y se recortó.'
    : `En la hoja «Cronograma», ${String(n)} textos eran demasiado largos y se recortaron.`;

// ---------------------------------------------------------------------------------------------------------------
// §8.4 Confirmaciones antes de aplicar
// ---------------------------------------------------------------------------------------------------------------

export interface ConfirmationTexts {
  text: string;
  confirm: string;
  cancel: string;
}

const CANCEL = 'Cancelar';

/** CR-40: el libro es de otro proyecto. */
export const confirmProjectIdMismatch = (bookId: string, appId: string, name: string): ConfirmationTexts => ({
  text: `Este libro es del proyecto ${bookText(bookId)} y lo vas a importar en ${bookText(appId)} · ${bookText(name)}. ¿Importarlo de todos modos? Los datos del proyecto no cambian.`,
  confirm: `Importar en ${bookText(appId)}`,
  cancel: CANCEL,
});

/** CR-19: la primera tarea con hitos o % de avance capturados a mano. */
export const confirmFirstTaskWithReference = (): ConfirmationTexts => ({
  text: 'Este proyecto tiene hitos o % de avance capturados a mano. Al importar el cronograma, los hitos y el avance pasarán a calcularse del cronograma. Lo capturado se conserva como «Referencia (capturado a mano)» y deja de contar.',
  confirm: 'Importar el cronograma',
  cancel: CANCEL,
});
