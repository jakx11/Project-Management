---
type: progress
title: Avance — Reportes, obligatorios y manual (2.4.0)
description: Avance por tarea y decisiones tomadas en autopiloto que el usuario debe revisar.
tags: [sdd, progress]
timestamp: 2026-12-26T19:00:00Z
topic: sdd
slug: cambios-2-4
---

# Cambios 2.4.0 — avance y cola de revisión

Spec: `../specs/cambios-2-4.md`. Plan: `../plans/cambios-2-4.md`.

## Decisiones que la spec no fijaba

| # | Decisión | Por qué | Si no le sirve |
|---|---|---|---|
| 1 | `unzipper` se fija en 0.12.5 (llega por `exceljs`). | Aviso alto nuevo de `npm audit`; el principio 18 lo exige antes de un instalador. | Quitar el `override`. Queda el aviso moderado de `uuid`, ya conocido. |
| 2 | Las pruebas corren sin lienzo (`vitest.setup.ts`). | `pdfjs-dist` trae `@napi-rs/canvas`, jsdom lo usa y cambiaba el resultado de axe. | — |
| 3 | El asterisco es contenido generado por estilos y el campo lleva `aria-required`. | El nombre del campo no cambia para el lector de pantalla y se anuncia «obligatorio». | Escribirlo en el texto de la etiqueta. |
| 4 | Son obligatorios: ID y nombre de proyecto, ID al reasignar, ID y nombre o descripción de hito, RAID y prueba, nombre del beneficio, ID y actividad de tarea, fecha clave, versión de línea base, nombre de fase, texto del punto, descripción del pendiente, nombre de grupo, pesos y cortes de parámetros y nombre de subcarpeta. | Son los que impiden guardar o crear. | Indique cuál quitar o sumar. |
| 5 | «Grupo nuevo» no lleva asterisco. | Vacío no impide guardar los grupos. | — |
