---
type: reference
title: Cambios por la transferencia y el cierre a la copia publicada, la recuperación, el Tablero y la base
description: Qué cambia: copia publicada v2 a v3 (data.transfer opcional y resumen informativo), lectura tolerante de una transferencia ilegible, recuperación, base local +1, Tablero (panel Transferencia y cierre, filtro listos para firmar, motivo de ilegible) y libro de transferencia reconocido en Datos. Condición previa (c) del principio 24.
tags: [pmo, transferencia, copia-publicada, portafolio, recuperacion]
timestamp: 2026-12-11T19:00:00Z
status: approved
---

# Cambios por la transferencia y el cierre: copia publicada, recuperación, Tablero y base

**Estado:** `approved — aprobada por el responsable el 2026-12-11` (principio 24 (c)). Con esta aprobación pueden empezar `plan` y, después, el exportador y la migración.

Describe **el cambio y su efecto** sobre formatos ya aprobados; **no edita** esas páginas (al implementar, cada
cambio se fusiona en su página con su revisión). Modelo: [modelo-transferencia-cierre](modelo-transferencia-cierre.md).
Excel: [formato-excel-transferencia](formato-excel-transferencia.md). Antecedente del mismo tipo de cambio para el
cronograma: [cambios-excel-proyecto-y-copia](cambios-excel-proyecto-y-copia.md).

| Fuente afectada | Sección |
|---|---|
| Copia publicada `pmo-proyecto/<ID>.json` (v2 → v3) | §1 |
| «Recuperar mis proyectos» | §2 |
| Base local (migración) | §3 |
| Lectura del portafolio ([formato-lectura-portafolio](formato-lectura-portafolio.md)) y Tablero | §4 |
| Excel del proyecto e importación ([formato-excel-pulse](formato-excel-pulse.md), [importacion-excel](importacion-excel.md)) | §5 |

## 1. Copia publicada (v2 → v3)

### 1.1 Forma antes y después

```text
v2: { meta: { module: "pmo-proyecto", schemaVersion: 2, ... }, paramsUsed, computed: {...},
      data: { general, classification, controlPoints[], milestones[], raid[], tests[], benefits[],
              schedule } }

v3: { meta: { module: "pmo-proyecto", schemaVersion: 3, ... }, paramsUsed,
      computed: { ...lo de v2,
                  transfer: { started, packagePct, criticalPending, openHigh, contractsDueSoon,
                              contractsExpired, verdictTransfer, verdictFinal } },  <- solo informativo
      data: { ...lo de v2,
              transfer: { delivery, phases[], groups[], points[], punchList[], contracts[],
                          indicators, signatures[6], lessons[], counters } | null } }  <- nuevo
```

| Parte | Antes (v2) | Después (v3) |
|---|---|---|
| `meta.schemaVersion` | `2` | `3` |
| `data.transfer` | — | **nuevo**, `null` si la pestaña nunca se abrió; si no, el modelo de [modelo-transferencia-cierre](modelo-transferencia-cierre.md) §2 |
| `computed.transfer` | — | resumen **informativo** (ningún lector lo toma como verdad; se recalcula al leer, §4) |
| Datos que vienen del proyecto | — | **no** se copian a `data.transfer` (ID, nombre, tipo, ubicación, gerente y patrocinador salen de `data.general`) |
| Cumplimiento del cronograma calculado | — | **no** se publica: se recalcula de `data.schedule` |
| Tamaño | tope 5 MB (`MAX_COPY_BYTES`) | igual. 80 puntos, 60 pendientes y 60 contratos suman del orden de 100 KB |

### 1.2 Cómo se publica
Cada guardado de la transferencia publica la copia, como cualquier sección, con las reglas de publicación segura del
2026-12-11 (nunca se pisa la copia de otra persona). Carpeta no disponible: queda guardado en la app y el proyecto
«Pendiente de publicar» (CA-17 de `pmo-proyecto`).

### 1.3 Cómo se leen las versiones

