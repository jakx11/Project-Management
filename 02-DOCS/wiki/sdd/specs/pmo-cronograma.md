---
type: spec
title: Spec — Núcleo PMO · Cronograma del proyecto
description: QUÉ y PORQUÉ del cronograma de un proyecto dentro de la app — tareas en las 7 fases, fechas clave, Resumen calculado, Gantt de solo lectura, línea base, PDF, exportación e importación del libro 25; los hitos y el % de avance del proyecto pasan a calcularse desde aquí y lo capturado a mano se conserva como referencia.
tags: [sdd, spec, pmo, cronograma]
timestamp: 2026-12-07T12:00:00Z
topic: sdd
slug: pmo-cronograma
status: clarified
branch: spec-pmo-proyecto
---

# Spec — Núcleo PMO · Cronograma del proyecto

> Slug: `pmo-cronograma` · Estado: aprobada por el responsable el 2026-12-07 · Creado: 2026-12-07
> Hereda: [constitución](../constitution.md) v2.1.1 (3a, 3b, 4a-4c, 7, 8a, 11, 16, 17, 18, 19, 20, 22, 24) ·
> Spec del Núcleo PMO; ya existen `pmo-proyecto`, `pmo-portafolio` y `pmo-importacion`; `pmo-transferencia-cierre`
> va después.
> **Condición previa cumplida el 2026-12-07:** el responsable ratificó la enmienda PATCH v2.1.1 de la constitución
> ([propuesta](../progress/pmo-cronograma-enmienda-constitucion.md)): 3b y 4c dicen «los specs de importación».
> Fuente de reglas: [paquete de contexto](../../../raw/paquete-contexto-pulse-app-pmo.md) §3.2 (libro 25 y
> dashboard 26), §4.5 (estado, peso, avance, fin, desviación, hitos próximos) y §4.6 (fechas clave).
> Decisiones del responsable del 2026-12-07 (ver `decisions.md`); esta spec no las reabre.

## Problema y por qué

Hoy el cronograma de cada proyecto vive en un libro aparte (25) y se ve en un HTML aparte (26), un archivo por
proyecto. Esto tiene tres costos. Primero, los datos del proyecto se copian a mano o con el módulo «Datos del
portafolio» hacia el cronograma. Segundo, lo que el cronograma sabe no vuelve al proyecto: los **hitos** se
capturan otra vez en la hoja Hitos y el **% de avance del cronograma** se escribe a mano en los datos
generales (paquete §7, duda 7). Tercero, la salud del proyecto (señal de presupuesto y señal de hitos) depende
de esos dos datos escritos a mano, que se desvían del cronograma real. El cronograma debe vivir **dentro del
proyecto**, y hitos y avance deben salir de él, no de una segunda captura.

## Qué pasa si no lo construimos (costo de no construirlo)

- Cada gerente mantiene el cronograma en el libro 25 y, aparte, copia hitos y % de avance a la app. Son dos
  capturas del mismo dato. El Tablero muestra la salud con el dato copiado, que puede estar atrasado semanas.
- La señal de presupuesto (ejecutado contra avance, umbrales 12 y 25 puntos) se calcula con un avance que nadie
  verifica. Un proyecto puede salir «Saludable» con el cronograma atrasado.
- El libro 25 sigue con sus límites: un archivo por proyecto, permiso del navegador por sesión, ningún respaldo
  en la carpeta del equipo (principio 4b) y ninguna prueba propia.
- Sin esta spec no se puede cerrar la suposición validada de `pmo-proyecto` (2026-12-02): «cuando exista
  `pmo-cronograma`, el % de avance se calcula desde ahí y deja de capturarse».

## La alternativa más barata

Seguir con el libro 25 y el dashboard 26 como están, y seguir copiando a mano hitos y % de avance a la app. No
cuesta construir nada y el equipo ya lo conoce. No alcanza porque deja dos capturas del mismo dato, la salud
calculada sobre un avance copiado, y el cronograma fuera de la base y de la copia publicada (principios 3a,
4a y 4b). Una versión más pequeña (solo importar el libro 25 para calcular el avance) evita la segunda captura
del avance, pero deja el libro como fuente, lo que contradice 3b (Excel solo para exportar e importar). El
responsable eligió el 2026-12-07 llevar el cronograma dentro del proyecto. **No construir** queda registrado
como dirección válida y descartada.

## Objetivos

- Capturar y mantener el cronograma de un proyecto **en la app, dentro del proyecto**: misma base local y misma
  copia publicada en la carpeta del equipo.
- Calcular con las reglas PULSE del libro 25 el estado de cada actividad, el avance global y por fase, el fin
  del proyecto, la desviación contra la línea base, los hitos próximos y el estado de las fechas clave.
- Que los **hitos del proyecto** salgan del cronograma (una tarea con «Hito = Sí») y que el **% de avance del
  cronograma** se calcule desde aquí. El Tablero y la salud del proyecto leen esos valores calculados.
- **No perder nada de lo ya capturado:** los hitos y el % de avance escritos a mano se conservan como
  referencia, visibles, y siguen valiendo mientras el proyecto no tenga cronograma.
- Ver el cronograma en una tabla editable, un Resumen calculado, las Fechas clave con margen y estado y un Gantt
  simple de solo lectura; imprimirlo en PDF horizontal.
- Fijar y reemplazar una línea base (versión y fecha).
- Importar a un proyecto el libro 25 que ya existe, con vista previa y deshacer; exportar el cronograma a Excel.

## Fuera de alcance

- **Transferencia y Cierre** (paquete, pendientes, contratos, firmas, Acta): spec `pmo-transferencia-cierre`.
- **Arrastrar barras** en el Gantt o editar fechas desde el Gantt: el Gantt es solo lectura.
- **Permisos** por persona o rol: cada persona edita solo los proyectos de su base (igual que `pmo-proyecto`).
- **Tutorial** de la metodología: elemento aparte, al final.
- Convertir los hitos capturados a mano en tareas del cronograma (decisión del responsable: se conservan como
  referencia).
- Recalcular fechas en cascada a partir de dependencias (camino crítico, mover sucesoras).
- Varias líneas base, historial de líneas base o comparación entre versiones.
- Dependencias múltiples por tarea, tipos de dependencia (inicio-inicio, fin-fin) o desfases.
- Calendarios laborales, feriados, recursos con carga y capacidad.
- Calcular la **fase actual** o el estado del proyecto (Activo, En pausa, Cerrado) desde el cronograma.
- Mostrar el cronograma completo dentro del Tablero del portafolio: el Tablero solo lee hitos y % de avance.
- Sincronización continua con el libro 25: importar es una acción puntual de la persona.
- Importar el libro 25 para **crear** un proyecto nuevo: el cronograma se importa a un proyecto que ya existe.
- Cosas que un agente podría añadir «por si acaso» y nadie pidió: notificaciones de tareas atrasadas,
  exportar a MS Project, plantillas de cronograma por tipo de proyecto, curva S, gráficos de tendencia.

## Usuarios y contexto

- **Gerente de proyecto** de TI Energía (los 7 miembros). Planifica y actualiza el cronograma de sus proyectos,
  en su equipo Windows, con la carpeta del equipo sincronizada por OneDrive.
