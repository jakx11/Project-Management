# Progreso — plantas-levantamiento

Spec: [specs/plantas-levantamiento.md](../specs/plantas-levantamiento.md) · Plan y tareas: [plans/plantas-levantamiento.md](../plans/plantas-levantamiento.md) · Análisis: [analysis/plantas-levantamiento.md](../analysis/plantas-levantamiento.md)

Modo: autopiloto (sí adelantado del responsable, 2026-12-23). Rama `claude/plantas-nuevas-lev-f73a88`. Versión objetivo 2.0.0.

## Decision queue

- [review-after] S1 — RAID se conserva; Hitos, Pruebas y Beneficios se ocultan en plantas, spec, T606
- [review-after] S2 — La planta nace con cronograma y sin las 4 macro, spec, T602
- [review-after] S3 — «45 preguntas» = las respondibles (48 filas menos G1–G3), spec, T601
- [review-after] S4 — La fase PULSE se deriva del paso actual, spec CA-21, T602
- [review-after] S5 — La compuerta pendiente avisa pero no bloquea, spec, T608
- [review-after] S6 — La transferencia solo se prellena antes del primer guardado, spec, T614
- [review-after] S7 — Filas y textos de requerimientos editables como en el dashboard actual, spec, T610
- [review-after] S8 — La plantilla oficial en blanco queda en el repositorio público, spec, T613
- [review-after] S9 — Sin «Importar desde Excel» en una planta, spec, T606
- [review-after] S10 — Las firmas de aprobación son registro, no flujo, spec, T612
- [review-after] S11 — Boceto aprobado por el agente; falta revisión visual del responsable, progreso, boceto
- [review-after] S12 — El documento del Levantamiento (guardado y borrador) tiene tope de 1 MiB, plan, T601/T604
- [review-after] S13 — Si las 8 fechas oficiales no caben en las 12 Fechas clave, una oficial vacía cede su sitio a una con fecha y el resto se avisa, spec, T602
- [review-after] S14 — No se guarda un COD anterior a la fecha de inicio del proyecto, spec, T602
- [review-after] S15 — La planta se crea siempre en modo «con cronograma», spec, T602
- [review-after] S16 — La sincronía de requerimientos con el cuestionario la aplica la pantalla (`applyAutoRequirements`), no el servicio, plan, T609/T610
- [review-after] S17 — Las fechas clave con fecha cuentan como hitos (vencida y sin compuertas listas: «Atención») en ficha, lista y Tablero, spec CA-22, T603

## Bloques

### Bloque A (T601–T604) — terminado

- Dominio en `src/modules/energy-plants/domain/`; el núcleo lo usa solo por `PlantPort` (`src/shared/plant/types.ts`), que `src/main/api.ts` inyecta.
- Base v6 (tabla `plant`, respaldo `antes-v6`), repositorio, servicio con sincronización al proyecto, copia publicada v4 (solo plantas), recuperación, cálculo y Tablero.
- IPC: `projects.create(id, general, plant?)` y `projects.update(id, 'plant', documento)`.
- Pendiente para otros bloques: pantallas de la planta, siguiente compuerta en el Tablero y exportar a Excel.
- Antes de fusionar: `REVIEW.md` pide revisión humana de `src/main`, `src/preload` y `src/shared/schema` (análisis M-3).
