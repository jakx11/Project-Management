---
type: progress
title: Progreso de implementación — pmo-portafolio
description: Registro append-only del bloque 9 (lectura y modelo, sin interfaz): tareas, evidencia y decisiones. Fuente de verdad para retomar.
tags: [sdd, implement, pmo, portafolio]
timestamp: 2026-12-05T23:50:00Z
topic: sdd
slug: pmo-portafolio
---

# Progreso — `pmo-portafolio`

> Append-only. Plan: [plan](../plans/pmo-portafolio.md) · Spec: [spec](../specs/pmo-portafolio.md) · Formato de lectura:
> [formato-lectura-portafolio](../../pmo/formato-lectura-portafolio.md). Decisiones con su porqué: [decisions](../decisions.md).
> Entrega: por bloques sobre la rama de trabajo, sin push; el responsable aprueba cada bloque antes de su commit.

## Bloque 9 — lectura y modelo (sin interfaz): COMPLETO, a la espera de aprobación para commit

| Tarea | Estado | Evidencia (archivo de prueba, casos) |
| --- | --- | --- |
| T126 página del formato | hecha | `02-DOCS/wiki/pmo/formato-lectura-portafolio.md`, aprobada 2026-12-05 |
| T101 constructor de libros | hecha | `test-fixtures.ts` (+ `test-fixtures.test.ts`, 6) |
| T102–T104 lector, endurecimiento, recálculo | hechas | `read-workbook.test.ts` (88), `cells.test.ts` (17), `vocab.test.ts` (12); zips hostiles y revisión adversarial H1–H3 en decisions |
| T105 modelo y adaptador JSON | hecha | `normalize.test.ts` (21) |
| T106 fusión | hecha | `merge.test.ts` (19) |
| T107 escáner | hecha | `scan.test.ts` (14) |
| T108 caché y carga única | hecha | `loader.test.ts` (36) |
| T109 `portfolio.load` de punta a punta | hecha | `src/main/api.test.ts` (114, 22 operaciones) |
| T110–T111 agregados | hechas | `aggregate.test.ts` (90) |
| T112 golden y coherencia | hecha | `golden.test.ts` (33), ver abajo |
| T113 cierre del bloque | hecha | gates y cifras, ver abajo |

Nota de honestidad: el detalle rojo/verde de T101–T111 lo escribieron sesiones anteriores y no se reconstruyó aquí; lo
que sí se volvió a ejecutar en el cierre (T113) es todo el conjunto.

### T112 — golden de reglas (2026-12-05)

- **Anexo B de `pmo-proyecto`:** los cuatro casos (1,00 Simple · 2,71 Estándar · 3,37 Estándar por puntaje y Estratégico por
  ancla OT · 4,50 Estratégico) recorren libro original **y** libro exportado → `readWorkbook` → `fromWorkbook` →
  `summarize`; puntaje y nivel iguales a los del dominio.
- **Coherencia con «Mis proyectos»:** 8 proyectos de prueba (SCADA, Simple con 7 PC aprobados y PC7 que no aplica, sin
  clasificar, veto, RAID con ancla/cerrado/sin datos, hitos vencidos y beneficios, sin fechas ni fase, Estratégico con ancla
  en 5). Cada uno pasa por `createProjectService.get` (el `projects.get` real) y por `kpiFigures` (los indicadores de la
  pantalla del proyecto), y se compara con `summarize` sobre ese mismo proyecto: salud, causa y las cuatro señales, nivel,
  avance, próximo PC (número, nombre, fecha, veto), PC aprobados, riesgos Altos vigentes, hitos vencidos, beneficios.
- **Defectos hallados (con prueba roja, corregidos en `aggregate.ts`):**
  1. `approvedCount` contaba aprobaciones de PC que no aplican (PC7 de un Simple sin beneficio en dinero): 7 en el Tablero
     contra 6 en «Mis proyectos». Ahora cuenta solo entre los PC que aplican.
  2. Con todos los PC aprobados el Tablero decía «Los siete aprobados»; «Mis proyectos» y el Excel dicen
     `ALL_APPROVED_MESSAGE` («Todos los Puntos de Control aplicables aprobados»). Ahora usa la del dominio.