- **PMO / Portfolio Manager.** Revisa avance, desviación y hitos de todos los proyectos en el Tablero.
- Lectores indirectos (Patrocinador, Dueño del Negocio, Comité Directivo): reciben el PDF del cronograma.

## Qué podrá hacer el usuario

Cualquier persona con la app, sobre un proyecto **de su propia base** (activo, en pausa o cerrado), puede:

1. Abrir la pestaña **Cronograma** del proyecto.
2. **Agregar, editar y quitar tareas** (hasta 250) en una tabla. Obligatorios: ID, Fase (1 a 7) y Actividad.
   Opcionales: Responsable, Frente, Hito (Sí o No; No por defecto), Depende de (un solo ID), Duración (días
   enteros), Inicio plan, Fin plan, Inicio real, Fin real, % avance (0 a 100) y Notas; y, **solo en tareas
   hito**, Criterio de aceptación. Responsable se elige de 17 sugeridos o se escribe otro.
3. **Capturar hasta 12 fechas clave**: nombre, fecha plan, fecha real o confirmada y actividad ligada (ID).
4. Capturar la **fecha de corte** del cronograma (vacía significa hoy).
5. **Fijar la línea base** (versión y fecha) y **reemplazarla** con confirmación.
6. Ver el **Resumen**, las **Fechas clave** con margen y estado, y el **Gantt** de solo lectura.
7. **Imprimir o guardar como PDF**, en horizontal, la vista que tiene en pantalla.
8. **Exportar el cronograma a Excel**, eligiendo dónde guardar el archivo.
9. **Importar un libro 25** (`.xlsx`) al proyecto: ver la vista previa, aplicar o cancelar, y **deshacer** la
   última importación.
10. Ver, de solo lectura, los **hitos y el % de avance capturados a mano** antes de esta spec, marcados como
    «Referencia (capturado a mano)».
11. Guardar como borrador y retomar (principio 20).

No puede editar el cronograma de proyectos de otras personas, ni capturar hitos o % de avance nuevos en los datos
del proyecto: se calculan del cronograma. Condición previa: el proyecto existe en su app.

## Qué resultado obtiene

- Por tarea: **nombre de la fase**, **estado** (Completada, Atrasada, En riesgo, En curso o No iniciada),
  **peso** y **avance efectivo**, siempre con texto o glifo además del color (principio 19).
- **Resumen**: avance global, avance por fase, fin del proyecto, desviación contra la línea base en días, hitos
  pendientes de los próximos 14 días, próxima fecha clave y número de tareas por estado.
- **Fechas clave**: fase de la tarea ligada, fin plan de la actividad, margen en días y estado (Sin fecha, Sin
  actividad ligada, En fecha o Choque).
- **Gantt**: una fila por tarea con fechas plan, agrupadas por fase en orden 1 a 7; una barra de inicio plan a
  fin plan con su estado en texto o glifo; un rombo para las tareas hito; la barra de la línea base si la tarea
  la tiene; y la línea de la fecha de corte. Una tarea sin inicio plan o sin fin plan aparece en la lista sin barra.
- **En el proyecto**: los hitos y el % de avance **vigentes** (los del cronograma si tiene tareas; si no, los de
  referencia), visibles en la pantalla del proyecto, en el Tablero, en la copia publicada y en el Excel exportado,
  con su origen indicado («del cronograma» o «referencia, capturado a mano»).
- **PDF** horizontal de la vista visible, con el nombre del proyecto, la fecha de corte y la línea base.
- **Excel exportado** del cronograma, con el formato de la página de formato del cronograma (ver *Qué debe
  respetar*).

**Referencia visual.** Un boceto de la pestaña Cronograma (tabla, Resumen, Fechas clave, Gantt), de la sección
de hitos y avance de la pantalla del proyecto (vigentes y de referencia), de la vista previa de la importación y
de la maquetación del PDF, con el look and feel de CMI aprobado, **aprobado por el responsable antes de construir
las pantallas**. Hasta entonces esta spec fija el comportamiento y no el aspecto. Referencia de comportamiento: el
dashboard 26 y las fórmulas del libro 25 (paquete §4.5 y §4.6).

## Qué debe respetar

### Condiciones previas

- **Cumplida el 2026-12-07 — enmienda PATCH v2.1.1 de la constitución ratificada:** 3b y 4c dicen «los specs de
  importación» (`pmo-importacion` y `pmo-cronograma`). Propuesta:
  [`progress/pmo-cronograma-enmienda-constitucion.md`](../progress/pmo-cronograma-enmienda-constitucion.md).
- **Principio 24 (antes del modelo y del formato):** antes de definir el modelo de datos o cualquier formato hay
  páginas aprobadas en `02-DOCS/wiki/pmo/`: (a) el formato del libro 25 que se importa (hojas Instrucciones,
  Proyecto, Cronograma, Fechas clave, Resumen y Listas; qué se lee, qué se ignora, cómo se reconoce); (b) el
  formato del Excel exportado del cronograma; (c) los cambios al formato del Excel del proyecto y a la copia
  publicada (hitos y % de avance vigentes y de referencia). Igual que la página G1 de `pmo-importacion`.

### Reglas heredadas

- **3a y 4a-4b:** el cronograma vive en la base local de la persona, dentro del proyecto, y viaja en la misma
  copia publicada; «Recuperar mis proyectos» lo reconstruye junto con los valores de referencia. Cada guardado
  publica la copia.
- **3b:** Excel solo para exportar e importar; la app es la fuente.
- **4c, 11 y 17 (libro como entrada no confiable):** solo `.xlsx` (nunca `.xlsm` ni `.xls`), con los topes de
  tamaño, filas y partes del lector del Tablero; sin fórmulas ejecutadas ni macros; la lectura ocurre solo en el
  proceso principal; un libro o una fila que no sirve se explica en español sin ruta técnica y no tumba el resto.
- **Mismos criterios que `pmo-importacion`:** vista previa que no escribe nada; no se pisa un valor existente;
  aplicar en una sola operación (nada a medias); aplicar y deshacer publican la copia. **El deshacer es uno solo
  para toda la app:** la última importación, sea de un libro de portafolio o de un libro 25, se puede deshacer
  mientras no haya otro cambio de datos (incluida otra importación o cualquier edición del cronograma) ni cierre
  de la app.
- **16:** la interfaz solo llega al disco por el puente mínimo y tipado. Las operaciones nuevas (leer y guardar el
  cronograma, vista previa, aplicar y deshacer la importación del libro 25, exportar el cronograma y generar el
  PDF) se añaden a ese contrato con sus tipos; los archivos se eligen con el cuadro nativo.
- **7 y 8a:** TDD y ≥ 80 % de cobertura en las reglas del cronograma; la base migra sin perder datos; la copia
  publicada y el Excel exportado cambian de versión, con ejemplo en `fixtures/`, prueba que lo lee, y lectura de
  las versiones anteriores.
- **18:** cualquier dependencia nueva (por ejemplo, para el Gantt o el PDF) se justifica en `decisions.md`;
  `pmo-portafolio` decidió no añadir librería de gráficos.
