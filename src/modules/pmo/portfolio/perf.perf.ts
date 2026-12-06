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
  riskMatrix,
  scatterPoints,
  summarize,
  topRisks,
} from './aggregate';
import { NO_FILTERS } from './aggregate-types';
import { createLoaderState, loadPortfolio } from './loader';
import { buildWorkbook, sampleProject } from './test-fixtures';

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
