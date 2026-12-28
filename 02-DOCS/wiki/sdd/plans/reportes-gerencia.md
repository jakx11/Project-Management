---
type: plan
title: Plan — Reportes para gerencia (2.6.0)
description: Cómo se construyen los reportes ejecutivos y en qué orden.
tags: [sdd, plan, reporte]
timestamp: 2026-12-27T23:30:00Z
topic: sdd
slug: reportes-gerencia
status: approved
---

# Plan — 2.6.0

Spec: [specs/reportes-gerencia.md](../specs/reportes-gerencia.md) (aprobada el 2026-12-27). Boceto:
`02-DOCS/raw/bocetos/reportes-gerencia.html`. Base: `claude/suspicious-sanderson-238301` (2.5.0:
migración 7, copia publicada 5).

## Decisiones técnicas

- **D-1 Un armazón común.** De `src/main/executive-report.ts` se separan estilo, política de contenido
  con huellas, logo, tema y escapado. El HTML del portafolio debe salir idéntico byte a byte: una prueba
  lo fija antes de tocar nada.
- **D-2 Un solo origen para HTML y PDF.** El PDF es ese mismo HTML cargado en una ventana oculta, aislada,
  sin preload ni red, con estilos de impresión, y pasa por la vista previa que ya existe. La política de
  la ventana principal no se toca. El archivo temporal se borra siempre.
- **D-3 Gráficos en SVG desde el principal.** Se ven sin guion (así el PDF no depende de él); el guion
  fijo solo agrega filtros, despliegues y valores al señalar.
- **D-4 Datos por reporte en funciones puras**, con los cálculos que ya usa la app. El principal compone;
  los módulos de proyectos y de plantas siguen sin importarse.
- **D-5 Historial.** Tabla nueva con un registro por proyecto y día (planificado y real), migración 8,
  copia publicada 6 y recuperación. Las copias 1 a 5 se leen sin historial.
- **D-6 Comentario.** Viaja como parámetro con límite de largo, se escapa y no se guarda.

## Riesgos

| Riesgo | Respuesta |
|---|---|
| Cambiar sin querer el HTML del portafolio | Prueba byte a byte en T01 |
| Gráficos partidos en el PDF | Saltos de página por bloque y revisión de los PDF de ejemplo |
| Cronograma de 250 tareas | El PDF resume por fase o paso; el detalle va en el HTML |
| Ventana oculta que no termina de cargar | Plazo máximo y error «No se pudo generar el PDF» |
| Versiones mezcladas en el equipo | Aviso en las notas de la versión |

## Tareas

En orden. Cada una cierra con sus pruebas, `eslint --max-warnings 0` y `tsc --noEmit`.

| Id | Tarea | Criterios | Riesgo | Hecho cuando |
|---|---|---|---|---|
| T01 | Armazón común de reportes | CR-18 | 1 | el HTML del portafolio sale idéntico |
| T02 | Historial del avance: guardar, migración 8, copia 6, recuperación | CR-05 | 2 | un registro por día; bases y copias anteriores abren |
| T03 | Datos del reporte de cronograma: semáforo, cifras, curva, listas | CR-02, CR-03, CR-04, CR-08, CR-11 | 2 | pruebas en los límites 14/15 días y 9/10 puntos |
| T04 | HTML del cronograma: curva S, Gantt, hitos, filtros, comentario | CR-02, CR-04, CR-06, CR-07, CR-08, CR-09, CR-10, CR-11, CR-18 | 2 | abre sin red y los textos maliciosos se ven como texto |
| T05 | PDF desde el HTML en ventana oculta | CR-10, CR-11 | 2 | vista previa correcta, sin gráficos partidos ni temporales |
| T06 | Botón «Generar…» y sus tres opciones | CR-01, CR-10 | 1 | el Excel sale igual que antes |
| **P** | **Parada: ejemplos del cronograma para que el usuario los revise** | — | — | visto bueno del usuario |
| T07 | Reporte de Proyecto | CR-12, CR-17 | 1 | HTML y PDF con los filtros de la pestaña |
| T08 | Reporte de Riesgos | CR-13, CR-17 | 1 | igual |
| T09 | Reporte de Hitos y beneficios | CR-14, CR-17 | 1 | igual; beneficios no numéricos en texto |
| T10 | Reporte de Plantas | CR-15, CR-17 | 1 | igual |
| T11 | Portafolio en PDF como su HTML | CR-16, CR-17 | 1 | mismas cifras que el HTML |
| T12 | Extremo a extremo de todos los reportes | CR-17, CR-18 | 1 | cada HTML abre sin red y sin errores |
| T13 | Cierre: manual, guía, textos, versión 2.6.0, controles, panel e instalador | CR-19 | 2 | todo en verde y `entrega\PULSE PMO 2.6.0\` |

## Límites de la implementación

Sin push, sin unir a `main` y sin publicar sin permiso. No tocar carpetas anteriores de `entrega\`.
