---
type: analysis
title: Análisis de coherencia — pmo-importacion (segunda corrida)
description: Relectura cruzada de constitución v2.1.0, spec enmendada, plan enmendado y 39 tareas (T201 a T239) de la importación de libros PULSE, contrastada con el código. Los 2 HIGH y los 9 MEDIUM anteriores quedan resueltos; veredicto PASA con 2 MEDIUM nuevos y 13 LOW.
tags: [sdd, analysis, pmo, importacion]
timestamp: 2026-12-06T23:30:00Z
topic: sdd
slug: pmo-importacion
---

# Análisis de coherencia — `pmo-importacion` (segunda corrida)

> Lee: [constitución v2.1.0](../constitution.md) · [spec](../specs/pmo-importacion.md) · [plan con tareas T201–T239](../plans/pmo-importacion.md) ·
> [decisiones](../decisions.md). Contrastado con `src/main/api.ts`, `src/shared/ipc/channels.ts`, `src/modules/pmo/main/{ids,repository,service,publisher}.ts`,
> `src/modules/pmo/domain/control-points.ts`, `src/modules/pmo/model.ts`, `src/modules/pmo/portfolio/`, `e2e/`. Solo informa: no se editó
> ningún artefacto ni código. Sustituye al informe de la primera corrida (BLOQUEADO, 2 HIGH, 9 MEDIUM, 17 LOW).
> Registro: el harness no tiene perfil (`02-DOCS/wiki/harness/user-profile.md` no existe); se usa el registro técnico de la corrida anterior,
> con una analogía en cada MEDIUM.

**GATE: PASA** — 0 CRITICAL, 0 HIGH, 2 MEDIUM, 13 LOW.

Los dos HIGH (H-1 dueño del contador de revisión, H-2 vida de la ranura) y los nueve MEDIUM (M1–M9) quedan resueltos sin contradicciones
nuevas de peso. La operación nueva `import.status` (23 → 27) está contada igual en todos los sitios. Quedan dos MEDIUM: quién implementa
el `readBook` real (la guarda de archivo hostil), y que la enmienda (con la operación nueva) aún espera la aprobación del responsable mientras
el plan dice `status: approved`. Se pueden resolver o aceptar a conciencia antes de `implement`.

## 1. Verificación de lo pedido

### 1.1 H-1 y H-2 (antes HIGH): resueltos

| Hallazgo | Dónde quedó resuelto | Comprobación contra el código | Resultado |
|---|---|---|---|
| H-1 contador de revisión con tres dueños | §0.3, §3.1 «Revisión de datos», §3.4 (`revision(): number` en `ImportServiceDeps`), T217 (fuente), T221 («aquí no se crea ningún contador»), T226 (`let dataRevision` y el incremento en `handle`), R9 | `handle` es el único punto por el que pasan todas las operaciones (`api.ts:601-618`); `return await handlers[operation](…)` está en `api.ts:613` y la rama de `recovery.rebuild` en `api.ts:610`, como cita el plan. Hoy no hay contador: T226 lo crea. | resuelto |
| H-2 ranura borrada al primer `apply` | §3.1 «VIDA DE LA RANURA», §4.4, T216 (`get` no consume, `clear()` solo si se aplicó algo), T218 (secuencia de tres llamadas con el mismo token), T219, T226, T234 | Ningún rastro de «se borra al aplicar» (`grep`). La regla «`import.apply` solo sube la revisión si `applied` no está vacío» es la que permite la segunda llamada sin `PreviewStale`. | resuelto |

### 1.2 Los 9 MEDIUM anteriores: resueltos

