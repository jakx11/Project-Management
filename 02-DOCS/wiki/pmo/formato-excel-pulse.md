---
type: reference
title: Formato del Excel exportado (PULSE, versión 1)
description: Hojas, columnas, disposición y estilo del libro que genera «Exportar a Excel» (spec pmo-proyecto, CA-24, CA-32, CA-33). Se ve y se comporta como el libro original PULSE. El exportador copia esta página.
tags: [pmo, excel, exportacion, pulse]
timestamp: 2026-12-05T20:00:00Z
---

# Formato del Excel exportado — PULSE v1

«Exportar a Excel» genera **un libro por proyecto** con el formato del libro de portafolio PULSE (paquete de
contexto §3.1) y **el aspecto del libro original** (fase C): mismos colores, fuentes, anchos, congelados,
formato condicional y listas desplegables, medidos con exceljs sobre el original. Esta página es la fuente del
formato: el exportador copia las hojas, columnas y estilo tal como están aquí, y sus pruebas comparan contra
esta página celda a celda (principio 24) y contra los valores extraídos del original.

## Reglas generales

- **Disposición de las hojas de datos.** Fila 1: título (Cambria 16, negrita). Fila 2: subtítulo. Fila 3: libre
  (solo Clasificación la usa: pesos de los 10 factores, su suma y el aviso «← la suma debe ser 100%»). El
  encabezado en la **fila 4** y los datos desde la **fila 5** (una fila por registro). Quien lee estos
  libros (el Tablero del original y el de la app) busca el encabezado en las 20 primeras filas, en la fila cuya
  primera columna se llama «ID proyecto», y encuentra las hojas por su nombre sin tildes ni mayúsculas.
- **Solo valores, sin fórmulas ni macros** (principio 17). Lo calculado (nivel, puntaje, % avance, nivel de
  escalamiento, suma de pesos…) se escribe como valor, calculado por la app al exportar. El libro tampoco lleva
  tablas de Excel, comentarios, imágenes ni protección de hoja.
- **Texto como texto.** Un texto que empieza con `=`, `+`, `-` o `@` se escribe como texto y nunca se
  interpreta como fórmula.
- **Celda vacía** cuando el dato no está capturado o no se puede calcular. Nunca «0» en lugar de vacío.
- **Tipos de celda:** fechas como fecha de Excel con formato `aaaa-mm-dd`; montos en USD como número con
  formato `#,##0.00`; porcentajes como número con formato `0 %` (30 % se guarda como 0,3); calificaciones
  1-5 como número entero; textos como texto.
- **Origen** en las tablas: el nombre del campo en la app (`general.sponsor`, `raid[].probability`…), o
  **calculado** con la función del dominio que lo da.
- Columnas **nuevas** de la app que el libro PULSE no tiene (Patrocinador, Ubicación, Lista de complejidad
  tecnológica, Ancla afectada) van **al final** de su hoja, con el mismo estilo y su encabezado, para no mover
  las columnas que el equipo ya conoce.
- **Sin datos personales ni rutas técnicas nuevas** en el archivo: el autor y la fecha de exportación viven en
  la hoja oculta `_meta`, como antes.

## Hojas visibles (9)

Van en el **orden relativo del libro original**: Parámetros, las siete hojas de datos y Listas. No se
incluyen las hojas de texto del original (Instrucciones, Guía de calificación, Tipos de beneficio, Archivo).

### 1. Parámetros (CA-33)

Los valores **con que se calculó el proyecto** (`paramsSnapshot`), los mismos que guarda su copia publicada en
`paramsUsed`. No son los parámetros actuales del equipo si cambiaron después. Disposición del original (fila 1
título, fila 2 subtítulo, bandas naranja, encabezados de tabla, valores editables con relleno crema), sin el
bloque «Fuente y supuestos» ni el cálculo por proyecto, que la app no modela. Sin congelado y sin cuadrícula.

Columnas: A (3) de margen, B a D la tabla de presupuesto, E (16) de separación, F a H la de duración. Anchos
3, 14, 42, 30, 16, 16, 16 y 30.

Fila 4: dos bandas, «1. Presupuesto aprobado (USD)» (B a D) y «2. Duración planificada (meses)» (F a H).

| Puntaje | Hasta (USD, incluido) | Rango que aplica |
|---|---|---|
| 1 | `budgetRanges[0]` (`#,##0.00`, relleno crema) | «Hasta» límite 1 «USD» |
| 2 a 4 | `budgetRanges[1]` a `[3]` | «Más de» límite anterior «hasta» límite «USD» |
| 5 | «sin tope» | «Más de» `budgetRanges[3]` «USD» |

| Puntaje | Hasta (meses, incluido) | Rango que aplica |
|---|---|---|
| 1 | `durationRanges[0]` (relleno crema) | «Hasta» límite 1 «meses» |
| 2 a 4 | `durationRanges[1]` a `[3]` | «Más de» límite anterior «hasta» límite «meses» |
| 5 | «sin tope» | «Más de» `durationRanges[3]` «meses» |

