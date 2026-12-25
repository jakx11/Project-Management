---
title: Análisis · Reporte de plantas (2.1, pieza 2)
status: D1 a D5 aprobadas por el responsable el 2026-12-24; boceto pendiente de aprobación
date: 2026-12-24
---

# Reporte de plantas

## Fuente

Reporte de ejemplo que hoy genera una herramienta externa («Reporte de Proyectos de Plantas Nuevas», corte
2026-11-11, datos inventados; fuera del repositorio). Sale solo de los Excel de cada planta y no los modifica.

Trae: resumen ejecutivo (plantas, MW, rojo/ámbar/verde, avance promedio, puntos atrasados, requerimientos de
prioridad Alta por confirmar, tickets), estatus por planta y «requieren atención», mapa de los 12 pasos, fechas clave
con los hitos de los próximos 30 días, atrasos y alertas, una sección de detalle por planta y los criterios de cálculo.

Criterios de estatus del reporte:

| Estatus | Regla |
|---|---|
| Rojo | 3 o más puntos atrasados, o COD a 30 días o menos (o vencido) con compuertas sin cerrar |
| Ámbar | 1 o 2 puntos atrasados, o COD a 90 días o menos con avance del Checklist menor a 70 % |
| Verde | Lo demás |

«Atrasado»: punto del Checklist con fecha compromiso anterior al corte, sin ☑ ni N/A.

## Qué hay hoy en la app

- La copia publicada de cada planta lleva el Levantamiento completo, y el Tablero ya lee esas copias.
- El Tablero muestra cada planta como un proyecto más (avance, paso actual, compuertas en su ficha). No hay una vista
  que compare las plantas entre sí.
- Existen los datos de requerimientos, tickets, equipos, personal, aprobaciones, fechas clave y puntos con fecha
  compromiso. El núcleo solo recibe hoy un resumen corto de la planta: habría que ampliarlo por el puerto
  (principio 10), sin cambiar la base ni el formato de la copia.
- No se calculan puntos atrasados ni el estatus rojo/ámbar/verde.
- La fecha compromiso nace vacía y se escribe a mano punto por punto.
- La app ya genera PDF (actas de transferencia).

## La objeción

La herramienta actual ya hace el reporte. La alternativa más barata es seguir con ella usando el Excel que exporta la
app: **no está probado** que ese Excel le sirva. Aun sirviendo, alguien tendría que pedir y exportar el de cada planta
en cada corte; la app ya tiene las copias de todas en la carpeta del equipo.

## Riesgo principal

Sin fechas compromiso no hay atrasos, y una planta abandonada saldría en verde. El reporte debe decir cuántos puntos
pendientes no tienen fecha.

## Decisiones (aprobadas las recomendaciones el 2026-12-24)

| # | Decisión | Recomendación | Alternativa |
|---|---|---|---|
| D1 | Dónde vive | Pestaña «Plantas» en el Tablero, sobre las copias publicadas | Un botón en «Mis proyectos», solo con las plantas propias |
| D2 | Salida | En pantalla y «Guardar en PDF» | Solo el PDF |
| D3 | Contenido | El del reporte actual completo; el detalle por planta, solo en el PDF | Solo las vistas de conjunto en esta versión |
| D4 | Estatus | Las reglas del reporte actual, con su explicación a la vista | La salud que hoy usa el Tablero para proyectos |
| D5 | Atraso | Puntos del Checklist, como el reporte, y aviso de los pendientes sin fecha compromiso | Sumar las tareas atrasadas del cronograma |

## Suposiciones

- Entran las plantas publicadas en la carpeta del equipo; las que sigan solo en Excel no salen (no se importan libros).
- La fecha de corte es hoy.
- Es de solo lectura y no cambia la base ni la copia publicada; las copias de 2.0 y 2.1.0 sirven tal como están.
- Identidad PULSE; el logotipo corporativo del reporte actual no se incluye en el repositorio público.

## Sigue

Con las decisiones aprobadas: boceto de las pantallas y del PDF. Spec y plan, después de aprobar el boceto.