| # | Resolución | Resultado |
|---|---|---|
| M1 spec obsoleta | Spec *Behaviour* reescrita (PC campo a campo, beneficios por nombre, sin ID al completar, aprobador sugerido) y *Revisions* (enmienda con 8 puntos, sin tocar AC) | resuelto |
| M2 dónde se aplica el aprobador | Plan §1 y §4.2 «Dónde se aplica»: en `empty`/`keys`/`planImport`, **no** en `readWorkbook`; T204 exige que el lector lo devuelva tal cual | resuelto |
| M3 « + Comité Directivo» | `suggestedApproversFor(n)` derivada de `APPROVERS` y del sufijo (T203). Comprobado en `control-points.ts:56-84, 108-109`: para PC3 da `Patrocinador`, `Comité Directivo`, `Patrocinador + Comité Directivo`, lo que fija el done-check de T203 | resuelto |
| M4 fixtures reales | Spec *How it proves it* enmendada: libros sintéticos + `fixtures/excel-exportado-v1/` + prueba manual (T237); decisión en `decisions.md` | resuelto |
| M5 accesor de IDs de carpeta | T239 nueva (`folderIds()` y `nextFreeId`), §3.3; ver 1.3 | resuelto |
| M6 carriers | §0.1 y §0.2 copiados literales; bloques *Interfaces* añadidos en T208, T212, T213, T218, T220, T222, T223, T231–T235 | resuelto (restos en L-5) |
| M7 deshacer y salir de la pantalla | Spec líneas 76-77, 149-152, 208-210; plan §4 y §4.1 paso 5; `import.status`; T230 y T234 con done-check de desmontar y volver a montar | resuelto |
| M8 `branch:` | Spec frontmatter `branch: spec-pmo-proyecto`; `spec gate` PASS registrado | resuelto (matiz en L-12) |
| M9 comparador «igual» | §5 `sameProjectData`: siete secciones, ignora `createdAt`, `updatedAt`, `lastPublishedAt`, `paramsSnapshot`, `lastLevel`, `publicationStatus` (coincide con `model.ts:116-125`) y `id` solo con `newId`; deshacer sin diferencias; round-trip solo (a)–(c) | resuelto |

LOW anteriores: L-12 a L-26 resueltos (con un defecto nuevo en el done-check de L-12, ver L-1); L-10 y L-11 van a G1 listados en T201
(aceptado, no se cuentan de nuevo); L-21 aceptado y documentado.

### 1.3 `import.status` y el conteo de operaciones: coherente

`channels.ts` tiene hoy 23 operaciones. Con las 4 nuevas son **27**.

| Sitio | Qué dice | Tarea que lo cambia | Resultado |
|---|---|---|---|
| Plan §0.3 | «de 23 a 27» con las cuatro nombradas | — | coherente |
| Plan §3.1 | «4 nuevas; total 27», esquemas de las cuatro, «cubre las 27 operaciones» | — | coherente |
| Plan §3.5 | `OPERATIONS` +4 y `DATA_CHANGING_OPERATIONS`; «cubre las 27» | — | coherente |
| Plan §6 y título del bloque D | «23 → 27» | — | coherente |
| Plan §7 (historia) | «23 → 26, y una cuarta… 23 → 27» | — | coherente (historia) |
| `src/main/api.test.ts:171-172` | título «cubre las 23 operaciones» y `Object.keys(BAD)` = `OPERATIONS` | **T225** (única que lo edita) | coherente: la comprobación de la línea 172 obliga a tener las 27 claves en `BAD` |
| `e2e/seguridad.e2e.ts:67` | `toHaveLength(23)` | **T227** (23 → 27) | coherente; las líneas 68-69 derivan funciones y grupos de `OPERATIONS`, así que el grupo `import` entra solo |
| `portfolio-prefs.ts:5` | comentario «el plan fija 23 operaciones» | **T227** | coherente |
| `src/preload/api.test.ts`, `main.ts:54`, `api.ts:201` | recorren `OPERATIONS` y no cuentan | — | sin cambio necesario |
| `grep` de T227 | `23 operaciones\|toHaveLength(23)\|plan fija 23` | — | atrapa los tres sitios; tras T225 el de `api.test.ts` ya no está |
| `decisions.md:371, 381` | «total 26», «23 → 26», «38 tareas» | — | historia del registro, que solo se agrega; las entradas nuevas (`decisions.md:390, 398`) dicen 27 y 39 (L-9) |

**`DATA_CHANGING_OPERATIONS`:** la misma lista de 7 en §3.1 y en las *Interfaces* de T225: `projects.create`, `projects.update`,
`projects.reassignId`, `recovery.apply`, `recovery.rebuild`, `import.apply`, `import.undo`. Comparada con las 23 de hoy: las que escriben
datos de proyectos están todas. Quedan fuera a propósito y con su razón: `params.save`, `drafts.*`, `setup.*` (`chooseTeamFolder` solo llama a
`retryPending`, que publica), `export.*` y las lecturas; `import.inspect` e `import.status` tampoco la suben. T226 prueba que esas no la suben.
La exporta `channels.ts` (sin dependencias, compatible con el preload en sandbox) y `handle` y la prueba usan la misma lista.

### 1.4 T239 (`ids.ts`) y sus dependencias: coherente

