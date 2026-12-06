---
type: reference
title: Formato del Excel exportado (PULSE, versión 1)
description: Hojas, columnas en orden y campo de origen de cada una del libro que genera «Exportar a Excel» (spec pmo-proyecto, CA-24, CA-32, CA-33). El exportador (T017) copia esta página.
tags: [pmo, excel, exportacion, pulse]
timestamp: 2026-12-04T22:00:00Z
---

# Formato del Excel exportado — PULSE v1

«Exportar a Excel» genera **un libro por proyecto** con el formato del libro de portafolio PULSE (paquete de
contexto §3.1). Esta página es la fuente del formato: el exportador (T017) copia las hojas y columnas tal
como están aquí, y su prueba compara celda a celda contra esta página (principio 24).

## Reglas generales

- **Una fila por registro.** Proyectos y Clasificación tienen una fila; las demás, una por PC, hito, RAID,
  prueba o beneficio. La fila 1 es el encabezado.
- **Solo valores, sin fórmulas ni macros** (principio 17). Lo calculado (nivel, puntaje, % avance, nivel de
  escalamiento…) se escribe como valor, calculado por la app al exportar.
- **Celda vacía** cuando el dato no está capturado o no se puede calcular. Nunca «0» en lugar de vacío.
- **Tipos de celda:** fechas como fecha de Excel con formato `aaaa-mm-dd`; montos en USD como número con
  formato `#,##0.00`; porcentajes como número con formato `0 %` (30 % se guarda como 0,3); calificaciones
  1-5 como número entero; textos como texto.
- **Origen** en las tablas: el nombre del campo en la app (`general.sponsor`, `raid[].probability`…), o
  **calculado** con la función del dominio que lo da.
- Columnas **nuevas** de la app que el libro PULSE no tiene (Patrocinador, Ubicación, Ancla afectada) van
  **al final** de su hoja, para no mover las columnas que el equipo ya conoce.

## Hojas visibles (8)

### 1. Proyectos

| # | Columna | Origen |
|---|---|---|
| 1 | ID proyecto | `id` |
| 2 | Proyecto | `general.name` |
| 3 | Dueño del Negocio | `general.businessOwner` |
| 4 | Socio de Negocio de TI | `general.itBusinessPartner` |
| 5 | Gerente de proyecto | `general.projectManager` |
| 6 | Fase actual | `general.phase` |
| 7 | Estado del proyecto | `general.status` |
| 8 | Fecha de inicio | `general.startDate` |
| 9 | Fecha fin planificada | `general.plannedEndDate` |
| 10 | Presupuesto aprobado (USD) | `general.approvedBudgetUsd` |
| 11 | Presupuesto ejecutado (USD) | `general.executedBudgetUsd` |
| 12 | % avance del cronograma | `general.scheduleProgressPct` |
| 13 | Próximo Punto de Control | calculado: `nextControlPoint` → nombre del PC, o «Todos los Puntos de Control aplicables aprobados» |
| 14 | Fecha del Punto de Control | calculado: `nextControlPoint` → fecha planificada |
| 15 | Decisión pendiente | `general.pendingDecision` |
| 16 | Comentario de estatus | `general.statusComment` |
| 17 | Tipo de proyecto | `general.projectType` |
| 18 | Nivel de gobierno | calculado: `classify` → nivel, o «Sin clasificar» |
| 19 | Patrocinador | `general.sponsor` *(nueva)* |
| 20 | Ubicación | `general.location` *(nueva)* |

### 2. Clasificación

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

### 3. Puntos de Control (7 filas, PC1 a PC7)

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

### 4. Hitos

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

### 5. RAID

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

### 6. Pruebas

| # | Columna | Origen |
|---|---|---|
| 1 | ID proyecto | `id` |
| 2 | Proyecto | `general.name` |
| 3 | ID | `tests[].testId` |
| 4 | Caso de prueba | `tests[].name` |
| 5 | Resultado | `tests[].result` |
| 6 | Severidad si falla | `tests[].severity` |
| 7 | Comentario | `tests[].comment` |

### 7. Beneficios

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

### 8. Parámetros (CA-33)

Los valores **con que se calculó el proyecto** (`paramsSnapshot`), los mismos que guarda su copia publicada en
`paramsUsed`. No son los parámetros actuales del equipo si cambiaron después.

Bloque 1 — rangos (filas 1 a 6):

| Puntaje | Presupuesto aprobado, hasta (USD, incluido) | Duración planificada, hasta (meses, incluido) |
|---|---|---|
| 1 | `budgetRanges[0]` | `durationRanges[0]` |
| 2 | `budgetRanges[1]` | `durationRanges[1]` |
| 3 | `budgetRanges[2]` | `durationRanges[2]` |
| 4 | `budgetRanges[3]` | `durationRanges[3]` |
| 5 | «más de» + `budgetRanges[3]` | «más de» + `durationRanges[3]` |

Fila 7 vacía. Bloque 2 — pesos (fila 8 encabezado, filas 9 a 18 en el orden del Anexo B):

| Factor | Peso |
|---|---|
| Impacto al negocio … Riesgo residual general | `weights.<factor>` (formato `0 %`) |

Fila 20: «Origen de los parámetros» y su valor: «equipo» o «por defecto (Anexo A)».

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

## Lo que se confirmó contra el libro PULSE

El paquete de contexto (§3.1) da las columnas capturadas y calculadas de cada hoja, pero **no siempre su
posición**. El responsable aprobó esta página el 2026-12-04 (`02-DOCS/wiki/sdd/decisions.md`), incluidos estos
puntos:

1. **Proyectos:** que *Nivel de gobierno* (calculado) va después de *Tipo de proyecto* (columna 18).
2. **Clasificación:** que los 10 factores siguen el orden de pesos del Anexo B (Presupuesto y Duración
   intercalados en las columnas 4 y 6) y que los calculados van al final, en este orden.
3. **RAID:** que *Puntaje* y *Nivel de escalamiento* van después de *Impacto* (columnas 8 y 9).
4. **Beneficios:** que *% avance hacia meta* va antes de *Estado* (columna 10).
5. **Parámetros:** que la estructura de rangos y pesos se parece lo bastante a la hoja Parámetros del libro.
6. **Nombres de columna:** que se escriben exactamente así (mayúsculas, tildes, paréntesis).

Si el libro cambia, se corrige **esta página** y el exportador la sigue.
