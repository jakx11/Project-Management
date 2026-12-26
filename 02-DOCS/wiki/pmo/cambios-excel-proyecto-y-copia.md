---
type: reference
title: Cambios por el cronograma al Excel del proyecto, la copia publicada, la lectura del portafolio y la recuperación
description: Qué cambia, sección por sección, en el Excel exportado del proyecto (hoja Hitos y columna «% avance del cronograma» con valores vigentes y origen), en la copia publicada (versión de esquema 2 con el cronograma y los valores de referencia), en la lectura del Tablero (reconoce el «Libro de cronograma»), en la importación del libro de portafolio y en «Recuperar mis proyectos»; con tablas antes/después y el efecto en cada lector (spec pmo-cronograma, principio 24 (c), puerta G1). No edita las páginas existentes: la fusión se hace al implementar.
tags: [pmo, cronograma, excel, copia-publicada, portafolio, recuperacion]
timestamp: 2026-12-07T18:00:00Z
status: approved
---

# Cambios por el cronograma: Excel del proyecto, copia publicada, Tablero y recuperación

**Estado:** `draft — borrador G1, pendiente de aprobación del responsable`. Ninguna migración ni cambio de formato
empieza antes de que el responsable apruebe esta página por escrito (principio 24 (c)).

**Qué es esta página.** La spec [pmo-cronograma](../sdd/specs/pmo-cronograma.md) cambia de dónde salen los **hitos**
y el **% de avance** de un proyecto: con cronograma se calculan de él; sin cronograma valen los capturados a mano,
que pasan a ser **valores de referencia** (decisión del responsable del 2026-12-07). Esta página describe **el
cambio y su efecto** sobre los formatos ya aprobados. **No edita** esas páginas: al implementar, cada cambio se
fusiona en su página con su propia revisión.

| Página o fuente afectada | Sección de esta página |
|---|---|
| [formato-excel-pulse](formato-excel-pulse.md) (Excel del proyecto, v1) | §1 |
| Copia publicada v1 (no tiene página en `pmo/`: la definen el plan [pmo-proyecto](../sdd/plans/pmo-proyecto.md) §3.3 y `src/modules/pmo/main/published-copy.ts`) | §2 |
| «Recuperar mis proyectos» (spec `pmo-proyecto` CA-18; `src/modules/pmo/main/recovery.ts`) | §3 |
| [formato-lectura-portafolio](formato-lectura-portafolio.md) (lector del Tablero) | §4 |
| [importacion-excel](importacion-excel.md) (importación del libro de portafolio) | §5 |

**Términos** (los de la spec):
- **Vigente:** el valor que cuenta. Con al menos una tarea, los hitos vigentes son las tareas con Hito = Sí y el %
  vigente es el avance global. Sin tareas, son los de referencia.
- **Referencia (capturado a mano):** los hitos (`milestones[]`) y el % (`general.scheduleProgressPct`) capturados
  antes de esta spec. Nunca se borran ni se mezclan con los calculados; con cronograma no cuentan.
- **Correspondencia de estados** (spec, CR-15): tarea Completada → hito Completado; Atrasada → Atención; En riesgo →
  En riesgo; En curso y No iniciada → Saludable.

Nombres de campos **conceptuales y provisionales** (sin SQL); el plan fija los definitivos.

## 1. Excel exportado del proyecto (`formato-excel-pulse.md`, v1 → v2)

### 1.1 Cambios por sección

