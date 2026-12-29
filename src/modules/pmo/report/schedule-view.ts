// Lo que el reporte del cronograma y la pantalla Resumen escriben y dibujan igual (reportes-pantallas, CR-04, CR-05):
// cifras, curva S y sus notas. Puro: el HTML lo arma el principal y la pantalla lo pinta.
import { roundPct } from '../schedule/compute';
import { addDays, daysBetween } from '../schedule/dates';
import type { IsoDay } from '../schedule/types';
import { LIGHT_LABEL, type Curve, type Point, type ScheduleReportData } from './schedule-data';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const dayText = (iso: IsoDay | null): string =>
  iso === null ? '—' : iso.split('-').reverse().join('/');
const monthText = (iso: IsoDay): string => `${MONTHS[Number(iso.slice(5, 7)) - 1] ?? ''} ${iso.slice(0, 4)}`;
export const pctText = (v: number | null): string => (v === null ? '—' : `${String(roundPct(v))} %`);
export const daysText = (n: number): string => `${String(Math.abs(n))} ${Math.abs(n) === 1 ? 'día' : 'días'}`;

export const LIGHT_ICON: Readonly<Record<ScheduleReportData['light'], string>> = {
  verde: '✓',
  ambar: '▲',
  rojo: '✕',
  gris: '○',
};

export const lightLabel = (d: ScheduleReportData): string =>
  d.light === 'gris' && d.groups.length === 0 ? 'Sin tareas' : LIGHT_LABEL[d.light];

/** La frase de estado sin el rótulo, que ya va en la píldora. */
export function saidSentence(d: ScheduleReportData): string {
  const label = `${lightLabel(d)}: `;
  const sentence = d.sentence.startsWith(label) ? d.sentence.slice(label.length) : d.sentence;
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

export interface Figure {
  label: string;
  value: string;
  note: string;
  tone: '' | 'mid' | 'bad';
}

export function scheduleFigures(d: ScheduleReportData): Figure[] {
  const dev = d.deviationDays;
  const shift =
    dev === null ? '' : dev > 0 ? ` · +${daysText(dev)}` : dev < 0 ? ` · −${daysText(dev)}` : ' · sin desvío';
  return [
    {
      label: 'Avance real',
      value: pctText(d.actualPct),
      note: d.plannedPct === null ? 'sin línea base' : `planificado ${pctText(d.plannedPct)}`,
      tone: '',
    },
    {
      label: 'Fin previsto',
      value: dayText(d.forecastEnd),
      note: d.baselineEnd === null ? 'sin línea base' : `línea base ${dayText(d.baselineEnd)}${shift}`,
      tone: dev !== null && dev > 0 ? 'mid' : '',
    },
    {
      label: 'Tareas atrasadas',
      value: String(d.late),
      note: `en riesgo ${String(d.atRisk)}`,
      tone: d.late > 0 ? 'bad' : '',
    },
    {
      label: 'Hitos cumplidos',
      value: `${String(d.milestones.done)} de ${String(d.milestones.total)}`,
      note: `${String(d.milestones.overdue)} ${d.milestones.overdue === 1 ? 'vencido' : 'vencidos'}`,
      tone: d.milestones.overdue > 0 ? 'bad' : '',
    },
  ];
}

export interface CurveMarks {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  grid: { v: number; y: string; labelY: string }[];
  ticks: { x: string; label: string; anchor: 'start' | 'middle' | 'end' }[];
  cut: { x: string; labelX: string; anchor: 'start' | 'end' };
  lines: { cls: 'base' | 'plan' | 'est' | 'real'; d: string }[];
  points: { cls: 'hit' | 'dot'; x: string; y: string; r: number; title: string }[];
}

const n1 = (x: number): string => String(Math.round(x * 10) / 10);

export function curveMarks(curve: Curve, cutoff: IsoDay): CurveMarks {
  const width = 1000;
  const height = 320;
  const left = 48;
  const right = 16;
  const top = 14;
  const bottom = 30;
  const span = Math.max(1, daysBetween(curve.from, curve.to));
  const x = (d: IsoDay): number => left + (daysBetween(curve.from, d) / span) * (width - left - right);
  const y = (v: number): number => top + (1 - v / 100) * (height - top - bottom);
  const lines = (
    [
      ['base', curve.baseline],
      ['plan', curve.planned],
      ['est', curve.estimated],
      ['real', curve.recorded],
    ] as const
  ).flatMap(([cls, points]) =>
    points.length < 2
      ? []
      : [{ cls, d: points.map((p, i) => `${i === 0 ? 'M' : 'L'}${n1(x(p.day))} ${n1(y(p.pct))}`).join(' ') }],
  );
  const hits = (label: string, list: readonly Point[], cls: 'hit' | 'dot'): CurveMarks['points'] =>
    list.map((p) => ({
      cls,
      x: n1(x(p.day)),
      y: n1(y(p.pct)),
      r: cls === 'hit' ? 6 : 4,
      title: `${label} · ${dayText(p.day)}: ${pctText(p.pct)}`,
    }));
  const near = x(cutoff) > width - 90;
  return {
    width,
    height,
    left,
    right,
    top,
    bottom,
    grid: [0, 25, 50, 75, 100].map((v) => ({ v, y: n1(y(v)), labelY: n1(y(v) + 4) })),
    ticks: [0, 0.25, 0.5, 0.75, 1].map((f, i) => {
      const d = addDays(curve.from, Math.round(span * f));
      return { x: n1(x(d)), label: monthText(d), anchor: i === 0 ? 'start' : i === 4 ? 'end' : 'middle' };
    }),
    cut: { x: n1(x(cutoff)), labelX: n1(x(cutoff) + (near ? -6 : 6)), anchor: near ? 'end' : 'start' },
    lines,
    points: [
      ...hits('Línea base', curve.baseline, 'hit'),
      ...hits('Plan vigente', curve.planned, 'hit'),
      ...hits('Estimado', curve.estimated, 'hit'),
      ...hits('Real', curve.recorded, 'dot'),
    ],
  };
}

export const CURVE_ARIA = 'Curva S: línea base, plan vigente y avance real hasta la fecha de corte';
export const NO_CURVE = 'El cronograma no tiene fechas suficientes para dibujar la curva.';

export function curveLegend(d: ScheduleReportData, curve: Curve): { cls: string; label: string }[] {
  return [
    ...(d.hasBaseline ? [{ cls: 'l-base', label: 'Línea base' }] : []),
    { cls: 'l-plan', label: 'Plan vigente' },
    { cls: 'l-est', label: 'Real estimado' },
    ...(curve.recorded.length > 0 ? [{ cls: 'l-real', label: 'Real registrado' }] : []),
  ];
}

export function curveNote(d: ScheduleReportData, curve: Curve): string {
  return [
    d.hasBaseline ? '' : 'Sin línea base: no se dibuja la línea comprometida.',
    curve.recorded.length === 0
      ? 'No hay avances registrados hasta la fecha de corte: la línea real es una estimación con las fechas reales y el avance actual.'
      : `Antes del ${dayText(curve.recorded[0]?.day ?? null)} la línea real es una estimación con las fechas reales y el avance actual.`,
  ]
    .filter((t) => t !== '')
    .join(' ');
}

export const breakdownNote = (b: { count: number; planned: number | null }): string =>
  `${String(b.count)} ${b.count === 1 ? 'tarea' : 'tareas'}${b.planned === null ? '' : ` · planificado ${pctText(b.planned)}`}`;
