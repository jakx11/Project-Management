import type { z } from 'zod';
import type { PlantPort } from '../../../shared/plant/types';
import { ANCHOR_LABELS, FACTOR_LABELS } from '../domain/types';
import { SECTIONS, type Section, type SectionRows } from '../model';
import { scheduleIssues } from '../schedule/validate';
import { transferSchema } from '../transfer/schema';
import { transferIssues } from '../transfer/validate';
import { SECTION_SCHEMAS } from './published-copy';

// Validación de lo que llega de la interfaz (T018, spec *Casos borde*): la forma, con los esquemas de la copia
// v1, y las reglas de negocio. Cada problema dice qué campo y por qué, en español. Nada se escribe si hay uno.

export interface ValidationIssue {
  /** Ruta del campo: `general.startDate`, `raid[0].probability`. */
  field: string;
  message: string;
}

export type Validated<S extends Section> =
  { ok: true; value: SectionRows[S] } | { ok: false; issues: ValidationIssue[] };

const SECTION_LABELS: Record<Section, string> = {
  general: 'Datos generales',
  classification: 'Clasificación',
  controlPoints: 'Puntos de Control',
  milestones: 'Hitos',
  raid: 'RAID',
  tests: 'Pruebas',
  benefits: 'Beneficios',
  schedule: 'Cronograma',
  transfer: 'Transferencia y cierre',
  plant: 'Levantamiento',
};

const FIELD_LABELS: Record<string, string> = {
  name: 'Nombre',
  businessOwner: 'Dueño del negocio',
  itBusinessPartner: 'Socio de negocio de TI',
  projectManager: 'Gerente de proyecto',
  sponsor: 'Patrocinador',
  location: 'Ubicación',
  phase: 'Fase actual',
  status: 'Estado',
  startDate: 'Inicio planificado del proyecto',
  plannedEndDate: 'Fin planificado del proyecto',
  approvedBudgetUsd: 'Presupuesto aprobado (USD)',
  executedBudgetUsd: 'Presupuesto ejecutado (USD)',
  scheduleProgressPct: '% avance del cronograma',
  pendingDecision: 'Decisión pendiente',
  statusComment: 'Comentario de estado',
  projectType: 'Tipo de proyecto',
  scheduleMode: 'Modo de cronograma',
  actualStartDate: 'Inicio real',
  actualEndDate: 'Fin real',
  n: 'Punto de Control',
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
  scheduledDate: 'Fecha programada',
  executedDate: 'Fecha de ejecución',
  kpi: 'KPI',
  baseline: 'Línea base',
  target: 'Meta',
  measurementDate: 'Fecha de medición',
  actual: 'Valor real medido',
  techChecklist: 'Lista de verificación de complejidad tecnológica',
  techForced: 'Puntaje forzado a mano',
  ...FACTOR_LABELS,
  ...ANCHOR_LABELS,
};

const RATING_FIELDS = new Set<string>([
  ...Object.keys(FACTOR_LABELS),
  ...Object.keys(ANCHOR_LABELS),
  'probability',
  'impact',
]);
const DATE_FIELDS = new Set([
  'startDate',
  'plannedEndDate',
  'actualStartDate',
  'actualEndDate',
  'plannedDate',
  'actualDate',
  'date',
  'reviewDate',
  'scheduledDate',
  'executedDate',
  'measurementDate',
]);

type PathKey = PropertyKey;

const fieldPath = (section: Section, path: readonly PathKey[]): string =>
  path.reduce<string>(
    (acc, key) => (typeof key === 'number' ? `${acc}[${String(key)}]` : `${acc}.${String(key)}`),
    section,
  );

/** «RAID, fila 2 — Impacto» o «Impacto al negocio», según dónde esté el campo. */
function where(section: Section, path: readonly PathKey[]): string {
  const key = path.at(-1);
  const label = typeof key === 'string' ? (FIELD_LABELS[key] ?? key) : SECTION_LABELS[section];
  const row = path.find((k) => typeof k === 'number');
  return typeof row === 'number' ? `${SECTION_LABELS[section]}, fila ${String(row + 1)} — ${label}` : label;
}

function shapeMessage(section: Section, issue: z.core.$ZodIssue): string {
  const key = issue.path.at(-1);
  const place = where(section, issue.path);
  if (issue.code === 'unrecognized_keys')
    return `${SECTION_LABELS[section]}: campos desconocidos (${issue.keys.join(', ')}).`;
  if (issue.code === 'custom' && issue.message === 'Punto de Control repetido')
    return `${SECTION_LABELS[section]}: hay un Punto de Control repetido.`;
  if (issue.code === 'too_big' && issue.path.length === 0)
    return `${SECTION_LABELS[section]}: hay más filas de las permitidas.`;
  if (issue.path.includes('techChecklist'))
    return `${SECTION_LABELS[section]}: la lista de verificación de complejidad tecnológica debe tener las seis casillas, cada una en sí o no.`;
  if (typeof key === 'string' && RATING_FIELDS.has(key)) return `${place}: la calificación va de 1 a 5.`;
  if (typeof key === 'string' && DATE_FIELDS.has(key))
    return `${place}: no es una fecha válida (AAAA-MM-DD).`;
  if (key === 'name' && section === 'general') return 'El nombre del proyecto es obligatorio.';
  return `${place}: el valor no es válido.`;
}

