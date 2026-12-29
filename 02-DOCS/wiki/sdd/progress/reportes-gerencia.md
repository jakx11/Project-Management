---
type: progress
title: Progreso — Reportes para gerencia (2.6.0)
description: Avance de T01 a T06 y decisiones tomadas que la spec no fijaba.
tags: [sdd, progress, reporte]
timestamp: 2026-12-27T23:59:00Z
topic: sdd
slug: reportes-gerencia
---

# Progreso — `reportes-gerencia`

Alcance de esta corrida: T01 a T06, hasta la parada **P**. T07 sin empezar. Sin instalador, sin subir versión y sin
panel de revisión (quedan para el cierre, por decisión del encargo).

## Tareas

| Tarea | Estado | Commit |
|---|---|---|
| T01 Armazón común | hecha: el HTML del portafolio sale idéntico (huella fijada antes de tocar) | `7035bb0` |
| T02 Historial, migración 8, copia 6 | hecha: un registro por día; bases y copias anteriores abren | `f0b44f9` |
| T03 Datos del reporte | hecha: pruebas en 14/15 días y 9/10 puntos | `eb76fdc` |
| T04 HTML del cronograma | hecha: abre sin red; el marcado se ve como texto | `498c9a0` |
| T05 PDF en ventana oculta | hecha: sin relajar la política de la ventana principal | `98d4c62` |
| T06 Botón «Generar…» | hecha: el Excel se pide igual que antes | `98d4c62` |

T05 y T06 quedaron en un solo commit.

## Decisiones que la spec no fijaba

- **Semáforo:** el avance se compara con los enteros que se muestran. Verde admite un fin adelantado.
- **Sin tareas:** semáforo gris con el rótulo «Sin tareas».
- **Curva real:** lo estimado reparte el avance actual de cada tarea entre su inicio real y su fin real o el corte;
  sin inicio real, cuenta en el fin. El último punto es el avance de hoy en la app, en la fecha de corte.
- **Planificado:** reparte los días de cada tarea por igual; las tareas sin línea base no cuentan.
- **Fechas clave:** su «línea base» es la fecha comprometida; el previsto es la fecha real o el fin de la actividad
  ligada. La columna se titula «Línea base o comprometida».
- **Historial:** se registra al guardar el cronograma, al importarlo y al guardar el Levantamiento de una planta. No
  al crear el proyecto. Recuperar una copia sin historial conserva el de la app.
- **Copia publicada:** un proyecto sin historial sigue saliendo en las versiones 2 a 5, byte a byte.
- **Respaldo previo a migrar:** pasa a llamarse `pulse.antes-v8-…`.
- **PDF:** la ventana oculta va sin guion, sin preload y en sesión propia sin red. Las listas se cortan en 12 filas
  con aviso; la tabla completa, los filtros y los avances por fase y responsable quedan solo en el HTML.
- **Reporte:** usa lo guardado; con cambios sin guardar, el diálogo lo avisa. Comentario de 2000 caracteres.
- **Impresión vieja del cronograma:** retirada (`schedule.exportPdf`, la hoja impresa y sus estilos).

## Fuera del alcance, encontrado de paso

- `fixtures/base-v6/pulse.db` no estaba en git (regla `*.db`): regenerado con su propia prueba y exceptuado.
- `prettier --check .` avisa por los JSON de `fixtures/copia-publicada-v2` y `v3`; ya pasaba antes.

## Pendiente

- Parada **P** superada: el usuario aprobó los ejemplos el 2026-12-27. Sigue T07.
- T13: el manual (`e2e/manual.manual.ts`) aún pulsa «Exportar reporte» en el cronograma y fallará hasta actualizarlo.

## Revisión de T01 a T06 (nivel 2, tres revisores, sobre `98d4c62`)

Un solo panel para las seis tareas, en vez de uno por tarea. No se despachó el verificador de hallazgos: el grave
se reprodujo en el revisor y en las e2e; los demás se comprobaron con una prueba.

| Hallazgo | Resultado |
|---|---|
| Grave: el PDF fallaba con la ruta temporal corta de Windows (`~`) | corregido, `60eb98f` |
| La curva empezaba después del primer avance registrado | corregido, `60eb98f` |
| Deshacer una importación dejaba su avance en el historial | corregido, `60eb98f` |
| Aviso «todavía no hay avances» con un corte pasado | corregido, `60eb98f` |
| Seis huecos de prueba (semáforo, curva, hitos, próximos 30 días, fases, historial y pasos) | pruebas añadidas |
| Seguridad y privacidad | sin hallazgos (solo lectura) |