Encabezados en la fila 5 y puntajes 1 a 5 en las filas 6 a 10. Fila 11 vacía.

Fila 12: banda «3. Pesos de los factores» (B a D). Fila 13, encabezado, con «Factor» combinando B y C:

| Factor | Peso |
|---|---|
| Impacto al negocio … Riesgo residual general (filas 14 a 23, orden del Anexo B) | `weights.<factor>` (formato `0 %`, relleno crema) |

Fila 25: «Origen de los parámetros» (B y C combinadas) y su valor en D: «equipo» o «por defecto (Anexo A)».

### 2. Proyectos

| # | Columna | Origen |
|---|---|---|
| 1 | ID proyecto | `id` |
| 2 | Proyecto | `general.name` |
| 3 | Dueño del negocio | `general.businessOwner` |
| 4 | Socio de negocio de TI | `general.itBusinessPartner` |
| 5 | Gerente de proyecto | `general.projectManager` |
| 6 | Fase actual | `general.phase` |
| 7 | Estado del proyecto | `general.status` |
| 8 | Inicio planificado del proyecto | `general.startDate` |
| 9 | Fin planificado del proyecto | `general.plannedEndDate` |
| 10 | Presupuesto aprobado (USD) | `general.approvedBudgetUsd` |
| 11 | Presupuesto ejecutado (USD) | `general.executedBudgetUsd` |
| 12 | % avance del cronograma | `general.scheduleProgressPct` |
| 13 | Próximo Punto de Control | calculado: `nextControlPoint` → nombre del PC, o «Todos los Puntos de Control aplicables aprobados» |
| 14 | Fecha del Punto de Control | calculado: `nextControlPoint` → fecha planificada |
| 15 | Decisión pendiente | `general.pendingDecision` |
| 16 | Comentario de estado | `general.statusComment` |
| 17 | Tipo de proyecto | `general.projectType` |
| 18 | Nivel de gobierno | calculado: `classify` → nivel, o «Sin clasificar» |
| 19 | Patrocinador | `general.sponsor` *(nueva)* |
| 20 | Ubicación | `general.location` *(nueva)* |

### 3. Clasificación

| # | Columna | Origen |
|---|---|---|
| 1 | ID proyecto | `id` |
| 2 | Proyecto | `general.name` |
| 3 | Impacto al negocio | `classification.factors.businessImpact` |
| 4 | Presupuesto | calculado: `classify` → puntaje de presupuesto (1-5) |
| 5 | Complejidad tecnológica | puntaje efectivo: si `techForced`, `classification.factors.techComplexity`; si no, el derivado de la lista (`techScoreFor(n)`, vacío si la lista no se evaluó) |
| 6 | Duración | calculado: `classify` → puntaje de duración (1-5) |
| 7 | Complejidad de implementación | `classification.factors.implementationComplexity` |
| 8 | Dependencias | `classification.factors.dependencies` |
| 9 | Criticidad operacional | `classification.factors.operationalCriticality` |
| 10 | Número de áreas involucradas | `classification.factors.areasInvolved` |
| 11 | Número de proveedores | `classification.factors.vendorCount` |
| 12 | Riesgo residual general | `classification.factors.residualRisk` |
| 13 | Ciberseguridad | `classification.anchors.cyber` |
| 14 | Impacto OT | `classification.anchors.ot` |
| 15 | Impacto regulatorio | `classification.anchors.regulatory` |
| 16 | Continuidad de negocio | `classification.anchors.continuity` |
| 17 | Puntaje ponderado | calculado: `classify` → puntaje (2 decimales) |
| 18 | Nivel por puntaje | calculado: `classify` |
| 19 | Nivel por anclas | calculado: `classify` |
| 20 | Nivel de gobierno final | calculado: `classify` → nivel, o «Sin clasificar» |
| 21 | Tipo de proyecto | `general.projectType` |
| 22 | Lista de complejidad tecnológica | `classification.techChecklist` como cadena de seis 0/1 (p. ej. `010110`; vacía si no se evaluó) *(nueva)* |

### 4. Puntos de Control (7 filas, PC1 a PC7)

| # | Columna | Origen |
|---|---|---|
| 1 | ID proyecto | `id` |
| 2 | Proyecto | `general.name` |
| 3 | Punto de Control | calculado: nombre PULSE («PC1 Listo para el kickoff»…) |
| 4 | Fecha planificada | `controlPoints[].plannedDate` |
| 5 | Fecha real | `controlPoints[].actualDate` |
| 6 | Modo de aprobación | calculado: `controlPoints` → «Visto bueno ágil», «Reunión breve» o «Formal»; «No aplica» si el PC no aplica |
| 7 | Decisión | `controlPoints[].decision` |
| 8 | Quién aprueba | `controlPoints[].approver`; si está vacío, calculado: aprobadores del Anexo C |
| 9 | Conformidad Ciber/OT | `controlPoints[].cyberOtConformity` |
| 10 | Condiciones u observaciones | `controlPoints[].notes` |

