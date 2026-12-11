import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { ANNEX_A_PARAMS } from '../domain/types';
import { PARAMS_FILE, readTeamParams, saveTeamParams } from '../main/params';
import { createProjectRepository, type ProjectRepository } from '../main/repository';
import { pmoMigrations } from '../main/schema';
import { SECTIONS, type Project, type SectionRows } from '../model';
import { composeWrites } from './compose';
import { planImport } from './plan';
import { CASES, createRng, randomCase } from './test-generator';
import { checkElements, checkFields, checkValid, view } from './test-oracle';

// T222 — propiedad AC4 contra la BASE REAL (capa con base de §5): el mismo generador con semilla de T208 y las mismas
// afirmaciones que la capa pura (T212), pero escribiendo con `repo.writeImport` en SQLite y releyendo con `repo.get`,
// para atrapar lo que la escritura pudiera alterar. Más AC10: los Parámetros del equipo no cambian.

const SEED = 20261207;

let dir: string;
let team: string;
let db: DatabaseSync;
let repo: ProjectRepository;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-import-prop-'));
  team = path.join(dir, 'equipo');
  mkdirSync(team);
  db = openDatabase(path.join(dir, 'pulse.db'));
  const migrated = migrate(db, pmoMigrations);
  if (!migrated.ok) throw new Error(migrated.message);
  repo = createProjectRepository(db, () => '2027-01-04T10:00:00.000Z');
});
afterEach(() => {
  if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
});

const rowsOf = (p: Project): SectionRows =>
  Object.fromEntries(SECTIONS.map((section) => [section, p[section]])) as unknown as SectionRows;

describe('AC4, AC5, AC10, EDGE-2 — propiedad con la base real (200 casos, semilla fija)', () => {
  it(`las seis afirmaciones de §5 se cumplen escribiendo y releyendo de SQLite (semilla ${String(SEED)})`, () => {
    const params = { ...ANNEX_A_PARAMS, budgetRanges: [100_000, 200_000, 300_000, 400_000] as const };
    expect(saveTeamParams(team, { ...params, budgetRanges: [...params.budgetRanges] }, 'ana', 'x').ok).toBe(
      true,
    );
    const paramsFile = path.join(team, PARAMS_FILE);
    const paramsBefore = { read: readTeamParams(team), bytes: readFileSync(paramsFile) };

    const rng = createRng(SEED);
    let completed = 0;
    for (let i = 0; i < CASES; i += 1) {
      const { app, book } = randomCase(rng);
      const id = `P-${String(i + 1).padStart(3, '0')}`;
      try {
        // A: el proyecto de la app tal como lo guarda y lo devuelve la base.
        repo.writeImport([{ kind: 'create', id, data: rowsOf(app) }]);
        const stored = repo.get(id) as Project;
        const teamParams = readTeamParams(team).params;
        const [plan] = planImport([{ ...book, sourceId: id }], view([stored]), teamParams, { complete: id });
        if (plan === undefined) throw new Error('sin plan');

        if (plan.choices.includes('complete')) {
          const write = composeWrites(plan, { sourceId: id, action: 'complete' });
          repo.writeImport([write]);
          completed += 1;
          if (write.kind === 'complete') checkValid(stored, write.sections); // (6) lo escrito valida
        }
        const result = repo.get(id) as Project;

        checkFields(stored, result); // (1) y (4)
        checkElements(stored, result); // (2) y (3)
        // (6) lo que quedó en la base valida sección por sección, releído.
        checkValid(stored, rowsOf(result));
        // (5) idempotencia sobre lo releído de la base.
        const [again] = planImport([{ ...book, sourceId: id }], view([result]), teamParams, { complete: id });
        expect(again?.state, 'segunda importación').toBe('upToDate');
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`Falla con la semilla ${String(SEED)}, caso ${String(i)} (${id}): ${message}`, {
          cause: error,
        });
      }
    }
    expect(completed).toBeGreaterThan(CASES / 2);
    // AC10: la importación nunca escribe en los Parámetros del equipo.
    expect(readTeamParams(team)).toEqual(paramsBefore.read);
    expect(readFileSync(paramsFile)).toEqual(paramsBefore.bytes);
  });
});
