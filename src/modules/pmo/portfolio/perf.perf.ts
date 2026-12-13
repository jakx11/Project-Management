import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  benefitsByProject,
  benefitsByType,
  calendarEntries,
  lifecycleCounts,
  milestoneAlerts,
  nextControlPoints,
  resolveVigentes,
  riskMatrix,
  scatterPoints,
  summarize,
  topRisks,
} from './aggregate';
import { NO_FILTERS } from './aggregate-types';
import { COPY_MODULE, COPY_SCHEMAS } from '../main/published-copy';
import { readTeamFolder } from '../../../shared/team-folder/read';
import { createLoaderState, loadPortfolio } from './loader';
import { buildWorkbook, sampleProject } from './test-fixtures';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { digest } from '../transfer/digest';
import { TransferPanel } from '../ui/portfolio/TransferPanel';
import { createRng, randomTransfer } from '../transfer/test-fixtures';

// Rendimiento (T113, AC13): 200 proyectos mezclados (libros originales con varios proyectos, libros exportados de uno
// y copias JSON) en una carpeta temporal REAL cargan y se agregan en 5 s o menos; la segunda carga, con la caché,
// no relee ningún archivo y es mucho más rápida. Los tiempos reales se imprimen en la salida de la prueba.

const ROOT = path.resolve(__dirname, '../../../..');
const COPY_TEMPLATE = readFileSync(
  path.join(ROOT, 'fixtures/copia-publicada-v1/ana/pmo-proyecto/P-001.json'),
  'utf8',
);

const ORIGINALS = 4;
const PER_ORIGINAL = 20; // 80 proyectos
const EXPORTED = 60;
const COPIES = 60;
const TOTAL = ORIGINALS * PER_ORIGINAL + EXPORTED + COPIES; // 200
const BUDGET_MS = 5_000;

const id = (n: number) => `P-${String(n).padStart(3, '0')}`;

let dir: string;

beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-perf-'));
  let n = 1;
  for (let b = 0; b < ORIGINALS; b++) {
    const projects = Array.from({ length: PER_ORIGINAL }, () => sampleProject(id(n++)));
    const bytes = await buildWorkbook({ layout: 'original', projects, author: `Original ${String(b + 1)}` });
    writeFileSync(path.join(dir, `0${String(b + 1)}_PULSE_Herramienta_de_Proyectos.xlsx`), bytes);
  }
  mkdirSync(path.join(dir, 'exportados'));
  for (let e = 0; e < EXPORTED; e++) {
    const pid = id(n++);
    const bytes = await buildWorkbook({
      layout: 'app',
      projects: [sampleProject(pid)],
      author: `exporta.${String(e)}`,
    });
    writeFileSync(path.join(dir, 'exportados', `${pid}.xlsx`), bytes);
  }
  for (let c = 0; c < COPIES; c++) {
    const pid = id(n++);
    const author = `copia.${String(c)}`;
    const folder = path.join(dir, author, 'pmo-proyecto');
    mkdirSync(folder, { recursive: true });
    const copy = JSON.parse(COPY_TEMPLATE) as { meta: { projectId: string; author: string } };
    copy.meta.projectId = pid;
    copy.meta.author = author;
    writeFileSync(path.join(folder, `${pid}.json`), JSON.stringify(copy));
  }
}, 120_000);

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('rendimiento del Portafolio con 200 proyectos mezclados (AC13)', () => {
  it('carga y agrega en 5 s o menos; la segunda carga con caché no relee y es mucho más rápida', async () => {
    const opts = { cutoff: '2027-03-01', filters: NO_FILTERS, includeClosed: true };
    const aggregates = (projects: Awaited<ReturnType<typeof loadPortfolio>>['projects']) => {
      summarize(projects, opts);
      scatterPoints(projects, opts);
      lifecycleCounts(projects, opts);
      nextControlPoints(projects, opts);
      topRisks(projects, opts);
      riskMatrix(projects, opts);
      calendarEntries(projects, opts);
      milestoneAlerts(projects, opts);
      benefitsByType(projects, opts);
      benefitsByProject(projects, opts);
    };

    let reads = 0;
    const io = {
      readBytes: (file: string) => {
        reads += 1;
        return readFile(file);
      },
    };
    const state = createLoaderState();

    const t0 = performance.now();
    const first = await loadPortfolio(dir, { io, state });
    const t1 = performance.now();
    aggregates(first.projects);
    const t2 = performance.now();

    expect(first.problems).toEqual([]);
    expect(first.projects).toHaveLength(TOTAL);
    expect(first.files).toHaveLength(ORIGINALS + EXPORTED + COPIES);
    expect(reads).toBe(ORIGINALS + EXPORTED + COPIES);

    const readsBefore = reads;
    const t3 = performance.now();
    const second = await loadPortfolio(dir, { io, state });
    const t4 = performance.now();
    aggregates(second.projects);
    const t5 = performance.now();

    const cold = t2 - t0;
    const warm = t5 - t3;
    process.stdout.write(
      `[perf] ${String(TOTAL)} proyectos en ${String(first.files.length)} archivos · carga fría ${(t1 - t0).toFixed(0)} ms + agregados ${(t2 - t1).toFixed(0)} ms = ${cold.toFixed(0)} ms · carga con caché ${(t4 - t3).toFixed(0)} ms + agregados ${(t5 - t4).toFixed(0)} ms = ${warm.toFixed(0)} ms
`,
    );

    expect(cold).toBeLessThanOrEqual(BUDGET_MS);
    expect(reads).toBe(readsBefore); // la segunda carga no relee ningún archivo
    expect(second.projects).toHaveLength(TOTAL);
    expect(warm).toBeLessThan(cold / 4);
  }, 60_000);
});

