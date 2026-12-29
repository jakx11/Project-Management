---
type: spec
title: Spec — Lo mismo en pantalla y en el reporte
description: El reporte de proyecto abre como el portafolio filtrado y el Resumen del cronograma muestra lo que sale al generar.
tags: [sdd, spec, reporte]
timestamp: 2026-12-28T20:00:00Z
topic: sdd
slug: reportes-pantallas
status: clarified
branch: claude/reportes-2-6-240f5a
---

# Spec — Lo mismo en pantalla y en el reporte

> Boceto aprobado el 2026-12-28 («Aprobado»): `../../../raw/bocetos/unificar-pantallas-y-reporte.html`
> (datos inventados). Aprobada el 2026-12-28 («Apruebo la spec»). Base: `reportes-gerencia`.

## Problem & why

Quien genera un reporte ve gráficos que la pantalla no muestra. El reporte de un proyecto y el
portafolio filtrado a ese proyecto se ven distintos, y la matriz de riesgos sale con los ejes invertidos.

## Cost of not building it

Gerencia puede leer el mismo riesgo en casillas distintas según el reporte.

## The cheapest alternative

Girar solo la matriz. No quita la sorpresa al generar.

## Goals

- Una misma ficha de proyecto en el portafolio y en el reporte de proyecto.
- Ver en la pantalla lo que va a salir en el reporte del cronograma.

## Non-goals / out of scope

- Las demás pestañas y sus reportes.
- El Gantt, los hitos y las listas de atención en Resumen: la pantalla ya tiene sus vistas Gantt y Tabla.
- Beneficios y pruebas en el reporte de proyecto.
- Excel, datos guardados y copias publicadas: no cambian.

## What the user can do

Abrir Cronograma › Resumen y ver el estado del cronograma. Sacar el reporte de un proyecto como hoy.

## What result they get

Las mismas cifras y los mismos gráficos en pantalla, reporte y portafolio.

## What it must respect

Lo de `reportes-gerencia`. La pantalla y el reporte usan el mismo cálculo y la misma fecha de corte.

## How it proves it

Una prueba por criterio, capturas en claro y oscuro a 1440 y 375 px, y manual regenerado.

## Acceptance criteria

- **CR-01** El reporte de proyecto, en HTML y PDF, abre con la misma ficha que el portafolio filtrado:
  salud, donas de avance y presupuesto, ruta de Puntos de Control y matriz. Debajo, riesgos altos,
  señales de salud e hitos.
- **CR-02** En todo reporte la matriz pone la probabilidad a lo ancho y el impacto hacia arriba.
- **CR-03** Un mismo proyecto muestra las mismas cifras, con el mismo formato de miles y de fecha, en el
  reporte de proyecto y en el portafolio.
- **CR-04** Resumen del cronograma muestra semáforo, frase, avance real y planificado, fin previsto,
  atrasadas, hitos cumplidos, curva S y avance por fase (por paso en plantas) y por responsable.
- **CR-05** Esas cifras son las del reporte HTML generado en ese momento, con la fecha de corte de la
  pantalla.
- **CR-06** Sin línea base o sin tareas, Resumen lo dice y no dibuja gráficos vacíos.
- **CR-07** Con cambios sin guardar, Resumen avisa que el reporte usa lo guardado.
- **CR-08** El manual muestra la pantalla y el reporte nuevos.
- **CR-09** El Tablero cuenta y lista las fechas clave vencidas como hitos vencidos, sin cambiar la salud; las
  plantas siguen con las de su Levantamiento. Pedido del usuario del 2026-12-28.

## Points to clarify

Decisiones asumidas; corríjalas al aprobar:

- En Resumen, lo de hoy queda debajo de lo nuevo y no se repiten cifras.
- La tarjeta «Hitos vencidos» del encabezado pasa a contar también las fechas clave vencidas, sin cambiar
  la salud del proyecto.
- Entra en la 2.6.0, antes de unir y repartir.
