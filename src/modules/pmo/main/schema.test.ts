import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { classify } from '../domain/classify';
import { ANNEX_A_PARAMS } from '../domain/types';
import { toClassificationInput } from './params';
import { createProjectRepository } from './repository';
import { pmoMigrations } from './schema';

let dir: string;
const open: DatabaseSync[] = [];

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-schema-'));
});
afterEach(() => {
  for (const db of open.splice(0)) if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
});

/** Una base en la versión 1 (antes de la lista de verificación), con proyectos ya calificados a mano. */
function baseV1(): DatabaseSync {
  const db = openDatabase(path.join(dir, 'pulse.db'));
  open.push(db);
  const first = migrate(db, pmoMigrations.slice(0, 1));
  if (!first.ok) throw new Error(first.message);
  const at = '2027-01-04T10:00:00Z';
  const insert = (id: string, tech: number | null) => {
    db.prepare(
      `INSERT INTO project (id, name, approved_budget_usd, start_date, planned_end_date, created_at, updated_at)
       VALUES (?, ?, 300000, '2027-01-04', '2027-07-03', ?, ?)`,
    ).run(id, `Proyecto ${id}`, at, at);
    db.prepare(
      `INSERT INTO classification (project_id, business_impact, tech_complexity, implementation_complexity,
         dependencies, operational_criticality, areas_involved, vendor_count, residual_risk, cyber)
       VALUES (?, 4, ?, 3, 3, 4, 3, 3, 3, 1)`,
    ).run(id, tech);
  };
  insert('P-001', 4);
  insert('P-002', 1);
  insert('P-003', null);
  return db;
}

describe('migración 2 — lista de verificación de Complejidad tecnológica', () => {
  it('los proyectos con valor manual pasan a «forzado» conservando el valor; el nivel y el puntaje no cambian', () => {
    const db = baseV1();
    // Antes: lo que calculaba la versión 1 (el valor manual cuenta tal cual, como un puntaje forzado).
    const before = (id: string) => {
      const row = db.prepare('SELECT * FROM classification WHERE project_id = ?').get(id) as Record<
        string,
        number | null
      >;
      return classify(
        {
          factors: {
            businessImpact: row.business_impact,
            techComplexity: row.tech_complexity,
            implementationComplexity: row.implementation_complexity,
            dependencies: row.dependencies,
            operationalCriticality: row.operational_criticality,
            areasInvolved: row.areas_involved,
            vendorCount: row.vendor_count,
            residualRisk: row.residual_risk,
          } as never,
          techChecklist: null,
          techForced: true,
          anchors: { cyber: row.cyber, ot: null, regulatory: null, continuity: null } as never,
          approvedBudgetUsd: 300000,
          startDate: '2027-01-04',
          plannedEndDate: '2027-07-03',
        },
        ANNEX_A_PARAMS,
      );
    };
    const expected = ['P-001', 'P-002'].map(before);

    const result = migrate(db, pmoMigrations);
    expect(result).toEqual({ ok: true, from: 1, to: pmoMigrations.length });
    const repo = createProjectRepository(db, () => '2027-01-05T00:00:00Z');
    const [p1, p2, p3] = ['P-001', 'P-002', 'P-003'].map((id) => {
      const project = repo.get(id);
      if (!project) throw new Error('falta el proyecto');
      return project;
    });

    expect(p1?.classification).toMatchObject({ techForced: true, techChecklist: null });
    expect(p1?.classification.factors.techComplexity).toBe(4);
    expect(p2?.classification).toMatchObject({ techForced: true, techChecklist: null });
    expect(p2?.classification.factors.techComplexity).toBe(1);
    // Sin valor previo: sigue sin evaluar, en automático.
    expect(p3?.classification).toMatchObject({ techForced: false, techChecklist: null });
    expect(p3?.classification.factors.techComplexity).toBeNull();

    [p1, p2].forEach((project, i) => {
      if (!project) throw new Error('falta el proyecto');
      expect(classify(toClassificationInput(project), ANNEX_A_PARAMS)).toEqual(expected[i]);
    });
    if (!p3) throw new Error('falta el proyecto');
    expect(classify(toClassificationInput(p3), ANNEX_A_PARAMS).kind).toBe('unclassified');
  });

  it('una base ya migrada no se vuelve a migrar', () => {
    const db = baseV1();
    expect(migrate(db, pmoMigrations).ok).toBe(true);
    expect(migrate(db, pmoMigrations)).toEqual({
      ok: true,
      from: pmoMigrations.length,
      to: pmoMigrations.length,
    });
  });
});
