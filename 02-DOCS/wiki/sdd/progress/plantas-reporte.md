---
type: progress
title: Progreso — plantas-reporte (2.2.0)
description: Tareas hechas, evidencia y supuestos pendientes de revisión del reporte de plantas.
tags: [sdd, progress, plantas, reporte, v2.2.0]
timestamp: 2026-12-25T01:00:00Z
topic: sdd
slug: plantas-reporte
---

# Progreso — plantas-reporte

Spec: [specs/plantas-reporte.md](../specs/plantas-reporte.md) · Plan y tareas: [plans/plantas-reporte.md](../plans/plantas-reporte.md)

## Tareas

| Tarea | Estado | Evidencia |
|---|---|---|
| T901 | Hecha | `energy-plants/domain/report.test.ts` |
| T902 | Hecha | `pmo/portfolio/plants.test.ts` |
| T903 | Hecha | `main/plant-report.test.ts`; `main/plant-report.perf.ts` (50 plantas: lectura 169 ms, reporte 9 ms) |
| T904 | Hecha | `PlantsTab.test.tsx`, `PortfolioScreen.test.tsx`, `main/api.test.ts` |
| T905 | Hecha | `PlantsTabViews.test.tsx` |
| T906 | Hecha | `PlantsTabPrint.test.tsx` |
| T907 | Hecha | `e2e/plantas-reporte.e2e.ts`; capturas en [img/plantas-reporte](img/plantas-reporte/); PDF revisado a ojo |
| T908 | Hecha | versión 2.2.0, [verificación](../verifications/plantas-reporte-2026-12-25.md), [revisión](../reviews/plantas-reporte.md), instalador y guía en `entrega\PULSE PMO 2.2.0\`. Sin publicar |

La revisión adversarial no se hizo tarea por tarea: la cubre el panel de tres refutadores del cierre.

## Ya estaba así antes de este cambio

- `prettier --check .` avisa de 8 archivos de `fixtures/copia-publicada-*`.
- `ui/transfer/transfer.css` pone `min-width: 260px` a la primera columna de todas las tablas del Tablero. Aquí se anuló solo para este reporte.
- Capturas ya versionadas de `img/pmo-importacion-pantallas/` muestran el usuario de Windows en la barra lateral, y el repositorio es público.

## Decision queue

- [review-after] S1 — El botón dice «Guardar en PDF» en la pestaña Plantas, T904
- [review-after] S2 — En la pestaña Plantas la cabecera cuenta plantas y MW y no muestra la frase de salud del portafolio, T904
- [review-after] S3 — Con un filtro de tipo o estatus, las plantas ilegibles no se listan: no se puede saber si cumplen, T902
- [review-after] S4 — Próximos hitos cuenta del día del corte al día 30, ambos incluidos, T902
- [review-after] S5 — El número de página solo se puso en el PDF de este reporte, T906
- [review-after] S6 — CR-13 no tiene prueba propia con una copia 2.0: el esquema de la planta no cambió desde `v2.0.0`
