import type { DatabaseSync } from 'node:sqlite';
import { seedBaseV4 } from './test-base-v4';

// Apoyo de pruebas (plan plantas-levantamiento §3): una base en la versión 5 con datos de verdad, para probar que
// migrar a la 6 no cambia nada de lo que ya había.

/** Llena una base en v5: todo lo de `seedBaseV4` y P-002 en modo «sin cronograma» con fechas reales. */
export function seedBaseV5(db: DatabaseSync): void {
  seedBaseV4(db);
  db.prepare(
    `UPDATE project SET schedule_mode = 'sin', actual_start_date = '2027-01-10' WHERE id = 'P-002'`,
  ).run();
}
