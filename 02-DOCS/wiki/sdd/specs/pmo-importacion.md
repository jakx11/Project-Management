---
type: spec
title: Spec — Núcleo PMO · Importar proyectos desde Excel
description: QUÉ y PORQUÉ de importar a la app, desde un libro PULSE .xlsx (original de un colaborador o exportado por la app), proyectos nuevos o los datos que le faltan a un proyecto existente, con vista previa y sin pisar lo ya registrado.
tags: [sdd, spec, pmo, importacion]
timestamp: 2026-12-06T12:00:00Z
topic: sdd
slug: pmo-importacion
status: clarified
branch: spec-pmo-proyecto
---

# Spec — Núcleo PMO · Importar proyectos desde Excel

> Slug: `pmo-importacion` · Estado: aprobada por el responsable el 2026-12-06 («Apruebo la spec») · Creado: 2026-12-06
> Hereda: [constitución](../constitution.md) v2.1.0 (3b, 4c, 11, 17) · Cuarta spec del Núcleo: `pmo-proyecto` y
> `pmo-portafolio` ya existen; `pmo-cronograma` y `pmo-transferencia-cierre` van después.
> Origen: lo pidió el responsable el 2026-12-06 al revisar el Tablero: «poder importar la info de un proyecto nuevo
> desde Excel, o actualizar uno existente llenando lo que el Excel tiene y la app no». Estaba previsto como spec
> aparte desde `pmo-proyecto` (decisión del 2026-12-01).

## Problem & why

Las personas del equipo ya tienen sus proyectos en los libros PULSE originales. Hoy la app solo **exporta** a Excel:
para pasar un proyecto al sistema nuevo hay que volver a capturarlo a mano, campo por campo, con riesgo de errores y
con la tentación de seguir en el libro viejo. Pasa igual con un proyecto que ya está en la app pero al que le faltan
datos que sí están en el Excel (hitos, riesgos, beneficios).

## Cost of not building it

Cada proyecto heredado se recaptura a mano (decenas de campos más hitos, RAID, pruebas y beneficios). El equipo
mantiene dos fuentes en paralelo, el Tablero muestra proyectos a medias y la adopción de la app se retrasa. Es el
paso que separa «la app existe» de «el equipo ya trabaja en la app».

## The cheapest alternative

Que el Tablero lea los libros en solo lectura, como ya hace (4c), sin pasarlos a la base: sirve para ver el
portafolio, pero esos proyectos no se pueden editar en la app ni entran en «Mis proyectos». Otra salida barata es
**solo crear** desde Excel y dejar fuera la actualización; el responsable pidió las dos y la actualización es donde
está el riesgo, así que esta spec la acota con vista previa y con deshacer.

## Goals

- Crear en la app uno o varios proyectos a partir de un libro PULSE `.xlsx`, sin recapturar.
- Actualizar un proyecto existente con lo que el Excel trae y la app aún no tiene, **sin pisar lo ya registrado**.
- Que la persona vea qué va a pasar **antes** de aplicar, y pueda deshacer la última importación.
- Aceptar los dos formatos que ya lee el Tablero: libro original de colaborador y libro exportado por la app, tal
  como los define la página [formato de lectura del Tablero](../../pmo/formato-lectura-portafolio.md) (principio 3b:
  estos son los formatos heredados que esta spec admite).

## Non-goals / out of scope

- Importar a la base los **pesos de clasificación y los rangos de presupuesto** del libro: son parámetros del equipo
  y se cambian en la pantalla de Parámetros. Solo se avisa si difieren.
- Sobrescribir un valor que la app ya tiene (ni siquiera con confirmación campo por campo; decisión del responsable).
- Importar libros `.xlsm` o `.xls`, o cualquier archivo que no sea `.xlsx` (principio 17).
- Importar las copias publicadas `.json` de otras personas ni «tomar un proyecto publicado por otra persona para
  seguir editándolo»: decisión diferida.
- Sincronización continua o automática con el Excel: es una acción puntual iniciada por la persona.
- Importar el Cronograma, la Transferencia o el Cierre (llegan con sus propias specs). *(Enmendado el 2026-12-08:
  importar el Cronograma queda cubierto por la spec `pmo-cronograma`, con una entrada propia; el deshacer es
  compartido con esta importación.)*

