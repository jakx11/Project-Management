---
type: analysis
title: Análisis de coherencia — pmo-cronograma
description: Relectura cruzada de la constitución v2.1.1, la spec aprobada (CR-01 a CR-50), el plan aprobado (§0–§7, D-1 a D-12) y sus 65 tareas (T301 a T365) del cronograma del proyecto, contrastada con el código. Veredicto PASA. Tras las correcciones del responsable queda abierto 1 MEDIUM (M-2, riesgo R12) y 4 LOW aceptados.
tags: [sdd, analysis, pmo, cronograma]
timestamp: 2026-12-07T22:50:00Z
topic: sdd
slug: pmo-cronograma
---

# Análisis de coherencia — `pmo-cronograma`

> Lee: [constitución v2.1.1](../constitution.md) · [spec](../specs/pmo-cronograma.md) · [plan con tareas T301–T365](../plans/pmo-cronograma.md) ·
> [decisiones](../decisions.md) · páginas G1 [formato-libro-cronograma](../../pmo/formato-libro-cronograma.md),
> [formato-excel-cronograma](../../pmo/formato-excel-cronograma.md) y
> [cambios-excel-proyecto-y-copia](../../pmo/cambios-excel-proyecto-y-copia.md). Contrastado con `src/main/api.ts`,
> `src/modules/pmo/portfolio/{read-workbook,cells,loader}.ts`, `src/modules/pmo/main/{ids,recovery,published-copy,validation}.ts`,
> `src/modules/pmo/import/{session,service}.ts`, `src/modules/pmo/ui/format.ts`, los `vitest*.config.mts` y `e2e/`.
> La primera corrida solo informó. Después, por orden del responsable, se corrigieron en plan y tareas (no en spec ni
> constitución) M-1, M-3, L-1, L-2 y L-5, y M-2 quedó anotado como riesgo abierto R12 del plan. Se volvió a correr el
> chequeo de cobertura y de ciclos (ver §5).
> Registro: el harness no tiene perfil (`02-DOCS/wiki/harness/user-profile.md` no existe); se usa el registro técnico de
> los análisis anteriores, con una analogía en cada MEDIUM.

**GATE: PASA** — 0 CRITICAL, 0 HIGH. Primera corrida: 3 MEDIUM y 7 LOW. Tras las correcciones: **1 MEDIUM abierto
(M-2) y 4 LOW aceptados**; M-1, M-3, L-1, L-2 y L-5 están **corregidos**.

Los cuatro artefactos cuentan lo mismo. Las 31 operaciones IPC, las ocho secciones, la migración v3 y los textos D-10
coinciden en todos los sitios. Los 50 criterios llegan a tareas, y cada tarea cita al menos un criterio. Ninguna tarea
pide algo que la spec o una decisión aprobada no pida.

Queda abierto M-2: la tensión entre CR-45 y la regla Q-5 de la página G1 si el libro real lleva logo. Está anotado
como riesgo R12 del plan y se decide antes del bloque F, cuando llegue el libro 25 real (P-1). No bloquea empezar.

## 1. Cumplimiento de la constitución

