---
type: plan
title: Plan técnico y tareas — Plantas Nuevas · Levantamiento (2.0.0)
description: Cómo se construye el módulo de Plantas Nuevas como documento del proyecto, en un módulo separado que se conecta al núcleo por un puerto; tareas T601–T616.
tags: [sdd, plan, plantas, v2.0.0]
timestamp: 2026-12-23T19:00:00Z
topic: sdd
slug: plantas-levantamiento
---

# Plan — Plantas Nuevas · Levantamiento

Spec: [plantas-levantamiento](../specs/plantas-levantamiento.md) · Boceto:
[HTML](../progress/plantas-levantamiento-boceto.html) · Progreso:
[progreso](../progress/plantas-levantamiento.md).

## 1. Arquitectura

La planta es **un proyecto con un documento `plant`** (décima sección), siguiendo el patrón ya probado de la
transferencia (documento JSON validado, una fila por proyecto, borrador, publicación, recuperación, resumen).
`project.plant !== null` ⇔ es planta.

```text
src/shared/plant/        tipos neutros: PlantDigest, PlantPort, PlantDocument (opaco para el núcleo)
src/modules/energy-plants/
  catalog/catalog.json   textos oficiales (12 pasos, 141 puntos, cuestionario, 87 requerimientos, listas) — ya extraído
  domain/                tipos, esquema zod, documento inicial, reglas (compuertas, avance, aplica/dependencias,
                         requerimientos automáticos, ticket completo), digest; implementa PlantPort
  export/plant-template.xlsx (ya extraída, en blanco) + escritura
  ui/                    pantallas del Levantamiento y resumen de la planta
src/modules/pmo/         núcleo: guarda/publica/recupera el documento sin conocer su forma (usa PlantPort) y
                         consume PlantDigest en ficha, lista y Tablero
src/main, src/renderer   composición: inyectan el puerto, el exportador y las pantallas
```

**Regla (principio 10):** `modules/pmo` y `modules/energy-plants` no se importan entre sí. Una prueba lo verifica.
Componentes de interfaz que ambos necesitan (campos con filtros, filas, barra de guardado, filtros de entrada) se
mueven de `modules/pmo/ui` a `src/renderer/ui`.

## 2. Contratos

- `PlantPort`: `empty()`, `parse(raw) → {ok,value}|{ok:false,issues:[{field,message}]}`, `digest(doc) → PlantDigest`.
- `PlantDigest` (sin «hoy»): `plantName`, `modality`, `sections`, `opsRep`, `checklistPct`, `done`, `pending`,
  `gatesReady` (0–12), `nextStep: {n,name,approver,gatePending,gateTotal}|null`,
  `keyDates: [{key,name,date|null,stepsReady:boolean}]`, `cod`, `answered`, `steps:[{n,name,done,active,gateReady}]`.
- Puerto inyectado en: `createProjectService`, repositorio (parse al leer), copia publicada, recuperación, cargador
  del Tablero. `ProjectView.computed.plant: PlantDigest|null`.
- IPC: `projects.create(id, general, plant?: boolean)`; `projects.update(id,'plant',doc)`;
  `plant.exportExcel(id)`. Borrador `<id>:plant` con tope 1 MiB (como la transferencia).
- Documento `plant` v1: `schemaVersion`, `info` {pid, plantName, capacityMw, types[], modality, sections, opsRep,
  epcRep, version}, `dates` {8 claves: {date, deliveredBy, receivedOn}}, `answers` {id: {answer, detail}},
  `checklist` {id: {role, name, due, done, mark:'☐'|'☑'|'N/A', notes}}, `requirements[]` (≤200, con `auto`),
  `equipment[]` (≤80), `people[]` (≤30), `tickets[]` (≤50), `assumptions[]` (≤30), `approvals[]` (≤10),
  `changes[]` (≤15), `areas[]` (≤20).

## 3. Datos

- Migración **v6 aditiva**: tabla `plant (project_id PK → project ON DELETE CASCADE ON UPDATE CASCADE, document
  TEXT, updated_at)`. `BACKUP_BEFORE_VERSION` = 6; fixture `fixtures/base-v5/pulse.db` + prueba.
- Copia publicada **v4** = v3 (transfer opcional) + `data.plant` + `computed.plant`; solo se escribe si el proyecto
  es planta. v2/v3 salen byte a byte como antes. Fixture `fixtures/copia-publicada-v4/`. Plant ilegible en una
  copia: se carga el proyecto con motivo (patrón `resolveCopyTransfer`).