### 5. Hitos

| # | Columna | Origen |
|---|---|---|
| 1 | ID proyecto | `id` |
| 2 | Proyecto | `general.name` |
| 3 | ID hito | `milestones[].milestoneId` |
| 4 | Hito | `milestones[].name` |
| 5 | Responsable | `milestones[].owner` |
| 6 | Fecha | `milestones[].date` |
| 7 | Criterio de aceptación | `milestones[].acceptanceCriteria` |
| 8 | Estado | `milestones[].status` |

### 6. RAID

| # | Columna | Origen |
|---|---|---|
| 1 | ID proyecto | `id` |
| 2 | Proyecto | `general.name` |
| 3 | ID | `raid[].itemId` |
| 4 | Tipo | `raid[].type` |
| 5 | Descripción | `raid[].description` |
| 6 | Probabilidad (1-5) | `raid[].probability` |
| 7 | Impacto (1-5) | `raid[].impact` |
| 8 | Puntaje | calculado: `riskLevel` → probabilidad × impacto |
| 9 | Nivel de escalamiento | calculado: `riskLevel` → Bajo, Medio o Alto |
| 10 | Responsable | `raid[].owner` |
| 11 | Mitigación | `raid[].mitigation` |
| 12 | Disparador | `raid[].triggerEvent` |
| 13 | Contingencia | `raid[].contingency` |
| 14 | Fecha de revisión | `raid[].reviewDate` |
| 15 | Estado | `raid[].status` |
| 16 | Ancla afectada | `raid[].affectedAnchor` → «Ciberseguridad», «Impacto OT», «Impacto regulatorio» o «Continuidad de negocio» *(nueva)* |

### 7. Pruebas

| # | Columna | Origen |
|---|---|---|
| 1 | ID proyecto | `id` |
| 2 | Proyecto | `general.name` |
| 3 | ID | `tests[].testId` |
| 4 | Caso de prueba | `tests[].name` |
| 5 | Resultado | `tests[].result` |
| 6 | Severidad si falla | `tests[].severity` |
| 7 | Comentario | `tests[].comment` |
| 8 | Fecha programada | `tests[].scheduledDate` *(2.4)* |
| 9 | Fecha de ejecución | `tests[].executedDate` *(2.4)* |

### 8. Beneficios

| # | Columna | Origen |
|---|---|---|
| 1 | ID proyecto | `id` |
| 2 | Proyecto | `general.name` |
| 3 | Beneficio | `benefits[].name` |
| 4 | Tipo de beneficio | `benefits[].type` |
| 5 | KPI | `benefits[].kpi` |
| 6 | Línea base | `benefits[].baseline` |
| 7 | Meta | `benefits[].target` |
| 8 | Fecha de medición | `benefits[].measurementDate` |
| 9 | Valor real medido | `benefits[].actual` |
| 10 | % avance hacia meta | calculado: `benefitProgress` |
| 11 | Estado | `benefits[].status` |

### 9. Listas

Valores permitidos de las listas desplegables, una columna por lista (ver «Hoja Listas» más abajo).
Título en A1 (Calibri 12, negrita), encabezados en la fila 3 y valores desde la fila 4. Las listas desplegables
de las hojas de datos apuntan a estos rangos.

## Hoja oculta `_meta`

Dos columnas, `clave` y `valor`, una fila por dato (principio 3b). La hoja queda **oculta** (no «muy oculta»:
el equipo puede verla si quiere).

| clave | valor |
|---|---|
| schemaVersion | `1` |
| type | `pmo-proyecto` |
| projectId | `id` |
| author | usuario de Windows de la sesión |
| generatedAt | fecha y hora ISO de la exportación |

## Disposición y estilo

Valores medidos en el libro original (`PULSE_Datos_de_Proyectos`), con exceljs, no de memoria. Los colores van
en RGB sin `#`. La app **no** replica los formatos de número del original (`dd/mm/yyyy`, `$#,##0`, `0%`,
`#,##0.##`): mantiene los de «Reglas generales».

### Colores y fuentes

| Elemento | Valor |
| --- | --- |
| Título: color | 403E3E |
| Título: fuente | Cambria 16 negrita |
| Subtítulo: color | 5C5A59 |
| Subtítulo: fuente | Calibri 10 cursiva |
| Encabezado: relleno | EF6600 |
| Encabezado: texto | FFFFFF |
| Encabezado: fuente | Calibri 10 negrita |
| Borde | DCDBD9 |
| Dato: color | 403E3E |
| Dato: fuente | Calibri 10 |
| Calculada: relleno | F8F7F5 |
| Calculada: texto | 5C5A59 |
| Peso: relleno | FFEBD1 |
| Peso: texto | B24B00 |
| Alerta (rojo) | C23B32 |
| Atención (ámbar) | C97F13 |
| Bien (verde) | 2E8B57 |
| Neutro (gris) | 5C5A59 |
| En riesgo (naranja) | B8501E |
| Alto de fila: título | 33,75 |
| Alto de fila: subtítulo | 15 |
| Alto de fila: encabezado | 31,5 |

