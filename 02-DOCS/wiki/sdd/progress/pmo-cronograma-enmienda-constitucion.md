---
type: proposal
title: Propuesta de enmienda PATCH v2.1.1 de la constitución (pmo-cronograma)
description: Texto actual y texto nuevo de los principios 3b y 4c para que «los specs de importación» incluyan pmo-cronograma; entrada del registro y por qué es PATCH. Pendiente de ratificación del responsable.
tags: [sdd, constitution, pmo, cronograma]
timestamp: 2026-12-07T12:00:00Z
topic: sdd
status: ratificada
---

# Propuesta — Constitución v2.1.0 → v2.1.1 (PATCH)

> Estado: **ratificada el 2026-12-07 («Ratifico v2.1.1») y aplicada a `constitution.md`.** El responsable aprobó el
> 2026-12-07 preparar esta enmienda. La spec `pmo-cronograma` la pone como **condición previa**: debe estar
> ratificada antes de aprobar la spec.

## Motivo

La spec `pmo-cronograma` importa el libro heredado del cronograma (libro 25) a un proyecto. Hoy la constitución
nombra un solo spec de importación:

- 3b admite los formatos PULSE heredados «que defina **el** spec de importación».
- 4c dice que importar un libro a la base «sigue siendo asunto de **la** spec `pmo-importacion`».

Leídas al pie de la letra, solo `pmo-importacion` puede definir un formato heredado importable. La enmienda
reconoce que hay dos specs de importación, cada una con su formato heredado.

## Texto actual y texto nuevo

**Principio 3b (última frase de la regla)**

| Actual | Nuevo |
|---|---|
| Un Excel sin `_meta` válida no se importa como archivo de la app, salvo los formatos PULSE heredados que defina el spec de importación. | Un Excel sin `_meta` válida no se importa como archivo de la app, salvo los formatos PULSE heredados que definan los specs de importación (`pmo-importacion` para el libro de portafolio y `pmo-cronograma` para el libro del cronograma). |

**Principio 4c (última frase)**

| Actual | Nuevo |
|---|---|
| Importar un libro a la base sigue siendo asunto de la spec `pmo-importacion` (3b). | Importar un libro a la base sigue siendo asunto de los specs de importación, `pmo-importacion` y `pmo-cronograma` (3b). |

**Encabezado**

| Actual | Nuevo |
|---|---|
| `version: v2.1.0` | `version: v2.1.1` |
| `> Versión: v2.1.0 · Ratificada: 2026-12-02 · Última enmienda: 2026-12-05` | `> Versión: v2.1.1 · Ratificada: 2026-12-02 · Última enmienda: <fecha de ratificación>` |

Ningún otro principio ni la Definición de Hecho cambian. Las reglas de libro no confiable (4c, 11, 17) se aplican
igual al libro del cronograma.

## Entrada para el registro de enmiendas

```text
| <fecha> | v2.1.1 | PATCH. Ratificada por el responsable («<cita>»). 3b y 4c dicen «los specs de importación» (pmo-importacion y pmo-cronograma) en lugar de «el spec de importación» / «la spec pmo-importacion». | Spec pmo-cronograma: importar el libro heredado del cronograma (libro 25) a un proyecto. Precisión de texto: no cambia ninguna regla. |
```

## Por qué es PATCH

- No crea una regla nueva ni quita una. 3b ya admite formatos heredados definidos por una spec de importación; la
  enmienda solo dice que hay dos specs así.
- No cambia ninguna obligación de las fases ni de la Definición de Hecho. El libro 25 se trata con las mismas
  reglas de entrada no confiable que el libro de portafolio.
- No invalida nada construido: `pmo-importacion` y el Tablero no cambian.

**Riesgo de la clasificación.** Si el responsable considera que admitir un segundo formato heredado es una regla
nueva, la enmienda sería MINOR (v2.2.0). El texto propuesto es el mismo; solo cambian el número y la palabra del
registro.

## Para ratificar

El responsable responde con una frase explícita (por ejemplo, «Ratifico v2.1.1»). Después se edita
`constitution.md` con el texto de arriba y se añade la entrada al registro.
