---
type: plan
title: Plan — PULSE PMO 1.2.0
description: Plan técnico y tareas de los cambios de la versión 1.2.0, en seis bloques con riesgo estimado.
tags: [sdd, plan, pmo, v1.2.0]
timestamp: 2026-12-14T12:30:00Z
topic: sdd
slug: pmo-v1-2-cambios
status: approved
---

# Plan — pmo-v1-2-cambios

Spec: [pmo-v1-2-cambios](../specs/pmo-v1-2-cambios.md). Casi todo es interfaz (`src/renderer`, `src/modules/pmo/ui`); las excepciones están marcadas.

## Decisiones técnicas
- **Carga (C-01):** componente `LoadingScreen` en `src/renderer/ui`; logo en `src/renderer/assets/` importado por Vite (sin red); CSS con `@keyframes` y `prefers-reduced-motion`.
- **Carpeta (C-02):** botón en `FolderStatus` → ruta existente `#/carpeta`; `FirstRun` ya elige y reintenta publicar.
- **Eliminar (C-03, tier 2):** nueva operación IPC `projects.delete(id)` (en `OPERATIONS` y `DATA_CHANGING_OPERATIONS`), `service.delete`, `repo.removeProject` ya existe, `publisher.removeCopy(id)` reutiliza `removeOwnCopy`. UI: `DeleteProjectDialogs` de dos pasos; exporta con `client.export.toExcel`.
- **Modo sin cronograma (C-10, tier 2 por migración):** migración **v5 aditiva** (`schedule_mode` y fechas reales del proyecto), copia publicada con campos opcionales (lectura de copias v1–v3 intacta), fixture `base-v4` + prueba. `src/main/` y `schema.ts` requieren persona: se marca en el progreso.
- **Validación de tipo (C-12):** utilidades puras `input-filters.ts` (`onlyNumber`, `onlyName`) usadas por `NumberField`/`TextField` (prop `kind`) y por los editores de fila.
- **Ayudas (C-05, C-11):** componente `Tip` accesible (hover + foco + Esc) con `aria-describedby`.
- **Volver arriba / fijos (C-06):** `BackToTop` en `Shell` sobre `main.canvas`; CSS `position: sticky` en `table.data thead th`.
- **Botón principal (C-07):** función pura `nextStep(view)` en `ui/next-step.ts`.
- **Cronograma (C-08):** `schedule/macro.ts` con `macroTasks()`; el servicio lo siembra en `create` si modo con cronograma; inserción en línea en `TaskTable` (fila nueva debajo de la activa, Enter/Tab).
- **Filas (C-13, C-14):** componentes `AddRowButton` (+) y `RowActions` (lápiz/papelera) en `ui/row-kit.tsx`, aplicados a todas las listas.

## Tareas

| Bloque | Tareas | Criterios | Riesgo |
|---|---|---|---|
| A — Shell | T501 carga (C-01); T502 versión (C-16); T503 cambiar carpeta (C-02); T504 volver arriba + encabezados fijos (C-06); T505 quitar avisos (C-09) | CA-01, 02, 06, 07, 11, 18 | 1 |
| B — Eliminar y Plantas Nuevas | T506 IPC+servicio+publicador `delete`; T507 diálogos de dos pasos y papelera; T508 toggle Plantas Nuevas | CA-03, 17 | 2 (IPC y datos) |
| C — Nuevo proyecto y modo sin cronograma | T509 migración v5 + modelo + copia publicada; T510 hoja completa; T511 toggle Con/Sin y UI sin cronograma | CA-04, 12 | 2 (migración) |
| D — Guías y botón principal | T512 `nextStep`; T513 `factor-guide` + `Tip` en clasificación; T514 tooltips de beneficios | CA-05, 08, 13 | 1 |
| E — Campos y filas | T515 filtros numérico/nombre; T516 `AddRowButton`; T517 `RowActions` | CA-14, 15, 16 | 1 |
| F — Cronograma | T518 macro; T519 inserción tipo Project | CA-09, 10 | 1–2 |
| Cierre | T520 versión 1.2.0; T521 verificación, panel, instalador y guía | — | — |

Cada tarea: prueba roja → verde → refactor. Un commit por bloque (gitmoji + Conventional Commits en español).
