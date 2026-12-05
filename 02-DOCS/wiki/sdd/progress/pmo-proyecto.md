---
type: progress
title: Progreso de implementación — pmo-proyecto
description: Registro append-only de cada tarea de implement (rojo/verde, riesgo, revisión, controles). Fuente de verdad para retomar.
tags: [sdd, implement, pmo]
timestamp: 2026-12-04T13:30:00Z
topic: sdd
slug: pmo-proyecto
---

# Progreso — `pmo-proyecto`

> Append-only. Una tarea con `status: complete` no se vuelve a hacer. Plan: [plan](../plans/pmo-proyecto.md).
> Entrega: 6 bloques de commits; bloque 1 = T001-T003. Modelo: Opus 5.5 en todo (pedido del responsable).

## Decision queue

_(vacía)_

## T001 — 2026-12-04

- status: complete
- red: `npx vitest run` → 1 failed: `expected '' to be 'PULSE PMO'` (stub `APP_NAME = ''`; falla la aserción, no el import)
- green: misma prueba pasa; `npm test -- --coverage` 1/1, líneas 100 %
- base: plantilla oficial `create-electron-app --template vite --typescript` (Forge 8, Vite 8, Electron 45.6.1); oxlint/oxfmt → ESLint + Prettier (§0); solo instalador Squirrel de Windows; versiones fijadas exactas; `.gitattributes` con LF
- files: package.json, package-lock.json, forge.config.mts, vite.*.config.mts, vitest.config.mts, tsconfig.json, eslint.config.mjs, .prettierrc.json, .prettierignore, .gitattributes, .gitignore, index.html, src/main/main.ts, src/preload/preload.ts, src/renderer/main.tsx, src/shared/app-info(.test).ts, src/modules/pmo/.gitkeep, decisions.md
- risk: tier 1 (default, docs) — 1 revisor
- review: 3 reportados → 3 únicos → 3 corregidos en la ronda 1 (falta dependencia en decisions.md; umbral de cobertura 80 % no aplicado; `@electron-forge/shared-types` sin declarar). Los 3 se comprobaron leyendo los archivos; no hizo falta re-revisión porque las correcciones se verifican con los mismos comandos.
- controls: tests ✅ build (typecheck) ✅ security (`npm audit --omit=dev` 0) ✅ traceability ✅ (const. 1-2, 5-7, 18). `npm run build` (empaquetar) **no corrido** aquí: lo cubre T002 con `npm run make`.
- decision: `tar` alta solo en desarrollo, aceptada (decisions.md 2026-12-04 — Dependencias del esqueleto)

## T002 — 2026-12-04

- status: complete (tier 2 aprobado por el responsable: «Apruebo T002»)
- spike: `node:sqlite` funciona en Electron 45.6.1 (Node 24.23.0) sin módulo nativo → plan B elegido; `better-sqlite3` no se instaló (decisions.md, «Driver SQLite»)
- red: `npx vitest run src/shared/db` → 2 failed (`Error: no implementado`, stub); ronda 1: 2 failed en `selfCheckFile` (stub devolvía `{ ok: false }`)
- green: 6/6 pruebas; `connection.ts` 100 % líneas
- installer: `npm run make` → `out/make/squirrel.windows/x64/PULSE PMO-0.1.0 Setup.exe`; instalado con `--silent` (por usuario, sin administrador); `PULSE PMO.exe --self-check` → salida 0, `self-check.json`: `ok: true`, `readAfterReopen` = `written` (2026-12-04T19:31:08.608Z), Electron 45.6.1, `userData` en `%LOCALAPPDATA%\PULSE PMO`
- files: src/shared/db/connection(.test).ts, src/main/main.ts, forge.config.mts (`tmpdir: false`), package.json (`allowScripts`), decisions.md
- risk: tier 2 (default, docs, migrations) — 3 refutadores
- review: 5 reportados → 5 únicos (2 nit, 3 question; 0 blocker, 0 should-fix) → los 5 corregidos en la ronda 1: base fuera de Roaming; self-check en su propio archivo; cierre-reapertura dentro de Electron; salida garantizada si falla el reporte; prueba que mata el mutante `ORDER BY ASC`
- controls: tests ✅ build (`npm run make`) ✅ security (`npm audit --omit=dev` 0) ✅ traceability ✅ (CA-01, CA-19 persistencia; const. 3a, 4a, 18)
- nota: la primera instalación de prueba dejó `%APPDATA%\PULSE PMO\pulse.db` (con la tabla `app_health`), que ya no se usa; se puede borrar a mano

## T003 — 2026-12-04

- status: complete (tier 1, sin aprobación humana requerida; commit pedido por el responsable: «Sí, haz el commit»)
- red: `npx vitest run src/main` → 5 failed, 1 passed (stubs vacíos; falla la aserción, no el import)
- green: 14/14 pruebas; `security.ts` 100 % líneas
- empaquetado: `npm run package` → el `index.html` lleva la CSP como primer hijo del `<head>`; fuentes `.woff2` copiadas como archivos (no `data:`). App empaquetada inspeccionada por DevTools: carga «IBM Plex Sans», CSP presente, sin errores de consola, `typeof require`/`process` = `undefined`
- files: src/main/security(.test).ts, src/main/main.ts, src/renderer/fonts.ts, src/renderer/base.css, src/renderer/main.tsx, vite.renderer.config.mts, package.json, package-lock.json, decisions.md
- risk: tier 1 (default) — 1 revisor
- review: 2 reportados → 2 únicos (2 nit, 0 blocker, 0 should-fix). Corregido: `injectCspMeta` acepta `<head>` con atributos y falla el build si no hay `<head>` (+2 pruebas). Aceptado: el cableado de `will-navigate` y `setWindowOpenHandler` en `main.ts` no tiene prueba de unidad (necesita Electron real); lo cubrirá la prueba de punta a punta. Nota para T019: el preload con `sandbox: true` no puede importar módulos `node:`.
- controls: tests ✅ build (`npm run package`) ✅ security (`npm audit --omit=dev` 0) ✅ traceability ✅ (CA-31; const. 16-18)
