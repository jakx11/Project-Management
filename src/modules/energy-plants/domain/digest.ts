import type { PlantContext, PlantDigest } from '../../../shared/plant/types';
import { CATALOG } from './catalog';
import {
  checklistCounts,
  checklistPct,
  gateItemIds,
  gatePendingCount,
  gateReady,
  nextStepNumber,
} from './rules';
import { answeredCount } from './summary';
import { DATE_KEYS, type PlantData } from './types';

// El resumen que consume el núcleo (ficha, lista, Tablero, sincronización con el proyecto). No depende de «hoy».

const dateNames = new Map(CATALOG.fechas.map((f) => [f.k, f]));

/** Pasos que una fecha clave compromete, según su columna «Paso» («8, 12»). */
const stepsOf = (key: string): number[] =>
  (dateNames.get(key)?.paso ?? '').split(',').map((n) => Number(n.trim()));

export function plantDigest(doc: PlantData, context: PlantContext = {}): PlantDigest {
  const steps = CATALOG.steps.map((step) => {
    const marks = step.items.map((item) => doc.checklist[item.id]?.mark ?? '☐');
    return {
      n: step.n,
      name: step.nombre,
      done: marks.filter((m) => m === '☑').length,
      active: marks.filter((m) => m !== 'N/A').length,
      gateReady: gateReady(doc, step.n),
    };
  });
  const next = nextStepNumber(doc);
  const step = CATALOG.steps.find((s) => s.n === next);
  const { done, pending } = checklistCounts(doc);
  return {
    plantName: doc.info.plantName,
    modality: doc.info.modality,
    sections: doc.info.sections,
    opsRep: doc.info.opsRep,
    checklistPct: checklistPct(doc),
    done,
    pending,
    gatesReady: steps.filter((s) => s.gateReady).length,
    nextStep:
      step === undefined
        ? null
        : {
            n: step.n,
            name: step.nombre,
            approver: step.aprueba,
            gatePending: gatePendingCount(doc, step.n),
            gateTotal: gateItemIds(step.n).length,
          },
    keyDates: DATE_KEYS.map((key) => ({
      key,
      name: dateNames.get(key)?.f ?? key,
      date: doc.dates[key].date,
      stepsReady: stepsOf(key).every((n) => gateReady(doc, n)),
    })),
    cod: doc.dates.cod.date,
    answered: answeredCount(doc, context.location ?? null),
    steps,
  };
}
