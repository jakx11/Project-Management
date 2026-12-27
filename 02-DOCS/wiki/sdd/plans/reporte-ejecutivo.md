---
type: plan
title: Plan · Reporte ejecutivo gráfico
description: Cómo se construye el reporte ejecutivo y su publicación en la carpeta del equipo.
tags: [sdd, plan, pmo, reporte]
timestamp: 2026-12-27T00:00:00Z
topic: sdd
slug: reporte-ejecutivo
---

# Plan · Reporte ejecutivo gráfico

Spec: `specs/reporte-ejecutivo.md`. Se publica como 2.5.0.

## Diseño

- Los datos salen del proceso principal, no de la pantalla: `loadPortfolio` sobre la carpeta del equipo y `summarize`, las mismas reglas del Tablero.
- Tres piezas separadas: datos del reporte (puro), generador del HTML (estilos y guion fijos, CSP con hashes, datos como JSON escapado) y escritor (archivo temporal y renombrado).
- El escritor corre solo si «Este equipo publica el reporte ejecutivo» está marcado (desactivado al instalar). Se dispara tras publicar un proyecto y en el ciclo de reintento; no reescribe si los datos no cambiaron.

## Tareas

| # | Tarea | Criterios | Se comprueba con |
| --- | --- | --- | --- |
| 1 | Datos del reporte a partir del resumen del Tablero | 2, tabla de datos | pruebas unitarias frente a las cifras del Tablero |
| 2 | Generador HTML: selector, ficha, gráficos, logo, claro/oscuro, tabla plegada | 1 a 6 | pruebas de escapado y CSP, e2e en navegador |
| 3 | Escritura en la carpeta, interruptor y avisos | 7, 8 | pruebas de fallo y reintento, e2e |
| 4 | Botón HTML de Portafolio y lista «ID y nombre» en los demás reportes | 9, fuera de alcance | unitarias y e2e |
| 5 | Manual, guía y versión 2.5.0 | | generación del manual |

Riesgo: entra texto capturado en un guion y se escribe solo en una carpeta compartida. Panel de tres revisores al cierre.
