import type { Rating } from './types';

// Lista de verificación de «Complejidad tecnológica» (fiel a la herramienta original): seis preguntas de sí/no;
// el puntaje 1-5 sale de cuántas aplican. Funciones puras: sin E/S.

export const TECH_FACTORS = [
  'integrations',
  'newTechnology',
  'otEnvironment',
  'migration',
  'architecture',
  'demand',
] as const;
export type TechFactor = (typeof TECH_FACTORS)[number];

/** Las seis casillas, en el orden de `TECH_FACTORS`. `null` en el proyecto = sin evaluar. */
export type TechChecklist = readonly [boolean, boolean, boolean, boolean, boolean, boolean];

export const TECH_FACTOR_INFO: Record<TechFactor, { name: string; description: string }> = {
  integrations: {
    name: 'Integraciones',
    description:
      'Se integra con tres o más sistemas existentes (por ejemplo SAP, SCADA, Active Directory o sistemas comerciales).',
  },
  newTechnology: {
    name: 'Tecnología nueva',
    description: 'Usa una tecnología o plataforma nueva para CMI, o sin experiencia previa en el equipo.',
  },
  otEnvironment: {
    name: 'Entorno OT',
    description: 'Toca equipos físicos o la red de control de una planta (OT).',
  },
  migration: {
    name: 'Migración o corte',
    description: 'Exige migrar datos o hacer un corte con ventana de mantenimiento.',
  },
  architecture: {
    name: 'Arquitectura o proveedor',
    description:
      'Es una arquitectura nueva o a la medida (no solo configurar un producto), o depende de un proveedor sin alternativa.',
  },
  demand: {
    name: 'Exigencia técnica',
    description: 'Tiene requisitos estrictos de disponibilidad, seguridad o tiempo real.',
  },
};

export const countMarked = (checklist: TechChecklist): number => checklist.filter(Boolean).length;

/** Con n factores marcados: 1 + n, con tope en 5 (0 → 1, 1 → 2, 2 → 3, 3 → 4, 4 o más → 5). */
export const techScoreFor = (marked: number): 1 | 2 | 3 | 4 | 5 =>
  Math.min(5, 1 + marked) as 1 | 2 | 3 | 4 | 5;

export interface TechInputs {
  techChecklist: TechChecklist | null;
  techForced: boolean;
  /** Valor manual 1-5; solo cuenta si está forzado. */
  techComplexity: Rating;
}

/** Puntaje de Complejidad tecnológica que entra al cálculo: el manual si está forzado, si no el de la lista. */
export function effectiveTechScore({ techChecklist, techForced, techComplexity }: TechInputs): Rating {
  if (techForced) return techComplexity;
  return techChecklist === null ? null : techScoreFor(countMarked(techChecklist));
}

/** «010110»: así se guarda y se exporta (una cadena de seis 0/1). */
export const checklistToText = (checklist: TechChecklist): string =>
  checklist.map((on) => (on ? '1' : '0')).join('');

/** Lo inverso; todo lo que no sea exactamente seis 0/1 es «sin evaluar» (`null`). */
export function checklistFromText(text: string | null): TechChecklist | null {
  if (text === null || !/^[01]{6}$/.test(text)) return null;
  return [...text].map((c) => c === '1') as unknown as TechChecklist;
}
