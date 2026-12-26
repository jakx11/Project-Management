import { useRef, useState, type KeyboardEvent } from 'react';
import { StateIcon } from '../../../../renderer/ui/icons';
import { roundPct } from '../../schedule/compute';
import { daysBetween } from '../../schedule/dates';
import { model, type GanttRow } from '../../schedule/gantt';
import { stepGroups } from '../../schedule/groups';
import { stepMeta, TASK_TONE, TaskPill } from './parts';
import type { ViewProps } from './ScheduleTab';

// Gantt (boceto 21–23; D-11): lista HTML con las barras dibujadas aparte y ocultas a las ayudas técnicas. Solo
// lectura: sin arrastre. Un solo elemento con `tabIndex=0` (↑/↓, Inicio, Fin recorren las filas; Intro o clic lleva
// la tarea a la Tabla) y el nombre accesible de cada fila lleva estado, hito, avance y línea base en texto (CR-26).

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const GANTT_TEXTS = {
  legendPlan: 'Plan, relleno = avance',
  legendBase: 'Línea base',
  legendMilestone: 'Hito',
  legendCut: 'Fecha de corte',
  hint: 'solo lectura · las fechas se cambian en la Tabla',
  noBar: 'Sin inicio o fin planificado: sin barra.',
} as const;

const BAR_TONE: Record<string, string> = {
  good: 'good',
  crit: 'crit',
  warn: 'warn',
  acc: 'acc',
  neutral: 'neutral',
};

interface Group {
  key: string;
  title: string;
  rows: GanttRow[];
  /** `null` en los grupos por fase: no se pliegan. */
  step: { n: number | null; meta: string; open: boolean; toggle: () => void } | null;
}

