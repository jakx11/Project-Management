---
type: reference
title: Formato del Excel exportado del cronograma (pmo-cronograma, versión 1)
description: Hojas, columnas, valores calculados con su fórmula conceptual, hoja oculta _meta (tipo de artefacto pmo-cronograma, versión de esquema 1), estilo y nombre de archivo del libro que genera «Exportar cronograma a Excel», y qué pasa al importarlo de vuelta (spec pmo-cronograma, CR-30, principios 3b, 10, 24 y 8a, puerta G1). El exportador del cronograma copia esta página.
tags: [pmo, cronograma, excel, exportacion, pulse]
timestamp: 2026-12-07T18:00:00Z
status: approved
---

# Formato del Excel exportado del cronograma — pmo-cronograma v1

**Estado:** `draft — borrador G1, pendiente de aprobación del responsable`. El exportador del cronograma no empieza
antes de que el responsable apruebe esta página por escrito (principio 24).

«Exportar cronograma a Excel» genera un **libro aparte**, uno por proyecto, con las hojas y columnas del libro 25
heredado (decisión del responsable del 2026-12-07: «libro aparte con el formato del libro 25 más `_meta`»;
*descartado*: hojas extra en el libro del proyecto). Esta página es la fuente del formato: el exportador lo copia y
sus pruebas comparan contra ella. Lo que la app **lee** de un libro de cronograma está en
[formato-libro-cronograma](formato-libro-cronograma.md); el libro del **proyecto** sigue en
[formato-excel-pulse](formato-excel-pulse.md), con los cambios de
[cambios-excel-proyecto-y-copia](cambios-excel-proyecto-y-copia.md).

**Fuentes:** spec [pmo-cronograma](../sdd/specs/pmo-cronograma.md) (*Exportar a Excel*, *Cálculos*, CR-29, CR-30),
[paquete de contexto](../../raw/paquete-contexto-pulse-app-pmo.md) §3 y §3.2, constitución 3b, 8a, 10 y 17, y las
reglas y el estilo **ya aprobados** de [formato-excel-pulse](formato-excel-pulse.md). Lo que el libro 25 real debería
fijar (texto de encabezados, orden, anchos, títulos, listas) va marcado **«Por confirmar con el libro real»**, con un
valor **provisional** derivado de una página aprobada, nunca inventado sin decirlo.

## Reglas generales

Son las de [formato-excel-pulse](formato-excel-pulse.md) *Reglas generales*, sin cambios, salvo la fila del
encabezado:

- **Solo valores, sin fórmulas ni macros** (principios 3b y 17). Lo calculado (§3) se escribe como **valor**,
  calculado por la app al exportar. Sin tablas de Excel, comentarios, imágenes ni protección de hoja.
- **Texto como texto:** un texto que empieza con `=`, `+`, `-` o `@` nunca se interpreta como fórmula.
- **Celda vacía** cuando el dato no está capturado o no se puede calcular. Nunca 0 en lugar de vacío: un % de
  avance vacío sale vacío (la spec distingue vacío de 0 en la captura).
- **Tipos de celda:** fechas como fecha de Excel con formato `aaaa-mm-dd`; porcentajes como número con formato
  `0 %` (30 % se guarda como 0,3); fase, duración, peso, margen y desviación como número entero; textos como texto;
  Hito como el texto «Sí» o «No».
- **Encabezado en la fila 5** y datos desde la **fila 6** (paquete §3: en los libros 25 y 27 los encabezados van
  en la fila 5). Fila 1 título, fila 2 subtítulo, filas 3 y 4 libres. *Qué lleva el libro 25 en las filas 3 y 4:
  Por confirmar con el libro real.* El lector de la app busca el encabezado en las 20 primeras filas, así que la
  posición no rompe la ida y vuelta.
- **Columnas nuevas** de la app que el libro 25 no tiene van **al final** de su hoja, con el mismo estilo.
- **Sin datos personales nuevos ni rutas técnicas:** autor y fecha de exportación viven en `_meta`.
- **Exportar no cambia nada en la app** (spec).

## 1. Archivo

