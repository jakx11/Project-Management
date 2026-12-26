---
type: review
title: Revisión de cierre — plantas-cronograma (2.1.0)
description: Panel de tres refutadores sobre el cronograma precargado de plantas, sus hallazgos y cómo se cerró cada uno.
tags: [sdd, review, plantas, cronograma, v2.1.0]
timestamp: 2026-12-24T19:30:00Z
topic: sdd
slug: plantas-cronograma
source_state: f6f948e (clean)
---

# Revisión de cierre — plantas-cronograma

Spec: [specs/plantas-cronograma.md](../specs/plantas-cronograma.md) · Progreso: [progress](../progress/plantas-cronograma.md)

Tier 2 (`rsc risk`, clases `migrations`, `default`, `docs`). Panel de corrección, seguridad y pruebas, 2 de 3 rondas.
**Veredicto: APPROVE WITH NITS.** Quedan 3 preguntas para el responsable.

## Cuentas

- Ronda 1 (sobre `60fb541`): 18 reportados, 18 únicos.
- Ronda 2 (solo lo nuevo, sobre `daf89a9`): 5 más. Seguridad, sin hallazgos.
- Total en el libro de revisión: 22 únicos y 1 repetido. 15 corregidos, 4 intencionales, 2 sin relevancia, 1 aparcado.

El commit `f6f948e` (solo pruebas, respuesta a la ronda 2) no volvió a pasar por los refutadores. Se comprobó
rompiendo el código a propósito: las pruebas fallan en los cuatro casos.

## Hallazgos

| Hallazgo | Resultado |
|---|---|
| El Excel del proyecto mostraba 0 % «Del cronograma» en una planta sin avance (confirmado con `finding-verifier`) | Corregido, `d7289b8` |
| Plegar el paso con la fila nueva a medias la escondía e Insertar dejaba de responder | Corregido, `d7289b8` |
| Pruebas que no podían fallar: pasos, fila siguiente, navegación al paso plegado, impresión, «Calcular fechas», frase del Checklist | Corregido, `daf89a9` |
| La cabecera del e2e decía guardar PDF y Excel sin hacerlo | Corregido: el e2e imprime y guarda el PDF |
| La prueba del Excel solo miraba la etiqueta; faltaba el caso de solo-fin | Corregido, `f6f948e` |
| Pulsar la cabecera con la fila a medias pliega el paso al guardarla | Intencional: se pidió plegar |
| Las capturas muestran el usuario de Windows | Intencional: ya estaba en capturas y commits anteriores |
| Fechas al borde del año 9999 | Sin relevancia |
| Pruebas inestables con la máquina cargada | Sin relevancia: la batería completa pasa sin carga |
| Una app 2.0 ve 0 % en una planta precargada | Aparcado (S7) |
| CP-07 dice «Checklist» y la pantalla dice «Del Levantamiento» (dos hallazgos) | Intencional: el usuario decidió dejarlo (S4, 2026-12-24) |

Los hallazgos de pruebas no pasaron uno a uno por `finding-verifier`: cada uno se confirmó aplicando su mutante y
viendo fallar la prueba nueva.

El libro de revisión avisa de posibles huecos de evidencia en CP-07 y CP-06 por objeciones en las dos rondas. Eran
pruebas que faltaban, ya escritas; el criterio y su forma de demostrarlo no cambian.

## Cómo volver atrás

`git revert` de los commits de la rama. No hay cambios en la base ni en el formato de la copia publicada.
