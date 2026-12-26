---
type: analysis
title: Análisis — Cambios 2.4.0
description: Qué pide la revisión del usuario tras la 2.3.0, dónde toca el código y qué falta decidir.
tags: [sdd, analysis]
timestamp: 2026-12-26T16:00:00Z
topic: sdd
slug: cambios-2-4
---

# Análisis — Cambios 2.4.0

Pedido del usuario el 2026-12-26. Todavía no hay spec: falta aprobar este análisis y el boceto.

| # | Pedido | Hoy | Propuesta |
|---|---|---|---|
| 1 | Cambiar «Con el nombre basta» | `src/modules/pmo/ui/ProjectsList.tsx:615` | «Cree un nuevo proyecto (con el nombre es suficiente para empezar).», en trato de usted |
| 2 | Asterisco rojo en los campos obligatorios | El aviso solo sale al fallar (`general-form.ts:71`, `row-forms.ts`, `schedule/validate.ts`, diálogo de fases, línea base) | Asterisco en la etiqueta y «* Campo obligatorio» al pie de cada formulario |
| 3 | «Mis proyectos» ordenado por ID | Orden inicial por salud (`ProjectsList.tsx:79`) | Orden inicial por ID ascendente; las columnas se siguen pudiendo ordenar |
| 4 | Tarjetas del checklist | «Faltan 4» (`energy-plants/ui/ChecklistSub.tsx:51`) | «Faltan 4 puntos» / «Falta 1 punto» |
| 5 | Fechas en Pruebas | `TestRecord` no tiene fechas | Dos fechas: programada y de ejecución |
| 6 | Vista previa del PDF | `main/main.ts:102` pide la ruta y escribe directo | Vista previa dentro de la app y después «Guardar PDF» |
| 7 | Reporte en HTML interactivo | No existe | «Exportar reporte» pregunta PDF o HTML |
| 8 | Actas solo en PDF | `transfer.exportPdf` | Sin HTML; con vista previa |
| 9 | Manual de usuario visual | Solo guía de instalación | HTML con capturas de datos inventados, generado de nuevo en cada release |

## Reportes que existen

PDF: pestañas del Tablero (`portfolio.exportPdf`), cronograma (`schedule.exportPdf`) y dos actas
(`transfer.exportPdf`). No hay un PDF de la ficha completa de un proyecto. Excel no cambia.

## Riesgos

- **Pruebas con fecha:** la copia publicada usa esquemas estrictos con versión (`published-copy.ts`,
  versiones 1 a 4). Hace falta versión 5, migración de la base y columnas en Excel. Una app 2.3 no leerá
  copias nuevas: todo el equipo debe actualizar a la vez.
- **HTML:** los datos capturados van dentro del archivo; hay que escaparlos para que ningún texto se
  ejecute. El archivo debe funcionar sin internet. Quien lo reciba ve todos los datos incluidos, también
  los que un filtro oculte.
- **Manual:** se desactualiza si no sale de capturas automáticas. La regla se anota en `REVIEW.md`.

## Por decidir

1. «Obligatorios para avanzar»: ¿solo lo que impide guardar, o también lo que exige un Punto de Control o
   la clasificación?
2. ¿Qué es «el PDF de todo el proyecto»: los PDF que ya existen, o además una ficha completa nueva?
3. Fechas de las pruebas: ¿programada y de ejecución, ambas opcionales?
4. Filtros del HTML: los de cada pestaña, búsqueda y orden por columna.

## Orden propuesto

1. Textos, obligatorios, orden y tarjetas.
2. Fechas de pruebas.
3. Vista previa del PDF.
4. Reportes HTML.
5. Manual de usuario.