| Qué | Valor |
|---|---|
| Destino | lo elige la persona en el cuadro nativo de Windows (principio 16) |
| Nombre propuesto | `{ID}-cronograma.xlsx` (por ejemplo `P-014-cronograma.xlsx`) *(propuesta; el del proyecto es `{ID}.xlsx` y no deben chocar)* |
| Destino que no se puede escribir (abierto en Excel) | «No se pudo guardar el archivo. Si está abierto en Excel, ciérrelo y vuelva a intentarlo.» (aprobado, `CannotWrite` de `src/main/api.ts`); nada se pierde |
| Proyecto sin tareas | se exporta igual *(propuesta)*: hojas con encabezados y sin filas; sirve de plantilla |

## 2. Hojas

Orden **relativo del libro 25** (paquete §3.2). Se omite Instrucciones, como [formato-excel-pulse](formato-excel-pulse.md)
omite las hojas de texto del original.

| # | Hoja | Visible | Contenido |
|---|---|---|---|
| 1 | Proyecto | sí | datos del proyecto, fecha de corte y línea base (§2.1) |
| 2 | Cronograma | sí | una fila por tarea (§2.2) |
| 3 | Fechas clave | sí | una fila por fecha clave (§2.3) |
| 4 | Resumen | sí | indicadores **como valores** (§2.4) |
| 5 | Listas | sí | valores de las listas desplegables (§2.5) |
| 6 | `_meta` | **oculta** | tipo, versión, ID, autor y fecha (§4) |

### 2.1 Proyecto

Disposición *(provisional; la del libro 25 está Por confirmar con el libro real)*: formulario de dos columnas,
encabezados «Dato» y «Valor» en la fila 5 y un dato por fila desde la 6. El lector de la app lee esta hoja por
rótulo ([formato-libro-cronograma](formato-libro-cronograma.md) §4.3), así que sirve con cualquiera de las dos
disposiciones.

| Fila | Dato | Valor (origen) | Tipo |
|---|---|---|---|
| 6 | Proyecto | `general.name` | dato |
| 7 | ID en el portafolio | `id` | dato |
| 8 | Dueño del negocio | `general.businessOwner` | dato |
| 9 | Socio de negocio de TI | `general.itBusinessPartner` | dato |
| 10 | Gerente de proyecto | `general.projectManager` | dato |
| 11 | Patrocinador | `general.sponsor` | dato |
| 12 | Nivel de gobierno | calculado: `classify` → nivel, o «Sin clasificar» | calculada |
| 13 | Inicio planificado del proyecto | `general.startDate` | dato |
| 14 | Fecha de corte | `schedule.cutoffDate` (**vacía si está vacía**: así la ida y vuelta conserva «vacía = hoy») | dato |
| 15 | Versión de la línea base | `schedule.baseline.version` | dato |
| 16 | Fecha de la línea base | `schedule.baseline.date` | dato |

Ubicación no va: el libro 25 no la tiene (paquete §3.2).

### 2.2 Cronograma

Nombres del paquete §3.2. **Orden y texto exacto: Por confirmar con el libro real.** Orden **provisional**: las 16
capturadas en el orden del paquete, después las 4 calculadas en el orden del paquete y al final la columna nueva.
Encabezados provisionales **sin** el paréntesis descriptivo, salvo «Duración (días)» (unidad).

| # | Columna | Origen | Tipo |
|---|---|---|---|
| 1 | ID | `tasks[].id` | dato |
| 2 | Fase | `tasks[].phase` (1 a 7) | dato |
| 3 | Actividad | `tasks[].activity` | dato |
| 4 | Responsable | `tasks[].owner` | dato |
| 5 | Frente | `tasks[].front` | dato |
| 6 | Hito | `tasks[].isMilestone` → «Sí» o «No» | dato |
| 7 | Dependencia | `tasks[].dependsOn` | dato |
| 8 | Duración (días) | `tasks[].durationDays` | dato |
| 9 | Inicio planificado | `tasks[].plannedStart` | dato |
| 10 | Fin planificado | `tasks[].plannedEnd` | dato |
| 11 | Inicio real | `tasks[].actualStart` | dato |
| 12 | Fin real | `tasks[].actualEnd` | dato |
| 13 | % avance | `tasks[].progressPct` (`0 %`; vacío si vacío) | dato |
| 14 | Inicio de línea base | `tasks[].baselineStart` | dato |
| 15 | Fin de línea base | `tasks[].baselineEnd` | dato |
| 16 | Notas | `tasks[].notes` | dato |
| 17 | Nombre de la fase | calculado (§3) | calculada |
| 18 | Estado | calculado (§3) | calculada |
| 19 | Peso | calculado (§3) | calculada |
| 20 | Avance efectivo | calculado (§3), `0 %` | calculada |
| 21 | Criterio de aceptación | `tasks[].acceptanceCriteria`; vacío en tareas que no son hito *(nueva)* | dato |