| Principio | Dónde se cumple | Resultado |
|---|---|---|
| 3a (SQLite versionada, migración hacia adelante) | plan §4.5; T317 a T319 (migración aditiva v3, respaldo previo y vuelta atrás probada pero no distribuida) | cumple |
| 3b (Excel con `_meta`; libro 25 heredado admitido por v2.1.1) | §3.4, T343 (`_meta` `pmo-cronograma` v1 en el exportado, T349; libro 25 sin `_meta` admitido) | cumple |
| 4a, 4b (copia publicada; reconstruir desde copias) | §4.2; T325 (copia v2), T327 (Recuperar restaura cronograma y referencia) | cumple |
| 4c, 11, 17 (lectura no confiable, solo `.xlsx`, motivo visible) | T343 (lector), T348 (`.xlsm`/`.xls`/dañado/> 10 MB), T355 (el Tablero reconoce el libro de cronograma sin importarlo) | cumple (ver M-2) |
| 5, 6 (lint, `strict`) | gates comunes de *Tasks* y T364 | cumple |
| 7 (TDD, ≥ 80 % en dominio) | filas «rojo primero» o pares rojo/verde (T310/T311, T317/T318, T342/T343, T345/T346); cobertura en T311, T343 y T364 | cumple |
| 8a (migración probada; un fixture por versión) | `fixtures/base-v2` (T318), `copia-publicada-v2` (T325), `excel-cronograma-v1` (T349), `excel-exportado-v2` (T352); los v1 se siguen leyendo (T325, T352) | cumple |
| 9 (español / identificadores en inglés) | textos literales de G1 (T344); rutas y símbolos en inglés | cumple |
| 10 (módulos separados) | todo en `src/modules/pmo/`; `localDay` en `src/shared/day.ts` (T307) | cumple |
| 13, 14 (entrega y autoría) | §0.4 y *Tasks*: sin commit dentro de una tarea; commit del responsable por bloque | cumple |
| 16, 17 (Electron seguro; nada sale del equipo) | PDF con `printToPDF` local (T329); detector de red en T360 (CR-50) | cumple |
| 18 (dependencias nuevas) | ninguna (§7, `decisions.md`) | cumple |
| 19 (AA; estado no solo por color) | T334, T335, T339, T354, T359 con axe y teclado; Gantt con tabindex móvil (D-11) | cumple |
| 20 (borrador) | borrador `P-###:schedule` con tope de 2 MiB (T328), recuperación (T332, T360) | cumple |
| 21, 22 (rendimiento) | T316, T326, T358 (Tablero ≤ 5 s con 200 × 250); T365 (arranque ≤ 5 s con migración y respaldo) | cumple (ver L-4) |
| 23, 24 (decisiones; página antes de implementar) | D-1 a D-12 en `decisions.md`; tres páginas G1 aprobadas; D-10 entra en G1 con T302, que va primero | cumple |

## 2. Mapa de cobertura (spec → plan → tareas)

T364 (cierre) traza a todos los criterios. No se cuenta abajo.

