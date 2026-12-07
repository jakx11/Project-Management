import { formatDecimal } from '../domain/format';
import { ANCHOR_LABELS, FACTOR_LABELS } from '../domain/types';
import type { Section } from '../model';
import type { IdSection } from './keys';
import type { ImportErrorCode, ProjectState } from './types';

// Textos en español de la importación y formato de valores de la vista previa (T207). Fuente vinculante:
// `02-DOCS/wiki/pmo/importacion-excel.md` §5 y §6 (plan pmo-importacion §3.2). Sin rutas ni errores crudos
// (principio 11); el texto del libro se muestra solo como texto.

export const SECTION_LABELS: Record<Section, string> = {
  general: 'Datos generales',
  classification: 'Clasificación',
  controlPoints: 'Puntos de Control',
  milestones: 'Hitos',
  raid: 'RAID',
  tests: 'Pruebas',
  benefits: 'Beneficios',
};

/** Etiquetas de los campos en pantalla (las mismas de los formularios y de la validación). */
export const FIELD_LABELS: Record<string, string> = {
  name: 'Nombre',
  businessOwner: 'Dueño del Negocio',
  itBusinessPartner: 'Socio de Negocio de TI',
  projectManager: 'Gerente de proyecto',
  sponsor: 'Patrocinador',
  location: 'Ubicación',
  phase: 'Fase actual',
  status: 'Estado',
  startDate: 'Fecha de inicio',
  plannedEndDate: 'Fecha fin planificada',
  approvedBudgetUsd: 'Presupuesto aprobado (USD)',
  executedBudgetUsd: 'Presupuesto ejecutado (USD)',
  scheduleProgressPct: '% avance del cronograma',
  pendingDecision: 'Decisión pendiente',
  statusComment: 'Comentario de estatus',
  projectType: 'Tipo de proyecto',
  ...FACTOR_LABELS,
  ...ANCHOR_LABELS,
  techChecklist: 'Lista de verificación de Complejidad tecnológica',
  techForced: 'Puntaje forzado a mano',
  plannedDate: 'Fecha planificada',
  actualDate: 'Fecha real',
  decision: 'Decisión',
  approver: 'Quién aprueba',
  cyberOtConformity: 'Conformidad Ciber/OT',
  notes: 'Condiciones u observaciones',
  milestoneId: 'ID hito',
  owner: 'Responsable',
  date: 'Fecha',
  acceptanceCriteria: 'Criterio de aceptación',
  itemId: 'ID',
  type: 'Tipo',
  description: 'Descripción',
  probability: 'Probabilidad',
  impact: 'Impacto',
  affectedAnchor: 'Ancla afectada',
  mitigation: 'Mitigación',
  triggerEvent: 'Disparador',
  contingency: 'Contingencia',
  reviewDate: 'Fecha de revisión',
  testId: 'ID',
  result: 'Resultado',
  severity: 'Severidad si falla',
  comment: 'Comentario',
  kpi: 'KPI',
  baseline: 'Línea base',
  target: 'Meta',
  measurementDate: 'Fecha de medición',
  actual: 'Valor real medido',
};

/** Etiqueta de un campo; si no hay una, el propio nombre (nunca debería verse). */
export const fieldLabel = (field: string): string => FIELD_LABELS[field] ?? field;

/** Etiquetas de estado en la interfaz (§5): nunca se muestran los códigos. */
export const STATE_LABELS: Record<ProjectState, string> = {
  new: 'Nuevo',
  exists: 'Ya existe en la app',
  conflict: 'ID ocupado por otra persona',
  invalid: 'No se puede importar',
  upToDate: 'Sin cambios',
};

export const GROUP_LABELS = {
  fills: 'Se llenará',
  adds: 'Se agregará',
  differs: 'Distinto en el Excel',
  notices: 'Avisos',
} as const;

/** Motivo de `Unreadable` cuando el archivo elegido no se puede abrir (desapareció, sin permiso): sin ruta. */
export const FILE_UNREADABLE = 'El archivo no se pudo abrir.';

