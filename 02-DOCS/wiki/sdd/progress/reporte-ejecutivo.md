---
type: progress
title: Avance · Reporte ejecutivo gráfico
description: Evidencia de cada criterio de la spec del reporte ejecutivo (versión 2.5.0).
tags: [sdd, progress, pmo, reporte]
timestamp: 2026-12-27T00:00:00Z
topic: sdd
slug: reporte-ejecutivo
---

# Avance · Reporte ejecutivo gráfico

Spec: `../specs/reporte-ejecutivo.md`. Plan: `../plans/reporte-ejecutivo.md`. Publicado como **2.5.0**.

## Tareas

- [x] 1. Datos del reporte (`src/modules/pmo/report/executive-data.ts`), frente a `summarize` y `riskMatrix` del Tablero.
- [x] 2. Generador (`src/main/executive-report.ts`): guion y estilo fijos con hash en la política, datos como JSON escapado, logo, claro/oscuro.
- [x] 3. Publicación (`src/main/executive-publisher.ts`): interruptor apagado al instalar, escritura temporal + renombrado, reintento, aviso en «Mis proyectos».
- [x] 4. Botón HTML de Portafolio guarda el reporte ejecutivo; la lista del proyecto dice solo «ID · nombre» (el aviso «cerrado» pasó a la ayuda de la opción).
- [x] 5. Manual (capítulo «Reporte ejecutivo»), guía y versión 2.5.0.

## Evidencia por criterio

| # | Criterio | Evidencia |
| --- | --- | --- |
| 1 | Selector con buscador, solo ID y nombre | e2e `reporte-ejecutivo.e2e.ts` (Edge): opciones, búsqueda, cifras contra los datos incrustados |
| 2 | Ficha con un solo proyecto | e2e: `#one` visible con PC1–PC7 y matriz de 25 celdas; `executive-data.test.ts` (ruta, N/A, planta con 12 pasos) |
| 3 | Dona y proyecto filtran; «Ver todo» deshace | e2e: la dona deja las cifras del filtro; «Ver todo» limpia |
| 4 | Logo, corte y tema | `executive-report.test.ts`; e2e (tema cambia) |
| 5 | Tabla plegada | `executive-report.test.ts`; e2e |
| 6 | Un archivo, sin red, política, escapado | `executive-report.test.ts` (hash, `</script>`, U+2028); e2e sin red y sin errores de consola (la política de la ventana no se tocó) |
| 7 | Escribe y actualiza el archivo | `executive-publisher.test.ts`, `api.test.ts`, e2e |
| 8 | Avisa, reintenta, nunca a medias | publicador (fallo de renombrado), `api.test.ts`, `ProjectsList.test.tsx` |
| 9 | Guardado a mano desde Portafolio | `PortfolioScreen.test.tsx`, `api.test.ts`, e2e |

## Panel de cierre (correctness, security, tests)

El panel se hizo con tres subagentes revisores (`refuter-correctness`, `refuter-security`, `refuter-tests`) y quedó registrado en el ledger con `npx @ericrisco/rsc@4.2.8 review ledger panel reporte-ejecutivo/closing --lenses correctness,security,tests` sobre el commit `e44bedc` (ronda 1 de 3).

- Correctness: la ruta PC marcaba aprobado un PC que no aplica → corregido (estado «n/a»); huella en memoria no detectaba archivo borrado → ahora se compara con el disco; temporal de nombre fijo → lleva el proceso. Fase fuera del catálogo no se grafica: no alcanzable por el tipo, sin cambio.
- Security: sin hallazgos importantes. Notas menores aceptadas: enlace simbólico con el nombre del temporal y huella leída de un archivo compartido (mismo permiso de escritura ya basta para cambiar el reporte).
- Tests: cifras, filtro, ficha y archivo borrado sin cobertura → agregados a e2e y vitest. Quedan sin prueba directa: gráficos por fase y línea de tiempo (solo e2e visual).

## Notas

- Con la casilla encendida en varios equipos, OneDrive crearía copias en conflicto: la ayuda de la casilla pide encenderla en uno solo.
- «Sin datos» en la dona: el Tablero no tiene ese estado de salud, así que no aparece.
