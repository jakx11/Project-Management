import { z } from 'zod';
import type { PlantIssue, PlantParse } from '../../../shared/plant/types';
import { CATALOG } from './catalog';
import { STORED_ANSWER_IDS } from './rules';
import { CHECKS, DATE_KEYS, MARKS, PRIORITIES, REQUIREMENT_STATUSES, type PlantData } from './types';

// Forma, topes y mensajes del documento `plant` (CA-16). Estricto: un campo desconocido, un tipo o una lista fuera de
// su tope lo rechazan. Lo usan el guardado, la base al leer y la copia publicada.

export const MAX_TEXT = 2000;
export const LIMITS = {
  requirements: 200,
  equipment: 80,
  people: 30,
  tickets: 50,
  assumptions: 30,
  approvals: 10,
  changes: 15,
  areas: 20,
} as const;
/** Tope del documento en caracteres: el del borrador (1 MiB), y deja sitio de sobra en la copia publicada (5 MiB). */
export const MAX_PLANT_CHARS = 1024 * 1024;

const realDay = (iso: string): boolean => {
  const at = new Date(`${iso}T00:00:00.000Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === iso;
};

const string = z.string().max(MAX_TEXT);
const text = string.nullable();
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(realDay)
  .nullable();
const decimal = z.number().finite().min(0).nullable();
const integer = z.number().int().min(0).nullable();
const mark = z.enum(MARKS);
const check = z.enum(CHECKS);
const rows = <T extends z.ZodType>(item: T, max: number) => z.array(item).max(max);
const byKey = <K extends string, T extends z.ZodType>(keys: readonly K[], item: T) =>
  z.strictObject(Object.fromEntries(keys.map((k) => [k, item])) as Record<K, T>);

const itemIds = CATALOG.steps.flatMap((s) => s.items.map((i) => i.id));

export const plantSchema = z.strictObject({
  schemaVersion: z.literal(1),
  info: z.strictObject({
    pid: text,
    plantName: text,
    capacityMw: decimal,
    types: rows(string, 10),
    modality: text,
    sections: integer,
    opsRep: text,
    epcRep: text,
    version: text,
  }),
  dates: byKey(DATE_KEYS, z.strictObject({ date: day, deliveredBy: text, receivedOn: day })),
  answers: z.partialRecord(
    z.enum(STORED_ANSWER_IDS as [string, ...string[]]),
    z.strictObject({ answer: text, detail: text }),
  ),
  checklist: byKey(
    itemIds,
    z.strictObject({ role: text, name: text, due: day, done: day, mark, notes: text }),
  ),
  requirements: rows(
    z.strictObject({
      id: text,
      area: text,
      text,
      origin: text,
      priority: z.enum(PRIORITIES).nullable(),
      verification: text,
      status: z.enum(REQUIREMENT_STATUSES),
      auto: z.boolean(),
      manual: z.boolean().optional(),
      owner: text,
      date: day,
      trace: z.tuple([mark, mark, mark, mark, mark]),
      evidence: text,
      notes: text,
    }),
    LIMITS.requirements,
  ),
  equipment: rows(
    z.strictObject({
      id: text,
      type: text,
      location: text,
      quantity: integer,
      capacity: text,
      brand: text,
      copperPorts: integer,
      fiberPorts: integer,
      poe: text,
      redundancy: text,
      shared: text,
      provider: text,
      status: text,
      description: text,
      notes: text,
    }),
    LIMITS.equipment,
  ),
  people: rows(
    z.strictObject({
      name: text,
      role: text,
      origin: text,
      device: text,
      sap: check,
      prometheus: check,
      autodesk: check,
      office365: check,
      otherAccess: text,
      requiredDate: day,
      status: text,
    }),
    LIMITS.people,
  ),
  tickets: rows(
    z.strictObject({
      esferaId: text,
      date: day,
      requester: text,
      reason: text,
      ipFrom: text,
      ipTo: text,
      network: text,
      ports: text,
      info: text,
      status: text,
      attendedOn: day,
      assignee: text,
      vendor: text,
    }),
    LIMITS.tickets,
  ),
  assumptions: rows(z.strictObject({ id: text, text, owner: text, reviewDate: day }), LIMITS.assumptions),
  approvals: rows(z.strictObject({ role: text, name: text, date: day, signed: check }), LIMITS.approvals),
  changes: rows(
    z.strictObject({ version: text, date: day, description: text, approvedBy: text }),
    LIMITS.changes,
  ),
  areas: rows(string, LIMITS.areas),
});

// --- Mensajes en español -----------------------------------------------------------------------------------------

const SECTIONS: Record<string, string> = {
  info: 'Proyecto',
  dates: 'Fechas',
  answers: 'Cuestionario',
  checklist: 'Checklist',
  requirements: 'Requerimientos',
  equipment: 'Equipos',
  people: 'Personal y equipos',
  tickets: 'Tickets técnicos',
  assumptions: 'Supuestos',
  approvals: 'Aprobaciones',
  changes: 'Cambios',
  areas: 'Áreas',
};

const FIELDS: Record<string, string> = {
  pid: 'Proyecto / PID',
  plantName: 'Planta',
  capacityMw: 'Capacidad (MW)',
  types: 'Tipo de proyecto',
  modality: 'Modalidad de entrega',
  sections: 'N.º de secciones',
  opsRep: 'Representante de Operaciones',
  epcRep: 'Representante EPC',
  version: 'Versión y fecha',
  deliveredBy: 'Entregada por / comentario',
  receivedOn: 'Fecha en que se recibió',
  answer: 'Respuesta',
  detail: 'Detalle / comentario',
  role: 'Rol',
  name: 'Nombre',
  due: 'Fecha compromiso',
  done: 'Fecha real',
  mark: 'Hecho',
  notes: 'Notas',
  date: 'Fecha',
  status: 'Estado',
  priority: 'Prioridad',
  trace: 'Trazabilidad',
  quantity: 'Cantidad',
  copperPorts: 'Puertos de cobre',
  fiberPorts: 'Puertos de fibra',
  requiredDate: 'Fecha requerida',
  attendedOn: 'Fecha de atención',
  reviewDate: 'Revisar el',
  signed: 'Firmado',
};

const DECIMAL_FIELDS = new Set(['capacityMw']);
const INTEGER_FIELDS = new Set(['sections', 'quantity', 'copperPorts', 'fiberPorts']);
const DATE_FIELDS = new Set([
  'date',
  'receivedOn',
  'due',
  'done',
  'requiredDate',
  'attendedOn',
  'reviewDate',
]);

const pathOf = (path: readonly PropertyKey[]): string =>
  path.reduce<string>(
    (acc, key) => (typeof key === 'number' ? `${acc}[${String(key)}]` : `${acc}.${String(key)}`),
    'plant',
  );

/** «Equipos, fila 1 — Cantidad», «Fecha de COD», «Capacidad (MW)». */
function placeOf(path: readonly PropertyKey[]): string {
  const [section, second] = path;
  const last = path.at(-1);
  const sectionName = SECTIONS[String(section)] ?? 'Levantamiento';
  const field = typeof last === 'string' ? (FIELDS[last] ?? SECTIONS[last] ?? last) : sectionName;
  if (section === 'info') return field;
  if (section === 'dates') {
    const name = CATALOG.fechas.find((f) => f.k === second)?.f ?? sectionName;
    if (last !== 'date') return `${name} — ${field}`;
    return second === 'cod' ? 'Fecha de COD' : name;
  }
  if (typeof second === 'number') return `${sectionName}, fila ${String(second + 1)} — ${field}`;
  if (typeof second === 'string') return `${sectionName}, ${second} — ${field}`;
  return sectionName;
}

function messageOf(issue: z.core.$ZodIssue): string {
  const { path } = issue;
  const last = path.at(-1);
  const place = placeOf(path);
  if (issue.code === 'unrecognized_keys') return `${place}: campos desconocidos (${issue.keys.join(', ')}).`;
  if (issue.code === 'too_big' && issue.origin === 'array')
    return `${place}: el máximo ${String(issue.maximum)} de filas está superado.`;
  if (issue.code === 'too_big' && issue.origin === 'string')
    return `${place}: admite como máximo ${String(MAX_TEXT)} caracteres.`;
  if (typeof last === 'string' && path[0] !== 'checklist' && DECIMAL_FIELDS.has(last))
    return `${place}: escribe un número, 0 o más.`;
  if (typeof last === 'string' && INTEGER_FIELDS.has(last))
    return `${place}: escribe un número entero, 0 o más.`;
  if (typeof last === 'string' && DATE_FIELDS.has(last) && !(path[0] === 'checklist' && last === 'mark'))
    return `${place}: no es una fecha válida (AAAA-MM-DD).`;
  return `${place}: el valor no es válido.`;
}

export function parsePlant(raw: unknown): PlantParse {
  const parsed = plantSchema.safeParse(raw);
  if (!parsed.success) {
    const issues: PlantIssue[] = parsed.error.issues
      .map((issue) => ({ field: pathOf(issue.path), message: messageOf(issue) }))
      .filter((issue, i, all) => all.findIndex((o) => o.field === issue.field) === i);
    return { ok: false, issues };
  }
  const size = JSON.stringify(parsed.data).length;
  if (size > MAX_PLANT_CHARS)
    return {
      ok: false,
      issues: [
        {
          field: 'plant',
          message: `El Levantamiento es demasiado grande para guardarse (${String(Math.ceil(size / 1024))} KB; el máximo es ${String(MAX_PLANT_CHARS / 1024)} KB). Acorta los textos más largos.`,
        },
      ],
    };
  return { ok: true, value: parsed.data as unknown as PlantData };
}
