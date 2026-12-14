---
type: analysis
title: Análisis de coherencia — pmo-v1-2-cambios
description: Cruce de constitución, spec, plan y tareas de la versión 1.2.0 antes de implementar.
tags: [sdd, analysis, pmo, v1.2.0]
timestamp: 2026-12-14T12:45:00Z
topic: sdd
slug: pmo-v1-2-cambios
status: pass
---

# Análisis — pmo-v1-2-cambios (PASS: 0 HIGH, 2 MEDIUM)

- **Cobertura:** los 16 cambios (C-01…C-16) tienen criterio (CA-01…CA-18) y al menos una tarea (T501…T519). Sin tareas huérfanas.
- **Constitución:** sin contradicciones. 8a (migración v5 con fixture y prueba) está en T509; 17 (logo local); 19 (ayudas por teclado, íconos con nombre, movimiento reducido); 9 (textos en español, identificadores en inglés).
- **MEDIUM-1:** C-10 toca `src/main/` y el esquema: ruta que REVIEW.md manda a persona → el bloque C se marca tier 2 y se pide aprobación al cierre (decision queue S7).
- **MEDIUM-2:** C-12 podría bloquear texto legítimo; se acota en S10 a nombres de persona.
- **Ambigüedades resueltas:** S1–S14.
- **Riesgo de regresión:** el filtro de teclas y el botón de fila nuevo cambian pruebas existentes de formularios; se actualizan donde dependían de «Editar».
