---
type: progress
title: Prueba manual de la importación desde Excel (T237)
description: Guía de unos 10 minutos para que el responsable pruebe la importación con un libro real, sin internet.
tags: [sdd, progress, pmo, importacion, prueba-manual]
timestamp: 2026-12-07T10:30:00Z
topic: sdd
slug: pmo-importacion
---

# Prueba manual de la importación (T237)

Esta prueba la hace una persona. Las pruebas automáticas usan libros sintéticos; aquí se prueba un libro **real** de un colaborador.
Tiempo: unos 10 minutos. Desconecta internet antes de empezar (AC15).

## Antes de empezar

1. Elige un libro `.xlsx` real de un colaborador y haz una **copia**. Prueba con la copia.
2. Usa una **carpeta del equipo de prueba**, no la real. La app publica copias en ella al importar.
3. Abre la app desde el worktree:

```powershell
cd "C:\Users\yankel.hernandez\Claude\PMO App pulse\.worktrees\spec-pmo-proyecto"; npm start
```

4. En la app, elige la carpeta del equipo de prueba si te la pide.

## Recorrido

| # | Haz esto | Debe pasar |
|---|---|---|
| 1 | En **Mis proyectos**, pulsa «Importar desde Excel» y elige el libro. | Ves la vista previa y no se ha escrito nada: la lista de proyectos sigue igual. |
| 2 | Mira cada proyecto: estado, «Se agregará», avisos. | Los textos están en español y los datos coinciden con tu libro. Anota cualquier dato que falte o sobre. |
| 3 | Marca uno o dos proyectos nuevos y pulsa «Importar». | Aparecen en **Mis proyectos** y en el **Tablero**, con la publicación hecha. |
| 4 | Pulsa «Deshacer importación» y confirma. | Desaparecen de Mis proyectos y del Tablero. |
| 5 | Importa de nuevo el mismo libro. | Los proyectos ya creados salen como «Ya existe» o «Nada que importar», y no se pisa nada. |
| 6 | Abre un proyecto existente y usa «Importar desde Excel» desde su página. | Solo se llenan los campos vacíos. Lo que ya tenía no cambia. |
| 7 | Prueba un `.xls` o un `.xlsm` y un archivo que no sea Excel. | Mensaje de error claro, sin ruta del archivo. |
| 8 | Usa solo el teclado (Tab, Enter, Espacio) en la pantalla. | Llegas a todo, y el foco se ve siempre. |

## Qué anotar

- Datos del libro que la app **no** importó y que esperabas.
- Valores que la app **pisó** y no debía (esto sería grave: avísame de inmediato).
- Textos confusos, botones difíciles de encontrar, pasos que no entendiste.
- Cualquier cosa rara en pantalla a distintos tamaños de ventana.

## Al terminar

Dime el resultado en una frase («pasa», «pasa con reservas: …», «no pasa: …»). Yo registro la fecha y tu veredicto en `progress/pmo-importacion.md` y cierro T237.

Cuando acabes, borra la copia del libro y la carpeta del equipo de prueba si ya no las necesitas.
