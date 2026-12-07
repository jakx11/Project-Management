---
type: analysis
title: Análisis de coherencia — pmo-proyecto
description: Cruce de constitución v2.0.0, spec, plan y tareas de pmo-proyecto antes de implementar (segunda corrida).
tags: [sdd, analyze, pmo]
timestamp: 2026-12-04T15:00:00Z
topic: sdd
slug: pmo-proyecto
---

# Análisis de coherencia — `pmo-proyecto`

> Leídos: [constitución](../constitution.md) v2.0.0 · [spec](../specs/pmo-proyecto.md) (`clarified`, CA-01 a
> CA-33) · [plan](../plans/pmo-proyecto.md) (tareas T001-T030) · segunda corrida del 2026-12-04.
> La primera corrida quedó BLOCKED con 12 hallazgos; abajo se dice cómo se cerró cada uno.

**GATE: PASS** — 0 CRITICAL · 0 HIGH · 0 MEDIUM · 1 LOW (drift aceptado). Las dos suposiciones nuevas
fueron validadas por el responsable el 2026-12-04 («Sí, las 2»).

## Mapa de cobertura

| REQ | Requisito del spec (corto) | Plan | Tareas | Estado |
| --- | --- | --- | --- | --- |
| CA-01 | Crear, cerrar, reabrir; copia con meta | §3.2, §3.3, §4 | T011, T015, T018, T022 | covered |
| CA-02-05, CA-22 | Nivel, cortes, «Sin clasificar» | §3.1 `classify` | T004, T024 | covered |
| CA-06-08, CA-29 | Modos, veto, PC7 | §3.1 `controlPoints` | T006, T024 | covered |
| CA-09-10 | Nivel y escalamiento RAID | §3.1 `riskLevel` | T007 | covered |
| CA-11-13, CA-23 | Salud y señales | §3.1 `health` | T008 | covered |
| CA-14, CA-21 | Próximo PC | §3.1 `nextControlPoint` | T006 | covered |
| CA-15 | % avance de beneficio | §3.1 | T009 | covered |
| CA-16 | Borrador por campo | §3.2, R-5 | T011, T023, T027 | covered |
| CA-17 | «Pendiente de publicar» | §3.3, §4 | T015 | covered |
| CA-18 | Recuperar mis proyectos | §3.2 | T016, T026 | covered |
| CA-19 | Fixtures v1 y migración | §4 | T010, T015, T017 | covered (suposición del 2026-12-04: v0 vacía) |
| CA-20 | Estado con texto; teclado | §0, §5 | T023, T024, T028 | covered |
| CA-24, CA-32 | Excel PULSE (8 hojas) + `_meta` | §3.5 | T030, T017, T026, T028 | covered |
| CA-25-26 | ID propuesto y choques | §3.2, §4 | T012, T013, T026 | covered |
| CA-27-28 | Parámetros del equipo | §3.4 | T005, T014, T025 | covered |
| CA-30 | Tema oscuro y persistente | §3.2 | T021, T027 | covered |
| CA-31 | Sin red, mismas fuentes | §0, R-6 | T003, T027, T028 | covered |
| CA-33 | Hoja Parámetros con lo usado | §3.5 | T017 | covered |
| Reglas sin CA | Ancla 5, Anexo C, veto, Medio → Atención, «Pendiente» tardía, meta = línea base | §3.1, §5 | T006, T008, T009 (`regla:`) | covered |
| Casos borde | 4 rechazos con motivo | §3.2, §5 | T018 (`rechazo:`) | covered |
| Errores: migración falla | No abre la base, avisa, ofrece «Recuperar» | §4, §5 | T010, T026 | covered |
| — | Bocetos de las demás pantallas | §6 | T020 | DRIFT aceptado |

## Cierre de los hallazgos de la primera corrida

| # | Era | Cómo se cerró |
| --- | --- | --- |
| 1 | CRITICAL | Entrega en 6 bloques de commits directo en `main` (principio 13); decisión en `decisions.md`. |
| 2 | HIGH | T030 escribe `02-DOCS/wiki/pmo/formato-excel-pulse.md` antes de T017; el responsable la aprueba (principio 24). |
| 3 | HIGH | *Clarify*: 8.ª hoja visible Parámetros en el spec, CA-24 actualizado, CA-33 nuevo; plan §0 y §3.5, T017. |
| 4 | MEDIUM | T001, T002 y T017 piden entrada en `decisions.md` y `npm audit --omit=dev` sin altos ni críticos. |
| 5 | MEDIUM | T010 prueba la migración que falla; §4 define `MigrationFailed`; T026 muestra el aviso y «Recuperar». |
| 6 | MEDIUM | T018 lleva 4 pruebas `rechazo:` que no escriben nada. |
| 7 | MEDIUM | T006, T008 y T009 llevan pruebas `regla:` nombradas; §5 las lista. |
| 8 | MEDIUM | Suposición tomada en el spec: CA-19 con v0 vacía; se vuelve real con el esquema v2. |
| 9 | MEDIUM | Bloques *Interfaces* para T012, T013, T016, T017 (ampliado) y T018. |
| 10 | LOW | DRIFT aceptado (T020), registrado en `decisions.md`. |
| 11 | LOW | Suposición tomada en el spec: un PC con «Veto» no cuenta como aprobado; `blockedByVeto` en §3.1 y T006. |
| 12 | LOW | T029 suma el lector y la validación de la carpeta del equipo a la cobertura ≥ 80 %. |

## Hallazgos que quedan

| # | Severidad | Tipo | Dónde | Nota | Se resuelve en |
| --- | --- | --- | --- | --- | --- |
| A | — | Suposición **validada** 2026-12-04 | Spec, *Puntos a clarificar* (CA-19, v0 vacía) | Validada por el responsable («Sí, las 2») | Cerrado |
| B | — | Suposición **validada** 2026-12-04 | Spec, *Puntos a clarificar* (veto bloquea el próximo PC) | Validada; la regla de «próximo PC» del spec ya la incluye | Cerrado |
| C | LOW | DRIFT | T020 | Aceptado el 2026-12-04 | — |

Revisado también: ninguna mención de «7 hojas» queda en spec ni plan; T017 perdió `[P]` porque ahora depende
de T014 y T030; T030 es tier 0 (`rsc risk`: docs).

```json result-envelope
{
  "status": "complete",
  "executive_summary": "Second run: all 12 first-run findings closed; 0 CRITICAL/HIGH/MEDIUM; 1 LOW (accepted drift). Two new assumptions validated by the owner.",
  "artifact": "02-DOCS/wiki/sdd/analysis/pmo-proyecto.md",
  "next_recommended": "implement",
  "risk": "low",
  "skill_resolution": {"used": ["analyze"], "missing": [], "fallback": [], "compact_rules": ["Read adversarially across artifacts, not inside one.", "A finding without a location is an opinion."]},
  "evidence": ["coverage map CA-01..CA-33", "closure table for findings 1-12", "rsc spec gate PASS", "rsc risk T030 tier 0"]
}
```