| Lector | Copia v1 | Copia v2 | Copia v3 | Versión desconocida |
|---|---|---|---|---|
| App nueva: Tablero | sin cronograma ni transferencia | con cronograma, sin transferencia | con ambos | «no se pudo leer», sin cambio |
| App nueva: recuperar | como hoy | como hoy | restaura también la transferencia | se lista con su motivo, sin cambio |
| App nueva: IDs ocupados | cuenta el ID | cuenta el ID | **debe** contar el ID | sigue ocupando el ID |
| App anterior (v2) | — | — | **rechaza** la v3 y no cuenta su ID | — |

*Despliegue (decidido 2026-12-11, Q-1 propuesta B):* la app publica **v2** mientras el proyecto no tenga transferencia y sube a **v3** solo al abrir la pestaña por primera vez. Una app que no conoce la v3 no ve esos proyectos; por eso solo quien use la pestaña exige que los demás actualicen.

### 1.4 Una transferencia ilegible no tumba el proyecto (CT-25)
Hoy una copia que no pasa la validación se rechaza completa. Para la transferencia se propone una validación **por
bloque**: el lector valida `data` sin `transfer`; si pasa, valida `data.transfer` aparte. Si `data.transfer` falla,
el proyecto se carga **con `transfer` ausente y un motivo** en español, y el Tablero lo muestra (§4.3). Los demás
proyectos no cambian. El contenido de `transfer` se trata como entrada no confiable (11 y 17): esquema estricto,
textos con tope de longitud, fechas ISO, enumeraciones cerradas, números finitos.

## 2. Recuperación («Recuperar mis proyectos»)

| Qué | Antes | Después |
|---|---|---|
| Copia v3 | — | restaura el proyecto, el cronograma y **la misma transferencia** (CT-18) |
| Copia v1 y v2 | restaura sin transferencia | igual: `transfer` queda ausente; la pestaña la creará al abrirse |
| Copia v3 con transferencia ilegible | — | restaura el proyecto **sin** la transferencia y lista el motivo; el archivo original no se toca |

## 3. Base local

La base sube una versión con migración probada (8a, CT-19): se agrega la transferencia como dato opcional del
proyecto, **sin crear ninguna** (los proyectos no tienen transferencia hasta abrir la pestaña). Ningún dato
existente cambia; salud, nivel, hitos, avance y Tablero quedan igual. Un borrador anterior se conserva intacto.

## 4. Lectura del portafolio y Tablero

### 4.1 Qué lee y qué recalcula

| Origen | Qué ve el Tablero de la transferencia |
|---|---|
| Copia v3 con `data.transfer` | resumen **recalculado al leer** con las reglas del modelo §4 y la **fecha de corte del Tablero** como «hoy» (contratos por vencer y vencidos) |
| Copia v3 sin `transfer` | «Sin transferencia: la pestaña no se ha abierto.» |
| Copia v3 con transferencia ilegible | motivo en español (§4.3) |
| Copia v1/v2, libros de portafolio y libros del proyecto | sin transferencia |

El Tablero **solo cuenta y avisa**: nivel, salud y PC se calculan igual que hoy (suposición validada).

### 4.2 Panel nuevo «Transferencia y cierre por proyecto» (boceto estados 38 y 39)
Tabla por proyecto: avance del paquete, críticos pendientes, pendientes Altos abiertos, contratos por vencer y
vencidos, y los veredictos de las dos actas (pastilla con glifo y texto; el de transferencia con su frase). Chips
**«Todos» / «Listos para firmar»**: «listos» = el veredicto de transferencia **o** el final en «SÍ» (CT-22). El panel
respeta los filtros del Tablero y la fecha de corte. **Rendimiento (CT-20, principio 22):** 200 proyectos con 80
puntos, 60 pendientes y 60 contratos cargan en ≤ 5 s; el cálculo es lineal por proyecto y se mide con una prueba.

