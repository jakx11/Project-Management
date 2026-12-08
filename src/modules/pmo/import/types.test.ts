import type { BookSection as Section, SectionRows } from '../model';
import type {
  ImportErrorCode,
  ImportOutcome,
  ImportPlan,
  ImportPreview,
  ImportResult,
  ImportStatus,
  ImportWrite,
  Notice,
  ProjectPreview,
  Selection,
  UndoRecord,
} from './types';

// T205 — forma del contrato de la importación (plan §3.1–§3.4 y §4). AC6: la vista previa es un DTO de solo texto.

describe('tipos de la importación (AC6)', () => {
  it('Selection: un ID del libro y una de tres acciones', () => {
    expectTypeOf<Selection>().toEqualTypeOf<{ sourceId: string; action: 'create' | 'complete' | 'newId' }>();
  });

  it('ProjectPreview.state: los cinco estados del plan', () => {
    expectTypeOf<ProjectPreview['state']>().toEqualTypeOf<
      'new' | 'exists' | 'conflict' | 'invalid' | 'upToDate'
    >();
    expectTypeOf<ProjectPreview['choices']>().toEqualTypeOf<Selection['action'][]>();
    expectTypeOf<ProjectPreview['summary']>().toEqualTypeOf<Record<Section, number> | undefined>();
    expectTypeOf<ProjectPreview['truncated']>().toEqualTypeOf<{
      fills: number;
      adds: number;
      differs: number;
      notices: number;
    }>();
    expectTypeOf<Notice['kind']>().toEqualTypeOf<'quality' | 'params' | 'dropped' | 'draft' | 'ids'>();
  });

  it('la vista previa solo lleva texto: ningún valor del libro va como número ni objeto', () => {
    expectTypeOf<ProjectPreview['fills'][number]['value']>().toEqualTypeOf<string>();
    expectTypeOf<ProjectPreview['differs'][number]['app']>().toEqualTypeOf<string>();
    expectTypeOf<ProjectPreview['differs'][number]['book']>().toEqualTypeOf<string>();
    expectTypeOf<ImportPreview['file']>().toEqualTypeOf<string>();
    expectTypeOf<ImportPreview['mode']>().toEqualTypeOf<'create' | { complete: string }>();
  });

  it('ImportResult: aplicados, fallidos y si se puede deshacer', () => {
    expectTypeOf<ImportResult['applied'][number]>().toEqualTypeOf<{
      sourceId: string;
      id: string;
      kind: 'created' | 'completed';
      filled: number;
      added: number;
      publication: 'Publicado' | 'Pendiente de publicar';
    }>();
    expectTypeOf<ImportResult['failed'][number]>().toEqualTypeOf<{ sourceId: string; reason: string }>();
    expectTypeOf<ImportResult['undoAvailable']>().toEqualTypeOf<boolean>();
  });

  it('ImportPlan: lo que se escribiría, ya validado', () => {
    expectTypeOf<ImportPlan['state']>().toEqualTypeOf<ProjectPreview['state']>();
    expectTypeOf<ImportPlan['choices']>().toEqualTypeOf<Selection['action'][]>();
    expectTypeOf<ImportPlan['create']>().toEqualTypeOf<SectionRows | null>();
    expectTypeOf<ImportPlan['complete']>().toEqualTypeOf<{
      sections: Partial<SectionRows>;
      before: Partial<SectionRows>;
    } | null>();
    expectTypeOf<ImportPlan['proposedId']>().toEqualTypeOf<string | null>();
  });

  it('ImportWrite y UndoRecord: crear con datos enteros, completar con las secciones previas', () => {
    expectTypeOf<Extract<ImportWrite, { kind: 'create' }>>().toEqualTypeOf<{
      kind: 'create';
      id: string;
      data: SectionRows;
    }>();
    expectTypeOf<Extract<ImportWrite, { kind: 'complete' }>['before']>().toEqualTypeOf<
      Partial<SectionRows>
    >();
    expectTypeOf<UndoRecord['revisionAfter']>().toEqualTypeOf<number>();
  });

  it('ImportOutcome, códigos de error y estado del deshacer', () => {
    expectTypeOf<ImportOutcome<number>>().toEqualTypeOf<
      { ok: true; value: number } | { ok: false; code: ImportErrorCode; message?: string }
    >();
    expectTypeOf<'PreviewStale'>().toExtend<ImportErrorCode>();
    expectTypeOf<'CannotUnpublish'>().toExtend<ImportErrorCode>();
    expectTypeOf<ImportStatus>().toEqualTypeOf<{
      undo: { created: string[]; completed: string[]; source: 'portafolio' | 'cronograma' } | null;
    }>();
  });
});