- **Contra el código:** `publishedIds` es privada (`ids.ts:51`), `readCopies` es inyectable (`IdServiceDeps`, `ids.ts:41-45`), `IdResult` y
  `NoIdsLeft`/`NoTeamFolder` ya existen (`ids.ts:28-30`). `proposeId()` hoy hace `max(0, …carpeta ∪ app) + 1` con tope 999 (`ids.ts:78-84`):
  `nextFreeId(carpeta ∪ app)` da el mismo resultado, así que «las pruebas de `proposeId` no cambian» es cierto. El contador de llamadas
  a `readCopies` del done-check se puede hacer con el `readCopies` inyectado.
- **Dependencias:** T239 no depende de nada (`—`, `[P]`), cabe en el bloque A sin esperar a G1. La esperan T208 (✓ en *Depends-on*), T210 (✓),
  T217 (✓); T219 y T226 la tienen por transitividad (T218 → T217; T221 → … → T217). T224 mide cobertura en `ids.ts`. Cobertura AC3 y AC8
  la nombran.
- **Cableado:** hoy `ids` es local de `wire(db)` (`api.ts:286-292`) y `Ready` no lo guarda (`api.ts:234-239`). Como T226 crea `ImportService`
  dentro de `wire`, tiene acceso a `ids`; no hace falta tocar `Ready` para eso (sí para guardar el servicio, que T226 dice).
- **Detalle menor:** `nextFreeId` cuenta también los IDs del libro; ver L-7.

### 1.5 La regla `revisionAfter = revision() + 1` contra `api.ts`: correcta

- `handle` hace `await handlers[operation](…)` (`api.ts:613`). T226 lo cambia a «guardar el resultado, incrementar si `ok` y está en la lista
  (y con `applied` no vacío si es `import.apply`), devolver». El incremento ocurre en la continuación del `await`: una microtarea tras el
  retorno del manejador.
- `apply` y `undo` son síncronos de punta a punta: `refresh` es síncrono (`service.ts:112-123`), `publish`/`unpublish` también
  (`publisher.ts:28-31`), `readPublishedIds` (que usa `folderIds`) es síncrono como lo exige el `isAvailable` actual, y SQLite es
  `node:sqlite` síncrono. Por eso, entre que el servicio calcula `revisionAfter = N + 1` y `handle` sube a `N + 1`, solo corren microtareas
  nacidas en la misma tarea; ninguna otra invocación IPC (tarea nueva) se cuela. Un `inspect` en vuelo podría reanudar, pero no toca la
  revisión ni el `UndoRecord`.
- Casos de borde revisados: `undo` correcto sube la revisión y borra el registro (`status` → `null`); `UndoStale` y `CannotUnpublish` son
  errores y no suben; `apply` con `applied` vacío no sube y conserva el `UndoRecord` anterior, que sigue vigente. Un `Unexpected` lanzado
  **después** del commit dentro de `apply` no subiría la revisión (L-14).
- El texto del plan casa con el código salvo un matiz de `recovery.rebuild` (L-2).

### 1.6 Conteo de tareas y forecast: coherente

- Tareas: T201–T239 = **39** (T239 añadida sin renumerar). §6 y el forecast dicen 39.
- Riesgo: tier 2 = 1 (T216); tier 1 = 33 (T203, T204, T239, T205–T212, T213–T215, T217–T224, T225–T227, T228, T230–T235, T236); tier 0 = 4
  (T201, T202, T229, T237); T238 sin tier. 1 + 33 + 4 + 1 = 39. Coincide con el forecast.
- Líneas: A 550 + B 1.200 + C 1.750 + D 500 + E 1.150 + F 450 = 5.600, dentro del rango 3.900–5.700. Entrega por bloques con T239 en A: coherente
  con §6.

## 2. Constitución (análisis 1)

Sin violación ni enmienda necesaria. Lo que cambió desde la primera corrida:

| Principio | Lectura | Resultado |
|---|---|---|
| 3b | La spec ya cita la página del formato de lectura como los «formatos heredados» que admite (L-22 resuelto). | compatible |
| 4c, 24 | La regla del aprobador vive en la importación; el lector y `formato-lectura-portafolio.md` (T126) no cambian. | compatible |
| 16 | Una operación más (`import.status`), de solo lectura, sin argumentos (`z.tuple([])`), sin rutas ni contenido del libro. La API sigue siendo mínima: la operación responde una necesidad de la spec (ofrecer deshacer al volver). | compatible |
| 17 | La guarda `.xlsx` + `stat` antes de leer bytes sigue en el plan, pero sin dueño claro de la implementación real (N-M1). | compatible con reserva |
| 18 | Sin dependencias nuevas. | compatible |
| 23 | Las enmiendas están en `decisions.md:386-398`. | compatible |

