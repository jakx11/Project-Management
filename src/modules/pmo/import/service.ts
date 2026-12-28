import path from 'node:path';
import type { TeamParams } from '../domain/types';
import type { IdService } from '../main/ids';
import { draftKey, ImportWriteError, type ImportBatchItem, type ProjectRepository } from '../main/repository';
import type { ProjectView, ServiceResult } from '../main/service';
import { BOOK_SECTIONS, type Project } from '../model';
import { readWorkbook } from '../portfolio/read-workbook';
import { composeWrites } from './compose';
import { draftBlockedCount, isNothingToImport, planImport, summaryOf } from './plan';
import type { ReadBookResult } from './read-book';
import { bookText, errorText, FAILED_WRITE, failedNotAllowed, FILE_UNREADABLE } from './reasons';
import { createImportSession } from './session';
import type { IsoDay } from '../schedule/types';
import { createUndoStore, type UndoStore } from './undo-store';
import type {
  AppView,
  ImportMode,
  ImportOutcome,
  ImportPlan,
  ImportPreview,
  ImportResult,
  ImportStatus,
  ImportWrite,
  ProjectId,
  Selection,
} from './types';

// Servicio de importación del proceso principal (T217–T221; plan pmo-importacion §3.1, §3.4 y §4). Orquesta la vista
// previa, el aplicar y el deshacer sobre el núcleo puro (`planImport`, `composeWrites`). Lee la revisión de datos con
// `revision()` y **nunca** la escribe: solo `handle` la sube (§3.1). El libro leído vive en la ranura (`session`);
// el renderer solo lleva el token.

export interface ImportServiceDeps {
  repo: Pick<
    ProjectRepository,
    | 'get'
    | 'getIgnoringTransfer'
    | 'listIds'
    | 'getDraft'
    | 'setPublication'
    | 'writeImport'
    | 'recordProgress'
  >;
  /** Día local de hoy, para el historial del avance. */
  today(): IsoDay;
  ids: Pick<IdService, 'folderIds'>;
  /** `service.refresh`: recalcula, instantánea, «Pendiente de publicar» y publica (T215). */
  refresh(id: ProjectId): ServiceResult<ProjectView>;
  /** `publisher.unpublish`: `false` si la copia no se pudo retirar. */
  unpublish(id: ProjectId): boolean;
  teamParams(): TeamParams;
  hasTeamFolder(): boolean;
  /** Extensión y tamaño antes de leer bytes (`import/read-book.ts`). */
  readBook(path: string): Promise<ReadBookResult>;
  /** Cuadro nativo de archivos; `null` si la persona canceló. */
  chooseWorkbook(): Promise<string | null>;
  /** Lectura del contador de cambios de datos de `handle` (§3.1). */
  revision(): number;
  /** Milisegundos, para la caducidad de la ranura. */
  now(): number;
  /** `crypto.randomUUID`. */
  newToken(): string;
  /** Registro de deshacer compartido con la importación del cronograma (T340); sin él, uno propio. */
  undo?: UndoStore;
}

export interface ImportService {
  inspect(args: { target: ProjectId | null }): Promise<ImportOutcome<ImportPreview | { canceled: true }>>;
  /** Síncrono de punta a punta: ningún `await` (§3.1, «Revisión de datos»). */
  apply(args: {
    token: string;
    selections: Selection[];
    continueOnFailure: boolean;
  }): ImportOutcome<ImportResult>;
  /** Síncrono de punta a punta: ningún `await`. */
  undo(): ImportOutcome<UndoResult>;
  /** Solo lectura: ¿se puede ofrecer «Deshacer importación»? */
  status(): ImportOutcome<ImportStatus>;
}

export interface UndoResult {
  restored: ProjectId[];
  removed: ProjectId[];
  /** Restaurados cuya copia quedó «Pendiente de publicar» (sin carpeta del equipo). */
  pending: ProjectId[];
}

