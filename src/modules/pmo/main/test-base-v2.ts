import type { DatabaseSync } from 'node:sqlite';

// Apoyo de pruebas (plan pmo-cronograma T317/T318, CR-18): una base en la versión 2 con datos de verdad y el
// volcado tabla a tabla con el que se prueba que migrar a la 3 no cambia nada de lo que ya había.

/** Tablas que crea la migración 3; todo lo demás debe quedar idéntico. */
export const V3_TABLES: readonly string[] = ['schedule', 'schedule_task', 'schedule_key_date'];

const AT = '2027-01-04T10:00:00Z';

/** Llena una base en v2: 3 hitos (uno con fecha pasada), 40 %, puntos de control, RAID, pruebas, beneficios, borradores y preferencias. */
export function seedBaseV2(db: DatabaseSync): void {
  const project = db.prepare(
    `INSERT INTO project (id, name, business_owner, project_manager, location, phase, status, start_date,
       planned_end_date, approved_budget_usd, executed_budget_usd, schedule_progress_pct, pending_decision,
       status_comment, project_type, publication_status, last_published_at, params_snapshot, last_level,
       created_at, updated_at)
     VALUES (?, ?, 'Ana Pérez', 'Luis Gómez', 'Tegucigalpa', 'Ejecución', 'En curso', '2026-01-05', '2027-06-30',
       300000, 90000, ?, 'Aprobar el cambio de alcance', 'Va bien', 'TI', ?, ?, '{"v":1}', 'Nivel 2', ?, ?)`,
  );
  project.run('P-001', 'Proyecto uno', 40, 'Publicado', '2027-01-04T11:00:00Z', AT, AT);
  project.run('P-002', 'Proyecto dos', null, 'Pendiente de publicar', null, AT, AT);

  const classification = db.prepare(
    `INSERT INTO classification (project_id, business_impact, tech_complexity, implementation_complexity,
       dependencies, operational_criticality, areas_involved, vendor_count, residual_risk, cyber, ot, regulatory,
       continuity, tech_checklist, tech_forced)
     VALUES (?, 4, ?, 3, 3, 4, 3, 3, 3, 1, 2, NULL, 4, ?, ?)`,
  );
  classification.run('P-001', 4, null, 1);
  classification.run('P-002', null, '101010', 0);

  const controlPoint = db.prepare(
    `INSERT INTO control_point (project_id, n, planned_date, actual_date, decision, approver, cyber_ot_conformity, notes)
     VALUES ('P-001', ?, ?, ?, ?, 'Comité', 'No aplica', ?)`,
  );
  controlPoint.run(1, '2026-02-01', '2026-02-03', 'Aprobado', 'Sin observaciones');
  controlPoint.run(2, '2026-06-01', null, 'Pendiente', null);

  const milestone = db.prepare(
    `INSERT INTO milestone (project_id, position, milestone_id, name, owner, date, acceptance_criteria, status)
     VALUES ('P-001', ?, ?, ?, ?, ?, ?, ?)`,
  );
  milestone.run(0, 'H-1', 'Arranque', 'Ana Pérez', '2026-02-01', 'Acta firmada', 'Completado');
  milestone.run(1, 'H-2', 'Piloto', 'Luis Gómez', '2027-03-15', 'Piloto sin fallas', 'En curso');
  milestone.run(2, 'H-3', 'Cierre', 'Ana Pérez', '2027-06-30', null, 'Pendiente');

  db.prepare(
    `INSERT INTO raid_item (project_id, position, item_id, type, description, probability, impact, affected_anchor,
       owner, mitigation, trigger_event, contingency, review_date, status)
     VALUES ('P-001', 0, 'R-1', 'Riesgo', 'Retraso del proveedor', 3, 4, 'continuity', 'Luis Gómez',
       'Segundo proveedor', 'Entrega tardía', 'Compra local', '2027-02-01', 'Abierto')`,
  ).run();
  db.prepare(
    `INSERT INTO test_case (project_id, position, test_id, name, result, severity, comment)
     VALUES ('P-001', 0, 'T-1', 'Carga de datos', 'Aprobada', 'Baja', 'Con 10 000 filas')`,
  ).run();
  db.prepare(
    `INSERT INTO benefit (project_id, position, name, type, kpi, baseline, target, measurement_date, actual, status)
     VALUES ('P-001', 0, 'Menos horas de cierre', 'Eficiencia', 'Horas', 40, 24, '2027-05-01', 30, 'En medición')`,
  ).run();

  const draft = db.prepare('INSERT INTO draft (form_key, field_values, updated_at) VALUES (?, ?, ?)');
  draft.run('P-001:milestones', '{"rows":[{"name":"Borrador"}]}', AT);
  draft.run('new-project', '{"name":"Sin guardar"}', AT);
  const preference = db.prepare('INSERT INTO preference (key, value) VALUES (?, ?)');
  preference.run('teamFolder', 'C:\\Equipo');
  preference.run('subfolder', 'ana');
}

export interface Dump {
  /** Objetos del esquema (tablas e índices): nombre, tabla y SQL, en orden. */
  schema: unknown[];
  /** Filas de cada tabla, en orden de inserción. */
  tables: Record<string, unknown[]>;
}

/** Volcado de toda la base, tabla a tabla; `omit` deja fuera las tablas (y sus índices) que se comparan aparte. */
export function dumpAll(db: DatabaseSync, omit: readonly string[] = []): Dump {
  const skip = new Set(omit);
  const objects = db
    .prepare(
      `SELECT type, name, tbl_name AS tbl, sql FROM sqlite_master
       WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name`,
    )
    .all() as { type: string; name: string; tbl: string; sql: string | null }[];
  const schema = objects.filter((o) => !skip.has(o.tbl));
  const tables: Record<string, unknown[]> = {};
  for (const o of schema) {
    if (o.type !== 'table') continue;
    tables[o.name] = db.prepare(`SELECT * FROM "${o.name}" ORDER BY rowid`).all();
  }
  return { schema, tables };
}