| Sección de [formato-excel-pulse](formato-excel-pulse.md) | Antes (v1) | Después (v2) |
|---|---|---|
| *Reglas generales*, «Columnas nuevas» | Patrocinador, Ubicación, Lista de complejidad tecnológica, Ancla afectada | se suman «Origen del % de avance» (Proyectos) y «Origen» (Hitos), al final de su hoja |
| *2. Proyectos*, columna 12 «% avance del cronograma» | `general.scheduleProgressPct` (captura) | **valor vigente**: con cronograma, calculado: avance global (valor exacto, formato `0 %`); sin cronograma, `general.scheduleProgressPct` de referencia; vacío si no hay ninguno |
| *2. Proyectos*, columna 21 *(nueva)* | — | «Origen del % de avance»: «Del cronograma» · «Referencia (capturado a mano)» · vacío si el % está vacío |
| *5. Hitos*, filas | una por `milestones[]` | una por **hito vigente** (abajo) |
| *5. Hitos*, columna 9 *(nueva)* | — | «Origen»: «Del cronograma» o «Referencia (capturado a mano)» |
| *Hoja oculta `_meta`*, `schemaVersion` | `1` | `2` |
| *Anchos y tipo de columna*, Proyectos «% avance del cronograma» | ancho 12, **dato** | ancho 12, **calculada** (relleno y texto grises) |
| *Anchos…*, Hitos (columnas 3 a 8) | dato (Proyecto, calculada) | con cronograma: **calculada**; sin cronograma: dato, como hoy |
| *Anchos…*, columnas nuevas | — | «Origen del % de avance» 24, calculada; «Origen» 24, calculada *(propuesta)* |
| *Listas desplegables y validaciones*, fila Proyectos › % avance del cronograma | decimal 0-1, «Escribe un porcentaje entre 0% y 100%.» | **se quita** (spec: pierde la validación de captura) |
| *Listas desplegables…*, fila Hitos › Estado | lista `Listas!$K$4:$K$8` | con cronograma: **se quita** (es calculado) *(propuesta)*; sin cronograma: igual |
| *Títulos*, Hitos | subtítulo «Cronograma estructurado de todos los proyectos. Elige el ID del proyecto de la lista. Una fila por hito.» | con cronograma *(propuesta)*: «Hitos calculados del cronograma del proyecto (tareas con Hito = Sí). Para cambiarlos, edita el cronograma en la app.»; sin cronograma *(propuesta)*: «Hitos capturados a mano antes del cronograma (referencia). Una fila por hito.» |
| *Formato condicional*, Hitos › Estado | 5 reglas | **igual**: los estados calculados usan los mismos valores (un hito del cronograma nunca es «Crítico») |
| *Hoja Listas* | sin cambios | sin cambios |

El «origen» en el Excel lo pide la spec: los hitos y el % vigentes se ven «en el Excel exportado, con su origen
indicado» (*Qué resultado obtiene*). Las columnas nuevas van al final, así el Tablero y la importación, que leen por
nombre, no se mueven.

### 1.2 Hoja Hitos: origen de cada columna

| # | Columna | Con cronograma (calculado) | Sin cronograma (referencia, como v1) |
|---|---|---|---|
| 1 | ID proyecto | `id` | `id` |
| 2 | Proyecto | `general.name` | `general.name` |
| 3 | ID hito | `schedule.tasks[].id` (tarea hito) | `milestones[].milestoneId` |
| 4 | Hito | `schedule.tasks[].activity` | `milestones[].name` |
| 5 | Responsable | `schedule.tasks[].owner` | `milestones[].owner` |
| 6 | Fecha | `schedule.tasks[].plannedEnd` (fin planificado) | `milestones[].date` |
| 7 | Criterio de aceptación | `schedule.tasks[].acceptanceCriteria` (vacío si no se capturó; CR-29) | `milestones[].acceptanceCriteria` |
| 8 | Estado | calculado: estado de la tarea con la **fecha de corte del cronograma** (vacía = fecha de exportación) y la correspondencia de estados | `milestones[].status` |
| 9 | Origen *(nueva)* | «Del cronograma» | «Referencia (capturado a mano)» |

Con tareas pero **ninguna hito**, la hoja Hitos va **sin filas** (spec: el proyecto no tiene hitos vigentes); los de
referencia **no** salen, aunque existan (no cuentan). Orden de las filas con cronograma: por fin planificado y, a igual
fecha, por ID *(propuesta)*.

