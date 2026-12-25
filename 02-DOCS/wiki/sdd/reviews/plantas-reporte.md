---
type: review
title: Revisión de cierre — plantas-reporte (2.2.0)
description: Panel de tres refutadores sobre el reporte de plantas, sus hallazgos y cómo se cerró cada uno.
tags: [sdd, review, plantas, reporte, v2.2.0]
timestamp: 2026-12-25T01:00:00Z
topic: sdd
slug: plantas-reporte
source_state: bbbab65 (clean)
---

# Revisión de cierre — plantas-reporte

Spec: [specs/plantas-reporte.md](../specs/plantas-reporte.md) · Progreso: [progress](../progress/plantas-reporte.md)

Panel de corrección, seguridad y pruebas, 1 ronda, sobre `01bf0df`. Libro de revisión: `plantas-reporte/closing`, registrado en `bbbab65`.
**Veredicto: APPROVE WITH NITS.** Sin bloqueantes ni defectos abiertos.

## Hallazgos

| Lente | Hallazgo | Resultado |
|---|---|---|
| Corrección | El PDF salía sin la leyenda del mapa ni el aviso «No entran en las cifras» | Corregido en `97857ac`, con comprobación en el e2e |
| Corrección | Con solo una planta ilegible decía «Ninguna planta cumple los filtros» | Corregido en `97857ac`, con prueba |
| Seguridad | La petición del PDF rechazaba tipos de planta de más de 500 caracteres | Corregido en `97857ac`, con prueba |
| Pruebas | 16 hallazgos: 74 de 83 mutantes sobrevivían | Corregido en `bbbab65` (solo pruebas): mueren 78; los 5 vivos son equivalentes |
| Pruebas | CR-13 sin copia antigua congelada | Aceptado: el esquema de la planta no cambió desde `v2.0.0` |

`97857ac` y `bbbab65` son posteriores a la revisión y no volvieron a pasar por los refutadores.
El arreglo lo cubren sus pruebas; las pruebas nuevas, los mutantes aplicados por su autor.
