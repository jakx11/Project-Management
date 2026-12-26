---
type: reference
title: Formato del libro de cronograma que la app importa (libro 25 heredado y libro exportado)
description: Qué hojas, columnas y celdas del libro de cronograma (libro 25 PULSE o el que exporta la app) lee «Importar cronograma desde Excel», qué ignora por calculado, con qué tolerancias, cómo se reconoce frente a otros libros, qué topes aplica a un libro no confiable y con qué textos literales rechaza, corrige y avisa (spec pmo-cronograma, principio 24, puerta G1). El lector y la importación del cronograma copian esta página.
tags: [pmo, cronograma, importacion, excel, lectura, pulse]
timestamp: 2026-12-07T18:00:00Z
status: approved
---

# Formato del libro de cronograma que la app importa

**Estado:** `draft — borrador G1, pendiente de aprobación del responsable`. Ningún modelo de datos, lector ni
importación del cronograma empieza antes de que el responsable apruebe esta página por escrito (principio 24,
condición previa de la spec).

Esta página es la **fuente vinculante** de lo que «Importar cronograma desde Excel» lee de un libro (spec
[pmo-cronograma](../sdd/specs/pmo-cronograma.md), *Importar el libro 25*, CR-32 a CR-44). La página hermana
[formato-excel-cronograma](formato-excel-cronograma.md) describe lo que **escribe** la app al exportar el cronograma;
[cambios-excel-proyecto-y-copia](cambios-excel-proyecto-y-copia.md) describe lo que cambia en el Excel del
proyecto, la copia publicada y el Tablero. Las reglas de libro no confiable son las ya aprobadas en
[formato-lectura-portafolio](formato-lectura-portafolio.md) §1 y §10.1; los textos de error ya aprobados son los de
[importacion-excel](importacion-excel.md) §6 (`ERROR_TEXTS` de `src/modules/pmo/import/reasons.ts`).

**Fuentes** (leídas el 2026-12-07, no de memoria): [paquete de contexto](../../raw/paquete-contexto-pulse-app-pmo.md)
§2, §3 (convención de colores y fila de encabezado), §3.2 (hojas y campos del libro 25), §3.4, §4.5 y §4.6; la spec
`pmo-cronograma` completa; los topes y textos del lector (`src/modules/pmo/portfolio/read-workbook.ts`, `LIMITS` y
`REASONS`), la lectura del archivo elegido (`src/modules/pmo/import/read-book.ts`) y los textos de la importación
(`reasons.ts`).

**Lo que no se pudo verificar.** No hay en el repositorio ningún libro 25 real ni la plantilla
`25_PULSE_Cronograma_Hoja_de_Datos.xlsx`. El paquete da las hojas y los campos, pero **no** da la posición de las
columnas, el texto exacto de cada encabezado, la disposición de la hoja Proyecto, el contenido de Listas,
Instrucciones y Resumen, los anchos ni las validaciones. Todo eso va marcado **«Por confirmar con el libro real»**
y se lista en *Preguntas abiertas*. Lo marcado **«propuesta»** es una regla de esta página que el responsable aprueba
o cambia; no sale de las fuentes.

## Reglas generales

- **Lectura por nombre, nunca por posición ni por letra.** Hojas, columnas y rótulos se buscan por su **clave
  tolerante** (la misma de [formato-lectura-portafolio](formato-lectura-portafolio.md) §3: sin tildes, minúsculas,
  sin espacios en los bordes y sin caracteres que no sean letras ni dígitos). Así el orden real de las columnas del
  libro 25 no importa, aunque no se conozca.
- **Paréntesis descriptivos** *(propuesta)*. El paquete nombra columnas con una aclaración entre paréntesis
  («Fase (1 a 7)», «Depende de (un solo ID)», «Hito (Sí o No)», «Duración (días)», «Actividad ligada (ID)», «Fecha de
  corte (opcional)»). Un encabezado coincide si su clave tolerante es igual a la del nombre canónico **con o sin** el
  último paréntesis. «Duración», «Duración (días)» y «DURACION (dias)» son la misma columna.
- **Lo calculado no se importa.** Las columnas y hojas calculadas del libro (paquete §3.2: Nombre de la fase,
  Estado, Peso, Avance efectivo; en Fechas clave, Fase de la tarea, Fin planificado de la actividad, Margen y Estado; la
  hoja Resumen entera) **se ignoran siempre** y la app las recalcula (CR-41). No se avisa si faltan ni si su valor
  guardado no coincide.
- **Entrada no confiable** (principios 4c, 11 y 17). Nada se ejecuta: de una celda con fórmula solo se lee el
  resultado guardado; sin resultado guardado, la celda es vacía. Todo texto es texto (uno que empieza con `=`, `+`,
  `-` o `@` se conserva como texto). La lectura ocurre solo en el proceso principal. Un libro que no sirve se
  rechaza con su motivo; una fila que no sirve se omite con su motivo; ninguna de las dos cosas tumba el resto.
- **Se lee el valor, no el formato mostrado**, igual que el Tablero. Única excepción *(propuesta)*: el % de avance
  (§4.1, tipo «% avance»), donde el formato de porcentaje de la celda decide si el número es fracción.
- **La importación no escribe nada hasta aplicar.** La lectura y la vista previa no tocan la base ni la carpeta del
  equipo (CR-32). El archivo elegido no se modifica nunca.
- **No se pisa nada.** Lo que la app ya tiene no cambia; solo se agregan tareas y fechas clave nuevas y se llenan
  campos vacíos (spec *Importar el libro 25*; CR-33).

## 1. Qué libros se aceptan y cómo se reconoce un libro de cronograma

