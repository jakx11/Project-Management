import { z } from 'zod';
import {
  ACCEPTANCES,
  CONTRACT_TYPES,
  MODALITIES,
  MONITORED_VALUES,
  PHASE_STATUSES,
  POINT_STATUSES,
  PUNCH_STATUSES,
  SERVICE_CLASSES,
  SEVERITIES,
  type Counters,
  type TransferData,
} from './types';

// Esquema de **forma** del documento de transferencia (plan pmo-transferencia-cierre T416, T417, T420). Estricto:
// un campo desconocido, un tipo o una enumeración fuera de la lista lo rechazan. No limita el largo de los textos ni
// dice si una fecha existe: eso lo dice `transferIssues` (T409) con su mensaje en español. Sí acota lo que no se
// puede dejar abierto en un archivo de la carpeta compartida: el formato de los IDs, cuántos elementos hay y los
// contadores (que nunca pueden quedar por debajo de un ID existente, o un alta reutilizaría un ID quitado).

/** Tope de elementos por lista (puntos, pendientes, contratos, fases, grupos, lecciones). */
export const MAX_ITEMS = 1000;
/** Tope de un contador: lo bastante grande para cualquier uso real y chico para no desbordar nada. */
const MAX_COUNTER = 1_000_000;

const text = z.string().nullable();
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullable();
const idOf = (letter: string) => z.string().regex(new RegExp(`^${letter}-\\d{2,6}$`));
const pointId = idOf('T');
const punchId = idOf('P');
const contractId = idOf('C');
const phaseId = idOf('F');
const groupId = idOf('G');
const percent = z.number().finite().nullable();
const list = <T extends z.ZodType>(item: T) => z.array(item).max(MAX_ITEMS);

const signature = z.strictObject({ role: z.string(), name: text, date: day, signed: z.boolean() });

const counter = z.number().int().min(1).max(MAX_COUNTER);

const base = z.strictObject({
  schemaVersion: z.literal(1),
  delivery: z.strictObject({
    system: text,
    modality: z.enum(MODALITIES).nullable(),
    goLive: day,
    deliveredBy: z.strictObject({ techLead: text, cyberLead: text }),
    receivedBy: z.strictObject({ serviceOwner: text, supportOwner: text, opsTechOwner: text }),
    documentVersion: text,
  }),
  phases: list(
    z.strictObject({
      phaseId,
      name: z.string(),
      scope: text,
      transferDate: day,
      goLiveDate: day,
      status: z.enum(PHASE_STATUSES),
      transferActSigned: z.boolean(),
      transferActDate: day,
      acceptance: z.enum(ACCEPTANCES).nullable(),
      finalActSigned: z.boolean(),
      finalActDate: day,
    }),
  ),
  groups: list(z.strictObject({ groupId, name: z.string() })),
  points: list(
    z.strictObject({
      pointId,
      groupId,
      text: z.string(),
      critical: z.boolean(),
      owner: text,
      phaseId: phaseId.nullable(),
      status: z.enum(POINT_STATUSES),
      date: day,
      evidence: text,
      notes: text,
      suggestedFolder: text,
      isFinalActPoint: z.boolean(),
    }),
  ),
  punchList: list(
    z.strictObject({
      itemId: punchId,
      description: z.string(),
      severity: z.enum(SEVERITIES),
      phaseId: phaseId.nullable(),
      owner: text,
      commitDate: day,
      impact: text,
      status: z.enum(PUNCH_STATUSES),
      closeDate: day,
      notes: text,
    }),
  ),
  contracts: list(
    z.strictObject({
      contractId,
      type: z.enum(CONTRACT_TYPES),
      vendor: text,
      item: z.string(),
      start: day,
      end: day,
      sla: text,
      contact247: text,
      serviceClass: z.enum(SERVICE_CLASSES).nullable(),
      capacity: text,
      deliveryDate: day,
      monitored: z.enum(MONITORED_VALUES).nullable(),
      monitoringDate: day,
      notes: text,
    }),
  ),
  indicators: z.strictObject({
    availabilityPct: percent,
    cyberIncidents: percent,
    scheduleCompliancePct: percent,
    budgetCompliancePct: percent,
    actualCost: percent,
  }),
  signatures: z.tuple([signature, signature, signature, signature, signature, signature]),
  lessons: list(z.strictObject({ topic: z.string(), lesson: z.string(), owner: text, date: day })),
  counters: z.strictObject({
    point: counter,
    punch: counter,
    contract: counter,
    phase: counter,
    group: counter,
  }),
});

const numberOf = (id: string): number => Number(id.slice(2));

/** Cada contador debe quedar **por encima** del mayor ID de su tipo: así un ID quitado nunca se reutiliza. */
const COUNTED: readonly [keyof Counters, (t: z.infer<typeof base>) => string[], string][] = [
  ['point', (t) => t.points.map((p) => p.pointId), 'puntos'],
  ['punch', (t) => t.punchList.map((p) => p.itemId), 'pendientes'],
  ['contract', (t) => t.contracts.map((c) => c.contractId), 'contratos'],
  ['phase', (t) => t.phases.map((f) => f.phaseId), 'fases'],
  ['group', (t) => t.groups.map((g) => g.groupId), 'grupos'],
];

export const transferSchema: z.ZodType<TransferData> = base.superRefine((t, ctx) => {
  for (const [kind, ids, label] of COUNTED) {
    const highest = Math.max(0, ...ids(t).map(numberOf));
    if (t.counters[kind] <= highest)
      ctx.addIssue({
        code: 'custom',
        path: ['counters', kind],
        message: `El contador de ${label} (${String(t.counters[kind])}) no supera el mayor ID existente (${String(highest)}).`,
      });
  }
}) as unknown as z.ZodType<TransferData>;
