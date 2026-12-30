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

## T016–T021 — 2026-12-29 (entrega 5)
- T016 complete · red: 4 pruebas (encabezado sin parte naranja, línea fina, franja en una fila, marcas con color exacto) → green. PDF: encabezado del Tablero sin `.acc`, línea de 1 px, franja impresa en una fila, recorrido estático (las marcas son HTML con relleno), A4 horizontal y tema claro (ya existían). La salud de cada fila lleva forma + texto (prueba AC2/AC9).
- T017 complete · `npx vitest run src/modules/pmo/export` → 8 archivos, 312 pasan · 2 omitidas; `git diff 47f40ff -- src/modules/pmo/export` vacío (AC10).
- T018 complete · `e2e/sala-de-control.e2e.ts` (3 casos): sin desborde a 390 y 768 en Resumen y Tablero; a 390 la matriz es `display: block` (lista) y a 768 una rejilla de dos columnas (cada fase sigue siendo una entrada); pulso y columna de etiquetas ocultos bajo 1100 px; a 1440 el pulso se ve y quedan 8 filas. Las acciones existentes siguen cubiertas por los e2e previos (pantallas, importación, portafolio, portafolio-pdf, guardado).
- Hallazgo del e2e: el helper de contraste esperaba a `getAnimations()` y el latido infinito del pulso lo dejaba colgado (timeout de 300 s en `pantallas.e2e.ts`). Se corrigió el helper (`e2e/contraste.ts`) para esperar solo animaciones que terminan; no se debilitó ninguna aserción de contraste.
- T019 complete · `e2e/sala-de-control.shots.ts` genera las 12 capturas (Resumen/Tablero × 1440/768/390 × oscuro/claro) en `02-DOCS/wiki/sdd/progress/img/rediseno-sala-de-control/`. Medidor del skill `design` (`inspect.mjs --app`) sobre copias HTML autónomas a 1440, 768 y 390: **0 FAIL** en las cuatro (Resumen y Tablero, oscuro y claro). Tras la 1.ª pasada hubo 1 FAIL real (texto protagonista encimado a 768 px en el Tablero) y se corrigió (la protagonista ocupa su propia fila bajo 1100 px). WARN restantes, sin cambio: `font-fallback` y `mixed-font-headline` son artefacto de medir una copia estática (las fuentes van incrustadas en la app), `palette-cream` es la paleta aprobada, `panel-void` (tarjeta Salud del Resumen más alta que su vecina), `ragged-row` y `font-count` (las 3 familias aprobadas), `app-title-size` a 390 (la app aplica 25 px bajo 760 px; la copia estática no emula el móvil igual).
- T020 complete · `DESIGN.md` y `principios-de-diseno.md` con la enmienda del 2026-12-29 (marcada «pendiente de ratificación»); `git diff --stat -- 02-DOCS/wiki/sdd/constitution.md` vacío.
- T021 complete · manual en `entrega\PULSE PMO 2.7.0 (candidata)\Manual de usuario.html` (carpeta local, ignorada por git; generada con `PULSE_MANUAL_VERSION`), con las capturas nuevas y dos párrafos nuevos (salud/pulso en el Resumen; Diferencia/Recorrido en el Tablero). No se tocó ninguna carpeta anterior.

## Decision queue (adiciones)
- review-after · T021 · el nombre de versión «2.7.0 (candidata)» lo puse yo; `package.json` sigue en 2.6.0 (el responsable decide la versión y el release).
- review-after · T019 · el medidor no puede abrir Electron: se midió una copia HTML autónoma de cada pantalla a 1440 (el medidor emula 768 y 390 sobre ella).
- review-after · T016 · el PDF real se genera y se revisa en el paso de cierre (ver T022).
- review-after (IMPORTANTE) · T016/AC9 · el PDF real que genera «Imprimir o guardar como PDF» en el Tablero (e2e `portafolio-pdf`, abierto en el navegador) es el **Reporte ejecutivo del portafolio** que arma el proceso principal (`src/main/executive-*`), con el estilo de los reportes para gerencia (regla del responsable: «todo HTML/PDF sigue la línea del reporte ejecutivo»). Mi cambio a `PortfolioPrint.css`/`PrintHeader` solo afecta a la hoja impresa de la ventana (`@media print`), que ya no es lo que se guarda. Dejar ese PDF con el aspecto «sala de control» exigiría tocar el proceso principal y la línea de los reportes: no se hizo. El responsable decide si el reporte ejecutivo adopta el nuevo estilo o si AC9 se da por cumplido con la hoja de ventana. No pude renderizar el PDF a imagen (falta poppler); lo vi en el visor del navegador.

## T022 — 2026-12-29 (cierre)
- `npx eslint . --max-warnings 0` ✅ · `npx tsc --noEmit` ✅ · `npx prettier --check .` solo falla en los 8 fixtures `fixtures/copia-publicada-*` (igual que la línea base) · `npm test`: 238 archivos, **4117 pasan · 9 omitidas** (4126) frente a 4047 + 9 de T001 (+70) · `npm run e2e`: 24 archivos, **68 pasan** (65 en la línea base + 3 nuevos).
- AC1–AC13 cubiertos: AC1 InstrumentStrip.test · AC2 StateMark.test/PortfolioPrint.test · AC3 pulse-model/PulseTrack/Summary.test · AC4 PulseTrack/Summary.test + CSS · AC5 PortfolioTab.test · AC6 Summary.test + e2e sala-de-control · AC7 contraste.test + e2e contraste · AC8 contraste.test (logo) · AC9 ver review-after IMPORTANTE · AC10 export sin diff · AC11 cabecera.test · AC12 Summary.test · AC13 suites previas + e2e.

## Decisiones del responsable — 2026-12-30
- Capturas y manual: aprobados.
- Logo oscuro: se queda el actual (PNG invertido sobre placa del color de superficie).
- Enmienda de `DESIGN.md` y `principios-de-diseno.md`: **ratificada**.
- AC9: el Reporte ejecutivo del portafolio queda como está; AC9 se cumple con la hoja de ventana.
- Versión: 2.7.0 (`package.json` y `package-lock.json`).
- Integración: autorizada.
