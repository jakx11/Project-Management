---
type: spec
title: Spec — Núcleo PMO · Tablero del portafolio
description: QUÉ y PORQUÉ del Tablero de estatus del portafolio dentro de la app — lee los libros de la carpeta del equipo y muestra salud, Puntos de Control, riesgos, hitos y beneficios de todos los proyectos.
tags: [sdd, spec, pmo, portafolio]
timestamp: 2026-12-05T12:00:00Z
topic: sdd
slug: pmo-portafolio
status: clarified
---

# Spec — Núcleo PMO · Tablero del portafolio

> Slug: `pmo-portafolio` · Estado: aprobado por el responsable el 2026-12-05 («apruebo el spec, avanza con el plan») · Creado: 2026-12-05
> Hereda: [constitución](../constitution.md) · Tercera de las specs del Núcleo (`pmo-proyecto` ya existe;
> `pmo-cronograma` y `pmo-transferencia-cierre` van después).
> Fuente de verdad del comportamiento: el «Tablero de Estatus del Portafolio PULSE» (21) que hoy se entrega al
> colaborador, entregado por el responsable el 2026-12-05 junto con las otras tres herramientas.

## Problem & why

Hoy el portafolio se ve abriendo un archivo HTML aparte y eligiendo la carpeta del equipo; el navegador pide
permisos cada vez y las fuentes dependen de internet. La gerencia y las 7 personas de TI Energía necesitan abrir
**la app** y ver el estado de todos los proyectos sin pasos extra, con las mismas reglas que ya usa «Mis
proyectos». Las reglas de salud no deben vivir en dos sitios que se desvíen con el tiempo.

## Cost of not building it

El equipo sigue con dos programas: la app para capturar y un HTML aparte para ver el portafolio. Las reglas
(salud, nivel, riesgo) viven en dos copias, y el Tablero no hereda el look and feel nuevo ni las pruebas. Cada
colaborador repite el paso de elegir carpeta, y cualquier cambio de método hay que hacerlo dos veces.

## The cheapest alternative

Abrir el HTML original dentro de la app con las fuentes y el logo empaquetados. Resuelve los permisos y el uso sin
internet, pero deja dos copias de las reglas, sin pruebas propias y con otro aspecto. El responsable lo descartó el
2026-12-05 y eligió reescribirlo sobre las reglas de la app.

## Goals

- Abrir el Tablero desde la app y ver el estado de **todos** los proyectos del equipo, sin elegir carpeta ni
  conceder permisos cada vez.
- Mostrar las mismas vistas del Tablero original: Portafolio, Proyecto, Riesgos, Hitos y beneficios, y Datos.
- Leer por igual los libros originales de los colaboradores y los que exporta la app (compatibilidad pedida por el
  responsable el 2026-12-05).
- Que salud, nivel y riesgo se calculen con las mismas reglas que «Mis proyectos».
- Funcionar sin internet.

## Non-goals / out of scope

- Editar un proyecto desde el Tablero: se edita en «Mis proyectos».
- Crear proyectos nuevos desde el Tablero.
- Abrir archivos sueltos o arrastrar y soltar en esta entrega (el original lo permite; aquí se lee la carpeta del
  equipo).
- Reglas configurables: los umbrales se mantienen fijos, iguales al original.
- Guardar una copia del Tablero con los datos incrustados (el «Guardar copia» del original).
- El tutorial de la metodología: es un elemento aparte, al final.
- Los PDF del Cronograma y del Acta de Transferencia: pertenecen a `pmo-cronograma` y `pmo-transferencia-cierre`.
- Cualquier perfil o rol de acceso (la app no tiene credenciales).

## Users & context

Las 7 personas de TI Energía y la gerencia. Cada colaborador mantiene su propio libro en la carpeta del equipo
(sincronizada con OneDrive/SharePoint); el Tablero junta todos en una vista consolidada. Se usa para decidir qué
proyecto atender, ver Puntos de Control próximos y vencidos, y escalar riesgos altos.