## Users & context

Las 7 personas de TI Energía, cada una con su base local. Quien tiene uno o varios libros PULSE originales y quiere
pasarlos a la app, o quien tiene un proyecto a medias en la app y un Excel más completo.

## What the user can do

- Al crear un proyecto, elegir **«Importar desde Excel»** en lugar de capturar desde cero.
- En un proyecto existente, elegir **«Importar desde Excel»** para completarlo.
- Elegir el archivo `.xlsx` con el cuadro nativo de archivos (no depende de la carpeta del equipo).
- Si el libro trae varios proyectos, **marcar cuáles importar** (uno o varios).
- Ver una **vista previa** por proyecto: qué es nuevo, qué se llenará, qué ya existe, qué tiene otro valor en el Excel
  (se muestra, no se aplica) y qué avisos de calidad trae.
- Aplicar la importación o cancelar sin cambios.
- **Deshacer** la última importación mientras no haga otro cambio de datos ni cierre la app (salir de la pantalla
  no lo pierde).

Todo ocurre en el equipo de la persona y nunca modifica el Excel. La vista previa no escribe nada (ni en la base ni
en la carpeta del equipo); aplicar o deshacer sí guarda en la base y publica la copia del proyecto en la carpeta del
equipo, como cualquier guardado.

## What result they get

La referencia visual la aprobará el responsable en un **boceto** de la entrada en «Nuevo proyecto», de la entrada en
el proyecto existente y de la vista previa, **antes de construirlas** (mismo look and feel de CMI que el resto de la
app). Hasta entonces esta spec fija el comportamiento y no el aspecto. El resultado esperado: tras importar, el
proyecto aparece en «Mis proyectos» con los datos del Excel, igual que si se hubiera capturado a mano, y el Tablero
lo muestra con las mismas cifras.

## What it must respect

- Principio 3b: Excel solo como formato de exportación e importación; la base de la app sigue siendo la fuente.
- Principio 4c y 17: el libro es **entrada no confiable**: solo `.xlsx`, con los mismos topes de tamaño, filas y
  partes que el lector del Tablero (reutiliza `readWorkbook`); sin fórmulas ejecutadas ni macros.
- Principio 11: un libro o un proyecto que no se puede importar se explica con su motivo en español, sin ruta técnica,
  y no tumba el resto.
- Las reglas de nivel, salud y Puntos de Control no cambian: tras importar se recalculan con las reglas de siempre
  (`src/modules/pmo/domain/`), no se importan resultados calculados del Excel.
- Los pesos y rangos son del equipo: la importación **no los modifica**.
- No se pisa ningún dato existente; solo se llenan vacíos y se agregan elementos nuevos.
- Cada guardado publica la copia del proyecto (principio 4b): lo importado se publica como cualquier cambio.
- Los proyectos existentes de la app, sus IDs y lo ya publicado siguen funcionando igual.
- Estado siempre con texto y glifo; teclado completo y foco visible (WCAG 2.2 AA).

## How it proves it

Pruebas automáticas por criterio con libros de ejemplo **sintéticos** construidos por las propias pruebas (un
original de colaborador con varios proyectos y uno exportado por la app, más casos inválidos) y con el libro
exportado que ya está en `fixtures/excel-exportado-v1/`; no hay un libro original con datos reales en el repositorio,
así que ese caso lo cubre la prueba manual del responsable descrita al final; comprobación de que lo importado coincide con lo que muestra el Tablero
al leer el mismo libro; pruebas de que ningún valor existente cambia; e2e de la importación de punta a punta con un
libro de ejemplo, incluida la vista previa y el deshacer; revisión visual con capturas fechadas contra el boceto
aprobado; y una prueba manual del responsable con un libro original real, con fecha en el registro de avance.

## Behaviour

- **Crear:** en «Nuevo proyecto», «Importar desde Excel» abre el cuadro de archivos; se lee el libro y se lista cada
  proyecto con su estado: *nuevo*, *ya existe* o *conflicto de ID*. La persona marca cuáles importar y aplica.