- **19-20:** WCAG 2.2 AA (teclado completo, foco visible, estado con texto o glifo); borrador y recuperación.
- **22:** el Tablero sigue cargando 200 proyectos en ≤ 5 s aunque cada uno traiga su cronograma.
- **Reglas de salud de `pmo-proyecto` sin cambios:** la señal de hitos y la de presupuesto se calculan igual;
  solo cambia de dónde salen los hitos y el % de avance.
- **PDF horizontal** de la vista visible (decisión del 2026-12-05 en `pmo-portafolio`).
- Funciona sin internet (CA-31 de `pmo-proyecto`).

## Cómo lo demuestra

- Una prueba automática por criterio de aceptación, nombrada con su código (CR-xx), que corre en cada cambio; su
  salida queda en el archivo de verificación `progress/pmo-cronograma.md`.
- **Fecha fija:** toda prueba que dependa de «hoy» corre con el reloj de prueba fijado en la fecha que dice el
  criterio. Los ejemplos numéricos son datos fijos: el resultado esperado está escrito aquí.
- Un libro 25 **sintético** construido por las pruebas (tareas, hitos, fechas clave, línea base y casos
  inválidos), más ejemplos en `fixtures/` del Excel exportado del cronograma, del Excel del proyecto nuevo y de
  la copia publicada nueva, y una base de la versión anterior con hitos y % capturados para la migración.
- Pruebas de ida y vuelta: del cronograma (exportar e importar) y del Excel del proyecto (exportar e importar con
  `pmo-importacion`).
- Una prueba de punta a punta con la app real: crear tareas, ver el Resumen, fijar línea base, importar con vista
  previa y deshacer, generar el PDF.
- Revisión visual con capturas fechadas contra el boceto aprobado; recorrido solo con teclado.
- Prueba manual del responsable con un libro 25 real y una base real con hitos capturados, sin internet, con
  fecha en el registro de avance.

## Comportamiento

**Camino principal.** La persona abre el proyecto, entra a Cronograma y captura o importa sus tareas. Cada cambio
recalcula al momento estado, Resumen, Fechas clave y Gantt, y al guardar se publica la copia del proyecto con su
cronograma. Los hitos y el % de avance vigentes del proyecto se actualizan en la misma operación.

**Campos de una tarea.**
- Obligatorios: ID (único en el cronograma; la app propone el siguiente), Fase (1 a 7) y Actividad.
- Duración: días enteros, 0 o más. Duración, inicio plan y fin plan se capturan por separado, como en el libro
  25: la app no deriva una de las otras.
- % avance: de 0 a 100. Vacío no es 0 en la captura, pero cuenta como 0 en el cálculo (ver *Avance efectivo*).
- Hito: Sí o No; una tarea nueva es No.

**Cálculos** (paquete §4.5 y §4.6; los umbrales son fijos).

- **Fecha de corte** de la pestaña Cronograma = la capturada en el cronograma o, si está vacía, hoy.
- **Peso** = la duración en días, con mínimo 1 (vacía o 0 pesa 1).
- **Avance efectivo** = 100 % si el % de avance es 100, o si hay fin real y el % está vacío; si no, el %
  capturado (vacío = 0). Una tarea con fin real y % 50 tiene avance efectivo 50 %.
- **Estado**, en este orden: Completada si el avance efectivo es 100 %; Atrasada si el fin plan es anterior a la
  fecha de corte; En riesgo si el inicio plan es anterior a la fecha de corte sin inicio real y sin avance, o si
  faltan 1 día o menos para el fin plan (fin plan menos corte ≤ 1, incluido 0) con avance efectivo menor a 90 %;
  En curso si hay inicio real o avance mayor que 0; No iniciada en otro caso. Bordes: inicio plan igual a la fecha
  de corte **no** es «anterior»; avance exactamente 90 % **no** es «menor a 90 %»; una regla que necesita una fecha
  vacía no se cumple.
- **Avance global** = suma de (peso × avance efectivo) ÷ suma de pesos, sobre todas las tareas. **Avance por
  fase**: igual, con las tareas de esa fase. Sin tareas, vacío (no 0).
- **Fin del proyecto** = la mayor fecha de fin plan entre todas las tareas que la tienen; vacío si ninguna la
  tiene.
- **Desviación** = fin del proyecto menos **fin de la línea base**, en días (positiva = atraso, negativa =
  adelanto). El fin de la línea base es la mayor fecha de fin base entre las tareas que la tienen. Una tarea
  agregada después de fijar la línea base no tiene fechas base, pero su fin plan sí cuenta en el fin del
  proyecto: por eso el alcance añadido aparece como desviación. Vacía si no hay línea base o no hay fin del
  proyecto.
- **Hitos pendientes próximos** = tareas con Hito = Sí, no completadas, con fin plan entre la fecha de corte y 14
  días después, ambos incluidos.
- **Fechas clave:** fecha considerada = la real o confirmada si existe; si no, la plan. Estado, en este orden: Sin
  fecha (ninguna de las dos fechas); Sin actividad ligada (sin ID, ID inexistente o tarea sin fin plan); En fecha
  (margen ≥ 0); Choque (margen < 0). Margen = fecha considerada menos fin plan de la actividad ligada, en días.
  Próxima fecha clave = la menor fecha plan igual o posterior a la fecha de corte.
- **Redondeo:** los % se muestran redondeados al entero (0,5 hacia arriba); estados, señales y umbrales usan el
  valor exacto. Márgenes y desviación son días enteros.

**Hitos y % de avance del proyecto.**
- **Con cronograma** (al menos una tarea): los hitos vigentes son las tareas con Hito = Sí (ID del hito = ID de la
  tarea; Hito = Actividad; Responsable; Fecha = fin plan; Criterio de aceptación de la tarea hito; Estado:
  Completada → Completado, Atrasada → Atención, En riesgo → En riesgo, En curso y No iniciada → Saludable); el %
  de avance vigente es el avance global. Con tareas pero ninguna hito, el proyecto no tiene hitos vigentes.
- **Sin cronograma:** valen los hitos y el % de avance **de referencia** (los capturados a mano antes de esta
  spec), con las reglas de salud de siempre. Si no hay ninguno, el % queda vacío y la señal de presupuesto dice
  «no calculada: falta el cronograma» (como CA-23 de `pmo-proyecto`).
- **Los valores de referencia nunca se borran ni se mezclan** con los calculados: se guardan, se publican, se
  muestran de solo lectura con la etiqueta «Referencia (capturado a mano)» y dejan de contar en cuanto el proyecto
  tiene cronograma. Al agregar o importar la primera tarea de un proyecto que tiene valores de referencia, la app
  avisa que hitos y avance pasarán a calcularse del cronograma y pide confirmación.
- **Estado de los hitos y fecha de corte.** El estado de una tarea (y el del hito que sale de ella) **no se
  guarda**: cada vista lo calcula con su propia fecha de corte. Cronograma, su PDF y su Excel usan la fecha de
  corte del cronograma; la pantalla del proyecto y «Mis proyectos» usan hoy (como ya hace la salud en
  `pmo-proyecto`); el Tablero usa su fecha de corte. El % de avance no depende de la fecha de corte, así que es el
  mismo en todas las vistas.

