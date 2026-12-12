---
type: analysis
title: Análisis de coherencia — pmo-transferencia-cierre
description: Lectura cruzada de la constitución v2.1.1, la spec (CT-01 a CT-29), el plan (§0–§7, D-1 a D-10) y las tareas T401–T449 de la transferencia y el cierre; mapa de cobertura, hallazgos por severidad y a qué fase vuelve cada uno. Segunda pasada: GATE PASS (0 CRITICAL, 0 HIGH).
tags: [sdd, analysis, pmo, transferencia, cierre]
timestamp: 2026-12-11T23:00:00Z
topic: sdd
slug: pmo-transferencia-cierre
---

# Análisis de coherencia — Transferencia y Cierre

> Spec: [pmo-transferencia-cierre](../specs/pmo-transferencia-cierre.md) · Plan y tareas:
> [pmo-transferencia-cierre](../plans/pmo-transferencia-cierre.md) · Constitución [v2.1.1](../constitution.md) ·
> Corrido el 2026-12-11. **Solo informa: no se editó ninguno de los cuatro artefactos.**
> Código leído para comprobar lo que el plan afirma: `src/main/api.ts`, `src/modules/pmo/ui/portfolio/ProjectTab.tsx`,
> `src/shared/db/backup.ts`, `e2e/cronograma.e2e.ts`, `package.json`.

## Veredicto (segunda pasada, tras las correcciones)

**`GATE: PASS`** — 0 CRITICAL, 0 HIGH, **3 MEDIUM**, 2 LOW. Los dos HIGH de la primera pasada están cerrados: H-1 con D-11 y
T450; H-2 con T451. Se releyó el plan con T401 a T452 contra la spec, la constitución y el código (`ProjectTab.tsx`,
`api.ts`); `npx @ericrisco/rsc spec gate` sigue en PASS. Los medios no bloquean, pero dos piden tu decisión antes de
implementar.

## Cobertura

CT-01 a CT-29 y CT-12b: cubiertos de la spec al plan y a las tareas (tabla *Cobertura* del plan, ya con T450 a T452).
Requisitos de la spec que no son un CT, ahora todos `covered`: vista de solo lectura en el Tablero → T450; ejemplos en
`fixtures/` del Excel exportado → T451; contenido del PDF → modelo de la vista (T435) + páginas y orientación (T444);
textos nuevos → T452. Las tareas T450 a T452 trazan a la spec.

## Hallazgos de esta pasada

| # | Severidad | Tipo | Artefacto A (lugar) | Artefacto B (lugar) | Conflicto | Resolver en |
|---|---|---|---|---|---|---|
| N-1 | MEDIUM | CONTRADICTION | Boceto aprobado: estado 49 y D15 (la pestaña completa en solo lectura, controles deshabilitados, imprimir y exportar disponibles) | Plan D-11 y T450: ficha-resumen en `ProjectTab`, sin imprimir ni exportar | El plan se aparta de un diseño que el responsable ya aprobó, y D-11 y D-12 aún no tienen su aprobación (la cabecera del plan aprueba solo D-1 a D-10) | `plan` (el responsable aprueba D-11 y D-12; si no, vuelve a D15) |
| N-2 | MEDIUM | AMBIGUOUS | Plan §0 y D-9: un texto nuevo solo entra con aprobación | T450: «Sin transferencia: la pestaña no se ha abierto.» y el aviso «Solo lectura» de la ficha | Ese texto no está en el apéndice, y «no se ha abierto» contradice D-6 (la transferencia existe al guardarse, no al abrirse). T452 solo cubre dos textos | `tasks` (corregir el texto y sumarlo a T452) |
| N-3 | MEDIUM | AMBIGUOUS | Plan §3.1 (digest ampliado) | T410, T439 y T441: el digest que viaja en `PortfolioProject` | La ficha de solo lectura necesita los motivos de los veredictos; el digest trae los datos para derivarlos, pero ninguna prueba exige que la ficha y `summarize` den los mismos textos | `tasks` (añadir a T450 la comparación contra `summarize`) |
| N-4 | LOW | AMBIGUOUS | T450 depende de T441 y T442 | — | Podría empezar tras T441; esperar a T442 solo evita tocar los mismos archivos de UI | ninguna |
| N-5 | LOW | DRIFT | T451 | Spec | Justificado: la spec lo pide en *Cómo lo demuestra* | ninguna |

Los medios de la primera pasada (M-1, M-3, M-4, M-5) y los bajos L-2 y L-4 están resueltos; M-2 y L-1 quedaron como filas
de aclaración en la spec.

> **Actualización 2026-12-11:** el responsable aprobó D-11 y D-12 y el plan corrigió N-1, N-2 y N-3; quedan solo los dos LOW.

## Ruta de resolución

| Fase | Hallazgos | Qué hacer |
|---|---|---|
| `plan` | N-1 | Aprobación escrita de D-11 y D-12 (o volver a D15) |
| `tasks` | N-2, N-3 | Cambiar el texto vacío de T450 por «Sin transferencia guardada.», sumarlo a T452 y exigir en T450 que los textos de la ficha salgan de `summarize` |

Se puede implementar sin tocar nada más: ni N-2 ni N-3 bloquean, pero N-1 conviene cerrarlo **antes** del bloque F.

```json result-envelope
{
  "status": "complete",
  "executive_summary": "Second pass after corrections: GATE PASS, 0 CRITICAL, 0 HIGH, 3 MEDIUM, 2 LOW. Tasks T401-T452 cover CT-01..CT-29.",
  "artifact": "02-DOCS/wiki/sdd/analysis/pmo-transferencia-cierre.md",
  "next_recommended": "implement",
  "risk": "medium",
  "skill_resolution": { "used": ["analyze"], "missing": [], "fallback": [], "compact_rules": ["Read adversarially across artifacts, not inside one.", "A finding without a location is an opinion."] },
  "evidence": ["report path exists", "no CRITICAL or HIGH", "spec gate PASS"]
}
```
