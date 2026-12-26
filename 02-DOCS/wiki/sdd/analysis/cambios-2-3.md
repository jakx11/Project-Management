---
status: decisiones tomadas, diseño pendiente de aprobación
date: 2026-12-25
base: refs/heads/claude/plantas-reporte-98965f (2.2.0, sin publicar)
---

# Análisis: cambios de la revisión (2.3.0)

Alcance: **toda la app**, incluidos los módulos anteriores a la 2.0, Excel, PDF e impresiones.
Rutas relativas a `src/` en la rama base. `ui/` = `modules/pmo/ui/`, `ep/` = `modules/energy-plants/`.

## Pedido del usuario

1. Instrucciones en tono serio y más cortas.
2. Texto de instrucciones justificado.
3. Fechas con el mismo calificativo en inicio y fin («planificado»).
4. Aviso de pendientes bajo el nombre del proyecto, más visible (rojo suave).
5. Revisar mayúsculas, ortografía, puntuación, gramática y signos de pregunta.
6. Mensajes en positivo.
7. Lista de complejidad tecnológica plegable.
8. «Próximo:» → «Próximo paso:».
9. Defecto: una figura blanca tapa el texto al agregar una tarea.
10. «Hitos se calculan con base al cronograma».
11. Cronograma (proyectos y plantas): quitar el «Agregar tarea» de arriba; «Agregar tarea» crea una tarea macro con el número siguiente; «Agregar subtarea» con numeración jerárquica hasta 10 niveles.
12. «Depende de» → «Dependencia».
13. Transferencia: numeración siempre consecutiva al borrar o agregar.
14. «Datos que vienen del proyecto» → «Datos del proyecto».
15. Borrar proyecto: «si realiza esta eliminación» → «si continúa»; el resto igual.
16. Cambiar la palabra «paquete».

## Lo que hay hoy

### Cronograma

- Existen **cuatro** tareas macro, `M-1` a `M-4` (`modules/pmo/schedule/macro.ts:6-11`); solo en proyectos nuevos con cronograma (`modules/pmo/main/service.ts:237-242`).
- «Agregar tarea» propone el mayor ID numérico + 1 (`schedule/edit.ts:11-21`): en un proyecto nuevo propone «1», no «M-5».
- No hay subtareas. Plantas usan `P<paso>-NN`; los 12 pasos se deducen del ID (`schedule/steps.ts:10-15`).
- Botones en `ui/schedule/TaskTable.tsx` (arriba `:376`, abajo `:444-447`).

Riesgos de las subtareas:

- **Doble conteo:** avance, fases, hitos y salud tratan cada fila como hoja (`schedule/compute.ts:143-243`).
- La copia publicada usa esquema estricto (`main/published-copy.ts:145-168`): la jerarquía va **en el ID**, sin campo nuevo.
- `compareIds` ordena `M-10` antes que `M-2` (`schedule/compute.ts:164-171`).
- Excel exporta por fase y luego orden (`export/schedule-xlsx.ts:176-177`); la importación empareja por ID.
- `stepOf` y `nextStepTaskId` deben aceptar `P8-04.1`.
- Tope actual de 250 tareas (`schedule/validate.ts:9`).

### Figura que tapa el texto

Causa probable (lectura de CSS, sin reproducir): el campo «Duración» se pinta encima. `renderer/pulse.css:1229-1232` deja encoger la columna y `ui/schedule/schedule.css:1046-1048` fija 180 px al campo, que desborda su celda. Reproducir antes de arreglar.

### Transferencia

- `nextId` usa contadores que nunca repiten (`modules/pmo/transfer/edit.ts:11-19`); la spec anterior (CT-15) lo pedía así y debe cambiarse.
- `transfer/delivery.ts:56-88` reconoce los puntos de plantilla **por número**: con renumeración hay que reconocerlos por texto o clave estable.
- El orden en pantalla es por grupo: la numeración debe seguir ese orden.
- Números ya exportados a Excel o actas firmadas dejan de coincidir.

### Textos

- Cerca de 2000 textos visibles, la mayoría escritos en los componentes; `catalog.json` y la plantilla Excel de planta aparte.
- `transfer/texts.ts` está fijado por prueba al boceto `progress/pmo-transferencia-cierre-boceto.md`.
- Los encabezados de Excel son **claves de importación** (`portfolio/read-workbook.ts:213-306`, `schedule-import/read-book.ts:106-142`): al renombrar, conservar el nombre anterior como alias.
- Fechas inconsistentes: «Fecha de inicio» / «Fin planificado» (`ui/GeneralFields.tsx:55-56`), «Fecha fin planificada», «Inicio plan», «Prevista», «planeado».
- «Paquete»: pestaña (`ui/transfer/view-props.ts:11`), «Avance del paquete», «Paquete de verificación», hoja de Excel, Acta.
- Unas 25 advertencias en negativo; 130 textos de más de 100 caracteres.
- Mayúsculas mezcladas en roles («Dueño del Negocio» / «Dueño del negocio»), «Eliminar Por Completo», «Comentario de estado» / «de estatus».
- No hay signos de pregunta faltantes en `.ts`/`.tsx`; falta revisar la plantilla Excel.
- Ningún CSS justifica texto hoy.
- Unas 110 de 200 archivos de prueba afirman textos.

## Valores propuestos (sin decisión especial)

- Justificar solo párrafos de instrucción; tablas, etiquetas y botones igual.
- Mayúscula inicial solo en la primera palabra y nombres propios (PULSE, PMO, CMI, Punto de Control, Acta, Levantamiento, Tablero, Checklist).
- «Inicio planificado / Fin planificado»; en el proyecto, «… del proyecto».
- «Los hitos se calculan con base en el cronograma.» («con base en» es la forma recomendada).
- Lista de complejidad abierta al entrar, con flecha para plegar; el resumen «n de 6» siempre visible.
- En cronograma no se renumera al borrar (rompería la importación); borrar una tarea borra sus subtareas, con confirmación.
- IDs existentes no cambian.

## Decisiones del usuario (2026-12-25)

- **D1 Tono:** de **usted**, en toda la app.
- **D2 Plantas:** subtareas como `P8-04.1`, `P8-04.1.1`; los 12 pasos se conservan.
- **D3 Avance y fechas** de una tarea con subtareas: **se calculan** de las subtareas; el total no cuenta doble.
- **D4 «Paquete»:** pasa a **«Verificación»** («Lista de verificación», «Avance de la verificación»).

El diseño (boceto) está pendiente de aprobación.
