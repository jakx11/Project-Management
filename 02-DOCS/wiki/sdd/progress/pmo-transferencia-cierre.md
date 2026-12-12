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
