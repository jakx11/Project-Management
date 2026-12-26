---
type: plan
title: Plan — Reportes, obligatorios y manual (2.4.0)
description: Cómo se construye la 2.4 y en qué orden.
tags: [sdd, plan]
timestamp: 2026-12-26T18:00:00Z
topic: sdd
slug: cambios-2-4
status: approved
---

# Plan — 2.4.0

Spec: [specs/cambios-2-4.md](../specs/cambios-2-4.md) (aprobada el 2026-12-26).

## Decisiones técnicas

### D-1 Fechas de las pruebas

Dos campos opcionales en la prueba. Base: migración 7 (dos columnas anulables), con el respaldo previo
de siempre. Copia publicada: versión 5; las versiones 1 a 4 se leen con las fechas vacías. Excel: dos
columnas en la hoja «Pruebas»; un libro sin ellas se importa igual.

### D-2 Vista previa del PDF

El proceso principal genera el PDF y lo guarda en memoria bajo un identificador de un solo uso. La app
dibuja sus páginas en un diálogo con `pdfjs-dist` (dependencia nueva) y «Guardar PDF» escribe esos
mismos bytes. **La política de contenido de la ventana no se relaja.**

Se descartó el visor de PDF de Chromium: exige activar complementos y permitir marcos en la ventana.

### D-3 Reporte HTML

La app recoge de la hoja que se imprimiría su contenido como datos de texto (título, encabezado,
cifras y tablas). El proceso principal valida esos datos y arma un solo archivo: todo texto escapado,
estilos y un guion fijo incluidos, sin red y con su propia política de contenido. Así el HTML lleva los
mismos datos que el PDF sin una segunda forma de calcularlos.

Los dibujos (Gantt) no pasan al HTML: van sus datos en tabla.

### D-4 Manual

Una prueba de extremo a extremo recorre los procesos con datos inventados, toma las capturas y arma un
solo archivo HTML con los textos escritos en el repositorio. Se regenera con un comando.

## Riesgos

| Riesgo | Señal | Respuesta |
|---|---|---|
| `pdfjs-dist` no dibuja bajo la política actual | T06 falla | Parar y preguntar antes de tocar la política |
| Una app 2.3 no lee copias 5 | — | Aviso en las notas de la versión |
| HTML con texto malicioso | CR-13 | Escapado en un solo punto, probado en navegador real |
| El instalador crece con la biblioteca | tamaño en T12 | Anotarlo en el acta |

## Tareas

Van en orden. «Riesgo» es el nivel de revisión previsto (0, 1 o 2). Cada tarea cierra con sus pruebas,
`eslint --max-warnings 0` y `tsc --noEmit`.

| Id | Tarea | Criterios | Riesgo | Hecho cuando | Depende |
|---|---|---|---|---|---|
| T01 | Texto de proyecto nuevo, orden por ID y «Faltan N puntos» | CR-01, CR-04, CR-05 | 0 | pruebas de la lista, el diálogo y las tarjetas en verde | — |
| T02 | Asterisco y «Campo obligatorio» en los campos comunes; recorrer todos los formularios | CR-02, CR-03 | 1 | una prueba por formulario comprueba marcados y no marcados | T01 |
| T03 | Fechas de pruebas: dominio, migración 7, base y editor | CR-06, CR-08 | 2 | una base 2.3 se abre sin perder datos; las fechas se guardan y se vacían | — |
| T04 | Copia publicada 5 y recuperación | CR-07, CR-08 | 2 | ida y vuelta, y copias 1 a 4 legibles | T03 |
| T05 | Excel: exportar e importar las dos columnas | CR-07, CR-08 | 2 | ida y vuelta, y un libro 2.3 importa | T03 |
| T06 | Sondeo: dibujar un PDF con `pdfjs-dist` en la app empaquetada | CR-09 | 1 | una prueba de extremo a extremo ve la página sin errores de la política | — |
| T07 | Vista previa y «Guardar PDF» en Tablero, cronograma y actas | CR-09, CR-10 | 2 | «Cerrar» no escribe; el archivo es idéntico a lo previsualizado | T06 |
| T08 | Armador del HTML en el proceso principal | CR-12, CR-13 | 2 | pruebas de escapado, sin red y con buscar, filtrar y ordenar | — |
| T09 | Recoger el contenido y preguntar PDF o HTML | CR-11, CR-12 | 1 | el HTML lleva las mismas filas que el PDF con los mismos filtros | T07, T08 |
| T10 | Extremo a extremo de los reportes en un navegador real | CR-12, CR-13 | 1 | abre sin red y los textos maliciosos se ven como texto | T09 |
| T11 | Manual generado, guía actualizada y regla en `REVIEW.md` | CR-14, CR-15, CR-16 | 1 | un comando crea el manual con todos los procesos de CR-15 | T01–T10 |
| T12 | Cierre: versión 2.4.0, tabla de textos, controles, panel de tres revisores e instalador | todos | 2 | todo en verde y `entrega\PULSE PMO 2.4.0\` con instalador, guía y manual | T11 |

## Límites de la implementación

Sin push, sin unir a `main` y sin publicar sin permiso del usuario. No tocar carpetas anteriores de
`entrega\`.
