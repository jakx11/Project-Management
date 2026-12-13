# 2026-12-12 — pmo-transferencia-cierre, bloque C (T416–T422)

Rama `claude/priceless-bun-2efa68`, salida de la del B2 (`b838142`). Commits locales; sin push ni PR.

- Esquema zod de la transferencia (`transfer/schema.ts`), repositorio con `TransferUnreadableError`, validación y servicio; el API acota el borrador `:transfer` a 1 MiB.
- Copia publicada v3 (`COPY_SCHEMAS` 1/2/3, lectura en dos pasos, `transferIssue`); la v2 sin transferencia no cambia ni un byte. `computed.transfer` en cómputo y copia.
- Recuperación: `transferIssues` y aviso en `RecoverScreen`. Fixtures `fixtures/copia-publicada-v3/` (P-001 a P-007) y propiedad de ida y vuelta T422.
- Puertas: prettier, eslint, tsc limpios; vitest completo en verde; `npm run e2e` (14 archivos, 46 pruebas) y `npm run perf` (5 archivos, 9 pruebas) en verde.
- Panel de 3 lentes (ronda 1); hallazgos de seguridad y correctitud corregidos. Aprobación humana de T416–T422 dada en el chat el 2026-12-12.