Encabezado: negrita, alineado al centro en vertical, con ajuste de texto y borde fino de color «Borde» en las
cuatro caras. Datos: alineados arriba, con el mismo borde; las columnas de texto largo llevan ajuste de texto.
Las columnas **calculadas** llevan relleno y texto grises. Los pesos y límites editables de Parámetros y la fila 3
de Clasificación llevan relleno y texto de «Peso», en negrita y centrados.

### Hojas: pestaña, congelado y cuadrícula

Congelado: las columnas y filas indicadas quedan fijas (el encabezado de la fila 4 y las columnas de
identificación). «Hasta la fila» es la última fila que cubren el formato condicional y las validaciones
(la capacidad de la hoja en el original, no el número de filas escritas).

| Hoja | Pestaña | Columnas congeladas | Filas congeladas | Cuadrícula | Hasta la fila |
| --- | --- | --- | --- | --- | --- |
| Parámetros | 7030A0 | 0 | 0 | no | — |
| Proyectos | FF8800 | 7 | 4 | sí | 44 |
| Clasificación | FF8800 | 2 | 4 | sí | 44 |
| Puntos de Control | FF8800 | 2 | 4 | sí | 304 |
| Hitos | FF8800 | 2 | 4 | sí | 304 |
| RAID | FF8800 | 2 | 4 | sí | 304 |
| Pruebas | FF8800 | 2 | 4 | sí | 304 |
| Beneficios | FF8800 | 2 | 4 | sí | 154 |
| Listas | 002060 | 0 | 0 | sí | — |

`_meta` queda oculta y sin color de pestaña. Las hojas de datos llevan Filtro automático sobre el encabezado.

### Títulos

| Hoja | Título | Subtítulo |
| --- | --- | --- |
| Proyectos | PULSE — Proyectos del portafolio | Una fila por proyecto. El ID debe ser único (ejemplo: P-001). Las celdas grises se calculan solas. Actualice avance, presupuesto, decisión y comentario en cada revisión. |
| Clasificación | PULSE — Clasificación de proyectos | Puntaje 1 (mínimo) a 5 (máximo). Presupuesto y Duración se calculan desde los rangos de la hoja Parámetros. El nivel final es el mayor entre el nivel por puntaje y el nivel por anclas. |
| Puntos de Control | PULSE — Puntos de Control | Un Punto de Control por fase (siete en total). Registre la fecha planificada, el modo de aprobación, la decisión y, si hay ancla de Ciberseguridad u OT activa, la conformidad de esos equipos en PC2 a PC5. |
| Hitos | PULSE — Hitos y Puntos de Control | Cronograma estructurado de todos los proyectos. Elija el ID del proyecto de la lista. Una fila por hito. |
| RAID | PULSE — RAID vivo del portafolio | Riesgos, incidencias, dependencias y supuestos de todos los proyectos. Puntaje = probabilidad × impacto. Bajo 1–6, Medio 7–14, Alto 15–25. |
| Pruebas | PULSE — Verificación de pruebas | Casos de prueba de cada proyecto. Ningún defecto de severidad Crítica o Alta puede quedar abierto al aprobar PC4 (Listo para Desplegar) ni PC5 (Listo para Operar). |
| Beneficios | PULSE — Registro de beneficios | Beneficios esperados de cada proyecto. Elija el tipo de la lista. Solo se actualiza el valor real medido; el avance hacia la meta se calcula solo. |

El subtítulo de Clasificación y el de Beneficios se acortaron respecto al original porque aquel mencionaba las
hojas «Guía de calificación» y «Tipos de beneficio», que el libro exportado no incluye.

### Anchos y tipo de columna

