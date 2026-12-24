import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ANNEX_A_PARAMS } from '../domain/types';
import type { Project } from '../model';
import { newTransfer } from '../transfer/template';
import type { TransferData } from '../transfer/types';
import { computeProject, toCopyComputed } from './compute';
import { buildPublishedCopy, COPY_MODULE, COPY_SCHEMAS } from './published-copy';

// Ejemplos de la copia publicada v3 (plan pmo-transferencia-cierre T420, CT-18, CT-25): los escribe un script de
// prueba, no a mano, con la misma función que usa la app para publicar. Se regeneran con
//   PULSE_REGENERATE_FIXTURES=1 npx vitest run src/modules/pmo/main/published-copy.fixture.test.ts

export const FIXTURES_ROOT = path.resolve(__dirname, '../../../../fixtures');
const V2_FILE = path.join(FIXTURES_ROOT, 'copia-publicada-v2/ana/pmo-proyecto/P-001.json');
export const V3_DIR = path.join(FIXTURES_ROOT, 'copia-publicada-v3/ana/pmo-proyecto');

/** Una transferencia con datos fijos: algo cumplido, un pendiente Alto y un contrato con fechas. */
export function sampleTransfer(): TransferData {
  const t = newTransfer();
  return {
    ...t,
    delivery: {
      ...t.delivery,
      system: 'Sistema SCADA Planta Umaña',
      modality: 'Definitiva',
      goLive: '2027-02-01',
    },
    points: t.points.map((p, i) => (i < 12 ? { ...p, status: 'cumplido', date: '2027-02-10' } : p)),
    punchList: [
      {
        itemId: 'P-01',
        description: 'Falta la prueba de conmutación del enlace',
        severity: 'Alta',
        phaseId: null,
        owner: 'Luis Mora',
        commitDate: '2027-03-15',
        impact: null,
        status: 'Abierto',
        closeDate: null,
        notes: null,
      },
    ],
    contracts: t.contracts.map((c, i) =>
      i === 0 ? { ...c, vendor: 'Proveedor Uno', start: '2027-02-01', end: '2028-02-01' } : c,
    ),
    counters: { ...t.counters, punch: 2 },
  };
}

/** El proyecto del ejemplo v2 (P-001, con cronograma), sin transferencia. */
export function baseProject(): { project: Project; meta: { author: string; publishedAt: string } } {
  const raw = JSON.parse(readFileSync(V2_FILE, 'utf8')) as {
    meta: { author: string; publishedAt: string; projectId: string };
    data: Omit<Project, 'id' | 'transfer'>;
  };
  const parsed = COPY_SCHEMAS[2]?.parse(raw);
  if (parsed === undefined) throw new Error('El esquema v2 debe existir');
  const project: Project = {
    id: raw.meta.projectId,
    ...parsed.data,
    transfer: null,
    plant: null,
    publicationStatus: 'Publicado',
    lastPublishedAt: raw.meta.publishedAt,
    paramsSnapshot: ANNEX_A_PARAMS,
    lastLevel: null,
    createdAt: raw.meta.publishedAt,
    updatedAt: raw.meta.publishedAt,
  };
  return { project, meta: raw.meta };
}

/** La copia que la app escribiría hoy para ese proyecto, como JSON. */
export function copyJsonOf(project: Project, today = '2027-03-01'): Record<string, unknown> {
  const { meta } = baseProject();
  const copy = buildPublishedCopy(project, {
    computed: toCopyComputed(computeProject(project, ANNEX_A_PARAMS, today)),
    paramsUsed: ANNEX_A_PARAMS,
    author: meta.author,
    publishedAt: meta.publishedAt,
    appVersion: '0.1.0',
  });
  return JSON.parse(JSON.stringify(copy)) as Record<string, unknown>;
}

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- documento roto a propósito

/** Cada ejemplo ilegible rompe una cosa distinta en el documento de la transferencia (CT-25). */
export const BROKEN: readonly [id: string, label: string, break_: (t: Doc) => void][] = [
  ['P-002', 'campo faltante', (t) => delete t.indicators],
  ['P-003', 'tipo equivocado', (t) => (t.points[0].critical = 'sí')],
  ['P-004', 'fecha mal escrita', (t) => (t.points[0].date = '01/02/2027')],
  ['P-005', 'enumeración fuera de la lista', (t) => (t.points[0].status = 'listo')],
  ['P-006', 'texto demasiado largo', (t) => (t.points[0].text = 'x'.repeat(2001))],
];

/** Nombre de archivo → contenido de cada ejemplo v3. */
export function v3Fixtures(): Record<string, string> {
  const { project } = baseProject();
  const out: Record<string, string> = {};
  const write = (id: string, json: Record<string, unknown>) => {
    const meta = json.meta as Record<string, unknown>;
    out[`${id}.json`] = `${JSON.stringify({ ...json, meta: { ...meta, projectId: id } }, null, 2)}\n`;
  };
  write('P-001', copyJsonOf({ ...project, transfer: sampleTransfer() }));
  for (const [id, , breakIt] of BROKEN) {
    const json = copyJsonOf({ ...project, transfer: sampleTransfer() }) as Doc;
    breakIt(json.data.transfer as Doc);
    write(id, json);
  }
  // Una v3 cuyo documento de transferencia es `null` (por ejemplo, de una versión futura que la quite): se lee sin ella.
  const noTransfer = copyJsonOf({ ...project, transfer: sampleTransfer() }) as Doc;
  noTransfer.data.transfer = null;
  delete noTransfer.computed.transfer;
  write('P-007', noTransfer);
  return out;
}

export { COPY_MODULE };

/** Quita de un registro los campos de la 1.2 (modo de cronograma y fechas reales): la forma de antes. */
export function withoutScheduleFields<T extends object>(
  general: T,
): Omit<T, 'scheduleMode' | 'actualStartDate' | 'actualEndDate'> {
  return Object.fromEntries(
    Object.entries(general).filter(
      ([k]) => !['scheduleMode', 'actualStartDate', 'actualEndDate'].includes(k),
    ),
  ) as never;
}