// T326 (pmo-cronograma, R5): el tramo de esquema del Tablero con copias v2 de 250 tareas. Lee, parsea y valida 200
// copias (cada una con cronograma lleno) con la tabla de versiones real; la meta es 2,5 s o menos (CR-46).
describe('esquema v2: 200 copias de 250 tareas (T326, R5, CR-46)', () => {
  const SCHEMA_BUDGET_MS = 2_500;
  let v2Dir: string;
  let bytes = 0;

  beforeAll(() => {
    v2Dir = mkdtempSync(path.join(tmpdir(), 'pulse-perf-v2-'));
    const template = JSON.parse(
      readFileSync(path.join(ROOT, 'fixtures/copia-publicada-v2/ana/pmo-proyecto/P-001.json'), 'utf8'),
    ) as {
      meta: { projectId: string; author: string };
      data: { schedule: { tasks: Record<string, unknown>[] } };
    };
    const base = template.data.schedule.tasks[0] as Record<string, unknown>;
    template.data.schedule.tasks = Array.from({ length: 250 }, (_, i) => ({
      ...base,
      id: `T-${String(i + 1).padStart(3, '0')}`,
      phase: (i % 7) + 1,
      activity: `Actividad ${String(i + 1)} del cronograma de ejemplo`,
      dependsOn: null,
      progressPct: i % 101,
    }));
    for (let c = 0; c < 200; c++) {
      const pid = id(c + 1);
      const author = `copia.${String(c)}`;
      const folder = path.join(v2Dir, author, 'pmo-proyecto');
      mkdirSync(folder, { recursive: true });
      template.meta.projectId = pid;
      template.meta.author = author;
      const text = JSON.stringify(template);
      bytes += text.length;
      writeFileSync(path.join(folder, `${pid}.json`), text);
    }
  }, 120_000);

  afterAll(() => {
    rmSync(v2Dir, { recursive: true, force: true });
  });

  it(`lee, parsea y valida en ${String(SCHEMA_BUDGET_MS)} ms o menos`, () => {
    const t0 = performance.now();
    const read = readTeamFolder(v2Dir, { module: COPY_MODULE, schemas: COPY_SCHEMAS });
    const ms = performance.now() - t0;
    console.log(
      `[T326] esquema v2: ${String(read.copies.length)} copias de 250 tareas (${(bytes / 1_048_576).toFixed(1)} MiB) en ${ms.toFixed(0)} ms`,
    );
    expect(read.problems).toEqual([]);
    expect(read.copies).toHaveLength(200);
    expect(ms).toBeLessThanOrEqual(SCHEMA_BUDGET_MS);
  });
});

