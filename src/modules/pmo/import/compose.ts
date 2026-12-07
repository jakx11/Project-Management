import type { ImportPlan, ImportWrite, ProjectId, Selection } from './types';

// Escrituras de la importación (T211): del plan recalculado y la acción elegida, lo que se escribe. `complete` lleva
// las secciones ENTERAS ya fusionadas y validadas, y las mismas secciones previas (`before`, para deshacer);
// `create` y `newId`, el proyecto entero con su ID. Función pura (plan pmo-importacion §3.3).

/**
 * `assignedId`: el ID final con que se crea (el servicio lo recalcula al aplicar); si falta, el del libro
 * (`create`) o el propuesto en el plan (`newId`). Lanza si la acción no es una de las que el plan permite: el
 * servicio lo comprueba antes y lo responde como fallo del proyecto.
 */
export function composeWrites(plan: ImportPlan, selection: Selection, assignedId?: ProjectId): ImportWrite {
  if (selection.sourceId !== plan.sourceId || !plan.choices.includes(selection.action))
    throw new Error(`La acción ${selection.action} no está permitida para ${selection.sourceId}.`);
  if (selection.action === 'complete') {
    if (plan.complete === null) throw new Error(`${plan.sourceId} no es un proyecto de la app.`);
    return {
      kind: 'complete',
      id: plan.sourceId,
      sections: structuredClone(plan.complete.sections),
      before: structuredClone(plan.complete.before),
    };
  }
  const id = assignedId ?? (selection.action === 'newId' ? plan.proposedId : plan.sourceId);
  if (plan.create === null || id === null) throw new Error(`${plan.sourceId} no se puede crear.`);
  return { kind: 'create', id, data: structuredClone(plan.create) };
}