/** Motivo en `ImportResult.failed` cuando la acción elegida no es una de las que el plan permite (§3.2). */
export const failedNotAllowed = (state: ProjectState): string =>
  `Este proyecto no admite esa acción: ${STATE_LABELS[state]}.`;

/** Motivo en `ImportResult.failed` cuando la escritura de ese proyecto falló (nada de él quedó escrito). */
export const FAILED_WRITE = 'No se pudo guardar este proyecto; no se escribió nada de él.';

/** Resumen de `ImportResult.notApplied`: los válidos que no se escribieron porque otro del lote falló. */
export const notAppliedSummary = (n: number): string =>
  n === 1
    ? '1 proyecto válido quedó sin importar: con un fallo no se escribe nada. Puedes importar los demás.'
    : `${String(n)} proyectos válidos quedaron sin importar: con un fallo no se escribe nada. Puedes importar los demás.`;

export const NOTHING_TO_IMPORT = 'Nada que importar: la app ya tiene todo lo que trae este libro.';

export const diffText = (app: string, book: string): string => `En la app: ${app} · En el Excel: ${book}`;

/** Errores de la operación, literales de la página (§6). `{id}` y `{motivo del lector}` se sustituyen. */
export const ERROR_TEXTS: Record<ImportErrorCode, string> = {
  NoTeamFolder: 'Elige primero la carpeta del equipo: hace falta para saber qué IDs están libres.',
  NotXlsx: 'Solo se pueden importar libros .xlsx. Los archivos .xlsm y .xls no se aceptan.',
  FileTooBig: 'El archivo pesa más de 10 MB, el máximo que se acepta.',
  Unreadable: 'No se pudo leer el libro: {motivo del lector}.',
  NoProjects: 'El libro no trae proyectos que se puedan importar.',
  TargetNotInBook: 'El libro no trae el proyecto {id}.',
  // No está en la página G1 (lo añadió la ronda de corrección 1 del bloque C): pendiente de que el responsable lo fije.
  TargetNotInApp: 'El proyecto {id} no está en la app.',
  PreviewExpired: 'La vista previa caducó. Vuelve a elegir el archivo.',
  PreviewStale:
    'Los datos cambiaron desde la vista previa. Vuelve a elegir el archivo para verla actualizada.',
  InvalidSelection: 'La selección no es válida. Vuelve a marcar los proyectos.',
  NothingToUndo: 'No hay ninguna importación que deshacer.',
  UndoStale: 'Ya no se puede deshacer: hubo otro cambio de datos después de importar.',
  CannotUnpublish:
    'No se pudo retirar la copia publicada de {id} de la carpeta del equipo. No se deshizo nada; vuelve a intentarlo con la carpeta disponible.',
  Unexpected: 'Algo falló y no se guardó nada. Vuelve a intentarlo.',
};

const withoutFinalPeriod = (text: string): string => text.trim().replace(/\.+$/, '');

/** El texto de un error con sus valores: `id` del proyecto, `reason` el motivo en español del lector. */
export function errorText(code: ImportErrorCode, values: { id?: string; reason?: string } = {}): string {
  return ERROR_TEXTS[code]
    .replace('{id}', values.id ?? '')
    .replace('{motivo del lector}', withoutFinalPeriod(values.reason ?? ''));
}

export type InvalidCause = { kind: 'idFormat'; id: string } | { kind: 'noName' } | { kind: 'noIdsLeft' };

/** Motivo de «No se puede importar» (§6). */
export function invalidReason(cause: InvalidCause): string {
  switch (cause.kind) {
    case 'idFormat':
      return `El ID «${cause.id}» no tiene el formato P-### de la app.`;
    case 'noName':
      return 'El proyecto no tiene nombre.';
    case 'noIdsLeft':
      return 'No quedan IDs libres: la app llega hasta P-999.';
  }
}

/** Sustantivo de cada sección con ID, en singular y en plural, y su género para la concordancia. */
const ITEM_NOUNS: Record<IdSection, { one: string; many: string }> = {
  milestones: { one: 'hito', many: 'hitos' },
  raid: { one: 'elemento RAID', many: 'elementos RAID' },
  tests: { one: 'prueba', many: 'pruebas' },
};

