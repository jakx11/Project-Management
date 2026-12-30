---
type: analysis
title: Análisis de consistencia — Rediseño «sala de control»
description: Lectura cruzada de constitución v2.1.1, spec, plan y tareas (T001–T022) antes de implementar.
tags: [sdd, analysis, diseno]
timestamp: 2026-12-29T23:59:00Z
topic: sdd
slug: rediseno-sala-de-control
---

# Análisis — Rediseño «sala de control»

**GATE: PASS** (re-lectura tras las correcciones del 2026-12-29) — 0 CRITICAL · 0 HIGH · 0 MEDIUM · 1 LOW aceptado.

La primera lectura dio BLOCKED (1 HIGH, 3 MEDIUM, 2 LOW). Resueltos en su fase, ver la columna «Resuelto» y `decisions.md`: 1 (plan: commits a `main` sin PR, T001), 2 (spec: lecturas reales, seis en el Tablero), 3 (spec y plan: se quita «Sin datos»), 4 (plan y T020: `DESIGN.md` y `principios-de-diseno.md`; la constitución no cambia), 5 (T021 anotada como regla de release). El 6 (revisiones visuales a mano) queda aceptado: la spec las reserva al responsable.

Artefactos leídos: [constitución v2.1.1](../constitution.md), [spec](../specs/rediseno-sala-de-control.md), [plan con tareas](../plans/rediseno-sala-de-control.md).

## Mapa de cobertura
| Criterio | Requisito (corto) | Sección del plan | Tareas | Estado |
|---|---|---|---|---|
| AC1 | Salud crítica con rombo + texto, ≥ 1,3× | §2, §3 | T004, T006, T011, T012 | covered |
| AC2 | Estado sin color | §2 `StateMark` | T004, T006, T016 | covered |
| AC3 | Pulso hasta PC3, resto punteado | §2, §3 `pulseModel` | T005, T007, T008, T009 | covered |
| AC4 | Movimiento reducido | §3 `PulseTrack` | T008, T009 | covered |
| AC5 | Totales del Tablero cuadran | §4, §5 | T011, T012, T015 | covered |
| AC6 | 390 px sin scroll, matriz en lista | §5, §6.3 | T010, T018, T019 | covered |
| AC7 | Contraste AA claro/oscuro | §5 | T002, T003, T014 | covered |
| AC8 | Logo sin placa blanca | §2 (logo), R3 | T014 | covered |
| AC9 | PDF del Tablero | §6.7 | T016, T021 | covered |
| AC10 | Excel idéntico | §1 hallazgo 1 | T017 | covered |
| AC11 | Otras pantallas conservan cabecera | D3 | T013 | covered |
| AC12 | Matriz conserva sus 8 filas | §1 hallazgo 2 | T009, T010 | covered |
| AC13 | Acciones existentes intactas | §5 | T012, T015, T018 | covered |
| Comportamiento «Sin datos» | indicador y pulso en gris | §3 | T004, T005 | covered (hallazgo 3 resuelto: se quitó «Sin datos») |
| Comportamiento «—» sin valor | nota, no cero | §3 `stripModel` | T011 | covered |
| — | Enmendar constitución | §6.9 | T020 | covered (hallazgo 4 resuelto: `DESIGN.md` y `principios-de-diseno.md`) |
| — | Manual de usuario | §6.9 | T021 | covered (hallazgo 5 resuelto: regla de release anotada) |

## Hallazgos
| # | Sev. | Tipo | Artefacto A | Artefacto B | Conflicto | Resolver en |
|---|---|---|---|---|---|---|
| 1 | HIGH | Constitución | Constitución, principio 13: «los cambios van directo a `main`… se enmienda para exigir PR» | Plan, Pronóstico de entrega: «autochain: PR en cinco entregas»; T001 crea rama propia | El plan asume PR y rama de entrega; la constitución vigente no pide PR. Usar worktree para aislarse de las 2.x sí es válido; mezclar vía PR no está previsto | `plan` (decir «cinco entregas de commits que llegan a `main` desde el worktree, sin PR salvo que lo pidas») |
| 2 | MEDIUM | Contradicción | Spec, Comportamiento: «Tablero: la salud del portafolio y **cuatro** lecturas» | Código: `KpiStrip` del Portafolio tiene **seis** indicadores; plan D2 conserva el contenido real; T015 no dice cuántos | Aplicar la spec al pie de la letra quitaría indicadores que la app muestra hoy | `clarify` (spec: «las lecturas reales del Tablero, hoy seis») |
| 3 | MEDIUM | Ambigüedad | Spec, Comportamiento (error): «indicador dice “Sin datos”»; plan §3 `StateMark`/`pulseModel` aceptan `'Sin datos'` | Dominio: `HealthStatus` solo tiene Saludable / Atención / Crítico; no hay camino que produzca «Sin datos» para la salud | Se construiría un estado que ningún dato alcanza (código muerto) o se inventaría su causa | `clarify` (¿cuándo ocurre? si nunca, quitarlo de spec y plan) |
| 4 | MEDIUM | Drift | Spec «Qué debe respetar» y plan T020: «enmendar la constitución (MINOR)» | Constitución v2.1.1: no contiene ninguna regla de aspecto, colores ni tipografías; solo 19 (estado no solo por color) que el diseño ya cumple. Lo que cambia vive en `DESIGN.md` y `principios-de-diseno.md` | Una enmienda MINOR sin regla que enmendar; además T020 olvida `principios-de-diseno.md` | `plan` / `tasks` (T020: enmendar `DESIGN.md` y `principios-de-diseno.md`; constitución solo si se decide añadir un principio de identidad visual) |
| 5 | LOW | Drift | Plan T021 (manual de usuario) | Spec: ningún criterio de aceptación lo menciona | Viene de tu regla de release («manual en cada release»), no de la spec | `tasks` (anotar la fuente, o añadir un criterio) |
| 6 | LOW | Ambigüedad | Tareas T016, T019, T021: «revisado a mano» | — | El check humano está bien, pero no deja evidencia ejecutable | aceptar: son revisiones visuales que la spec ya reserva al responsable |

## Por qué importan los de severidad alta y media
- **1:** si el implementador abre PR por costumbre del plan, rompe la regla de «directo a `main`» o te obliga a una enmienda que no pediste.
- **2:** sería como cambiar el tablero de un coche y dejar dos relojes fuera: se pierde información que hoy tienes.
- **3:** un estado sin causa conocida es un botón que nadie puede pulsar.
- **4:** ratificar una enmienda sin contenido solo deja ruido en el registro.

## Rutas de resolución
- `plan`: hallazgos 1 y 4 (y T020).
- `clarify`: hallazgos 2 y 3.
- `tasks`: hallazgo 5.

## Comprobaciones que pasaron
- Cada criterio tiene al menos una tarea; ninguna tarea carece de criterio, salvo T020 y T021 (hallazgos 4 y 5).
- §0 Restricciones globales presente; T006, T007, T009 y T012 llevan bloque de Interfaces con firmas exactas.
- Excel: ninguna tarea toca `src/modules/pmo/export`; T017 lo demuestra.
- Módulos separados (principio 10): todo el trabajo cae en `src/renderer` y `src/modules/pmo/ui`; no hay imports entre módulos.
- Accesibilidad (19): StateMark siempre con texto; pulso con texto alternativo.
