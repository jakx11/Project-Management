---
type: review
title: Revisión de cierre — cambios-2-3 (2.3.0)
description: Hallazgos del panel de tres refutadores y qué se hizo con cada uno.
tags: [sdd, review]
timestamp: 2026-12-26T03:00:00Z
topic: sdd
slug: cambios-2-3
---

# Revisión de cierre — 2.3.0

Panel de corrección, seguridad y pruebas. Vuelta 1 sobre `8becbae`; vuelta 2, acotada a los arreglos,
sobre `fafc1be`.

## Vuelta 1

| Lente | Gravedad | Hallazgo | Resultado |
|---|---|---|---|
| Corrección | bloqueante | Importar una subtarea con un solo dato borraba fechas y avance de la tarea madre. | Corregido. |
| Corrección | menor | Cambiar un código para crear una subtarea borraba los datos de la madre. | Corregido. |
| Corrección | menor | Un cronograma guardado con códigos anidados perdía los datos de la madre al abrirlo. | Corregido. |
| Corrección | nit | Un guardado fallido quitaba «Deshacer». | Corregido. |
| Corrección | pregunta | Primera importación con datos solo en la fila resumen. | Decisión 15. |
| Seguridad | menor | Códigos de miles de dígitos congelaban la app (expresión regular cuadrática). | Corregido. |
| Seguridad | nit | La importación no limita a diez niveles. | Decisión 16. |
| Pruebas | 13 menores, 4 nit | Criterios sin prueba que los sujete y una comprobación que no podía fallar. | Pruebas añadidas (24 mutaciones mueren). |

## Vuelta 2

| Lente | Gravedad | Hallazgo | Resultado |
|---|---|---|---|
| Corrección | menor | Vaciar una subtarea y cambiar su código a la vez hacía volver los datos. | Corregido. |
| Corrección | menor | Deshacer una importación mostraba vacíos los datos heredados de la madre. | Corregido. |
| Corrección | nit | Heredaba la primera de la lista, no la de menor código. | Corregido. |
| Corrección | nit | Un borrado hecho mientras se guardaba perdía «Deshacer». | Corregido, sin prueba propia. |
| Seguridad | nit | Unos 2 s de espera con un libro hecho a mano de códigos muy anidados y largos. | Queda pendiente. |
| Pruebas | 5 menores, 1 nit | Arreglos de la vuelta 1 sin prueba que los sujete. | Pruebas añadidas (6 mutaciones mueren). |

Los arreglos de la vuelta 2 no tuvieron una tercera revisión; los cubren sus pruebas.