### 4.3 Transferencia ilegible (boceto estado 40)
Aviso del Tablero «1 transferencia ilegible» con enlace a Datos y, en la fila del proyecto, el motivo. Textos nuevos:
- Fila: «Transferencia ilegible: el campo «paquete» de la copia publicada no tiene un formato que la app reconozca. El
  resto del proyecto se muestra con normalidad.» (el nombre del campo cambia según el motivo real).
- Aviso: «La copia publicada de P-030 trae una transferencia que no se pudo leer. El proyecto se muestra sin sus datos
  de cierre; los demás no cambian.»

### 4.4 Pestaña Datos
Un libro de transferencia exportado (`_meta` › `type` = `pmo-transferencia`) se **reconoce** y no se cuenta como
ilegible ni como libro de portafolio, igual que el libro de cronograma: Formato «Libro de transferencia (.xlsx)»,
proyectos 0, sin avisos. Un libro con «Proyectos» se lee como libro de portafolio, como hoy.

### 4.5 `PortfolioProject`
Agrega `transfer` (resumen recalculado o `null`) y `transferIssue` (motivo o `null`). El agregador no cambia la
salud. El resumen se calcula una vez por lectura y se recalcula si cambia la fecha de corte.

## 5. Excel del proyecto e importación

Sin cambios (suposición validada): la transferencia se exporta solo en su libro. La importación de proyectos
**ignora** hojas desconocidas; un libro de transferencia **no se importa** (fuera de alcance) y, si alguien lo elige
en «Importar desde Excel», recibe un rechazo *(texto nuevo propuesto: «Este es un libro de transferencia, no de
proyectos. La transferencia se captura en la app y no se importa.»)*.

## 6. Resumen de versiones

| Artefacto | Versión hoy | Versión nueva | Cómo se lee la anterior |
|---|---|---|---|
| Base local | la del cronograma | +1, con migración probada (8a) | migra sin crear transferencias (CT-19) |
| Copia publicada (`pmo-proyecto`) | 2 | **3** | v1 y v2: sin transferencia |
| Excel del proyecto (`_meta` `pmo-proyecto`) | 2 | **2** (sin cambio) | — |
| Excel de la transferencia (`_meta` `pmo-transferencia`) | — | **1** (artefacto nuevo) | no se importa |

Cada versión nueva lleva ejemplo en `fixtures/` y prueba que lo lee (8a): copia v3 con transferencia, v3 con
transferencia ilegible, v3 sin transferencia, una v2 y una base de la versión anterior.

## Preguntas abiertas

| # | Quién | Pregunta |
|---|---|---|
| Q-1 | R | **DECIDIDA 2026-12-11: propuesta B.** **Despliegue de la copia v3:** una app vieja rechaza las v3. Propuesta A: la app publica v3 siempre. Propuesta B (**recomendada**): publica v2 mientras el proyecto no tenga transferencia y sube a v3 solo al abrir la pestaña por primera vez, así solo quien la usa exige que los demás actualicen. |
| Q-2 | R | **Validación por bloque (§1.4):** ¿se aprueba que una transferencia ilegible no rechace el proyecto entero? Es la regla nueva más delicada. |
| Q-3 | R | **Panel aparte en el Tablero** (propuesta, boceto D8) o columnas dentro de «Estatus por proyecto». |
| Q-4 | R | **«Listo para firmar»** en el filtro: el de transferencia **o** el final (propuesta). |
| Q-5 | I | **`computed.transfer`:** ¿se publica informativo (propuesta, como el cronograma) o solo se recalcula? |
| Q-6 | I | **Texto de rechazo** de un libro de transferencia en «Importar desde Excel» (§5). |

## Criterios de la spec que cubre

CT-18 (copia y recuperación), CT-19 (migración), CT-20 (rendimiento), CT-21 y CT-22 (avisos y filtro), CT-25
(transferencia ilegible).

## Revisiones

| Fecha | Cambio | Pendiente |
|---|---|---|
| 2026-12-11 | Borrador tras la aprobación del boceto. | — |
| 2026-12-11 | Aprobada por el responsable. | Preguntas abiertas que pasan a decisión del plan. |