| Origen | Qué es | Cómo se reconoce | `_meta` |
|---|---|---|---|
| **Libro 25 heredado** | `25_PULSE_Cronograma_Hoja_de_Datos.xlsx` o su copia por proyecto, que el dashboard 26 lee y escribe (paquete §2); en la carpeta del equipo vive bajo «Herramienta Cronograma» de cada persona | tiene la hoja **Cronograma** con su fila de encabezados (§3) | no tiene (o no es de la app) |
| **Libro exportado por la app** | «Exportar cronograma a Excel» ([formato-excel-cronograma](formato-excel-cronograma.md)) | tiene la hoja **Cronograma** con su fila de encabezados **y** la hoja oculta `_meta` con `type` = `pmo-cronograma` | `schemaVersion`, `type`, `projectId`, `author`, `generatedAt` |

- **Criterio de reconocimiento** para importar: el libro tiene una hoja cuya clave tolerante es «cronograma» **y**
  en ella se encuentra la fila de encabezados (§3, paso 1). Con eso basta; Proyecto y Fechas clave son opcionales
  (§2).
- **«Proyecto» no es «Proyectos».** La clave tolerante no quita el plural: la hoja «Proyecto» del libro 25 y la hoja
  «Proyectos» del libro de portafolio son hojas distintas para los dos lectores.
- **Otros libros** que la persona puede elegir por error:

| Libro elegido | Qué pasa |
|---|---|
| Libro de portafolio (original o exportado por la app): tiene «Proyectos» y no tiene «Cronograma» | Rechazo `ProjectsBook` (§8.1): dice que es un libro de proyectos y dónde se importa |
| Libro de Transferencia y Cierre (27) u otro `.xlsx` sin hoja «Cronograma» | Rechazo con el motivo del lector «sin hoja Cronograma» (§8.1) |
| Libro con «Cronograma» y también «Proyectos» | Se importa como libro de cronograma: solo se leen Proyecto, Cronograma y Fechas clave (§2) |
| Libro con `_meta` de `type` = `pmo-cronograma` y `schemaVersion` que la app no conoce | Rechazo `NewerScheduleBook` (§8.1) *(propuesta; constitución 3b: un Excel sin `_meta` válida no se importa como archivo de la app)* |
| Libro con `_meta` de otro `type` (por ejemplo `pmo-proyecto`) y con hoja «Cronograma» | Se lee como libro 25 heredado: `_meta` se ignora *(propuesta)* |

- **El ID del proyecto del libro** sale de la hoja Proyecto, rótulo «ID en el portafolio» (§4.3). En un libro
  exportado también está en `_meta` › `projectId`; si los dos existen y difieren, gana la hoja y se avisa con el
  texto de §8.3 *(propuesta, igual que el Tablero en [formato-lectura-portafolio](formato-lectura-portafolio.md) §5)*.

## 2. Hojas

Nombre comparado con la clave tolerante; una hoja oculta se lee igual que una visible. Las hojas que no están en la
tabla se ignoran sin aviso.

| Hoja (paquete §3.2) | Se lee | Qué aporta | Si falta |
|---|---|---|---|
| Instrucciones | **no** | texto de ayuda | silencio |
| Proyecto | **sí** | fecha de corte, versión y fecha de la línea base; datos del proyecto **solo para comparar** (§4.3) | aviso «sin hoja Proyecto» (§8.3); se importa el resto |
| Cronograma | **sí** | las tareas (§4.1) | **rechazo** del libro (§8.1) |
| Fechas clave | **sí** | las fechas clave (§4.2) | aviso «sin hoja Fechas clave» (§8.3); se importan las tareas |
| Resumen | **no** | solo cálculo (paquete §3.2: «Nada: es solo cálculo») | silencio |
| Listas | **no** | valores de las listas desplegables | silencio |
| `_meta` | **sí**, solo en libros exportados | tipo, versión e ID (§1) | silencio (libro heredado) |

## 3. Encabezado, columnas y filas de datos

1. **Fila de encabezados.** El paquete §3 dice que en los libros 25 y 27 los encabezados están en la **fila 5** y
   no se pueden cambiar. *(Propuesta, más tolerante:)* la fila de encabezados de Cronograma es la primera, entre las
   **20 primeras filas**, que tiene a la vez una celda con clave «id» y otra con clave «actividad»; la de Fechas clave,
   la primera que tiene «fecha clave» y «fecha plan». No se exige que la primera columna sea una en concreto, porque
   no se conoce la del libro real. Más allá de la fila 20 no se busca.
2. **Columnas obligatorias.** Cronograma sin las columnas **ID**, **Fase** o **Actividad** se rechaza entero (§8.1).
   Las demás columnas de §4 son opcionales: si falta una que el libro 25 trae, aviso «La hoja «Cronograma» no tiene la
   columna «Frente».» y sus valores quedan vacíos; si falta una calculada o una nueva de la app, silencio.
3. **Columna repetida:** gana la primera y se avisa, como en el Tablero.
4. **Fila de datos.** El libro 25 trae filas con formato (y quizá con fórmulas) hasta su capacidad de 250 tareas y
   12 fechas clave. Una fila cuenta **solo si trae algún valor en una columna capturada** (las de §4 que se leen).
   Las columnas calculadas no cuentan: una fila vacía con «No iniciada» o «1» guardados por fórmula se ignora sin
   aviso.
5. **Fila con datos y sin ID** (Cronograma): no se importa, con motivo «Sin ID» *(propuesta: sin ID no se puede
   comparar con lo que ya hay, igual que la precisión (e) de [importacion-excel](importacion-excel.md) §3)*.
   **Fila con datos y sin nombre** (Fechas clave): no se importa, con motivo «Sin nombre».
6. Se leen como mucho **2 000 filas** por hoja (tope del lector, §6).

## 4. Columnas y celdas que se leen

**Tipos** (todo lo que no cumple el tipo es «valor inesperado»: campo vacío y aviso agrupado por hoja y columna,
como el Tablero; los tipos Texto y Fecha son los de [formato-lectura-portafolio](formato-lectura-portafolio.md) §4):