### 1.3 Efecto en quien lee este Excel

| Lector | Libro v1 (antes de esta spec) | Libro v2 |
|---|---|---|
| Tablero ([formato-lectura-portafolio](formato-lectura-portafolio.md)) | hitos y % como captura, como hoy | hitos y % **como vienen** (son los vigentes al exportar); «Origen» y «Origen del % de avance» se ignoran (columnas desconocidas, silencio). **Hace falta** aceptar `schemaVersion` 2 sin aviso (C-1) |
| «Importar desde Excel» ([importacion-excel](importacion-excel.md)) | hitos y % se importan como **referencia** y solo si el proyecto no tiene cronograma (§5) | **igual**: un hito calculado llega como hito de referencia, nunca como tarea (spec, ciclo exportar-importar; CR-31) |
| La propia app (fixtures, 8a) | ejemplo v1 en `fixtures/` y prueba que lo lee | ejemplo v2 en `fixtures/` y prueba que lo lee; se sigue leyendo el v1 (CR-47) |

## 2. Copia publicada (`pmo-proyecto/<ID>.json`, v1 → v2)

### 2.1 Forma antes y después

Antes (plan [pmo-proyecto](../sdd/plans/pmo-proyecto.md) §3.3, `published-copy.ts`):

```text
{ meta: { module: "pmo-proyecto", schemaVersion: 1, projectId, author, publishedAt, appVersion },
  paramsUsed, computed: { level, weightedScore, health, nextControlPoint },
  data: { general, classification, controlPoints[], milestones[], raid[], tests[], benefits[] } }
```

Después *(propuesta; el plan fija los nombres)*:

```text
{ meta: { module: "pmo-proyecto", schemaVersion: 2, projectId, author, publishedAt, appVersion },
  paramsUsed,
  computed: { level, weightedScore, health, nextControlPoint,
              scheduleProgressPct, progressSource, milestonesSource },     ← solo informativo, como hoy
  data: { general,               ← general.scheduleProgressPct = % de REFERENCIA (capturado a mano)
          classification, controlPoints[],
          milestones[],          ← hitos de REFERENCIA (capturados a mano), misma forma que v1
          raid[], tests[], benefits[],
          schedule: { cutoffDate, baseline: { version, date } | null,
                      tasks[], keyDates[] } } }                          ← nuevo
```

| Parte | Antes (v1) | Después (v2) |
|---|---|---|
| `meta.module` | `pmo-proyecto` | igual: el cronograma vive **dentro** del proyecto (spec, *Objetivos*), no es otra copia |
| `meta.schemaVersion` | `1` | `2` |
| `data.general.scheduleProgressPct` | % de avance capturado (captura viva) | % **de referencia**; la app ya no lo deja capturar; se conserva tal cual |
| `data.milestones[]` | hitos capturados | hitos **de referencia**; misma forma; se conservan tal cual |
| `data.schedule` | — | **nuevo**: `cutoffDate` (fecha o vacía), `baseline` (versión y fecha, o vacía), `tasks[]` (hasta 250, los campos de la tarea de [formato-libro-cronograma](formato-libro-cronograma.md) §4.1, más `baselineStart`/`baselineEnd`) y `keyDates[]` (hasta 12). Sin estados ni pesos: **lo calculado no se guarda** (spec: el estado lo calcula cada vista) |
| `computed` | 4 datos informativos | más `scheduleProgressPct` (vigente), `progressSource` y `milestonesSource` (`cronograma` o `referencia`). Siguen siendo **informativos**: ningún lector los toma como verdad ([formato-lectura-portafolio](formato-lectura-portafolio.md) §7) |
| Validación de esquema | la de v1 | la de v1 más: IDs de tarea únicos, fase 1 a 7, actividad no vacía, % 0 a 100, duración entera ≥ 0, a lo sumo 250 tareas y 12 fechas clave |
| Tamaño | tope 5 MB (`MAX_COPY_BYTES`) | igual: 250 tareas son del orden de 150 KB |

