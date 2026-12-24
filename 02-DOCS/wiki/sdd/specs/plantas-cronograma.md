---
title: Cronograma precargado de Plantas Nuevas
status: borrador, pendiente de aprobación del responsable
date: 2026-12-24
branch: claude/plantas-nuevas-lev-f73a88
---

# Spec · Cronograma precargado de una planta

## Problema y por qué

El protocolo trae un cronograma de 73 actividades en 12 pasos. Hoy una planta nace con el cronograma vacío y cada
responsable tendría que escribirlo a mano o seguir usando el libro y su Dashboard fuera de la app.

## Objetivos

- Toda planta tiene el cronograma del protocolo sin escribirlo.
- Las fechas salen calculadas desde la fecha de inicio.
- Se lee por los 12 pasos, igual que el libro.
- Precargar no hace parecer que una planta perdió avance.

## Usuarios y contexto

El gerente de proyecto de tecnología que lleva la planta en su propia app. El equipo ve el avance en el Tablero.
Análisis y decisiones: [plantas-cronograma](../analysis/plantas-cronograma.md). Diseño aprobado el 2026-12-24.

## Fuera de alcance

- Importar el libro oficial de cronograma o exportar en su formato; importar y exportar siguen como hoy.
- Mover fechas solas cuando cambia una duración, una dependencia o la fecha de inicio.
- Días hábiles y feriados.
- Una serie de actividades por cada sección de entrega.
- Cronograma precargado en proyectos que no son plantas.
- Transición a Operaciones, Reporte de plantas y Frente SAP.

## Comportamiento

- **Carga.** Una planta nueva nace con las 73 actividades guardadas. Una planta ya creada y sin ninguna tarea
  muestra «Cargar las 73 actividades»; lo cargado queda como cambio sin guardar, que se guarda o se descarta.
- **Contenido.** Cada actividad trae el ID, el texto, el rol responsable, la duración, la dependencia y la marca de
  hito del libro (14 hitos).
- **Fechas.** Al cargar se calculan desde la fecha de inicio, en días calendario: sin dependencia empieza ese día; con
  dependencia, el día siguiente al fin de la anterior; el fin es inicio más duración menos un día. Sin fecha de inicio
  quedan vacías. «Calcular fechas» las calcula después, solo en los campos vacíos.
- **Fechas clave.** Cada una de las 8 queda ligada a su actividad del libro si no tenía otra.
- **Pasos.** En una planta, Tabla, Gantt y su impresión agrupan por los 12 pasos, con actividades y avance por paso.
  Cada paso permite agregar una tarea suya. Una tarea que no pertenece a ningún paso se ve en «Sin paso».
- **Fase.** Cada actividad guarda la fase PULSE de su paso: 1 Inicio; 2 a 7 Planificación; 8 y 9 Ejecución; 10 y 11
  Despliegue; 12 Cierre.
- **Tablero.** Mientras ninguna tarea tenga avance ni fin real, el avance de la planta es el del Checklist y dice su
  origen; después es el del cronograma. El atraso de tareas e hitos sigue las reglas de hoy.

## Criterios de aceptación

- **CP-01.** Dada una planta nueva, al abrir su Cronograma hay 73 actividades en 12 pasos (4, 5, 5, 7, 6, 7, 8, 8, 6,
  7, 4 y 6), 14 marcadas como hito, con los textos, responsables, duraciones y dependencias del libro.
- **CP-02.** Dada la fecha de inicio 2027-01-11, P1-01 va del 11 al 12 de enero, P1-02 del 13 al 17, P1-03 del 13 al
  15 y P1-04 el 18.
- **CP-03.** Dada una planta sin fecha de inicio, las actividades no tienen fechas; al escribirla y usar «Calcular
  fechas», se llenan las vacías y las escritas no cambian.
- **CP-04.** Dada una planta existente sin tareas, «Cargar las 73 actividades» las muestra sin guardar; «Descartar
  cambios» la deja vacía. Con una tarea o más, el botón no aparece.
- **CP-05.** Las 8 fechas clave muestran su actividad ligada; una que ya tenía otra la conserva.
- **CP-06.** En una planta, Tabla y Gantt muestran los 12 pasos en orden; agregar una tarea en el paso 8 la deja en
  ese paso. En un proyecto que no es planta, la agrupación no cambia.
- **CP-07.** Dada una planta con 40 % de Checklist y ninguna tarea con avance, el Tablero muestra 40 % con origen
  Checklist; al registrar avance en una tarea, muestra el avance del cronograma.
- **CP-08.** Un proyecto nuevo que no es planta nace con sus 4 tareas macro, como hoy.
- **CP-09.** Una planta con el cronograma precargado se guarda, se publica en la carpeta del equipo, se recupera y se
  exporta a Excel sin perder actividades.

## Puntos a clarificar

- **Suposición tomada** — días calendario, como el Dashboard de Cronograma. *Base:* diseño aprobado con fechas de
  ejemplo así calculadas. *Riesgo:* con días hábiles cambian CP-02 y el cálculo.
- **Suposición tomada** — el responsable queda como rol, sin sustituirlo por nombres. *Base:* así viene el libro.
  *Riesgo:* habrá que cambiarlo tarea por tarea.
- **Suposición tomada** — cambiar la fecha de inicio no mueve fechas ya escritas. *Base:* decisión D2. *Riesgo:* para
  reprogramar hay que borrar fechas a mano.
- **Decisión diferida** — recalcular todo el cronograma tras un atraso.

## Qué pasa si no lo construimos

El cronograma de cada planta se sigue llevando fuera de la app y el Tablero no ve sus atrasos.

## La alternativa más barata

Importar el libro oficial con el importador actual. Hoy espera una columna que el libro no tiene, y habría que
repetirlo a mano en cada planta.

## Qué podrá hacer el usuario

Abrir el Cronograma de su planta y encontrar las actividades del protocolo, o cargarlas con un botón; calcular sus
fechas y editarlas como cualquier tarea. Lo hace quien tiene la planta en su app; las copias del equipo son de lectura.

## Qué resultado obtiene

Las tres pantallas del diseño aprobado: el botón de carga en una planta vacía, la Tabla por pasos y el Gantt por
pasos, más el avance del Tablero según CP-07.

## Qué debe respetar

- Los cronogramas que ya tienen tareas no se tocan.
- El cronograma de proyectos que no son plantas se comporta igual.
- El tope de 250 tareas y 12 fechas clave.
- El módulo de PMO y el de plantas no se importan entre sí (principio 10).
- Sin datos reales de plantas ni personas en el repositorio; los textos del protocolo quedan públicos.
- Reglas de interfaz: botones de lápiz y papelera, agregar también abajo, «Volver arriba», encabezados fijos.

## Cómo lo demuestra

Pruebas automáticas por criterio, con las 73 actividades fijadas contra el libro; recorrido e2e de crear una planta y
abrir su cronograma, con capturas; el registro queda en el progreso de esta spec.
