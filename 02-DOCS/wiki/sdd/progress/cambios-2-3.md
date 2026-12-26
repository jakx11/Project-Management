---
type: progress
title: Avance — Cambios de la revisión (2.3.0)
description: Decisiones tomadas en autopiloto que el usuario debe revisar.
tags: [sdd, progress]
timestamp: 2026-12-25T23:59:00Z
topic: sdd
slug: cambios-2-3
---

# Cambios 2.3.0 — cola de revisión

Spec: `../specs/cambios-2-3.md`. Plan: `../plans/cambios-2-3.md`.

Decisiones que la spec no fijaba. Cada una se puede cambiar.

| # | Decisión | Por qué | Si no le sirve |
|---|---|---|---|
| 1 | El orden numérico aplica dentro de la misma familia de códigos (`M-`, `P8-`, números, hermanas). Los demás códigos se quedan donde están. | Ordenar todo mezclaba cronogramas de 2.x. | Orden numérico global. |
| 2 | Si el fin calculado de una tarea queda antes del inicio, el fin queda vacío. | Nunca mostrar un rango imposible. | Mostrarlo y marcar error. |
| 3 | La primera subtarea hereda también la duración; heredar nunca contradice una fecha escrita. Al importar, los calculados del libro se ignoran en las tareas con subtareas. | La spec solo nombraba fechas y avance. | No heredar duración. |
| 4 | Un hito con subtareas sigue siendo hito. Solo los conteos y el avance usan las tareas sin subtareas. | La marca de hito es propia de la tarea. | Ocultar el hito padre. |
| 5 | En Gantt y Excel una subtarea se agrupa en la fase de su tarea principal. | Que la rama no se parta. | Agrupar por su propia fase. |
| 6 | El nombre de la tarea es un campo de varias líneas que crece. | Es la forma de verlo completo (CR-15). | Volver a una línea con ancho fijo. |
| 7 | La tecla Insertar agrega la tarea al final. Tras agregar una subtarea, el padre sigue activo. | La posición la define el código; permite agregar varias seguidas. | — |
| 8 | El diálogo de punto nuevo ya no adelanta el número. | El número depende de su posición en la lista. | Calcularlo al elegir grupo. |
| 9 | La línea base cuenta solo tareas sin subtareas. | Igual que los demás conteos. | Contar todas. |
| 10 | «Entregar el paquete a Operaciones» (actividad de planta) conserva la palabra «paquete». | Es un paquete de documentos, no la pestaña retirada. | Cambiarla. |
| 11 | En el Excel, «Fecha real o confirmada» pasa a «Fecha real». El nombre anterior se sigue reconociendo. | Par «Fecha planificada / Fecha real». | Conservar «o confirmada». |
| 12 | «Inicio de línea base» y «Fin de línea base» reemplazan a «Inicio base» y «Fin base». | Regla de pares de la spec. | — |
| 13 | Las columnas del libro de transferencia difieren del libro 27 en «Verificación»; el archivo de encabezados de prueba se actualizó. | La spec cambia el término también en Excel. | — |
| 14 | Al abrir un cronograma guardado cuya tarea madre tenía datos y sus subtareas ninguno, los datos pasan a la primera subtarea (con más hermanas sin avance, el % de la madre baja según la regla). | No perder lo guardado. | Dejar que el cálculo los borre. |
| 15 | En la primera importación, si solo la fila resumen del libro trae datos y sus subtareas ninguno, se ignoran (spec: «los valores calculados que traiga el libro se ignoran»). | Lo pide la spec; el libro conserva el dato. | Pasarlos a la primera subtarea. |
| 16 | La importación no hace cumplir el máximo de diez niveles; la app sí al capturar. | Solo afecta a un libro hecho a mano. | Saltar esas filas con un aviso. |
| 17 | Los roles («Gerente de Proyecto de Tecnología») y los nombres de PC y fases conservan sus mayúsculas; los textos del catálogo de más de 160 caracteres, los «es obligatorio», el aviso de eliminar proyecto, la ayuda de estado y el aviso de cambio de lista no se acortaron. | Son valores guardados, contenido del protocolo o avisos en los que cada dato importa. | Acortarlos. |
| 18 | «Dueño del negocio», «Socio de negocio de TI» y «Comentario de estado» también como encabezados de Excel (los anteriores se reconocen). Los valores sugeridos de responsable no cambian. | Mayúsculas y vocabulario de la spec. | Dejar los encabezados. |