/** Un proyecto marcado que pasó las comprobaciones del plan y está listo para escribirse. */
interface Ready {
  order: number;
  selection: Selection;
  write: ImportWrite;
  /** Calculado antes de escribir: después del commit no queda nada que pueda lanzar al armar el resumen. */
  counts: { filled: number; added: number };
}

/** Cuántos campos se llenan y cuántos elementos se agregan, para el resumen. */
function counts(plan: ImportPlan, write: ImportWrite): { filled: number; added: number } {
  if (write.kind === 'complete') {
    const { fills, adds, truncated } = plan.preview;
    return { filled: fills.length + truncated.fills, added: adds.length + truncated.adds };
  }
  const s = summaryOf(write.data);
  return {
    filled: s.general + s.classification + s.controlPoints,
    added: s.milestones + s.raid + s.tests + s.benefits,
  };
}

type Publication = ImportResult['applied'][number]['publication'];

const fail = (code: Exclude<ImportOutcome<never>, { ok: true }>['code'], message?: string) =>
  ({ ok: false, code, ...(message === undefined ? {} : { message }) }) as const;

export function createImportService(deps: ImportServiceDeps): ImportService {
  const { repo } = deps;
  const session = createImportSession({ now: deps.now, newToken: deps.newToken });
  const undoStore = deps.undo ?? createUndoStore();

  /** Publica tras confirmar la escritura; un fallo inesperado deja «Pendiente de publicar» (`retryPending`). */
  const publishAfterWrite = (id: ProjectId): Publication => {
    try {
      const refreshed = deps.refresh(id);
      return refreshed.ok ? refreshed.value.publicationStatus : 'Pendiente de publicar';
    } catch {
      return 'Pendiente de publicar';
    }
  };

  /** El estado de la app que planifica la importación, con UNA lectura de la carpeta del equipo (R7). En modo
   * completar la carpeta no se exige: sin ella, ningún ID está ocupado por otra persona. */
  const appView = (mode: ImportMode): AppView | null => {
    const folder = deps.ids.folderIds();
    if (!folder.ok && mode === 'create') return null;
    const projects = repo
      .listIds()
      .map((id) => repo.getIgnoringTransfer(id))
      .filter((p): p is Project => p !== null);
    return {
      projects,
      folderIds: folder.ok ? folder.value : new Set<string>(),
      draftSections: (id) => BOOK_SECTIONS.filter((section) => repo.getDraft(draftKey(id, section)) !== null),
    };
  };

  return {
    async inspect({ target }) {
      try {
        const mode: ImportMode = target === null ? 'create' : { complete: target };
        if (mode === 'create' && !deps.hasTeamFolder()) return fail('NoTeamFolder');
        if (target !== null && repo.getIgnoringTransfer(target) === null)
          return fail('TargetNotInApp', errorText('TargetNotInApp', { id: target }));
        const chosen = await deps.chooseWorkbook();
        if (chosen === null) return { ok: true, value: { canceled: true } };
        const file = await deps.readBook(chosen);
        if (!file.ok)
          return file.code === 'Unreadable'
            ? fail('Unreadable', errorText('Unreadable', { reason: FILE_UNREADABLE }))
            : fail(file.code);
        const fileName = path.basename(chosen);
        const read = await readWorkbook(file.bytes, fileName);
        if ('unreadable' in read)
          return fail('Unreadable', errorText('Unreadable', { reason: read.unreadable }));
        if (read.scheduleBook !== undefined) return fail('ScheduleBook', errorText('ScheduleBook'));
        if (read.transferBook !== undefined) return fail('TransferBook', errorText('TransferBook'));
        if (read.projects.length === 0) return fail('NoProjects');
        if (target !== null && !read.projects.some((p) => p.sourceId.trim() === target))
          return fail('TargetNotInBook', errorText('TargetNotInBook', { id: target }));

        // Desde aquí, todo síncrono: el estado leído y la revisión guardada son del mismo instante.
        const app = appView(mode);
        if (app === null) return fail('NoTeamFolder');
        const plans = planImport(read.projects, app, deps.teamParams(), mode);
        const token = session.open({ mode, fileName, content: read.projects, revision: deps.revision() });
        return {
          ok: true,
          value: {
            token,
            file: bookText(fileName),
            mode,
            // El lector ya arma avisos en español, pero pueden citar texto del libro (IDs, nombres de hoja).
            bookWarnings: read.warnings.map(bookText),
            projects: plans.map((p) => p.preview),
            nothingToImport: isNothingToImport(plans),
            draftBlocked: draftBlockedCount(plans),
          },
        };
      } catch {
        return fail('Unexpected');
      }
    },

    apply({ token, selections, continueOnFailure }) {
      let written: Ready[] = [];
      /** Válidos que no se escribieron porque el lote (`continueOnFailure = false`) no se escribió. */
      let notApplied: Ready[] = [];
      // `apply` es síncrono: la revisión leída al empezar es la del commit (no se vuelve a leer tras escribir).
      let revisionBefore = 0;
      const failed: { order: number; sourceId: string; reason: string }[] = [];
      try {
        const slot = session.get(token);
        if (slot === null) return fail('PreviewExpired');
        revisionBefore = deps.revision();
        if (slot.revision !== revisionBefore) return fail('PreviewStale');
        if (new Set(selections.map((s) => s.sourceId)).size !== selections.length)
          return fail('InvalidSelection');

        // El plan se recalcula con el estado ACTUAL: lo que se escribe nunca sale de lo que mostró la vista previa.
        const app = appView(slot.mode);
        if (app === null) return fail('NoTeamFolder');
        const plans = new Map(
          planImport(slot.content, app, deps.teamParams(), slot.mode).map((p) => [p.sourceId, p]),
        );
        if (selections.some((s) => !plans.has(s.sourceId))) return fail('InvalidSelection');

        const ready: Ready[] = [];
        selections.forEach((selection, order) => {
          const plan = plans.get(selection.sourceId) as ImportPlan;
          if (plan.choices.includes(selection.action)) {
            const write = composeWrites(plan, selection);
            ready.push({ order, selection, write, counts: counts(plan, write) });
          } else
            failed.push({
              order,
              sourceId: selection.sourceId,
              reason: plan.preview.reason ?? failedNotAllowed(plan.state),
            });
        });
        const writeFailed = (r: Ready) =>
          failed.push({ order: r.order, sourceId: r.selection.sourceId, reason: FAILED_WRITE });

        if (!continueOnFailure) {
          // Una sola transacción: si algo falla, nada se escribe y la ranura sigue viva («Importar los demás»).
          if (failed.length > 0) notApplied = ready;
          else if (ready.length > 0) {
            try {
              repo.writeImport(ready.map((r) => r.write));
              written = ready;
            } catch (error) {
              const culprit = error instanceof ImportWriteError ? ready[error.index] : undefined;
              if (culprit === undefined) ready.forEach(writeFailed);
              else {
                writeFailed(culprit);
                notApplied = ready.filter((r) => r !== culprit);
              }
            }
          }
        } else {
          // La persona confirmó «Importar los demás»: una transacción por proyecto.
          for (const r of ready) {
            try {
              repo.writeImport([r.write]);
              written.push(r);
            } catch {
              writeFailed(r);
            }
          }
        }
      } catch {
        if (written.length === 0) return fail('Unexpected');
      }

      const failedOut = failed
        .sort((a, b) => a.order - b.order)
        .map(({ sourceId, reason }) => ({ sourceId, reason }));
      const notAppliedOut = notApplied.map((r) => r.selection.sourceId);
      if (written.length === 0)
        return {
          ok: true,
          value: { applied: [], failed: failedOut, notApplied: notAppliedOut, undoAvailable: false },
        };

      // Lo escrito ya está confirmado: el registro de deshacer y el cierre de la ranura van ANTES de publicar y armar
      // el resultado, para que un fallo ahí no deje datos escritos sin deshacer ni una ranura reutilizable.
      // `handle` sube la revisión en cuanto este manejador devuelve: el registro nace con el valor de después.
      undoStore.set({
        source: 'portafolio',
        revisionAfter: revisionBefore + 1,
        entries: written.map((r) =>
          r.write.kind === 'create'
            ? { kind: 'created', id: r.write.id }
            : { kind: 'completed', id: r.write.id, before: r.write.before },
        ),
      });
      session.clear();

      const entry = (r: Ready, publication: Publication): ImportResult['applied'][number] => ({
        sourceId: r.selection.sourceId,
        id: r.write.id,
        kind: r.write.kind === 'create' ? 'created' : 'completed',
        ...r.counts,
        publication,
      });
      let appliedOut: ImportResult['applied'];
      try {
        appliedOut = written.map((r) => entry(r, publishAfterWrite(r.write.id)));
      } catch {
        appliedOut = written.map((r) => entry(r, 'Pendiente de publicar'));
      }
      return {
        ok: true,
        value: { applied: appliedOut, failed: failedOut, notApplied: [], undoAvailable: true },
      };
    },

    undo() {
      const record = undoStore.get();
      if (record === null) return fail('NothingToUndo');
      // Otro cambio de datos desde la importación: restaurar pisaría lo que vino después.
      if (record.revisionAfter !== deps.revision()) {
        undoStore.clear();
        return fail('UndoStale');
      }
      const created = record.entries.filter((e) => e.kind === 'created').map((e) => e.id);
      const completed = record.entries.filter((e) => e.kind === 'completed');

      // (1) Lo creado: «Pendiente de publicar» y retirar su copia, ANTES de borrarlo. Si una copia no se puede
      // retirar, no se deshace nada y lo ya tocado se vuelve a publicar.
      const touched: ProjectId[] = [];
      const rollBack = (): void => {
        for (const id of touched) publishAfterWrite(id);
      };
      try {
        for (const id of created) {
          const project = repo.getIgnoringTransfer(id);
          if (project === null) continue;
          repo.setPublication(id, 'Pendiente de publicar', project.lastPublishedAt);
          touched.push(id);
          if (project.lastPublishedAt !== null && !deps.unpublish(id)) {
            rollBack();
            return fail('CannotUnpublish', errorText('CannotUnpublish', { id }));
          }
        }
        // (2) Una transacción: secciones previas de lo completado y quitar lo creado.
        repo.writeImport([
          ...completed.map((e): ImportBatchItem => ({
            kind: 'complete',
            id: e.id,
            sections: e.before,
            before: {},
          })),
          ...created.map((id): ImportBatchItem => ({ kind: 'remove', id })),
        ]);
      } catch {
        rollBack();
        return fail('Unexpected');
      }

      // El historial del día vuelve a reflejar el cronograma restaurado, no el importado.
      for (const e of completed) if (e.before.schedule) repo.recordProgress(e.id, deps.today());

      // (3) Republicar lo restaurado.
      undoStore.clear();
      const restored = completed.map((e) => e.id);
      const pending = restored.filter((id) => publishAfterWrite(id) === 'Pendiente de publicar');
      return { ok: true, value: { restored, removed: created, pending } };
    },

    status() {
      const record = undoStore.get();
      if (record === null || record.revisionAfter !== deps.revision())
        return { ok: true, value: { undo: null } };
      return {
        ok: true,
        value: {
          undo: {
            created: record.entries.filter((e) => e.kind === 'created').map((e) => e.id),
            completed: record.entries.filter((e) => e.kind === 'completed').map((e) => e.id),
            source: record.source,
          },
        },
      };
    },
  };
}