| Tipo | Se acepta | Valor en el modelo |
|---|---|---|
| Texto | texto, número o booleano (pasa a texto); recortado; vacío = sin valor; más de 5 000 caracteres se recorta con aviso | texto o vacío |
| ID de tarea | como Texto; un número entero se lee como su texto (`3` → «3»). Se compara recortado y sin distinguir mayúsculas (como los ID de hito) | texto o vacío |
| Fase | entero de 1 a 7 (también `3.0` y el texto «3») | 1 a 7 |
| Sí/No | «Sí» o «No» por clave tolerante («SI», «si», «NO»); booleano VERDADERO/FALSO | Sí o No |
| Días | número finito ≥ 0; con decimales se redondea al entero más cercano (0,5 hacia arriba) **con aviso** | entero ≥ 0 o vacío |
| Fecha | celda de fecha, número de serie entre 20 000 y 90 000, texto `aaaa-mm-dd` o `dd/mm/aaaa` (día primero) | `AAAA-MM-DD` o vacío |
| % avance | ver abajo | 0 a 100 o vacío |
| Lista abierta | texto; si coincide por clave tolerante con un valor sugerido se guarda el texto sugerido; si no, el texto tal cual | texto o vacío |

**% avance** *(propuesta; Por confirmar con el libro real cómo guarda el libro 25 el porcentaje)*: la convención
PULSE es el formato `0%`, que guarda 50 % como 0,5. Por eso:
- celda **con formato de porcentaje**: el número es fracción (0,5 = 50 %; 1,2 = 120 %);
- celda **sin formato de porcentaje**: regla del Tablero (≤ 1 es fracción; mayor que 1 son puntos: 30 = 30 %);
- texto que termina en «%»: puntos («50 %» = 50 %);
- **mayor que 100 %** → 100 % con aviso (spec, CR-37); **negativo** o no numérico → vacío con aviso *(propuesta)*.

Sin la primera viñeta, un 120 % guardado como 1,2 se leería como 1,2 % (ver *Contradicciones*, C-3).

### 4.1 Hoja Cronograma

Nombres del paquete §3.2. El **orden y el texto exacto** de los encabezados del libro 25: **Por confirmar con el
libro real**; no hacen falta para leer (§3).

| Columna (paquete) | Variantes aceptadas | Tipo | Campo del modelo conceptual | Se lee | Si falta la columna |
|---|---|---|---|---|---|
| ID | — | ID de tarea | `tasks[].id` (identidad) | sí | **rechazo** |
| Fase | «Fase (1 a 7)» | Fase | `tasks[].phase` | sí | **rechazo** |
| Actividad | — | Texto | `tasks[].activity` | sí | **rechazo** |
| Responsable | — | Lista abierta (17 sugeridos, paquete §3.2) | `tasks[].owner` | sí | aviso |
| Frente | «Frente (opcional)» | Texto | `tasks[].front` | sí | aviso |
| Hito | «Hito (Sí o No)» | Sí/No; vacío = No con aviso (spec) | `tasks[].isMilestone` | sí | aviso; todas No |
| Dependencia | «Depende de (un solo ID)» | ID de tarea | `tasks[].dependsOn` | sí | aviso |
| Duración (días) | «Duración» | Días | `tasks[].durationDays` | sí | aviso |
| Inicio planificado | — | Fecha | `tasks[].plannedStart` | sí | aviso |
| Fin planificado | — | Fecha | `tasks[].plannedEnd` | sí | aviso |
| Inicio real | — | Fecha | `tasks[].actualStart` | sí | aviso |
| Fin real | — | Fecha | `tasks[].actualEnd` | sí | aviso |
| % avance | «% de avance», «Avance (%)» *(Por confirmar)* | % avance | `tasks[].progressPct` | sí | aviso |
| Inicio de línea base | — | Fecha | `tasks[].baselineStart` (regla de línea base, §5.3) | sí | aviso |
| Fin de línea base | — | Fecha | `tasks[].baselineEnd` (ídem) | sí | aviso |
| Notas | — | Texto | `tasks[].notes` | sí | aviso |
| Criterio de aceptación | — | Texto; **solo en tareas hito** | `tasks[].acceptanceCriteria` *(solo exportado por la app)* | sí | silencio |
| Nombre de la fase | — | calculada | — se recalcula | **no** | silencio |
| Estado | — | calculada | — se recalcula | **no** | silencio |
| Peso | — | calculada | — se recalcula | **no** | silencio |
| Avance efectivo | — | calculada | — se recalcula | **no** | silencio |

- **Hito con un valor que no es Sí ni No** (por ejemplo «x»): se lee como No, con aviso *(propuesta; la spec solo
  fija el vacío)*.
- **Criterio de aceptación en una tarea que no es hito:** no se importa, con aviso *(propuesta; la spec lo permite
  solo en tareas hito)*.
- **Depende de con varios ID** («3, 4»): no es un ID que exista, así que se trata como dependencia inexistente
  (§5.2): la tarea se importa sin dependencia y con aviso. Una tarea depende de una sola (suposición de la spec).
- **Responsables sugeridos** (paquete §3.2, ampliables): Arquitecto de Ciberseguridad, Arquitectura, Calidad y
  pruebas, Comité Directivo, Compras, Dueño del Negocio, Equipo del proyecto, Finanzas, Gerente de proyecto, Legal,
  Líder de OT, Operaciones, Patrocinador, PMO, Proveedor, Socio de Negocio de TI, Soporte y mesa de ayuda. Un
  responsable fuera de la lista se importa tal cual, sin aviso.

### 4.2 Hoja Fechas clave

