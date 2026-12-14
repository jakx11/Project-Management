import type { AnchorName, WeightedFactor } from './types';

// Textos de ayuda de cada factor y ancla de clasificación: columna «Qué evalúa» de la hoja «Guía de calificación»
// del libro PULSE_Datos_de_Proyectos (v1.2.0). Son datos del código, no se leen del Excel en ejecución.

export const FACTOR_GUIDE: Record<WeightedFactor | AnchorName, string> = {
  businessImpact:
    'Cuánto aporta el proyecto a ingresos, costos, servicio o cumplimiento, y qué pasa si no se hace.',
  budget: 'Inversión total aprobada del proyecto, en dólares.',
  techComplexity: 'Dificultad técnica de lo que se va a construir o instalar.',
  duration: 'Tiempo planificado entre la fecha de inicio y la fecha fin del proyecto.',
  implementationComplexity:
    'Dificultad de llevarlo a la operación: sitios, usuarios, cambio de procesos y capacitación.',
  dependencies:
    'De cuántas entregas externas depende el proyecto: otros proyectos, importaciones, permisos o terceros.',
  operationalCriticality:
    'Qué tan crítico es para la operación diaria el sistema o proceso que se interviene.',
  areasInvolved: 'Cuántas áreas de CMI participan o se ven afectadas, contando a TI.',
  vendorCount: 'Cuántos proveedores externos intervienen con contrato o compra del proyecto.',
  residualRisk:
    'Riesgo que queda en el proyecto después de aplicar las mitigaciones. Se lee del RAID, sin contar los riesgos con estado Cerrado.',
  cyber: 'Exposición a amenazas de seguridad informática por lo que el proyecto conecta, expone o almacena.',
  ot: 'Contacto del proyecto con la tecnología operativa: control, supervisión y equipos de planta.',
  regulatory:
    'Obligaciones con reguladores o con el mercado mayorista que dependen del proyecto (por ejemplo CNEE o AMM).',
  continuity: 'Efecto de una caída del sistema o proceso sobre la continuidad del negocio.',
};
