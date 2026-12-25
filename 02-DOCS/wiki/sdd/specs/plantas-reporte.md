---
title: Reporte de plantas
status: borrador, pendiente de aprobación del responsable
date: 2026-12-24
branch: claude/cronograma-plantas-76e783
---

# Spec · Reporte de plantas

## Problema y por qué

El Tablero muestra cada planta como un proyecto suelto. Para compararlas hoy se genera un reporte con una herramienta
externa, a partir del Excel de cada planta, que hay que reunir en cada corte.

## Qué pasa si no lo construimos

Se sigue pidiendo y exportando el Excel de cada planta para cada corte, y el reporte sale de datos que pueden no estar
al día.

## La alternativa más barata

Exportar el Excel de cada planta desde la app y pasarlo a la herramienta actual. No está probado que lo lea, y sigue
obligando a reunir un archivo por planta.

## Objetivos

- Ver en un solo lugar qué plantas están en riesgo y por qué.
- Sacar el reporte en PDF sin reunir archivos.

## Fuera de alcance

- Importar los Excel de plantas que no están en la app.
- Editar datos de una planta desde el reporte.
- Guardar cortes anteriores, comparar entre fechas o enviar el reporte por correo.
- Sumar al atraso las tareas vencidas del cronograma.
- Cambiar la salud que el Tablero calcula hoy para los proyectos.
- El logotipo corporativo en el PDF de este reporte, aunque las demás impresiones del Tablero lo lleven.
- Transición a Operaciones y Frente SAP.

## Usuarios y contexto

Quien sigue el conjunto de plantas: el gerente de proyecto y la jefatura de tecnología, desde su app, con la carpeta
del equipo conectada. Análisis: [plantas-reporte](../analysis/plantas-reporte.md). Boceto aprobado el 2026-12-24:
[plantas-reporte-boceto](../progress/plantas-reporte-boceto.html).

## Qué podrá hacer el usuario

Abrir la pestaña «Plantas» del Tablero, filtrar por gerente, tipo de planta y estatus, mover la fecha de corte, abrir
la ficha de una planta y guardar el reporte en PDF. Es de solo lectura.

## Qué resultado obtiene

La pantalla y el PDF del boceto aprobado.

## Qué debe respetar

- Los datos salen de las copias publicadas que el Tablero ya lee; no cambian la base ni el formato de la copia.
- Las demás pestañas del Tablero y la salud de los proyectos se comportan igual.
- El módulo de PMO y el de plantas no se importan entre sí (principio 10).
- Sin datos reales de plantas ni personas en el repositorio.
- Reglas de interfaz: campos numéricos, ayudas flotantes, «Volver arriba», encabezados fijos, versión abajo a la
  izquierda.

## Cómo lo demuestra

Pruebas automáticas por criterio con plantas inventadas, recorrido e2e que publica plantas, abre la pestaña y guarda el
PDF, y capturas en el progreso de esta spec.

## Comportamiento

- **Qué plantas entran.** Las publicadas en la carpeta del equipo. Las cerradas, solo con «Incluir cerrados», como en
  las demás pestañas. Sin ninguna planta, la pestaña lo dice.
- **Filtros propios.** La pestaña muestra los suyos: gerente, tipo de planta, estatus, fecha de corte e «Incluir
  cerrados». Gerente, corte y cerrados comparten el valor con las demás pestañas. Archivo, tipo de proyecto, nivel y
  salud no se muestran ni afectan aquí.
- **Tipo de planta.** Los tipos que la planta tiene en su Levantamiento. Una planta con varios aparece al elegir
  cualquiera de ellos.
- **Mapa de pasos.** Por paso, en este orden: con atrasados, ⚠ y su porcentaje en rojo, aunque la compuerta esté lista;
  compuerta lista, ✓; con algún punto hecho, su porcentaje; sin avance, –.
- **Planta ilegible.** Si el Levantamiento de una copia no se puede leer, la planta se lista con ese aviso y no entra
  en las cifras.
- **Atrasado.** Punto del Checklist en ☐ con fecha compromiso anterior al corte. ☑ y N/A nunca cuentan; el día del
  corte no es atraso.
- **Sin fecha.** Punto en ☐ sin fecha compromiso.
- **Estatus.** Rojo: 3 o más atrasados, o COD a 30 días o menos (o vencido) con alguna compuerta sin lista. Ámbar, si
  no es rojo: 1 o 2 atrasados, o COD a 90 días o menos con avance menor a 70 %. Verde: lo demás. Sin fecha de COD solo
  cuentan los atrasos. Los puntos sin fecha no cambian el estatus; se avisan al lado.