**Migración** (decisión del responsable del 2026-12-07). Al abrir una base de la versión anterior, la base migra
sin perder datos (8a): los hitos y el % capturados pasan a ser valores de referencia, intactos; no se crea ninguna
tarea; la salud, el nivel y lo que muestra el Tablero quedan igual que antes de migrar. Una copia publicada o un
Excel de la versión anterior se leen igual: sus hitos y su % son de referencia.

**Línea base.** «Fijar línea base» copia el inicio plan y el fin plan de cada tarea a su inicio base y fin base y
guarda la versión y la fecha. Hay una sola línea base. «Reemplazar línea base» pide confirmación, muestra la
versión y fecha actuales y las reemplaza por completo.

**Gantt.** Solo lectura. Un clic o Intro sobre una fila lleva a la tarea en la tabla. Se recorre con teclado.

**PDF.** «Imprimir o guardar como PDF» entrega la vista visible (tabla, Resumen, Fechas clave o Gantt), en
horizontal, con el nombre del proyecto, la fecha de corte y la versión de la línea base.

**Exportar a Excel.** Genera un **libro aparte** con las hojas y columnas del libro 25 (Proyecto, Cronograma,
Fechas clave, Resumen como valores y Listas), más la columna nueva «Criterio de aceptación» al final de
Cronograma, con valores y sin fórmulas ni macros, y su hoja oculta `_meta` (3b). El detalle vive en la página de
formato del cronograma. Exportar no cambia nada en la app.

**Importar el libro 25.** Desde el proyecto, «Importar cronograma desde Excel» abre el cuadro nativo de archivos.
- Se leen las hojas Proyecto, Cronograma y Fechas clave. Instrucciones, Resumen y Listas no se importan: lo
  calculado se recalcula siempre. Sin hoja Cronograma (o sin su encabezado) el libro se rechaza con su motivo.
- De la hoja Proyecto se toman la fecha de corte y la versión y fecha de la línea base. Los datos del proyecto
  (nombre, dueño, socio, gerente, patrocinador, nivel, fecha de inicio) no se importan: si difieren se muestran
  como aviso. Si el «ID en el portafolio» del libro no coincide con el ID del proyecto, se avisa y la persona
  confirma antes de seguir.
- La vista previa lista por tarea y por fecha clave: *se agregará* (ID que no existe en el proyecto), *se llenará*
  (campos vacíos en la app que el libro trae), *distinto en el Excel* (se muestra, no se aplica), *no se importa*
  (con su motivo) y avisos.
- **Filas inválidas:** un ID repetido dentro del libro (todas sus filas), una fase fuera de 1 a 7, una fila sin
  Actividad, un fin plan antes del inicio plan o un fin real antes del inicio real: esa fila no se importa y se
  lista con su motivo; el resto sí.
- **Valores corregidos con aviso:** % de avance mayor que 100 → 100; duración con decimales → el entero más
  cercano; Hito vacío → No.
- **Dependencias:** si «Depende de» apunta a un ID que no existe (ni en el libro ni en el proyecto), a la misma
  tarea o forma un ciclo, la tarea se importa **sin** dependencia y se avisa. Si apunta a un ID que en el proyecto
  es otra actividad que en el libro, se importa y se avisa con las dos actividades.
- **Topes:** si el resultado pasaría de 250 tareas o de 12 fechas clave, la importación se rechaza entera con las
  cifras (cuántas hay, cuántas trae el libro, el tope); no hay importación parcial.
- **Línea base:** si el proyecto no tiene línea base, se importan la versión, la fecha y las fechas base. Si la
  tiene con la **misma** versión, solo se llenan fechas base vacías. Si la tiene con **otra** versión, no se
  importa ninguna fecha base y se avisa (la línea base del proyecto no se pisa).
- Aplicar guarda todo en una operación; deshacer restaura el cronograma anterior y republica la copia.

**El Tablero y los libros del cronograma.** Un libro de cronograma en la carpeta del equipo (heredado 25 o
exportado por la app) se reconoce como tal: el Tablero no lo usa como proyecto y lo lista en la pestaña Datos como
«Libro de cronograma: no se muestra en el Tablero», sin error y sin contarlo como archivo ilegible. Hoy se lista
como «no se pudo leer: sin hoja Proyectos».

**Casos borde.**
- Proyecto sin tareas: Resumen con un mensaje que dice cómo empezar (capturar o importar); sin hitos del
  cronograma; % de avance según *Hitos y % de avance del proyecto*.
- Tarea 251 o fecha clave 13: no se aceptan y la app dice el tope.
- ID repetido, fase fuera de 1 a 7, Actividad vacía, fin plan antes de inicio plan, fin real antes de inicio
  real, duración negativa o con decimales, % de avance fuera de 0 a 100: no se acepta y la app dice por qué.
- «Depende de» con un ID que no existe, la propia tarea o un ciclo: no se acepta. La dependencia no mueve fechas.
- Quitar una tarea que es hito, que otra tarea tiene en «Depende de» o que está ligada a una fecha clave: la app
  dice qué se afecta y pide confirmación; al confirmar, esas dependencias y ligas quedan vacías.
- Mismo libro importado dos veces: la segunda vista previa dice «nada que importar».
- Proyecto cerrado: se puede editar e importar su cronograma, sin reabrirlo.
- Un borrador pendiente de la versión anterior con cambios en hitos o % de avance: se conserva y esos cambios
  quedan como valores de referencia (no se pierden).

**Errores.**
- Libro `.xlsm`, `.xls`, ilegible, cifrado, mayor que el tope o con partes ajenas: se rechaza con un motivo en
  español y nada cambia.
- Fallo al guardar la importación: nada queda a medias, se explica y la vista previa sigue disponible.
- Carpeta del equipo no disponible: el cronograma queda guardado en la app y el proyecto «Pendiente de publicar»
  (CA-17 de `pmo-proyecto`).
- Destino de PDF o Excel que no se puede escribir (archivo abierto): se avisa sin ruta técnica y no se pierde nada.

## Enmiendas a specs cerradas

Aprobar esta spec enmienda artefactos ya cerrados. Cada enmienda se aplica con su propia revisión en el
artefacto, después de aprobar esta spec (la v2.1.1 ya está ratificada). Principio común: **`milestones[]` y
`general.scheduleProgressPct` dejan de ser captura nueva**; sus valores existentes se conservan como referencia y
siguen contando solo en proyectos sin cronograma.

**`pmo-proyecto`**
- *Qué podrá hacer el usuario*, punto 4: «Registrar hitos» sale; se ven los hitos vigentes (del cronograma o de
  referencia), de solo lectura, con su origen. Los datos generales ya no permiten capturar el % de avance; se
  muestra el vigente con su origen (cierra la suposición validada el 2026-12-02).
- *Qué resultado obtiene*: la frase del Excel exportado pasa a decir que la hoja Hitos y la columna «% avance del
  cronograma» llevan los valores **vigentes** (calculados del cronograma o, sin cronograma, los de referencia).
- CA-11: vale para un hito vigente, venga del cronograma (tarea hito Atrasada) o de referencia; se fija el reloj
  de prueba.
- CA-12 y CA-23: el avance es el vigente; el mensaje sin datos pasa a «no calculada: falta el cronograma» cuando
  no hay cronograma ni valor de referencia.
- CA-16 (borrador): el formulario ya no tiene hitos ni % editables; un borrador antiguo con esos cambios los
  conserva como referencia.
