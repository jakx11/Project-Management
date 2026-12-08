---
type: progress
title: Boceto T330 — Cronograma del proyecto (para la puerta G2)
description: Boceto HTML estático del cronograma (Tabla con editor de fila, Resumen, Fechas clave, Gantt, línea base, PDF, exportar, importar con vista previa y deshacer, errores, y los cambios en Hitos, Resumen, Datos generales y Tablero) con capturas a 1440/768/375 px, decisiones de diseño con alternativa y recomendación, cobertura CR-01–CR-50 y lo que el responsable debe aprobar en G2 (T331).
tags: [sdd, progress, pmo, cronograma, boceto, g2]
timestamp: 2026-12-08T18:00:00Z
topic: sdd
slug: pmo-cronograma
status: approved
---

# Boceto T330 — Cronograma del proyecto

**Pendiente de aprobación del responsable (G2, T331).** Ninguna tarea de interfaz (T332 a T339) empieza antes.
Spec: [pmo-cronograma.md](../specs/pmo-cronograma.md). Plan: [pmo-cronograma.md](../plans/pmo-cronograma.md)
(§3.1–3.6, §7 D-1 a D-12). Textos: [formato-libro-cronograma.md](../../pmo/formato-libro-cronograma.md) §8,
[formato-excel-cronograma.md](../../pmo/formato-excel-cronograma.md) §2.4 y
[cambios-excel-proyecto-y-copia.md](../../pmo/cambios-excel-proyecto-y-copia.md).

## 1. Qué hay y cómo abrirlo

- **Boceto:** [img/pmo-cronograma-pantallas/pmo-cronograma-boceto.html](img/pmo-cronograma-pantallas/pmo-cronograma-boceto.html).
  - Se abre con doble clic y funciona sin internet. Fuentes, logo SomosCMI e icono del pulso van dentro del
    archivo. `grep http` en el HTML no encuentra nada.
  - Arriba está el recuadro **«Solo boceto»**. Tiene un selector con los **59 estados**, los botones
    «Anterior» y «Siguiente», y la línea «Cubre:», que dice qué CR y qué decisión muestra cada estado.
  - El selector **«Ancho»** (1440 / 768 / 375) muestra la pantalla en un marco de ese ancho.
  - La casilla **«Marcar textos nuevos»** rodea con línea punteada todo texto que **no** está en las páginas
    aprobadas ni en el código. Esos textos son los que hay que aprobar (ver §7).
- **Dirección de cada estado:** cada uno tiene la suya, por ejemplo `pmo-cronograma-boceto.html#21-gantt`.
  - El botón «Fondo claro» cambia el tema, igual que en la app.
  - El Gantt responde a ↑/↓, Inicio/Fin e Intro.
  - Los diálogos atrapan el foco. Escape los cierra y devuelve el foco a lo que los abrió.
- **Lenguaje visual:**
  - El CSS de la app va copiado tal cual: `pulse.css`, `screens.css`, `capture.css`, `import.css`, el del
    Tablero y el de `DataTab`.
  - Lo propio del cronograma usa el prefijo `cr-` y solo tokens de DESIGN.md.
  - Cabecera, pestañas, píldoras con glifo, avisos, tablas apilables, editor de fila (patrón `row-editor.tsx`)
    y diálogo son los de la app.
- **Datos de ejemplo:** P-014 «Modernización SCADA Planta Umaña». Tiene 14 tareas en 5 fases, línea base v1
  fijada el 2026-09-15 y fecha de corte 2026-12-08. Las cifras salen de aplicar las reglas de la spec a esas
  tareas:
  - avance global 34 %;
  - por estado: 4 Completadas, 1 Atrasada, 2 En riesgo, 1 En curso y 6 No iniciadas;
  - desviación +21 días;
  - próxima fecha clave el 2026-12-15;
  - 1 hito en los próximos 14 días.

  Son ficticios.

### Capturas

- La carpeta [img/pmo-cronograma-pantallas/](img/pmo-cronograma-pantallas/) tiene **177 capturas reales** de
  Chrome a página completa: 59 estados por 1440, 768 y 375 px. Se llaman `<estado>-<ancho>.png`, por ejemplo
  `21-gantt-375.png`.
- Hay además **15 en claro** (`-claro.png`): 01-tabla, 15-resumen, 21-gantt, 27-pdf-hoja-gantt y
  32-import-vista-previa, cada uno a los tres anchos.
- Las capturas de diálogos son de página completa. Por eso el fondo oscurecido solo cubre la primera pantalla.
  En la app cubre siempre toda la ventana.
