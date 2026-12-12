# 2026-12-12 — pmo-transferencia-cierre, bloque B1 (T404–T412)

Rama `claude/transferencia-bloque-b1-2cc558`, fusionada en `spec-pmo-proyecto` por los PR #2 y #3 (`jakx11/Project-Management`). Sesión lanzada desde la del bloque A.

- Dominio puro en `src/modules/pmo/transfer/`: `template` (44 puntos, 7 grupos, 10 contratos, 6 firmas, generado de `modelo-transferencia-cierre.md`), `summary` (resumen y veredictos), `compliance`, `edit`, `validate`, `digest`, `texts` (212 textos aprobados). Sin E/S, sin reloj: el «hoy» entra como dato.
- Pruebas: CT-01..CT-15, CT-17, CT-28 y CT-29, propiedades con PRNG semillado (200 casos) y `rules.test.ts`. Cobertura de `transfer/` 99,7 % de líneas (medida antes del último juego de pruebas).
- T412: `summarize` con 80 puntos, 60 pendientes y 60 contratos, mediana de 100 corridas = 0,086 ms (presupuesto 2 ms).
- Puertas: prettier, eslint (0 avisos), tsc y vitest completo (2 816 pasan, 2 omitidas). **`npm run e2e` no corrió.** Dos fallos de `zipBomb` en `schedule-import` solo bajo carga con cobertura; pasan solos.
- Panel de 3 lentes sobre `ba7b9a0`. Corregido: `setModality('Definitiva')` heredaba una firma (veredicto «SÍ» indebido), `-0` en la variación de costo, años 1–99 en fechas, `setMonitoring` fuera de «Servicio con monitoreo». Lagunas de pruebas cerradas con `rules.test.ts`.
- La spec cambió `branch:` a la rama del bloque para pasar el gate de push (riesgo 2 por el IPC del bloque A).

## Decisiones y notas para los bloques siguientes

- **Zod (T413/T417/T420):** acotar IDs y mensajes; rechazar `counters` menores que los IDs existentes; `transferIssues` asume que la forma ya se validó.
- **T437:** el enum `act` es la única puerta.
- **CT-16, CT-22, CT-26:** se prueban en los bloques de interfaz y Tablero.
- Los 7 detalles de diseño que el plan no fija están en `02-DOCS/wiki/sdd/progress/pmo-transferencia-cierre.md`.
- Se borró a mano un `index.lock` vacío y sin procesos git vivos en el worktree.
- El repositorio no tiene CI (Checks 0 en el PR #2): la única evidencia es la local.
- **Pendiente humano:** decidir si T413 en adelante sigue en sesiones aparte.
