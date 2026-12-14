---
type: spec
title: Spec — Núcleo PMO · Cambios de la versión 1.2.0
description: QUÉ y PORQUÉ de los 16 cambios pedidos por el responsable para PULSE PMO 1.2.0 — pantalla de carga, cambio de carpeta, eliminar proyecto, hoja de nuevo proyecto completa, ayudas flotantes, navegación, botón principal, revamp del cronograma, validación de campos y consistencia de filas.
tags: [sdd, spec, pmo, v1.2.0]
timestamp: 2026-12-14T12:00:00Z
topic: sdd
slug: pmo-v1-2-cambios
status: clarified
---

# Spec — PULSE PMO 1.2.0

**Origen.** Lista del responsable (autopiloto autorizado el 2026-12-14). La cabecera de la lista dice «v1.2.0» aunque la sesión se llamó «Cambios versión 1.1»: **versión objetivo = 1.2.0** (confirmada por el usuario el 2026-12-14).
**Qué no cambia.** Lógica de clasificación, Puntos de Control, salud, publicación, formatos de Excel y de copia publicada (salvo lo indicado en C-08). Constitución sin enmienda: nada de esto contradice un principio.

## Las cuatro preguntas ASDD

1. **¿Qué puede hacer la persona?** Ver una carga con la marca; cambiar la carpeta del equipo cuando quiera; eliminar un proyecto con doble confirmación y salida a Excel; crear un proyecto con todos los datos y elegir Con/Sin cronograma; ver ayudas flotantes; volver arriba; seguir el botón principal por todo el ciclo; insertar tareas como en Microsoft Project; no escribir letras en campos numéricos ni números en nombres.
2. **¿Qué resultado obtiene?** Una app más guiada y con menos avisos de relleno.
3. **¿Qué debe respetar?** Constitución v2.1.1: español (9), WCAG 2.2 AA (19: toda ayuda flotante accesible por teclado; todo ícono con nombre accesible; animación respeta `prefers-reduced-motion`), TDD (7), datos locales (17: el logo va empaquetado, sin internet), migraciones solo aditivas (8a), errores visibles (11).
4. **¿Cómo se prueba?** Un criterio por cambio (abajo), con prueba de componente o de dominio; verificación completa (prettier, eslint, tsc, vitest) y panel de refutadores sobre el diff de tier 2.

## Cambios y criterios de aceptación

