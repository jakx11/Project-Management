---
type: progress
title: Progreso — plantas-lista-entrega (2.0.1)
description: Tareas hechas, evidencia y decisiones pendientes de revisión de la lista de entrega de plantas.
tags: [sdd, progress, plantas, transferencia, v2.0.1]
timestamp: 2026-12-24T13:30:00Z
topic: sdd
slug: plantas-lista-entrega
---

# Progreso — plantas-lista-entrega

Spec: [specs/plantas-lista-entrega.md](../specs/plantas-lista-entrega.md) · Plan y tareas: [plans/plantas-lista-entrega.md](../plans/plantas-lista-entrega.md)

## Tareas

| Tarea | Estado | Evidencia |
|---|---|---|
| T701 | Hecha | `energy-plants/domain/delivery-list.test.ts` |
| T702 | Hecha | `pmo/transfer/delivery.test.ts`, `renderer/plant-transfer.test.tsx` |
| T703 | Hecha | `pmo/transfer/delivery.test.ts`, `renderer/plant-transfer.test.tsx` |
| T704 | Hecha | `renderer/plant-transfer-outputs.test.ts` |
| T705 | Hecha | 2.0.1; panel de tres sobre los arreglos registrado en `9b373cc`; e2e 51/51; instalador y guía en `entrega/PULSE PMO 2.0.1/`. Publicada el 2026-12-24 (release v2.0.1) |

Con las cuatro tareas: prettier, eslint y tsc sin avisos; vitest 184 archivos, 3547 pruebas y 7 omitidas. El e2e no
se ejecutó (es de T705).

## Decisión del responsable (2026-12-24)

T-26 (Acta de Transferencia) y T-27 (Acta de Aceptación Final) no son críticos: quedan 21 críticos, no 23, y el Acta
de Transferencia puede decir «SÍ» sin el acta de Aceptación Final. La hoja oficial los marca como críticos; es la
única diferencia en la marca de crítico.

Arreglos de la revisión (2026-12-24): el cambio automático solo ocurre al abrir la pestaña; la confirmación avisa de
los grupos descartados; un borrador de la 2.0.0 nunca guardado sigue la regla de LE-04/LE-05.

## Decision queue

- [review-after] S1 — Al confirmar «Cambiar la lista» los puntos quedan como borrador; se guardan con «Guardar transferencia» (solo el cambio de LE-04 se guarda solo), spec LE-05, T703
- [review-after] S2 — Cuenta como punto tocado también un texto, responsable, carpeta, crítico o grupo editado, y un grupo renombrado, spec LE-04, T703
- [review-after] S3 — «Lista genérica» = sus puntos coinciden (ID y texto) más con la plantilla de 44 que con la de plantas, spec LE-05, T703
- [review-after] S4 — Los condicionales llevan al final del texto oficial la primera frase de «Aplica / nota» («Solo si…»), spec LE-02, T701
- [review-after] S5 — Las carpetas llevan tildes aunque en el libro de Operaciones no las tengan; las carpetas reales de 2.1 deberán compararse sin tildes, spec LE-02, T701
- [review-after] S6 — Textos nuevos de interfaz (aviso del cambio, botón, confirmación, aviso de lista genérica, frase de grupos descartados y aviso al recuperar un borrador de la 2.0.0) no están en el apéndice aprobado del boceto, spec LE-04/LE-05, T703
