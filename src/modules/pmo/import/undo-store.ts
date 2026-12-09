import type { UndoRecord } from './types';

// Registro de deshacer, UNO para toda la app (T340; plan pmo-cronograma §3.5): lo reemplaza cualquier importación
// aplicada, de portafolio o de cronograma, y `ImportService.undo`/`status` lo leen. Vive en memoria del proceso
// principal, con la base (como hoy). Su vigencia la decide `revisionAfter` frente a la revisión de datos de `handle`.

export interface UndoStore {
  get(): UndoRecord | null;
  set(record: UndoRecord): void;
  clear(): void;
}

export function createUndoStore(): UndoStore {
  let record: UndoRecord | null = null;
  return {
    get: () => record,
    set(next) {
      record = next;
    },
    clear() {
      record = null;
    },
  };
}