## 3. Mapa de cobertura (reconstruido desde la spec enmendada)

| REQ | Requisito (corto) | Plan | Tareas | Estado |
|---|---|---|---|---|
| AC1 | Libro original, crear dos | §3.1, §4.1, §5 | T210, T214, T217–T219, T231, T233, T234, T236, T237 | covered |
| AC2 | Exportado = original | §5 comparador y round-trip, R5 | T203, T223, T236 | covered |
| AC3 | ID existente → conflicto elegible | §3.2 (tabla de `choices`) | T208, T210, T218, T219, T231, T233, T234, T239 | covered |
| AC4 | Solo se llenan vacíos | §4.2, §5 propiedad en dos capas | T201, T202, T206, T208–T212, T222, T232 | covered |
| AC5 | H-01 distinto, H-02 nuevo | §4.3 | T206, T208, T210, T211, T218, T222, T232 | covered |
| AC6 | Vista previa sin escritura | §3.1 inspect, §0.3 | T216, T217, T225, T226, T236 | covered |
| AC7 | Deshacer, el Tablero lo refleja | §3.1 undo/status, §4.4, §5 | T220, T221, T226, T230, T234, T236 | covered |
| AC8 | ID ocupado por copia ajena | §3.2, §3.3 `folderIds` | T208, T210, T217–T219, T231, T239 | covered |
| AC9 | Copia publicada tras deshacer | §4.4 | T215, T220, T221 | covered |
| AC10 | Pesos o rangos distintos | §4.3, `weightsSource` | T203, T207, T208, T210, T217, T222, T232 | covered |
| AC11 | `.xlsm`, `.xls`, ilegible, grande | §3.1, R4 | T204, T207, T217, T225, T226, T230 | covered, pero ver N-M1 |
| AC12 | Buenos e inválido | §3.1 apply y ranura | T208–T210, T213, T214, T218, T219, T226, T231, T234 | covered |
| AC13 | Copia válida y cifras del Tablero | §5 | T215, T218, T219, T223 | covered |
| AC14 | Teclado, glifo, foco | §5 | T228, T230–T235 | covered |
| AC15 | Sin internet | §5 e2e | T236, T237 | covered |
| EDGE-1…5, EP-1 | Casos borde y camino de error | §3.1, §4.2–§4.4 | ver tabla de cobertura del plan | covered |
| SPEC-PROOF | Sintéticos + exportado de `fixtures/` + prueba manual | §5 | T204, T223, T237 | covered (antes GAP) |
| SPEC-UNDO | Deshacer hasta otro cambio o cierre; salir no lo pierde | §3.1 `import.status`, §4 | T220, T221, T226, T230, T234 | covered (antes AMBIGUOUS) |
| C-3b…24 | Constitución | §0 | ver §2 | covered |

**DRIFT:** ninguno. `import.status` traza a SPEC-UNDO y AC7; T239 a AC3/AC8 y R7; las cinco precisiones ya están en la spec.

## 4. Hallazgos