// T358 (pmo-cronograma, CR-46): el Tablero completo con 200 copias v2 de 250 tareas (una de cada veinte, hito: 13 por proyecto), en una
// carpeta temporal REAL: carga en frío (lectura, esquema, normalizado con digest, fusión) más hitos y % vigentes y los
// agregados, en 5 s o menos (meta 3,5 s); el tramo de esquema en 2,5 s; y lo que el cronograma añade a lo que viaja
// por IPC (`scheduleDigest` de cada proyecto) en 1 MB o menos. Cada hito del digest pesa unos 240 bytes: con 1 hito
// de cada 10 tareas (25 por proyecto) el digest llegó a 1,19 MiB (medido 2026-12-09), por encima del presupuesto.
describe('Tablero con 200 copias v2 de 250 tareas (T358, CR-46)', () => {
  const COLD_BUDGET_MS = 5_000;
  const COLD_GOAL_MS = 3_500;
  const SCHEMA_BUDGET_MS = 2_500;
  const IPC_EXTRA_BYTES = 1_048_576;
  let dir2: string;

  beforeAll(() => {
    dir2 = mkdtempSync(path.join(tmpdir(), 'pulse-perf-t358-'));
    const template = JSON.parse(
      readFileSync(path.join(ROOT, 'fixtures/copia-publicada-v2/ana/pmo-proyecto/P-001.json'), 'utf8'),
    ) as {
      meta: { projectId: string; author: string };
      data: { schedule: { tasks: Record<string, unknown>[] } };
    };
    const base = template.data.schedule.tasks[0] as Record<string, unknown>;
    template.data.schedule.tasks = Array.from({ length: 250 }, (_, i) => ({
      ...base,
      id: `T-${String(i + 1).padStart(3, '0')}`,
      phase: (i % 7) + 1,
      activity: `Actividad ${String(i + 1)} del cronograma de ejemplo`,
      dependsOn: null,
      isMilestone: i % 20 === 0,
      acceptanceCriteria: i % 20 === 0 ? `Criterio de aceptación del hito ${String(i + 1)}` : null,
      plannedStart: '2027-02-01',
      plannedEnd: '2027-03-15',
      progressPct: i % 101,
    }));
    for (let c = 0; c < 200; c++) {
      const pid = id(c + 1);
      const author = `copia.${String(c)}`;
      const folder = path.join(dir2, author, 'pmo-proyecto');
      mkdirSync(folder, { recursive: true });
      template.meta.projectId = pid;
      template.meta.author = author;
      writeFileSync(path.join(folder, `${pid}.json`), JSON.stringify(template));
    }
  }, 120_000);

  afterAll(() => {
    rmSync(dir2, { recursive: true, force: true });
  });

  it('carga en frío hasta los agregados ≤ 5 s, esquema ≤ 2 500 ms y carga útil extra por IPC ≤ 1 MB', async () => {
    const opts = { cutoff: '2027-03-20', filters: NO_FILTERS, includeClosed: true };

    const s0 = performance.now();
    const schema = readTeamFolder(dir2, { module: COPY_MODULE, schemas: COPY_SCHEMAS });
    const schemaMs = performance.now() - s0;
    expect(schema.copies).toHaveLength(200);

    const t0 = performance.now();
    const loaded = await loadPortfolio(dir2, { state: createLoaderState() });
    const t1 = performance.now();
    const projects = resolveVigentes(loaded.projects, opts.cutoff);
    summarize(projects, opts);
    scatterPoints(projects, opts);
    lifecycleCounts(projects, opts);
    nextControlPoints(projects, opts);
    topRisks(projects, opts);
    riskMatrix(projects, opts);
    calendarEntries(projects, opts);
    milestoneAlerts(projects, opts);
    benefitsByType(projects, opts);
    benefitsByProject(projects, opts);
    const t2 = performance.now();

    const extra = Buffer.byteLength(JSON.stringify(loaded.projects.map((p) => p.scheduleDigest)));
    const total = Buffer.byteLength(JSON.stringify(loaded));
    const cold = t2 - t0;
    process.stdout.write(
      `[T358] 200 copias v2 × 250 tareas · esquema ${schemaMs.toFixed(0)} ms · carga ${(t1 - t0).toFixed(0)} ms + vigentes y agregados ${(t2 - t1).toFixed(0)} ms = ${cold.toFixed(0)} ms (meta ${String(COLD_GOAL_MS)}) · digest por IPC ${(extra / 1024).toFixed(0)} KiB de ${(total / 1_048_576).toFixed(2)} MiB
`,
    );

    expect(loaded.problems).toEqual([]);
    expect(loaded.projects).toHaveLength(200);
    expect(loaded.projects.every((p) => p.scheduleDigest?.taskCount === 250)).toBe(true);
    expect(projects[0]?.milestones).toHaveLength(13);
    expect(schemaMs).toBeLessThanOrEqual(SCHEMA_BUDGET_MS);
    expect(cold).toBeLessThanOrEqual(COLD_BUDGET_MS);
    expect(extra).toBeLessThanOrEqual(IPC_EXTRA_BYTES);
  }, 60_000);
});

