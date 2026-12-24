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
import { dumpAll, seedBaseV2, V3_TABLES } from './test-base-v2';
import { seedBaseV3, V4_TABLES } from './test-base-v3';
import { V5_PROJECT_COLUMNS } from './test-base-v4';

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

/** Una base en la versión 2 con datos de verdad (hitos, 40 %, PC, RAID, pruebas, beneficios, borradores). */
function baseV2(file = 'pulse.db'): DatabaseSync {
  const db = openDatabase(path.join(dir, file));
  open.push(db);
  const first = migrate(db, pmoMigrations.slice(0, 2));
  if (!first.ok) throw new Error(first.message);
  seedBaseV2(db);
  return db;
}

const tableNames = (db: DatabaseSync): string[] =>
  (
    db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all() as {
      name: string;
    }[]
  ).map((row) => row.name);

const version = (db: DatabaseSync): unknown =>
  (db.prepare('SELECT version FROM schema_version WHERE id = 1').get() as { version: number }).version;

describe('migración 3 — cronograma del proyecto (CR-18)', () => {
  it('CR-18: la app declara la migración 3 del cronograma, tercera en la lista', () => {
    expect(pmoMigrations.length).toBeGreaterThanOrEqual(3);
    expect(pmoMigrations[2]).toMatchObject({ version: 3 });
    expect(pmoMigrations[2]?.description).toContain('cronograma');
  });

  it('CR-18: una base v2 pasa a v3 con las tres tablas nuevas vacías y todo lo demás idéntico', () => {
    const db = baseV2();
    const before = dumpAll(db);
    expect(version(db)).toBe(2);

    expect(migrate(db, pmoMigrations.slice(0, 3))).toEqual({ ok: true, from: 2, to: 3 });

    expect(version(db)).toBe(3);
    for (const table of V3_TABLES) {
      expect(tableNames(db)).toContain(table);
      expect(db.prepare(`SELECT COUNT(*) AS n FROM "${table}"`).get()).toEqual({ n: 0 });
    }
    // Todas las tablas de la v2, esquema y filas, igual que antes (salvo el número de versión guardado).
    const after = dumpAll(db, V3_TABLES);
    expect(after.schema).toEqual(before.schema);
    expect({ ...after.tables, schema_version: [] }).toEqual({ ...before.tables, schema_version: [] });
    // Los hitos y el % capturados siguen ahí: ahora son la referencia (CR-18).
    expect(db.prepare('SELECT COUNT(*) AS n FROM milestone').get()).toEqual({ n: 3 });
    expect(db.prepare("SELECT schedule_progress_pct AS p FROM project WHERE id = 'P-001'").get()).toEqual({
      p: 40,
    });
  });

  it('CR-18: una base v2 vacía (sin proyectos) también migra', () => {
    const db = openDatabase(path.join(dir, 'vacia.db'));
    open.push(db);
    expect(migrate(db, pmoMigrations.slice(0, 2)).ok).toBe(true);
    expect(migrate(db, pmoMigrations.slice(0, 3))).toEqual({ ok: true, from: 2, to: 3 });
    expect(tableNames(db)).toEqual(expect.arrayContaining([...V3_TABLES]));
  });

  it('CR-18: la forma de las tablas protege lo que el esquema ya puede proteger', () => {
    const db = baseV2();
    expect(migrate(db, pmoMigrations).ok).toBe(true);
    db.prepare("INSERT INTO schedule (project_id, has_baseline) VALUES ('P-001', 1)").run();
    const task = db.prepare(
      `INSERT INTO schedule_task (project_id, position, task_id, phase, activity, is_milestone)
       VALUES (?, ?, ?, ?, 'Actividad', 0)`,
    );
    task.run('P-001', 0, 'A.1', 1);
    // Mismo ID recortado y sin mayúsculas en el mismo proyecto: lo rechaza el índice único.
    expect(() => task.run('P-001', 1, ' a.1 ', 2)).toThrow();
    // El mismo ID en otro proyecto sí.
    expect(() => task.run('P-002', 0, 'A.1', 1)).not.toThrow();
    // Fase fuera de 1-7, bandera fuera de 0/1, porcentaje fuera de 0-100, proyecto inexistente.
    expect(() => task.run('P-001', 2, 'B.1', 8)).toThrow();
    expect(() =>
      db
        .prepare(
          `INSERT INTO schedule_task (project_id, position, task_id, phase, activity, is_milestone)
           VALUES ('P-001', 3, 'C.1', 1, 'x', 2)`,
        )
        .run(),
    ).toThrow();
    expect(() =>
      db
        .prepare(
          `INSERT INTO schedule_task (project_id, position, task_id, phase, activity, is_milestone, progress_pct)
           VALUES ('P-001', 4, 'D.1', 1, 'x', 0, 101)`,
        )
        .run(),
    ).toThrow();
    expect(() => task.run('P-999', 0, 'A.1', 1)).toThrow();
    expect(() =>
      db.prepare("INSERT INTO schedule (project_id, has_baseline) VALUES ('P-002', 2)").run(),
    ).toThrow();
  });

  it('CR-18: las tablas rechazan ID en blanco, duración negativa, porcentaje fuera de 0-100 y tipos que no son', () => {
    const db = baseV2();
    expect(migrate(db, pmoMigrations).ok).toBe(true);
    let next = 0;
    const insert = (id: string, column: string | null, value: unknown) => {
      const extra = column === null ? '' : `, ${column}`;
      const mark = column === null ? '' : ', ?';
      return db
        .prepare(
          `INSERT INTO schedule_task (project_id, position, task_id, phase, activity, is_milestone${extra})
           VALUES ('P-001', ?, ?, 1, 'x', 0${mark})`,
        )
        .run(...([(next += 1), id, ...(column === null ? [] : [value])] as never[]));
    };
    expect(() => insert('   ', null, null)).toThrow(); // ID en blanco
    expect(() => insert('A.1', 'duration_days', -1)).toThrow();
    expect(() => insert('A.2', 'duration_days', 0)).not.toThrow();
    expect(() => insert('A.3', 'duration_days', 'tres')).toThrow(); // STRICT
    expect(() => insert('B.1', 'progress_pct', -1)).toThrow();
    expect(() => insert('B.2', 'progress_pct', 100.5)).toThrow();
    expect(() => insert('B.3', 'progress_pct', 0)).not.toThrow();
    expect(() => insert('B.4', 'progress_pct', 100)).not.toThrow();
    expect(() => insert('B.5', 'progress_pct', null)).not.toThrow();
    const withPhase = (phase: number, position: number) =>
      db
        .prepare(
          `INSERT INTO schedule_task (project_id, position, task_id, phase, activity, is_milestone)
           VALUES ('P-001', ?, ?, ?, 'x', 0)`,
        )
        .run(position, `F.${position}`, phase);
    expect(() => withPhase(0, 800000000)).toThrow();
    expect(() => withPhase(7, 800000001)).not.toThrow();
    // El mismo par (proyecto, posición) no se repite.
    db.prepare(
      `INSERT INTO schedule_task (project_id, position, task_id, phase, activity, is_milestone)
       VALUES ('P-001', 900000000, 'Z.1', 1, 'x', 0)`,
    ).run();
    expect(() =>
      db
        .prepare(
          `INSERT INTO schedule_task (project_id, position, task_id, phase, activity, is_milestone)
           VALUES ('P-001', 900000000, 'Z.2', 1, 'x', 0)`,
        )
        .run(),
    ).toThrow();
    // La actividad es obligatoria y las banderas por omisión son 0.
    expect(() =>
      db
        .prepare(
          "INSERT INTO schedule_task (project_id, position, task_id, phase) VALUES ('P-001', 900000001, 'Y.1', 1)",
        )
        .run(),
    ).toThrow();
    db.prepare("INSERT INTO schedule (project_id) VALUES ('P-002')").run();
    expect(db.prepare("SELECT has_baseline FROM schedule WHERE project_id = 'P-002'").get()).toEqual({
      has_baseline: 0,
    });
  });

  it('CR-18: borrar el proyecto borra su cronograma (cascada)', () => {
    const db = baseV2();
    expect(migrate(db, pmoMigrations).ok).toBe(true);
    db.prepare("INSERT INTO schedule (project_id, has_baseline) VALUES ('P-001', 0)").run();
    db.prepare(
      `INSERT INTO schedule_task (project_id, position, task_id, phase, activity, is_milestone)
       VALUES ('P-001', 0, 'A.1', 1, 'x', 0)`,
    ).run();
    db.prepare(
      "INSERT INTO schedule_key_date (project_id, position, name) VALUES ('P-001', 0, 'Salida a producción')",
    ).run();
    db.prepare("DELETE FROM project WHERE id = 'P-001'").run();
    for (const table of V3_TABLES) {
      expect(db.prepare(`SELECT COUNT(*) AS n FROM "${table}"`).get()).toEqual({ n: 0 });
    }
  });

  it('CR-18: si la migración falla a medias, la base queda en v2 con todo igual', () => {
    const db = baseV2();
    const before = dumpAll(db);
    const broken = [
      ...pmoMigrations.slice(0, 2),
      {
        ...(pmoMigrations[2] as (typeof pmoMigrations)[number]),
        up: (target: DatabaseSync) => {
          pmoMigrations[2]?.up(target);
          throw new Error('fallo forzado después de crear las tablas');
        },
      },
    ];
    const result = migrate(db, broken);
    expect(result).toMatchObject({ ok: false, code: 'MigrationFailed', version: 3 });
    expect(version(db)).toBe(2);
    expect(dumpAll(db)).toEqual(before);
  });

  it('CR-18: la vuelta atrás de TI (borrar las tres tablas y fijar la versión 2) deja la base idéntica a la v2', () => {
    const db = baseV2();
    const before = dumpAll(db);
    expect(migrate(db, pmoMigrations.slice(0, 3)).ok).toBe(true);

    db.exec('BEGIN');
    for (const table of [...V3_TABLES].reverse()) db.exec(`DROP TABLE "${table}"`);
    db.exec('UPDATE schema_version SET version = 2 WHERE id = 1');
    db.exec('COMMIT');

    expect(dumpAll(db)).toEqual(before);
    // Y la base vuelve a migrar sin problema.
    expect(migrate(db, pmoMigrations.slice(0, 3))).toEqual({ ok: true, from: 2, to: 3 });
  });
});