| # | Severidad | Tipo | Artefacto A (ubicación) | Artefacto B (ubicación) | Conflicto | Resolver en |
|---|---|---|---|---|---|---|
| N-M1 | MEDIUM | AMBIGUOUS / GAP (carrier) | Plan §3.4: `readBook(path)` es una dependencia **inyectada** («extensión y `stat` antes de leer bytes») | Plan §3.1 y T217: es `inspect` quien «comprueba extensión `.xlsx` y `stat` ≤ 10 MB antes de leer bytes»; T226 (fila e *Interfaces*) cablea `revision`, el cuadro y el servicio, pero no nombra `readBook`; T218 lista dependencias reales sin `readBook` | No se dice dónde vive la implementación real de `readBook` (`fs.stat` + lectura) ni qué tarea la prueba contra disco. Si T217 prueba con un `readBook` falso, la guarda de archivo hostil (principio 17, AC11) puede quedar sin prueba real o duplicarse entre servicio y dependencia. *Analogía:* el plano dice que la puerta tiene cerradura, pero ninguna cuadrilla tiene asignado instalarla. | `tasks`: fijar el archivo (p. ej. `import/read-book.ts`) y la tarea dueña (T217 o T226) con un done-check sobre archivo real (`.xlsm`, 11 MB, inexistente) |
| N-M2 | MEDIUM | CONTRADICTION (estado del artefacto) | Plan frontmatter `status: approved` y cabecera «aprobado por el responsable el 2026-12-06» | Plan *Revisiones* (línea 1012): «pendiente de que el responsable la revise»; `decisions.md:390`: «*A confirmar por el responsable:* la operación nueva» (`import.status`) | La enmienda cambia el contrato IPC (27 operaciones), añade T239 y reescribe reglas de `apply`/`undo`, pero el plan sigue marcado como aprobado. Un implementador no sabe si `import.status` es firme. *Analogía:* el plano lleva el sello de «aprobado» de la versión anterior pegado sobre la nueva. | responsable: aprobar la enmienda (o pedir cambios) y dejar la fecha en el plan antes de `implement` |
| L-1 | LOW | AMBIGUOUS (done-check) | T203 done-check: «`grep -rn "rangesSource:" src` y `grep -rn "weightsSource" src` dan los mismos archivos, salvo el modelo» | `read-workbook.test.ts` y `normalize.test.ts` tendrán `weightsSource` (pruebas nuevas de T203) pero no tienen `rangesSource:` | El done-check tal como está escrito no se puede cumplir. | `tasks` |
| L-2 | LOW | PREMISE | Plan §3.1 y §3.4: un `recovery.rebuild` «que abre otra base crea otro `ImportService` vacío»; T226 lo prueba | `api.ts:610`: `rebuild()` solo corre si `ready === null` (base que no abrió); con base sana responde `DatabaseOk` | Antes del rebuild no había `ImportService`: la prueba de T226 pasa sin probar nada. Inofensivo. | `plan` (redacción) |
| L-3 | LOW | AMBIGUOUS | Plan §3.4: `ImportOutcome.message` lleva el motivo en español del lector para `Unreadable` | `fromService` (`api.ts:346-352`) descarta `message` y usa `MESSAGES[code]` | Si T226 reutiliza `fromService`, se pierde el motivo concreto del lector (AC11 se sigue cumpliendo con el genérico). | `tasks` (T226) |
| L-4 | LOW | DUPLICATION | T207: `reasons` trae los textos de `NotXlsx`, `FileTooBig`, `Unreadable`, `NoProjects`, `TargetNotInBook`, `UndoStale`, `NothingToUndo`, `CannotUnpublish` | Plan §3.4: «el resto usa `MESSAGES` de `api.ts`»; T225 añade los códigos a `MESSAGES`; T234 cita «T207/T225» | Dos fuentes para el mismo texto de error. | `plan` (una fuente) |
| L-5 | LOW | AMBIGUOUS (carrier) | Tareas sin *Interfaces* que producen algo que otra consume: T204 (nombres de los libros nuevos de `buildWorkbook`, los usa T208), T207 (`formatValue`, lo usan T210 y T232), T227 (API de la cola `openFile` del harness, la usa T236) | Plan §0.3: «una tarea ve solo su bloque de *Interfaces* y esta sección» | Restos de M6. Riesgo bajo: los consumidores pueden leer el archivo producido. | `tasks` |
| L-6 | LOW | AMBIGUOUS | Firmas del plan y de T205/T216/T225 usan `ProjectId` | No hay tipo `ProjectId` en `src/` (`grep`); T205 no lo define | El implementador lo inventa o usa `string`. | `tasks` (T205) |
| L-7 | LOW | AMBIGUOUS | §3.2: `proposedId` = máximo de carpeta ∪ app ∪ **libro** + 1 | Spec, *área no formulable*: rangos de ID por persona del libro antiguo | Un libro con IDs altos (p. ej. P-9xx) agota el espacio y deja `invalid` «sin IDs libres», o salta números. | G1 (aceptar o documentar) |
| L-8 | LOW | AMBIGUOUS | Plan §3.1: borradores no suben la revisión | Spec: deshacer «mientras no haga otro cambio de datos» | Un borrador guardado sobre la sección importada sobrevive al deshacer; al guardarlo luego, reintroduce lo importado. Consistente con la regla, pero sorprendente. | G1 (confirmar) |
| L-9 | LOW | DUPLICATION | `decisions.md:371, 381, 383`: «total 26», «38 tareas», «la spec aún no tiene `branch:`» | `decisions.md:390-398`: 27, 39, `branch:` puesto | Historia de un registro que solo se agrega. Ninguna acción; anotado para quien lea solo la entrada vieja. | ninguna |
| L-10 | LOW | CONTRADICTION (redacción) | Spec *What the user can do*: elegir el archivo «no depende de la carpeta del equipo» | Plan §3.1: modo crear exige carpeta (`NoTeamFolder`) | La frase se refiere a de dónde sale el archivo; el ID sí necesita la carpeta (misma regla que «Nuevo proyecto», que la spec cita). | `clarify` (palabra) o aceptar |
| L-11 | LOW | AMBIGUOUS | Plan cabecera (línea 17): «No trae código ni lista de tareas»; §2 diagrama | El plan sí trae la sección Tasks; el diagrama no muestra `import.status` | Cosmético. | `plan` |
| L-12 | LOW | AMBIGUOUS | Plan Tasks, riesgo (línea 781): «`spec gate` pasa (PASS)» | `decisions.md:392`: el gate «no comprobó si hay dos specs en la misma rama: no repository to ask» | La salvedad no está en el plan. Importa antes de push o PR, no antes de escribir T216. | `plan` (copiar la salvedad) |
| L-14 | LOW | AMBIGUOUS | §3.1: `handle` sube la revisión solo con respuesta `ok` | Una excepción tras el commit dentro de `apply` se convierte en `Unexpected` (`api.ts:614-616`) | Datos escritos sin subir la revisión y `UndoRecord` con `revisionAfter = N + 1` que no se alcanza: deshacer daría `UndoStale`. El recálculo con el estado actual impide una doble escritura con el mismo token. Solo ante un fallo inesperado. | `plan` (una línea) o aceptar |