- **ID al crear:** se conserva el ID del Excel (p. ej. P-014) si está libre, es decir, si no lo ocupa un proyecto de la
  app ni la copia publicada de otra persona en la carpeta del equipo (la misma regla que ya usa «Nuevo proyecto»). Si choca con uno existente, se
  muestra el conflicto y la persona elige: **actualizar el existente** (modo completar) o **asignar un ID nuevo** de
  la app. Un ID que no cumple el formato de la app se reporta y no se importa.
- **Actualizar (completar):** en un proyecto existente, se elige el libro y el proyecto del libro que corresponde
  (por ID; si el libro trae varios, se ofrece el de ID igual y los demás quedan fuera). La vista previa lista:
  - **Se llenará:** campos escalares vacíos en la app que el Excel trae con valor (un campo vacío es uno sin valor
    guardado, no uno con valor igual al valor por defecto). Los **Puntos de Control** se llenan así, **campo a campo**:
    cada PC (PC1 a PC7) siempre existe en la app como una casilla, y se llena cualquier campo suyo que esté vacío
    (fecha planificada, fecha real, quién aprueba, notas, decisión aún «Pendiente», conformidad Ciber/OT aún «No
    aplica»), esté o no aprobado. Un PC sin ningún campo capturado que el Excel trae con datos se muestra como
    «Se agregará: PC3».
  - **Quién aprueba sugerido:** si el «Quién aprueba» de un PC del Excel es igual al aprobador que la metodología
    sugiere para ese PC (el texto que la app escribe al exportar cuando no hay uno capturado, con o sin
    « + Comité Directivo»), se trata como **no capturado**: no llena nada ni sale como «distinto», al crear ni al
    completar.
  - **Se agregará:** hitos, riesgos y elementos RAID y pruebas cuyo **ID de elemento** (H-01, R-02…) no existe en el
    proyecto, y **beneficios cuyo nombre no existe** en el proyecto (los beneficios no tienen ID de elemento; se
    comparan por el nombre sin tildes, mayúsculas ni signos). Los que ya existen **no se tocan**, aunque su texto
    difiera.
  - **Hitos y % de avance** *(enmendado el 2026-12-08 por la spec `pmo-cronograma`, decisión del responsable del
    2026-12-07)*: la hoja Hitos y la columna «% avance del cronograma» se importan **solo como valores de
    referencia y solo en proyectos sin cronograma**, con las reglas de siempre (solo vacíos; hitos por ID de
    elemento). Si el proyecto destino **ya tiene cronograma**, la vista previa los lista como «no se importa: el
    proyecto tiene cronograma» y no se aplican. La regla «Se agregará: hitos cuyo ID no existe» se aplica a los
    hitos de referencia y solo en proyectos sin cronograma.
  - **Elementos del Excel sin ID de elemento:** al **crear** un proyecto reciben un ID nuevo de la app y se
    importan, con aviso; al **completar** un proyecto existente **no se importan** (no se pueden comparar con lo que
    ya hay) y la vista previa avisa cuántos quedaron fuera.
  - **Distinto en el Excel:** campos y elementos que ya existen con otro valor: se muestran los dos valores y **no se
    aplican**.
  - **Avisos:** problemas de calidad del libro para ese proyecto, y si los pesos o rangos del libro difieren de los
    del equipo.
- **Aplicar:** guarda en una sola operación el proyecto con lo que se llenó y agregó; si falla, no queda nada a
  medias. Los campos calculados (nivel, salud, próximo Punto de Control) se recalculan.
- **Deshacer:** la última importación se puede revertir, restaurando el estado previo del proyecto (o quitando el
  proyecto creado), mientras la persona no haga otro cambio de datos en la app ni la cierre. Salir de la pantalla
  de importación **no** lo invalida: al volver, «Deshacer importación» se sigue ofreciendo si nada cambió. Deshacer
  también republica la copia (o retira la del proyecto quitado), igual que cualquier cambio.