/** Aviso `ids` al crear: los elementos sin ID recibieron uno nuevo. */
export function noticeIdsCreated(section: IdSection, n: number, first: string, last: string): string {
  const noun = ITEM_NOUNS[section];
  return n === 1
    ? `1 ${noun.one} sin ID recibió uno nuevo (${first}).`
    : `${String(n)} ${noun.many} sin ID recibieron uno nuevo (${first} a ${last}).`;
}

/** Aviso `ids` al completar: los elementos sin ID no se importan. */
export function noticeIdsSkipped(section: IdSection, n: number): string {
  const noun = ITEM_NOUNS[section];
  return n === 1
    ? `1 ${noun.one} del Excel no tiene ID y no se importó: no se puede comparar con los que ya hay.`
    : `${String(n)} ${noun.many} del Excel no tienen ID y no se importaron: no se pueden comparar con los que ya hay.`;
}

export const noticeRepeated = (id: string): string => `${id} repetido en el libro: se usa la primera fila.`;

export const noticeRepeatedBenefit = (name: string): string =>
  `Beneficio «${name}» repetido en el libro: se usa el primero.`;

export const noticeUnnamedBenefits = (n: number): string =>
  n === 1 ? 'Un beneficio sin nombre no se importó.' : `${String(n)} beneficios sin nombre no se importaron.`;

/** `what`: el campo o elemento («Fecha fin planificada», «el hito H-03»); `reason` sin punto final. */
export const noticeDroppedItem = (what: string, reason: string): string =>
  `No se importó ${what}: ${withoutFinalPeriod(reason)}.`;

export const noticeDroppedSection = (section: Section, reason: string): string =>
  `No se importó la sección ${SECTION_LABELS[section]}: ${withoutFinalPeriod(reason)}.`;

export const noticeDraft = (section: Section): string =>
  `Tienes cambios sin guardar en ${SECTION_LABELS[section]}; guárdalos o descártalos y vuelve a importar.`;

export const noticeWeights = (): string =>
  'Los pesos de clasificación del libro son distintos de los del equipo. Se usan los del equipo; los Parámetros no cambian.';

export const noticeRanges = (): string =>
  'Los rangos de presupuesto o duración del libro son distintos de los del equipo. Se usan los del equipo; los Parámetros no cambian.';

/** Tope de caracteres de un valor en la vista previa. */
export const MAX_VALUE_CHARS = 200;

/** Recorta a `max` caracteres (contando caracteres, no unidades UTF-16), con «…» al final si se cortó. */
function clip(text: string, max = MAX_VALUE_CHARS): string {
  const chars = [...text];
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join('')}…`;
}

/** Número con miles con punto y decimales con coma, sin ceros de más (hasta 10 decimales). */
function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '';
  const text = formatDecimal(value, 10);
  return text.includes(',') ? text.replace(/0+$/, '').replace(/,$/, '') : text;
}

function plain(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.replace(/\p{Cc}+/gu, ' ');
  if (typeof value === 'number') return formatNumber(value);
  if (typeof value === 'boolean') return value ? 'Sí' : 'No';
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10);
  if (Array.isArray(value)) return value.map(plain).join(', ');
  return '';
}

/**
 * Un valor como texto plano de la vista previa (§3.2): números `420.000` y `3,37`, fechas `AAAA-MM-DD`, booleanos
 * «Sí»/«No», porcentajes con ` %`; recortado a 200 caracteres con «…».
 */
export function formatValue(value: unknown, unit?: '%'): string {
  const text = plain(value);
  return clip(unit === '%' && text !== '' ? `${text} %` : text);
}

/**
 * Un texto del libro (ID, nombre) tal como entra a una etiqueta, un nombre, un motivo o un aviso (§6): sin caracteres
 * de control, recortado en los bordes y a 200 caracteres con «…». Solo para mostrar; lo que se escribe no cambia.
 */
export const bookText = (text: string): string => clip(plain(text).trim());