- CA-18 (recuperar): restaura también el cronograma y los valores de referencia.
- CA-19 (fixtures y migración): nueva versión de la copia publicada y del Excel exportado; la migración real con
  hitos y % capturados (CR-18 de esta spec).
- CA-20 (verificación manual): incluye las pantallas de esta spec y la etiqueta «Referencia (capturado a mano)».
- CA-32 (exportar): los hitos y el % que aparecen en el Excel son los vigentes, no captura.
- Copia publicada: lleva el cronograma y los valores de referencia; cambia su versión de esquema (8a).

**`pmo-portafolio`**
- Hitos y % de avance de un proyecto de la app (pestañas Portafolio, Proyecto, Hitos y beneficios; dispersión
  avance contra presupuesto) son los vigentes de la copia publicada. El estado de un hito del cronograma se
  calcula con la fecha de corte del Tablero.
- AC «fecha de corte posterior a la fecha de un hito pendiente → el hito pasa a vencido y la salud se recalcula»:
  vale igual para un hito del cronograma (su fecha es el fin plan de la tarea) y para uno de referencia.
- AC «salud, nivel y Puntos de Control coinciden con Mis proyectos»: se precisa «con la fecha de corte del Tablero
  igual a hoy», porque «Mis proyectos» calcula con hoy.
- Los libros heredados de portafolio (4c) se leen como hoy: su hoja Hitos y su columna % de avance son captura.
- Los libros de cronograma (heredados o exportados) se reconocen y se listan en Datos como «Libro de cronograma»,
  sin error ni proyecto.
- El Tablero lee la copia publicada nueva y sigue leyendo la anterior.

**`pmo-importacion`** (decisión del responsable del 2026-12-07)
- La hoja Hitos y la columna «% avance del cronograma» del libro de portafolio se importan **solo como valores de
  referencia y solo en proyectos sin cronograma**, con las reglas de siempre (solo vacíos; hitos por ID de
  elemento).
- Si el proyecto destino **ya tiene cronograma**, la vista previa los lista como «no se importa: el proyecto tiene
  cronograma» y no se aplican.
- AC «libro exportado por la app → el proyecto queda igual (… hitos …)»: vale para hitos y % de referencia; el
  cronograma no viaja en ese libro (viaja en el libro del cronograma).
- Regla «Se agregará: hitos cuyo ID no existe» y AC H-01/H-02: se aplican a los hitos de referencia y solo en
  proyectos sin cronograma.
- Su *Fuera de alcance* («Importar el Cronograma») queda cubierto por esta spec, con una entrada propia; el
  deshacer es compartido (ver *Qué debe respetar*).
- La página `pmo/importacion-excel.md` (regla de «vacío» de `scheduleProgressPct` y de hitos) se actualiza.

**Formato del Excel exportado (`pmo/formato-excel-pulse.md`) y de lectura (`pmo/formato-lectura-portafolio.md`)**
- Hoja **Hitos**: una fila por hito **vigente** (con cronograma: ID hito = ID de la tarea, Hito, Responsable, Fecha
  = fin plan, Criterio de aceptación = el campo opcional de la tarea hito, Estado calculado con la fecha de corte
  del cronograma y la correspondencia de estados; sin cronograma: los hitos de referencia como hoy).
- Hoja **Proyectos**, columna 12 «% avance del cronograma»: el valor vigente; pierde la validación de captura
  («Escribe un porcentaje…»).
- **Ciclo exportar-importar del Excel del proyecto:** la hoja Hitos de un proyecto con cronograma sale calculada.
  Al importarla con `pmo-importacion` en otro proyecto, esos hitos llegan como **referencia** (no como tareas) y el
  % como referencia: ningún hito se pierde, pero el cronograma no viaja en ese libro. Para llevar el cronograma
  hay que exportar e importar también el libro del cronograma.
- La lectura documenta la copia publicada nueva y el reconocimiento de los libros de cronograma.

## Criterios de aceptación

Salvo que se diga otra cosa, «hoy» es la fecha del reloj de prueba que fija cada criterio.

**Cálculos**
- **CR-01 · Avance global** Dadas A (duración 9, avance 50 %), B (duración 40, con fin real y avance vacío) y C
  (duración 0, avance vacío), cuando se calcula, entonces los pesos son 9, 40 y 1 y el avance global es 89 %.
- **CR-02 · Fin real con % capturado (EDGE)** Dada una tarea con fin real y % de avance 50, cuando se calcula,
  entonces su avance efectivo es 50 % y no es Completada.
- **CR-03 · Avance por fase** Dado el cronograma de CR-01 con A y C en la fase 2 y B en la fase 3, cuando se
  calcula, entonces la fase 2 tiene 45 % y la fase 3 tiene 100 %.
- **CR-04 · Estado de actividad** Con fecha de corte 2027-03-10, cuando se calcula, entonces: fin plan 2027-03-05 y
  avance 100 % → Completada; fin plan 2027-03-05 y avance 50 % → Atrasada; inicio plan 2027-03-01, sin inicio real
  ni avance, fin plan 2027-03-31 → En riesgo; inicio real 2027-03-01, fin plan 2027-03-11, avance 80 % → En riesgo;
  inicio real 2027-03-02, avance 20 %, fin plan 2027-04-30 → En curso; inicio plan 2027-04-01, fin plan 2027-04-15 →
  No iniciada.
- **CR-05 · Bordes de estado (EDGE)** Con fecha de corte 2027-03-10, cuando se calcula, entonces: inicio real
  2027-03-01, fin plan 2027-03-10, avance 50 % → En riesgo (no Atrasada); inicio real 2027-03-01, fin plan
  2027-03-11, avance 90 % → En curso; inicio plan 2027-03-10 sin inicio real ni avance, fin plan 2027-03-31 → No
  iniciada; sin ninguna fecha ni avance → No iniciada.
- **CR-06 · Fecha de corte vacía** Con el reloj en 2027-03-10 y una tarea con inicio real 2027-03-01, fin plan
  2027-03-05 y avance 50 %, cuando el cronograma no tiene fecha de corte, entonces la tarea es Atrasada; con fecha
  de corte 2027-03-01 es En curso.
- **CR-07 · Fin y desviación** Dadas tareas con línea base cuyo fin plan máximo es 2027-06-30 y fin base máximo
  2027-06-15, cuando se calcula, entonces el fin es 2027-06-30 y la desviación +15; al agregar una tarea sin fechas
  base con fin plan 2027-07-10, el fin es 2027-07-10 y la desviación +25; si el fin plan máximo fuera 2027-06-10, la
  desviación sería −5; sin línea base, la desviación queda vacía con el motivo; sin ningún fin plan, el fin queda
  vacío.
- **CR-08 · Hitos próximos (EDGE)** Con fecha de corte 2027-03-01, cuando se calcula, entonces los hitos no
  completados con fin plan 2027-03-01 y 2027-03-15 son próximos; uno con 2027-03-16 y uno completado con
  2027-03-05 no.
- **CR-09 · Fechas clave** Dada una actividad ligada con fin plan 2027-04-12, cuando se calcula, entonces: fecha
  plan 2027-04-10 sin real → margen −2, Choque; real 2027-04-15 → margen +3, En fecha; real igual al fin plan →
  margen 0, En fecha; sin ninguna fecha → Sin fecha (aunque tampoco tenga actividad); con fecha y sin actividad, o
  con actividad sin fin plan → Sin actividad ligada.