- **Casos de §12 que no tenían prueba y se añadieron:** 4 (encabezado en las filas 1 y 20; la 21 no se encuentra) y 30 (el
  «Próximo Punto de Control» guardado en el libro no influye). Ya estaban cubiertos y no se duplicaron: 1–3, 5–29, 31–43 y
  45. El 44 (mutación de control) es un proceso, no una prueba; las mutaciones se probaron en T103/T106.
- **Ninguna regla fuera de `domain/`:** vigilante automático en `golden.test.ts` (cortes 2,5 y 3,8; comparaciones con 7,
  15, 12, 25), con una prueba de que puede fallar, sobre todos los `.ts` de `portfolio/` que no son pruebas; más una
  comprobación de que `aggregate.ts` importa del dominio `classify`, `health`, `riskLevel`, `nextControlPoint` y
  `benefitProgress`. Hallazgos del grep manual (ninguno es una regla duplicada): `NEXT_CONTROL_POINTS_LIMIT = 7` (tope de
  presentación de la lista, no un corte); `[1-7]` en el lector (reconoce «PCn»); `1 a 5` en `cells.ts` (valida la celda
  de calificación); `validWeights`/`validLimits` en `team-params.ts` (validan la entrada del libro, decisión T104/Q14);
  `'Saludable'` como estado por omisión del hito, igual que en `compute.ts`.

### T113 — cierre del bloque 9 (2026-12-05)

- `npx prettier --check src e2e` limpio · `npx eslint src e2e --max-warnings 0` sin salida · `npx tsc --noEmit -p .` sin salida.
- `npx vitest run --coverage`: **57 archivos, 1257 pruebas, todas verdes**. Cobertura de líneas global 98,2 %.
- Cobertura de `src/modules/pmo/portfolio/` (líneas): conjunto 99,5 % · `aggregate.ts` 100 · `cells.ts` 100 · `loader.ts` 100 ·
  `merge.ts` 98,66 · `normalize.ts` 100 · `read-workbook.ts` 99,76 · `scan.ts` 98,24 · `team-params.ts` 93,75 ·
  `test-fixtures.ts` 99,08 (`model.ts` y `aggregate-types.ts` son solo tipos).
- **AC13, 200 proyectos** (`perf.perf.ts` (se corre con `npm run perf`, aparte de `npm test`: mide reloj y en paralelo da falsos rojos): carpeta temporal real con 4 libros originales de 20 proyectos, 60 libros
  exportados de 1 y 60 copias JSON (124 archivos, 200 proyectos, sin problemas). Tres corridas: carga fría + los diez
  agregados = 937, 827 y 1275 ms; carga con caché + agregados = 100, 91 y 99 ms, sin releer ningún archivo. El umbral de la
  prueba es el del criterio (5 000 ms), no uno flojo; el margen real es de unas 4 veces. La caché exige además ser al menos
  4 veces más rápida (real: unas 9 veces).
- `npm run e2e` (Electron real): 9 archivos, 27 pruebas verdes en 137 s; arranque 2222 ms (límite 5000). Ninguna e2e toca aún
  `portfolio.load` con carpeta real.

## Decisiones del tramo C

Quedan en [decisions](../decisions.md), entrada «Bloque 9 tramo C (T106 a T113)».

## Cola de decisiones

- **review-after** (T112) — «Mis proyectos» no muestra el total de PC que aplican junto a los aprobados en el Tablero:
  `NextControlPointView` solo lleva `approvedCount`. Si T116 o T117 quieren «6 de 6», hay que añadir `applicableCount`.
  No bloquea.
- **review-after** (T113) — `perf.perf.ts` (se corre con `npm run perf`) mide `loadPortfolio` (lo que hace `portfolio.load` en el proceso principal), no el
  viaje IPC. El IPC solo serializa el resultado; no se midió su coste con 200 proyectos. No bloquea.