- Juntas pesan ~32 MB. Ver la duda 11 de §7.

| Estado | Bloque | Qué muestra | Cubre |
|---|---|---|---|
| 01-tabla | Tabla | Tabla de tareas (solo lectura): estado, hito, avance | CR-21, CR-23, CR-49 · D-4, D-B1, D-B2, D-B3 |
| 02-editor | Tabla | Editor de fila: tarea 6 | CR-22, CR-25 · D-4, D-B4 |
| 03-editor-errores | Tabla | Editor con fin antes de inicio, % 120 y ciclo | CR-22 |
| 04-agregar | Tabla | Agregar tarea: ID propuesto 15, Hito = No | nextTaskId |
| 05-tope | Tabla | Tope de 250 tareas | CR-21 · D-B6 |
| 06-quitar | Tabla | Quitar tarea 8: hito, con dependiente y fecha clave ligada | CR-24 |
| 07-primera-tarea | Tabla | Primera tarea con hitos y % de referencia | CR-19 |
| 08-vacio-con-referencia | Tabla | Vacío, con valores de referencia | CR-11, CR-17 |
| 09-borrador | Tabla | Borrador tras cierre inesperado | CR-48 |
| 10-guardado | Tabla | Guardado y publicado | CR-28 |
| 11-pendiente-publicar | Tabla | Carpeta no disponible: «Pendiente de publicar» | CR-28 |
| 12-cerrado | Tabla | Proyecto cerrado: se edita sin reabrir | CR-43 |
| 13-cargando | Tabla | Cargando (forma final en gris) | estado de bloque |
| 14-error | Tabla | Error al abrir, «Reintentar» | estado de bloque |
| 15-resumen | Resumen | Avance, fin, desviación, próxima fecha clave, hitos próximos, por fase y por estado | CR-01, 03, 07, 08, 10, 11, 12 |
| 16-resumen-sin-base | Resumen | Desviación vacía: «Sin línea base.» | CR-07 |
| 17-resumen-vacio | Resumen | Sin tareas | CR-11 |
| 18-fechas | Fechas clave | Margen y los cuatro estados | CR-09, CR-10 |
| 19-fecha-editor | Fechas clave | Editor con el margen en vivo | CR-09 · D-4 |
| 20-fechas-tope | Fechas clave | Tope de 12 | CR-21 |
| 21-gantt | Gantt | Por fases, hitos, línea base, corte | CR-23, CR-26 · D-11, D-B5 |
| 22-gantt-teclado | Gantt | Foco en una fila | CR-26, CR-49 |
| 23-tabla-desde-gantt | Gantt | Intro en el Gantt: la tarea resaltada en la Tabla | CR-26 |
| 24-base-fijar | Línea base | Fijar v1 (se guarda en un paso) | CR-20 · D-3 |
| 25-base-reemplazar | Línea base | Reemplazar: muestra v1 y su fecha | CR-20 |
| 26-pdf-preparando | PDF/Excel | Preparando (botón sigue enfocable, aria-disabled) | CR-27 |
| 27-pdf-hoja-gantt | PDF/Excel | Hoja A4 horizontal, vista Gantt, siempre en claro | CR-27 |
| 28-pdf-hoja-tabla | PDF/Excel | Hoja de la vista Tabla | CR-27 |
| 29-pdf-error | PDF/Excel | Destino abierto en otro programa (CannotWrite) | CR-27 |
| 30-exportado | PDF/Excel | «Exportar cronograma a Excel»: hecho | spec, punto 8 |
| 31-import-leyendo | Importar | «Leyendo el libro…» | D-B7 |
| 32-import-vista-previa | Importar | Cinco grupos, avisos, ID distinto | CR-32, 33, 37, 38, 39, 40, 41 · D-B8, D-B9 |
| 33-import-confirmar-id | Importar | Libro de otro proyecto (P-021) | CR-40 |
| 34-import-primera | Importar | Primera tarea con referencia (P-012) | CR-19 |
| 35-import-aplicando | Importar | Importando… | una sola operación |
| 36-import-resultado | Importar | Resultado, publicación y deshacer | CR-33, CR-34 |
| 37-import-nada | Importar | Mismo libro dos veces | CR-42 |
| 38-deshacer-confirmar | Importar | Confirmar deshacer (foco en Cancelar) | CR-34 |
| 39-deshecho | Importar | Importación deshecha | CR-34 |
| 40-tab-con-deshacer | Importar | Al volver, se sigue ofreciendo deshacer | CR-34 |
| 41-deshacer-caducado | Importar | Ya no se puede deshacer | CR-34 |
| 42 a 48 | Errores | NotXlsx, FileTooBig, Unreadable (sin hoja), ProjectsBook, NewerScheduleBook, TooManyTasks, TooManyKeyDates | CR-35, CR-36 |
| 49-error-borrador | Errores | DraftPending: guardar o descartar | D-10 |
| 50 y 51 | Errores | PreviewExpired, PreviewStale | revisión de datos |
| 52-error-al-guardar | Errores | Fallo al guardar: nada a medias | CR-44 |
| 53-proyecto-hitos | Proyecto | Hitos vigentes (solo lectura) y bloque de referencia | CR-13, CR-15, CR-19 · D-B10 |
| 54-proyecto-resumen | Proyecto | Avance vigente con su origen y el de referencia | CR-16, CR-17, CR-19 |
| 55-proyecto-datos-generales | Proyecto | El % de avance ya no se captura | enmienda pmo-proyecto |
| 56-proyecto-sin-cronograma | Proyecto | Valen los hitos y el % de referencia | CR-17, CR-18, CR-47 |
| 57-proyecto-sin-nada | Proyecto | «no calculada: falta el cronograma» | CR-17, CA-23 |
| 58-proyecto-borrador-antiguo | Proyecto | Borrador antiguo: guardar como referencia o descartar | D-6 |
| 59-tablero-datos | Tablero | Datos: «Libro de cronograma (.xlsx)» | CR-45 |

