# 2026-12-12 — pmo-transferencia-cierre, bloque D (T426–T434)

Rama `claude/suspicious-mclaren-b8bb9a`, salida de la del bloque C (`58731ed`). Commits locales; sin push ni PR.

- Estado de la pestaña (`ui/transfer/transfer-state.ts`): plantilla sin guardar al abrir (no escribe), borrador `P-###:transfer`, resumen en vivo, solo lectura, error al abrir (también `TransferUnreadable`).
- Pestaña «Transferencia y cierre» al final de `ProjectScreen` con seis vistas y barra «Guardar transferencia»; encabezado con veredicto y críticos pendientes y aviso de acta final lista (CT-21).
- Las cinco vistas (T428–T432) las hicieron cinco agentes en paralelo, cada uno con archivos propios y TDD; se integraron sin conflictos.
- T434: recorrido con teclado, foco atrapado y devuelto, Escape y axe de las seis vistas y los diálogos; mutante de control sobre `Dialog` atrapado.
- Puertas: prettier, eslint, tsc limpios; `vitest run` completo verde (3068). e2e y perf no corrieron.
- Todo tier 1: sin aprobación humana pendiente. Decisiones y textos fuera de `texts.ts` listados en el progreso.