// T438 (pmo-transferencia-cierre, R3, CT-20): primer corte, antes del panel. 200 copias v3 con transferencia de 80
// puntos, 60 pendientes y 60 contratos y cronograma de 250 tareas, en una carpeta temporal REAL: leer, analizar,
// validar (tabla de versiones real, con la transferencia en su segundo paso) y sacar el `digest` en 5 s o menos
// (meta 3,5 s). Si no cumple, T439 precalcula el digest en `computed.transfer`.
describe('transferencia: 200 copias v3 (T438, R3, CT-20)', () => {
  const BUDGET_MS = 5_000;
  const GOAL_MS = 3_500;
  let v3Dir: string;
  let bytes = 0;

  beforeAll(() => {
    v3Dir = mkdtempSync(path.join(tmpdir(), 'pulse-perf-v3-'));
    const template = JSON.parse(
      readFileSync(path.join(ROOT, 'fixtures/copia-publicada-v3/ana/pmo-proyecto/P-001.json'), 'utf8'),
    ) as {
      meta: { projectId: string; author: string };
      data: { schedule: { tasks: Record<string, unknown>[] }; transfer: unknown };
    };
    const base = (
      JSON.parse(
        readFileSync(path.join(ROOT, 'fixtures/copia-publicada-v2/ana/pmo-proyecto/P-001.json'), 'utf8'),
      ) as { data: { schedule: { tasks: Record<string, unknown>[] } } }
    ).data.schedule.tasks[0] as Record<string, unknown>;
    template.data.schedule.tasks = Array.from({ length: 250 }, (_, i) => ({
      ...base,
      id: `T-${String(i + 1).padStart(3, '0')}`,
      phase: (i % 7) + 1,
      activity: `Actividad ${String(i + 1)} del cronograma de ejemplo`,
      dependsOn: null,
      progressPct: i % 101,
    }));
    template.data.transfer = randomTransfer(createRng(438), { points: 80, punch: 60, contracts: 60 });
    for (let c = 0; c < 200; c++) {
      const pid = id(c + 1);
      const author = `copia.${String(c)}`;
      const folder = path.join(v3Dir, author, 'pmo-proyecto');
      mkdirSync(folder, { recursive: true });
      template.meta.projectId = pid;
      template.meta.author = author;
      const text = JSON.stringify(template);
      bytes += text.length;
      writeFileSync(path.join(folder, `${pid}.json`), text);
    }
  }, 120_000);

  afterAll(() => {
    rmSync(v3Dir, { recursive: true, force: true });
  });

  it(`lee, analiza, valida y saca el digest en ${String(BUDGET_MS)} ms o menos (transferencia)`, () => {
    const t0 = performance.now();
    const read = readTeamFolder(v3Dir, { module: COPY_MODULE, schemas: COPY_SCHEMAS });
    const t1 = performance.now();
    const digests = read.copies.map((c) => (c.copy.transfer === null ? null : digest(c.copy.transfer)));
    const t2 = performance.now();
    const total = t2 - t0;
    process.stdout.write(
      `[T438] transferencia: ${String(read.copies.length)} copias v3 (${(bytes / 1_048_576).toFixed(1)} MiB) · leer, analizar y validar ${(t1 - t0).toFixed(0)} ms + digest ${(t2 - t1).toFixed(0)} ms = ${total.toFixed(0)} ms (meta ${String(GOAL_MS)}, tope ${String(BUDGET_MS)})
`,
    );
    expect(read.problems).toEqual([]);
    expect(read.copies).toHaveLength(200);
    expect(digests.every((d) => d !== null)).toBe(true);
    expect(read.copies.every((c) => c.copy.transferIssue === null)).toBe(true);
    expect(total).toBeLessThanOrEqual(BUDGET_MS);
  });

  // T443: el Tablero completo con el panel montado (carga en frío con digest, agregados y el panel de 200 filas).
  it(`T443: Tablero con 200 copias v3 y el panel montado ≤ ${String(BUDGET_MS)} ms (meta ${String(GOAL_MS)})`, async () => {
    const opts = { cutoff: '2027-03-01', filters: NO_FILTERS, includeClosed: true };
    const t0 = performance.now();
    const loaded = await loadPortfolio(v3Dir, { state: createLoaderState() });
    const t1 = performance.now();
    const projects = resolveVigentes(loaded.projects, opts.cutoff);
    const summary = summarize(projects, opts);
    scatterPoints(projects, opts);
    lifecycleCounts(projects, opts);
    nextControlPoints(projects, opts);
    topRisks(projects, opts);
    riskMatrix(projects, opts);
    calendarEntries(projects, opts);
    milestoneAlerts(projects, opts);
    benefitsByType(projects, opts);
    benefitsByProject(projects, opts);
    const t2 = performance.now();
    const html = renderToString(createElement(TransferPanel, { summary, openProject: () => undefined }));
    const t3 = performance.now();
    const total = t3 - t0;
    process.stdout.write(
      `[T443] transferencia: Tablero con 200 copias v3 · carga ${(t1 - t0).toFixed(0)} ms + agregados ${(t2 - t1).toFixed(0)} ms + panel (200 filas) ${(t3 - t2).toFixed(0)} ms = ${total.toFixed(0)} ms (meta ${String(GOAL_MS)}, tope ${String(BUDGET_MS)})
`,
    );
    expect(loaded.problems).toEqual([]);
    expect(loaded.projects).toHaveLength(200);
    expect(summary.rows.every((r) => r.transfer !== null)).toBe(true);
    expect((html.match(/<tr/g) ?? []).length).toBe(201);
    expect(total).toBeLessThanOrEqual(BUDGET_MS);
  });
});