| Columna (paquete) | Variantes aceptadas | Tipo | Campo del modelo conceptual | Se lee | Si falta la columna |
|---|---|---|---|---|---|
| Fecha clave | — | Texto | `keyDates[].name` (identidad, §5.1) | sí | **la hoja se ignora** con aviso |
| Fecha planificada | — | Fecha | `keyDates[].plannedDate` | sí | aviso |
| Fecha real | «Fecha real», «Fecha confirmada» | Fecha | `keyDates[].actualDate` | sí | aviso |
| Actividad ligada | «Actividad ligada (ID)» | ID de tarea | `keyDates[].linkedTaskId` | sí | aviso |
| Fase de la tarea | — | calculada | — | **no** | silencio |
| Fin planificado de la actividad | — | calculada | — | **no** | silencio |
| Margen (días) | «Margen» | calculada | — | **no** | silencio |
| Estado | — | calculada | — | **no** | silencio |

Una **actividad ligada que no existe** (ni en el libro ni en el proyecto) se importa tal cual, con aviso: su estado
será «Sin actividad ligada», como manda la regla de la spec *(propuesta)*.

### 4.3 Hoja Proyecto

**Disposición: Por confirmar con el libro real** (el paquete no dice si es un formulario «Dato | Valor» o una tabla
de una fila). *Propuesta:* cada dato se busca por su **rótulo** (clave tolerante) en las 30 primeras filas y 6
primeras columnas; el valor es la primera celda no vacía **a su derecha** en la misma fila y, si no hay, la celda de
**debajo**. Así sirve para las dos disposiciones.

| Rótulo (paquete §3.2) | Variantes | Tipo | Uso en la importación |
|---|---|---|---|
| Proyecto | — | Texto | solo comparar con `general.name` → aviso si difiere |
| ID en el portafolio | «ID en el portafolio (opcional)» | Texto | comparar con el ID del proyecto → **aviso y confirmación** si difiere (§8.3); vacío = sin aviso |
| Dueño del Negocio | — | Texto | comparar con `general.businessOwner` → aviso |
| Socio de Negocio de TI | — | Texto | comparar con `general.itBusinessPartner` → aviso |
| Gerente de proyecto | — | Texto | comparar con `general.projectManager` → aviso |
| Patrocinador | — | Texto | comparar con `general.sponsor` → aviso |
| Nivel de gobierno | — | Texto (Simple, Estándar, Estratégico o «Sin clasificar») | comparar con el nivel calculado → aviso |
| Inicio planificado del proyecto | — | Fecha | comparar con `general.startDate` → aviso |
| Fecha de corte | «Fecha de corte (opcional)» | Fecha | **`schedule.cutoffDate`** (se llena si la app la tiene vacía) |
| Versión de la línea base | «Versión» *(Por confirmar: el paquete dice «Versión y fecha de la línea base»; pueden ser una o dos celdas)* | Texto | **`schedule.baseline.version`** (regla de §5.3) |
| Fecha de la línea base | «Fecha de línea base» | Fecha | **`schedule.baseline.date`** (regla de §5.3) |

- **Los datos del proyecto nunca se importan** (spec; principio 3a). Se comparan con el texto recortado,
  distinguiendo mayúsculas (como [importacion-excel](importacion-excel.md), *Reglas generales*). Si el libro trae
  un valor y la app otro, **o la app lo tiene vacío**, sale un aviso; si el libro lo trae vacío, no.
- **Fecha de corte:** si la app la tiene vacía y el libro la trae, «Se llenará». Si las dos la traen distinta,
  «Distinto en el Excel». Una fecha de corte vacía en el libro significa «hoy» y no llena nada.

## 5. Fusión con el cronograma del proyecto

### 5.1 Identidad y «vacío»

| Elemento | Identidad | Libro: identidad repetida | Libro: sin identidad |
|---|---|---|---|
| Tarea | ID, recortado y sin distinguir mayúsculas | **ninguna** de sus filas se importa, cada una con motivo (spec; CR-37) | no se importa, motivo «Sin ID» (§3) |
| Fecha clave | **nombre normalizado** *(propuesta)*: sin tildes, sin mayúsculas, sin signos y con espacios colapsados (la regla de beneficios, [importacion-excel](importacion-excel.md) §3 (c)) | gana la primera, aviso *(propuesta)* | no se importa, motivo «Sin nombre» |

- **Se agregará:** una tarea cuyo ID no existe en el proyecto; una fecha clave cuyo nombre no existe.
- **Se llenará:** un campo **vacío** de una tarea o fecha clave que ya existe, cuando el libro trae valor. Aquí, a
  diferencia de [importacion-excel](importacion-excel.md), un elemento sí se llena campo a campo (lo pide la spec).
- **Distinto en el Excel:** los dos traen valor y difieren; se muestra y no se aplica.
- **«Vacío» por campo:** vacío es «sin valor». **0 es un valor** (duración 0, % 0). **Hito nunca está vacío**: «No»
  es un valor, y un Hito vacío del libro se lee como No; un Sí del libro contra un No de la app sale como «Distinto
  en el Excel» (suposición de la spec). Las fechas base siguen además la regla de §5.3.
- **Comparación «mismo valor»:** texto recortado; números y fechas exactos; Responsable y Actividad distinguen
  mayúsculas.

### 5.2 Filas inválidas, valores corregidos y dependencias

| Caso (spec, CR-37) | Qué pasa |
|---|---|
| ID repetido dentro del libro | **todas** sus filas: «no se importa» con motivo |
| Fase vacía o fuera de 1 a 7 | la fila: «no se importa» |
| Sin Actividad | la fila: «no se importa» |
| Fin planificado anterior al inicio planificado | la fila: «no se importa» |
| Fin real anterior al inicio real | la fila: «no se importa» |
| % de avance mayor que 100 | entra con 100 %, aviso |
| Duración con decimales | entra con el entero más cercano (2,5 → 3), aviso |
| Duración negativa o no numérica | entra con la duración vacía, aviso *(propuesta; la spec no lo fija para la importación)* |
| Hito vacío | entra con No, aviso (agrupado, §8.3) |
| Depende de un ID que no existe ni en el libro ni en el proyecto, de sí misma o que forma un ciclo | entra **sin** dependencia, aviso |
| Depende de un ID que en el proyecto es otra actividad que en el libro | entra **con** la dependencia, aviso con las dos actividades (CR-38) |