*Alternativa descartada en esta propuesta:* mover los valores de referencia a un bloque `data.reference`. Es más
explícito, pero obliga a reescribir la lectura de `milestones` y `general` en el Tablero, la recuperación y la
importación. Con la forma propuesta, un lector que no sabe del cronograma y lee una v2 vería lo de referencia como
vigente: por eso la versión sube a 2 y un lector viejo la rechaza (§2.3).

### 2.2 Cómo se publica

- **Cada guardado** del cronograma (tareas, fechas clave, fecha de corte, línea base) publica la copia del proyecto,
  igual que hoy cualquier sección (spec, *Reglas heredadas*; CR-28). Aplicar y deshacer una importación del
  cronograma también publican.
- Carpeta no disponible: el cronograma queda guardado en la app y el proyecto «Pendiente de publicar»; se publica al
  volver (CA-17 de `pmo-proyecto`).
- **Tareas, fechas clave y línea base** van en `data.schedule` tal como se guardaron. **Hitos y %**: los de
  referencia, en su sitio de siempre; los vigentes **no se publican como dato** (se recalculan al leer, §4.3), solo
  como `computed` informativo.

### 2.3 Cómo se leen las versiones

| Lector | Copia v1 | Copia v2 | Copia de versión desconocida |
|---|---|---|---|
| App nueva: Tablero | sin cronograma; hitos y % de **referencia**, cuentan como antes (CR-47) | cronograma + referencia; vigentes calculados (§4.3) | «no se pudo leer», texto aprobado de `REASONS` (sin cambio) |
| App nueva: recuperar (§3) | restaura el proyecto con hitos y % como referencia, sin cronograma | restaura proyecto, cronograma y referencia | se lista con su motivo, sin cambio |
| App nueva: IDs ocupados (`ids.ts`) | cuenta el ID | **debe** contar el ID (hoy solo acepta v1: C-2) | sigue ocupando el ID |
| **App vieja** (sin esta spec) | como hoy | **la rechaza** («versión desconocida»): el proyecto no sale en su Tablero y su ID no cuenta como ocupado | — |

**Consecuencia de despliegue** (pregunta Q-1): mientras convivan versiones de la app en el equipo, quien tenga la
vieja verá como ilegibles las copias v2 de los demás y podría proponer un ID ya ocupado. Conviene que los 7
miembros actualicen a la vez.

## 3. Recuperación («Recuperar mis proyectos», CA-18 de `pmo-proyecto`)

| Qué | Antes | Después |
|---|---|---|
| Origen | las copias v1 propias | las copias v1 **y** v2 propias |
| Copia v2 | — | restaura el proyecto, **el mismo cronograma** (tareas, fechas clave, fecha de corte, línea base) y **los mismos valores de referencia** (CR-28) |
| Copia v1 | restaura el proyecto con sus hitos y su % | restaura el proyecto; sus hitos y su % quedan **como referencia**; sin cronograma (igual que la migración de la base, CR-18) |
| Estados de tareas e hitos | — | no se restauran: se recalculan (no se guardan) |

**Migración de la base** (spec, *Migración*; CR-18): al abrir una base de la versión anterior, los hitos y el %
capturados quedan como referencia, intactos, sin crear ninguna tarea; salud, nivel y Tablero quedan igual. Un
borrador antiguo con cambios en hitos o % se conserva y esos cambios quedan como referencia (CA-16 de `pmo-proyecto`, enmendado).

## 4. Lectura del portafolio (`formato-lectura-portafolio.md`)

### 4.1 Reconocimiento del «Libro de cronograma»

