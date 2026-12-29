---
type: spec
title: Spec — Reportes para gerencia (2.6.0)
description: Todo reporte en HTML o PDF se diseña para presentarlo a ejecutivos; el del cronograma, primero.
tags: [sdd, spec, reporte]
timestamp: 2026-12-27T23:00:00Z
topic: sdd
slug: reportes-gerencia
status: clarified
branch: claude/reportes-2-6-240f5a
---

# Spec — Reportes para gerencia (2.6.0)

> Análisis: `../analysis/reporte-cronograma.md`. Boceto aprobado el 2026-12-27:
> `../../../raw/bocetos/reportes-gerencia.html` (datos inventados). Aprobada el 2026-12-27 («Apruebo la spec»).
> Base: versión 2.5.0 (rama `claude/suspicious-sanderson-238301`).

## Problem & why

Salvo el ejecutivo del portafolio, los reportes son la pantalla impresa: tablas largas que no dicen cómo
va el trabajo ni qué hay que decidir.

## Cost of not building it

El equipo rehace a mano las presentaciones para gerencia, sobre todo las del cronograma.

## The cheapest alternative

Rehacer solo el reporte del cronograma. No cumple el pedido de que todos sigan la misma línea.

## Goals

- Entender el estado en la primera página: una frase, cifras y gráficos.
- Ver el cronograma contra su línea base.
- Una sola línea visual en todos los reportes.

## Non-goals / out of scope

- El reporte HTML ejecutivo del portafolio.
- Las actas para firma, la pestaña Datos y todo Excel.
- Editar datos desde un reporte, o guardar el comentario para el comité.

## What the user can do

En el cronograma, pulsar «Generar…» y elegir reporte HTML, reporte PDF o archivo Excel, con un
comentario opcional para el comité. En las demás pestañas, exportar el reporte como hoy.

## What result they get

Un reporte gráfico, listo para presentar, con el detalle al final.

## What it must respect

- La app trata de usted.
- HTML de un solo archivo, sin red, con todo texto escapado y sin relajar la seguridad de la ventana.
- El PDF pasa por la vista previa y no parte un gráfico entre dos páginas.
- El Excel del cronograma sale igual que hoy, y el botón de importar no cambia.
- Los datos, copias y libros anteriores se siguen abriendo.
- Los reportes usan los mismos cálculos que la app.
- Los módulos de proyectos y de plantas no se importan entre sí.
- Repositorio público: solo datos inventados.

## How it proves it

Pruebas automáticas por criterio, incluido cada HTML abierto en un navegador sin red; capturas y PDF de
ejemplo que el usuario revisa; manual regenerado.

## Behaviour

- **Semáforo del cronograma:** rojo si el fin previsto pasa la línea base en más de 14 días o el avance
  real va 10 puntos o más por debajo del planificado; ámbar con cualquier atraso menor (incluida una
  tarea atrasada, una sin terminar que acaba después de su línea base o una fecha clave vencida, aunque
  no corran el fin); verde si va en plan; sin línea base, gris y «Sin línea base».
- **Curva S:** línea base, plan vigente y real hasta la fecha de corte, con peso por duración.
- **Curva real:** lo anterior al primer registro se estima con las fechas reales y el avance actual, y se
  rotula «estimado». Desde esta versión cada guardado del cronograma registra el avance, uno por día.
- **Plantas:** donde un proyecto agrupa por fase, la planta agrupa por paso.

## Acceptance criteria

Cronograma:

- **CR-01** «Generar…» ofrece reporte HTML, reporte PDF y archivo Excel, y reemplaza los dos botones
  anteriores.
- **CR-02** El reporte abre con el semáforo, una frase de estado y las cifras: avance real y planificado,
  fin previsto y de línea base, atrasadas y en riesgo, hitos cumplidos y vencidos.
- **CR-03** El semáforo cumple las reglas de arriba en sus límites (14 y 15 días; 9 y 10 puntos).
- **CR-04** La curva S muestra las tres líneas y distingue lo estimado de lo registrado.
- **CR-05** Guardar dos veces el mismo día deja un registro; el historial se conserva al publicar y
  recuperar.
- **CR-06** El Gantt compara cada fase o paso con su línea base; en HTML se abre para ver sus tareas.
- **CR-07** Hitos y fechas clave muestran línea base, previsto y desvío.
- **CR-08** Lista las tareas atrasadas y en riesgo y las que inician o vencen en 30 días, con responsable.
- **CR-09** El HTML filtra por fase, responsable y estado, y muestra el avance por fase y por responsable.
- **CR-10** El comentario escrito al generar sale en el reporte; vacío, no deja hueco; no se guarda.
- **CR-11** Sin línea base o sin tareas, el reporte lo dice y no dibuja gráficos vacíos.

Demás reportes:

- **CR-12** Proyecto: salud, avance, presupuesto, riesgos altos, Puntos de Control y matriz.
- **CR-13** Riesgos: abiertos, altos y sin mitigación; altos por proyecto y los que piden acción.
- **CR-14** Hitos y beneficios: cumplidos, vencidos y próximos; línea de tiempo y beneficio frente a la
  meta cuando sus valores son números, o su estado en texto.
- **CR-15** Plantas: estado, avance, los 12 pasos por planta, fechas clave y atrasos.
- **CR-16** Portafolio en PDF: el mismo contenido que su HTML ejecutivo.
- **CR-17** Cada reporte respeta los filtros y la fecha de corte de su pestaña, en HTML y en PDF.
- **CR-18** Todo HTML lleva logo, fecha de corte, tema claro y oscuro y el detalle plegado.

Entrega:

- **CR-19** El manual muestra los reportes nuevos.

## Points to clarify

Ninguno. Decisiones asumidas:

- El avance planificado al corte es el que da la línea base, pesado por duración.
- «Próximos» son 30 días desde la fecha de corte.
- El historial no se exporta a Excel.
- Lo que publique la 2.6 no lo lee una versión anterior: las notas piden actualizar a todo el equipo.