- **Cifras.** Avance de una planta: hechos entre aplicables. Avance promedio: media simple de las plantas. Tickets
  abiertos, incompletos y requerimientos: con las mismas reglas que el Resumen de la planta.
- **Pantalla.** Seis cifras de resumen; estatus por planta (rojo, ámbar, verde y, dentro, más atrasos primero);
  plantas que requieren atención (rojas y ámbar, con el motivo); mapa de los 12 pasos; fechas clave e hitos de los
  30 días siguientes al corte; puntos atrasados (mayor atraso primero) y alertas; cómo se calcula.
- **Filtros.** Las cifras, las tablas y el PDF muestran solo las plantas filtradas.
- **PDF.** A4 horizontal, como las demás impresiones del Tablero, y fondo claro: resumen ejecutivo con la lectura del portafolio, las vistas de la pantalla, los criterios y una
  sección por planta con identificación, cifras, pasos, fechas clave, atrasados, siguientes puntos del paso actual,
  requerimientos por área y los de prioridad Alta por confirmar, tickets abiertos, personal, equipos y firmas. Lleva la
  fecha de corte y el número de página.

## Criterios de aceptación

Fecha de corte de los ejemplos: 2027-03-01.

- **CR-01.** Dadas tres plantas publicadas y un proyecto que no es planta, la pestaña «Plantas» muestra las tres y no
  el proyecto. Sin plantas, muestra que no hay ninguna.
- **CR-02.** Un punto en ☐ con compromiso 2027-02-28 cuenta como atrasado de 1 día; con 2027-03-01 no; en ☑ o N/A no,
  aunque la fecha haya pasado.
- **CR-03.** Con 3 atrasados la planta es roja; con 2 y sin riesgo de COD, ámbar; con 0 y sin riesgo de COD, verde.
- **CR-04.** Sin atrasos: COD el 2027-03-31 con una compuerta sin lista es rojo, y con las 12 listas y avance de 70 % o
  más es verde. COD el
  2027-05-30 con 69 % es ámbar; con 70 %, verde. Un COD ya vencido con compuertas sin lista es rojo.
- **CR-05.** Una planta verde con puntos sin fecha muestra cuántos son; el total aparece en el resumen.
- **CR-06.** El resumen muestra plantas y MW, rojo/ámbar/verde, avance promedio y compuertas, puntos atrasados,
  requerimientos Alta por confirmar y tickets abiertos, iguales a la suma de las plantas visibles.
- **CR-07.** En el mapa, un paso con la compuerta lista muestra ✓; con 27 % y sin atrasos, 27; sin avance, –; y con un
  atrasado muestra ⚠ y el porcentaje en rojo, incluso con la compuerta lista o en 0 %.
- **CR-08.** Una fecha clave dentro de los 30 días siguientes al corte se resalta y aparece en próximos hitos; una
  vacía dice «sin fecha».
- **CR-09.** Al filtrar por un gerente o un tipo de planta, las cifras, las tablas y el PDF incluyen solo las que
  cumplen. Un filtro de nivel o salud puesto en otra pestaña no quita plantas.
- **CR-10.** Al elegir una planta se abre su ficha del Tablero.
- **CR-11.** El PDF sale en A4 horizontal, sin logotipo corporativo, y tiene las vistas de conjunto y una sección por cada planta visible, con su contenido completo.
- **CR-12.** Una copia con el Levantamiento ilegible se lista con el aviso y no altera las cifras. Abrir el reporte no
  modifica ningún archivo.
- **CR-13.** Las copias publicadas por 2.0 y 2.1.0 se ven en el reporte sin volver a publicarlas.

## Puntos a clarificar

- **suposición tomada** — se publica como 2.2.0. *Base:* la 2.1.0 ya está publicada y esto agrega una función.
  *Riesgo:* solo cambia el número.
- **suposición tomada** — la fecha de corte es la que el Tablero ya permite elegir, y arranca en hoy. *Base:* así
  funcionan las demás pestañas. *Riesgo:* el reporte no reconstruye cómo estaba la planta en una fecha pasada: solo
  recalcula atrasos y días sobre los datos de hoy.
- **suposición tomada** — una planta sin MW suma 0 y se indica cuántas faltan. *Base:* evitar un total engañoso.
  *Riesgo:* ninguno sobre el estatus.
- **suposición tomada** — el PDF lista todos los requerimientos Alta por confirmar, sin recortar con «y N más».
  *Base:* no hay otro tablero por planta adonde remitir. *Riesgo:* un PDF más largo.
- **decisión diferida** — guardar cortes para ver la evolución.