/** Una fecha `AAAA-MM-DD` que existe en el calendario (no `2027-02-30`). */
const realDate = (iso: string): boolean => {
  const parsed = new Date(`${iso}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === iso;
};

/** Reglas que la forma no ve: fechas reales, fin ≥ inicio, montos ≥ 0, % de 0 a 100, nombre del proyecto no vacío. */
function businessIssues(section: Section, value: unknown, path: PathKey[] = []): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const add = (p: PathKey[], message: string) => issues.push({ field: fieldPath(section, p), message });

  if (Array.isArray(value)) {
    value.forEach((item, i) => issues.push(...businessIssues(section, item, [...path, i])));
    return issues;
  }
  if (typeof value !== 'object' || value === null) return issues;
  const record = value as Record<string, unknown>;

  for (const [key, field] of Object.entries(record)) {
    const p = [...path, key];
    if (DATE_FIELDS.has(key) && typeof field === 'string' && !realDate(field))
      add(p, `${where(section, p)}: no es una fecha válida (AAAA-MM-DD).`);
  }

  if (section === 'general') {
    if (typeof record.name === 'string' && record.name.trim() === '')
      add(['name'], 'El nombre del proyecto es obligatorio.');
    const { startDate, plannedEndDate } = record;
    if (
      typeof startDate === 'string' &&
      typeof plannedEndDate === 'string' &&
      realDate(startDate) &&
      realDate(plannedEndDate) &&
      plannedEndDate < startDate
    )
      add(
        ['plannedEndDate'],
        'El fin planificado del proyecto debe ser igual o posterior al inicio planificado.',
      );
    const { actualStartDate, actualEndDate } = record;
    if (
      typeof actualStartDate === 'string' &&
      typeof actualEndDate === 'string' &&
      realDate(actualStartDate) &&
      realDate(actualEndDate) &&
      actualEndDate < actualStartDate
    )
      add(['actualEndDate'], 'El fin real no puede ser anterior al inicio real.');
    for (const key of ['approvedBudgetUsd', 'executedBudgetUsd'] as const)
      if (typeof record[key] === 'number' && record[key] < 0)
        add([key], `${FIELD_LABELS[key] ?? key}: no puede ser negativo.`);
    const pct = record.scheduleProgressPct;
    if (typeof pct === 'number' && (pct < 0 || pct > 100))
      add(['scheduleProgressPct'], `${FIELD_LABELS.scheduleProgressPct ?? ''}: va de 0 a 100.`);
  }

  return issues;
}

/** Campo del ID de fila por sección: obligatorio y único dentro de la sección (T034, S2 de T024). */
const ROW_ID_FIELDS: Partial<Record<Section, string>> = {
  milestones: 'milestoneId',
  raid: 'itemId',
  tests: 'testId',
};

/**
 * ID vacío o repetido (sin distinguir mayúsculas, recortando espacios), un aviso por fila. Solo dentro de la misma
 * sección: `H-01` y `R-01` conviven. Solo se mira al guardar; abrir un proyecto con ID viejos vacíos no se toca.
 * Una fila cuyo ID no cambió respecto a lo guardado (`stored`, misma posición) queda exenta: así los datos viejos o
 * recuperados sin validar no congelan la sección, y se corrigen fila a fila. Toda fila nueva o cambiada sí cumple.
 */
function rowIdIssues(section: Section, rows: unknown, stored: unknown): ValidationIssue[] {
  const key = ROW_ID_FIELDS[section];
  if (key === undefined || !Array.isArray(rows)) return [];
  // `undefined`: la fila no es un objeto o el ID no es texto (la forma ya lo dice).
  const idOf = (row: unknown): string | undefined => {
    if (typeof row !== 'object' || row === null) return undefined;
    const raw = (row as Record<string, unknown>)[key];
    if (raw === null || raw === undefined) return '';
    return typeof raw === 'string' ? raw.trim() : undefined;
  };
  const ids = rows.map(idOf);
  const lowerAt = (i: number) => ids[i]?.toLowerCase();
  // Una fila cuyo ID no cambió respecto a lo guardado está exenta (datos viejos o recuperados sin validar).
  const exempt = ids.map((id, i) => {
    const storedId = Array.isArray(stored) ? idOf(stored[i]) : undefined;
    return id !== undefined && storedId !== undefined && storedId.toLowerCase() === id.toLowerCase();
  });
  const issues: ValidationIssue[] = [];
  ids.forEach((id, i) => {
    if (id === undefined || exempt[i] === true) return;
    const path: PathKey[] = [i, key];
    const field = fieldPath(section, path);
    if (id === '') {
      issues.push({ field, message: `${where(section, path)}: el ID es obligatorio.` });
      return;
    }
    // Repite si hay otra fila igual antes, o después pero exenta (la fila nueva no puede chocar con una vieja).
    const clash = ids.findIndex(
      (_, j) => j !== i && lowerAt(j) === lowerAt(i) && (j < i || exempt[j] === true),
    );
    if (clash === -1) return;
    issues.push({
      field,
      message: `${where(section, path)}: el ID ${ids[clash] ?? id} ya está en otra fila.`,
    });
  });
  return issues;
}

export function isSection(value: unknown): value is Section {
  return typeof value === 'string' && (SECTIONS as readonly string[]).includes(value);
}

/** Mensaje de un problema de forma del documento de transferencia: en español y sin términos del esquema. */
function transferShapeMessage(issue: z.core.$ZodIssue): string {
  const place =
    issue.path.length === 0 ? '' : ` (${fieldPath('transfer', issue.path).replace(/^transfer\.?/, '')})`;
  if (issue.code === 'unrecognized_keys')
    return `Transferencia y cierre: campos desconocidos (${issue.keys.join(', ')}).`;
  if (issue.code === 'custom') return issue.message;
  if (issue.path[0] === 'signatures') return 'Transferencia y cierre: debe haber exactamente 6 firmas.';
  return `Transferencia y cierre: el valor no es válido${place}.`;
}

/** Tope del documento de transferencia al guardar: 3 MiB en bytes del JSON con sangría (la copia publicada admite 5). */
export const MAX_TRANSFER_CHARS = 3 * 1024 * 1024;

/** La transferencia: la forma (`transferSchema`, estricta) y, con la forma válida, las reglas de `transferIssues`. */
function validateTransfer(rows: unknown): Validated<'transfer'> {
  const parsed = transferSchema.safeParse(rows);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => ({
        field: fieldPath('transfer', issue.path),
        message: transferShapeMessage(issue),
      }))
      .filter((issue, i, all) => all.findIndex((o) => o.field === issue.field) === i);
    return { ok: false, issues };
  }
  // El documento viaja entero en la copia publicada, que los lectores rechazan por encima de 5 MiB (MAX_COPY_BYTES):
  // se frena antes, con margen para el resto del proyecto, para no dejar un respaldo inservible.
  const size = Buffer.byteLength(JSON.stringify(parsed.data, null, 2), 'utf8');
  if (size > MAX_TRANSFER_CHARS)
    return {
      ok: false,
      issues: [
        {
          field: 'transfer',
          message: `La transferencia es demasiado grande para guardarse (${String(Math.ceil(size / 1024))} KB; el máximo es ${String(MAX_TRANSFER_CHARS / 1024)} KB). Acorte los textos más largos.`,
        },
      ],
    };
  const issues = transferIssues(parsed.data).map((i) => ({
    field: `transfer.${i.path}`,
    message: i.message,
  }));
  return issues.length > 0 ? { ok: false, issues } : { ok: true, value: parsed.data };
}

function validatePlant(rows: unknown, port: PlantPort | undefined): Validated<'plant'> {
  if (port === undefined)
    return {
      ok: false,
      issues: [{ field: 'plant', message: 'El módulo de Plantas Nuevas no está disponible.' }],
    };
  const parsed = port.parse(rows);
  return parsed.ok ? { ok: true, value: parsed.value } : { ok: false, issues: parsed.issues };
}

export function validateSection<S extends Section>(
  section: S,
  rows: unknown,
  stored?: unknown,
  /** La forma y las reglas del Levantamiento las pone su módulo. */
  plantPort?: PlantPort,
): Validated<S> {
  if (section === 'transfer') return validateTransfer(rows) as Validated<S>;
  if (section === 'plant') return validatePlant(rows, plantPort) as Validated<S>;
  const schema = SECTION_SCHEMAS[section as Exclude<S, 'transfer' | 'plant'>] as unknown as z.ZodType<
    SectionRows[S]
  >;
  const parsed = schema.safeParse(rows);
  const shape: ValidationIssue[] = parsed.success
    ? []
    : parsed.error.issues
        .map((issue) => ({
          // Un solo aviso para toda la lista de verificación, no uno por casilla.
          field: fieldPath(section, issue.path.includes('techChecklist') ? ['techChecklist'] : issue.path),
          message: shapeMessage(section, issue),
        }))
        .filter((issue, i, all) => all.findIndex((other) => other.field === issue.field) === i);
  // Las reglas de negocio se miran también con errores de forma, para decir todo de una vez.
  // El cronograma tiene sus propias reglas y mensajes (`scheduleIssues`); solo corren con la forma ya válida.
  const business =
    section === 'schedule'
      ? parsed.success
        ? scheduleIssues(
            parsed.data as SectionRows['schedule'],
            stored as SectionRows['schedule'] | undefined,
          ).map((i) => ({ field: i.path, message: i.message }))
        : []
      : [...businessIssues(section, rows), ...rowIdIssues(section, rows, stored)];
  const seen = new Set(shape.map((i) => i.field));
  const issues = [...shape, ...business.filter((i) => !seen.has(i.field))];
  if (issues.length > 0 || !parsed.success) return { ok: false, issues };
  return { ok: true, value: parsed.data };
}
