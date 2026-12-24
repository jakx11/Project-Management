import type { PlantDigest } from '../../../shared/plant/types';
import type { Phase } from '../domain/types';
import type { GeneralData } from '../model';
import type { KeyDate, ScheduleData } from '../schedule/types';
import { keyDateKey, MAX_KEY_DATES } from '../schedule/validate';

// Lo que el Levantamiento escribe en el proyecto (CA-20, CA-21): una sola dirección, Levantamiento → proyecto. Puro y
// repetible: aplicarlo dos veces da lo mismo.

/** Fase PULSE del paso actual (S4): 1 → Inicio; 2–7 → Planificación; 8–9 → Ejecución; 10–11 → Despliegue; 12 → Cierre. */
export function phaseOfStep(step: number | null): Phase {
  if (step === null || step >= 12) return 'Cierre';
  if (step >= 10) return 'Despliegue';
  if (step >= 8) return 'Ejecución';
  return step >= 2 ? 'Planificación' : 'Inicio';
}

export interface PlantSync {
  general: GeneralData;
  schedule: ScheduleData;
  /** Fechas clave con fecha que no caben en el cronograma (máximo 12). */
  unfitted: string[];
}

/**
 * Fin planificado: el COD; al borrarlo se borra el que venía de él (`previousCod`). Nunca queda antes del inicio.
 */
function plannedEnd(general: GeneralData, cod: string | null, previousCod: string | null): string | null {
  const fits = (end: string | null): boolean =>
    end === null || general.startDate === null || end >= general.startDate;
  const kept = general.plannedEndDate === previousCod ? null : general.plannedEndDate;
  const wanted = cod ?? kept;
  if (fits(wanted)) return wanted;
  return fits(kept) ? kept : null;
}

/** Hay avance escrito: sin él, la fase del paso 1 no la puso la persona. */
const started = (digest: PlantDigest | null): boolean =>
  digest !== null && (digest.done > 0 || digest.gatesReady > 0);

/**
 * COD → fin planificado, paso → fase, y las fechas clave oficiales en el cronograma por su nombre. Lo que el
 * Levantamiento nunca llenó no borra lo que ya hay; lo que sí tenía (`previous`) y se vació, se borra.
 * De las fechas clave, las que ya están conservan su fecha real y su actividad ligada; las propias no se tocan; las que faltan entran
 * mientras quepan, primero las que tienen fecha.
 */
export function syncWithPlant(
  general: GeneralData,
  schedule: ScheduleData,
  digest: PlantDigest,
  previous: PlantDigest | null = null,
): PlantSync {
  const had = new Set(previous?.keyDates.filter((k) => k.date !== null).map((k) => keyDateKey(k.name)));
  const official = new Map(digest.keyDates.map((k) => [keyDateKey(k.name), k]));
  const present = new Set<string>();
  const keyDates: KeyDate[] = schedule.keyDates.map((k) => {
    const key = keyDateKey(k.name);
    const match = present.has(key) ? undefined : official.get(key);
    present.add(key);
    if (match === undefined) return k;
    return { ...k, name: match.name, plannedDate: match.date ?? (had.has(key) ? null : k.plannedDate) };
  });
  const unfitted: string[] = [];
  const missing = digest.keyDates.filter((k) => !present.has(keyDateKey(k.name)));
  /** Una fecha clave oficial sin nada escrito: cede su sitio a otra que sí tiene fecha. */
  const blank = (k: KeyDate): boolean =>
    k.plannedDate === null &&
    k.actualDate === null &&
    k.linkedTaskId === null &&
    official.has(keyDateKey(k.name));
  for (const k of [...missing.filter((m) => m.date !== null), ...missing.filter((m) => m.date === null)]) {
    if (keyDates.length >= MAX_KEY_DATES) {
      if (k.date === null) continue;
      const spare = keyDates.findIndex(blank);
      if (spare === -1) {
        unfitted.push(k.name);
        continue;
      }
      keyDates.splice(spare, 1);
    }
    keyDates.push({ name: k.name, plannedDate: k.date, actualDate: null, linkedTaskId: null });
  }
  return {
    general: {
      ...general,
      plannedEndDate: plannedEnd(general, digest.cod, previous?.cod ?? null),
      phase:
        started(digest) || started(previous)
          ? phaseOfStep(digest.nextStep?.n ?? null)
          : (general.phase ?? 'Inicio'),
    },
    schedule: { ...schedule, keyDates },
    unfitted,
  };
}