| Hoja | Columna | Ancho | Tipo | Ajuste de texto |
| --- | --- | --- | --- | --- |
| Proyectos | ID proyecto | 11 | dato | no |
| Proyectos | Proyecto | 34 | dato | sí |
| Proyectos | Dueño del negocio | 22 | dato | no |
| Proyectos | Socio de negocio de TI | 22 | dato | no |
| Proyectos | Gerente de proyecto | 22 | dato | no |
| Proyectos | Fase actual | 22 | dato | no |
| Proyectos | Estado del proyecto | 14 | dato | no |
| Proyectos | Inicio planificado del proyecto | 13 | dato | no |
| Proyectos | Fin planificado del proyecto | 13 | dato | no |
| Proyectos | Presupuesto aprobado (USD) | 15 | dato | no |
| Proyectos | Presupuesto ejecutado (USD) | 15 | dato | no |
| Proyectos | % avance del cronograma | 12 | dato | no |
| Proyectos | Próximo Punto de Control | 24 | dato | no |
| Proyectos | Fecha del Punto de Control | 13 | dato | no |
| Proyectos | Decisión pendiente | 44 | dato | sí |
| Proyectos | Comentario de estado | 52 | dato | sí |
| Proyectos | Tipo de proyecto | 24 | dato | no |
| Proyectos | Nivel de gobierno | 14 | calculada | no |
| Proyectos | Patrocinador | 22 | dato | no |
| Proyectos | Ubicación | 22 | dato | no |
| Clasificación | ID proyecto | 11 | dato | no |
| Clasificación | Proyecto | 30 | calculada | no |
| Clasificación | Impacto al negocio | 13 | dato | no |
| Clasificación | Presupuesto | 13 | calculada | no |
| Clasificación | Complejidad tecnológica | 13 | dato | no |
| Clasificación | Duración | 13 | calculada | no |
| Clasificación | Complejidad de implementación | 13 | dato | no |
| Clasificación | Dependencias | 13 | dato | no |
| Clasificación | Criticidad operacional | 13 | dato | no |
| Clasificación | Número de áreas involucradas | 13 | dato | no |
| Clasificación | Número de proveedores | 13 | dato | no |
| Clasificación | Riesgo residual general | 13 | dato | no |
| Clasificación | Ciberseguridad | 13 | dato | no |
| Clasificación | Impacto OT | 13 | dato | no |
| Clasificación | Impacto regulatorio | 13 | dato | no |
| Clasificación | Continuidad de negocio | 13 | dato | no |
| Clasificación | Puntaje ponderado | 12 | calculada | no |
| Clasificación | Nivel por puntaje | 11 | calculada | no |
| Clasificación | Nivel por anclas | 11 | calculada | no |
| Clasificación | Nivel de gobierno final | 16 | calculada | no |
| Clasificación | Tipo de proyecto | 24 | calculada | no |
| Clasificación | Lista de complejidad tecnológica | 24 | dato | no |
| Puntos de Control | ID proyecto | 11 | dato | no |
| Puntos de Control | Proyecto | 30 | calculada | no |
| Puntos de Control | Punto de Control | 36 | dato | no |
| Puntos de Control | Fecha planificada | 13 | dato | no |
| Puntos de Control | Fecha real | 13 | dato | no |
| Puntos de Control | Modo de aprobación | 17 | dato | no |
| Puntos de Control | Decisión | 22 | dato | no |
| Puntos de Control | Quién aprueba | 34 | dato | sí |
| Puntos de Control | Conformidad Ciber/OT | 18 | dato | no |
| Puntos de Control | Condiciones u observaciones | 52 | dato | sí |
| Hitos | ID proyecto | 11 | dato | no |
| Hitos | Proyecto | 30 | calculada | no |
| Hitos | ID hito | 8 | dato | no |
| Hitos | Hito | 42 | dato | sí |
| Hitos | Responsable | 20 | dato | no |
| Hitos | Fecha | 13 | dato | no |
| Hitos | Criterio de aceptación | 46 | dato | sí |
| Hitos | Estado | 13 | dato | no |
| RAID | ID proyecto | 11 | dato | no |
| RAID | Proyecto | 30 | calculada | no |
| RAID | ID | 6 | dato | no |
| RAID | Tipo | 12 | dato | no |
| RAID | Descripción | 46 | dato | sí |
| RAID | Probabilidad (1-5) | 11 | dato | no |
| RAID | Impacto (1-5) | 10 | dato | no |
| RAID | Puntaje | 9 | calculada | no |
| RAID | Nivel de escalamiento | 13 | calculada | no |
| RAID | Responsable | 20 | dato | no |
| RAID | Mitigación | 40 | dato | sí |
| RAID | Disparador | 34 | dato | sí |
| RAID | Contingencia | 34 | dato | sí |
| RAID | Fecha de revisión | 13 | dato | no |
| RAID | Estado | 14 | dato | no |
| RAID | Ancla afectada | 20 | dato | no |
| Pruebas | ID proyecto | 11 | dato | no |
| Pruebas | Proyecto | 30 | calculada | no |
| Pruebas | ID | 6 | dato | no |
| Pruebas | Caso de prueba | 46 | dato | sí |
| Pruebas | Resultado | 12 | dato | no |
| Pruebas | Severidad si falla | 13 | dato | no |
| Pruebas | Comentario | 50 | dato | sí |
| Pruebas | Fecha programada | 13 | dato | no |
| Pruebas | Fecha de ejecución | 13 | dato | no |
| Beneficios | ID proyecto | 11 | dato | no |
| Beneficios | Proyecto | 30 | calculada | no |
| Beneficios | Beneficio | 40 | dato | sí |
| Beneficios | Tipo de beneficio | 26 | dato | sí |
| Beneficios | KPI | 32 | dato | sí |
| Beneficios | Línea base | 11 | dato | no |
| Beneficios | Meta | 11 | dato | no |
| Beneficios | Fecha de medición | 13 | dato | no |
| Beneficios | Valor real medido | 12 | dato | no |
| Beneficios | % avance hacia meta | 12 | calculada | no |
| Beneficios | Estado | 14 | dato | no |

