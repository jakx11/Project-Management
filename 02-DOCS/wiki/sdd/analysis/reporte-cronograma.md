---
type: analysis
title: Análisis — Reporte ejecutivo del cronograma
description: Qué debe mostrar el reporte HTML y PDF del cronograma, con qué datos, y qué falta decidir.
tags: [sdd, analysis]
timestamp: 2026-12-27T22:00:00Z
topic: sdd
slug: reporte-cronograma
---

# Análisis — Reporte ejecutivo del cronograma

Pedido del usuario el 2026-12-27. Base: versión 2.5.0 (rama `claude/suspicious-sanderson-238301`), cuyo
reporte ejecutivo es solo del portafolio. Todavía no hay spec.

## Pedido

- Un solo botón «Generar…» en el cronograma, con tres opciones: reporte HTML, reporte PDF y archivo Excel
  (el Excel no cambia).
- HTML y PDF: un reporte para el equipo ejecutivo, no un listado de tareas. Curva S, línea base,
  pendientes, hitos, riesgo y Gantt; el HTML, con interacción.

## Contenido propuesto

| Bloque | Dato que ya existe |
|---|---|
| Estado en una frase y semáforo | avance, desvío del fin, atrasadas |
| Cifras: real y planificado, fin previsto y línea base, atrasadas y en riesgo, hitos | `compute.ts` |
| Curva S: línea base, plan vigente y real | fechas de línea base, planificadas y reales; peso por duración |
| Gantt frente a la línea base, por fase (por paso en plantas) | `baselineStart/End`, `plannedStart/End` |
| Hitos y fechas clave con su desvío | hitos, `keyDates` |
| Requiere atención y próximos 30 días | estado, responsable, dependencia |
| Avance por fase y por responsable (HTML) | `phase`, `owner` |

HTML: abrir fases en el Gantt, filtrar por fase, responsable y estado, ver valores al señalar la curva,
tabla completa plegada. PDF: dos o tres páginas fijas, con el Gantt resumido por fase.

## Límite de datos

No se guarda el historial del avance. La curva real se puede **estimar** con las fechas reales y el
porcentaje actual de cada tarea, o **registrar** un punto en cada guardado, que solo cuenta desde que se
instale. Sin línea base no hay curva ni desvíos contra ella: el reporte debe decirlo.

## Por decidir

1. Curva real: estimada, registrada o ambas. Recomendado: ambas.
2. Comentario para el comité escrito al generar, sin guardarse. Recomendado: sí.
3. Reglas del semáforo.

## Alcance ampliado (2026-12-27)

El usuario pidió la misma línea ejecutiva en todo reporte, HTML o PDF. El HTML del portafolio no se toca.

| Reporte | Hoy (2.5.0) | Propuesta |
|---|---|---|
| Portafolio, HTML | Ejecutivo | Sin cambios |
| Portafolio, PDF | Impresión de la pestaña | Misma línea que su HTML |
| Cronograma | Impresión de tablas | Lo descrito arriba; va primero |
| Proyecto | Impresión de la pestaña | Ficha: avance, presupuesto, Puntos de Control y riesgos |
| Riesgos | Impresión de la pestaña | Matriz, riesgos altos por proyecto y los que piden acción |
| Hitos y beneficios | Impresión de la pestaña | Línea de tiempo, vencidos y beneficio frente a meta |
| Plantas | Impresión de la pestaña | Estado, mapa de pasos, fechas clave y atrasos en gráficos |
| Actas | Documento para firma | Sin cambios |
| Datos | Lista técnica de archivos | Sin cambios |
| Excel | Datos | Sin cambios |

Cada reporte lleva su boceto antes de su spec.

## Aprobado (2026-12-27)

El usuario aprobó el boceto del cronograma, el alcance ampliado (incluido el PDF del portafolio) y las
recomendaciones: curva real estimada más registro en cada guardado; comentario para el comité que no se
guarda; semáforo rojo con el fin corrido más de 14 días o el avance 10 puntos o más por debajo, ámbar
con cualquier atraso menor y verde en plan. Faltan los bocetos de los demás reportes.