## 2. Comprobaciones hechas

Todo se probó con Playwright y Chrome local, usando los scripts de la sesión. La comprobación del final se hizo
sobre el HTML definitivo.

| Comprobación | Resultado |
|---|---|
| Errores de consola, 59 estados a 1440/768/375 | 0 |
| Desborde horizontal (`scrollWidth > clientWidth`), 59 estados a 1440/768/375 | 0 |
| axe-core (wcag2a/aa, 21aa, 22aa), 59 estados a 1440 y 375 | 0 violaciones |
| Recursos de red en el HTML | ninguno |
| Recorrido con teclado | Ver detalle abajo |

Detalle del recorrido con teclado:

- **Gantt:** tiene un único punto de tabulación. ↓, Fin e Inicio mueven el foco entre filas. Intro lleva a la
  Tabla con la tarea resaltada y el foco en ella.
- **Editor:** el foco entra en el primer campo. 30 Tab seguidos no salen del diálogo. Escape cierra y el foco
  vuelve a la fila «Compras de RTU».
- **Deshacer:** al abrir, el foco está en «Cancelar».
- **Resultado de la importación:** el foco va al encabezado.

**Falló o no se corrió:**

- El panel del navegador de Claude **no abrió** el `file://` («archivo demasiado grande o de un tipo que no
  muestra»). Por eso todo se probó con Playwright y Chrome local, como permitía la tarea.
- En el boceto, Intro en el Gantt siempre lleva a la tarea 7. Es un estado fijo; en la app lleva a la fila
  activada.
- No hubo prueba con lector de pantalla real.

**Arreglos hechos durante la revisión:**

- **Contraste:** dos clases chocaban con clases de `pulse.css` (`.big` y `.av`). Se renombraron a `cr-big` y
  `cr-av`.
- **Nombre accesible de las filas del Gantt:** su nombre no coincidía con el texto visible. Ahora es el texto
  visible más un texto solo para lectores.
- **Tabla de Datos:** no se podía enfocar al desplazarse a 375 px. Ahora tiene `tabindex="0"` y `role="region"`.
  Ver la duda 9.
- **Cuentas de los grupos de la vista previa.**
- **Fechas partidas en la tabla.**
- **Etiqueta del corte del Gantt encima de los meses.**

## 3. Estados por bloque

| Bloque | Cargando | Vacío | Error | Éxito |
|---|---|---|---|---|
| Tabla | 13 (forma final en gris) | 08 (con referencia), 17 | 14 (Reintentar), 03 (validación), 05 (tope), 52 | 10, 11 (pendiente de publicar), 12 (cerrado) |
| Resumen | 13 (mismo esqueleto) | 17, 16 (sin base: motivo) | 14 | 15 |
| Fechas clave | 13 | «Sin fechas clave…» dentro de 17/08 | 20 (tope) | 18, 19 |
| Gantt | 13 | 17 (sin tareas), 13 sin fechas = «Sin inicio o fin plan: sin barra.» | 14 | 21, 22, 23 |
| Línea base | botón aria-disabled al guardar | 16 | 52 | 24, 25 |
| PDF / Excel | 26 | no aplica: siempre hay hoja | 29 (CannotWrite) | 27, 28, 30 |
| Importar | 31, 35 | 37 (nada que importar) | 42–52, 41 | 32, 36, 39 |
| Proyecto (Hitos, Resumen, Datos) | patrón existente | 56, 57 | patrón existente | 53, 54, 55, 58 |
| Tablero Datos | patrón existente | sin libros: existente | no cuenta como ilegible | 59 |