/** Una base en la versión 3 con datos de verdad (lo de la v2 más un cronograma de 3 tareas). */
function baseV3(file = 'pulse.db'): DatabaseSync {
  const db = openDatabase(path.join(dir, file));
  open.push(db);
  const first = migrate(db, pmoMigrations.slice(0, 3));
  if (!first.ok) throw new Error(first.message);
  seedBaseV3(db);
  return db;
}

/** Las migraciones hasta la 4: lo que estos casos prueban (la 5 tiene su propio bloque). */
const UP_TO_V4 = pmoMigrations.slice(0, 4);

describe('migración 4 — transferencia y cierre (CT-19)', () => {
  it('CT-19: la app declara cuatro migraciones y la última es la de la transferencia', () => {
    expect(pmoMigrations.length).toBeGreaterThanOrEqual(4);
    expect(pmoMigrations[3]).toMatchObject({ version: 4 });
    expect(pmoMigrations[3]?.description).toContain('transferencia');
  });

  it('CT-19: una base v3 pasa a v4 con la tabla `transfer` vacía y todo lo demás idéntico', () => {
    const db = baseV3();
    const before = dumpAll(db);
    expect(version(db)).toBe(3);
    expect(db.prepare('SELECT COUNT(*) AS n FROM schedule_task').get()).toEqual({ n: 3 });

    expect(migrate(db, UP_TO_V4)).toEqual({ ok: true, from: 3, to: 4 });

    expect(version(db)).toBe(4);
    for (const table of V4_TABLES) {
      expect(tableNames(db)).toContain(table);
      expect(db.prepare(`SELECT COUNT(*) AS n FROM "${table}"`).get()).toEqual({ n: 0 });
    }
    const after = dumpAll(db, V4_TABLES);
    expect(after.schema).toEqual(before.schema);
    expect({ ...after.tables, schema_version: [] }).toEqual({ ...before.tables, schema_version: [] });
    expect(db.prepare('SELECT COUNT(*) AS n FROM schedule_task').get()).toEqual({ n: 3 });
  });

  it('CT-19: una base v2 con datos llega a v4 por las dos migraciones sin perder nada', () => {
    const db = baseV2();
    const before = dumpAll(db);
    expect(migrate(db, UP_TO_V4)).toEqual({ ok: true, from: 2, to: 4 });
    const after = dumpAll(db, [...V3_TABLES, ...V4_TABLES]);
    expect(after.schema).toEqual(before.schema);
    expect({ ...after.tables, schema_version: [] }).toEqual({ ...before.tables, schema_version: [] });
  });

  it('CT-19: una base v3 vacía (sin proyectos) también migra', () => {
    const db = openDatabase(path.join(dir, 'vacia.db'));
    open.push(db);
    expect(migrate(db, pmoMigrations.slice(0, 3)).ok).toBe(true);
    expect(migrate(db, UP_TO_V4)).toEqual({ ok: true, from: 3, to: 4 });
    expect(tableNames(db)).toContain('transfer');
  });

  it('CT-19: la tabla guarda un documento por proyecto y rechaza lo que no cuadra', () => {
    const db = baseV3();
    expect(migrate(db, UP_TO_V4).ok).toBe(true);
    const insert = db.prepare(
      "INSERT INTO transfer (project_id, document, updated_at) VALUES (?, '{\"v\":1}', '2027-02-01T10:00:00Z')",
    );
    insert.run('P-001');
    expect(() => insert.run('P-001')).toThrow(); // un solo documento por proyecto
    expect(() => insert.run('P-999')).toThrow(); // proyecto inexistente
    expect(() =>
      db
        .prepare("INSERT INTO transfer (project_id, updated_at) VALUES ('P-002', '2027-02-01T10:00:00Z')")
        .run(),
    ).toThrow(); // documento obligatorio
    expect(() =>
      db.prepare("INSERT INTO transfer (project_id, document) VALUES ('P-002', '{}')").run(),
    ).toThrow(); // fecha obligatoria
    expect(() =>
      db
        .prepare("INSERT INTO transfer (project_id, document, updated_at) VALUES ('P-002', ?, 'ayer')")
        .run(new Uint8Array([1, 2]) as never),
    ).toThrow(); // STRICT: el documento es texto, no binario
    expect(
      (db.prepare('PRAGMA table_info(transfer)').all() as { name: string }[]).map((c) => c.name),
    ).toEqual(['project_id', 'document', 'updated_at']);
  });

  it('CT-19: borrar el proyecto borra su transferencia (cascada) y no toca la de otro', () => {
    const db = baseV3();
    expect(migrate(db, UP_TO_V4).ok).toBe(true);
    const insert = db.prepare(
      "INSERT INTO transfer (project_id, document, updated_at) VALUES (?, '{}', '2027-02-01T10:00:00Z')",
    );
    insert.run('P-001');
    insert.run('P-002');
    db.prepare("DELETE FROM project WHERE id = 'P-001'").run();
    expect(db.prepare('SELECT project_id FROM transfer').all()).toEqual([{ project_id: 'P-002' }]);
  });

  it('CT-19: si la migración falla a medias, la base queda en v3 con todo igual', () => {
    const db = baseV3();
    const before = dumpAll(db);
    const broken = [
      ...pmoMigrations.slice(0, 3),
      {
        ...(pmoMigrations[3] as (typeof pmoMigrations)[number]),
        up: (target: DatabaseSync) => {
          pmoMigrations[3]?.up(target);
          throw new Error('fallo forzado después de crear la tabla');
        },
      },
    ];
    const result = migrate(db, broken);
    expect(result).toMatchObject({ ok: false, code: 'MigrationFailed', version: 4 });
    expect(version(db)).toBe(3);
    expect(dumpAll(db)).toEqual(before);
  });

  it('CT-19: la vuelta atrás de TI (quitar la tabla nueva y fijar la versión 3) deja la base idéntica a la v3', () => {
    const db = baseV3();
    const before = dumpAll(db);
    expect(migrate(db, UP_TO_V4).ok).toBe(true);

    db.exec('BEGIN');
    for (const table of V4_TABLES) db.exec(`${'DROP'} TABLE "${table}"`);
    db.exec('UPDATE schema_version SET version = 3 WHERE id = 1');
    db.exec('COMMIT');

    expect(dumpAll(db)).toEqual(before);
    expect(migrate(db, UP_TO_V4)).toEqual({ ok: true, from: 3, to: 4 });
  });

  it('CT-19: una base de la versión 5 (de una app más nueva) se rechaza con «Actualiza la app» y no se toca', () => {
    const db = baseV3();
    expect(migrate(db, UP_TO_V4).ok).toBe(true);
    db.exec('UPDATE schema_version SET version = 5 WHERE id = 1');
    const before = dumpAll(db);

    expect(migrate(db, UP_TO_V4)).toEqual({
      ok: false,
      code: 'MigrationFailed',
      version: 5,
      message:
        'La base de datos es de una versión más nueva (5) que la que entiende esta app (4). Actualiza la app.',
      cause: 'newerVersion',
    });
    expect(dumpAll(db)).toEqual(before);
  });
});

