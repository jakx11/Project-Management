// Ayudas de los campos del editor de Beneficios (CA-13): qué va en cada uno, en una frase. Datos, no lógica.

export const BENEFITS_HELP = {
  name: 'Nombre corto del beneficio esperado, por ejemplo «Menos paradas no planificadas de la planta».',
  type: 'Categoría del beneficio. Ahorro de costos, Incremento de margen y Prevención de pérdidas cuentan como beneficio en dinero.',
  kpi: 'Indicador con el que se mide el beneficio, por ejemplo «Horas de parada al año».',
  baseline: 'Valor del indicador antes del proyecto: el punto de partida del avance.',
  target: 'Valor del indicador que el proyecto promete alcanzar. Debe ser distinto de la línea base.',
  actual: 'Último valor medido del indicador. Si aún no hay medición, déjalo vacío: el avance no será 0 %.',
  measurementDate: 'Fecha en que se tomó el valor real medido.',
  status: 'Situación del beneficio en una palabra o frase corta, por ejemplo «En medición» o «Logrado».',
} as const;

export type BenefitHelpKey = keyof typeof BENEFITS_HELP;
