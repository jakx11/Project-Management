---
type: spec
title: Spec — Cambios de la revisión (2.3.0)
description: Qué cambia en toda la app según la revisión del usuario y por qué.
tags: [sdd, spec]
timestamp: 2026-12-25T12:00:00Z
topic: sdd
slug: cambios-2-3
status: clarified
branch: claude/plantas-nuevas-lev-f73a88
---

# Spec — Cambios de la revisión (2.3.0)

> Spec aprobada por el usuario el 2026-12-25 («Apruebo la spec»).
> Análisis: `../analysis/cambios-2-3.md`. Diseño aprobado el 2026-12-25 («Todo lo apruebo»), con el
> borrado seguro añadido en esa misma respuesta.

## Problem & why

La revisión del usuario encontró textos coloquiales, largos e inconsistentes; un campo del cronograma
que no deja leer lo que se escribe; un cronograma sin subtareas; numeración con huecos en
transferencia; y borrados que no se pueden revertir. Afecta a toda la app, no solo a lo nuevo.

## Cost of not building it

El equipo no puede desglosar tareas, puede perder una rama de trabajo por un clic y presenta una app
con redacción desigual ante Operaciones y la gerencia.

## The cheapest alternative

Corregir solo el defecto del campo y algunos textos. No resuelve las subtareas ni el borrado, que son
el pedido principal de las notas del equipo.

## Goals

- Desglosar cualquier tarea en subtareas numeradas, en proyectos y en plantas.
- Borrar sin miedo: confirmar antes y poder deshacer después.
- Textos formales, breves, correctos y consistentes en toda la app.
- Numeración de transferencia siempre consecutiva.

## Non-goals / out of scope

- Transición a Operaciones, Frente SAP y otras funciones nuevas.
- Reordenar o mover tareas entre padres, plegar ramas y dependencias múltiples.
- Renumerar tareas del cronograma al borrar; cambiar códigos ya existentes.
- Renumerar pendientes (`P-nn`), contratos, fases o grupos de transferencia.
- Reescribir lo que las personas ya capturaron (nombres de tareas, puntos, comentarios).
- Una papelera o historial de borrados que sobreviva al guardado.

## Users & context

El equipo PMO y los gerentes de proyecto, que capturan cronogramas y transferencias y comparten los
resultados. Misma app y mismos permisos que hoy.

## What the user can do

Cualquier usuario que hoy edita un proyecto o una planta puede: agregar tareas y subtareas; borrar
una tarea o subtarea con confirmación y deshacerlo; plegar la lista de complejidad tecnológica.

## What result they get

Referencia aprobada: el boceto del 2026-12-25 (encabezado con aviso rojo suave, cronograma con
`M-5`, `M-5.1`, `M-5.1.1` y dos botones abajo, transferencia renumerada y tabla de textos).

## What it must respect

- Los datos, copias publicadas y libros Excel de 2.0 a 2.2 se siguen abriendo e importando.
- Un encabezado de Excel que cambie de nombre se sigue reconociendo con su nombre anterior.
- Los 12 pasos de planta, sus fechas clave y las 73 actividades no cambian de código.
- Los módulos de proyectos y de plantas no se importan entre sí (principio 10 de la constitución).
- Sigue la advertencia explícita antes de una acción irreversible.
- Sustituye dos decisiones anteriores: los números de transferencia dejan de ser irrepetibles
  (CT-15 de `pmo-transferencia-cierre`) y «Paquete» pasa a «Verificación».

## How it proves it

Pruebas automáticas por cada criterio; una prueba que recorre los textos y falla si reaparece uno
retirado; capturas de las pantallas cambiadas; y una **tabla antes/después de todos los textos
cambiados**, que el usuario revisa.

## Behaviour

### Cronograma (proyectos y plantas)

- Desaparece el botón «Agregar tarea» de arriba. Abajo quedan «Agregar tarea» y «Agregar subtarea».
- En un proyecto, «Agregar tarea» crea una tarea principal al final, con el `M-n` siguiente. En una
  planta crea una actividad en el paso activo, con el `P<paso>-NN` siguiente.
- La tarea activa se ve resaltada. «Agregar subtarea» la usa como padre; sin tarea activa, pregunta
  «¿A qué tarea desea agregar la subtarea?».
