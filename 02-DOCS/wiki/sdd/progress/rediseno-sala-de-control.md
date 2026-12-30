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
