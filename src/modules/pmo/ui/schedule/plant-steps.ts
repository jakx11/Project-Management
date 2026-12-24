import { useState } from 'react';
import type { PlantDigest } from '../../../../shared/plant/types';
import { PLANT_STEPS } from '../../schedule/steps';

// Los pasos de una planta en pantalla: sus nombres, el paso actual y cuáles están desplegados. Vive en la pestaña para
// que pasar de la Tabla al Gantt no vuelva a plegarlos.

export interface PlantSteps {
  names: readonly { n: number; name: string }[];
  /** El primer paso sin compuerta lista; con las 12 listas, el último. */
  current: number;
  /** `null` = «Sin paso», desplegado al abrir: son tareas que no deben pasar inadvertidas. */
  isOpen: (step: number | null) => boolean;
  toggle: (step: number | null) => void;
  reveal: (step: number | null) => void;
}

export function usePlantSteps(digest: PlantDigest | null): PlantSteps | null {
  const current = digest?.nextStep?.n ?? PLANT_STEPS;
  const [open, setOpen] = useState<ReadonlySet<number | null>>(() => new Set([current, null]));
  if (digest === null) return null;
  const set = (step: number | null, shown: boolean) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (shown) next.add(step);
      else next.delete(step);
      return next;
    });
  return {
    names: digest.steps,
    current,
    isOpen: (step) => open.has(step),
    toggle: (step) => set(step, !open.has(step)),
    reveal: (step) => set(step, true),
  };
}
