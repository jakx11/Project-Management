// Formato del Excel PULSE v1, copiado de `02-DOCS/wiki/pmo/formato-excel-pulse.md` (T030, aprobado 2026-12-04;
// disposición y estilo del libro original, fase C). `format.test.ts` lee esa página y falla si este archivo y
// `style.ts` se separan de ella (principio 24).

/** Las hojas de datos llevan título (fila 1), subtítulo (fila 2), una fila libre (3) y el encabezado en la fila 4. */
export const HEADER_ROW = 4;
export const FIRST_DATA_ROW = 5;

export const SHEET_HEADERS = {
  Proyectos: [
    'ID proyecto',
    'Proyecto',
    'Dueño del negocio',
    'Socio de negocio de TI',
    'Gerente de proyecto',
    'Fase actual',
    'Estado del proyecto',
    'Inicio planificado del proyecto',
    'Fin planificado del proyecto',
    'Presupuesto aprobado (USD)',
    'Presupuesto ejecutado (USD)',
    '% avance del cronograma',
    'Próximo Punto de Control',
    'Fecha del Punto de Control',
    'Decisión pendiente',
    'Comentario de estado',
    'Tipo de proyecto',
    'Nivel de gobierno',
    'Patrocinador',
    'Ubicación',
    'Origen del % de avance',
  ],
  Clasificación: [
    'ID proyecto',
    'Proyecto',
    'Impacto al negocio',
    'Presupuesto',
    'Complejidad tecnológica',
    'Duración',
    'Complejidad de implementación',
    'Dependencias',
    'Criticidad operacional',
    'Número de áreas involucradas',
    'Número de proveedores',
    'Riesgo residual general',
    'Ciberseguridad',
    'Impacto OT',
    'Impacto regulatorio',
    'Continuidad de negocio',
    'Puntaje ponderado',
    'Nivel por puntaje',
    'Nivel por anclas',
    'Nivel de gobierno final',
    'Tipo de proyecto',
    'Lista de complejidad tecnológica',
  ],
  'Puntos de Control': [
    'ID proyecto',
    'Proyecto',
    'Punto de Control',
    'Fecha planificada',
    'Fecha real',
    'Modo de aprobación',
    'Decisión',
    'Quién aprueba',
    'Conformidad Ciber/OT',
    'Condiciones u observaciones',
  ],
  Hitos: [
    'ID proyecto',
    'Proyecto',
    'ID hito',
    'Hito',
    'Responsable',
    'Fecha',
    'Criterio de aceptación',
    'Estado',
    'Origen',
  ],
  RAID: [
    'ID proyecto',
    'Proyecto',
    'ID',
    'Tipo',
    'Descripción',
    'Probabilidad (1-5)',
    'Impacto (1-5)',
    'Puntaje',
    'Nivel de escalamiento',
    'Responsable',
    'Mitigación',
    'Disparador',
    'Contingencia',
    'Fecha de revisión',
    'Estado',
    'Ancla afectada',
  ],
  Pruebas: [
    'ID proyecto',
    'Proyecto',
    'ID',
    'Caso de prueba',
    'Resultado',
    'Severidad si falla',
    'Comentario',
    'Fecha programada',
    'Fecha de ejecución',
  ],
  Beneficios: [
    'ID proyecto',
    'Proyecto',
    'Beneficio',
    'Tipo de beneficio',
    'KPI',
    'Línea base',
    'Meta',
    'Fecha de medición',
    'Valor real medido',
    '% avance hacia meta',
    'Estado',
  ],
} as const;

export type DataSheet = keyof typeof SHEET_HEADERS;

export const PARAMS_SHEET = 'Parámetros';
export const LISTS_SHEET = 'Listas';
export const META_SHEET = '_meta';

/** Las 9 hojas visibles, en el orden relativo del libro original (Parámetros, datos, Listas). */
export const SHEET_ORDER = [
  PARAMS_SHEET,
  'Proyectos',
  'Clasificación',
  'Puntos de Control',
  'Hitos',
  'RAID',
  'Pruebas',
  'Beneficios',
  LISTS_SHEET,
] as const;

/** Título (fila 1) y subtítulo (fila 2) de cada hoja de datos. */
export const SHEET_TEXTS: Record<DataSheet, { title: string; subtitle: string }> = {
  Proyectos: {
    title: 'PULSE — Proyectos del portafolio',
    subtitle:
      'Una fila por proyecto. El ID debe ser único (ejemplo: P-001). Las celdas grises se calculan solas. Actualice avance, presupuesto, decisión y comentario en cada revisión.',
  },
  Clasificación: {
    title: 'PULSE — Clasificación de proyectos',
    subtitle:
      'Puntaje 1 (mínimo) a 5 (máximo). Presupuesto y Duración se calculan desde los rangos de la hoja Parámetros. El nivel final es el mayor entre el nivel por puntaje y el nivel por anclas.',
  },
  'Puntos de Control': {
    title: 'PULSE — Puntos de Control',
    subtitle:
      'Un Punto de Control por fase (siete en total). Registre la fecha planificada, el modo de aprobación, la decisión y, si hay ancla de Ciberseguridad u OT activa, la conformidad de esos equipos en PC2 a PC5.',
  },
  Hitos: {
    title: 'PULSE — Hitos y Puntos de Control',
    subtitle:
      'Cronograma estructurado de todos los proyectos. Elija el ID del proyecto de la lista. Una fila por hito.',
  },
  RAID: {
    title: 'PULSE — RAID vivo del portafolio',
    subtitle:
      'Riesgos, incidencias, dependencias y supuestos de todos los proyectos. Puntaje = probabilidad × impacto. Bajo 1–6, Medio 7–14, Alto 15–25.',
  },
  Pruebas: {
    title: 'PULSE — Verificación de pruebas',
    subtitle:
      'Casos de prueba de cada proyecto. Ningún defecto de severidad Crítica o Alta puede quedar abierto al aprobar PC4 (Listo para Desplegar) ni PC5 (Listo para Operar).',
  },
  Beneficios: {
    title: 'PULSE — Registro de beneficios',
    subtitle:
      'Beneficios esperados de cada proyecto. Elija el tipo de la lista. Solo se actualiza el valor real medido; el avance hacia la meta se calcula solo.',
  },
};