- El código de una subtarea es el del padre más `.n` (`M-5.1`, `M-5.1.1`, `P8-04.1`, `3.1`), hasta
  diez niveles contando la tarea principal. En el décimo, la app explica que es el último nivel.
- Las subtareas aparecen bajo su padre, sangradas, y en orden numérico (`M-2` antes que `M-10`), en
  pantalla, impresión, PDF, Gantt y Excel.
- El número siguiente es **el mayor entre las hermanas, más uno** (no se rellenan huecos).
- Editar el código de una tarea renombra toda su rama. Una tarea cuyo padre no existe se muestra como
  principal.
- En una tarea con subtareas se **calculan** y no se editan: inicio planificado, inicio real e inicio de
  línea base (el más temprano); fin planificado y fin de línea base (el más tardío); fin real (el más
  tardío, solo cuando todas lo tienen); y avance (con la misma regla que hoy usa el total).
- Esa tarea conserva como propios su nombre, responsable, comentarios, marca de hito, «Dependencia» y
  fechas clave ligadas; las fechas calculadas tienen prioridad sobre las que llenaría la dependencia.
- La primera subtarea hereda las fechas (planificadas, reales y de línea base) y el avance que tenía la
  tarea. Al borrar la última subtarea, la tarea conserva los últimos valores calculados y vuelve a ser
  editable.
- Al importar Excel, los valores calculados que traiga el libro se ignoran y se vuelven a calcular.
- Avance total, fases, pasos, conteos y salud cuentan **solo tareas sin subtareas**.
- El campo del nombre se ve completo mientras se escribe, en cualquier ancho de ventana.

### Borrar y deshacer

- Borrar cualquier tarea o subtarea abre una ventana: «¿Está seguro de que desea eliminar la tarea?».
  Indica cuántas subtareas se borran con ella, además de lo que ya informa hoy (hito, dependencias,
  fechas clave).
- Una subtarea se puede borrar sola; el padre y sus hermanas quedan.
- Borrar una tarea borra toda su rama.
- Después aparece junto a la tabla «Tarea eliminada» con el botón **Deshacer**. Restaura la tarea, sus
  subtareas, su posición, las dependencias y las fechas clave ligadas, tal como estaban.
- El cronograma se guarda a mano, como hoy. «Deshacer» está disponible hasta el siguiente cambio de
  cualquier dato del cronograma, hasta guardarlo o hasta salir del proyecto.

### Transferencia

- Al borrar, agregar o cambiar de grupo un punto, o al reordenar grupos, los puntos quedan `T-01`,
  `T-02`… sin huecos, en el orden en que se ven. Un proyecto con huecos se ordena al siguiente cambio.
- La ventana de borrado avisa que los números cambian y que un Excel o acta anteriores no coincidirán.
- La pestaña y sus textos dicen «Verificación» en lugar de «Paquete», también en Excel y en las actas.

### Textos (toda la app, incluidos Excel, PDF e impresiones)

- Trato de **usted**, formal y breve: cada instrucción, máximo dos frases y 160 caracteres. Se
  exceptúan las instrucciones de las hojas Excel y la ayuda de teclado.
- Mayúscula solo al inicio y en nombres propios: PULSE, PMO, CMI, Punto de Control, Acta,
  Levantamiento, Tablero y Checklist.
- Ortografía, puntuación y gramática revisadas; toda pregunta lleva «¿» y «?».
- Los mensajes dicen lo que se logra al actuar, en vez de lo que falla si no.
- Fechas en pares con el mismo calificativo: «Inicio planificado / Fin planificado» (en el proyecto,
  «… del proyecto»), «Inicio real / Fin real», «Inicio de línea base / Fin de línea base», «Fecha
  planificada / Fecha real».
- «Depende de» → «Dependencia». «Próximo:» → «Próximo paso:». «Datos que vienen del proyecto» →
  «Datos del proyecto». En el borrado de proyecto, «si realiza esta eliminación» → «si continúa»; el
  resto del mensaje queda igual.
- El texto de los hitos calculados dice «Los hitos se calculan con base en el cronograma.».
- Los párrafos de instrucción van justificados; tablas, etiquetas y botones no.

### Proyecto

- El mensaje de pendientes bajo el nombre va en una franja rojo suave con icono. Cuando no hay
  pendientes, el mensaje del siguiente paso se ve como hoy.