- **CR-10 · Próxima fecha clave** Dadas fechas plan 2027-02-01, 2027-03-20 y 2027-05-01 y fecha de corte
  2027-03-01, cuando se calcula, entonces la próxima es 2027-03-20; con fecha de corte 2027-03-20, también.
- **CR-11 · Resumen** Dadas las seis tareas de CR-04, cuando se abre el Resumen, entonces cuenta Completada 1,
  Atrasada 1, En riesgo 2, En curso 1 y No iniciada 1; sin tareas, muestra el mensaje de cómo empezar y el avance
  vacío.
- **CR-12 · Redondeo** Dadas una tarea de duración 1 y avance 100 % y otra de duración 7 y avance 0, cuando se
  calcula, entonces se muestra 13 % (12,5 exacto) y, con 24,6 % de presupuesto ejecutado, la señal de presupuesto
  es Atención (12,1 puntos sobre el valor exacto).

**Hitos, avance y migración**
- **CR-13 · Hitos derivados** Dado un cronograma con dos tareas Hito = Sí y tres con Hito = No, cuando se abre el
  proyecto, entonces sus hitos vigentes son exactamente esas dos, con ID, nombre, responsable y fecha (= fin plan),
  marcados «del cronograma» y sin edición.
- **CR-14 · Estado del hito por vista** Con el reloj en 2027-03-10, fecha de corte del cronograma 2027-03-01 y una
  tarea hito con inicio real 2027-03-01, fin plan 2027-03-15 y avance 50 %, cuando se ve en cada vista, entonces es
  En curso en Cronograma y en la pantalla del proyecto, no está vencida en el Tablero con corte 2027-03-10, y está
  vencida (Atrasada) en el Tablero con corte 2027-03-20.
- **CR-15 · Señal de hitos** Con el reloj en 2027-03-10 y una tarea hito con fin plan 2027-03-05 y avance 50 %,
  cuando se calcula la salud, entonces el hito es «Atención» y la señal de hitos es Atención (no Crítico); con
  avance 100 %, el hito es «Completado» y no cuenta como pendiente; una tarea hito En curso es «Saludable».
- **CR-16 · % de avance en la salud** Dado un proyecto con 50 % de presupuesto ejecutado y una tarea con avance
  30 %, cuando se calcula, entonces el % vigente es 30 % y la señal de presupuesto es Atención (20 puntos), igual en
  la pantalla del proyecto y en el Tablero.
- **CR-17 · Proyecto sin cronograma** Dado un proyecto sin tareas con 40 % de avance de referencia y 50 % ejecutado,
  cuando se calcula, entonces la señal de presupuesto usa 40 % (10 puntos, sin Atención) y se ve «Referencia
  (capturado a mano)»; sin valor de referencia, dice «no calculada: falta el cronograma».
- **CR-18 · Migración sin pérdida** Dada una base de la versión anterior con un proyecto con 3 hitos capturados
  (uno con fecha pasada) y 40 % de avance, cuando se abre con la versión nueva, entonces la base migra, los 3 hitos
  y el 40 % están intactos como referencia, no hay ninguna tarea, y la salud, el nivel y las cifras del Tablero son
  las mismas que antes de migrar.
- **CR-19 · Primera tarea** Dado el proyecto de CR-18, cuando se agrega la primera tarea, entonces la app avisa y
  pide confirmación; al confirmar, el % vigente y los hitos vigentes salen solo del cronograma, el 40 % y los 3
  hitos siguen visibles como referencia y no entran en ningún cálculo.

**Línea base y captura**
- **CR-20 · Línea base** Dado un cronograma sin línea base, cuando se fija con versión «v1», entonces cada tarea
  tiene inicio base y fin base iguales a su plan y se guardan versión y fecha; al reemplazarla, la app pide
  confirmación mostrando «v1» y su fecha, y al confirmar la desviación se recalcula con la base nueva.
- **CR-21 · Topes** Dado un cronograma con 250 tareas y 12 fechas clave, cuando se intenta agregar una más de cada,
  entonces no se acepta y la app dice el tope.
- **CR-22 · Validaciones** Dada una tarea, cuando se captura un ID repetido, una fase fuera de 1 a 7, Actividad
  vacía, fin plan antes de inicio plan, fin real antes de inicio real, duración negativa, con decimales o de más de
  36 500 días (tope aprobado el 2026-12-10), % fuera de
  0 a 100, o «Depende de» con un ID inexistente, la propia tarea o un ciclo, entonces no se acepta y la app dice
  por qué en español.
- **CR-23 · Tarea sin fechas** Dada una tarea sin inicio ni fin plan, cuando se calcula, entonces no tiene barra en
  el Gantt, no cuenta en el fin del proyecto y su peso sí cuenta en el avance.
- **CR-24 · Quitar con dependencias** Dada una tarea hito de la que depende otra y ligada a una fecha clave, cuando
  se quita, entonces la app nombra la tarea dependiente y la fecha clave y pide confirmación; al confirmar, la
  dependencia y la liga quedan vacías; al cancelar, nada cambia.
- **CR-25 · Responsables** Dado el campo Responsable, cuando se abre, entonces ofrece los 17 sugeridos y acepta otro
  texto.

**Vistas, publicación y exportación**
- **CR-26 · Gantt** Dado un cronograma con tareas en las fases 1 y 3, una hito y línea base, cuando se abre el
  Gantt, entonces las tareas aparecen agrupadas por fase en orden, la hito con su rombo, cada tarea con su barra base
  y la línea de la fecha de corte; arrastrar no cambia ninguna fecha y activar una fila lleva a la tarea.
- **CR-27 · PDF** Dada cualquier vista del cronograma, cuando se elige «Imprimir o guardar como PDF», entonces se
  genera un PDF horizontal de esa vista con el nombre del proyecto, la fecha de corte y la versión de la línea base;
  si el destino está abierto en otro programa, se avisa sin ruta técnica y nada se pierde.
- **CR-28 · Publicación y recuperación** Dado un proyecto con cronograma y valores de referencia, cuando se guarda,
  entonces la copia publicada incluye ambos; con la carpeta no disponible queda «Pendiente de publicar» y se publica
  al volver; con una base vacía, «Recuperar mis proyectos» restaura el mismo cronograma y los mismos valores de
  referencia.
- **CR-29 · Exportar el proyecto** Dado un proyecto con dos tareas hito y avance 30 %, cuando se exporta a Excel,
  entonces la hoja Hitos tiene esas dos filas y «% avance del cronograma» vale 30 %; para un proyecto sin cronograma,
  salen sus hitos y su % de referencia. La columna «Criterio de aceptación» lleva el criterio de cada tarea hito
  (vacío si no se capturó).
- **CR-30 · Ida y vuelta del cronograma** Dado un cronograma exportado a Excel, cuando se importa en un proyecto con
  cronograma vacío, entonces queda igual (tareas con su criterio de aceptación, fechas clave, línea base y fecha
  de corte); el libro exportado es un libro aparte con las hojas del libro 25 y la hoja oculta `_meta`.