## What the user can do

Cualquier persona con la app, ya configurada la carpeta del equipo, puede:
- abrir el Tablero y ver el portafolio completo, en **solo lectura**;
- filtrar por archivo, gerente, tipo de proyecto, nivel y salud, e incluir o no los proyectos cerrados;
- ordenar la tabla de proyectos y abrir el detalle de uno;
- cambiar la fecha de corte para ver el estado a otra fecha;
- ver riesgos con su matriz, los hitos en un calendario y los beneficios por tipo;
- ver de qué archivos salen los datos y qué avisos de calidad tienen.

No puede editar datos desde el Tablero.

## What result they get

La referencia visual la aprobará el responsable en un boceto del Tablero **antes de construirlo** (con la paleta y el
logo de CMI de la fase de look and feel). Hasta entonces esta spec fija el comportamiento y no el aspecto.
Referencia de comportamiento: el Tablero original (21), cuyas vistas, cálculos y textos se portan fielmente.

## What it must respect

- Reglas PULSE vigentes, iguales al original y a `pmo-proyecto` (ver `decisions.md`): nivel por puntaje (2,5 y 3,8) y
  por anclas; riesgo Alto desde 15 y Medio desde 7; salud como la peor de cuatro señales (riesgos, hitos, calidad,
  presupuesto); presupuesto crítico si el gasto supera el avance en más de 25 puntos y atención desde 12. Los Puntos
  de Control **no** entran en la salud; el veto Ciber/OT solo se muestra.
- Sin credenciales y sin servidor (principio 4a): se lee la carpeta del equipo.
- Sin internet (CA-31 de `pmo-proyecto`): fuentes y logo viajan en la app.
- Estado siempre con texto y glifo, no solo color (CA-20).
- Un archivo inválido o ilegible no tumba el resto del portafolio.
- No modifica ningún archivo de la carpeta del equipo.
- Principio 4c (constitución v2.1.0): lee `.xlsx` PULSE heredados y exportados solo en lectura; solo `.xlsx` (nunca
  `.xlsm` ni `.xls`), con tope de tamaño y de filas. Principio 22: 200 proyectos en 5 s o menos.
- Depende de dos fases previas aprobadas: el look and feel de CMI y la exportación con el formato de los
  originales.

## How it proves it

Pruebas automáticas por criterio con una carpeta de ejemplo que incluye un libro original y uno exportado por la
app, además de casos inválidos; comprobación de que las cifras del Tablero coinciden con las de «Mis proyectos» para
los mismos proyectos; revisión visual con capturas fechadas contra el boceto aprobado; y una prueba manual con la
carpeta real del equipo, sin internet, con fecha en el registro de avance.

## Behaviour

- Main path: al abrir el Tablero se lee la carpeta del equipo (también al volver a la ventana y cada 3 minutos) y se
  muestran seis indicadores, la tabla de proyectos, la dispersión avance contra presupuesto, el ciclo de vida, los
  próximos Puntos de Control y los riesgos altos vigentes. Un titular resume cuántos proyectos están críticos, en
  atención y saludables.
- Pestaña Proyecto: salud desglosada en sus cuatro señales, nivel de gobierno, ruta de PC1 a PC7, hitos, RAID,
  pruebas por severidad y beneficios del proyecto elegido.
- Pestaña Riesgos: matriz de probabilidad por impacto, filtros por vigente o cerrado y por nivel, y detalle de
  mitigación, disparador y contingencia.
- Pestaña Hitos y beneficios: calendario del portafolio con avance y línea de corte, hitos vencidos o próximos a
  30 días, y beneficios por tipo y por proyecto.