| CR | Requisito (corto) | Plan | Tareas | Estado |
|---|---|---|---|---|
| CR-01 a CR-05 | avance global, por fase, estado y bordes | §3.1, §5.1 | T310, T311 | cubierto |
| CR-06 | fecha de corte vacía = hoy | §3.1, §4.6 | T310, T311, T332 | cubierto |
| CR-07, CR-08 | fin, desviación, hitos próximos | §3.1 | T309, T310, T311 | cubierto |
| CR-09, CR-10 | fechas clave y la próxima | §3.1 | T309 (CR-09), T310, T311, T334 | cubierto |
| CR-11, CR-12 | Resumen y redondeo | §3.1, §3.6 | T310, T311, T330, T334 (+T324 en CR-12) | cubierto |
| CR-13 | hitos derivados | §3.1 `vigentes`, §3.4 | T301, T312, T323, T324, T330, T338 | cubierto |
| CR-14 | estado del hito por vista | §4.6 | T307, T312, T356, T357 | cubierto |
| CR-15 | señal de hitos | §3.1 | T312, T324, T357 | cubierto |
| CR-16 | % de avance en la salud | §3.1, §4.6 | T301, T307, T324, T356, T357 | cubierto |
| CR-17 | proyecto sin cronograma | §3.1, §3.4 | T301, T312, T323, T324, T330, T338 | cubierto |
| CR-18 | migración sin pérdida | §4.5 | T317, T318, T319, T363, T365 | cubierto |
| CR-19 | primera tarea | §3.4, §3.6 | T323, T324, T333, T338, T345, T354 | cubierto |
| CR-20 | línea base | §3.1 `edit`, D-3 | T314, T336 | cubierto |
| CR-21, CR-22 | topes y validaciones | §3.1 `validate` | T313, T322, T333 | cubierto |
| CR-23 | tarea sin fechas | §3.1 `gantt` | T311, T315, T335 | cubierto |
| CR-24, CR-25 | quitar con dependencias; responsables | §3.1, §3.6 | T314 y T333 (CR-24); T311 y T333 (CR-25) | cubierto |
| CR-26 | Gantt | §3.1, §3.6, D-11 | T315, T330, T335 | cubierto |
| CR-27 | PDF | §3.2 | T328, T329, T330, T337, T360 | cubierto |
| CR-28 | publicación y recuperación | §4.2 | T304, T305, T320, T321, T325, T327 | cubierto |
| CR-29 | exportar el proyecto | §4.2, página de cambios §1 | T301, T352, T361 | cubierto |
| CR-30 | ida y vuelta del cronograma | §3.2 | T328, T349, T350, T351 | cubierto |
| CR-31 | ida y vuelta del Excel del proyecto | §3.4 | T301, T303, T320, T353, T361 | cubierto |
| CR-32 a CR-34 | vista previa, sin pisar, deshacer compartido | §3.2, §3.3, §3.5 | T328, T330, T340, T345 a T348, T354, T360 | cubierto |
| CR-35 a CR-41 | libro no confiable, topes, filas, dependencias, base, datos del proyecto, calculado | §3.4 | T302, T306, T308, T341 a T348, T354, T363 | cubierto |
| CR-42 a CR-44 | mismo libro dos veces, cerrado, fallo al guardar | §3.2 | T302, T321, T345 a T347, T351 | cubierto |
| CR-45 | libro de cronograma en la carpeta | página de cambios §4, R12 | T301, T330, T355, T359, T361 | cubierto (M-2 abierto) |
| CR-46 | rendimiento del Tablero | §5.3 | T316, T326, T358 | cubierto (L-4) |
| CR-47 | versiones anteriores | §4.2 | T301, T303, T304, T305, T325, T327, T352, T356 | cubierto |
| CR-48 | borrador | §3.6 | T328, T332, T360 | cubierto |
| CR-49 | teclado y estado | §3.6, G2 | T330, T331, T339, T354, T362 | cubierto |
| CR-50 | sin internet | §0, §5 | T360, T363 | cubierto |

**Deriva (plan o tareas sin requisito):** ninguna. Dos trabajos que no salen de un CR concreto vienen de decisiones
aprobadas el 2026-12-07 y habilitan criterios:

- T319, el respaldo antes de migrar (D-7), habilita CR-18.
- T307, el «hoy» local (D-12), habilita CR-14 y CR-16. Sin él, los dos fallan de 18:00 a 24:00 en Honduras.

**Duplicación:** los criterios CR-34 a CR-36 se prueban dos veces, en el servicio (T347) y en la frontera IPC (T348).
Es intencionado (dos capas con dueños distintos) y no crea contradicción.

## 3. Hallazgos