- **CR-31 · Ida y vuelta del Excel del proyecto** Dado un proyecto con cronograma de dos hitos y avance 30 %
  exportado a Excel, cuando ese libro se importa con `pmo-importacion` como proyecto nuevo, entonces el proyecto
  nuevo tiene esos dos hitos y el 30 % como referencia, sin tareas; si se importa para completar un proyecto que
  ya tiene cronograma, la vista previa lista Hitos y % como «no se importa: el proyecto tiene cronograma».

**Importación del libro 25**
- **CR-32 · Vista previa sin escribir** Dado un libro 25 válido, cuando se muestra la vista previa, entonces no se
  ha escrito nada en la base ni en la carpeta del equipo.
- **CR-33 · Importar sin pisar** Dado un proyecto con la tarea 3 y un libro con la tarea 3 (actividad distinta) y la
  tarea 4, cuando se aplica, entonces se agrega la 4, la 3 no cambia y la vista previa mostró la 3 como «distinto en
  el Excel».
- **CR-34 · Deshacer compartido** Dada una importación del libro 25 aplicada, cuando se elige «Deshacer
  importación» sin otro cambio, entonces el cronograma vuelve a su estado anterior y la copia publicada coincide;
  si antes se edita una tarea o se hace otra importación, «Deshacer» ya no se ofrece para la primera.
- **CR-35 · Libro no confiable** Dado un `.xlsm`, `.xls`, ilegible, mayor que el tope o un libro sin hoja
  Cronograma, cuando se intenta importar, entonces se rechaza con un motivo en español, sin ruta técnica, y nada
  cambia.
- **CR-36 · Topes al importar** Dado un proyecto con 200 tareas y un libro con 60 tareas nuevas, cuando se intenta
  importar, entonces se rechaza entero diciendo 200, 60 y el tope de 250; lo mismo con 13 fechas clave.
- **CR-37 · Filas del libro** Dado un libro con dos filas de ID 7, una con fase 9, una con fin plan antes de inicio
  plan, una con % 120, una con duración 2,5, una con Hito vacío y una que depende de un ID inexistente, cuando se
  muestra la vista previa, entonces las dos de ID 7 y las de fase 9 y fechas invertidas figuran como «no se importa»
  con su motivo; la de % 120 entra con 100 %, la de 2,5 con 3 días, la de Hito vacío con No y la dependiente sin
  dependencia, cada una con su aviso; el resto se importa.
- **CR-38 · Dependencia a otra actividad** Dado un proyecto cuya tarea 3 es «Compras» y un libro cuya tarea 5
  depende de la 3, que en el libro es «Diseño», cuando se muestra la vista previa, entonces la 5 se agregará con
  la dependencia y un aviso que nombra «Compras» y «Diseño».
- **CR-39 · Línea base del libro** Dado un proyecto con línea base «v1», cuando se importa un libro con línea base
  «v2», entonces ninguna fecha base cambia ni se agrega, y la vista previa lo avisa; con «v1» en ambos, solo se
  llenan fechas base vacías; con un proyecto sin línea base, se importan versión, fecha y fechas base.
- **CR-40 · Datos del proyecto en el libro** Dado un libro cuyo Gerente de proyecto o ID en el portafolio difiere
  del proyecto, cuando se muestra la vista previa, entonces se avisa (y para el ID se pide confirmar) y los datos
  del proyecto no cambian al aplicar.
- **CR-41 · Lo calculado no se importa** Dado un libro con una hoja Resumen que dice 10 % y tareas cuyo avance
  global es 89 %, cuando se importa, entonces la app muestra 89 %.
- **CR-42 · Mismo libro dos veces** Dado un libro ya importado, cuando se vuelve a importar, entonces la vista
  previa dice «nada que importar».
- **CR-43 · Proyecto cerrado** Dado un proyecto cerrado, cuando se importa o edita su cronograma, entonces se
  puede, y el proyecto sigue cerrado.
- **CR-44 · Fallo al guardar** Dada una importación cuyo guardado falla, cuando termina, entonces el cronograma es
  el de antes, se explica en español y la vista previa sigue disponible.

**Tablero y transversales**
- **CR-45 · Libro de cronograma en la carpeta** Dada la carpeta del equipo con un libro 25 heredado y un libro de
  cronograma exportado por la app, cuando se abre el Tablero, entonces ninguno aparece como proyecto ni como «no se
  pudo leer», no hay aviso de error, y la pestaña Datos los lista como «Libro de cronograma».
- **CR-46 · Rendimiento del Tablero** Dados 200 proyectos publicados, cada uno con 250 tareas, cuando se abre el
  Tablero, entonces carga en 5 s o menos (principio 22).
- **CR-47 · Versiones anteriores** Dadas una copia publicada y un Excel exportado de la versión anterior, cuando la
  app o el Tablero los leen, entonces se leen sin errores, sin cronograma, y sus hitos y su % aparecen como
  referencia y cuentan como antes.
- **CR-48 · Borrador** Dada una tarea a medio capturar, cuando la app se cierra de forma inesperada y se vuelve a
  abrir, entonces se recupera todo menos, como máximo, el último campo editado.
- **CR-49 · Teclado y estado** Dada cualquier pantalla de esta spec, cuando se recorre solo con teclado, entonces
  todas las acciones son alcanzables, el foco se ve y cada estado se entiende por texto o glifo.
- **CR-50 · Sin internet** Dado el equipo sin conexión, cuando se usan todas las pantallas de esta spec, incluido el
  PDF, entonces funcionan igual y no hay ningún intento de conexión externa.

## Puntos a clarificar

- **pregunta abierta** *(resuelta el 2026-12-07 por el responsable)* — ¿Qué pasa con los hitos y el % de avance ya
  capturados a mano? Se conservan como referencia (guardados y visibles, no se convierten en tareas); con
  cronograma mandan los calculados; sin cronograma sigue valiendo lo capturado. Ver *Migración*, CR-17 a CR-19.
  *(La antigua suposición «la importación del libro 25 cabe en 3b» pasó a condición previa, cumplida el
  2026-12-07 con la v2.1.1.)*
- **pregunta abierta** *(resuelta el 2026-12-07: aceptada la recomendación)* — Estado de la tarea hito → estado del
  hito: Completada → Completado; Atrasada → Atención; En riesgo → En riesgo; En curso y No iniciada → Saludable.
  Mantiene CA-11 de `pmo-proyecto`. Ver CR-15.
- **pregunta abierta** *(resuelta el 2026-12-07: aceptada la recomendación)* — «Criterio de aceptación» de la hoja
  Hitos: campo opcional **solo para tareas hito** (columna nueva al final); los hitos de referencia conservan el
  suyo. Ver CR-29 y CR-30.
- **pregunta abierta** *(resuelta el 2026-12-07: aceptada la recomendación)* — Excel del cronograma: **libro aparte**
  con las hojas y columnas del libro 25 (Proyecto, Cronograma, Fechas clave, Resumen como valores y Listas) más
  `_meta`. Ver CR-30.
- **pregunta abierta** *(resuelta el 2026-12-07: aceptada la recomendación)* — `pmo-importacion` importa la hoja
  Hitos y el % de un libro de portafolio **solo como referencia y solo en proyectos sin cronograma**; con cronograma
  los lista como «no se importa». Ver CR-31 y la enmienda a `pmo-importacion`.
