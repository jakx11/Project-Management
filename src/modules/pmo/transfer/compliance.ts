import { daysBetween } from '../schedule/dates';
import { computeSchedule } from '../schedule/compute';
import type { IsoDay, ScheduleData } from '../schedule/types';

export interface ScheduleCompliance {
  pct: number | null;
  source: 'cronograma' | 'manual';
}

const MANUAL: ScheduleCompliance = { pct: null, source: 'manual' };

/**
 * Cumplimiento del cronograma (modelo §4): duración de la línea base ÷ (duración + desviación) × 100, entero.
 * Sin cronograma, sin línea base o con duración no positiva se captura a mano.
 */
export function scheduleCompliance(schedule: ScheduleData | null, today: IsoDay): ScheduleCompliance {
  if (schedule === null) return MANUAL;
  let first: IsoDay | null = null;
  let last: IsoDay | null = null;
  for (const t of schedule.tasks) {
    if (t.baselineStart !== null && (first === null || t.baselineStart < first)) first = t.baselineStart;
    if (t.baselineEnd !== null && (last === null || t.baselineEnd > last)) last = t.baselineEnd;
  }
  if (first === null || last === null) return MANUAL;
  const duration = daysBetween(first, last);
  if (duration <= 0) return MANUAL;
  const deviation = computeSchedule(schedule, schedule.cutoffDate ?? today).deviationDays;
  if (deviation === null || duration + deviation <= 0) return MANUAL;
  return { pct: Math.round((duration / (duration + deviation)) * 100), source: 'cronograma' };
}
