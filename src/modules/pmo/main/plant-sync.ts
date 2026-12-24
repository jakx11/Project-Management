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
 * COD → fin planificado (solo si hay COD), paso → fase, y las fechas clave oficiales en el cronograma por su nombre:
 * las que ya están conservan su fecha real y su actividad ligada; las propias no se tocan; las que faltan entran
 * mientras quepan, primero las que tienen fecha.
 */
export function syncWithPlant(general: GeneralData, schedule: ScheduleData, digest: PlantDigest): PlantSync {
  const official = new Map(digest.keyDates.map((k) => [keyDateKey(k.name), k]));
  const present = new Set<string>();
  const keyDates: KeyDate[] = schedule.keyDates.map((k) => {
    const key = keyDateKey(k.name);
    const match = present.has(key) ? undefined : official.get(key);
    present.add(key);
    return match === undefined ? k : { ...k, name: match.name, plannedDate: match.date };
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
      plannedEndDate: digest.cod ?? general.plannedEndDate,
      phase: phaseOfStep(digest.nextStep?.n ?? null),
    },
    schedule: { ...schedule, keyDates },
    unfitted,
  };
}