**Criterio** *(propuesta; mismo criterio que [formato-libro-cronograma](formato-libro-cronograma.md) §1)*: un `.xlsx`
que **pasa los topes de seguridad** (§1 y §10.1 de la lectura: tamaño, partes, filas, hojas, cifrado) y que:
- **no** tiene hoja «Proyectos», **y**
- tiene una hoja «Cronograma» (clave tolerante) **o** una hoja `_meta` con `type` = `pmo-cronograma`.

Con eso basta: el Tablero **no lee** su contenido (no lo usa como proyecto). Un libro con «Proyectos» y también
«Cronograma» se lee como libro de portafolio, como hoy. Un libro que **no** pasa los topes sigue en «no se pudo
leer» con su motivo aprobado: un riesgo para la memoria no se oculta como «cronograma» (ver P-4 de
[formato-libro-cronograma](formato-libro-cronograma.md): un libro 25 con logo).

### 4.2 Cambios por sección

| Sección de [formato-lectura-portafolio](formato-lectura-portafolio.md) | Antes | Después |
|---|---|---|
| *1. Qué lee el Tablero*, tabla de orígenes | libro original, libro exportado, copia publicada | más **«Libro de cronograma»** (heredado o exportado): se reconoce, **no** aporta proyectos |
| *2. Hojas*, fila «Proyectos · Si falta» | rechazo «sin hoja Proyectos» | antes del rechazo se aplica §4.1; si es libro de cronograma, no hay rechazo |
| *4.1 Proyectos*, «% avance del cronograma» | captura | sin cambio de lectura: en un libro v2 trae el vigente al exportar; en un original, la captura (spec, enmienda `pmo-portafolio`) |
| *4.4 Hitos* | captura | sin cambio de lectura; la columna «Origen» se ignora |
| *5. `_meta`* | `type` ≠ `pmo-proyecto` o `schemaVersion` ≠ `1` → aviso «La hoja «_meta» no es de este formato…; se leyó igual.» | `pmo-proyecto` con versión **1 o 2** → sin aviso; `pmo-cronograma` → libro de cronograma (§4.1); otro tipo o versión → el aviso de siempre |
| *7. Lo que se recalcula* | nivel, salud, riesgo, beneficios, PC | más: **hitos y % vigentes** de una copia v2 con tareas, con el dominio del cronograma y la **fecha de corte del Tablero** (spec, enmienda `pmo-portafolio`; CR-14) |
| *8. `PortfolioProject`* | `general`, `milestones`… | más `schedule` (vacío para libros y copias v1); `milestones` y `general.scheduleProgressPct` del modelo son los **vigentes** con su origen (propuesta: el normalizador los deriva al leer; el estado del hito se calcula con el corte en cada recálculo) |
| *8. `FileInfo`* | `format: 'xlsx' \| 'json'` | más una marca de **libro de cronograma** (`kind: 'cronograma'`, propuesta), con `projectCount` 0 |
| *9. Repetidos* | — | sin cambio. Nota: si el mismo autor tiene copia v2 y un Excel exportado más reciente, gana el Excel, con hitos y % **del momento de exportar** (fotografía) |
| *10.1 No se pudo leer* | un libro de cronograma da «No es un libro PULSE: no tiene la hoja «Proyectos».» | ese motivo ya **no** sale para un libro de cronograma; sigue para cualquier otro libro sin «Proyectos» |
| *10.2 Avisos* | — | un libro de cronograma **no** da avisos (ni «autor no identificado») y no suma al contador de avisos de Datos *(propuesta)* |
| *11.1 Diferencias* | 12 filas | más: «Libro exportado v2: columnas Origen y Origen del % de avance al final; `_meta` versión 2» |
| *12. Casos de prueba* | 45 casos | más: libro 25 heredado y libro de cronograma exportado en la carpeta (CR-45); libro de proyecto v2 sin aviso de `_meta`; copia v2 con y sin tareas; copia v1 (CR-47); 200 copias con 250 tareas en ≤ 5 s (CR-46) |
| *13. No se pudo verificar*, «Libros de otras herramientas» | «no forma parte de esta página» | lo reemplaza §4.1 |