El ciclo se evalúa sobre el cronograma **resultante** (lo del proyecto más lo que se agregará). Las fechas inválidas
se evalúan con los valores **resultantes** de la fila: si la app ya tiene el inicio planificado y el libro solo trae un
fin planificado anterior, el fin planificado no se llena y se avisa *(propuesta, igual que el descarte fino de
[importacion-excel](importacion-excel.md) §4)*.

### 5.3 Línea base

| Proyecto | Libro | Qué se importa (spec; CR-39) |
|---|---|---|
| sin línea base | con versión | versión, fecha y fechas base de cada tarea |
| con versión «v1» | versión «v1» (misma, clave tolerante) | solo las fechas base **vacías** de tareas que ya existen y de las que se agregan |
| con versión «v1» | otra versión («v2») | **ninguna** fecha base; aviso |
| sin línea base | fechas base **sin** versión | *(propuesta)* se importan fecha (si la hay) y fechas base, la versión queda vacía; aviso |
| con línea base | sin versión ni fechas base | nada de la base; sin aviso |

### 5.4 Topes

Si el cronograma **resultante** pasaría de **250 tareas** o de **12 fechas clave**, la importación se **rechaza
entera** con las cifras (§8.1). No hay importación parcial (spec; CR-36). Se cuentan las tareas y fechas clave del
proyecto más las que «se agregarán»; las filas que «no se importan» no cuentan.

### 5.5 Primera tarea de un proyecto con valores de referencia

Si el proyecto no tiene tareas, sí tiene hitos o % de avance capturados a mano (valores de referencia) y la
importación agregaría al menos una tarea, la vista previa muestra antes de aplicar la confirmación de §8.4
(spec, *Hitos y % de avance del proyecto*; CR-19).

## 6. Libro no confiable: topes y partes

Son los topes **ya aprobados** del lector del Tablero ([formato-lectura-portafolio](formato-lectura-portafolio.md)
§1, `LIMITS` de `read-workbook.ts`) y la misma lectura del archivo elegido (`read-book.ts`). No hay topes nuevos.

| Regla | Valor | Texto (§8.1) |
|---|---|---|
| Extensión | solo `.xlsx` (sin distinguir mayúsculas); nunca `.xlsm` ni `.xls` | `NotXlsx` |
| Tamaño del archivo | 10 MB | `FileTooBig` |
| Bytes reales descomprimidos | 50 MB en total; 16 MiB por hoja o `sharedStrings`; 2 MiB por otra parte XML | motivo del lector |
| Partes dentro del zip | 500 como máximo; solo partes OOXML conocidas | motivo del lector |
| Imágenes, objetos incrustados, macros, ActiveX, configuración de impresora | el libro **se rechaza entero** | motivo del lector |
| Hojas | 50 como máximo | motivo del lector |
| Filas por hoja (cualquier hoja, leída o no) | 2 000 como máximo | motivo del lector |
| Texto de celda | 5 000 caracteres (se recorta con aviso) | aviso |
| Cifrado con contraseña | rechazo | motivo del lector |
| Fórmulas | no se evalúan: se lee el resultado guardado; sin resultado, vacío | — |
| Protección de hoja o de estructura | no es error: se lee | — |

**Riesgo conocido** (pregunta P-4): si el libro 25 real trae un logo u otra imagen, hoy se **rechaza** por la regla
de partes ajenas, igual que en el Tablero. Y si el dashboard 26 escribe fórmulas sin resultado guardado en columnas
capturadas (por ejemplo, un Inicio planificado calculado desde la predecesora), esas celdas se leen vacías (pregunta P-5).

## 7. Correspondencia con el modelo conceptual

Nombres **provisionales**, sin SQL: el plan fija los definitivos. El cronograma vive dentro del proyecto.

| Libro | Hoja › columna o rótulo | Modelo conceptual | Cómo entra |
|---|---|---|---|
| ambos | Proyecto › Fecha de corte | `schedule.cutoffDate` | se llena si vacía |
| ambos | Proyecto › Versión de la línea base | `schedule.baseline.version` | §5.3 |
| ambos | Proyecto › Fecha de la línea base | `schedule.baseline.date` | §5.3 |
| ambos | Proyecto › Proyecto, ID en el portafolio, Dueño, Socio, Gerente, Patrocinador, Nivel, Inicio planificado del proyecto | `general.*`, `id`, nivel calculado | **no entran**: solo avisos |
| ambos | Cronograma › 16 columnas capturadas | `schedule.tasks[]` (ver §4.1) | §5 |
| exportado | Cronograma › Criterio de aceptación | `schedule.tasks[].acceptanceCriteria` | solo en tareas hito |
| ambos | Fechas clave › 4 columnas capturadas | `schedule.keyDates[]` (ver §4.2) | §5 |
| exportado | `_meta` › `type`, `schemaVersion`, `projectId` | — | reconocimiento y comprobación (§1) |
| ambos | Cronograma y Fechas clave › calculadas; Resumen; Listas; Instrucciones | — | **no entran**: se recalculan |

Lo que **no** entra por esta importación: los hitos y el % de avance de referencia (`milestones[]`,
`general.scheduleProgressPct`), que solo llegan por el Excel del proyecto
([cambios-excel-proyecto-y-copia](cambios-excel-proyecto-y-copia.md) §5).

> Desde la 2.3 los encabezados de fecha cambiaron de nombre. El lector sigue aceptando los anteriores
> («Inicio plan», «Fin plan», «Inicio base», «Fin base», «Fecha plan», «Fecha real o confirmada»,
> «Depende de», «Fecha de inicio») como alias.

## 8. Textos en español