| ID | Cambio | Criterio de aceptación |
|---|---|---|
| C-01 | **Pantalla de carga** con el logo PULSE CMI y una animación en naranja de acento y colores de la empresa. | CA-01: mientras `state === null` se ve `<img alt="PULSE CMI">` y una animación `role="status"` con texto «Abriendo la app…»; con `prefers-reduced-motion` la animación se detiene. |
| C-02 | **Cambiar la carpeta del equipo**: botón junto al estatus de la carpeta. | CA-02: en la barra lateral, con carpeta elegida o no, hay un botón «Cambiar» que lleva al selector (`#/carpeta`); tras elegir otra, las copias pendientes se publican allí y el estatus refleja la nueva. Cancelar el cuadro no cambia nada. |
| C-03 | **Eliminar proyecto** en «Mis proyectos»: papelera a la derecha del nombre; dos avisos en secuencia. | CA-03: aviso 1 «¿Está seguro que desea eliminar el proyecto?» (Sí/No). Sí → aviso 2 con el texto exacto del responsable y botones «Guardar en Excel», «Eliminar Por Completo», «Cancelar». «Eliminar Por Completo» borra proyecto, hijos, borradores y **la copia publicada propia**; la lista se actualiza; no hay deshacer. «Guardar en Excel» exporta y deja el aviso abierto. No/Cancelar no tocan nada. |
| C-04 | **Hoja «Nuevo proyecto» completa**: todos los campos de «Datos generales» (personas, fechas, presupuesto, fase, estado, ubicación, decisión pendiente, comentario). Solo el nombre es obligatorio. | CA-04: se puede crear con solo el nombre; con todos los campos se guarda lo mismo que guardaría «Datos generales». |
| C-05 | **Tooltips de factores de clasificación** con el texto de «Qué evalúa» de la hoja «Guía de calificación» del libro `PULSE_Datos_de_Proyectos`. | CA-05: cada factor y ancla muestra su texto al pasar el mouse **y** al enfocar con teclado; los 14 textos son datos del código (`domain/factor-guide.ts`). |
| C-06 | **Volver arriba** y **encabezados fijos**. | CA-06: al bajar más de ~300 px en el contenedor principal aparece «Volver arriba» que sube al inicio de esa pantalla. CA-07: los `th` de las tablas de datos quedan fijos al desplazar. |
| C-07 | **Botón principal por pasos**: Completar clasificación → Registrar decisión de PC1 … PC7 → siguiente paso. | CA-08: el botón apunta siempre al siguiente paso pendiente (S9: tras el último PC aprobado y sin cierre, «Ir a Transferencia y cierre»; con el proyecto cerrado, sin botón) y lleva a esa pestaña. |
| C-08 | **Revamp del cronograma**: inserción tipo Microsoft Project; los proyectos normales nacen con 4 tareas macro (Inicio; Planificación y Diseño; Ejecución e Implementación; Transferencia y Cierre). | CA-09: se inserta una tarea sin abrir un diálogo (fila nueva en la tabla, con Enter/Tab, debajo de la fila activa); lógica de fechas, dependencias, avance y Gantt sin cambios. CA-10: un proyecto **nuevo con cronograma** trae las 4 macro; los existentes no se tocan; las actividades de Plantas Nuevas no se copian. |
| C-09 | **Quitar avisos sin valor**, empezando por «Se usan los valores por defecto (Anexo A)…». | CA-11: los avisos informativos de parámetros por defecto por falta de archivo o de carpeta no aparecen. Se mantienen los que piden acción (archivo inválido, cambio de nivel). |
| C-10 | **Con/Sin cronograma** al crear el proyecto. Sin cronograma: fechas manuales para todo el proyecto y hitos manuales. | CA-12: el toggle está en «Nuevo proyecto» (por defecto «Con»). Con «Sin», la pestaña Cronograma no pide tareas, y existen fecha de inicio/fin planificadas y reales editables; los hitos se capturan a mano. El modo se guarda, se publica y se recupera. |
| C-11 | **Tooltips de Beneficios** en cada campo. | CA-13: cada campo del formulario de beneficios tiene ayuda flotante accesible. |
| C-12 | **Validación de tipo en toda la app**: numéricos solo números; nombres de persona solo texto. | CA-14: al teclear un símbolo no permitido no entra al campo (y se pega filtrado); el mensaje de error de siempre se mantiene como respaldo. |
| C-13 | **Botón «+» también abajo** en Transferencia y cierre y todo listado con filas agregables. | CA-15: toda lista con «Agregar …» arriba tiene otro «+ Agregar …» debajo de la última fila. |
| C-14 | **Íconos de lápiz y papelera** en lugar de «Editar» en filas editables. | CA-16: botones con ícono, `aria-label` «Editar …» / «Eliminar …» y `title`. |
| C-15 | **¿Es proyecto de Plantas Nuevas?** Sí/No (No por defecto). | CA-17: «Sí» muestra «Módulo disponible hasta v2.0» y no permite crear. |
| C-16 | **Número de versión** pequeño abajo de la columna izquierda. | CA-18: se ve «v1.2.0» (de la versión empaquetada, no escrita a mano en la interfaz). |

## Fuera de alcance
Módulo Plantas Nuevas (v2.0); firma del instalador; cambios de formato de Excel; migrar proyectos existentes a las 4 tareas macro.

## Suposiciones tomadas (clarify en autopiloto)
Ver `## Decision queue` de [progress/pmo-v1-2-cambios.md](../progress/pmo-v1-2-cambios.md): S2–S14, cada una con su base y `review-after`.

## Enmienda 2026-12-14: fechas manuales alimentan salud y Portafolio

Cambio pedido por el usuario sobre C-10 (versión 1.2.1). Antes (suposición 3 del bloque C) las fechas de un proyecto «sin cronograma» no entraban en la salud ni en el Portafolio.

**CA-19.** En un proyecto en modo «sin cronograma», las fechas manuales alimentan la salud y el Portafolio:
1. Hitos: además de los hitos manuales hay un hito sintético «Fin planificado del proyecto» (`FIN-PLAN`) con la fecha de fin planificado; «Completado» si hay fin real y, si no, «Saludable» (la regla existente lo marca vencido si su fecha ya pasó). Sin fin planificado no se agrega.
2. % de avance vigente: con fin real, 100; si hay un % de referencia capturado, ese; si no, con inicio < fin planificado, el plazo transcurrido al corte (0 antes del inicio, 100 después del fin, un decimal). Su origen es `fechas` («Estimado por las fechas del proyecto»). Fechas inválidas, invertidas o incompletas: sin estimado.
3. El Portafolio, «Mis proyectos», el Excel del proyecto y la copia publicada muestran lo mismo; las copias anteriores se siguen leyendo y la copia de un proyecto «con» no cambia.
4. Datos generales muestra el avance con su origen y una frase clara; el aviso de la pestaña Cronograma dice que las fechas alimentan la salud.