- Guardar `plant` (servicio): valida → transacción (documento + sincroniza `general.plannedEndDate` ← COD,
  `general.phase` ← paso actual, y `schedule.keyDates` por nombre conservando `actualDate` y `linkedTaskId`) →
  recalcula → publica.
- `computeProject`: para planta, hitos = hitos vigentes + fechas clave (`Completado` si `stepsReady`); avance =
  cronograma si tiene tareas, si no `checklistPct` con fuente `levantamiento`. El Tablero (`aggregate.ts`) aplica
  la misma regla (una sola función compartida).

## 4. Interfaz

Ruta `#/p/P-007/levantamiento/<sub>`. Ficha de planta: pestañas CA-03, `nextStep` propio, KPIs y Resumen de
planta. Levantamiento: un estado de documento con borrador y barra «Guardar / Descartar» (patrón
`transfer-state.ts`); la pestaña «Proyecto» guarda además los datos generales. Lista y Tablero: etiqueta «Planta
nueva», «Compuerta paso N», sin contar como «sin clasificar».

## 5. Excel

Se abre `plant-template.xlsx` con exceljs y se llenan las celdas como lo hace el dashboard de referencia (misma
asignación fila/columna), con sus tres correcciones de exceljs (validaciones solapadas, `_FilterDatabase` y
`outlinePr`, resultados de fórmula inválidos), protección por celdas amarillas y `lockStructure`, más `_meta`
oculta. Saneo: celdas de texto que empiecen por `=`, `+`, `-`, `@` se escriben como texto, nunca como fórmula.

## 6. Pruebas y riesgos

TDD por tarea; dominio ≥ 80 %. Riesgos: (R1) romper v2/v3 de la copia → prueba byte a byte existente; (R2)
exceljs altera la plantilla → prueba que compara hojas, encabezados, fórmulas y validaciones; (R3) documento
grande → topes y borrador de 1 MiB; (R4) doble fuente de fechas → una sola dirección Levantamiento → cronograma.

## 7. Tareas

Bloques en orden; un solo escritor a la vez. Riesgo según `rsc risk` (2 = panel).

| ID | Bloque | Tarea | CA | Riesgo | Hecho cuando |
|---|---|---|---|---|---|
| T601 | A | Tipos, esquema, documento inicial y reglas del dominio; `PlantPort`; prueba de separación de módulos | 01,07,08,09,10,12,16 | 1 | vitest `energy-plants` |
| T602 | A | Migración v6, repositorio, validación y servicio (crear planta, guardar, sincronizar general/cronograma) | 01,14,16,20,21 | 2 | vitest `pmo/main` + fixture base-v5 |
| T603 | A | Copia v4, publicador, recuperación, `computeProject`, salud y avance | 14,15,22 | 2 | fixtures v2/v3 intactas + v4 |
| T604 | A | IPC, composición en `main`, borrador 1 MiB, preload | 01,14 | 2 | `api.test.ts` |
| T605 | B | Mover componentes compartidos a `renderer/ui` | — | 1 | suite verde sin cambios de conducta |
| T606 | B | «Nuevo proyecto» crea planta; ruta; pestañas, botón principal, KPIs y Resumen de planta; lista | 01–04, 09 | 1 | pruebas de componente |
| T607 | B | Levantamiento: estado y guardado; Proyecto, Fechas | 05,06,14,16,24 | 1 | pruebas de componente |
| T608 | B | Cuestionario y Checklist con compuertas | 07,08 | 1 | pruebas de componente |
| T609 | B | Tablero del portafolio y ficha de solo lectura | 17,22 | 1 | pruebas de `portfolio` |
| T610 | C | Requerimientos (con automatismo y filtros) | 10 | 1 | pruebas |
| T611 | C | Equipos, Personal, Tickets | 11,12 | 1 | pruebas |
| T612 | C | Supuestos, Aprobaciones, Cambios | 13 | 1 | pruebas |
| T613 | D | Exportación a Excel con la plantilla y botón | 18 | 2 | prueba contra la plantilla + apertura con openpyxl |
| T614 | D | Transferencia prellenada, fechas «del Levantamiento» en cronograma, libro en carpeta del equipo | 19,20,23 | 1 | pruebas |
| T615 | E | Versión 2.0.0, instalador, guía HTML en `entrega/PULSE PMO 2.0.0/` | — | 1 | instalador generado |
| T616 | E | Verify, panel de tres refutadores y correcciones | todos | 2 | informe en `reviews/` |

Fuera de tareas (diferido, decisión del encargo): precarga del cronograma con las actividades de los 12 pasos.