| # | Severidad | Tipo | Artefacto A (lugar) | Artefacto B (lugar) | Conflicto | Resolver en |
|---|---|---|---|---|---|---|
| M-1 | MEDIUM | AMBIGUOUS (done-check) | Plan, T308, done-check | `src/modules/pmo/portfolio/read-workbook.ts:827` y `:546` | Ver M-1 abajo. **CORREGIDO.** | `tasks` |
| M-2 | MEDIUM | Contradicción latente | Spec CR-45 | Página de cambios Q-5 (línea 271) y T355, done-check | Ver M-2 abajo. **ABIERTO**: riesgo R12 del plan, antes del bloque F. | `clarify` (responsable), con el libro real (P-1) |
| M-3 | MEDIUM | AMBIGUOUS (carrier) | Plan, T338, T352, T354, T355, T359 | Interfaces de T324, T328 y T356 | Ver M-3 abajo. **CORREGIDO.** | `tasks` |
| L-1 | LOW | Redacción | Plan §6, línea 822 («45 – 55 tareas») | *Tasks* (64 filas) | La cifra estimada no coincide. El *Review Workload Forecast* explica la diferencia: puertas G2 y pares rojo/verde. **CORREGIDO** (§6: 65 tareas). | `plan` (texto) |
| L-2 | LOW | Redacción | Plan §7, líneas 878-880 («las de arriba como propuesta») y los «*Recomiendo…*» de D-1 a D-12 | Plan §7, encabezado («todas APROBADAS») y `decisions.md` | Restos del borrador: ya no son propuestas. **CORREGIDO** (§7 redactado como decisiones aprobadas). | `plan` (texto) |
| L-3 | LOW | Orden | T353 depende de T355 | Numeración | Una tarea depende de otra con número mayor. *Tasks* lo aclara («manda Depends-on»), y el grafo no tiene ciclos. Solo hay que tenerlo presente al repartir. | aceptar |
| L-4 | LOW | Verificabilidad | Constitución 21 y 22 («equipo estándar») | T316, T326, T358 («máquina de desarrollo») | Los presupuestos se miden en la máquina de desarrollo. Igual que en `pmo-portafolio`. | aceptar, o medir el Tablero en T363 |
| L-5 | LOW | Cobertura | Constitución 21 (la app abre en ≤ 5 s) | T319 (respaldo y migración en `open()`) | Ningún done-check mide el arranque con migración y respaldo. Copiar una base pequeña es rápido, pero no se demuestra. **CORREGIDO** con la tarea nueva T365 (traza CR-18). | `tasks` |
| L-6 | LOW | Herramienta | *Tasks*, párrafo de riesgo | `rsc risk` | `rsc` clasifica por contenido actual: un archivo nuevo sale `default` (T342 y T343 dan 1). El tier 2 de T319 y T343 viene de la indicación del responsable, no de `rsc`. `implement` debe recalcular sobre el diff real. | aceptar (ya escrito en *Tasks*) |
| L-7 | LOW | Verificabilidad | T362, done-check | — | Capturas y recorrido con teclado se comprueban por la existencia de archivos y por la lista en `progress/`, sin un comando. Mismo criterio que `pmo-importacion`. | aceptar |

**M-1: el done-check de T308 falla aunque la tarea esté bien hecha.**

- Busca el texto literal `export function precheck`. Hoy la función es `async function precheck(…)`
  (`read-workbook.ts:827`). Su *Interfaces* devuelve `Promise<string | null>`, así que exportarla da
  `export async function precheck`, que el `grep` no encuentra.
- `findSheet` no existe hoy. Solo existe `findCell` (`:546`). La tarea dice «exportar sin cambiar su comportamiento»,
  pero en realidad hay que extraerla.
- *Analogía:* una lista de verificación que pide la firma «Juan» cuando el documento correcto se firma «Juan Pablo».
- *Por qué importa:* en `implement`, el developer aislado no puede cerrar la tarea sin cambiar la prueba o el código
  sin necesidad.

**M-2: CR-45 y Q-5 chocan si el libro real lleva logo.**

- CR-45 dice que un libro 25 heredado **nunca** sale como «no se pudo leer».
- Q-5 de la página G1 (aprobada) dice que un libro de cronograma con imagen sigue como «no se pudo leer», y T355 lo
  afirma en su done-check.
- Con libros sin logo no hay conflicto. Si la plantilla real del libro 25 trae logo (P-1 sigue abierto; R1), CR-45
  falla con los libros reales aunque las pruebas pasen.
- *Analogía:* el portero tiene orden de dejar pasar a todos los de la lista, y también de parar a quien lleve
  mochila. Si todos los de la lista llevan mochila, una de las dos órdenes se incumple.

**M-3: cinco tareas usan contratos de otras tareas sin bloque *Interfaces*.**

| Tarea | Qué usa sin bloque *Interfaces* |
|---|---|
| T338 | `ProjectView.computed.vigentes` y el aviso de borrador antiguo (D-6) |
| T352 | `Vigentes` y `CopyComputed` |
| T354 | `Client.scheduleImport.*`, `import.status.source`, DTO `ScheduleImportPreview` |
| T355 | `FileInfo.kind`, que hoy figura como *Produces* de T356 aunque lo crea T355 |
| T359 | `FileInfo.kind` |

