---
type: progress
title: Progreso — Rediseño «sala de control»
description: Registro append-only de la fase implement (T001–T022).
tags: [sdd, progress, diseno]
timestamp: 2026-12-29T23:30:00Z
topic: sdd
slug: rediseno-sala-de-control
---

# Progreso — Rediseño «sala de control»

Rama de trabajo: `claude/rediseno-sala-de-control-a6bd76` (worktree propio). Autopiloto. Revisión: tier 1 por `rsc risk`; se revisa por entrega (un revisor de contexto fresco), no por tarea (desviación anotada, ver Decision queue).

## T001 — 2026-12-29
- status: complete
- base: `main` está en 2.1.0; la 2.6.0 vive en `spec-pmo-proyecto` (de donde sale la rama). Sin choque con `pulse.css`/Shell.
- línea base: `npm run typecheck` verde; `npm test` 228 archivos, **4047 pasan · 9 omitidas** (4056); ESLint limpio; `prettier --check .` falla solo en 8 fixtures `fixtures/copia-publicada-*` (ya fallaba antes de tocar nada).

## T002 — 2026-12-29
- status: complete
- red: `npx vitest run src/renderer/contraste.test.ts` → «falta el token --pulse-calm» (3 fallos)
- files: src/renderer/contraste.test.ts

## T003 — 2026-12-29
- status: complete
- green: mismo comando, 6 pasan. Tokens nuevos (par oscuro/claro): `--pulse-calm`, `--pulse-ahead`, `--logo-plate`, `--logo-line`.
- files: src/renderer/pulse.css
- risk: tier 1 · controls: tests ✅ build(typecheck) ✅ lint ✅ security n/a (solo CSS) traceability ✅ AC7

## Decision queue
- review-after · global · tier 1 · `main` (2.1.0) no contiene la 2.6.0 como decía el encargo; se tomó `spec-pmo-proyecto` como base real. Evidencia: `git show main:package.json`.
- review-after · global · tier 1 · `npm run lint` ya fallaba en Prettier por 8 fixtures de `fixtures/copia-publicada-*` antes del rediseño. No se tocaron.
- review-after · global · tier 1 · revisión por entrega y no por tarea (22 tareas, todas tier 1).

## T004–T010 — 2026-12-29 (entrega 2, commit 81a7c7b + ajuste)
- status: complete
- red: StateMark.test.tsx y pulse-model.test.ts con stubs (fallo por aserción); PulseTrack.test.tsx y Summary.test.tsx rojos antes de implementar
- green: StateMark (forma + texto, `HealthPill` fuera de Resumen y Tablero), `pulseModel` puro, `PulseTrack` (SVG, `usePrefersReducedMotion`), matriz con pulso; la regla `.cell.station::before` ya no existe; bajo 1100 px la matriz es lista por fase (prueba de estructura + prueba de la fuente CSS)
- R4: `ProjectTab.test.tsx` seguía buscando `.pill`; ahora `.state-text` (mismo texto probado)
- risk: tier 1 · review: 1 revisor de contexto fresco → 0 bloqueantes; `.dot` acotado a `.matrix .dot` (hecho); resto a review-after
- controls: tests ✅ build(tsc) ✅ lint ✅ traceability ✅ AC1 AC2 AC3 AC4 AC12 · cobertura de pulse-model: no medida con número (el reporte v8 no lista el archivo; todas las ramas tienen prueba)

## T011–T014 — 2026-12-29 (entrega 3)
- status: complete
- red: strip-model/InstrumentStrip/ControlHeader/cabecera/contraste-logo, rojos antes del código
- green: `kpiFigures` movido a `kpi-figures.ts` (sin cambios de cálculo); `stripModel` + `InstrumentStrip` reemplazan `Kpis` (retirado); `ControlHeader` solo en Resumen (`active==='resumen'`) y Tablero; `PageHeader` intacto; `.plate` usa `--logo-plate`/`--logo-line` y en oscuro invierte el PNG con `filter` (provisional)
- tamaños: protagonista 34 px (`--fs-hero`) y lectura 26 px (`--fs-cell`) → 1,31×
- suite `src`: 236 archivos, 4098 pasan · 9 omitidas
- controls: tests ✅ build ✅ lint ✅ traceability ✅ AC1 AC5 AC7 AC8 AC11 AC13

## Decision queue (adiciones)
- review-after · T009 · pulso: la geometría sale de la fase actual y el texto cuenta los aprobados; pueden diferir (fase PC3 con 3 aprobados). Con fase = PC7 y <7 aprobados no hay tramo vivo (la salud solo va en el texto). Con fase desconocida el pulso arranca en el primer punto no aprobado. Confirmar semántica deseada.
- review-after · T014 · logo oscuro: `filter: invert(1) hue-rotate(180deg)` es provisional; hace falta el archivo oficial para fondo oscuro.
- review-after · T012 · la franja del Resumen también se ve en las demás pestañas del proyecto (antes ocurría con `Kpis`); la cabecera nueva solo en la pestaña Resumen.

## T015 — 2026-12-29 (entrega 4: Tablero)
- status: complete
- red: PortfolioTab.test.tsx (indicadores, AC5, columnas), route-model.test.ts, tablero-estilo.test.ts rojos antes del código
- green: la franja del Tablero es `InstrumentStrip` con `stripModel('portfolio')` (seis indicadores: Salud protagonista + cinco); columnas Diferencia (ejecutado − avance, puntos) y Recorrido (7 marcas, nombre accesible «N de 7 Puntos de Control aprobados»); `KpiStrip`, `.ptab-k6` y `.ptab-stack3` retirados; filtros compactos (franja fina sin tarjeta)
- R4: pruebas de indicadores de PortfolioTab actualizadas (misma información: cifras, glifo, hitos vencidos al corte)
- Revisión de la entrega 3: 0 bloqueantes. Atendidos: nombres accesibles del «—» conservados («Sin calcular», «Sin datos»), meta duplicado de la cabecera extraído a `metaRest`, estado de salud ya no se repite en la cabecera del Resumen, franja cableada en el Tablero.
- suite `src`: 238 archivos, 4109 pasan · 9 omitidas
- controls: tests ✅ build ✅ lint ✅ traceability ✅ AC5 AC13

## Decision queue (adiciones)
- review-after · T015 · el Recorrido muestra 7 marcas fijas con `approvedCount` (aprobados entre los PC que aplican); en un nivel con menos de 7 PC aplicables, la marca llena puede no corresponder a un PC concreto. Las plantas muestran «—».
- review-after · T012 · se perdieron las barras `.meter` de Puntos de Control y Beneficios en la franja del Resumen (la cifra y el % siguen en texto).
