---
type: progress
title: Prueba manual de transferencia y cierre (T448)
description: Guía de unos 20 minutos para que el responsable pruebe con una base real la migración, la pestaña, las dos actas y el libro 27, y responda R4 y R7.
tags: [sdd, progress, pmo, transferencia, prueba-manual]
timestamp: 2026-12-13T16:00:00Z
topic: sdd
slug: pmo-transferencia-cierre
---

# Prueba manual de transferencia y cierre (T448)

Esta prueba la hace el responsable, **antes de instalar en los 7 equipos** (plan §4.7). Las pruebas automáticas usan datos
sintéticos; aquí se prueba una base **real**. Tiempo: unos 20 minutos. **Veredicto: pasa (2026-12-13).**

## Antes de empezar

1. Haz una **copia** de tu base real (`pulse.db`, en la carpeta de datos de la app) y usa la copia. La app hace además su propio respaldo `pulse.antes-v4-AAAA-MM-DD-HHMMSS.db` al migrar.
2. Usa una **carpeta del equipo de prueba**, no la real: cada guardado publica una copia en ella.
3. Abre la app desde el worktree:

```powershell
cd "C:\Users\yankel.hernandez\Claude\PMO App pulse\.worktrees\spec-pmo-proyecto"; npm start
```

## Recorrido

| # | Haz esto | Debe pasar | Resultado |
|---|---|---|---|
| 1 | Abre la app con la base real (CT-19). | Arranca en menos de 5 s; junto a la base aparece `pulse.antes-v4-….db`; tus proyectos están igual y ninguno trae transferencia. | |
| 2 | Abre un proyecto y entra en la pestaña **Transferencia y cierre**. | Aviso «Transferencia creada»; 44 puntos, 28 críticos, 10 contratos, 6 firmas; los dos veredictos en «NO todavía». | |
| 3 | Marca puntos, registra un pendiente de severidad **Alta** y pulsa «Guardar transferencia». | El veredicto pasa a «NO todavía» con la severidad Alta; al cerrar el pendiente y cumplir los críticos, a «SÍ». Se ve «Guardado exitosamente». | |
| 4 | Pulsa «Imprimir Acta de Transferencia» y «Imprimir Acta de Aceptación Final». | Dos PDF: la de Transferencia horizontal (4 hojas con la plantilla de 44 puntos), la Final vertical (3 hojas). Léelas: ¿datos y firmas en su sitio? | |
| 5 | Pulsa «Exportar a Excel (libro 27)» y **compáralo con el libro 27 original**. | Mismas hojas y encabezados; lo calculado coincide; sin fórmulas sueltas. Anota las diferencias. | |
| 6 | Abre el **Tablero**. | Panel «Transferencia y cierre por proyecto» con tu proyecto; «Listos para firmar» lo deja si el veredicto es «SÍ»; la salud del proyecto no cambió. | |
| 7 | En la pestaña Proyecto del Tablero, mira «Transferencia y cierre». | Solo lectura, sin botones; cifras iguales a las del panel. | |
| 8 | Cierra la app a la fuerza (Administrador de tareas) con un cambio sin guardar y vuelve a abrirla. | «Se recuperó 1 cambio»; lo guardado no cambió. | |
| 9 | Elige el libro 27 exportado en «Importar desde Excel». | Se rechaza: «Este es un libro de transferencia, no de proyectos. La transferencia se captura en la app y no se importa.» | |
| 10 | Usa solo el teclado en la pestaña y en el Tablero. | Llegas a todo y el foco se ve siempre. | |

## Preguntas para el responsable

- **R7 — declaraciones de aceptación.** Confirma el texto literal de las dos declaraciones (puntos 8 y 10 de las actas, en `src/modules/pmo/transfer/texts.ts`, t148 y t172). Respuesta: **confirmado por el responsable, 2026-12-13.**
- **R4 — pendientes «por confirmar» del Excel.** Confirma o corrige cada texto marcado «Por confirmar» en la hoja Instrucciones y las ayudas del libro 27 (anchos de columna, congelado y colores siguen provisionales hasta medirlos del libro real, Q-5). Respuesta: **está bien como está (el responsable, 2026-12-13).**

## Veredicto

Fecha: 2026-12-13 · Veredicto del responsable («pasa» / «no pasa»): **pasa** · Observaciones: ninguna.