### 4.3 Hitos y % vigentes en el Tablero

| Origen del proyecto | Hitos que ve el Tablero | % de avance que usa |
|---|---|---|
| Copia v2 con al menos una tarea | tareas Hito = Sí; estado de la tarea con la **fecha de corte del Tablero** y la correspondencia de estados | avance global (no depende del corte) |
| Copia v2 sin tareas | `milestones[]` de referencia | `general.scheduleProgressPct` de referencia; vacío → señal «no calculada: falta el cronograma» |
| Copia v1 | `milestones[]` (referencia) | `general.scheduleProgressPct` (referencia) |
| Libro de portafolio original | hoja Hitos (captura, como hoy) | columna 12 (captura, como hoy) |
| Libro del proyecto exportado v1 o v2 | hoja Hitos, como viene | columna 12, como viene |

La salud, el nivel y los Puntos de Control se calculan como hoy; solo cambia de dónde salen hitos y % (spec,
*Reglas heredadas*). Rendimiento: 200 copias con 250 tareas cada una deben cargar en ≤ 5 s (CR-46, principio 22).

### 4.4 Texto en la pestaña Datos

Hoy la pestaña Datos lista cada archivo leído con las columnas Archivo, Formato, Autor, Última actualización,
Proyectos y Rango de ID (`src/modules/pmo/ui/portfolio/DataTab.tsx`). Un libro de cronograma *(propuesta)*:

| Columna | Antes | Después |
|---|---|---|
| (lugar) | lista de **archivos ilegibles**, con «No es un libro PULSE: no tiene la hoja «Proyectos».» | lista de **archivos leídos**; no cuenta como ilegible ni como aviso (CR-45) |
| Archivo | — | nombre del archivo y debajo, en texto secundario: **«Libro de cronograma: no se muestra en el Tablero.»** (texto de la spec) |
| Formato | «Libro Excel (.xlsx)» | **«Libro de cronograma (.xlsx)»** |
| Autor | — | `_meta` › `author` en el exportado; «Sin autor» en el heredado (sin aviso) |
| Última actualización | — | `_meta` › `generatedAt` o la fecha del archivo, como los demás |
| Proyectos | — | «—» |
| Rango de ID | — | «—» |

## 5. Importación del libro de portafolio (`importacion-excel.md`)

Enmienda de la spec a `pmo-importacion` (decisión del responsable del 2026-12-07). Cambia la regla de «vacío» de
`scheduleProgressPct` y de hitos.

| Sección de [importacion-excel](importacion-excel.md) | Antes | Después |
|---|---|---|
| *1. «Vacío» por campo*, fila `scheduleProgressPct` | se llena si la app lo tiene `null` | **solo** si el proyecto **no tiene cronograma**; llena el % **de referencia**. Con cronograma: no se importa |
| *1. «Vacío» por campo*, fila «Hitos… elemento entero» | se agrega por ID | **solo** si el proyecto no tiene cronograma; se agrega como hito **de referencia**. Con cronograma: no se importa |
| *2. Identidad*, fila Hitos (y H-01/H-02) | por `milestoneId` | igual, aplicado a los hitos de referencia y solo sin cronograma |
| *6. Avisos*, `dropped` | — | con cronograma, **reutilizando los textos aprobados** (`noticeDroppedSection`, `noticeDroppedItem`): «No se importó la sección Hitos: el proyecto tiene cronograma.» y «No se importó % avance del cronograma: el proyecto tiene cronograma.» (C-3) |
| *6. Errores*, nuevo código `ScheduleBook` | un libro de cronograma da «No se pudo leer el libro: No es un libro PULSE: no tiene la hoja «Proyectos».» | «Este es un libro de cronograma, no de proyectos. Impórtelo desde la pestaña Cronograma del proyecto con «Importar cronograma desde Excel».» *(propuesta; simétrico de `ProjectsBook` en [formato-libro-cronograma](formato-libro-cronograma.md) §8.1)* |
| *7. Casos borde*, EDGE-2 | mismo libro dos veces = nada | igual; con cronograma, los avisos de §5 salen cada vez sin cambiar el estado |
| Modo **crear** | hitos y % se importan | igual: un proyecto nuevo no tiene cronograma, así que entran como referencia (CR-31) |
| Columnas «Origen» y «Origen del % de avance» de un libro v2 | — | se ignoran: todo hito o % importado es de referencia |

