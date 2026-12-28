---
type: verification
title: Verification — reportes-gerencia — 2026-12-28
description: Cierre de la 2.6.0 — controles, tareas, criterios de aceptación y cómo revertir.
tags: [sdd, verification]
timestamp: 2026-12-28T15:00:00Z
topic: sdd
slug: reportes-gerencia
source_state: 0bfe4e8 + cambios de T13 (los del commit que incluye este registro)
---

# Verificación — reportes-gerencia — 2026-12-28

## Controles
- `vitest run --coverage --testTimeout=90000`: 228 archivos, 4020 pasan, 9 omitidas; líneas 97,66 % (mínimo 80).
  Con el plazo normal de 20 s, dos pruebas de archivos dañinos se pasan de tiempo bajo la medición.
- e2e: 23 archivos, 65/65.
- `tsc --noEmit`, `eslint --max-warnings 0 src e2e`, `prettier --check src e2e`: limpios.
- `npm run make`: instalador 2.6.0; la app empaquetada arranca con un perfil temporal y crea su base.
- `npm audit`: 2 avisos moderados (`uuid` bajo `exceljs`), anteriores a esta rama.

## Tareas
- [x] T01–T12: su «Hecho cuando» está en `progress/reportes-gerencia.md`.
- [x] T13: todo en verde y `entrega\PULSE PMO 2.6.0\`.

## Criterios de aceptación
- [x] CR-01: `ScheduleGenerate.test`, e2e `cronograma`.
- [x] CR-02 a CR-04, CR-06 a CR-11: `schedule-data.test`, `schedule-report.test`, e2e `reporte-cronograma`.
- [x] CR-05: `history.test` (un registro por día, copia 6, recuperación), `base-v6.fixture.test`.
- [x] CR-12 a CR-16: las pruebas `*-report.test` y `*-data.test` de cada reporte, `executive-print.test`.
- [x] CR-17, CR-18: `api.test`, `PortfolioScreen.test`, e2e `reportes-todos`.
- [x] CR-19: manual generado desde la app (`npm run manual`), figuras de los reportes revisadas a ojo.

## Cómo revertir
- Antes de unir: no unir la rama. Después: `git revert -m 1 <sha de la unión>`.
- La migración 8 solo agrega la tabla del historial y no tiene paso inverso. Una app 2.5.0 no abre una base ya migrada:
  para volver, restaurar el respaldo que la app guarda antes de migrar.
- Las copias publicadas en versión 6 no las lee una 2.5.0: actualizar o volver todos a la vez.

## Capas no ejecutadas
- **SUSTITUIDA** — instalación: se arrancó la app empaquetada, no el instalador sobre una 2.5.0; no detecta fallos del
  instalador. La migración se prueba con bases de ejemplo.
- **SUSTITUIDA** — contenido del PDF: revisado a ojo en cronograma, proyecto y plantas; la e2e solo comprueba que sale.

## Hallazgos descartados
- ninguno.

## Veredicto: PASS en controles y criterios. Falta la aprobación humana (tier 2, migración) antes de unir.