- La lista de complejidad tecnológica entra abierta y se pliega con una flecha. Plegada sigue
  mostrando «n de 6» y el puntaje, y se abre sola si tiene un error.

## Acceptance criteria

- **CR-01** Dado un proyecto con `M-1` a `M-4`, cuando pulso «Agregar tarea», entonces se crea `M-5` al
  final; y no existe botón «Agregar tarea» arriba.
- **CR-02** Dada `M-5` activa, cuando pulso «Agregar subtarea» dos veces seguidas sobre ella, entonces
  se crean `M-5.1` y `M-5.2`; con `M-5.1` activa, se crea `M-5.1.1`.
- **CR-03** Sin tarea activa, «Agregar subtarea» pregunta a qué tarea.
- **CR-04** En una tarea de décimo nivel no se puede crear una subtarea y se explica por qué.
- **CR-05** En una planta, la subtarea de `P8-04` es `P8-04.1` y queda dentro del paso 8.
- **CR-06** Dada `M-5` con dos subtareas de fechas y avance distintos, `M-5` muestra el inicio menor,
  el fin mayor y el avance calculado, y el avance total es igual al de un cronograma que solo tuviera
  las subtareas.
- **CR-07** Exportar a Excel e importar de vuelta un cronograma con tres niveles no cambia códigos,
  orden ni totales, ni duplica tareas.
- **CR-08** Al borrar `M-5` con 3 subtareas, la ventana dice que se borrarán 3 subtareas y nada se
  borra si cancelo.
- **CR-09** Tras confirmar, «Deshacer» deja el cronograma idéntico al anterior.
- **CR-09b** Al borrar la última subtarea de `M-5`, `M-5` conserva sus valores y se puede editar.
- **CR-10** Borrar `M-5.1` conserva `M-5` y `M-5.2`.
- **CR-11** Con los puntos `T-01` a `T-05`, al borrar `T-04` el antiguo `T-05` pasa a `T-04`; uno nuevo
  queda con el número que corresponde a su posición.
- **CR-12** Tras renumerar, la app sigue reconociendo como de plantilla los puntos sin editar.
- **CR-13** Ninguna pantalla, Excel ni impresión muestra estas etiquetas retiradas: «Paquete», «Depende
  de», «Datos que vienen del proyecto», «si realiza esta eliminación», «Fecha fin planificada», «Inicio
  plan», «Fin plan», «Prevista».
- **CR-14** Un libro exportado con la 2.2 se importa en la 2.3 sin perder columnas.
- **CR-15** Al escribir 60 caracteres en una tarea nueva con la ventana en su ancho mínimo, nada tapa
  el texto.
- **CR-16** Cada párrafo marcado como instrucción en la tabla antes/después se ve justificado en
  pantalla y en PDF.
- **CR-17** Con la clasificación incompleta, el aviso aparece en la franja rojo suave.
- **CR-18** La lista de complejidad se pliega y se despliega con la flecha.
- **CR-19** La tabla antes/después es el inventario de textos: lista cada texto cambiado y marca las
  instrucciones; una prueba recorre los textos visibles de la app y no encuentra formas de tú.
- **CR-20** La versión mostrada es 2.3.0.

## Points to clarify

- **suposición tomada** — «Deshacer» dura hasta el siguiente cambio, guardar o salir. *Base:* un número
  borrado puede volver a usarse, y deshacer después chocaría. *Riesgo:* si se quiere recuperar más
  tarde, hace falta una papelera.
- **suposición tomada** — una tarea es subtarea de otra cuando su código es el de esa otra más `.n`.
  *Base:* la copia compartida no admite un campo nuevo sin que las versiones anteriores la rechacen.
  *Riesgo:* un código importado como `1.2` se verá bajo la tarea `1` si existe.
- **suposición tomada** — el tope sigue en 250 tareas por cronograma. *Base:* es el límite actual.
  *Riesgo:* una planta muy desglosada puede alcanzarlo.
- **suposición tomada** — quien siga en 2.0 a 2.2 verá las subtareas como tareas sueltas y contará
  doble en sus totales. *Base:* igual que con versiones anteriores, se pide actualizar a todos.
- **decisión diferida** — corregir el resto de la redacción del mensaje de borrar proyecto.
