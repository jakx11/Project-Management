---
title: Plan · Cronograma precargado de una planta
status: aprobado por el responsable el 2026-12-24; implementación en sesión aparte
date: 2026-12-24
spec: ../specs/plantas-cronograma.md
---

# Plan técnico

## Arquitectura

- **Plantilla** (`src/modules/energy-plants/domain/`): las 73 actividades (ID, texto, rol, duración, dependencia,
  hito) y la actividad ligada de cada fecha clave. Tipo neutro en `src/shared/`, como la lista de entrega. Los dos
  módulos no se importan entre sí: `PlantPort` la entrega al proceso principal y `src/renderer/plant-screens.tsx` a la
  pantalla.
- **Reglas puras** (`src/modules/pmo/schedule/`): convertir la plantilla en tareas; calcular fechas (orden por
  dependencia, días calendario, solo campos vacíos; un ciclo o una dependencia sin fin deja esa tarea sin fecha);
  ligar fechas clave sin ligar; paso de una tarea a partir de su ID (`P8-04` → 8; sin ese formato, «Sin paso»).
- **Alta** (`main/service.ts`): una planta nueva se guarda con las tareas, las 8 fechas clave y sus vínculos.
- **Pantalla:** botón de carga (deja borrador), «Calcular fechas», Tabla y Gantt agrupados por paso con un mismo
  agrupador; el nombre del paso sale del resumen de la planta. La fase de cada tarea es la de `phaseOfStep`.
- **Avance** (`schedule/vigentes.ts`): en una planta manda el cronograma solo si alguna tarea tiene % mayor que 0 o
  fin real; los hitos del cronograma siguen contando como hoy.
- **Sin cambios** de base de datos, formato de la copia publicada ni importar y exportar.

## Decisiones técnicas

- El paso se deduce del ID y no se agrega un campo: un campo nuevo haría que las apps 2.0 no leyeran la copia.
- Los pasos se pueden plegar; al abrir queda desplegado el paso actual de la planta.
- «Calcular fechas» solo aparece en plantas.
- Versión 2.1.0.

## Riesgos

- Cambiar el ID de una tarea la mueve de paso o a «Sin paso».
- Con 14 hitos en el cronograma, el Tablero mostrará más hitos vencidos en plantas atrasadas.
- La Tabla de tareas ya tiene 500 líneas: la agrupación va en un archivo aparte.
- Las plantas que nacieron con 2.0 no se cambian solas.

## Tareas

| Id | Tarea | Criterios | Riesgo | Hecho cuando | Depende de |
|---|---|---|---|---|---|
| T801 | Plantilla de 73 actividades y tipo neutro, contrastada con el libro | CP-01 | 1 | prueba con la tabla exacta en verde | — |
| T802 | Reglas puras: tareas, fechas, vínculos y paso | CP-02, CP-03, CP-05 | 1 | pruebas de fechas, ciclos y campos escritos | T801 |
| T803 | La planta nueva nace con el cronograma; los demás igual | CP-01, CP-05, CP-08 | 2 | pruebas del servicio | T802 |
| T804 | Botón de carga y «Calcular fechas» | CP-03, CP-04 | 2 | pruebas de pantalla, guardar y descartar | T802 |
| T805 | Tabla, Gantt e impresión agrupados por pasos | CP-06 | 2 | pruebas de grupos, agregar en un paso y proyecto normal sin cambios | T802 |
| T806 | Avance del Tablero, lista y ficha | CP-07 | 2 | pruebas sin avance y con avance | T803 |
| T807 | Guardar, publicar, recuperar y exportar con las 73; e2e y capturas | CP-09 | 1 | pruebas y e2e en verde | T804, T805, T806 |
| T808 | Versión 2.1.0, panel de tres refutadores, instalador y guía en `entrega/PULSE PMO 2.1.0/` | todos | 2 | verificación en verde, panel registrado, instalador | T807 |

Publicar en GitHub queda fuera y requiere el sí del responsable.
