---
type: progress
title: Avance — Reportes, obligatorios y manual (2.4.0)
description: Avance por tarea y decisiones tomadas en autopiloto que el usuario debe revisar.
tags: [sdd, progress]
timestamp: 2026-12-26T19:00:00Z
topic: sdd
slug: cambios-2-4
---

# Cambios 2.4.0 — avance y cola de revisión

Spec: `../specs/cambios-2-4.md`. Plan: `../plans/cambios-2-4.md`.

## Decisiones que la spec no fijaba

| # | Decisión | Por qué | Si no le sirve |
|---|---|---|---|
| 1 | `unzipper` se fija en 0.12.5 (llega por `exceljs`). | Aviso alto nuevo de `npm audit`; el principio 18 lo exige antes de un instalador. | Quitar el `override`. Queda el aviso moderado de `uuid`, ya conocido. |
| 2 | Las pruebas corren sin lienzo (`vitest.setup.ts`). | `pdfjs-dist` trae `@napi-rs/canvas`, jsdom lo usa y cambiaba el resultado de axe. | — |
| 3 | El asterisco es contenido generado por estilos y el campo lleva `aria-required`. | El nombre del campo no cambia para el lector de pantalla y se anuncia «obligatorio». | Escribirlo en el texto de la etiqueta. |
| 4 | Son obligatorios: ID y nombre de proyecto, ID al reasignar, ID y nombre o descripción de hito, RAID y prueba, nombre del beneficio, ID y actividad de tarea, fecha clave, versión de línea base, nombre de fase, texto del punto, descripción del pendiente, nombre de grupo, pesos y cortes de parámetros y nombre de subcarpeta. | Son los que impiden guardar o crear. | Indique cuál quitar o sumar. |
| 5 | «Grupo nuevo» no lleva asterisco. | Vacío no impide guardar los grupos. | — |
| 6 | La copia publicada versión 5 solo se escribe cuando alguna prueba tiene fecha; sin fechas sale como antes. | La 2.3 sigue leyendo las copias que no usan lo nuevo. Aun así, las notas de la versión piden actualizar a todos a la vez. | Publicar siempre la 5. |
| 7 | El libro Excel de proyecto conserva `schemaVersion` 2 en `_meta` aunque «Pruebas» suma dos columnas al final. | El lector de la 2.3 avisa si cambia la versión; con 2 abre sin aviso e ignora las columnas. | Subirla a 3. |
| 8 | El respaldo previo a migrar ahora se hace para toda base anterior a la 7 (`pulse.antes-v7-…`). | El plan pide «el respaldo previo de siempre». | — |
| 9 | La vista del Tablero no muestra las fechas de las pruebas. | La spec pide verlas en la lista de Pruebas. | Sumarlas en la pestaña Proyecto. |
| 10 | `@aws-sdk/client-s3` queda fuera de la compilación (`vite.main.config.mts`, `e2e/build.ts`). | `unzipper` 0.12.5 lo pide solo en su lector de S3, que la app no llama; sin esto no compila. | Volver a la versión anterior de `unzipper` y quitar la línea. |
| 11 | La vista previa usa dos operaciones nuevas, `pdf.save` y `pdf.discard`; el principal guarda en memoria solo el último PDF. | D-2 del plan. | Volver a escribir el archivo dentro de cada `*.exportPdf`. |
| 12 | Los tres PDF usan el mismo aviso al fallar el guardado («No se pudo guardar el PDF. Compruebe…»); antes el cronograma y las actas mencionaban Excel. | Un PDF no se abre en Excel. | Volver al código `CannotWrite` en `pdf.save`. |
| 13 | Los botones «Imprimir o guardar como PDF» y «Guardar en PDF» pasan a «Exportar reporte», que pregunta PDF o HTML. Las actas conservan sus botones. | CR-11 y análisis (fila 7). | Volver a los rótulos anteriores. |
| 14 | El HTML se arma con lo que la hoja `@media print` mostraría, recogido como texto. En la vista Gantt van sus tareas en la tabla completa; los dibujos (Gantt, dispersión) no pasan. | D-3 del plan. | Armar el contenido desde los datos en vez de la pantalla. |
| 15 | El HTML de Plantas lleva los indicadores de cada planta en una tabla dentro de su sección; arriba quedan solo los del portafolio. La matriz de riesgos y las leyendas de los dibujos no pasan. | Panel de cierre: salían sueltos y sin nombre. | Volver a juntarlos arriba. |
| 16 | En «Parámetros», los encabezados de rangos pueden partirse en dos líneas en pantallas de 760 px o menos. | Con el asterisco se desbordaba a 375 px. | Quitar la regla de `screens.css`. |

## Controles de cierre (2026-12-26)

- `tsc`, `eslint --max-warnings 0` y `vitest` (3851 pruebas, 8 omitidas): en verde. `prettier --check src e2e`: limpio; en todo el repo avisa de 8 fixtures JSON que ya estaban así.
- `npm run e2e`: 59 de 59. Con el equipo cargado el arranque superó los 5 s; solo, da 2,3 s.
- `npm audit --audit-level=high`: sin altos.
- Panel (correctness, security, tests): primera vuelta con 2 bloqueantes y 5 menores; corregidos y cerrados en las vueltas siguientes.
- Intermitentes vistas una vez bajo carga, verdes al repetir: `publisher.test.ts` (retiro pendiente), tema CA-30, cronograma «sin guardar» y copia v2 en `service.test`.
- No comprobado: la vista previa y el reporte dentro de la app instalada (se probaron en la app compilada).

## 2026-12-27 · Filtros del reporte HTML en lista desplegable (FTD, después de publicar la 2.4.0)

- [x] Cada columna filtra con una lista («Todos», «(vacío)» y cada valor una vez); coincidencia exacta. «Buscar» sigue libre.
- [x] Controles: `tsc`, `eslint`, `prettier` (src, e2e), `vitest` 3854 (8 omitidas), e2e `reporte-html` 4 de 4; revisado en el navegador.
- No ejecutados: el resto de e2e, el panel de revisores y `npm audit` (no cambian dependencias).
- Sin publicar: el instalador 2.4.0 publicado sigue con los filtros de texto.
- 2026-12-27: el responsable pidió publicarlo como **2.4.1**.

## 2026-12-27 · Dos ajustes de los filtros del reporte HTML (FTD, después de la 2.4.1)

- [x] Las listas ofrecen el valor principal de la celda (sin «Señal: …», «USD …»); la celda se sigue viendo entera.
- [x] En el cronograma de una planta, el paso es una columna «Paso» y ya no una fila.
- [x] Controles: `tsc`, `eslint`, `prettier` (src, e2e), `vitest` 3858 (8 omitidas), e2e `reporte-html` 5 de 5.
- Seguridad: `keys` llega con los mismos topes que `rows` y se escapa igual. No ejecutados: resto de e2e sobre el último cambio, panel y `npm audit`.
- Sin publicar.
- 2026-12-27: el responsable pidió publicarlo como **2.4.2**.
- Panel de la 2.4.2: la columna «Paso» perdía el conteo y el avance, y un paso vacío no salía. Corregido; se añadió además la prueba de escapado de `data-v`.