## 4. Decisiones de diseño (alternativa y recomendación)

| # | Decisión del boceto | Alternativa | Recomendación |
|---|---|---|---|
| D-4 | La Tabla es de solo lectura. Cada fila abre un editor de fila (patrón `row-editor.tsx`) | Edición en celda, tipo hoja | **Mantener**. Mejor teclado, validación junto al campo, funciona a 375 px |
| D-B1 | La pestaña «Cronograma» va entre «Puntos de Control» y «Hitos» | Al final, tras «Beneficios» | **Entre PC e Hitos**: los hitos ahora salen de ella |
| D-B2 | Las vistas son chips (Tabla, Resumen, Fechas clave, Gantt). Las acciones propias (Importar, Exportar, PDF) van en la misma barra. Las del proyecto se quedan en la cabecera | Acciones en la cabecera del proyecto | **Chips + acciones en la barra de la pestaña**: no se mezclan con «Exportar a Excel» del proyecto |
| D-B3 | Glifos y tonos de los estados: Completada good ✓, Atrasada crit ✕, En riesgo warn !, En curso acc ◐ (glifo nuevo), No iniciada neutro ○, Sin actividad ligada warn | Atrasada en warn | **Atrasada en crit**: ya pasó el fin plan; En riesgo es la que aún llega |
| D-B4 | El editor aplica al borrador del cronograma. Hay un solo «Guardar cronograma» al pie | Guardar fila a fila, como RAID | **Un guardado**: la línea base, el avance y los hitos se recalculan juntos (D-3) |
| D-B5 | A 375 px el Gantt pone la mini barra bajo el texto de cada tarea. Los meses pares se ocultan | Desplazamiento horizontal | **Barra bajo el texto**: no hay scroll horizontal y se lee igual |
| D-B6 | En el tope, «Agregar tarea» sigue activo y explica por qué no deja | Botón desactivado | **Activo y explica**: un botón desactivado no dice nada al lector de pantalla |
| D-B7 | «Importar cronograma desde Excel» abre directo el cuadro nativo. Los errores de lectura salen en la pestaña | Pantalla de inicio como en la importación de proyectos (D4 de esa spec) | **Directo**: solo hay un tipo de libro y un destino |
| D-B8 | La vista previa es una pantalla propia, con «Cancelar» e «Importar cronograma» al pie | Diálogo | **Pantalla propia**: hasta 250 tareas y cinco grupos no caben en un diálogo |
| D-B9 | Los cinco grupos empiezan abiertos | Cerrados con contador | **Abiertos**: suelen ser pocas líneas y lo que importa es verlas |
| D-B10 | Hitos pasa a ser de solo lectura (derivado de las tareas hito). Lo capturado antes va en un bloque «Referencia (capturado a mano)» | Seguir capturando hitos | **Solo lectura** (lo pide la spec). El bloque de referencia se muestra solo si existe |
| D-B11 | El campo Responsable es un `datalist` nativo con los 17 sugeridos y acepta texto libre | Select + «Otro…» | **datalist**: un campo, teclado nativo |
| D-B12 | «Depende de» es un select con las tareas existentes, con «Sin dependencia» | Escribir el ID | **Select**: no hay ID inexistente |
| D-B13 | Hoja PDF: A4 horizontal, siempre en claro. Encabezado con nombre, fecha de corte, línea base, avance e «Impreso el». Leyenda, y pie con «Página N de M» | Seguir el tema de pantalla | **Siempre claro**, como el PDF del Tablero |
| D-B14 | La etiqueta del campo es «Fecha de corte del cronograma», distinta de la «Fecha de corte» de la cabecera (hoy) | Un solo nombre | **Dos nombres**: pueden diferir (CR-14) |
| D-B15 | Barras del Gantt con `div` posicionados | SVG | **div**: hereda tokens y foco del CSS existente; se imprime bien |

## 5. Cobertura CR

- **Con pantalla:**
  - CR-01, 03 y 07 a 13;
  - CR-15 a 17 y 19 a 28;
  - CR-32 a 45 y 47 a 49.
