import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { createIdService, readPublishedIds } from '../main/ids';
import { readTeamParams } from '../main/params';
import { createPublisher } from '../main/publisher';
import { createProjectRepository } from '../main/repository';
import { pmoMigrations } from '../main/schema';
import { createProjectService, makeBuildCopy } from '../main/service';
import { buildWorkbook, sampleProject } from '../portfolio/test-fixtures';
import { emptySchedule } from '../schedule/types';
import { readBook } from './read-book';
import { createImportService, type ImportService } from './service';
import type { Selection } from './types';

// Rendimiento de la importación (T224, plan pmo-importacion §5 y R7): un libro original de 200 proyectos (100 ya en la
// app con datos a medias, 100 nuevos) produce su vista previa en 5 s o menos y se aplica (una transacción, 200 copias
// publicadas) en 5 s o menos. SQLite, carpeta del equipo y libro reales en una carpeta temporal. Los tiempos se
// imprimen en la salida.

const TOTAL = 200;
const BUDGET_MS = 5_000;
const NOW = '2027-03-01T10:00:00.000Z';
const id = (n: number) => `P-${String(n).padStart(3, '0')}`;

let dir: string;
let db: DatabaseSync;
let importer: ImportService;
let book: string;

beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-import-perf-'));
  const team = path.join(dir, 'equipo');
  mkdirSync(team);
  db = openDatabase(path.join(dir, 'pulse.db'));
  const migrated = migrate(db, pmoMigrations);
  if (!migrated.ok) throw new Error(migrated.message);
  const repo = createProjectRepository(db, () => NOW);
  const publisher = createPublisher({
    repo,
    destination: () => ({ teamFolder: team, subfolder: 'ana' }),
    now: () => NOW,
    buildCopy: makeBuildCopy({
      currentParams: () => readTeamParams(team).params,
      author: 'ana.perez',
      appVersion: '0.1.0',
      now: () => NOW,
      today: () => '2027-03-01',
    }),
  });
  const ids = createIdService({ repo, readCopies: () => readPublishedIds(team) });
  const projects = createProjectService({
    repo,
    ids,
    publisher,
    teamParams: () => readTeamParams(team),
    author: 'ana.perez',
    today: () => '2027-03-01',
  });
  // La mitad ya está en la app, solo con los datos generales (el libro trae el resto).
  repo.writeImport(
    Array.from({ length: TOTAL / 2 }, (_, i) => {
      const sample = sampleProject(id(i + 1));
      return {
        kind: 'create' as const,
        id: sample.id,
        data: {
          ...sample,
          schedule: emptySchedule(),
          transfer: null,
          plant: null,
          general: { ...sample.general, businessOwner: null },
          classification: {
            factors: {
              businessImpact: null,
              techComplexity: null,
              implementationComplexity: null,
              dependencies: null,
              operationalCriticality: null,
              areasInvolved: null,
              vendorCount: null,
              residualRisk: null,
            },
            techChecklist: null,
            techForced: false,
            anchors: { cyber: null, ot: null, regulatory: null, continuity: null },
          },
          controlPoints: [],
          milestones: [],
          raid: [],
          tests: [],
          benefits: [],
        },
      };
    }),
  );
  book = path.join(dir, 'PULSE_200.xlsx');
  const projectsInBook = Array.from({ length: TOTAL }, (_, i) => sampleProject(id(i + 1)));
  writeFileSync(
    book,
    await buildWorkbook({ layout: 'original', projects: projectsInBook, idRange: [1, 999] }),
  );
  importer = createImportService({
    repo,
    today: () => '2027-03-10',
    ids,
    refresh: (pid) => projects.refresh(pid),
    unpublish: (pid) => publisher.unpublish(pid),
    teamParams: () => readTeamParams(team).params,
    hasTeamFolder: () => true,
    readBook,
    chooseWorkbook: () => Promise.resolve(book),
    revision: () => 0,
    now: () => Date.now(),
    newToken: () => randomUUID(),
  });
}, 60_000);

afterAll(() => {
  if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('rendimiento de la importación (T224, R7)', () => {
  it(`un libro de ${String(TOTAL)} proyectos: vista previa ≤ 5 s y aplicar ≤ 5 s`, async () => {
    const t0 = performance.now();
    const preview = await importer.inspect({ target: null });
    const inspectMs = performance.now() - t0;
    if (!preview.ok || 'canceled' in preview.value) throw new Error(JSON.stringify(preview));
    expect(preview.value.projects).toHaveLength(TOTAL);

    const selections: Selection[] = preview.value.projects.map((p) => ({
      sourceId: p.sourceId,
      action: p.state === 'new' ? 'create' : 'complete',
    }));
    const t1 = performance.now();
    const result = importer.apply({ token: preview.value.token, selections, continueOnFailure: false });
    const applyMs = performance.now() - t1;
    if (!result.ok) throw new Error(JSON.stringify(result));

    process.stdout.write(
      `[perf] importación de ${String(TOTAL)} proyectos: vista previa ${inspectMs.toFixed(0)} ms · aplicar ${applyMs.toFixed(0)} ms
`,
    );
    expect(result.value.failed).toEqual([]);
    expect(result.value.applied).toHaveLength(TOTAL);
    expect(result.value.applied.filter((a) => a.kind === 'completed')).toHaveLength(TOTAL / 2);
    expect(inspectMs).toBeLessThanOrEqual(BUDGET_MS);
    expect(applyMs).toBeLessThanOrEqual(BUDGET_MS);
  });
});