export function Gantt({ schedule, computed, cutoff, goToTask, plant }: ViewProps) {
  const gantt = model(schedule, computed, cutoff);
  // Una planta se lee por sus 12 pasos; los demás proyectos, por fase.
  const byId = new Map(gantt.groups.flatMap((g) => g.rows).map((row) => [row.taskId, row]));
  const groups: Group[] =
    plant === null || schedule.tasks.length === 0
      ? gantt.groups.map((g) => ({
          key: String(g.phase),
          title: `${String(g.phase)} · ${g.phaseName}`,
          rows: g.rows,
          step: null,
        }))
      : stepGroups(schedule.tasks, plant.names).map((g) => ({
          key: g.step === null ? 'sin' : String(g.step),
          title: g.title,
          rows: g.indexes.flatMap((i) => byId.get(schedule.tasks[i]?.id ?? '') ?? []),
          step: {
            n: g.step,
            meta: stepMeta(g.count, g.pct),
            open: plant.isOpen(g.step),
            toggle: () => plant.toggle(g.step),
          },
        }));
  const flat = groups.flatMap((g) => (g.step?.open === false ? [] : g.rows)).map((row) => ({ row }));
  const [active, setActive] = useState<string | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const focusedId = flat.some((f) => f.row.taskId === active) ? active : (flat[0]?.row.taskId ?? null);

  const total = gantt.range === null ? 0 : daysBetween(gantt.range.from, gantt.range.to) + 1;
  const pct = (offset: number): number => (total === 0 ? 0 : (offset / total) * 100);

  const months: { left: number; label: string }[] = [];
  if (gantt.range !== null) {
    let day = gantt.range.from;
    // Primer día de cada mes dentro del rango (más el primer día del rango).
    months.push({ left: 0, label: monthLabel(day, true) });
    for (;;) {
      const [y, m] = day.split('-');
      const next = `${m === '12' ? String(Number(y) + 1) : (y ?? '')}-${m === '12' ? '01' : String(Number(m) + 1).padStart(2, '0')}-01`;
      if (next > gantt.range.to) break;
      months.push({
        left: pct(daysBetween(gantt.range.from, next)),
        label: monthLabel(next, next.endsWith('-01-01')),
      });
      day = next;
    }
  }

  const move = (to: number) => {
    const target = flat[Math.max(0, Math.min(flat.length - 1, to))];
    if (target === undefined) return;
    setActive(target.row.taskId);
    buttons.current.get(target.row.taskId)?.focus();
  };
  const onKeyDown = (event: KeyboardEvent, at: number) => {
    if (event.key === 'ArrowDown') move(at + 1);
    else if (event.key === 'ArrowUp') move(at - 1);
    else if (event.key === 'Home') move(0);
    else if (event.key === 'End') move(flat.length - 1);
    else return;
    event.preventDefault();
  };

  const cutText = `Corte ${cutoff.slice(8).replace(/^0/, '')} ${MONTHS[Number(cutoff.slice(5, 7)) - 1] ?? ''}`;

  return (
    <section className="panel" aria-labelledby="h-gantt" data-no-html>
      <div className="panel-h">
        <h2 id="h-gantt">Gantt</h2>
        <span className="meta">{GANTT_TEXTS.hint}</span>
      </div>
      <div className="cr-gantt">
        <div className="cr-legend" aria-hidden="true">
          <span>
            <i className="sw" />
            {GANTT_TEXTS.legendPlan}
          </span>
          <span>
            <i className="sw b" />
            {GANTT_TEXTS.legendBase}
          </span>
          <span>
            <i className="sw d" />
            {GANTT_TEXTS.legendMilestone}
          </span>
          <span>
            <i className="sw c" />
            {GANTT_TEXTS.legendCut}
          </span>
        </div>
        <div className="cr-gwrap">
          <div className="cr-axis" aria-hidden="true">
            <div className="lab">Tarea</div>
            <div className="tl">
              {months.map((m) => (
                <span key={m.left} className="m" style={{ left: `${String(m.left)}%` }}>
                  {m.label}
                </span>
              ))}
              {gantt.cutoffOffset === null ? null : (
                <span className="cut" style={{ left: `${String(pct(gantt.cutoffOffset))}%` }}>
                  {cutText}
                </span>
              )}
            </div>
          </div>
          {groups.map((g) => (
            <div key={g.key}>
              <div className="cr-gph" id={`gph-${g.key}`}>
                {g.step === null ? (
                  g.title
                ) : (
                  <>
                    <button type="button" aria-expanded={g.step.open} onClick={g.step.toggle}>
                      <span aria-hidden="true">{g.step.open ? '▾' : '▸'}</span>
                      {g.title}
                    </button>
                    <span className="meta">{g.step.meta}</span>
                  </>
                )}
              </div>
              <ul
                className="cr-glist"
                id={`gl-${g.key}`}
                aria-labelledby={`gph-${g.key}`}
                hidden={g.step?.open === false}
              >
                {g.rows.map((row) => {
                  const at = flat.findIndex((f) => f.row.taskId === row.taskId);
                  const task = schedule.tasks.find((t) => t.id === row.taskId);
                  const tone = BAR_TONE[TASK_TONE[row.status][0]] ?? 'neutral';
                  const eff =
                    computed.tasks[schedule.tasks.findIndex((t) => t.id === row.taskId)]?.effectivePct ?? 0;
                  const dates =
                    task?.plannedStart != null && task.plannedEnd != null
                      ? `${task.plannedStart} → ${task.plannedEnd}`
                      : 'sin fechas planificadas';
                  const baseText =
                    task?.baselineStart != null && task.baselineEnd != null
                      ? `, línea base ${task.baselineStart} a ${task.baselineEnd}`
                      : '';
                  return (
                    <li key={row.taskId}>
                      <button
                        className="cr-grow"
                        type="button"
                        id={`g-${row.taskId}`}
                        tabIndex={row.taskId === focusedId ? 0 : -1}
                        ref={(el) => {
                          if (el === null) buttons.current.delete(row.taskId);
                          else buttons.current.set(row.taskId, el);
                        }}
                        onKeyDown={(e) => onKeyDown(e, at)}
                        onFocus={() => setActive(row.taskId)}
                        onClick={() => goToTask(row.taskId)}
                      >
                        <span className="lab">
                          <span className="mono">{row.taskId}</span>
                          <span
                            className="nm"
                            style={row.level === 1 ? undefined : { paddingLeft: (row.level - 1) * 12 }}
                          >
                            {row.isMilestone ? (
                              <span
                                aria-hidden="true"
                                style={{ color: 'var(--accent-text)', marginRight: 5 }}
                              >
                                <StateIcon glyph="dia" size={10} />
                              </span>
                            ) : null}
                            {row.label}
                          </span>
                          <TaskPill status={row.status} />
                          <span className="dt">
                            {dates}
                            <span className="sr">
                              {row.isMilestone ? ' · hito' : ''} · avance {String(roundPct(eff))} %{baseText}
                            </span>
                          </span>
                        </span>
                        <span className="tl" aria-hidden="true">
                          {gantt.range === null
                            ? null
                            : months.map((m) => (
                                <span key={m.left} className="grid" style={{ left: `${String(m.left)}%` }} />
                              ))}
                          {gantt.cutoffOffset === null ? null : (
                            <span className="cutl" style={{ left: `${String(pct(gantt.cutoffOffset))}%` }} />
                          )}
                          {row.bar === null ? (
                            <em className="cr-nobar">{GANTT_TEXTS.noBar}</em>
                          ) : (
                            <>
                              <span
                                className={`cr-bar ${tone}`}
                                style={{
                                  left: `${String(pct(row.bar.from))}%`,
                                  width: `${String(Math.max(pct(row.bar.to - row.bar.from), 0.6))}%`,
                                }}
                              >
                                <i style={{ width: `${String(eff)}%` }} />
                              </span>
                              {row.isMilestone ? (
                                <span className="cr-dia" style={{ left: `${String(pct(row.bar.to))}%` }} />
                              ) : null}
                            </>
                          )}
                          {row.baseline === null ? null : (
                            <span
                              className="cr-base"
                              style={{
                                left: `${String(pct(row.baseline.from))}%`,
                                width: `${String(pct(row.baseline.to - row.baseline.from))}%`,
                              }}
                            />
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <p className="cr-ghint" id="g-hint">
        Con el teclado: <kbd>↑</kbd> <kbd>↓</kbd> recorren las tareas, <kbd>Inicio</kbd> y <kbd>Fin</kbd> van
        a la primera y a la última, <kbd>Intro</kbd> abre la tarea en la Tabla.
      </p>
    </section>
  );
}

function monthLabel(iso: string, withYear: boolean): string {
  const month = MONTHS[Number(iso.slice(5, 7)) - 1] ?? '';
  return withYear ? `${month} ${iso.slice(0, 4)}` : month;
}