- **Sin pantalla propia, porque son cálculo o contenido de archivo:**
  - CR-02, 04, 05 y 06 se ven en los valores de 01/15/21. CR-06 se ve también en «Vacía = hoy».
  - CR-14 está en la cabecera del bloque de contexto (D-B14).
  - CR-18 es una migración. Su resultado es el estado 56.
  - CR-29, 30 y 31 son el contenido del Excel, ya aprobado en G1.
  - CR-46 es rendimiento.
  - CR-50: el boceto mismo funciona sin red.

## 6. Accesibilidad y revisión anti-slop

### Accesibilidad

- **Foco:** se ve en todo elemento (anillo de `pulse.css`).
- **Diálogos:**
  - atrapan el foco;
  - Escape cierra;
  - el foco vuelve al origen;
  - en las confirmaciones destructivas, el foco inicial va a «Cancelar».
- **Gantt:** tiene un punto de tabulación (D-11). Usa tabindex itinerante; ↑/↓, Inicio/Fin e Intro. Debajo hay
  una línea de ayuda con las teclas.
- **Nombre accesible:** el texto visible y el nombre coinciden (WCAG 2.5.3). Las píldoras de estado llevan
  texto, no solo color, y glifo.
- **Contraste:** axe da 0 en oscuro (1440/375). Las 15 capturas en claro se revisaron a ojo.
- **Anuncios:** los resultados y avisos usan `role="status"`. Los encabezados de resultado reciben el foco
  (`tabindex="-1"`).
- **Tablas:** a 375 px son apilables (`data-label`). Las que se desplazan se pueden enfocar.

### Las 6 preguntas

1. **¿Hay algo que no sea de la app?** No. Todo es CSS copiado, y lo nuevo es `cr-` con tokens existentes.
2. **¿Decoración sin función?** No. La línea naranja, las píldoras y la barra de corte ya existen y significan
   algo.
3. **¿Textos genéricos o inventados?**
   - Los errores son literales de §8 y de `reasons.ts`/`api.ts`.
   - Los textos nuevos están marcados y en §7.
4. **¿Cada estado dice qué pasó y qué hacer?** Sí. Vacíos con cómo empezar, errores con acción, topes con
   «quita una».
5. **¿Funciona a 375 px sin perder información?** Sí. Hay 0 desbordes y el Gantt va apilado (D-B5).
6. **¿Hay algo que el responsable no pidió?** No. Exportar a Excel es el punto 8 de la spec. El resto sale de
   CR o D.

## 7. Dudas abiertas para el responsable

1. **Textos nuevos** (casilla «Marcar textos nuevos», 137 cadenas). ¿Se aprueban? Las principales:
   - acciones y títulos: «Tareas», «Agregar tarea», «Aplicar a la tarea N», «Exportar cronograma a Excel»,
     «Fijar/Reemplazar línea base»;
   - los topes: «El cronograma tiene 250 tareas, el tope. Para agregar otra, quita una.», y su equivalente para
     12 fechas clave;
   - la confirmación de primera tarea al agregar a mano;
   - «Proyecto cerrado: el cronograma se puede editar e importar sin reabrirlo.»;
   - las etiquetas del resultado, «Ir al cronograma» e «Importar cronograma»;
   - el encabezado y el pie del PDF;
   - «Cronograma exportado exitosamente»;
   - el aviso de D-6.
2. **Validación del editor:** «El % de avance va de 0 a 100.» es nuevo. Los demás mensajes están adaptados de
   §8.2/§8.3. ¿Se aceptan, o se agregan a la página G1?
3. **Oferta de deshacer:** dice «completó P-014». ¿Debe decir «el cronograma de P-014»?
4. **CR-14:** la fecha de corte del cronograma puede diferir de la de la cabecera (hoy). ¿Vale tener dos
   etiquetas (D-B14)?
5. **Dos botones primarios visibles:** «Registrar decisión de PCn» en la cabecera y «Guardar cronograma» al pie.
   Es así en las pestañas de captura actuales. ¿Se mantiene?
6. **«100 % por fin real»:** una tarea con fin real y sin % muestra «—» y debajo esa frase. ¿Vale ese texto?
7. **Atrasada en crit** (D-B3) en vez de warn.
8. **D-B7:** importar sin pantalla de inicio, a diferencia de la importación de proyectos.
9. **Hallazgo fuera del alcance:** en la app real, la tabla desplazable de `DataTab` probablemente no se puede
   enfocar (axe `scrollable-region-focusable` a 375 px). Puede ir como tarea aparte.
10. **R12/P-1 del plan:** sigue pendiente. El boceto no lo resuelve.
11. **Peso de las capturas:** las 192 PNG pesan ~32 MB. ¿Se versionan todas, o solo las de 1440 más las de 375
    de Tabla, Gantt y vista previa?