### Formato condicional

Texto en negrita y de color. «Cuando» es `= Valor` (la celda es igual) o `empieza con ⚠` (aviso). Las reglas
de aviso «⚠» del original salen de fórmulas de búsqueda que la app no tiene (su ID de proyecto siempre existe):
se dejan igual, no estorban.

| Hoja | Columna | Cuando | Color |
| --- | --- | --- | --- |
| Proyectos | Nivel de gobierno | = Sin clasificar | rojo |
| Clasificación | Proyecto | empieza con ⚠ | rojo |
| Clasificación | Presupuesto | empieza con ⚠ | rojo |
| Clasificación | Duración | empieza con ⚠ | rojo |
| Clasificación | Nivel de gobierno final | = Estratégico | rojo |
| Clasificación | Nivel de gobierno final | = Estándar | ámbar |
| Clasificación | Nivel de gobierno final | = Simple | verde |
| Puntos de Control | Proyecto | empieza con ⚠ | rojo |
| Puntos de Control | Decisión | = No aprobar | rojo |
| Puntos de Control | Decisión | = En espera | ámbar |
| Puntos de Control | Decisión | = Aprobar con condiciones | ámbar |
| Puntos de Control | Decisión | = Aprobar | verde |
| Puntos de Control | Decisión | = Pendiente | gris |
| Puntos de Control | Conformidad Ciber/OT | = Veto | rojo |
| Puntos de Control | Conformidad Ciber/OT | = Con observaciones | ámbar |
| Puntos de Control | Conformidad Ciber/OT | = Conforme | verde |
| Hitos | Proyecto | empieza con ⚠ | rojo |
| Hitos | Estado | = Crítico | rojo |
| Hitos | Estado | = En riesgo | naranja |
| Hitos | Estado | = Atención | ámbar |
| Hitos | Estado | = Saludable | verde |
| Hitos | Estado | = Completado | gris |
| RAID | Proyecto | empieza con ⚠ | rojo |
| RAID | Nivel de escalamiento | = Alto | rojo |
| RAID | Nivel de escalamiento | = Medio | ámbar |
| RAID | Nivel de escalamiento | = Bajo | verde |
| RAID | Estado | = Materializado | rojo |
| RAID | Estado | = Cerrado | gris |
| Pruebas | Proyecto | empieza con ⚠ | rojo |
| Pruebas | Resultado | = No pasa | rojo |
| Pruebas | Resultado | = Pasa | verde |
| Pruebas | Resultado | = Pendiente | gris |
| Beneficios | Proyecto | empieza con ⚠ | rojo |

### Listas desplegables y validaciones

Cada regla cubre de la fila 5 a «Hasta la fila» de su hoja. Permiten celda vacía y muestran el mensaje con el
título «Valor no permitido». Las listas toman sus valores de la hoja Listas o de la columna A de Proyectos.
«Tipo de proyecto», «Estado» de Beneficios y «Próximo Punto de Control» son texto libre o calculado en la app:
la lista solo ayuda a quien edite el libro, no marca los valores que ya trae.

