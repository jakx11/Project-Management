import path from 'node:path';
import { bookText, FILE_UNREADABLE } from '../import/reasons';
import type { ReadBookResult } from '../import/read-book';
import type { ImportSessionStore } from '../import/session';
import type { UndoStore } from '../import/undo-store';
import { draftKey, type ProjectRepository } from '../main/repository';
import type { ProjectView, ServiceResult } from '../main/service';
import type { IsoDay } from '../schedule/types';
import type { ScheduleBookRead } from './book-types';
import { planScheduleImport, type ScheduleImportRejection } from './plan';
import { readScheduleBook } from './read-book';
import { scheduleErrorText, type ScheduleErrorCode } from './reasons';
import type { ScheduleImportPreview, ScheduleImportResult } from './types';

// Servicio de la importación del cronograma del proceso principal (T347; plan pmo-cronograma §3.2 y §3.5). Orquesta la
// vista previa y el aplicar sobre el núcleo puro (`planScheduleImport`). Lee la revisión de datos con `revision()` y
// **nunca** la escribe: solo `handle` la sube. El libro leído vive en la ranura (`session`); el renderer solo lleva el
// token: nunca ve la ruta ni el libro. La vista previa no escribe nada (CR-32); aplicar escribe UNA transacción.

/** Lo que guarda la ranura entre `inspect` y `apply`: el libro ya leído y el proyecto al que se va a importar. */
export interface ScheduleSlot {
  projectId: string;
  book: ScheduleBookRead;
}

/**
 * Resultado de cada operación. Misma forma que `ImportOutcome` de `import/types.ts` con los códigos de §3.2 de este
 * servicio: cada código de `ImportErrorCode` que usa también está en `ScheduleErrorCode`. `message` va armado solo
 * cuando lleva un valor (`Unreadable`, `TargetNotInApp`, `TooManyTasks`, `TooManyKeyDates`); el resto usa su texto fijo.
 */
export type ScheduleImportOutcome<T> =
  { ok: true; value: T } | { ok: false; code: ScheduleErrorCode; message?: string };

export interface ScheduleImportServiceDeps {
  repo: Pick<ProjectRepository, 'get' | 'getDraft' | 'writeImport' | 'recordProgress'>;
  /** `service.refresh`: recalcula, instantánea, «Pendiente de publicar» y publica. */
  refresh(id: string): ServiceResult<ProjectView>;
  /** Extensión y tamaño antes de leer bytes (`import/read-book.ts`). */
  readBook(path: string): Promise<ReadBookResult>;
  /** Cuadro nativo de archivos; `null` si la persona canceló. */
  chooseWorkbook(): Promise<string | null>;
  /** La ranura de este servicio (una instancia de `createImportSession<ScheduleSlot>` por base). */
  session: ImportSessionStore<ScheduleSlot>;
  /** El registro de deshacer, UNO para toda la app (compartido con la importación de portafolio). */
  undo: UndoStore;
  /** Lectura del contador de cambios de datos de `handle`. */
  revision(): number;
  /** El día de hoy (reloj inyectado), para el plan. */
  today(): IsoDay;
  /** Los usa la fábrica de la ranura (`createImportSession`); este servicio no los lee. Se listan por el cableado. */
  now?(): number;
  newToken?(): string;
}

export interface ScheduleImportService {
  inspect(args: {
    projectId: string;
  }): Promise<ScheduleImportOutcome<ScheduleImportPreview | { canceled: true }>>;
  /** Síncrono de punta a punta: ningún `await` (regla de la revisión de datos). */
  apply(args: { token: string; confirmed: boolean }): ScheduleImportOutcome<ScheduleImportResult>;
}

const fail = (code: ScheduleErrorCode, message?: string) =>
  ({ ok: false, code, ...(message === undefined ? {} : { message }) }) as const;

/** El rechazo del plan como resultado del servicio (los topes llevan sus cifras). */
function rejection(rejected: ScheduleImportRejection) {
  if (rejected.rejected === 'Unexpected') return fail('Unexpected');
  const { have, adds } = rejected.counts;
  return fail(rejected.rejected, scheduleErrorText(rejected.rejected, { have, adds }));
}

