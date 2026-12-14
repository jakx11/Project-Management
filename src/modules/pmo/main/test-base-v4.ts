import type { DatabaseSync } from 'node:sqlite';
import { newTransfer } from '../transfer/template';
import { seedBaseV3 } from './test-base-v3';

// Apoyo de pruebas (spec pmo-v1-2-cambios, T509): una base en la versión 4 con datos de verdad (lo de la v3 más una
// transferencia guardada) para probar que migrar a la 5 no cambia nada de lo que ya había.

/** Columnas que agrega la migración 5 a `project`; todo lo demás debe quedar idéntico. */
export const V5_PROJECT_COLUMNS: readonly string[] = [
  'schedule_mode',
  'actual_start_date',
  'actual_end_date',
];

/** Llena una base en v4: todo lo de `seedBaseV3` y la transferencia (vacía de plantilla) de P-001. */
export function seedBaseV4(db: DatabaseSync): void {
  seedBaseV3(db);
  db.prepare(`INSERT INTO transfer (project_id, document, updated_at) VALUES ('P-001', ?, ?)`).run(
    JSON.stringify(newTransfer()),
    '2027-02-01T10:00:00Z',
  );
}