El cronograma **no** viaja en el libro del proyecto: viaja en el libro del cronograma
([formato-excel-cronograma](formato-excel-cronograma.md)). El **deshacer es uno solo** para las dos importaciones
(spec, *Reglas heredadas*; CR-34).

## 6. Resumen de versiones

| Artefacto | Versión hoy | Versión nueva | Cómo se lee la anterior |
|---|---|---|---|
| Base local | la de `pmo-importacion` | +1, con migración probada (8a) | migra: hitos y % pasan a referencia, sin tareas (CR-18) |
| Copia publicada (`pmo-proyecto`) | 1 | **2** | v1: sin cronograma, hitos y % de referencia (CR-47) |
| Excel del proyecto (`_meta` `pmo-proyecto`) | 1 | **2** | v1: como hoy; en la importación, hitos y % de referencia |
| Excel del cronograma (`_meta` `pmo-cronograma`) | — | **1** (artefacto nuevo) | — |
| Libro 25 heredado | — | sin `_meta` (heredado, 3b v2.1.1) | [formato-libro-cronograma](formato-libro-cronograma.md) |

Cada versión nueva lleva ejemplo en `fixtures/` y prueba que lo lee (8a).

## Preguntas abiertas

| # | Quién | Pregunta |
|---|---|---|
| Q-1 | R | **Despliegue:** una app vieja rechaza las copias v2 (no ve esos proyectos y no cuenta sus IDs). ¿Se exige que los 7 actualicen a la vez, o se pide en el plan un periodo de convivencia (por ejemplo, publicar también una v1 sin cronograma)? Propuesta: actualizar a la vez; es más simple y el equipo es pequeño. |
| Q-2 | R | **Forma de la copia v2:** valores de referencia en su sitio (propuesta) o en un bloque `data.reference` aparte. |
| Q-3 | R | **Columnas «Origen» en el Excel del proyecto:** propuesta con dos columnas nuevas al final. Alternativa: solo el subtítulo de Hitos y una nota, sin columnas (no cumple del todo «con su origen indicado»). |
| Q-4 | R | **Hoja Hitos con cronograma:** ¿se quita la validación de Estado y se pintan grises las columnas (propuesta), o se deja como hoy? |
| Q-5 | R | **Libro de cronograma que no pasa los topes** (por ejemplo, con logo): propuesta, sigue como «no se pudo leer». Alternativa: reconocerlo por nombre de hoja aunque no pase los topes (exige abrirlo, que es justo lo que los topes evitan). |
| Q-6 | R | **Texto de Datos:** «Libro de cronograma (.xlsx)» en Formato y la frase de la spec debajo del nombre. ¿Se aprueba? |
| Q-7 | I | **`PortfolioProject`:** ¿el normalizador deriva los vigentes al leer y los recalcula al cambiar la fecha de corte, o el agregador los calcula cada vez? Afecta a CR-46. |

## Contradicciones y diferencias detectadas

- **C-1 · `_meta` versión 2 del Excel del proyecto.** El lector del Tablero hoy avisa si `schemaVersion` ≠ `1`
  (`read-workbook.ts`, avisos de `_meta`; [formato-lectura-portafolio](formato-lectura-portafolio.md) §5 y Q16). Con
  el Excel v2, cada libro exportado daría «La hoja «_meta» no es de este formato…», también en la vista previa de
  `pmo-importacion`. Hay que aceptar 1 y 2 sin aviso.
