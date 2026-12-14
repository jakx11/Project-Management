import type { DatabaseSync } from 'node:sqlite';
import { seedBaseV2 } from './test-base-v2';

// Apoyo de pruebas (plan pmo-transferencia-cierre T413/T414, CT-19): una base en la versión 3 con datos de verdad
// (lo de la v2 más un cronograma) para probar que migrar a la 4 no cambia nada de lo que ya había.

/** Tablas que crea la migración 4; todo lo demás debe quedar idéntico. */
export const V4_TABLES: readonly string[] = ['transfer'];

/** Llena una base en v3: todo lo de `seedBaseV2` y un cronograma de 3 tareas con una fecha clave en P-001. */
export function seedBaseV3(db: DatabaseSync): void {
  seedBaseV2(db);
  db.prepare(
    `INSERT INTO schedule (project_id, cutoff_date, baseline_version, baseline_date, has_baseline)
     VALUES ('P-001', '2027-02-15', 'LB-1', '2027-01-04', 1)`,
  ).run();
  const task = db.prepare(
    `INSERT INTO schedule_task (project_id, position, task_id, phase, activity, owner, front, is_milestone,
       depends_on, duration_days, planned_start, planned_end, baseline_start, baseline_end, progress_pct)
     VALUES ('P-001', ?, ?, ?, ?, 'Ana Pérez', 'Infraestructura', ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  task.run(
    0,
    'A.1',
    1,
    'Acta de inicio',
    0,
    null,
    5,
    '2026-01-05',
    '2026-01-09',
    '2026-01-05',
    '2026-01-09',
    100,
  );
  task.run(1, 'A.2', 2, 'Diseño', 0, 'A.1', 20, '2026-01-12', '2026-02-06', '2026-01-12', '2026-02-06', 60);
  task.run(2, 'A.3', 7, 'Cierre del proyecto', 1, 'A.2', 0, '2027-06-30', '2027-06-30', null, null, null);
  db.prepare(
    `INSERT INTO schedule_key_date (project_id, position, name, planned_date, actual_date, linked_task_id)
     VALUES ('P-001', 0, 'Salida a producción', '2027-03-15', NULL, 'A.2')`,
  ).run();
}
