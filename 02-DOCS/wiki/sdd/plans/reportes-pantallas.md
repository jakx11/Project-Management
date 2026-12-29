---
type: plan
title: Plan — Lo mismo en pantalla y en el reporte
description: Cinco tareas para unificar el reporte de proyecto con el portafolio y llevar al Resumen lo del reporte del cronograma.
tags: [sdd, plan, reporte]
timestamp: 2026-12-28T20:15:00Z
topic: sdd
slug: reportes-pantallas
---

# Plan — reportes-pantallas

Spec aprobada: `../specs/reportes-pantallas.md`. Boceto: `../../../raw/bocetos/unificar-pantallas-y-reporte.html`.

## Cómo

- **Reporte de proyecto.** Ya recibe los mismos datos que la ficha del portafolio. Solo cambia su dibujo en
  `src/main/project-report.ts`: donas en SVG fijo (sin atributos `style`), ruta y matriz como en el portafolio.
  Sin guion nuevo ni cambios a la política de contenido.
- **Resumen en pantalla.** Usa la misma función del reporte (`buildScheduleReportData`), así las cifras no
  pueden separarse. La geometría de la curva S sale a un módulo que usan el HTML y la pantalla; el HTML del
  cronograma queda idéntico.
- **Sin cambios** en base de datos, copias publicadas ni Excel.

## Tareas

| Tarea | Qué | Criterios | Riesgo | Hecho cuando |
| --- | --- | --- | --- | --- |
| T15 | Ficha común en el reporte de proyecto, matriz y formatos | CR-01, 02, 03 | 1 | HTML y PDF con la ficha; un mismo riesgo cae en la misma casilla en los dos reportes; mismas cifras y formatos |
| T16 | Curva S compartida y Resumen con semáforo, cifras, curva y avances | CR-04, 05, 06 | 1 | las cifras de la pantalla igualan a las del HTML generado, en proyecto y en planta; sin línea base lo dice |
| T17 | Aviso de cambios sin guardar y «Hitos vencidos» con fechas clave | CR-07, spec (decisiones) | 1 | el aviso sale solo con borrador; la tarjeta cuenta la fecha clave vencida y la salud no cambia |
| T18 | Extremo a extremo y capturas, claro y oscuro, 1440 y 375 px | CR-04, 05 | 1 | en verde y capturas revisadas |
| T19 | Manual, controles, instalador y verificación de cierre | CR-08 | 1 | todo en verde y `entrega\PULSE PMO 2.6.0\` actualizado |

Orden: T15 → T16 → T17 → T18 → T19. Todo en esta sesión, con prueba primero y revisión según `rsc risk`.

## Decisiones del plan

- Para el formato único (CR-03) el encabezado del reporte del portafolio pasa a mostrar la fecha como
  `28/12/2026` (hoy `2026-12-28`), y el de proyecto escribe los miles como `480.000`.
- El historial del avance y los pasos de la planta llegan al Resumen con el proyecto que la pantalla ya lee.
