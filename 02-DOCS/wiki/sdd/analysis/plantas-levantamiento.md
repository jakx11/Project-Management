---
type: analysis
title: Análisis de coherencia — Plantas Nuevas · Levantamiento
description: Cruce de constitución, spec, plan y tareas antes de escribir código; PASA sin HIGH.
tags: [sdd, analysis, plantas]
timestamp: 2026-12-23T19:10:00Z
topic: sdd
slug: plantas-levantamiento
---

# Análisis — `plantas-levantamiento`

**Veredicto: PASA** (0 HIGH, 3 MEDIUM, resueltos o aceptados).

## Cobertura

CA-01…CA-24 tienen al menos una tarea (tabla de [el plan](../plans/plantas-levantamiento.md) §7). Sin tareas
huérfanas: T605 y T615–T616 son de soporte y entrega.

## Constitución

| Principio | Estado |
|---|---|
| 3b `_meta` en lo exportado | CA-18, T613 |
| 4b recuperación desde copias | CA-14, T603 |
| 8a migración y fixtures | plan §3, T602, T603 |
| 10 módulos separados | puerto en `shared/`, prueba en T601 |
| 17 sin datos fuera del tenant | sin red; la plantilla en el repo no lleva datos personales (revisado: sin nombres ni correos) |
| 24 artefacto documentado antes de implementar | spec + plan §2–§5 describen modelo y formato |

## Hallazgos

| ID | Nivel | Hallazgo | Resolución |
|---|---|---|---|
| M-1 | MEDIUM | El principio 10 choca con «usar la transferencia y el cronograma existentes»: la planta vive en el núcleo como proyecto. | El núcleo solo transporta el documento por `PlantPort`; la forma y las reglas viven en `energy-plants`. Sin enmienda. |
| M-2 | MEDIUM | La plantilla Excel oficial pasa al repositorio público. | El encargo ya pide los textos oficiales en la app; suposición S8, `review-after`. |
| M-3 | MEDIUM | `REVIEW.md` exige persona para `src/main`, `src/preload` y `src/shared/schema`. | El panel revisa y la aprobación humana queda como condición del merge (se pregunta al final). |