describe('migración 5 — modo de cronograma y fechas reales (S7 de la 1.2)', () => {
  const columns = (db: DatabaseSync): string[] =>
    (db.prepare('PRAGMA table_info(project)').all() as { name: string }[]).map((c) => c.name);

  it('S7: la app declara la migración 5, quinta en la lista', () => {
    expect(pmoMigrations.length).toBeGreaterThanOrEqual(5);
    expect(pmoMigrations[4]).toMatchObject({ version: 5 });
    expect(pmoMigrations[4]?.description).toContain('cronograma');
  });

  it('S7: una base v4 pasa a v5 solo con columnas nuevas; todo proyecto existente queda «con» y sin fechas reales', () => {
    const db = baseV3();
    expect(migrate(db, UP_TO_V4).ok).toBe(true);
    const before = dumpAll(db);
    expect(version(db)).toBe(4);

    expect(migrate(db, pmoMigrations.slice(0, 5))).toEqual({ ok: true, from: 4, to: 5 });

    expect(version(db)).toBe(5);
    expect(columns(db).slice(-3)).toEqual(['schedule_mode', 'actual_start_date', 'actual_end_date']);
    const rows = db
      .prepare('SELECT id, schedule_mode, actual_start_date, actual_end_date FROM project ORDER BY id')
      .all();
    expect(rows).toEqual([
      { id: 'P-001', schedule_mode: 'con', actual_start_date: null, actual_end_date: null },
      { id: 'P-002', schedule_mode: 'con', actual_start_date: null, actual_end_date: null },
    ]);
    // Todas las demás tablas, intactas; en `project`, las columnas de antes con los mismos valores.
    const after = dumpAll(db);
    const { project: beforeProject, ...beforeRest } = before.tables;
    const { project: afterProject, ...afterRest } = after.tables;
    expect({ ...afterRest, schema_version: [] }).toEqual({ ...beforeRest, schema_version: [] });
    const old = (beforeProject as Record<string, unknown>[]).length;
    expect(afterProject).toHaveLength(old);
    (afterProject as Record<string, unknown>[]).forEach((row, i) => {
      const rest = Object.fromEntries(Object.entries(row).filter(([k]) => !V5_PROJECT_COLUMNS.includes(k)));
      expect(rest).toEqual((beforeProject as Record<string, unknown>[])[i]);
    });
  });

  it('S7: una base v1 con datos llega a v6 por las migraciones pendientes y los proyectos quedan «con»', () => {
    const db = baseV2();
    expect(migrate(db, pmoMigrations)).toMatchObject({ ok: true, from: 2, to: 6 });
    expect(
      (db.prepare('SELECT DISTINCT schedule_mode AS m FROM project').all() as { m: string }[]).map(
        (r) => r.m,
      ),
    ).toEqual(['con']);
  });

  it('S7: la columna del modo solo admite «con» o «sin» y nunca nulo', () => {
    const db = baseV3();
    expect(migrate(db, pmoMigrations).ok).toBe(true);
    const set = (value: string | null) =>
      db.prepare("UPDATE project SET schedule_mode = ? WHERE id = 'P-001'").run(value);
    expect(() => set('sin')).not.toThrow();
    expect(() => set('otro')).toThrow();
    expect(() => set(null)).toThrow();
  });

  it('S7: si la migración falla a medias, la base queda en v4 con todo igual', () => {
    const db = baseV3();
    expect(migrate(db, UP_TO_V4).ok).toBe(true);
    const before = dumpAll(db);
    const broken = [
      ...UP_TO_V4,
      {
        ...(pmoMigrations[4] as (typeof pmoMigrations)[number]),
        up: (target: DatabaseSync) => {
          pmoMigrations[4]?.up(target);
          throw new Error('fallo forzado después de agregar las columnas');
        },
      },
    ];
    expect(migrate(db, broken)).toMatchObject({ ok: false, code: 'MigrationFailed', version: 5 });
    expect(version(db)).toBe(4);
    expect(dumpAll(db)).toEqual(before);
  });

  it('S7: una base de la versión 7 (de una app más nueva) se rechaza sin tocarla', () => {
    const db = baseV3();
    expect(migrate(db, pmoMigrations).ok).toBe(true);
    db.exec('UPDATE schema_version SET version = 7 WHERE id = 1');
    expect(migrate(db, pmoMigrations)).toMatchObject({ ok: false, cause: 'newerVersion' });
  });
});