- **pregunta abierta** *(resuelta el 2026-12-07: aceptada la recomendación)* — El Tablero **reconoce los libros de
  cronograma** y los lista en Datos como «Libro de cronograma», sin error ni proyecto. Ver CR-45.
- **suposición tomada** — Una tarea depende de **una sola**. *Base:* el libro 25 tiene una columna «Depende de (un
  solo ID)». *Riesgo:* si hace falta más de una predecesora, cambian modelo, importación y exportación.
- **suposición tomada** — **17 responsables sugeridos** (paquete §3.2) y texto libre; la lista no se edita en la
  app. *Base:* el libro 25 los ofrece como «ampliables». *Riesgo:* una lista del equipo editable necesita un
  parámetro nuevo.
- **suposición tomada** — **Una sola línea base**, reemplazable con confirmación; la anterior no se guarda. *Base:*
  el libro 25 guarda una versión y una fecha. *Riesgo:* sin historial no se compara contra la base original tras
  un replan.
- **suposición tomada** — La **fecha del hito** es el fin plan de la tarea y su ID el de la tarea. *Base:* §4.5 usa
  el fin plan para los hitos próximos. *Riesgo:* si debe ser el fin real cuando existe, cambia el calendario del
  Tablero.
- **suposición tomada** — El **estado de tareas e hitos no se guarda**: cada vista lo calcula con su fecha de corte
  (Cronograma: la del cronograma; proyecto y «Mis proyectos»: hoy; Tablero: la suya). *Base:* la salud de
  `pmo-proyecto` ya calcula con hoy y el Tablero con su corte. *Riesgo:* con una fecha de corte capturada en el
  cronograma, Cronograma y Tablero pueden mostrar estados distintos para el mismo hito (CR-14 lo hace explícito).
- **suposición tomada** — La **dependencia no mueve fechas** ni da avisos de secuencia; solo se valida que exista,
  no sea la propia tarea y no forme ciclo. *Base:* §4.5 no tiene regla de dependencias. *Riesgo:* se puede
  planificar una sucesora antes del fin de su predecesora sin aviso.
- **suposición tomada** — **Duración en días enteros**, capturada aparte de las fechas, sin derivar una de otra;
  un decimal del libro se redondea con aviso. *Base:* el libro 25 captura las tres por separado. *Riesgo:* duración
  y fechas pueden no cuadrar sin aviso.
- **suposición tomada** — **Obligatorios:** ID, Fase y Actividad; **Hito** es No por defecto y un vacío del libro
  se lee como No (cuenta como valor: un Sí del libro contra un No de la app sale como «distinto»). *Base:* el libro
  25 trata Hito como Sí o No. *Riesgo:* una tarea marcada Sí en el libro no se vuelve hito al completar un proyecto
  que ya la tiene en No.
- **suposición tomada** — Al importar, se **rechaza entera** una importación que pasaría los topes, y una **fila
  inválida** se omite con su motivo; una dependencia inválida se descarta con aviso. *Base:* principio 11 y «nada a
  medias» de `pmo-importacion`. *Riesgo:* un libro con muchas filas malas exige corregirlo en Excel.
- **suposición tomada** — **Línea base del libro:** sin base en el proyecto se importa; con la misma versión solo
  llena vacíos; con otra versión no se importa nada de la base. *Base:* «no pisar lo registrado». *Riesgo:* quien
  replanificó en Excel con una base nueva debe reemplazar la base en la app.
- **suposición tomada** — Los **datos del proyecto** de la hoja Proyecto del libro 25 solo se avisan. *Base:* el
  proyecto es la única fuente (paquete §5, principio 3a). *Riesgo:* un patrocinador que solo estaba en el libro hay
  que capturarlo a mano.
- **suposición tomada** — **Redondeo**: % mostrados al entero (0,5 hacia arriba), cálculos con el valor exacto.
  *Base:* formato `0 %` del Excel PULSE. *Riesgo:* bajo; CR-12 lo fija.
- **suposición tomada** — Un **borrador antiguo** con cambios en hitos o % se conserva y esos cambios quedan como
  referencia. *Base:* «sin pérdida de datos» de la decisión de migración. *Riesgo:* bajo; es un caso de transición.
- **decisión diferida** — Varias líneas base o historial; dependencias múltiples y cálculo en cascada; arrastrar
  barras; calcular la fase actual desde el cronograma. Fuera de este ciclo.
- **decisión diferida** — Transferencia y Cierre, permisos y Tutorial: specs o elementos propios.
- **área no formulable** — El Resumen del dashboard 26 puede traer indicadores que el paquete no describe (§3.2 dice
  solo «todos los indicadores»). Esta spec fija los de §4.5 y §4.6 más el conteo por estado; si el original trae
  otros, aparecerán al escribir la página de formato del libro 25.
- **área no formulable** — Cómo se relacionan los indicadores de Cierre («cumplimiento del cronograma %») con el
  avance y la desviación de aquí (paquete §7, duda 13): se aclara con `pmo-transferencia-cierre`.

## Revisiones

| Fecha | Cambio | Porqué |
|-------|--------|--------|
| 2026-12-07 | Borrador inicial. | Decisiones de alcance del responsable del 2026-12-07 y suposición validada de `pmo-proyecto` (% de avance calculado). **Pendiente de aprobación.** |
| 2026-12-07 | Revisión en frío y dos decisiones nuevas del responsable: (A) hitos y % capturados **se conservan como referencia** (cierra la pregunta 1; *Migración*, CR-17 a CR-19, CR-47); (B) enmienda PATCH v2.1.1 de la constitución como **condición previa** (propuesta en `progress/`). Además: enmiendas completadas (`pmo-importacion`, `pmo-portafolio`, `pmo-proyecto`, ciclo exportar-importar); desviación definida sobre el fin del proyecto contra el fin de la base; estado de hitos por vista con reloj fijo; reglas de importación (topes, filas, dependencias, línea base, Hito); libros de cronograma en el Tablero; campos obligatorios y duración; bordes del 90 % y del inicio plan; redondeo; orden de estados de fechas clave; contrato tipado (16) y deshacer compartido; CR de bordes. Criterios renumerados CR-01 a CR-50. Dos preguntas abiertas nuevas (5 y 6). | Revisión en frío pedida por el coordinador; decisiones del responsable del 2026-12-07. **Pendiente de aprobación.** |
| 2026-12-07 | El responsable acepta las 5 recomendaciones (estado del hito, Criterio de aceptación en tareas hito, libro aparte del cronograma, Hitos y % del libro de portafolio solo como referencia sin cronograma, libros de cronograma reconocidos en el Tablero) y ratifica la constitución v2.1.1 (condición previa cumplida). CR-15, CR-29, CR-30, CR-31 y CR-45 pasan a definitivos. Pasada de `clarify` sin preguntas al responsable: 6 suposiciones marcadas para validar antes de `plan` (estado por vista, fecha del hito, una dependencia, una línea base, importación todo-o-nada por topes, duración independiente de fechas); el resto se mantiene. | Respuestas del responsable del 2026-12-07. Sigue `draft` hasta la aprobación de la spec. |
