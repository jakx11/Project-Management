---
type: progress
title: Progreso — plantas-cronograma (2.1.0)
description: Tareas hechas, evidencia y supuestos pendientes de revisión del cronograma precargado de plantas.
tags: [sdd, progress, plantas, cronograma, v2.1.0]
timestamp: 2026-12-24T18:00:00Z
topic: sdd
slug: plantas-cronograma
---

# Progreso — plantas-cronograma

Spec: [specs/plantas-cronograma.md](../specs/plantas-cronograma.md) · Plan y tareas: [plans/plantas-cronograma.md](../plans/plantas-cronograma.md)

## Tareas

| Tarea | Estado | Evidencia |
|---|---|---|
| T801 | Hecha | `energy-plants/domain/schedule-template.test.ts`: la tabla del libro fila por fila |
| T802 | Hecha | `pmo/schedule/template.test.ts` |
| T803 | Hecha | `pmo/main/plant.test.ts`, `main/plant-schedule.test.ts` |
| T804 | Hecha | `pmo/ui/schedule/PlantSchedule.test.tsx` |
| T805 | Hecha | `pmo/schedule/groups.test.ts`, `PlantSchedule.test.tsx` |
| T806 | Hecha | `pmo/schedule/vigentes.test.ts`, `plant-copy.test.ts`, `portfolio/aggregate.test.ts` |
| T807 | Hecha | `main/plant-schedule.test.ts` (publicar, recuperar, exportar), `e2e/plantas-cronograma.e2e.ts`; capturas en [img/plantas-cronograma](img/plantas-cronograma/) |
| T808 | Hecha | prettier, eslint, tsc, vitest (190 archivos, 3641 pruebas, 7 omitidas) y e2e (52/52) en verde; [revisión](../reviews/plantas-cronograma.md); instalador 2.1.0 en `entrega\PULSE PMO 2.1.0\`. Publicada (release v2.1.0) |

T806 se hizo antes que T803: con las 73 tareas en 0 % y sin la regla de avance, el Tablero de plantas fallaba.

La revisión adversarial no se hizo tarea por tarea: la cubre el panel de tres refutadores del cierre.

## Ya estaba así antes de este cambio

- `prettier --check .` avisa de 8 archivos de `fixtures/copia-publicada-*`; la versión commiteada ya falla igual.
- En el Gantt, los rótulos de los dos primeros meses se enciman cuando el rango empieza a fin de mes.

## Decision queue

**Cerrada el 2026-12-24:** el usuario revisó S1–S8 y las da por buenas tal como están.

- [review-after] S1 — En una planta, «Agregar tarea» de arriba e Insertar agregan en el paso de la fila activa (o el paso actual), no en «Sin paso», spec CP-06, T805
- [review-after] S2 — «Sin paso» se abre desplegado, además del paso actual, para que esas tareas no pasen inadvertidas, T805
- [review-after] S3 — «Calcular fechas» pone inicio aunque la tarea no tenga duración (el fin queda vacío); sin fecha de inicio aún calcula lo que depende de un fin ya escrito, spec CP-03, T802
- [review-after] S4 — El origen del avance sigue diciendo «Del Levantamiento» (texto de la 2.0.0) donde CP-07 dice «Checklist», T806. **Cerrado el 2026-12-24: el usuario decidió dejar el texto como está**
- [review-after] S5 — Textos nuevos que no estaban en el diseño: los dos avisos de «Calcular fechas», la frase de la planta sin tareas y «Sin avance registrado: el proyecto muestra el del Checklist.», T804
- [review-after] S6 — Un fin real cuenta como avance aunque el % escrito sea 0, plan *Avance*, T806
- [review-after] S7 — Una app 2.0 que lea la copia de una planta precargada sin avance la muestra en 0 %; la regla del Checklist solo existe en 2.1. La guía pide actualizar a todo el equipo, spec CP-07, revisión L16
- [review-after] S8 — El Excel del proyecto toma de la regla de planta solo el %, no las fechas clave como hitos, revisión L2