Al mirar los ejemplos se corrigió además: leyendas sin estilo, primera página del PDF medio vacía, fecha clave
futura marcada «Vencido» (`9a058c6`) y la curva ilegible a 375 px.

### Para decidir después (review-after)

- **Tareas sin línea base:** el real pesa todas las tareas y el planificado solo las que tienen línea base. Una tarea
  añadida después baja el real y puede poner el semáforo en rojo. Recomendación: comparar solo las que tienen línea
  base, o decirlo en el reporte.
- **Deshacer sin tareas:** si al deshacer el cronograma queda vacío, el registro de ese día se conserva.

## T07 — Reporte de Proyecto (2026-12-27)

Operación `report.project`: con un proyecto elegido, «Exportar reporte» de la pestaña Proyecto da HTML o PDF desde el
principal, con el corte de la pestaña. Sin proyecto elegido sigue la hoja de la pestaña.

- **Sin «avance planificado»** (el boceto lo mostraba): el Tablero no recibe las tareas del cronograma.
- En PDF no salen las señales de salud ni los hitos: van en el detalle plegado del HTML.
- El reporte no lleva comentario para el comité (la spec lo pide solo en el de cronograma).
- Las reglas de papel pasaron a `PRINT_BASE` del armazón, compartidas con el de cronograma.
- La transferencia que muestra la pestaña no entra en este reporte; tiene sus propias actas.


Revisión (nivel 1, un revisor): los Puntos de Control del reporte salían solo del próximo y podían contradecir a la
pestaña; ahora ambos usan `portfolio/pc-state.ts`. Se añadió la prueba del botón PDF. El reporte del portafolio
conserva sus marcas de siempre (mismo comportamiento que en la 2.5.0; ahí vale la misma observación).

## T08 — Reporte de Riesgos (2026-12-28)

Operación `report.risks`: «Exportar reporte» de la pestaña Riesgos da HTML o PDF con los filtros del Tablero, el corte
y los de estado y nivel de la pestaña (la pantalla los guarda ahora). Las piezas comunes pasaron a `report-parts.ts`.

- La celda elegida en la matriz no cuenta como filtro: es una consulta al detalle.
- El PDF no lista «Todos los elementos» (detalle plegado, como en Proyecto). Con «Cerrados», «Medio» o «Bajo» el PDF
  trae las cifras pero casi no lista elementos.
- Revisión (nivel 1, un revisor): un defecto de estilo en pantalla angosta, corregido.

## T09 — Reporte de Hitos y beneficios (2026-12-28)

Operación `report.milestones`: filtros del Tablero, corte y el tipo de beneficio elegido en la pestaña. Beneficios con
números: barra frente a la meta; sin ellos, su estado en texto. La línea de tiempo incluye también los proyectos sin
fechas (la pestaña no los dibuja) y escribe los nombres debajo para que se lean en papel.

Revisión (nivel 1, un revisor): corregidos la omisión de esos proyectos, los puntos sin nombre en PDF, el detalle
plegado (cifras de beneficios) y la prueba de filtros. La e2e de la hoja en tabla pasó a la pestaña Datos.

## T10 — Reporte de Plantas (2026-12-28)

Operación `report.plants`, sobre `plantsView` (las mismas cifras que la pestaña) con gerente, «Incluir cerrados», corte,
tipo y estatus. Reemplaza la hoja que imprimía la pestaña, en HTML y PDF.

- La ficha completa de cada planta se conserva: plegada en el HTML y al final del PDF, una por página (la pedía la
  spec `plantas-reporte`; el boceto ejecutivo no la dibujaba).
- `PlantsTabPrint` y la exportación genérica de la pestaña quedan sin uso desde «Exportar reporte»; limpiarlos aparte.
- Revisión (nivel 1, un revisor): se recuperó lo que la hoja anterior traía y faltaba (próximas fechas clave, otras
  alertas, totales de requerimientos y tickets, criterio del estatus, datos de cada ficha), los signos del mapa de
  pasos y los mensajes sin plantas. Pruebas intermitentes vistas en corridas completas (publisher, PortfolioTab):
  pasan al repetir.

## T11 — Portafolio en PDF como su HTML (2026-12-28)

Operación `report.portfolio` (sustituye a `report.saveExecutiveHtml`): HTML y PDF con el corte y los filtros de la
pestaña (CR-16, CR-17). El archivo que se publica solo en la carpeta del equipo sigue sin filtros.