Sin rutas técnicas ni errores crudos (principio 11). Mismo formato de valores que [importacion-excel](importacion-excel.md)
§6: texto del libro solo como texto, recortado a 200 caracteres con «…»; números con miles con punto y decimales con
coma; fechas `AAAA-MM-DD`; porcentajes con `%`. `{…}` marca un valor que se sustituye. Donde existe un texto
**aprobado**, se reutiliza tal cual y se indica con «(aprobado)».

### 8.1 Rechazos (nada cambia)

| Código | Texto | Origen |
|---|---|---|
| `NotXlsx` | «Solo se pueden importar libros .xlsx. Los archivos .xlsm y .xls no se aceptan.» | (aprobado) `ERROR_TEXTS` |
| `FileTooBig` | «El archivo pesa más de 10 MB, el máximo que se acepta.» | (aprobado) `ERROR_TEXTS` |
| `Unreadable` | «No se pudo leer el libro: {motivo del lector}.» | (aprobado) `ERROR_TEXTS`; el motivo es uno de la tabla siguiente o de `REASONS` del lector |
| `Unreadable` (archivo que desapareció o sin permiso) | «No se pudo leer el libro: El archivo no se pudo abrir.» | (aprobado) `FILE_UNREADABLE` |
| `ProjectsBook` *(nuevo)* | «Este es un libro de proyectos, no de cronograma. Impórtalo desde Mis proyectos con «Importar desde Excel».» | propuesta |
| `NewerScheduleBook` *(nuevo)* | «Este libro de cronograma es de una versión más nueva de PULSE PMO. Actualiza la app para importarlo.» | propuesta; redacción tomada de `NewerDatabase` (aprobado) |
| `TooManyTasks` *(nuevo)* | «No se puede importar: el proyecto tiene {n} tareas y el libro trae {m} nuevas; el tope es 250 por cronograma. No cambió nada.» | propuesta (CR-36) |
| `TooManyKeyDates` *(nuevo)* | «No se puede importar: el proyecto tiene {n} fechas clave y el libro trae {m} nuevas; el tope es 12 por cronograma. No cambió nada.» | propuesta (CR-36) |
| `TargetNotInApp` | «El proyecto {id} no está en la app.» | (aprobado) `ERROR_TEXTS` |
| `DraftPending` *(nuevo)* | «Tienes cambios sin guardar en el cronograma. Guárdalos o descártalos y vuelve a importar.» | (aprobado, D-10 del 2026-12-07) |
| `ConfirmationRequired` *(nuevo)* | «Confirma la importación para continuar.» (solo lo ve quien salta la confirmación de §8.4) | (aprobado, D-10 del 2026-12-07) |
| `PreviewExpired` | «La vista previa caducó. Vuelve a elegir el archivo.» | (aprobado) |
| `PreviewStale` | «Los datos cambiaron desde la vista previa. Vuelve a elegir el archivo para verla actualizada.» | (aprobado) |
| `Unexpected` | «Algo falló y no se guardó nada. Vuelve a intentarlo.» (la vista previa sigue disponible, CR-44) | (aprobado) |
| `NothingToUndo` | «No hay ninguna importación que deshacer.» | (aprobado; deshacer compartido) |
| `UndoStale` | «Ya no se puede deshacer: hubo otro cambio de datos después de importar.» | (aprobado; deshacer compartido) |

**Motivos del lector nuevos** (van dentro de `Unreadable`, con la misma forma que los aprobados «No es un libro
PULSE: …» de `REASONS`):

| Caso | Motivo |
|---|---|
| Sin hoja Cronograma (y sin hoja Proyectos) | «No es un libro de cronograma: no tiene la hoja «Cronograma».» |
| Cronograma sin fila de encabezados | «No es un libro de cronograma: en la hoja «Cronograma» falta la fila de encabezados (debe tener las columnas «ID» y «Actividad»).» |
| Falta una columna obligatoria | «No es un libro de cronograma: la hoja «Cronograma» no tiene la columna «{Fase}».» |

Los demás motivos (dañado, vacío, de otro tipo, cifrado, demasiado grande al abrirlo, partes ajenas, demasiadas
partes, filas u hojas, `.xlsm`, `.xls`) son los **aprobados** de `REASONS` en `read-workbook.ts`, tal cual. Ojo:
dicen «libro PULSE», que también vale para el libro de cronograma.

### 8.2 Grupos de la vista previa y «no se importa»

Grupos (spec): «Se agregará», «Se llenará», «Distinto en el Excel», **«No se importa»** (grupo nuevo de esta
importación) y «Avisos». Las cuatro etiquetas existentes son las aprobadas (`GROUP_LABELS`).

| Línea | Formato |
|---|---|
| Se agregará (tarea) | «Tarea {id} · {actividad}» |
| Se agregará (fecha clave) | «Fecha clave «{nombre}»» |
| Se llenará | «Tarea {id} · {campo}» · «Fecha clave «{nombre}» · {campo}» · «Fecha de corte» · «Línea base {versión}» |
| Distinto en el Excel | «Tarea {id} · {campo}» y debajo «En la app: {valor} · En el Excel: {valor}» (aprobado, `diffText`) |
| No se importa (tarea) | «Fila {n} del Excel · Tarea {id}: {motivo}» |
| No se importa (fecha clave) | «Fila {n} del Excel · Fecha clave «{nombre}»: {motivo}» |
| Nada que hacer | «Nada que importar: la app ya tiene todo lo que trae este libro.» (aprobado, `NOTHING_TO_IMPORT`; CR-42) |

**Motivos de «No se importa»** *(propuesta)*:

| Caso | Motivo |
|---|---|
| ID repetido | «el ID {id} está repetido en el libro; no se importa ninguna de sus filas.» |
| Fase | «la fase «{valor}» no es un número del 1 al 7.» · vacía: «sin fase.» |
| Sin actividad | «sin actividad.» |
| Sin ID | «sin ID: no se puede comparar con las tareas que ya hay.» |
| Fechas plan | «el fin planificado ({fin}) es anterior al inicio planificado ({inicio}).» |
| Fechas reales | «el fin real ({fin}) es anterior al inicio real ({inicio}).» |
| Fecha clave sin nombre | «sin nombre.» |