Orden de las filas: por fase (1 a 7) y, dentro de cada fase, en el orden de la tabla de la app *(propuesta)*.

### 2.3 Fechas clave

| # | Columna | Origen | Tipo |
|---|---|---|---|
| 1 | Fecha clave | `keyDates[].name` | dato |
| 2 | Fecha planificada | `keyDates[].plannedDate` | dato |
| 3 | Fecha real | `keyDates[].actualDate` | dato |
| 4 | Actividad ligada | `keyDates[].linkedTaskId` | dato |
| 5 | Fase de la tarea | calculado (§3) | calculada |
| 6 | Fin planificado de la actividad | calculado (§3) | calculada |
| 7 | Margen (días) | calculado (§3) | calculada |
| 8 | Estado | calculado (§3) | calculada |

Orden y texto exacto: **Por confirmar con el libro real**; provisional, el del paquete.

### 2.4 Resumen

En el libro 25 es una hoja de solo cálculo con «todos los indicadores» (paquete §3.2). Su contenido exacto **no se
conoce** (área no formulable de la spec): esta tabla lleva los indicadores que fija la spec. Si el libro real trae
otros, se agregan al aprobar con el libro (P-2 de esta página). Todo es **valor**, columna «Indicador» y «Valor»,
más «Nota» para el motivo de un vacío.

| Fila | Indicador | Valor (§3) | Nota cuando está vacío |
|---|---|---|---|
| 6 | Fecha de corte usada | la del cronograma; si está vacía, la fecha de la exportación | — (si es la de exportación: «Vacía en el cronograma: se usó la fecha de exportación.») |
| 7 | Avance global | avance global, `0 %` | «Sin tareas.» |
| 8 a 14 | Avance · {nombre de la fase 1 a 7} | avance por fase, `0 %` | «Sin tareas en esta fase.» |
| 15 | Fin del proyecto | fin del proyecto | «Ninguna tarea tiene fin planificado.» |
| 16 | Fin de la línea base | mayor fin base | «Sin línea base.» |
| 17 | Desviación (días) | desviación, entero con signo | «Sin línea base.» o «Sin fin del proyecto.» |
| 18 | Tareas | número total | — |
| 19 a 23 | Tareas · Completada, Atrasada, En riesgo, En curso, No iniciada | conteo por estado | — |
| 24 | Próxima fecha clave | fecha, y el nombre en «Nota» | «Ninguna fecha clave en o después de la fecha de corte.» |
| 25 | Hitos pendientes próximos (14 días) | número | — |

Debajo (fila 27 en adelante), tabla «Hitos pendientes próximos» con columnas ID, Hito, Responsable, Fin planificado y Estado:
una fila por hito próximo (spec, *Hitos pendientes próximos*).

### 2.5 Listas

**Contenido del libro 25: Por confirmar con el libro real.** Provisional, solo lo que la spec y el paquete fijan,
una columna por lista, título en A1, encabezados en la fila 3 y valores desde la 4 (como
[formato-excel-pulse](formato-excel-pulse.md) §9):

| Columna | Encabezado | Valores |
|---|---|---|
| A | Fase | 1; 2; 3; 4; 5; 6; 7 |
| B | Nombre de la fase | Descubrimiento; Inicio; Planificación; Ejecución; Despliegue; Cierre; Realización de Beneficios |
| C | Responsables sugeridos | los 17 del paquete §3.2, en su orden |
| D | Hito | Sí; No |
| E | Estado de la actividad | Completada; Atrasada; En riesgo; En curso; No iniciada |
| F | Estado de la fecha clave | Sin fecha; Sin actividad ligada; En fecha; Choque |

## 3. Columnas calculadas: fórmula conceptual

Todas salen del dominio del cronograma (spec, *Cálculos*, paquete §4.5 y §4.6); el exportador no reimplementa
ninguna. **Fecha de corte del cálculo** = la del cronograma o, si está vacía, la fecha de la exportación (spec:
«vacía significa hoy»). Los % se escriben con el valor **exacto** (el formato `0 %` redondea al mostrar).