- Desviación de D-2: el HTML ejecutivo se dibuja con su guion y la ventana del PDF no ejecuta guiones. El PDF sale de
  `executive-print.ts`, fijo, con los mismos datos y cuentas; `executive-print.test.ts` compara las cifras.
- El HTML sin filtros no cambia. Filtrado, añade «Filtros: …» y se ofrece como «Reporte ejecutivo (filtrado).html»
  para no reemplazar el publicado. El PDF se llama «Reporte ejecutivo-<corte>.pdf».
- Con un solo proyecto el PDF trae su ruta y su matriz (en el HTML aparecen al elegirlo).
- La hoja impresa del Portafolio ya no se usa; sus pruebas pasaron a la pestaña Datos.
- Revisión (nivel 1, un revisor): sin bloqueantes; corregidos el nombre de la copia filtrada, el estado sin proyectos,
  la leyenda sin color y la prueba de cifras.
- Controles: vitest 4011 (9 omitidas), e2e `portafolio reporte` 17/17, tsc, eslint, prettier. PDF de la app revisado
  (2 páginas). Auditoría de dependencias no ejecutada (no cambiaron).

## T12 — 2026-12-28
- status: complete
- prueba: `e2e/reportes-todos.e2e.ts` — las cinco pestañas (Proyecto en sus dos variantes) y el cronograma, HTML y PDF
  desde la app real; cada HTML en Edge sin red, claro y oscuro, a 1440 y 375 px, con filtro de gerente y corte.
- fallos que encontró y quedaron corregidos: desborde a 375 px en Proyecto (encabezado y ruta de PC) y, latente, en el
  cronograma (nombre con palabra larga); Gantt partido entre páginas; palabras partidas en las tablas impresas (desde
  T10); `e2e/seguridad` esperaba 40 operaciones y son 44 (desde T07-T10); un archivo e2e de T11 sin formato.
- límite: del PDF la prueba comprueba que se genera en A4 horizontal; su contenido se revisó a ojo (cronograma,
  proyecto y plantas). No comprueba los filtros Archivo, Tipo, Nivel, Salud ni los de Plantas de punta a punta.
- risk: tier 1 — 1 revisor, sin bloqueantes; corregidas 4 observaciones y 1 menor (datos presentes en Riesgos e Hitos,
  Proyecto de una planta, detalle plegado exigido, comentario de la prueba ajustado).
- controls: tests ✅ build ✅ (tsc, eslint, prettier) · security: sin entradas ni dependencias nuevas · traceability ✅ (CR-17, CR-18)

## T13 — 2026-12-28
- status: complete (pendiente la aprobación humana por la migración)
- entrega: `entrega\PULSE PMO 2.6.0\` con instalador, guía y manual.
- risk (rama completa desde 78a2c66): tier 2 (migración 8) — 3 refutadores, aprobación humana obligatoria.
- review: ronda 1 sin bloqueantes ni defectos graves; 14 huecos de prueba cerrados; corregidos el rótulo «Sin tareas»
  (no se alcanzaba) y el nombre sugerido del portafolio con un corte que no es hoy. Menores sin cambio: dos sobre
  `pdf-window` (PDF simultáneos; temporal si se mata el proceso), el día 30 exacto ya cubierto y `openSheets`.
- controls: ver `02-DOCS/wiki/sdd/verifications/reportes-gerencia-2026-12-28.md`.
- abierto para el usuario: el semáforo puede salir verde con una tarea que «atrasa» sin correr el fin, o con una fecha
  clave vencida; la spec pide ámbar «por cualquier atraso menor».
- review ronda 2 (1 revisor, solo las correcciones): sin bloqueantes ni graves; 2 menores sin cambio — «Tareas
  atrasadas» solo se comprueba en 0 en la prueba nueva, y la fila de atención no se distingue de la de próximos 30 días.

## T14 — 2026-12-28
- status: complete (respuesta del usuario: «Sí, ponerlo ámbar»)
- red: dos pruebas de `schedule-data.test` salían «verde»; green: ámbar y la frase dice por qué (CR-03).
- risk: tier 1 — 1 revisor, sin errores de comportamiento; cubiertos sus tres huecos de prueba y el plural.
- controls: tests ✅ (228 archivos, e2e 65/65) build ✅ (tsc, eslint, prettier, instalador) · security: sin entradas nuevas.