- Pestaña Datos: archivos leídos, contadores y avisos de calidad.
- *(Enmendado el 2026-12-08 por la spec `pmo-cronograma`.)* Hitos y % de avance de un proyecto de la app (pestañas
  Portafolio, Proyecto, Hitos y beneficios; dispersión avance contra presupuesto) son los **vigentes** de su copia
  publicada: los del cronograma o, sin cronograma, los de referencia. El estado de un hito del cronograma se
  calcula con la fecha de corte del Tablero. El Tablero lee la copia publicada nueva y sigue leyendo la anterior.
  Los libros heredados de portafolio (4c) se leen como hoy: su hoja Hitos y su columna % de avance son captura.
  Los libros de cronograma (heredados o exportados) se reconocen y se listan en Datos como «Libro de
  cronograma», sin error ni proyecto.
- Una acción «Imprimir o guardar como PDF» entrega la pestaña visible, en horizontal, con los filtros y la fecha de corte activos.
- Edge cases:
  - Sin proyectos: mensaje claro que dice cómo cargarlos.
  - Sin carpeta configurada o no disponible: se explica y se ofrece elegirla.
  - ID repetido entre archivos de **autor distinto**: se conservan ambos con sufijo (`·A`, `·B`) y se avisa de forma
    visible. Si el autor no se puede determinar (libro sin hoja «Archivo» ni `_meta`), se trata como autor distinto.
  - Mismo ID y **mismo autor** en dos formatos (la copia publicada y su libro exportado): se cuenta una vez, con la
    lectura más reciente y sin aviso.
  - Proyecto sin fechas o sin clasificar: se lista con aviso y no entra en el calendario ni en el nivel.
  - Proyectos cerrados: ocultos salvo que se pida incluirlos.
  - Los filtros se reinician al abrir; se recuerdan el tema y la última pestaña.
- Error paths: un archivo que no se puede leer se lista como «no se pudo leer» con el motivo y el resto sigue; si
  ninguno sirve, se conserva lo último leído y se avisa. Nunca se muestra una ruta técnica ni un error crudo.

## Acceptance criteria

- Given una carpeta con un libro original y uno exportado por la app, When se abre el Tablero, Then aparecen los
  proyectos de ambos con sus cifras y la pestaña Datos lista los dos archivos.
- Given los mismos proyectos y la fecha de corte del Tablero igual a hoy, When se comparan con «Mis proyectos»,
  Then salud, nivel y Puntos de Control coinciden. *(Enmendado el 2026-12-08 por `pmo-cronograma`: «Mis
  proyectos» calcula con hoy.)*
- Given un archivo ilegible junto a archivos válidos, When se abre el Tablero, Then los válidos se muestran y el
  ilegible aparece como «no se pudo leer» con su motivo.
- Given dos archivos con el mismo ID de proyecto, When se abre el Tablero, Then ambos se muestran con sufijo y hay
  un aviso visible.
- Given un proyecto con riesgo Alto vigente, When se filtra por salud Crítico, Then aparece en la tabla y en
  «Riesgos Altos vigentes».
- Given una fecha de corte posterior a la fecha de un hito pendiente, When se cambia el corte, Then el hito pasa a
  vencido y la salud se recalcula. Vale igual para un hito del cronograma (su fecha es el fin plan de la tarea) y
  para uno de referencia. *(Enmendado el 2026-12-08 por `pmo-cronograma`.)*
- Given un proyecto cerrado, When no se marca «Incluir cerrados», Then no aparece; al marcarlo, sí.
- Given que la persona vuelve a la ventana o pasan 3 minutos, When cambió un libro en la carpeta, Then el Tablero
  refleja el cambio sin reabrir.
- Given que no hay internet, When se abre el Tablero, Then funciona completo, con fuentes y logo.
- Given cualquier pantalla del Tablero, When se recorre solo con teclado, Then todas las acciones son alcanzables y
  el foco se ve; los estados se entienden por texto o glifo.
- Given la carpeta sin proyectos, When se abre el Tablero, Then se ve el mensaje de vacío y no un error.
- Given un proyecto que está como copia publicada y como libro exportado del mismo autor, When se abre el Tablero,
  Then aparece una sola vez, con la lectura más reciente y sin aviso de repetido.
- Given 200 proyectos entre libros `.xlsx` y copias publicadas, When se abre el Tablero, Then carga en 5 s o menos
  (principio 22).
