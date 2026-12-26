// Textos aprobados por el responsable que no vienen del apéndice del boceto (`texts.ts` está fijado a sus 212 líneas).
// Un solo lugar de cambio: la interfaz de exportar e imprimir, el acta y la hoja Instrucciones del libro.
export const EXTRA_TEXTS = {
  exportFailed: 'No se pudo exportar la transferencia. Vuelve a intentarlo.',
  pdfSaved: 'PDF guardado.',
  exportChangesNothing: 'Exportar no cambia nada en la app.',
  noOpenPunch: 'Sin pendientes abiertos.',
} as const;

/** Hoja «Instrucciones» del libro de transferencia, una línea por fila ('' = fila vacía). */
export const INSTRUCTION_LINES: readonly string[] = [
  'PULSE — Libro de transferencia y cierre',
  'Fase 5 (Despliegue, PC5) y Fase 6 (Cierre, PC6) del proyecto. Generado desde la app.',
  '',
  'Qué es este libro: una copia de la transferencia del proyecto, con las hojas del libro 27. La app es la fuente de la información y este libro no se importa de vuelta: los cambios se hacen en la app.',
  '',
  'Colores: amarillo, dato capturado en la app; gris, texto fijo; verde, valor calculado por la app al exportar. Todos los valores se escriben como valores: el libro no lleva fórmulas ni macros.',
  '',
  'Hojas: Resumen (indicadores y los dos veredictos), Entrega (datos de la entrega), Fases (fases o módulos), Verificación (puntos de verificación), Pendientes (punch list), Contratos y servicios (garantías, soporte y servicios con monitoreo), Cierre y firmas (indicadores, firmas y lecciones aprendidas) y Listas (grupos y tipos de proyecto).',
];