### 8.3 Avisos

| Tipo | Texto *(propuesta salvo «aprobado»)* |
|---|---|
| Corrección de % | «Tarea {id}: el % de avance era {v} %; se importa como 100 %.» |
| Corrección de duración | «Tarea {id}: la duración era {v} días; se importa como {r}.» |
| Duración inválida | «Tarea {id}: la duración «{v}» no es válida; se importa vacía.» |
| Hito vacío (agrupado) | «{n} tareas sin valor en «Hito» se importan como No: {id}, {id}…» (con 1: «La tarea {id} no tiene valor en «Hito»; se importa como No.») |
| Hito no reconocido | «Tarea {id}: «Hito» dice «{v}»; se importa como No.» |
| Criterio en tarea no hito | «Tarea {id}: el criterio de aceptación solo se guarda en tareas hito; no se importa.» |
| Dependencia inexistente | «Tarea {id}: depende de {dep}, que no existe; se importa sin dependencia.» |
| Dependencia a sí misma | «Tarea {id}: depende de sí misma; se importa sin dependencia.» |
| Ciclo | «Tarea {id}: su dependencia forma un ciclo ({a} → {b} → {a}); se importa sin dependencia.» |
| Dependencia a otra actividad (CR-38) | «Tarea {id}: depende de {dep}, que en el proyecto es «{actividad en la app}» y en el libro es «{actividad en el libro}». Revisa la dependencia.» |
| Actividad ligada inexistente | «Fecha clave «{nombre}»: la actividad ligada {id} no existe; queda «Sin actividad ligada».» |
| Fecha clave repetida | «Fecha clave «{nombre}» repetida en el libro: se usa la primera.» |
| Línea base de otra versión (CR-39) | «El libro trae la línea base «{versión libro}» y el proyecto tiene «{versión app}»: no se importa ninguna fecha base.» |
| Línea base sin versión | «El libro trae fechas base sin versión de línea base: se importan y la versión queda vacía.» |
| Datos del proyecto (CR-40) | «El dato «{rótulo}» del proyecto es distinto en el libro y no se importa.» y debajo «En la app: {valor} · En el Excel: {valor}» (aprobado, `diffText`) |
| ID del libro distinto (CR-40) | «Este libro es del proyecto {id libro} y lo vas a importar en {id app}.» → pide confirmación (§8.4) |
| `_meta` y hoja Proyecto con ID distinto | «La hoja «_meta» indica el proyecto {id}, pero la hoja «Proyecto» trae otro; se usa el de la hoja.» (forma aprobada del Tablero) |
| Sin hoja Proyecto | «El libro no trae la hoja «Proyecto»: no se importan la fecha de corte ni la versión de la línea base.» |
| Sin hoja Fechas clave | «El libro no trae la hoja «Fechas clave»; se importan solo las tareas.» |
| Columna que falta | «La hoja «Cronograma» no tiene la columna «{Y}».» (forma aprobada del Tablero) |
| Columna repetida | «La hoja «Cronograma» tiene dos columnas «{Y}»; se usa la primera.» (forma aprobada) |
| Valor con tipo inesperado | «En la hoja «Cronograma», {n} filas tienen un «{Y}» que no se reconoce; se leen como vacías.» (forma aprobada) |
| Texto recortado | «En la hoja «Cronograma», 1 texto era demasiado largo y se recortó.» (forma aprobada) |

### 8.4 Confirmaciones antes de aplicar

| Cuándo | Texto *(propuesta)* | Botones |
|---|---|---|
| ID del libro distinto (CR-40) | «Este libro es del proyecto {id libro} y lo vas a importar en {id app} · {nombre}. ¿Importarlo de todos modos? Los datos del proyecto no cambian.» | «Importar en {id app}» · «Cancelar» |
| Primera tarea con valores de referencia (CR-19) | «Este proyecto tiene hitos o % de avance capturados a mano. Al importar el cronograma, los hitos y el avance pasarán a calcularse del cronograma. Lo capturado se conserva como «Referencia (capturado a mano)» y deja de contar.» | «Importar el cronograma» · «Cancelar» |

## 9. Casos de prueba que debe cubrir el lector

Libros **sintéticos** construidos por las pruebas (spec, *Cómo lo demuestra*); nunca se copia un libro real.

1. Libro 25 sintético con las seis hojas, encabezado en la fila 5 → tareas, fechas clave, fecha de corte y línea base.
2. Mismo libro con las columnas en otro orden, con paréntesis y sin ellos, en mayúsculas y sin tildes → mismo
   resultado.
3. Encabezado en la fila 1, en la 20 y en la 21 (no se encuentra → motivo «falta la fila de encabezados»).
4. Sin Cronograma → motivo; libro de portafolio → `ProjectsBook`; libro con `_meta` `pmo-cronograma` de versión
   futura → `NewerScheduleBook`.
5. Filas vacías con valores calculados guardados hasta la fila 255 → se ignoran (no son tareas).
6. Los casos de CR-37 (ID 7 repetido, fase 9, fechas invertidas, % 120, duración 2,5, Hito vacío, dependencia
   inexistente) y CR-38.
7. % avance: 0,5 con formato de porcentaje, 1,2 con formato de porcentaje (→ 100 % con aviso), 30 sin formato,
   «50 %», −0,1.
8. Resumen con 10 % y tareas con 89 % (CR-41): el Resumen no se lee.
9. Proyecto con datos distintos y con ID distinto (CR-40); Proyecto como formulario «Dato | Valor» y como tabla de
   una fila.