/** Hoja Parámetros: título, subtítulo, bandas, encabezados de las tablas y rótulo de origen. */
export const PARAMS_HEADERS = {
  title: 'PULSE — Parámetros de calificación',
  subtitle:
    'Rangos que convierten el presupuesto aprobado y la duración de cada proyecto en un puntaje de 1 a 5, y pesos de los factores, con los que se calculó este proyecto. Las celdas con relleno crema son los parámetros del equipo.',
  bands: ['1. Presupuesto aprobado (USD)', '2. Duración planificada (meses)', '3. Pesos de los factores'],
  budget: ['Puntaje', 'Hasta (USD, incluido)', 'Rango que aplica'],
  duration: ['Puntaje', 'Hasta (meses, incluido)', 'Rango que aplica'],
  weights: ['Factor', 'Peso'],
  source: 'Origen de los parámetros',
} as const;

/** Hoja Listas (título en A1, encabezados en la fila 3, valores desde la fila 4): una columna por lista. */
export const LISTS_TITLE = 'Listas de valores permitidos (no editar)';
export const LIST_COLUMNS: readonly { header: string; values: readonly string[] }[] = [
  {
    header: 'Fases',
    values: [
      'Descubrimiento',
      'Inicio',
      'Planificación',
      'Ejecución',
      'Despliegue',
      'Cierre',
      'Realización de Beneficios',
    ],
  },
  {
    header: 'Estado del proyecto',
    values: ['Activo', 'En pausa', 'Cerrado'],
  },
  {
    header: 'Punto de Control',
    values: [
      'PC1 Listo para el kickoff',
      'PC2 Listo para iniciar la planificación',
      'PC3 Listo para Ejecutar',
      'PC4 Listo para Desplegar',
      'PC5 Listo para Operar',
      'PC6 Listo para Cerrar',
      'PC7 Beneficios Confirmados',
    ],
  },
  {
    header: 'Modo de aprobación',
    values: ['Visto bueno ágil', 'Reunión breve', 'Formal'],
  },
  {
    header: 'Decisión del Punto de Control',
    values: ['Pendiente', 'Aprobar', 'Aprobar con condiciones', 'En espera', 'No aprobar'],
  },
  {
    header: 'Conformidad Ciber/OT',
    values: ['No aplica', 'Pendiente', 'Conforme', 'Con observaciones', 'Veto'],
  },
  {
    header: 'Tipo RAID',
    values: ['Riesgo', 'Incidencia', 'Dependencia', 'Supuesto'],
  },
  {
    header: 'Estado RAID',
    values: ['Abierto', 'En mitigación', 'Cerrado', 'Materializado'],
  },
  {
    header: 'Resultado de prueba',
    values: ['Pasa', 'No pasa', 'Pendiente'],
  },
  {
    header: 'Severidad',
    values: ['Crítica', 'Alta', 'Media', 'Baja', 'N-A'],
  },
  {
    header: 'Estado del hito',
    values: ['Saludable', 'Atención', 'En riesgo', 'Crítico', 'Completado'],
  },
  {
    header: 'Estado del beneficio',
    values: ['Realizado', 'Parcial', 'No realizado', 'En medición'],
  },
  {
    header: 'Tipo de beneficio',
    values: [
      'Reducción de ineficiencias',
      'Incremento de margen',
      'Ahorro de costos',
      'Prevención de pérdidas',
      'Cumplimiento normativo',
      'Mejora del servicio y la experiencia',
      'Mejor información y decisiones',
    ],
  },
  {
    header: 'Tipo de proyecto',
    values: [
      'Analítica',
      'Redes OT',
      'Tecnología e innovación',
      'Aplicaciones',
      'Telecomunicaciones',
      'Oficina de proyectos',
      'Infraestructura',
      'Servicios TI',
      'Ciberseguridad',
      'Presupuesto',
      'Gerencia de sistemas',
      'Otros',
    ],
  },
];

export const META_HEADERS = ['clave', 'valor'] as const;
export const META_SCHEMA_VERSION = 2;
export const META_TYPE = 'pmo-proyecto';

/** Columnas que sumó la v2 (spec pmo-cronograma): una por hoja, al final de su hoja. */
export const V2_NEW_COLUMNS: Readonly<Record<string, string>> = {
  Proyectos: 'Origen del % de avance',
  Hitos: 'Origen',
};

/** Columnas que sumó la 2.4 (spec cambios-2-4): las fechas de las pruebas, al final de su hoja. */
export const V24_NEW_COLUMNS: readonly string[] = ['Fecha programada', 'Fecha de ejecución'];