- Edge cases:
  - Libro sin proyectos o sin las hojas esperadas: mensaje claro, sin cambios.
  - Libro ilegible, `.xlsm`/`.xls`, demasiado grande o con partes ajenas: se rechaza con su motivo.
  - Mismo libro importado dos veces: la segunda vez la vista previa muestra «nada que importar».
  - Proyecto cerrado en la app: se puede completar, sin reabrirlo.
  - Libro con el proyecto sin clasificar o sin fechas: se importa con los avisos que ya muestra el Tablero.
  - Importación en una base vacía o con proyectos de otros autores: sin cambios de comportamiento.
- Error paths: si la lectura o el guardado fallan, nada cambia y se explica en español sin ruta técnica ni error
  crudo; si falla uno de varios proyectos marcados, los demás se importan solo si la persona lo confirma en el
  resumen, y el que falló se lista con su motivo.

## Acceptance criteria

- Given un libro original con varios proyectos, When la persona elige «Importar desde Excel» al crear y marca dos,
  Then se crean esos dos con sus datos y aparecen en «Mis proyectos».
- Given un libro exportado por la app, When se importa, Then el proyecto queda igual que el original (mismos datos
  generales, clasificación, hitos, RAID, pruebas y beneficios). *(Enmendado el 2026-12-08 por `pmo-cronograma`:
  vale para hitos y % de referencia; el cronograma no viaja en este libro, viaja en el libro del cronograma.)*
- Given un proyecto del libro con un ID que ya existe, When se elige importar, Then se muestra el conflicto y se
  puede actualizar el existente o asignar un ID nuevo; nunca se sobrescribe sin elegir.
- Given un proyecto existente con campos vacíos y un Excel que los trae, When se aplica, Then solo se llenan esos
  campos y ningún otro valor cambia.
- Given un proyecto existente con el hito H-01 y un Excel con H-01 (texto distinto) y H-02, When se aplica, Then se
  agrega H-02, H-01 no cambia y la vista previa mostró H-01 como «distinto en el Excel». *(Enmendado el
  2026-12-08 por `pmo-cronograma`: vale para hitos de referencia y solo en un proyecto sin cronograma; con
  cronograma, H-01 y H-02 se listan como «no se importa: el proyecto tiene cronograma».)*
- Given cualquier importación, When se muestra la vista previa, Then no se ha escrito nada en la base ni en
  ninguna carpeta hasta que la persona aplique.
- Given una importación aplicada, When la persona elige «Deshacer importación», Then el proyecto vuelve a su estado
  anterior (o el proyecto creado desaparece) y el Tablero lo refleja.
- Given un ID del libro que ocupa la copia publicada de otra persona en la carpeta del equipo, When se elige importar,
  Then se trata como conflicto de ID, igual que uno que ya está en la app.
- Given una importación deshecha, When termina, Then la copia publicada del proyecto coincide con su estado restaurado.
- Given un libro cuyos pesos o rangos difieren de los del equipo, When se importa, Then se avisa y los Parámetros del
  equipo no cambian.
- Given un archivo `.xlsm`, `.xls`, ilegible o de más tamaño que el tope, When se intenta importar, Then se rechaza con
  un motivo en español y sin ruta técnica.
- Given un libro con proyectos buenos y uno inválido, When se importan, Then se informa el inválido con su motivo y
  los buenos se pueden importar.
- Given un proyecto importado, When se guarda, Then su copia publicada se genera como con cualquier cambio y el
  Tablero muestra las mismas cifras que «Mis proyectos».
- Given cualquier pantalla de la importación, When se recorre solo con teclado, Then todas las acciones son
  alcanzables, el foco se ve y los estados se entienden por texto o glifo.
- Given la importación completa, When se ejecuta sin internet, Then funciona igual.

## Points to clarify

- **suposición tomada** — La importación se hace con un cuadro nativo de archivos, no desde la carpeta del equipo.
  *Base:* el responsable habló de «el Excel de fuente» y no de la carpeta compartida; el cuadro de archivos ya se usa
  para elegir la carpeta del equipo. *Riesgo:* si prefiere elegir de la lista de libros de la carpeta del equipo,
  cambia la pantalla de entrada.
- **suposición tomada** — «Vacío» en un campo escalar es «sin valor guardado»; los valores por defecto de un proyecto
  recién creado (p. ej. una calificación aún sin elegir) cuentan como vacíos. *Base:* el modelo de clasificación
  distingue «sin calificar». *Riesgo:* un campo con un valor por defecto real (no vacío) no se llenaría desde el
  Excel; hay que enumerarlos en el plan.
