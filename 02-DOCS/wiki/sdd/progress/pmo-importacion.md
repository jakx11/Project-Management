---
type: progress
title: Progreso — pmo-importacion
description: Libro de avance de la importación de libros PULSE a la app.
tags: [sdd, progress, pmo, importacion]
timestamp: 2026-12-06T22:00:00Z
topic: sdd
slug: pmo-importacion
---

# Progreso — `pmo-importacion`

- 2026-12-06 — Spec, plan (39 tareas) y enmienda aprobados; `analyze` pasa.
- 2026-12-06 — **T202 / G1:** Página `importacion-excel.md` aprobada el 2026-12-06 por el responsable, con las cinco decisiones (L-10, L-11, L-7, L-8, fila sin ID) según la recomendación y el prefijo `PR-NN` para pruebas.
- 2026-12-06 — **Bloque A (T239, T203, T204)** implementado con TDD; prettier, eslint, tsc y vitest completo (64 archivos, 1556 pruebas) en verde; tier 1 en las tres; un revisor independiente: sin bloqueantes, 3 nits y 1 pregunta. Pendiente de aprobación del responsable antes del commit.
  - Desviaciones: `weightsSource` de una copia JSON con pesos inválidos es `'estándar'` (como `rangesSource`); `'copia'` solo con pesos válidos. Libros extra `noProjects` y `unclassifiedNoDates`. `IdService.folderIds()` en la interfaz.
- 2026-12-06 — **Bloque B, ronda de corrección 1 (should-fix del revisor).** Con TDD (prueba roja primero):
  - Texto del libro en el DTO (§6, R4): nuevo `bookText` en `reasons.ts` (sin caracteres de control, recortado, 200 caracteres con «…»). Lo usan `plan.ts` (nombre y `sourceId` de la vista previa, ID del motivo «no tiene el formato P-###», etiquetas de «Se agregará» y «Distinto», avisos de repetido) y `guard.ts` (nombre del elemento descartado e ID crudo del motivo «ya está en otra fila»). `ImportPlan.sourceId` y lo que se escribe siguen enteros.
  - `sameValue(0, -0)` es «mismo valor».
  - Pruebas nuevas: `composeWrites` rechaza `create` sobre un `exists` y `complete` sobre un `upToDate` (mismo sourceId); aviso de rangos solo con `rangesSource === 'libro'`; «solo lo que cambia» (RAID guardada inválida que el libro no toca: sin avisos; borradores solo avisan en secciones que cambian), en `plan.test.ts` y `guard.test.ts`; coincidencia de IDs sin mayúsculas ni espacios con «Distinto» y sin avisos.
  - Mutación manual (aplicada y revertida, el código queda sin mutantes): `plan.test.ts` mata `itemKey` sensible a mayúsculas, `itemKey` sin recorte y «los elementos de la app nunca coinciden»; `compose.test.ts` mata el mutante sin `!plan.choices.includes(...)`; `plan.test.ts` mata el aviso de rangos sin `rangesSource`, la guarda sobre todas las secciones y el aviso de borrador en secciones sin cambios; `empty.test.ts` mata `sameValue` sin 0 ≡ -0.
  - **Registro honesto de la mutación de control de T212** (la propiedad `plan.property.test.ts` con su oráculo propio de §1 y §2, sin importar `empty`/`keys`): **cae** con los mutantes de `empty` (Datos generales siempre vacíos; decisión PC `Pendiente` invertida) y de `plan` que pisan valores (generales y calificaciones llenadas aunque la app tenga valor). **No cae** con los mutantes de `keys` (`itemKey` sensible a mayúsculas o sin recorte) ni con la comparación de ID de `plan` (los elementos de la app nunca coinciden): en esos casos la fila del libro se intenta agregar, la guarda la descarta como ID repetido y ningún valor existente cambia, así que la propiedad (que mide «ningún valor existente cambia») sigue cumpliéndose. Esos mutantes los matan `keys.test.ts` y `plan.test.ts` (afirmaciones de «Distinto», sin «Se agregará» y sin avisos). La afirmación del plan §5 «invertir la comparación de ID debe hacer fallar la propiedad» no se cumple tal cual; la cubren las pruebas de ejemplo.
  - Sin tocar: el estado `upToDate` cuando todo lo que cambia está en secciones con borrador (decisión pendiente del responsable).
- 2026-12-06 — **Bloque B (T205–T212)** implementado con TDD y corregido tras la revisión de tier 1 (sin bloqueantes; 5 should-fix resueltos). prettier, eslint, tsc y vitest completo (72 archivos, 1668 pruebas) en verde; cobertura de `import/` 99 % de líneas. Aprobado por el responsable para commit. Reserva: `ParamsScreen.test.tsx` falló una vez bajo carga (flake conocido).
