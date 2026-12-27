---
type: spec
title: Reporte ejecutivo gráfico
description: Reporte HTML gráfico del portafolio, que la app actualiza en la carpeta del equipo.
tags: [sdd, spec, pmo, reporte]
timestamp: 2026-12-27T00:00:00Z
topic: sdd
slug: reporte-ejecutivo
status: aprobada por el usuario el 2026-12-27 (un solo equipo publica)
---

# Reporte ejecutivo gráfico

Boceto aprobado: `02-DOCS/raw/bocetos/reporte-ejecutivo.html` (datos inventados).

## Para qué

Que un ejecutivo vea el portafolio en gráficos, con poco texto, en un solo archivo que siempre es el vigente.

## Qué gráficos salen de cada dato

| Bloque | Dato de la app |
| --- | --- |
| Cifras: proyectos, requieren atención | proyectos no cerrados; salud distinta de saludable |
| Avance promedio | avance de cada proyecto (sin dato: no entra en el promedio) |
| Presupuesto ejecutado | ejecutado ÷ aprobado, sumando USD |
| Dona de salud | salud del Tablero, incluido «sin datos» si lo hay |
| Avance frente a presupuesto | los dos porcentajes por proyecto |
| Proyectos por fase | fase |
| Riesgos altos | riesgos altos vigentes por proyecto |
| Próximos Puntos de Control | fecha planeada del próximo PC; sin fecha, se cuenta aparte |
| Ficha (un solo proyecto) | avance, presupuesto, ruta PC1–PC7, matriz probabilidad × impacto |
| Ficha de una planta | avance, presupuesto y compuertas de los 12 pasos, en lugar de la ruta PC |

Los cálculos son los mismos del Tablero: el reporte no inventa reglas nuevas.

## Criterios de aceptación

1. Se eligen uno o varios proyectos, con buscador; cada opción dice solo ID y nombre. Todo el reporte se ajusta.
2. Con un solo proyecto aparece su ficha.
3. Clic en la dona o en un proyecto filtra; «Ver todo» lo deshace.
4. Lleva el logo de CMI, la fecha y hora de corte y un botón claro/oscuro.
5. El detalle en tabla va plegado al final.
6. Es un solo archivo sin red, con la misma política de seguridad y todo texto escapado.
7. La app escribe `Reporte ejecutivo.html` en la carpeta del equipo y lo actualiza cuando cambian los datos propios o los de una copia del equipo.
8. Si la escritura falla, la app avisa y reintenta; nunca deja un archivo a medias.
9. Se puede seguir guardando a mano desde el botón HTML de la pestaña Portafolio.

## Fuera de alcance

Riesgos, Hitos, Plantas y cronograma conservan su reporte actual (solo se corrige que la lista del proyecto diga ID y nombre). No hay historial ni tendencias, ni servidor.

## Riesgo y decisión abierta

**Quién escribe el archivo.** Si lo escriben varios equipos a la vez, OneDrive crea copias en conflicto y habría varias «verdades».

- **Decidido:** un solo equipo lo publica, con un interruptor «Este equipo publica el reporte ejecutivo». Límite: se actualiza solo con ese equipo encendido y la app abierta.
- Alternativa: cualquiera lo escribe. Siempre más fresco, con riesgo de copias en conflicto.

El archivo reúne datos de todo el equipo: quien tenga acceso a la carpeta lo puede leer.