| Columna | Fórmula conceptual |
|---|---|
| Nombre de la fase | nombre PULSE de la fase n (Listas, columna B) |
| Peso | duración en días, con mínimo 1 (vacía o 0 pesa 1) |
| Avance efectivo | 100 % si % avance = 100, o si hay fin real y el % está vacío; si no, el % capturado (vacío = 0) |
| Estado | en este orden: Completada (avance efectivo 100 %); Atrasada (fin planificado < corte); En riesgo (inicio planificado < corte sin inicio real y sin avance, o fin planificado − corte ≤ 1 con avance efectivo < 90 %); En curso (inicio real o avance > 0); No iniciada. Una regla con fecha vacía no se cumple |
| Fase de la tarea | Nombre de la fase de la actividad ligada; vacío si no existe *(provisional: Por confirmar si el libro 25 da el número o el nombre)* |
| Fin planificado de la actividad | fin planificado de la actividad ligada; vacío si no existe o no lo tiene |
| Margen (días) | fecha considerada (real o confirmada si existe; si no, plan) − fin planificado de la actividad; vacío si falta una de las dos |
| Estado (fecha clave) | Sin fecha; Sin actividad ligada (sin ID, ID inexistente o tarea sin fin planificado); En fecha (margen ≥ 0); Choque (margen < 0) |
| Avance global y por fase | Σ (peso × avance efectivo) ÷ Σ pesos, sobre todas las tareas o las de la fase; vacío sin tareas |
| Fin del proyecto | mayor fin planificado; vacío si ninguna lo tiene |
| Desviación (días) | fin del proyecto − mayor fin base; vacía sin línea base o sin fin del proyecto |
| Hitos pendientes próximos | tareas Hito = Sí, no Completada, con fin planificado entre el corte y el corte + 14 días, ambos incluidos |
| Próxima fecha clave | la menor fecha plan igual o posterior al corte |

## 4. Hoja oculta `_meta`

Dos columnas, `clave` y `valor`, una fila por dato (constitución 3b). Oculta, no «muy oculta». **Tipo de artefacto
nuevo** (principio 10: cada artefacto tiene su tipo en `_meta`); distinto de `pmo-proyecto` para que ningún lector
confunda los dos libros.

| clave | valor |
|---|---|
| schemaVersion | `1` |
| type | `pmo-cronograma` |
| projectId | `id` |
| author | usuario de Windows de la sesión |
| generatedAt | fecha y hora ISO de la exportación |

**Versión de esquema.** Es la versión 1 de este formato (artefacto nuevo). Cualquier cambio de hojas o columnas
sube la versión, con ejemplo en `fixtures/` y prueba que lo lee (8a). El lector rechaza una versión que no conoce
([formato-libro-cronograma](formato-libro-cronograma.md) §1, `NewerScheduleBook`).

## 5. Disposición y estilo

Colores, fuentes, bordes y altos de fila: los **aprobados** de [formato-excel-pulse](formato-excel-pulse.md)
*Colores y fuentes* (título Cambria 16 negrita `403E3E`, subtítulo Calibri 10 cursiva `5C5A59`, encabezado relleno
`EF6600` texto `FFFFFF` Calibri 10 negrita, borde `DCDBD9`, calculada relleno `F8F7F5` texto `5C5A59`, rojo `C23B32`,
ámbar `C97F13`, verde `2E8B57`, gris `5C5A59`, naranja `B8501E`). El paquete §3 dice que los tres libros usan la
misma convención (captura amarilla o blanca, fijo gris, fórmula verde); la app, como en el libro del proyecto, usa el
gris de «Calculada» para lo calculado.

### Títulos

**Texto del libro 25: Por confirmar con el libro real.** Provisional:

| Hoja | Título | Subtítulo |
|---|---|---|
| Proyecto | PULSE — Cronograma del proyecto | Datos del proyecto, fecha de corte y línea base. Los datos del proyecto se cambian en la app. |
| Cronograma | PULSE — Cronograma | Una fila por tarea, en las 7 fases. Las celdas grises se calculan solas. |
| Fechas clave | PULSE — Fechas clave | Hasta 12 fechas clave ligadas a una actividad del cronograma. |
| Resumen | PULSE — Resumen del cronograma | Indicadores calculados por la app con la fecha de corte indicada. |

### Pestaña, congelado, cuadrícula y capacidad

*Provisional* (la pestaña y el congelado del libro 25: Por confirmar con el libro real). «Hasta la fila» es la
última fila que cubren validaciones y formato condicional: la **capacidad** del libro 25 (250 tareas y 12 fechas
clave) más las 5 filas de cabecera.

