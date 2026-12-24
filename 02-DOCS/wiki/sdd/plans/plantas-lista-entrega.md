---
type: plan
title: Plan y tareas — plantas-lista-entrega (2.0.1)
description: Cómo una planta usa la lista oficial de 33 puntos en Transferencia y cierre.
tags: [sdd, plan, plantas, transferencia, v2.0.1]
timestamp: 2026-12-24T12:30:00Z
topic: sdd
slug: plantas-lista-entrega
---

# Plan — lista de entrega propia de Plantas Nuevas

Spec: [plantas-lista-entrega](../specs/plantas-lista-entrega.md), aprobada el 2026-12-24.

## Arquitectura

- **La lista vive en Plantas** (`src/modules/energy-plants/`), como datos: 7 grupos y 33 puntos con texto, crítico,
  responsable, carpeta y cuál es el acta de Aceptación Final. Usa un tipo neutro de `src/shared/`.
- **Llega al núcleo por la semilla** que ya arma `src/renderer/plant-screens.tsx` (`TransferSeed`). `pmo` no importa
  plantas. Sin lista en la semilla, todo queda como hoy.
- **Funciones puras en `pmo/transfer`:** aplicar la lista (reemplaza grupos y puntos, ajusta contadores y conserva lo
  demás); reconocer la lista genérica; saber si ningún punto se tocó (mismos puntos, «Pendiente», sin fecha,
  evidencia, notas ni fase, y sin borrador con cambios).
- **Pestaña:** transferencia nueva con la lista de la semilla; genérica sin tocar → aplica, guarda y avisa; genérica
  tocada → aviso, botón y confirmación; solo lectura → no cambia nada. El mensaje de transferencia nueva cuenta la
  lista real.
- **Sin migración ni cambio de esquema.** El Tablero, las actas y el Excel leen lo guardado.

## Decisión posterior a la aprobación (2026-12-24)

T-26 y T-27 dejan de ser críticos (21 críticos, no 23), como los puntos de acta de la lista general. Difiere de la
hoja oficial solo en esos dos puntos.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| El cambio automático pisa algo capturado | Comparación campo por campo, con pruebas por cada campo |
| El guardado automático falla | La pestaña conserva la lista guardada y muestra el error de guardado de siempre |
| Actas o Excel suponen 44 puntos o sus grupos | Pruebas con la lista de plantas (LE-06); el grupo de cierre sigue siendo G-07 |

## Tareas

| ID | Tarea | Criterios | Nivel | Hecho cuando | Depende |
|---|---|---|---|---|---|
| T701 | Datos de la lista de plantas y su tipo neutro | LE-01, LE-02, LE-03 | 1 | pruebas de conteos, críticos, carpetas y acta final en verde | — |
| T702 | La semilla aplica la lista a una transferencia nueva; mensaje con conteos reales | LE-01, LE-03, LE-07 | 1 | pruebas de dominio y componente, planta y no planta | T701 |
| T703 | Cambio de una transferencia ya guardada: automático o con confirmación | LE-04, LE-05 | 2 | pruebas por campo tocado, cancelar, solo lectura y fallo al guardar | T702 |
| T704 | Tablero, actas y Excel con la lista de plantas | LE-06 | 1 | pruebas de las tres salidas | T702 |
| T705 | Versión 2.0.1, panel de tres refutadores, instalador y guía en `entrega/PULSE PMO 2.0.1/` | todos | 2 | verificación y e2e en verde, panel registrado, instalador | T703, T704 |

Publicar en GitHub necesita el sí del responsable.

## Coherencia

Cada criterio LE-01 a LE-07 tiene tarea; ninguna tarea queda sin criterio. No contradice la constitución
(principio 10: la lista entra por composición). Lo fuera de alcance de la spec no tiene tareas.