- **C-2 · IDs ocupados.** `src/modules/pmo/main/ids.ts` lee las copias solo con el esquema de la versión 1. Una copia
  v2 no contaría como ID ocupado y «Nuevo proyecto» podría proponer un ID ya usado. La lectura de IDs debe aceptar
  v2 en el mismo cambio que la publica.
- **C-3 · Texto «no se importa».** CR-31 dice que la vista previa lista Hitos y % como «no se importa: el proyecto
  tiene cronograma». La vista previa de `pmo-importacion` no tiene un grupo «No se importa»; tiene avisos con la
  forma aprobada «No se importó la sección {sección}: {motivo}.». Se propone reutilizar esa forma; el sentido es el
  mismo, la redacción no es literal.
- **C-4 · Hitos «Saludable» sin cálculo.** En la v1, el estado de un hito capturado es el que escribió la persona;
  con cronograma, «Saludable» sale de una tarea En curso o No iniciada (spec, CR-15). No contradice nada aprobado,
  pero el mismo texto significa cosas distintas según el origen: por eso la columna «Origen».

## Criterios de la spec que cubre

CR-13 y CR-14 (hitos vigentes y estado por vista en el Tablero), CR-16 y CR-17 (% vigente y de referencia en el
Tablero), CR-18 (migración y lectura de lo anterior), CR-28 (publicación y recuperación), CR-29 (Excel del proyecto),
CR-31 (ida y vuelta del Excel del proyecto e importación con cronograma), CR-34 (deshacer compartido), CR-45 (libro
de cronograma en la carpeta), CR-46 (rendimiento) y CR-47 (versiones anteriores).

## Cambios por pmo-transferencia-cierre — fusionado 2026-12-13

Esta tabla de versiones (§6) suma lo que trae la spec [pmo-transferencia-cierre](../sdd/specs/pmo-transferencia-cierre.md); el detalle vive en [cambios-copia-y-tablero-transferencia](cambios-copia-y-tablero-transferencia.md).

| Artefacto | Versión (cronograma) | Versión (transferencia) | Cómo se lee la anterior |
|---|---|---|---|
| Base local | 3 | **4**, migración probada y respaldo `pulse.antes-v4-*.db` previo (CT-19) | migra sin crear transferencias |
| Copia publicada (`pmo-proyecto`) | 2 | **3** (solo al abrir la pestaña por primera vez; antes se sigue publicando la v2, Q-1 propuesta B) | v1 y v2: sin transferencia; una transferencia ilegible no tumba el proyecto (CT-25) |
| Excel del proyecto (`_meta` `pmo-proyecto`) | 2 | 2 (sin cambio) | — |
| Excel de la transferencia (`_meta` `pmo-transferencia`) | — | **1** (artefacto nuevo) | no se importa (`TransferBook`) |

Ejemplos en `fixtures/`: `base-v3/` (base anterior), `copia-publicada-v3/` (con transferencia, sin ella y una ilegible),
`libro-transferencia-v1/` y `libro-27-encabezados.json`.

## Revisiones

- 2026-12-07 — Borrador G1 a partir de la spec `pmo-cronograma` (enmiendas a `pmo-proyecto`, `pmo-portafolio`,
  `pmo-importacion` y a los formatos) y del código actual de la copia publicada, el lector y la pestaña Datos.
  **Pendiente de aprobación del responsable.**
- 2026-12-13 — Fusión de la tabla de versiones de la spec `pmo-transferencia-cierre` (copia v3, base v4, libro de
  transferencia v1; T446, CT-18, CT-19, CT-24, CT-25). Fuente aprobada: [cambios-copia-y-tablero-transferencia](cambios-copia-y-tablero-transferencia.md) §6.
