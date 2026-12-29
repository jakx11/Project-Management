---
type: verification
title: Verification — reportes-pantallas — 2026-12-28
description: Evidencia del cierre de T15 a T19 (lo mismo en pantalla y en el reporte).
tags: [sdd, verification, reporte]
timestamp: 2026-12-28T22:00:00Z
topic: sdd
slug: reportes-pantallas
source_state: a20d2c3 (clean)
---

# Verification — reportes-pantallas — 2026-12-28

## Controles
- tsc, eslint (`--max-warnings 0`) → sin errores. prettier: avisos solo en 8 archivos de `fixtures/` que este bloque no toca.
- vitest completo → 228 archivos, 4034 correctas, 9 omitidas. Cobertura de líneas 97,67 %.
- e2e → 23 archivos, 65 de 65. `npm run manual` y `npm run make` correctos.
- npm audit → 2 moderadas (uuid bajo exceljs), anteriores a este bloque.

## Criterios
- [x] CR-01 — `project-report.test.ts`; PDF de la app real revisado (ficha, riesgos, señales e hitos).
- [x] CR-02 — `project-report.test.ts` (probabilidad a lo ancho, impacto hacia arriba).
- [x] CR-03 — miles y fechas: pruebas de `project-report`, `executive-print` y e2e del reporte ejecutivo.
- [x] CR-04, CR-05 — `ScheduleSummary.test.tsx` y `reporte-cronograma.e2e.ts` (cifras y frase de la pantalla iguales a las del HTML).
- [x] CR-06, CR-07 — `ScheduleSummary.test.tsx`.
- [x] CR-08 — manual regenerado con el texto y las capturas nuevas.
- [x] Decisión «Hitos vencidos» — `Kpis.test.tsx`.
- En planta, la igualdad pantalla–reporte se apoya en que usan la misma función; no hay e2e propio de planta.

## Revisión
`rsc risk` → nivel 1, un revisor: 0 bloqueantes, 2 medios y 2 menores. Corregidos: PDF de proyecto sin señales
ni hitos, fecha del PDF del portafolio, claves repetidas en la curva. No se marca el veto en la ruta, igual que
en el portafolio; el motivo sale en las señales.

## Capas no ejecutadas
- **NO-APLICA** — migraciones: este bloque no cambia datos.
- **HERRAMIENTA-AUSENTE** — ninguna.
- **SUSTITUIDA** — instalación sobre una 2.6.0 ya instalada: no se probó.

## Para saber
- Con la carga normal de la máquina, `vitest --coverage` falló dos veces por tiempo límite (1 y 3 pruebas
  distintas); con `--maxWorkers=4 --testTimeout=120000` salió en verde.
- La tarjeta «Hitos vencidos» del proyecto cuenta fechas clave; el Tablero y su pestaña Hitos no.

## Rollback
`git revert a20d2c3 e400e2c b71ee56 0e6e9b6`. Sin migración ni bandera.

## Verdict: PASS
