// Formato del Excel PULSE v1, copiado de `02-DOCS/wiki/pmo/formato-excel-pulse.md` (T030, aprobado 2026-12-04).
// `format.test.ts` lee esa página y falla si este archivo se separa de ella (principio 24).

export const SHEET_HEADERS = {
  Proyectos: [
    'ID proyecto',
    'Proyecto',
    'Dueño del Negocio',
    'Socio de Negocio de TI',
    'Gerente de proyecto',
    'Fase actual',
    'Estado del proyecto',
    'Fecha de inicio',
    'Fecha fin planificada',
    'Presupuesto aprobado (USD)',
    'Presupuesto ejecutado (USD)',
    '% avance del cronograma',
    'Próximo Punto de Control',
    'Fecha del Punto de Control',
    'Decisión pendiente',
    'Comentario de estatus',
    'Tipo de proyecto',
    'Nivel de gobierno',
    'Patrocinador',
    'Ubicación',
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
export const META_SHEET = '_meta';

/** Las 8 hojas visibles, en orden. */
export const SHEET_ORDER = [
  'Proyectos',
  'Clasificación',
  'Puntos de Control',
  'Hitos',
  'RAID',
  'Pruebas',
  'Beneficios',
  PARAMS_SHEET,
] as const;

export const PARAMS_HEADERS = {
  ranges: [
    'Puntaje',
    'Presupuesto aprobado, hasta (USD, incluido)',
    'Duración planificada, hasta (meses, incluido)',
  ],
  weights: ['Factor', 'Peso'],
  source: 'Origen de los parámetros',
} as const;

export const META_HEADERS = ['clave', 'valor'] as const;
export const META_SCHEMA_VERSION = 1;
export const META_TYPE = 'pmo-proyecto';
