import { useCallback, useRef, useState } from 'react';
import type { Client } from '../../../../renderer/api';
import { Pill } from '../../../../renderer/ui/Pill';
import { looksTechnical } from '../portfolio/DataTabModel';

// «Exportar cronograma a Excel» (T354; boceto pmo-cronograma 30): el cuadro de guardar lo abre el proceso principal y
// el libro es aparte (`{ID}-cronograma.xlsx`). Mismo patrón que `useSchedulePdf`: «Preparando…» con el botón aún
// enfocable (`aria-disabled`) y una sola llamada a la vez. Exportar no cambia nada en la app.

export const EXCEL_EXPORTED = 'Cronograma exportado exitosamente';
export const EXCEL_EXPORT_FAILED = 'No se pudo exportar el cronograma. Vuelve a intentarlo.';

const safeMessage = (message: string): string => {
  const text = message.trim();
  return text === '' || looksTechnical(text) ? EXCEL_EXPORT_FAILED : text;
};

export type ExcelNote = { kind: 'saved' | 'error'; text: string } | null;

export function useScheduleExcel(client: Client, projectId: string) {
  const [exporting, setExporting] = useState(false);
  const [note, setNote] = useState<ExcelNote>(null);
  const busy = useRef(false);
  const run = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setExporting(true);
    setNote(null);
    try {
      const result = await client.schedule.exportExcel(projectId);
      if (!result.ok) setNote({ kind: 'error', text: safeMessage(result.message) });
      else if (result.value.saved) setNote({ kind: 'saved', text: EXCEL_EXPORTED });
    } catch {
      setNote({ kind: 'error', text: EXCEL_EXPORT_FAILED });
    } finally {
      busy.current = false;
      setExporting(false);
    }
  }, [client, projectId]);
  return { exporting, note, run };
}

export function ExportExcelButton({
  exporting,
  empty,
  onExport,
}: {
  exporting: boolean;
  /** Sin tareas no hay nada que exportar. */
  empty: boolean;
  onExport: () => void;
}) {
  return (
    <button
      className="btn"
      type="button"
      disabled={empty}
      aria-disabled={exporting ? true : undefined}
      onClick={() => {
        if (!exporting) onExport();
      }}
    >
      {exporting ? 'Preparando…' : 'Exportar cronograma a Excel'}
    </button>
  );
}

export function ExcelNotice({ note }: { note: ExcelNote }) {
  if (note === null) return null;
  return note.kind === 'saved' ? (
    <div className="notice noprint" style={{ marginBottom: 16 }} role="status">
      <Pill tone="good">{note.text}</Pill>
      <p>Exportar no cambia nada en la app.</p>
    </div>
  ) : (
    <div className="notice crit-edge noprint" style={{ marginBottom: 16 }} role="alert">
      <p>{note.text}</p>
    </div>
  );
}