export function createScheduleImportService(deps: ScheduleImportServiceDeps): ScheduleImportService {
  const { repo, session, undo } = deps;

  /** El estado de la app que planifica la importación: el proyecto y si su cronograma tiene un borrador abierto. */
  const target = (projectId: string) => {
    const project = repo.get(projectId);
    if (project === null)
      return fail('TargetNotInApp', scheduleErrorText('TargetNotInApp', { id: projectId }));
    // La importación cambiaría la sección que el formulario tiene abierta: se guarda o se descarta antes.
    if (repo.getDraft(draftKey(projectId, 'schedule')) !== null) return fail('DraftPending');
    return project;
  };

  return {
    async inspect({ projectId }) {
      try {
        // Precondiciones ANTES del cuadro de archivos.
        const first = target(projectId);
        if ('ok' in first) return first;
        const chosen = await deps.chooseWorkbook();
        if (chosen === null) return { ok: true, value: { canceled: true } };
        const file = await deps.readBook(chosen);
        if (!file.ok)
          return file.code === 'Unreadable'
            ? fail('Unreadable', scheduleErrorText('Unreadable', { reason: FILE_UNREADABLE }))
            : fail(file.code);
        const fileName = path.basename(chosen);
        const read = await readScheduleBook(file.bytes, fileName);
        if ('unreadable' in read)
          return read.code === undefined
            ? fail('Unreadable', scheduleErrorText('Unreadable', { reason: read.unreadable }))
            : fail(read.code);

        // Desde aquí, todo síncrono: el estado leído y la revisión guardada son del mismo instante (y el proyecto o su
        // borrador pudieron cambiar mientras se elegía y leía el archivo).
        const current = target(projectId);
        if ('ok' in current) return current;
        const plan = planScheduleImport(read, { project: current, today: deps.today() });
        if ('rejected' in plan) return rejection(plan);
        const token = session.open({
          mode: { complete: projectId },
          fileName,
          content: { projectId, book: read },
          revision: deps.revision(),
        });
        return { ok: true, value: { ...plan.preview, token, file: bookText(fileName) } };
      } catch {
        return fail('Unexpected');
      }
    },

    apply({ token, confirmed }) {
      try {
        const slot = session.get(token);
        if (slot === null) return fail('PreviewExpired');
        // `apply` es síncrono: la revisión leída aquí es la del commit (no se vuelve a leer tras escribir).
        const revisionBefore = deps.revision();
        if (slot.revision !== revisionBefore) return fail('PreviewStale');

        // El plan se recalcula con el estado ACTUAL: lo que se escribe nunca sale de lo que mostró la vista previa.
        const project = target(slot.content.projectId);
        if ('ok' in project) return project;
        const plan = planScheduleImport(slot.content.book, { project, today: deps.today() });
        if ('rejected' in plan) return rejection(plan);
        if (plan.preview.confirmations.length > 0 && !confirmed) return fail('ConfirmationRequired');

        const id = project.id;
        const base = { projectId: id, tasksAdded: 0, keyDatesAdded: 0, filled: 0 };
        if (!plan.changed)
          return {
            ok: true,
            value: { applied: false, ...base, publication: project.publicationStatus, undoAvailable: false },
          };

        // UNA transacción; si falla, nada cambia y la ranura sigue viva (CR-44).
        try {
          deps.repo.writeImport([
            {
              kind: 'complete',
              id,
              sections: { schedule: plan.next },
              before: { schedule: project.schedule },
            },
          ]);
        } catch {
          return fail('Unexpected');
        }
        deps.repo.recordProgress(id, deps.today());

        // Lo escrito ya está confirmado: el registro de deshacer y el cierre de la ranura van ANTES de publicar y armar
        // el resultado. `handle` sube la revisión en cuanto este manejador devuelve: el registro nace con el siguiente.
        undo.set({
          source: 'cronograma',
          revisionAfter: revisionBefore + 1,
          entries: [{ kind: 'completed', id, before: { schedule: project.schedule } }],
        });
        session.clear();

        let publication: ScheduleImportResult['publication'] = 'Pendiente de publicar';
        try {
          const refreshed = deps.refresh(id);
          if (refreshed.ok) publication = refreshed.value.publicationStatus;
        } catch {
          // Queda «Pendiente de publicar» (el reintento de pendientes lo publica).
        }
        return {
          ok: true,
          value: { applied: true, ...plan.counts, projectId: id, publication, undoAvailable: true },
        };
      } catch {
        return fail('Unexpected');
      }
    },
  };
}
