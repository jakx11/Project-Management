# Progreso — pmo-transferencia-cierre

Registro de la ejecución del plan `02-DOCS/wiki/sdd/plans/pmo-transferencia-cierre.md`. Un commit lo hace el responsable al aprobar cada bloque.

## Bloque A — tipos, contrato IPC y sección (T401, T403, T402)

- 2026-12-11 — T401, T403 y T402 implementadas en el worktree `transferencia-bloque-a-bc2a53`, sin commit. Gates: `prettier`, `eslint --max-warnings 0` y `tsc --noEmit` limpios; `vitest run` completo en verde (2715 pruebas, 2 omitidas); `npm run e2e` no corrió.
- T402 (tier 2): revisores `refuter-correctness`, `refuter-security` y `refuter-tests` sin hallazgos (13 mutantes, todos atrapados). Notas menores: citar `Cancelled` en el comentario del `Client` de `src/renderer/api.ts` y revisarlo cuando T436 y T437 sustituyan los manejadores provisionales.
- **Aprobación humana de T402: aprobada por el responsable en el chat, 2026-12-11.**

## Bloque B1 — dominio puro `transfer/` (T404 a T412)

- 2026-12-11 — T404 a T412 implementadas en el worktree `transferencia-bloque-b1-2cc558`, sin commit. Archivos nuevos en `src/modules/pmo/transfer/`: `template`, `summary`, `compliance`, `edit`, `validate`, `digest`, `texts`, `test-fixtures` y sus pruebas (`*.test.ts`, `transfer.property.test.ts`, `perf.perf.ts`). TDD: cada prueba se vio fallar por módulo ausente antes de implementar; T405 queda roja y T406 la pone en verde. Mutación de control de T410 (`<= 90` → `< 90`) hace fallar la propiedad; revertida.
- Todas las tareas salieron tier 1 por el diff real (sin migraciones, IPC ni Electron): no hay revisores ni aprobación humana pendiente.
- Gates: ver el informe del bloque (resultados de `prettier`, `eslint`, `tsc`, `vitest run` completo y cobertura).
- Decisiones donde el plan no dice (el responsable decide): (1) IDs de grupo `G-nn` y fase `F-nn` (el plan solo fija `T/P/C`); (2) el punto del Acta Final (T-36 no es crítico en la plantilla) cuenta como crítico activo cuando el usuario lo marca crítico, y se excluye solo de los «sin cumplir» del veredicto final; (3) texto del veredicto de Transferencia sin críticos activos: «NO todavía · no hay puntos críticos activos · pendientes de severidad Alta abiertos: M»; (4) `setModality('Definitiva')` quita las demás fases dejando sus puntos y pendientes sin fase (la confirmación es de la interfaz con `removePhase`); (5) `scheduleCompliance` es manual si hay línea base pero ningún fin planeado, o si duración + desviación ≤ 0; (6) la variación del costo se redondea a un decimal; (7) `texts.ts` usa claves `tNNN` en el orden del apéndice (las claves semánticas las decide el bloque de interfaz); los textos de T452 aún no están en el apéndice y no se incluyeron.
- 2026-12-11 — Panel de revisión del bloque B1 (`refuter-correctness`, `refuter-security`, `refuter-tests`). Seguridad: sin bloqueantes. Correctitud: corregido `setModality('Definitiva')` (ya no hereda la firma de otra fase), `-0` en la variación del costo, años 1–99 en `isValidDay` y `setMonitoring` solo para «Servicio con monitoreo». Pruebas: lagunas cerradas en `rules.test.ts` (removePoint, removePhase con otras fases, veredicto final con 1 Alta y sin pendientes, redondeos, digest con datos reales, cronograma en `summarize`, campos de `validate`, propiedad que ya produce «SÍ»). Gates finales: prettier, eslint y tsc limpios; `vitest run` 2816 verdes, 2 omitidas.
- Para bloques posteriores (no son de B1): el esquema zod de T413/T417/T420 debe acotar los IDs y rechazar contadores menores que los IDs existentes; T437 debe dejar el enum de `act` como única puerta; CT-16, CT-22 y CT-26 se prueban en los bloques de interfaz y Tablero.
- 2026-12-12 — T412 medida con `npm run perf` (con `--disable-console-intercept` para ver la cifra): `summarize` con 80 puntos, 60 pendientes y 60 contratos, mediana de 100 corridas = 0,086 ms (presupuesto 2 ms).

## Bloque B2 — migración v4 y respaldo (T413 a T415, tier 2)

- 2026-12-12 — T413, T414 y T415 implementadas en el worktree `transferencia-bloque-b2-134ae7` (commits locales `00427a7` y `1ae02e3`; sin push ni PR). TDD: T413 vista fallar (9 casos de `schema.test.ts` y el del ejemplo, por falta de la migración 4); T415 vista fallar (6 casos de `backup.test.ts` y 2 de `api.test.ts`, por `BACKUP_BEFORE_VERSION = 3`).
- T414: migración 4 aditiva (`transfer`: `project_id` clave con `ON DELETE CASCADE`, `document`, `updated_at`, `STRICT`); `git diff` de `schema.ts` solo suma líneas, V1–V3 intactas. Ejemplo `fixtures/base-v3/pulse.db` generado con `PULSE_REGENERATE_FIXTURES=1 npx vitest run src/modules/pmo/main/base-v3.fixture.test.ts` (apoyo en `test-base-v3.ts`). `.gitignore` excluía `*.db`: se añadió la excepción `!fixtures/base-v3/pulse.db` (hallazgo del revisor de seguridad, corregido en `1ae02e3`).
- T415: `BACKUP_BEFORE_VERSION` pasa a 4, nombre `pulse.antes-v4-AAAA-MM-DD-HHMMSS.db`. Una base v2 se respalda una sola vez, antes de la v3 y la v4 (el archivo ya no se llama `antes-v3`).
- Pruebas antiguas ajustadas porque la lista ahora tiene 4 migraciones: las de la v3 fijan `pmoMigrations.slice(0, 3)`; `migrations.test.ts` espera versión 4 y 14 tablas.
- Gates: `prettier --check`, `eslint --max-warnings 0` y `tsc --noEmit` limpios; `npx vitest run` completo en verde (130 archivos, 2833 pruebas, 3 omitidas). `npm run e2e` no corrió.
- Panel (`npx @ericrisco/rsc review ledger panel pmo-transferencia-cierre/closing`, ronda 1 de 3): correctness sin hallazgos; tests sin hallazgos (14 mutantes, todos atrapados); security: un should-fix (ejemplo no versionado), corregido.
- Notas menores sin acción: dos aperturas en el mismo segundo local chocan en el nombre del respaldo (ya existía; reintentar lo resuelve); no hay prueba explícita de respaldo para base v1; los respaldos no tienen retención ni limpieza; `toHaveLength(3)` de la prueba de la migración 3 pasó a `>= 3` (el 4 exacto lo fija la prueba de CT-19).
- **Aprobación humana de T414 y T415 (tier 2): aprobada por el responsable en el chat, 2026-12-12.**