| Hoja | Pestaña | Columnas congeladas | Filas congeladas | Cuadrícula | Hasta la fila |
|---|---|---|---|---|---|
| Proyecto | FF8800 | 0 | 5 | no | — |
| Cronograma | FF8800 | 3 (ID, Fase, Actividad) | 5 | sí | 255 |
| Fechas clave | FF8800 | 1 | 5 | sí | 17 |
| Resumen | 7030A0 | 0 | 5 | no | — |
| Listas | 002060 | 0 | 0 | sí | — |

Cronograma y Fechas clave llevan Filtro automático sobre el encabezado.

### Anchos

**Anchos del libro 25: Por confirmar con el libro real** (se medirán como en la fase C del libro de portafolio).
Hasta entonces, el **respaldo** son los anchos aprobados de [formato-excel-pulse](formato-excel-pulse.md) para el
mismo tipo de dato: ID 8; Fase 8; Actividad 42 con ajuste; Responsable 20; Frente 20; Hito 8; Depende de 10; Duración
11; fechas 13; % 12; Notas 46 con ajuste; Nombre de la fase 22; Estado 13; Peso 8; Criterio de aceptación 46 con
ajuste; Fecha clave 34 con ajuste; Margen 11; Dato 26; Valor 34.

### Formato condicional *(propuesta)*

Texto en negrita y de color, con la correspondencia de colores aprobada para los hitos (Completado gris, Atención
ámbar, En riesgo naranja, Saludable verde):

| Hoja | Columna | Cuando | Color |
|---|---|---|---|
| Cronograma | Estado | = Atrasada | rojo |
| Cronograma | Estado | = En riesgo | naranja |
| Cronograma | Estado | = En curso | verde |
| Cronograma | Estado | = No iniciada | gris |
| Cronograma | Estado | = Completada | gris |
| Fechas clave | Estado | = Choque | rojo |
| Fechas clave | Estado | = Sin actividad ligada | ámbar |
| Fechas clave | Estado | = Sin fecha | ámbar |
| Fechas clave | Estado | = En fecha | verde |
| Resumen | Desviación (días) | > 0 | rojo |

El estado se entiende por su texto, no solo por el color (principio 19).

### Listas desplegables y validaciones *(propuesta; las del libro 25: Por confirmar con el libro real)*

Cada regla cubre de la fila 6 a «Hasta la fila»; permite celda vacía; título «Valor no permitido». Ayudan a quien
edite el libro; la importación vuelve a validar todo.

| Hoja | Columna | Regla | Origen | Mensaje |
|---|---|---|---|---|
| Cronograma | Fase | entero 1-7 | — | Escriba un número entero del 1 al 7. |
| Cronograma | Responsable | lista, **aviso informativo** (acepta otro texto) | `Listas!$C$4:$C$20` | Elija un responsable de la lista o escriba otro. |
| Cronograma | Hito | lista | `Listas!$D$4:$D$5` | Elija Sí o No. |
| Cronograma | Duración (días) | entero ≥ 0 | — | Escriba un número entero de días, 0 o más. |
| Cronograma | Inicio planificado, Fin planificado, Inicio real, Fin real, Inicio de línea base, Fin de línea base | fecha | — | Escriba una fecha. |
| Cronograma | % avance | decimal 0-1 | — | Escriba un porcentaje entre 0% y 100%. (aprobado) |
| Fechas clave | Fecha planificada, Fecha real | fecha | — | Escriba una fecha. |

## 6. Importarlo de vuelta (ida y vuelta, CR-30)

El libro exportado se importa con «Importar cronograma desde Excel» y sigue **todas** las reglas de
[formato-libro-cronograma](formato-libro-cronograma.md). Se reconoce por la hoja Cronograma y por `_meta` ›
`type` = `pmo-cronograma`.

| Qué | En un proyecto con **cronograma vacío** (CR-30) | En el **mismo** proyecto, sin cambios (CR-42) |
|---|---|---|
| Tareas (16 capturadas + Criterio de aceptación) | todas se agregan, iguales | nada que importar |
| Hito «No» | se lee como No (no es vacío) | igual |
| % avance vacío | sigue vacío (no 0) | igual |
| Fechas clave | se agregan por nombre | nada |
| Fecha de corte | se llena, o queda vacía si estaba vacía | igual |
| Línea base (versión, fecha, fechas base) | se importa entera (el proyecto no tiene) | misma versión, nada vacío: nada |
| Datos del proyecto (hoja Proyecto) | **no se importan**: avisos si difieren del proyecto destino | sin avisos (son los mismos) |
| ID en el portafolio | si el destino es otro proyecto: aviso y confirmación | sin aviso |
| Columnas calculadas, Resumen, Listas | se ignoran y se recalculan (CR-41) | ídem |
| Valores de referencia del destino | si tiene hitos o % de referencia: confirmación de primera tarea (CR-19) | no aplica |

