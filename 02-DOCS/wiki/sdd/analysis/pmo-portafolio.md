---
type: analysis
title: Análisis de coherencia — pmo-portafolio (segunda pasada)
description: Lectura cruzada de constitución v2.1.0, spec, plan y 26 tareas del Tablero del portafolio. Veredicto PASA, con cuatro hallazgos LOW y una confirmación pendiente del responsable.
tags: [sdd, analysis, pmo, portafolio]
timestamp: 2026-12-05T18:00:00Z
topic: sdd
slug: pmo-portafolio
---

# Análisis de coherencia — `pmo-portafolio` (segunda pasada)

> Lee: [constitución v2.1.0](../constitution.md) · [spec](../specs/pmo-portafolio.md) · [plan con tareas T101–T126](../plans/pmo-portafolio.md).
> Solo informa: no se editó ningún artefacto. Sustituye al informe de la primera pasada (BLOQUEADO: 1 CRITICAL,
> 2 HIGH, 8 MEDIUM, 3 LOW), que sigue en el historial de git.

**GATE: PASA** — 0 CRITICAL, 0 HIGH, 0 MEDIUM, 4 LOW.

## Cómo quedaron los hallazgos de la primera pasada

| # | Antes | Cómo se resolvió | Estado |
|---|---|---|---|
| F1 | CRITICAL | Enmienda v2.1.0, principio 4c, ratificada el 2026-12-05; 3b remite a 4c; línea nueva en la Definición de Hecho | resuelto |
| F2 | HIGH | AC13 en la spec (200 proyectos ≤ 5 s); T113 mide 200 proyectos mezclando `.xlsx` y JSON | resuelto |
| F3 | HIGH | T126, página wiki del formato de lectura, antes de T101 (principio 24) | resuelto |
| F4 | MEDIUM | T103 y T107 rechazan `.xlsm` y `.xls`; el plan §3.2 lo dice | resuelto |
| F5 | MEDIUM | EDGE-1 trazado en T110 y T122 | resuelto |
| F6 | MEDIUM | EDGE-2 trazado en T115 (tema, última pestaña, filtros se reinician) | resuelto |
| F7 | MEDIUM | La spec incluye la excepción de mismo autor y el caso «autor desconocido»; AC12; T106 lo prueba | resuelto |
| F8 | MEDIUM | El contrato del lector (§3.2) incluye Parámetros | resuelto |
| F9 | MEDIUM | Bloques *Interfaces* en T106, T107, T108, T111, T115, T119, T121 y T122; el contrato de `portfolio.exportPdf` está en §3.3 | resuelto |
| F10 | MEDIUM | T115 crea el registro de pestañas con un archivo y un CSS por pestaña | resuelto |
| F11 | LOW | §3.3 dice 22 y 23 operaciones; §5 tiene filas de AC12, AC13 y AC14 | resuelto |
| F12 | LOW | AC14 en la spec | resuelto |
| F13 | LOW | T103 nombra la revisión de seguridad (skill `review`, lente `refuter-security`) | resuelto |
| F14 | MEDIUM | T112 compara el Tablero con la vista calculada de «Mis proyectos» | resuelto |

## Mapa de cobertura

| REQ | Requisito (corto) | Tareas | Estado |
|---|---|---|---|
| AC1 | Libro original + exportado | T101, T102, T107, T109, T118, T123 | covered |
| AC2 | Cifras = «Mis proyectos» | T104, T105, T112, T117 | covered |
| AC3 | Archivo ilegible | T101, T103, T107, T109, T118, T123 | covered |
| AC4 | ID repetido → sufijo y aviso | T106, T118 | covered |
| AC5 | Riesgo Alto + filtro Crítico | T110, T111, T116, T121 | covered |
| AC6 | Fecha de corte | T110, T111, T116, T122 | covered |
| AC7 | Cerrados | T110, T116 | covered |
| AC8 | Refresco al volver / 3 min | T108, T115 | covered |
| AC9 | Sin internet | T123 | covered |
| AC10 | Teclado y glifo | T116–T118, T120–T123 | covered |
| AC11 | Sin proyectos | T109, T115 | covered |
| AC12 | Mismo autor en dos formatos, una vez | T106 | covered |
| AC13 | 200 proyectos ≤ 5 s | T113 | covered |
| AC14 | PDF horizontal con filtros y corte | T119, T123 | covered |
| EDGE-1 | Sin fechas o sin clasificar | T110, T122 | covered |
| EDGE-2 | Tema y última pestaña; filtros se reinician | T115 | covered |
| ERR-1 | Sin ruta técnica | T103, T119 | covered |
| C-4c/17 | Solo `.xlsx`, solo lectura, con tope | T103, T107 | covered |
| C-22 | 200 proyectos ≤ 5 s | T113 | covered |
| C-24 | Página wiki antes de implementar | T126 | covered |
| DRIFT | T126 traza a la constitución (24, 4c), no a la spec: es lo que exige la constitución, no deriva | | aceptado |

## Hallazgos nuevos

| # | Sev. | Tipo | Artefacto A | Artefacto B | Conflicto | Se resuelve en |
|---|---|---|---|---|---|---|
| N1 | LOW | Contradicción interna | Plan, *Review Workload Forecast* («(9) T101–T113») | T126, que va antes de T101 | El pronóstico de entrega no cita T126 (bloque 9) ni el cambio de archivos de la página wiki. | `tasks` |
| N2 | LOW | Contradicción interna | Plan, T125 («criterios AC1–AC11 y PDF») y la leyenda inicial de las tareas («PDF = comportamiento») | Spec, ahora con AC12–AC14 | Los textos de T125 y de la leyenda siguen hablando de AC1–AC11 más «PDF». | `tasks` |
| N3 | LOW | Cobertura | Plan §6 (Orden y dependencias: no menciona T126) | Tareas: T126 va primero | El orden del plan no cita la página wiki antes del bloque 9. | `plan` |
| N4 | LOW | Procedimiento | Spec, *Revisions* («Pendiente de confirmación del responsable») | Estado `approved` en la cabecera | Los cambios de la spec tras `clarify` (AC12–AC14, mismo autor, autor desconocido) aún no los confirmó el responsable por escrito. | el responsable confirma (queda registrado en *Revisions*) |

## Routing recomendado

- **`tasks`:** N1, N2 (retoques de texto, sin cambiar tareas).
- **`plan`:** N3 (una línea en §6).
- **Responsable:** confirmar los cambios de la spec (N4).
- Los cuatro son LOW y se pueden aceptar. El gate abre.

## Qué NO se verificó

- No se probó que `rsc` acepte `T101…` con numeración desde 101 en sus guardas.
- Los umbrales y reglas del dominio no se releyeron contra el código; se tomó lo que dice el plan.
- Las rutas de archivo previstas en las tareas no existen aún, así que el nivel de riesgo (1 en todas) es previsión.
- La viabilidad de 200 proyectos en ≤ 5 s con `exceljs` está sin medir; T113 la mide.
