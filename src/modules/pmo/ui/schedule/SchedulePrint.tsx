import { useCallback, useRef, useState } from 'react';
import type { Client } from '../../../../renderer/api';
import { usePdfPreview } from '../../../../renderer/ui/PdfPreview';
import logo from '../../../../renderer/assets/somoscmi.png';
import { PHASE_NAMES, roundPct } from '../../schedule/compute';
import { levelsOf } from '../../schedule/tree';
import type { StepGroup } from '../../schedule/groups';
import type { ScheduleData } from '../../schedule/types';
import type { ScheduleComputed } from '../../schedule/compute';
import { looksTechnical } from '../portfolio/DataTabModel';
import { stepMeta, TaskPill } from './parts';

// Impresión del cronograma (T337; boceto 26–29): el botón pide `schedule.exportPdf` con la vista visible y el
// proceso principal imprime la ventana con la maquetación `@media print` (`schedule.css`). Aquí viven el estado del
// botón, el encabezado propio de la hoja (solo en papel) y la tabla completa de la vista Tabla (solo en papel).

export const PRINT_FAILED = 'No se pudo guardar el PDF. Vuelva a intentarlo.';

const safePdfMessage = (message: string): string => {
  const text = message.trim();
  return text === '' || looksTechnical(text) ? PRINT_FAILED : text;
};

export type PrintNote = { kind: 'saved' | 'error'; text: string } | null;

export function useSchedulePdf(client: Client, projectId: string) {
  const [printing, setPrinting] = useState(false);
  const [note, setNote] = useState<PrintNote>(null);
  const busy = useRef(false);
  const { show, dialog } = usePdfPreview(client, () => setNote({ kind: 'saved', text: 'PDF guardado.' }));
  const print = useCallback(
    async (view: string) => {
      if (busy.current) return;
      busy.current = true;
      setPrinting(true);
      setNote(null);
      try {
        const result = await client.schedule.exportPdf({ projectId, view: view as never });
        if (!result.ok) setNote({ kind: 'error', text: safePdfMessage(result.message) });
        else show(result.value);
      } catch {
        setNote({ kind: 'error', text: PRINT_FAILED });
      } finally {
        busy.current = false;
        setPrinting(false);
      }
    },
    [client, projectId, show],
  );
  return { printing, note, print, preview: dialog };
}

export function PrintButton({ printing, onPrint }: { printing: boolean; onPrint: () => void }) {
  return (
    <button
      className="btn"
      type="button"
      aria-disabled={printing ? true : undefined}
      onClick={() => {
        if (!printing) onPrint();
      }}
    >
      {printing ? 'Preparando…' : 'Imprimir o guardar como PDF'}
    </button>
  );
}

export function PrintNotice({ note }: { note: PrintNote }) {
  return (
    <div className="noprint">
      {note?.kind === 'saved' ? (
        <p role="status" className="cr-pdfnote">
          {note.text}
        </p>
      ) : null}
      {note?.kind === 'error' ? (
        <div className="notice crit-edge" style={{ marginBottom: 16 }} role="alert">
          <p>{note.text}</p>
        </div>
      ) : null}
    </div>
  );
}

const VIEW_LABELS: Record<string, string> = {
  tabla: 'Tabla',
  resumen: 'Resumen',
  fechas: 'Fechas clave',
  gantt: 'Gantt',
};

/** Encabezado de la hoja impresa: proyecto, vista, fecha de corte usada, línea base y avance. En pantalla está oculto. */
export function PrintHeader({
  projectId,
  projectName,
  view,
  cutoff,
  cutoffIsToday,
  baselineVersion,
  globalPct,
}: {
  projectId: string;
  projectName: string;
  view: string;
  cutoff: string;
  cutoffIsToday: boolean;
  baselineVersion: string | null | undefined;
  globalPct: number | null;
}) {
  return (
    <header className="cr-print-head" aria-hidden="true">
      <div>
        <div className="org">PULSE · PMO TI Energía · Cronograma · {VIEW_LABELS[view] ?? view}</div>
        <p className="ttl">
          <span className="id">{projectId}</span> {projectName}
        </p>
        <p className="meta">
          <span>
            Fecha de corte: <b>{cutoff}</b>
            {cutoffIsToday ? ' (hoy)' : ''}
          </span>
          <span>
            Línea base:{' '}
            <b>{baselineVersion === undefined ? 'sin línea base' : (baselineVersion ?? 'sin versión')}</b>
          </span>
          {globalPct === null ? null : (
            <span>
              Avance global: <b>{String(roundPct(globalPct))} %</b>
            </span>
          )}
        </p>
      </div>
      <img src={logo} alt="" />
    </header>
  );
}

/** La Tabla completa para papel: todas las columnas capturadas y el estado con glifo. */
export function PrintTable({
  schedule,
  computed,
  groups,
}: {
  schedule: ScheduleData;
  computed: ScheduleComputed;
  /** Los pasos de una planta: la hoja sale agrupada y completa, con o sin pasos plegados en pantalla. */
  groups: readonly StepGroup[] | null;
}) {
  const dash = (v: string | number | null): string => (v === null ? '—' : String(v));
  const levels = levelsOf(schedule.tasks);
  const row = (i: number) => {
    const t = schedule.tasks[i];
    if (t === undefined) return null;
    const c = computed.tasks[i];
    return (
      <tr key={`${t.id}-${String(i)}`}>
        <td className="mono">{t.id}</td>
        <td title={PHASE_NAMES[t.phase]}>{t.phase}</td>
        <td style={levels[i] === 1 ? undefined : { paddingLeft: `${String(((levels[i] ?? 1) - 1) * 4)}mm` }}>
          {t.activity}
        </td>
        <td>{dash(t.owner)}</td>
        <td>{t.isMilestone ? 'Sí' : 'No'}</td>
        <td>{dash(t.dependsOn)}</td>
        <td className="r">{dash(t.durationDays)}</td>
        <td className="r">{dash(t.plannedStart)}</td>
        <td className="r">{dash(t.plannedEnd)}</td>
        <td className="r">{dash(t.actualStart)}</td>
        <td className="r">{dash(t.actualEnd)}</td>
        <td className="r">{t.progressPct === null ? '—' : `${String(roundPct(t.progressPct))} %`}</td>
        <td>{c === undefined ? null : <TaskPill status={c.status} />}</td>
      </tr>
    );
  };
  return (
    <table className="cr-print-table" aria-hidden="true">
      <thead>
        <tr>
          <th>ID</th>
          <th>Fase</th>
          <th>Actividad</th>
          <th>Responsable</th>
          <th>Hito</th>
          <th>Dep.</th>
          <th className="r">Días</th>
          <th className="r">Inicio planificado</th>
          <th className="r">Fin planificado</th>
          <th className="r">Inicio real</th>
          <th className="r">Fin real</th>
          <th className="r">%</th>
          <th>Estado</th>
        </tr>
      </thead>
      {groups === null ? (
        <tbody>{schedule.tasks.map((_, i) => row(i))}</tbody>
      ) : (
        groups.map((g) => (
          <tbody key={g.title}>
            <tr className="cr-print-step">
              <th colSpan={13}>{`${g.title} — ${stepMeta(g.count, g.pct)}`}</th>
            </tr>
            {g.indexes.map(row)}
          </tbody>
        ))
      )}
    </table>
  );
}
