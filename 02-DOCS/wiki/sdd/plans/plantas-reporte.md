---
title: Plan · Reporte de plantas
status: aprobado por el responsable el 2026-12-24; implementación en sesión aparte
date: 2026-12-24
spec: ../specs/plantas-reporte.md
---

# Plan técnico

## Arquitectura

- **Datos de la planta** (`src/shared/plant/`, `src/modules/energy-plants/domain/report.ts`): tipos neutros y un método
  `report(doc)` en `PlantPort` con lo que el reporte necesita (identificación, pasos con sus puntos, fechas clave,
  requerimientos, tickets, personal, equipos y firmas). No depende de la fecha de corte.
- **Lectura** (`pmo/portfolio/normalize.ts`): cada planta legible lleva esos datos además de su resumen actual.
- **Reglas del reporte** (`pmo/portfolio/plants.ts`, puras): atrasado, sin fecha, estatus, cifras, filtros, orden,
  celdas del mapa, próximos hitos y lectura del portafolio, todo con la fecha de corte.
- **Pestaña** (`pmo/ui/portfolio/PlantsTab*.tsx` y su CSS): «Plantas», antes de «Datos», con su barra de filtros. Tipo
  de planta y estatus son filtros propios que no entran en `aggregate.ts`.
- **PDF:** la impresión actual del Tablero con la pestaña `plantas`: hojas de conjunto, una sección por planta solo en
  papel, encabezado sin logotipo y número de página por CSS (`@page`).
- **Sin cambios** en la base, la copia publicada, las demás pestañas ni la salud de los proyectos.

## Decisiones técnicas

- El estatus se calcula en el núcleo sobre datos neutros; los módulos siguen sin importarse (principio 10).
- El mapa marca el atraso con ⚠ además del color (principio 19).
- Los textos de los puntos salen del catálogo del protocolo, ya público en el repositorio.
- Versión 2.2.0.

## Riesgos

- El Tablero se relee cada 3 minutos: los datos añadidos pueden hacerlo más lento con muchas plantas. Se mide con 50.
- El contrato de impresión es estricto: la pestaña y sus filtros hay que añadirlos también en el proceso principal.
- Las pruebas que cuentan cinco pestañas cambian.
- Un PDF con muchas plantas sale largo.

## Tareas

| Id | Tarea | Criterios | Riesgo | Hecho cuando | Depende de |
|---|---|---|---|---|---|
| T901 | Datos neutros de la planta y `PlantPort.report` | CR-07, CR-13 | 1 | pruebas con un documento inventado y uno de 2.0 | — |
| T902 | Reglas: atraso, sin fecha, estatus y cifras | CR-02, CR-03, CR-04, CR-05, CR-06 | 1 | pruebas en los límites de cada regla | T901 |
| T903 | Lectura de copias, qué plantas entran, ilegibles y filtros | CR-01, CR-09, CR-12, CR-13 | 2 | pruebas de lectura, filtros y que nada se escribe; medida con 50 plantas | T902 |
| T904 | Pestaña: filtros, cifras, estatus, atención y ficha | CR-01, CR-06, CR-09, CR-10 | 1 | pruebas de pantalla y teclado | T903 |
| T905 | Mapa de pasos, fechas clave, atrasos, alertas y criterios | CR-05, CR-07, CR-08 | 1 | pruebas de pantalla por criterio | T904 |
| T906 | PDF: contrato, hojas de conjunto y detalle por planta | CR-09, CR-11 | 2 | pruebas del contrato y del contenido; PDF del e2e revisado | T905 |
| T907 | e2e: publicar plantas, abrir la pestaña, guardar el PDF y capturas | CR-01 a CR-13 | 1 | e2e en verde en dos anchos | T906 |
| T908 | Versión 2.2.0, panel de tres refutadores, instalador y guía en `entrega/PULSE PMO 2.2.0/` | todos | 2 | verificación en verde, panel registrado, instalador | T907 |

Van en orden, sin paralelo. Publicar en GitHub queda fuera y requiere el sí del responsable.