Conteo: CRITICAL 0 · HIGH 0 · MEDIUM 2 (N-M1, N-M2) · LOW 13 (L-1 a L-12 y L-14; L-13 no se usa para no chocar con la numeración anterior).
L-10 y L-11 del informe anterior siguen listados en T201 para G1 y no se cuentan otra vez.

## 5. Carrier completeness (isolated-implementer)

- **§0:** presente, con §0.1 y §0.2 literales y §0.3 propia (27 operaciones, regla del contador, «ningún `await` en `apply`/`undo`»).
- **Interfaces:** presentes en 30 de 39 tareas. Faltan en T204, T207 y T227, que producen algo consumido (L-5). T202, T228, T229, T236–T238
  no las necesitan (puertas, boceto, e2e y cierre). Firmas de §3 y de las *Interfaces* (T205, T216, T217/T219/T221, T225, T226) coinciden
  palabra por palabra; `ImportStatus` está en T205 y en §3.1.
- **Seguridad:** revisión explícita en T216, T217, T219, T225, T226; datos en T214 y T221; la regla del contador la revisa T226.

## 6. Enrutamiento recomendado

| Fase | Hallazgos |
|---|---|
| responsable | N-M2 (aprobar la enmienda e `import.status`) |
| `tasks` | N-M1 (dueño de `readBook`), L-1, L-3, L-5, L-6 |
| `plan` | L-2, L-4, L-11, L-12, L-14 |
| `clarify` | L-10 (o aceptar) |
| G1 (página) | L-7, L-8, y las anteriores L-10/L-11 ya listadas en T201 |

El gate queda **abierto**: no hay CRITICAL ni HIGH. Lo recomendable antes de `implement`: que el responsable apruebe la enmienda (N-M2) y
que una línea en T217 o T226 asigne `readBook` (N-M1). El resto se puede aceptar a conciencia o resolverse en la tarea que lo toca.

## 7. Lo que no se pudo verificar

- No se corrieron `npx @ericrisco/rsc risk`, `rsc spec gate`, pruebas, `tsc`, `eslint` ni e2e. Los tiers y el PASS del `spec gate` son los que
  declaran el plan y `decisions.md`. Las afirmaciones sobre el código salen de leer archivos y de `grep`.
- Que `export/sheets.ts:156` escriba el aprobador sugerido solo cuando no hay uno capturado: no se releyó (premisa de la corrida anterior).
- La página `pmo/importacion-excel.md` (T201) aún no existe; L-7, L-8 y las anteriores L-10 y L-11 dependen de ella.
- Ningún libro original con datos reales en el repositorio: el comportamiento real queda para la prueba manual de T237.
