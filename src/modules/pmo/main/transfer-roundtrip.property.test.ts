import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import type { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, it } from 'vitest';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { sameProjectData } from '../import/test-compare';
import type { Project } from '../model';
import { addGroup, addPoint, nextId, removeGroup, removePhase, removePoint } from '../transfer/edit';
import { createRng, must, randomTransfer } from '../transfer/test-fixtures';
import type { TransferData } from '../transfer/types';
import { readCopy } from './published-copy';
import { createProjectRepository, type ProjectRepository } from './repository';
import { pmoMigrations } from './schema';
import { baseProject, copyJsonOf } from './test-copy-v3';

// T422 · propiedad de ida y vuelta (semilla fija, 100 casos, sin librería): publicar un proyecto y recuperarlo desde su
// copia devuelve los mismos datos, con y sin transferencia, y un ID quitado no se reutiliza tras recuperar.

const CASES = 100;
const SEED = 422;
const dir = mkdtempSync(path.join(tmpdir(), 'pulse-roundtrip-'));
let n = 0;
const dbs: DatabaseSync[] = [];
afterAll(() => {
  for (const db of dbs) if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
});

function freshRepo(): ProjectRepository {
  const db = openDatabase(path.join(dir, `r${String((n += 1))}.db`));
  dbs.push(db);
  const migrated = migrate(db, pmoMigrations);
  if (!migrated.ok) throw new Error(migrated.message);
  return createProjectRepository(db, () => '2027-03-01T10:00:00.000Z');
}

/** El generador de `transfer/` deja el contador de fases en el de la plantilla: aquí se cuadra con las fases que hay. */
function consistent(t: TransferData): TransferData {
  const highest = Math.max(0, ...t.phases.map((f) => Number(f.phaseId.slice(2))));
  return { ...t, counters: { ...t.counters, phase: highest + 1 } };
}

/** Ediciones al azar que quitan y agregan elementos: los contadores deben sobrevivir al viaje. */
function edited(rng: () => number, t0: TransferData): TransferData {
  let t = consistent(t0);
  const steps = Math.floor(rng() * 6);
  for (let i = 0; i < steps; i += 1) {
    const roll = rng();
    if (roll < 0.35) t = addPoint(t, must(t.groups[0]).groupId).t;
    else if (roll < 0.6 && t.points.length > 0) t = removePoint(t, must(t.points.at(-1)).pointId);
    else if (roll < 0.75) t = addGroup(t, `Grupo ${String(i)}`);
    else if (roll < 0.9) {
      const g = t.groups.at(-1);
      if (g !== undefined) {
        const removed = removeGroup(t, g.groupId);
        if (!('error' in removed)) t = removed;
      }
    } else if (t.phases.length > 1) t = removePhase(t, must(t.phases.at(-1)).phaseId).t;
  }
  return t;
}

/** `true` si restaurar la copia devuelve el proyecto original (la propiedad). */
function roundTrips(project: Project, json: Record<string, unknown>): boolean {
  const read = readCopy(json);
  if (!read.ok || read.transferIssue !== null) return false;
  const repo = freshRepo();
  repo.restore(
    project.id,
    { ...read.copy.data, transfer: read.copy.transfer },
    read.copy.paramsUsed,
    read.copy.meta.publishedAt,
  );
  const back = repo.get(project.id);
  if (back === null) return false;
  return (
    sameProjectData(back, project).equal &&
    isDeepStrictEqual(back.schedule, project.schedule) &&
    isDeepStrictEqual(back.transfer, project.transfer)
  );
}

describe('T422: ida y vuelta de la copia publicada (CT-15, CT-18)', () => {
  const rng = createRng(SEED);
  const base = baseProject().project;
  const cases = Array.from({ length: CASES }, (_, i): Project => {
    // La mitad sin transferencia (v2) y la otra mitad con ella (v3), con datos y ediciones al azar.
    if (i % 2 === 0) return { ...base, transfer: null };
    const t = edited(
      rng,
      randomTransfer(rng, { points: 10 + Math.floor(rng() * 70), punch: 6, contracts: 8 }),
    );
    return { ...base, transfer: t };
  });

  it('sameProjectData(restaurar(leer(copia(p))), p) para proyectos con y sin transferencia', () => {
    expect(cases.filter((p) => p.transfer !== null)).toHaveLength(CASES / 2);
    for (const project of cases) expect(roundTrips(project, copyJsonOf(project)), project.id).toBe(true);
  });

  it('un ID quitado nunca se reutiliza, tampoco tras recuperar desde la copia', () => {
    for (const project of cases) {
      const t = project.transfer;
      if (t === null) continue;
      const g = must(t.groups[0]).groupId;
      const added = addPoint(t, g);
      const removed = removePoint(added.t, added.pointId);
      const withRemoved: Project = { ...project, transfer: removed };

      const read = readCopy(copyJsonOf(withRemoved));
      if (!read.ok || read.copy.transfer === null)
        throw new Error('la copia debe leerse con su transferencia');
      const next = nextId(read.copy.transfer, 'point').id;

      expect(next).not.toBe(added.pointId);
      expect(read.copy.transfer.points.some((p) => p.pointId === next)).toBe(false);
    }
  });

  it('mutación de control: borrar `counters` de la copia hace fallar la propiedad', () => {
    const [project] = cases.filter((p) => p.transfer !== null);
    if (project === undefined) throw new Error('el generador trae casos con transferencia');
    const json = copyJsonOf(project) as { data: { transfer: Record<string, unknown> } };
    expect(roundTrips(project, json)).toBe(true);

    delete json.data.transfer.counters;

    expect(roundTrips(project, json)).toBe(false);
  });

  it('mutación de control: bajar un contador por debajo de sus IDs también la rompe', () => {
    const [project] = cases.filter((p) => p.transfer !== null);
    if (project === undefined) throw new Error('el generador trae casos con transferencia');
    const json = copyJsonOf(project) as { data: { transfer: { counters: { point: number } } } };

    json.data.transfer.counters.point = 1;

    expect(roundTrips(project, json)).toBe(false);
  });
});
