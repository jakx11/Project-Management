---
title: Análisis · Cronograma precargado de Plantas Nuevas (2.1, pieza 1)
status: decisiones D1 a D4 aprobadas; diseño pendiente de aprobación
date: 2026-12-24
---

# Cronograma precargado de una planta

## Fuente

Libro oficial `Cronograma de la Planta - Hoja de Datos.xlsx` (Herramienta de Cronograma del protocolo, fuera del
repositorio; solo lectura).

- 73 actividades en los 12 pasos (4, 5, 5, 7, 6, 7, 8, 8, 6, 7, 4 y 6).
- Cada una trae ID (`P8-04`), responsable (un rol, no una persona), duración en días calendario y una sola
  dependencia (la primera no tiene).
- 14 hitos: las 12 compuertas, la entrada de colaboradores (P7-07) y la mudanza (P8-08).
- Las 8 fechas clave vienen ligadas: construcción P5-06, internet P8-02, colaboradores P7-07, equipos P8-07,
  mudanza P8-08, pruebas P9-06, energización P10-07 y COD P11-04.
- Su Dashboard calcula las fechas desde la fecha de inicio (de fin a inicio por dependencia).

## Qué hay hoy en la app

- Una planta nace con el cronograma activado y vacío; los demás proyectos nacen con 4 tareas macro.
- Las 8 fechas clave llegan del Levantamiento sin actividad ligada.
- El cronograma admite 250 tareas, con dependencia, duración, hito y responsable: las 73 caben sin cambiar el modelo.
- La app no calcula fechas a partir de duraciones y dependencias.
- El Gantt agrupa por las fases PULSE (1 a 7), no por los 12 pasos.
- «Importar cronograma desde Excel» espera una columna «Fase» que el libro oficial no tiene (visto en el código, no
  probado).

## Efecto que hay que decidir

CA-22 de la 2.0.0: el Tablero muestra el avance del cronograma si tiene tareas y, si no, el del Checklist. Al
precargar 73 tareas en 0 %, una planta con el Checklist avanzado pasaría a verse en 0 %. Además, con fechas
calculadas, las tareas vencidas sin avance marcarán atraso.

## Decisiones (con recomendación)

| # | Decisión | Recomendación | Alternativa |
|---|---|---|---|
| D1 | Cuándo se cargan | Solas en las plantas nuevas; en las existentes con cronograma vacío, con un botón | Siempre con botón |
| D2 | Fechas | Calculadas desde la fecha de inicio, solo en campos vacíos; sin fecha de inicio quedan vacías | Cargar sin fechas |
| D3 | Agrupación | Gantt y tabla de una planta agrupados por los 12 pasos; la fase PULSE se guarda para el Tablero | Agrupar por fase PULSE (menos trabajo) |
| D4 | Avance en el Tablero | El del Checklist mientras ninguna tarea tenga avance; después, el del cronograma | El del cronograma desde el inicio |

El responsable aprobó las cuatro recomendaciones el 2026-12-24 antes de ver el diseño.

## Suposiciones

- El responsable se precarga como el rol del libro, sin sustituirlo por nombres del Levantamiento.
- Una sola serie de actividades aunque la entrega sea por secciones, como el libro.
- Una planta que ya tiene tareas no se toca.
- Las 8 fechas clave quedan ligadas a su actividad solo si no tenían otra.
- Los textos de las 73 actividades quedarán en el repositorio público, como los de la lista de entrega.