- Los contratos existen en §3.2–§3.3 y en las *Interfaces* de T324, T328 y T356, pero estas tareas no los copian.
- *Analogía:* un electricista que llega a una obra solo con su hoja de tarea y sin el plano de enchufes del vecino.
- *Por qué importa:* las tareas se reparten a developers aislados. Lo que no está en su fila, no lo ven.

## 4. Correcciones

### 4.1 Aplicadas el 2026-12-07 por orden del responsable (solo plan y tareas)

| Hallazgo | Qué se cambió en el plan |
|---|---|
| M-1 | T308: done-check `grep -nE "export (async )?function (precheck\|findSheet\|readMeta)" src/modules/pmo/portfolio/*.ts` (tres líneas). El texto dice que `precheck` y `readMeta` se exportan, que `findSheet` se **extrae** porque hoy no existe, y que `tolerantKey` ya se exporta. |
| M-3 | Bloques *Interfaces* en T338, T352, T354, T355 y T359, con firmas copiadas de §3.1–§3.3 y de T324, T328 y T308. `FileInfo.kind` pasa a *Produces* de T355; T356 ya no lo produce. |
| L-1 | §6: 65 tareas (T301 a T365), con el porqué de la diferencia frente a 45–55. |
| L-2 | §7: D-1 a D-12 redactadas como decisiones aprobadas, sin «propuesta» ni «Recomiendo». |
| L-5 | Tarea nueva **T365** (bloque G, tier 1 por `rsc`): `e2e/arranque.e2e.ts` con la base de `fixtures/base-v2/` comprueba ≤ 5 s, la migración a v3 y el respaldo. Traza a CR-18. T364 depende de ella. Tabla de cobertura y *Forecast* actualizados. |
| M-2 | Sin cambio de diseño: anotado como **R12** en §7, a decidir antes del bloque F con el libro 25 real (P-1). |

### 4.2 Recomendaciones de la primera corrida

- **`tasks`:**
  - **M-1:** en T308, cambiar el done-check a
    `grep -nE "export (async )?function (precheck|findSheet|readMeta)" src/modules/pmo/portfolio/*.ts` (tres
    resultados), y decir «extraer `findSheet`» en lugar de «exportar».
  - **M-3:** añadir bloques *Interfaces* (*Consumes*) a T338, T352, T354, T355 y T359, copiando las firmas de §3.2,
    §3.3 y de T324, T328 y T356. Mover `FileInfo.kind` a *Produces* de T355.
  - **L-5:** una línea de tiempo de arranque en el done-check de T319 o en T363.
- **`plan` (texto, sin cambio de diseño):** L-1 (cifra de §6) y L-2 (restos de «propuesta» en §7).
- **`clarify`, decisión del responsable (M-2):**
  - Opción 1: aceptar Q-5 tal cual, que puede llevar a un CR-45 incumplido si el libro real trae logo.
  - Opción 2: decidir, cuando llegue el libro real (P-1), si el Tablero reconoce el libro de cronograma por el nombre
    de la hoja aunque no pase los topes. Es la alternativa que ya ofrece Q-5.
  - No bloquea empezar: el bloque F va tarde en el orden.
- **Aceptar:** L-3, L-4, L-6 y L-7.

## 5. Nueva comprobación tras las correcciones

Se volvió a correr, sobre el plan corregido, el chequeo mecánico de las tablas de *Tasks*:

- **65 tareas**, T301 a T365.
- Todos los criterios, CR-01 a CR-50, tienen al menos una tarea.
- Toda tarea traza al menos a un CR.
- Ninguna dependencia apunta a una tarea que no existe.
- El grafo de *Depends-on* no tiene ciclos.

No se volvió a correr el análisis completo. Los cambios no tocan la spec, la constitución ni el diseño §2–§5, así que
no generan contradicciones nuevas.

## 6. Siguiente paso

Con el gate en PASA, `implement` puede empezar por el bloque A (T301 a T308, en paralelo donde se marca). M-2 (R12) se
decide antes del bloque F, con el libro real.