**Lo que no viaja en este libro:** los hitos y el % de avance **de referencia** del proyecto; viajan en el Excel del
proyecto ([cambios-excel-proyecto-y-copia](cambios-excel-proyecto-y-copia.md) §1 y §5). Para llevar todo un
proyecto a otra base hacen falta los dos libros (spec, *Ciclo exportar-importar*).

**Qué pasa si la persona lo edita en Excel:** una tarea nueva se agrega; un campo que la app tenía vacío se llena;
un valor distinto sale como «Distinto en el Excel» y no se aplica; una fila inválida se omite con su motivo. Cambiar
el Estado, el Peso o el Resumen en Excel no tiene efecto.

**Otros lectores:**
- El **Tablero** lo reconoce como «Libro de cronograma» y no lo usa como proyecto
  ([cambios-excel-proyecto-y-copia](cambios-excel-proyecto-y-copia.md) §4; CR-45).
- **«Importar desde Excel»** (`pmo-importacion`) lo rechaza con el texto de
  [cambios-excel-proyecto-y-copia](cambios-excel-proyecto-y-copia.md) §5.

## 7. Casos de prueba

1. Exportar un cronograma con 3 tareas (una hito con criterio, una sin fechas, una con fin real y % vacío), 2 fechas
   clave, línea base y fecha de corte → hojas y celdas iguales a esta página, sin fórmulas, `_meta` correcta.
2. Fecha de corte vacía → la celda sale vacía y el Resumen dice que usó la fecha de exportación (reloj fijo).
3. Ida y vuelta (CR-30): exportar e importar en un proyecto con cronograma vacío → mismo cronograma; volver a
   importar → «Nada que importar».
4. Texto que empieza con `=` en Actividad → se escribe como texto y vuelve igual.
5. Destino abierto en otro programa → `CannotWrite`, nada se pierde.
6. Ejemplo en `fixtures/` del libro v1 y prueba que lo lee (8a).

## Preguntas abiertas

| # | Quién | Pregunta |
|---|---|---|
| E-1 | R | Con el libro 25 real (P-1 de [formato-libro-cronograma](formato-libro-cronograma.md)): texto y orden de encabezados, filas 3 y 4, títulos, anchos, pestañas, congelados, listas y validaciones. Hasta entonces valen los provisionales de esta página. |
| E-2 | R | **Resumen:** ¿qué indicadores trae el libro 25 además de los de la spec? Esta página solo lleva los de la spec (área no formulable). |
| E-3 | R | **¿Se incluye la hoja Instrucciones?** Propuesta: no (como el libro del proyecto). Si el equipo la quiere, hace falta su texto. |
| E-4 | R | **Nombre del archivo** `{ID}-cronograma.xlsx`: ¿vale, o se prefiere el del libro 25 (`25_PULSE_Cronograma_…`)? |
| E-5 | R | **Formato condicional y validaciones** propuestos (colores de Estado y de fechas clave, lista de Responsable que acepta otro texto): ¿se aprueban? |
| E-6 | R | **Fecha de corte vacía:** el Excel calcula con la fecha de exportación y lo dice en el Resumen. ¿Vale, o se prefiere escribir esa fecha en la hoja Proyecto (al reimportar dejaría de estar vacía)? |

## Criterios de la spec que cubre

CR-30 (ida y vuelta y libro aparte con `_meta`), CR-29 (columna «Criterio de aceptación» en tareas hito), CR-41 (lo
calculado se escribe como valor y no se reimporta), CR-42 (segunda importación), CR-27 (texto de destino que no se
puede escribir, compartido con el PDF), CR-45 (`_meta` › `type` que reconoce el Tablero) y CR-47 (versión de esquema
y lectura de versiones).

## Revisiones

- 2026-12-07 — Borrador G1 a partir de la spec `pmo-cronograma`, del paquete §3.2 y del estilo aprobado de
  `formato-excel-pulse`. **Pendiente de aprobación del responsable.**