10. Las cinco filas de §5.3 (línea base).
11. Topes: 200 + 60 tareas; 12 + 1 fechas clave (CR-36).
12. Mismo libro dos veces → «Nada que importar» (CR-42).
13. Errores de §6 (`.xlsm`, `.xls`, dañado, cifrado, más de 10 MB, imagen incrustada, más de 2 000 filas): motivo
    sin ruta técnica y nada cambia (CR-35). El lector **nunca lanza**.

## Preguntas abiertas

Para el responsable (R) o para quien implementa (I). La propuesta de cada una es la regla vigente si se aprueba la
página sin otra indicación.

| # | Quién | Pregunta |
|---|---|---|
| P-1 | R | **¿Existe un libro 25 de muestra que pueda dar el equipo** (real con datos anonimizados, o al menos la plantilla `25_PULSE_Cronograma_Hoja_de_Datos.xlsx` en blanco)? Sin él quedan **Por confirmar** los puntos P-2 a P-9. Con él se miden como se hizo con el libro de portafolio (fase C). |
| P-2 | R | Texto **exacto** de cada encabezado de Cronograma y Fechas clave, y su **orden** (¿las calculadas van mezcladas con las capturadas?). ¿Lleva «Fase (1 a 7)» o «Fase»? ¿«% avance» o «% de avance»? |
| P-3 | R | **Disposición de la hoja Proyecto:** ¿formulario «Dato \| Valor» o tabla? ¿«Versión y fecha de la línea base» son una celda o dos? La propuesta de §4.3 lee las dos formas. |
| P-4 | R | ¿El libro 25 lleva **imágenes** (logo)? Si las lleva, hoy se rechaza (y el Tablero lo lista como ilegible). Es la misma duda abierta de [formato-lectura-portafolio](formato-lectura-portafolio.md) §13. |
| P-5 | R/I | ¿El dashboard 26 escribe **fórmulas** en columnas capturadas (por ejemplo Inicio planificado desde «Depende de»)? ¿Guarda su resultado? Sin resultado guardado, esas celdas se leen vacías. |
| P-6 | R | ¿Cómo guarda el libro 25 el **% avance**: fracción con formato `0%` (0,5) o puntos (50)? Decide la regla de §4 y el caso 120 % (C-3). |
| P-7 | R | ¿La **Fase** se guarda como número (1 a 7) o a veces como nombre («Planificación»)? Propuesta: solo número; si se usa el nombre, se acepta también por clave tolerante. |
| P-8 | R | ¿El **ID de tarea** es siempre un número (1, 2, 3) o puede ser texto («T-01»)? La propuesta lo trata como texto. |
| P-9 | R | Contenido de **Listas** e **Instrucciones** del libro 25 (no se leen; hacen falta para el exportado). |
| P-10 | R | **Fechas clave sin ID:** se identifican por **nombre normalizado** (propuesta). Alternativa: por posición (fila 1 a 12), que rompe «mismo libro dos veces» si alguien reordena. |
| P-11 | R | **Fila de tarea sin ID:** propuesta «no se importa». Alternativa: al importar en un cronograma vacío, darle el siguiente ID libre (como «crear» en `pmo-importacion`). |
| P-12 | R | **Duración negativa, % negativo, Hito no reconocido, criterio en tarea no hito, línea base sin versión:** la spec no los fija para la importación; ¿se aprueban las propuestas de §4.1, §5.2 y §5.3? |
| P-13 | R | **`_meta` de versión futura:** rechazo (propuesta, 3b) frente a leer con aviso (lo que hace hoy el Tablero con el libro de portafolio). |
| P-14 | I | El nombre del código `ProjectsBook` y la detección «tiene Proyectos y no tiene Cronograma» se comparten con el cambio del Tablero ([cambios-excel-proyecto-y-copia](cambios-excel-proyecto-y-copia.md) §4). |

## Contradicciones y diferencias detectadas

- **C-1 · ID repetido.** La spec excluye **todas** las filas de un ID repetido; [importacion-excel](importacion-excel.md)
  usa la **primera** fila («{id} repetido en el libro: se usa la primera fila.»). Es una decisión de la spec, no un
  error, pero el texto aprobado `noticeRepeated` **no se puede reutilizar** aquí: diría lo contrario.
- **C-2 · Llenado por dentro.** [importacion-excel](importacion-excel.md) dice que un elemento de lista «nunca se llena
  por dentro»; la spec del cronograma pide «se llenará» campo a campo en tareas y fechas clave. Diferencia
  intencional; las dos páginas lo dicen explícitamente.
- **C-3 · % avance mayor que 100.** La regla aprobada del Tablero (≤ 1 es fracción) leería un 120 % guardado como
  fracción (1,2) como 1,2 %, y CR-37 no se cumpliría. Esta página propone mirar el formato de porcentaje de la
  celda (P-6).
- **C-4 · Texto actual del Tablero.** La spec dice que hoy un libro de cronograma se lista como «no se pudo leer:
  sin hoja Proyectos». El texto literal es «No es un libro PULSE: no tiene la hoja «Proyectos».»

## Criterios de la spec que cubre

CR-30 (lectura del libro exportado), CR-32, CR-33, CR-35, CR-36, CR-37, CR-38, CR-39, CR-40, CR-41, CR-42, CR-43
(no depende del estado del proyecto), CR-44 (texto `Unexpected`) y CR-19 (confirmación al importar la primera tarea).
Base de CR-45 (criterio de reconocimiento, §1).

## Revisiones

- 2026-12-07 — Borrador G1 a partir de la spec `pmo-cronograma`, del paquete §3.2, §4.5 y §4.6 y de los topes y
  textos aprobados del lector y de la importación. **Pendiente de aprobación del responsable.**
- 2026-12-08 — §8.1: se añaden los textos `DraftPending` y `ConfirmationRequired`, **aprobados por el responsable el
  2026-12-07 como definitivos** (decisión D-10 del plan [pmo-cronograma](../sdd/plans/pmo-cronograma.md) §7; tarea
  T302). Ningún otro texto cambia.