- Given cualquier pestaña del Tablero con filtros y fecha de corte activos, When se elige «Imprimir o guardar como
  PDF», Then se genera un PDF en horizontal de esa pestaña con esos filtros y esa fecha, y un fallo se explica sin
  ruta técnica.

## Points to clarify

- **suposición tomada** — El Tablero lleva «Imprimir o guardar como PDF» de la pestaña que se está viendo, en horizontal, como el Cronograma. *Base:* el responsable pidió el 2026-12-05 mantener los PDF y respondió «sí» a tenerlo aquí. *Riesgo:* qué pestañas se imprimen y con qué maquetación se define en el boceto; el original del Tablero no lo tiene.
- **suposición tomada** — La carga se hace al abrir, al volver a la ventana y cada 3 minutos. *Base:* igual que el
  original. *Riesgo:* si la carpeta es muy grande, 3 minutos puede ser mucho refresco.
- **suposición tomada** — Un archivo es válido si tiene las hojas del original y el encabezado «ID proyecto». *Base:*
  regla del original. *Riesgo:* libros con hojas renombradas se rechazan.
- **suposición tomada** — Los ID repetidos entre archivos de autor distinto (o de autor desconocido) se conservan
  con sufijo y aviso; el mismo autor en dos formatos se cuenta una vez. *Base:* el original para el sufijo; el
  responsable decidió la excepción y el caso «autor desconocido» el 2026-12-05. *Riesgo:* el sufijo rompe la
  relación con el ID original.
- **suposición tomada** — Los umbrales no son configurables. *Base:* igual que el original y que `pmo-proyecto`.
  *Riesgo:* si la PMO quiere ajustarlos, requiere una spec nueva.
- **suposición tomada** — La fecha de corte vale hoy por defecto y no se guarda entre sesiones. *Base:* igual que el
  original.
- **decisión diferida** — Reglas configurables, abrir archivos sueltos y arrastrar y soltar. Fuera de esta entrega.
- **decisión diferida** — Que los Puntos de Control influyan en la salud. Se mantiene la regla del original.
- **área no formulable** — Qué pasa cuando conviven dos versiones del formato del libro (un original antiguo y uno
  nuevo): hoy el original no declara versión; no sé aún cómo enunciarlo con precisión.
- **área no formulable** — Qué se muestra de proyectos de personas que dejan el equipo o dejan de actualizar su
  libro: el original muestra «hace N días» pasados 30; no sé aún si hace falta más.

## Revisions

- 2026-12-05 — Aprobada por el responsable sin cambios.
- 2026-12-05 — Tras el análisis de coherencia (F7, F2, F12) y la enmienda v2.1.0 de la constitución: el mismo autor en
  dos formatos se cuenta una vez; el autor desconocido se trata como distinto; se añaden tres criterios de aceptación
  (mismo autor en dos formatos, 200 proyectos en ≤ 5 s, PDF) y se citan 4c y 22 en *What it must respect*.
  **Confirmado por el responsable el 2026-12-05** («Confirmo y commitea»).
- 2026-12-05 — El responsable decide que el Tablero **sí** lleva PDF de la pestaña visible. Se añade a *Behaviour* y se cierra la pregunta abierta; la maquetación se fija en el boceto.
- 2026-12-08 — **Enmienda por la spec `pmo-cronograma`** (sección *Enmiendas a specs cerradas*; tarea T301 de su
  plan): hitos y % de avance de los proyectos de la app son los vigentes de la copia publicada (estado del hito del
  cronograma con la fecha de corte del Tablero); la copia nueva se lee y la anterior también; los libros heredados
  de portafolio se leen como hoy; los libros de cronograma se reconocen en Datos como «Libro de cronograma». Dos
  criterios enmendados en su texto (fecha de corte y hito pendiente; coincidencia con «Mis proyectos» con el corte
  igual a hoy). Sin cambio de alcance. *Porqué:* spec `pmo-cronograma` aprobada por el responsable el 2026-12-07.