- **suposición tomada** — Si se importan varios proyectos y uno falla, el resto se importa solo con confirmación
  explícita en el resumen. *Base:* principio 11 (un archivo inválido no tumba el resto) y la regla de no dejar
  datos a medias. *Riesgo:* más pasos para quien migra un libro grande.
- **suposición tomada** — «Deshacer» guarda el estado previo en memoria mientras la app siga abierta (salir de la
  pantalla no lo borra); no sobrevive a un cierre de la app. *Base:* la decisión del responsable pide deshacer la última importación, no un
  historial. *Riesgo:* si la app se cierra tras importar, no hay vuelta atrás automática.
- **decisión diferida** — Importar las copias publicadas `.json` y tomar el proyecto publicado por otra persona para
  seguir editándolo (en el alcance original de `pmo-importacion`, no pedido hoy).
- **decisión diferida** — Dejar elegir campo por campo si se usa el valor del Excel (el responsable eligió respetar el
  de la app).
- **decisión diferida** — Un historial de importaciones o varios niveles de deshacer.
- **área no formulable** — Cómo reconciliar un proyecto cuyo ID cambió de formato entre el libro original y la app
  (por ejemplo, rangos de ID por persona del libro antiguo contra el ID único de la app).

## Revisions

- 2026-12-06 — Borrador a partir del pedido del responsable y sus cuatro decisiones de alcance del mismo día: varios
  proyectos con casillas, conservar el ID del Excel si está libre (con conflicto elegible), comparar listas por ID
  de elemento, y pesos y rangos fuera de la importación; además respetar los valores distintos de la app (solo
  mostrarlos) y deshacer la última importación. **Pendiente de aprobación.**
- 2026-12-06 — Aprobada por el responsable. Tras el `clarify` se precisan, sin cambiar el alcance: el ID ocupado por la
  copia publicada de otra persona cuenta como conflicto (misma regla de disponibilidad que «Nuevo proyecto») y
  deshacer republica la copia. Se añaden dos criterios de aceptación.
- 2026-12-06 — Enmienda tras el análisis de coherencia (decisiones del responsable), **sin cambiar ningún criterio de
  aceptación ni el alcance**: (1) los Puntos de Control se llenan campo a campo (ya no «Puntos de Control aprobados»
  como elementos que se agregan): el código siempre tiene las 7 casillas; (2) la decisión «comparar listas por ID de
  elemento» se precisa: los beneficios no tienen ID en el modelo y se comparan por nombre normalizado; (3) los
  elementos del Excel sin ID reciben uno nuevo al crear y se omiten (con aviso) al completar; (4) el aprobador
  sugerido por la metodología, con o sin « + Comité Directivo», cuenta como no capturado; (5) deshacer sigue
  disponible hasta otro cambio de datos o el cierre de la app: salir de la pantalla ya no lo invalida; (6) la vista
  previa no escribe, pero aplicar y deshacer sí publican la copia (antes una frase decía que la importación no
  modifica la carpeta del equipo); (7) *How it proves it*: libros sintéticos más el exportado de `fixtures/` y la
  prueba manual con un libro real, en lugar de «libros reales en `fixtures/`», que no existen; (8) se cita la página
  del formato de lectura (principio 3b) y se añade `branch:` al frontmatter.
- 2026-12-08 — **Enmienda por la spec `pmo-cronograma`** (sección *Enmiendas a specs cerradas*; tarea T301 de su
  plan; decisión del responsable del 2026-12-07): hitos y «% avance del cronograma» del libro de portafolio se
  importan solo como valores de referencia y solo en proyectos sin cronograma; con cronograma la vista previa los
  lista como «no se importa: el proyecto tiene cronograma». Dos criterios enmendados en su texto (libro exportado
  y H-01/H-02); *Non-goals* precisa que importar el Cronograma lo cubre `pmo-cronograma` con deshacer compartido.
  La actualización de la página `pmo/importacion-excel.md` va con la implementación de esa regla. *Porqué:* spec
  `pmo-cronograma` aprobada por el responsable el 2026-12-07.