| Hoja | Columna | Regla | Origen | Mensaje |
| --- | --- | --- | --- | --- |
| Proyectos | Fase actual | lista | `Listas!$A$4:$A$10` | Use un valor de la lista o el rango indicado. |
| Proyectos | Estado del proyecto | lista | `Listas!$B$4:$B$6` | Use un valor de la lista o el rango indicado. |
| Proyectos | Próximo Punto de Control | lista | `Listas!$C$4:$C$10` | Use un valor de la lista o el rango indicado. |
| Proyectos | Tipo de proyecto | lista | `Listas!$N$4:$N$15` | Elija un tipo de la lista. Solo ordena el portafolio: no cambia el nivel de gobierno. |
| Proyectos | % avance del cronograma | decimal 0-1 | — | Escriba un porcentaje entre 0% y 100%. |
| Clasificación | ID proyecto | lista | `Proyectos!$A$5:$A$44` | Use un valor de la lista o el rango indicado. |
| Clasificación | Impacto al negocio | entero 1-5 | — | Escriba un número entero del 1 al 5. |
| Clasificación | Presupuesto | entero 1-5 | — | Escriba un número entero del 1 al 5. |
| Clasificación | Complejidad tecnológica | entero 1-5 | — | Escriba un número entero del 1 al 5. |
| Clasificación | Duración | entero 1-5 | — | Escriba un número entero del 1 al 5. |
| Clasificación | Complejidad de implementación | entero 1-5 | — | Escriba un número entero del 1 al 5. |
| Clasificación | Dependencias | entero 1-5 | — | Escriba un número entero del 1 al 5. |
| Clasificación | Criticidad operacional | entero 1-5 | — | Escriba un número entero del 1 al 5. |
| Clasificación | Número de áreas involucradas | entero 1-5 | — | Escriba un número entero del 1 al 5. |
| Clasificación | Número de proveedores | entero 1-5 | — | Escriba un número entero del 1 al 5. |
| Clasificación | Riesgo residual general | entero 1-5 | — | Escriba un número entero del 1 al 5. |
| Clasificación | Ciberseguridad | entero 1-5 | — | Escriba un número entero del 1 al 5. |
| Clasificación | Impacto OT | entero 1-5 | — | Escriba un número entero del 1 al 5. |
| Clasificación | Impacto regulatorio | entero 1-5 | — | Escriba un número entero del 1 al 5. |
| Clasificación | Continuidad de negocio | entero 1-5 | — | Escriba un número entero del 1 al 5. |
| Puntos de Control | ID proyecto | lista | `Proyectos!$A$5:$A$44` | El ID debe existir en la hoja Proyectos. |
| Puntos de Control | Punto de Control | lista | `Listas!$C$4:$C$10` | Elija un Punto de Control de la lista. |
| Puntos de Control | Modo de aprobación | lista | `Listas!$D$4:$D$6` | Elija un modo de la lista. |
| Puntos de Control | Decisión | lista | `Listas!$E$4:$E$8` | Elija una decisión de la lista. |
| Puntos de Control | Conformidad Ciber/OT | lista | `Listas!$F$4:$F$8` | Elija un valor de la lista. |
| Hitos | ID proyecto | lista | `Proyectos!$A$5:$A$44` | El ID debe existir en la hoja Proyectos. |
| Hitos | Estado | lista | `Listas!$K$4:$K$8` | Use un valor de la lista o el rango indicado. |
| RAID | ID proyecto | lista | `Proyectos!$A$5:$A$44` | El ID debe existir en la hoja Proyectos. |
| RAID | Tipo | lista | `Listas!$G$4:$G$7` | Use un valor de la lista o el rango indicado. |
| RAID | Estado | lista | `Listas!$H$4:$H$7` | Use un valor de la lista o el rango indicado. |
| RAID | Probabilidad (1-5) | entero 1-5 | — | Escriba un entero del 1 al 5. |
| RAID | Impacto (1-5) | entero 1-5 | — | Escriba un entero del 1 al 5. |
| Pruebas | ID proyecto | lista | `Proyectos!$A$5:$A$44` | El ID debe existir en la hoja Proyectos. |
| Pruebas | Resultado | lista | `Listas!$I$4:$I$6` | Use un valor de la lista o el rango indicado. |
| Pruebas | Severidad si falla | lista | `Listas!$J$4:$J$8` | Use un valor de la lista o el rango indicado. |
| Beneficios | ID proyecto | lista | `Proyectos!$A$5:$A$44` | El ID debe existir en la hoja Proyectos. |
| Beneficios | Tipo de beneficio | lista | `Listas!$M$4:$M$10` | Elija un tipo de la lista. |
| Beneficios | Estado | lista | `Listas!$L$4:$L$7` | Use un valor de la lista o el rango indicado. |

### Hoja Listas

| Columna | Encabezado | Valores |
| --- | --- | --- |
| A | Fases | Descubrimiento; Inicio; Planificación; Ejecución; Despliegue; Cierre; Realización de Beneficios |
| B | Estado del proyecto | Activo; En pausa; Cerrado |
| C | Punto de Control | PC1 Listo para el kickoff; PC2 Listo para iniciar la planificación; PC3 Listo para Ejecutar; PC4 Listo para Desplegar; PC5 Listo para Operar; PC6 Listo para Cerrar; PC7 Beneficios Confirmados |
| D | Modo de aprobación | Visto bueno ágil; Reunión breve; Formal |
| E | Decisión del Punto de Control | Pendiente; Aprobar; Aprobar con condiciones; En espera; No aprobar |
| F | Conformidad Ciber/OT | No aplica; Pendiente; Conforme; Con observaciones; Veto |
| G | Tipo RAID | Riesgo; Incidencia; Dependencia; Supuesto |
| H | Estado RAID | Abierto; En mitigación; Cerrado; Materializado |
| I | Resultado de prueba | Pasa; No pasa; Pendiente |
| J | Severidad | Crítica; Alta; Media; Baja; N-A |
| K | Estado del hito | Saludable; Atención; En riesgo; Crítico; Completado |
| L | Estado del beneficio | Realizado; Parcial; No realizado; En medición |
| M | Tipo de beneficio | Reducción de ineficiencias; Incremento de margen; Ahorro de costos; Prevención de pérdidas; Cumplimiento normativo; Mejora del servicio y la experiencia; Mejor información y decisiones |
| N | Tipo de proyecto | Analítica; Redes OT; Tecnología e innovación; Aplicaciones; Telecomunicaciones; Oficina de proyectos; Infraestructura; Servicios TI; Ciberseguridad; Presupuesto; Gerencia de sistemas; Otros |

Los nombres de Punto de Control son los de la app («PC1 Listo para el kickoff»), con espacio y no con raya,
para que coincidan con lo que escribe el exportador en la columna «Punto de Control».

## Lo que se confirmó contra el libro PULSE

El paquete de contexto (§3.1) da las columnas capturadas y calculadas de cada hoja, pero **no siempre su
posición**. El responsable aprobó la versión anterior de esta página el 2026-12-04
(`02-DOCS/wiki/sdd/decisions.md`) y el diseño de la fase C el 2026-12-05.

## Dudas de diseño para el responsable

Al medir el libro original aparecieron diferencias de **nombre y posición** con lo ya aprobado. No se cambiaron
(es decisión de diseño); si el Tablero original lee por nombre, conviene corregirlas:

1. **Proyectos:** en el original, «Nivel de gobierno» es la columna 17 y «Tipo de proyecto» la 18; aquí van al
   revés.
2. **Clasificación:** el original llama a las anclas «Ancla: Ciberseguridad», «Ancla: Impacto OT», «Ancla:
   Impacto regulatorio» y «Ancla: Continuidad de negocio»; aquí van sin el prefijo.
3. **Puntos de Control:** el original escribe «PC1 – Listo para el kickoff» (con raya); la app escribe «PC1
   Listo para el kickoff».
4. **Filas con formato:** el original trae las filas vacías ya con borde hasta su capacidad (40 u 300). El
   exportado da formato solo a las filas con datos: una fila que el equipo agregue a mano no tendrá borde.


## Cambios por pmo-cronograma (versión 2 del libro) — fusionado 2026-12-09

Fusión de §1 de [cambios-excel-proyecto-y-copia](cambios-excel-proyecto-y-copia.md) (spec [pmo-cronograma](../sdd/specs/pmo-cronograma.md), CR-29, CR-31). Lo que dice esta página
sigue valiendo para todo lo demás; estas filas la enmiendan. Lo escribe `src/modules/pmo/export/` (`sheets.ts`,
`format.ts`, `style.ts`).

| Sección de esta página | Antes (v1) | Ahora (v2) |
|---|---|---|
| *Columnas nuevas* | Patrocinador, Ubicación, Lista de complejidad tecnológica, Ancla afectada | se suman «Origen del % de avance» (Proyectos, columna 21) y «Origen» (Hitos, columna 9), al final de su hoja |
| *2. Proyectos*, «% avance del cronograma» | captura | **valor vigente**: con cronograma, el avance global calculado (`0 %`); sin cronograma, el de referencia; vacío si no hay ninguno |
| *2. Proyectos*, «Origen del % de avance» | — | «Del cronograma» · «Referencia (capturado a mano)» · vacío si el % está vacío |
| *5. Hitos*, filas | una por hito capturado | una por **hito vigente**: con cronograma, tareas con Hito = Sí (ID, actividad, responsable, fin planificado, criterio de aceptación, estado calculado con la fecha de corte del cronograma); sin cronograma, los de referencia. Con tareas pero ningún hito, la hoja va sin filas |
| *5. Hitos*, «Origen» | — | «Del cronograma» o «Referencia (capturado a mano)» |
| *Hoja oculta `_meta`* | `schemaVersion` 1 | `schemaVersion` 2 (el Tablero y la importación leen 1 y 2 sin aviso) |
| *Anchos y tipo de columna* | «% avance del cronograma» dato; Hitos (columnas 3 a 8) dato | «% avance» **calculada**; Hitos **calculada** con cronograma, dato sin él; columnas nuevas de ancho 24, calculadas |
| *Listas desplegables y validaciones* | % avance decimal 0-1; Hitos › Estado en lista | se quita la validación del % (ya no se captura); Estado sin lista con cronograma |
| *Formato condicional*, Hitos › Estado | 5 reglas | igual |

**Efecto en los lectores.** El Tablero ([formato-lectura-portafolio](formato-lectura-portafolio.md)) toma hitos y %
como vienen y ignora las columnas «Origen». «Importar desde Excel» ([importacion-excel](importacion-excel.md)) los
trae como **referencia**, nunca como tareas, y solo si el proyecto no tiene cronograma (CR-31). El libro v1 se sigue
leyendo (CR-47).

## Revisiones

- 2026-12-09 — Fusión de los cambios de la spec `pmo-cronograma` (versión 2 del libro; T361, CR-29, CR-31). Fuente aprobada:
  [cambios-excel-proyecto-y-copia](cambios-excel-proyecto-y-copia.md) §1.
