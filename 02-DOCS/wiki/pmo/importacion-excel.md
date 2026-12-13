---
type: reference
title: Importar proyectos desde Excel — reglas de fusión, «vacío» por campo e identidad de elementos
description: Qué se llena, qué se agrega, qué se muestra como distinto y qué se descarta al importar un libro PULSE .xlsx a la app (crear o completar): tabla de «vacío» por campo, identidad de elementos, repetidos y sin ID, textos de motivo y aviso, casos borde y decisiones para el responsable (spec pmo-importacion, T201, puerta G1, principio 24). Los módulos empty, keys, plan, guard y reasons copian esta página.
tags: [pmo, importacion, excel, fusion, pulse]
timestamp: 2026-12-06T23:59:00Z
status: approved
---

# Importar proyectos desde Excel — reglas de fusión

**Estado:** `approved — G1 aprobada el 2026-12-06 por el responsable`. Ninguna tarea de fusión (T206, T209, T210 ni las que cuelgan de
ellas) empieza antes de que el responsable apruebe esta página por escrito (T202).

Esta página es la **fuente vinculante** de las reglas de la importación (spec
[pmo-importacion](../sdd/specs/pmo-importacion.md), plan [pmo-importacion](../sdd/plans/pmo-importacion.md) §3.2,
§4.2 y §4.3). Los módulos `empty`, `keys`, `plan`, `guard` y `reasons` de `src/modules/pmo/import/` la citan en su
cabecera. **Qué se lee** de un libro lo fija la página hermana
[formato-lectura-portafolio](formato-lectura-portafolio.md) y no cambia aquí: la importación recibe lo que devuelve
`readWorkbook` (`ProjectContent[]`) y aplica sus reglas **después**, nunca dentro del lector. Lo que **escribe** el
exportador está en [formato-excel-pulse](formato-excel-pulse.md).

**Fuentes** (leídas en el código el 2026-12-06, no de memoria): `src/modules/pmo/model.ts` (campos y tipos),
`src/modules/pmo/main/repository.ts` (casillas PC vacías: decisión `Pendiente`, conformidad `No aplica`),
`src/modules/pmo/ui/ProjectsList.tsx:456` («Nuevo proyecto» guarda `status: 'Activo'`),
`src/modules/pmo/domain/control-points.ts:56-109` (aprobadores sugeridos y sufijo « + Comité Directivo»),
`src/modules/pmo/export/sheets.ts:156` (el exportador escribe el sugerido si no hay uno capturado) y
`src/modules/pmo/ui/row-forms.ts:35-45` (`nextId`: prefijos `H`, `R`, `PR`).

## Reglas generales

- **No se pisa nada.** Solo se **llenan campos vacíos** de la app y se **agregan elementos nuevos**. Ningún valor
  guardado cambia por una importación, ni con confirmación (decisión del responsable, spec *Non-goals*).
- **Se llena solo si** el campo de la app está vacío (tabla de §1) **y** el del libro trae valor. Si los dos traen
  valor y son distintos, la línea va a «Distinto en el Excel» con los dos valores y **no se aplica**.
- **Comparación «mismo valor»:** texto recortado en los bordes (`null` y texto vacío son lo mismo); números y fechas
  ISO (`AAAA-MM-DD`) exactos. Los textos se comparan **distinguiendo mayúsculas**, salvo los IDs de elemento y el
  aprobador sugerido, que no las distinguen (§2 y §3, precisión b).
- **Lo calculado no se importa:** nivel, puntaje, salud, próximo PC, % de avance de beneficios y nivel de
  escalamiento se recalculan con `src/modules/pmo/domain/` al guardar.
- **Pesos y rangos del libro no se importan:** si difieren de los del equipo solo hay un aviso (§6). Parámetros no
  cambia.
- **Un elemento de lista nunca se llena por dentro:** se agrega entero o no se toca. Un elemento del libro cuyo ID ya
  existe en la app no cambia aunque su texto difiera, ni en los campos que la app tiene vacíos dentro de ese elemento.
- **Misma regla al crear y al completar.** Al crear, la «app» es un proyecto vacío: todo lo del libro que valida se
  llena o se agrega. Las diferencias entre modos están marcadas en cada tabla.

## 1. «Vacío» por campo

Verificado contra `model.ts`, `repository.ts` y `ProjectsList.tsx`.

| Sección | Campo(s) | Vacío en la app | Notas |
|---|---|---|---|
| Datos generales | `businessOwner`, `itBusinessPartner`, `projectManager`, `sponsor`, `location`, `phase`, `startDate`, `plannedEndDate`, `pendingDecision`, `statusComment`, `projectType` | `null` | Texto recortado; texto vacío del libro = sin valor |
| Datos generales | `approvedBudgetUsd`, `executedBudgetUsd`, `scheduleProgressPct` | `null` | **0 es un valor**, no vacío: un 0 de la app no se llena; un 0 del libro sí llena un `null` |
| Datos generales | `name` | **nunca** | Obligatorio. No se llena; si difiere, «Distinto en el Excel» |
| Datos generales | `status` | `null` solamente | **`Activo` no es vacío** (precisión d). Un `Cerrado` del libro sobre un `Activo` de la app sale como «Distinto en el Excel» |
| Clasificación | 7 calificaciones manuales: `businessImpact`, `implementationComplexity`, `dependencies`, `operationalCriticality`, `areasInvolved`, `vendorCount`, `residualRisk` | `null` (sin calificar) | Cada una por separado |
| Clasificación | 4 anclas: `cyber`, `ot`, `regulatory`, `continuity` | `null` | Cada una por separado |
| Clasificación | **grupo de complejidad tecnológica:** `techChecklist` + `techForced` + calificación `techComplexity` | vacío solo si **los tres** valen `null` / `false` / `null` | Se llena **como grupo** (los tres del libro juntos). Si la app tiene cualquiera de los tres, el grupo no se toca y, si difiere, sale «distinto» |
| Puntos de Control | por casilla PC1–PC7: `plannedDate`, `actualDate`, `approver`, `notes` | `null` | Campo a campo (precisión a). `approver` igual a un sugerido = `null` (precisión b) |
| Puntos de Control | `decision` | `Pendiente` | Es el valor de una casilla sin capturar (ver L-10) |
| Puntos de Control | `cyberOtConformity` | `No aplica` | Ídem. La conformidad `Pendiente` **sí** es un valor (ver L-10) |
| Hitos, RAID, pruebas, beneficios | elemento entero | — | Se agrega si su identidad (§2) no existe en la app; si existe, no se toca |

Un valor del libro que **es** el valor «vacío» de su campo (decisión `Pendiente`, conformidad `No aplica`, texto
vacío) no llena nada ni sale como distinto.

## 2. Identidad de elementos, repetidos y sin ID

| Sección | Identidad | Libro: identidad repetida | Libro: elemento sin ID |
|---|---|---|---|
| Hitos | `milestoneId`, recortado y sin distinguir mayúsculas (como `rowIdIssues`) | gana la **primera** fila; el resto se descarta con aviso | **crear:** recibe el siguiente ID libre `H-NN`, con aviso · **completar:** no se importa, aviso con el conteo |
| RAID | `itemId` (ídem) | ídem | ídem, prefijo `R-NN` |
| Pruebas | `testId` (ídem) | ídem | ídem, prefijo **`PR-NN`** (ver nota) |
| Beneficios | **nombre normalizado**: sin tildes, sin mayúsculas, sin signos y con espacios colapsados (precisión c) | **crear:** se conservan todos · **completar:** gana el primero, el resto aviso | no aplica; un beneficio **sin nombre** no se importa, con aviso |
| Puntos de Control | número `n` (PC1–PC7) | el lector ya deja la primera fila | no aplica |

- **Siguiente ID libre** al crear: la regla de `nextId` de la app (máximo número del prefijo entre los IDs ya
  presentes en esa sección del proyecto que se crea, más uno, con dos cifras), asignado en el orden de las filas del
  libro, sin chocar con los IDs que el libro sí trae.
- **Nota sobre el prefijo de pruebas:** el plan §4.3 dice `T-NN`, pero la app genera `PR-NN`
  (`row-forms.ts:237`). **Recomiendo `PR-NN`**, para que un elemento importado no se distinga de uno capturado a mano.
  Si el responsable lo aprueba, el plan se corrige en la misma línea.
- **Elemento de la app sin ID** (datos viejos): no se compara con nada y nunca bloquea.
- **Elemento del libro con ID que ya existe en la app:** no se toca. Si algún campo difiere, la vista previa lo lista
  en «Distinto en el Excel» como `H-01 · Nombre` con los dos valores.

## 3. Las cinco precisiones

Ya están en *Behaviour* de la spec (enmienda del 2026-12-06); aquí se fija el detalle. Mi recomendación va en cada
una.

**(a) Puntos de Control campo a campo.** Cada PC siempre existe como casilla en la app (el repositorio entrega las 7).
Se llena cada campo vacío de la casilla según §1, esté o no aprobado el PC. Una casilla sin ningún campo capturado que
el libro trae con datos sale como «Se agregará: PC3»; una casilla parcial sale como «Se llenará: PC3 · Fecha real».
*Por qué:* si la casilla se tratara como un elemento entero, un proyecto con fechas planificadas ya capturadas nunca
recibiría las aprobaciones del libro. **Recomendación: aprobar.**

**(b) Aprobador sugerido = no capturado.** Si el «Quién aprueba» de un PC del libro es igual (recortado, sin
distinguir mayúsculas) a **cualquiera** de los textos que la app puede escribir como sugeridos para ese PC, se trata
como `null`: no llena nada ni sale como distinto, al crear ni al completar. La lista sale de una función del dominio,
`suggestedApproversFor(n)` (T203), derivada de la tabla `APPROVERS` y de la regla del sufijo, para que no diverjan:

| PC | Textos tratados como no capturados |
|---|---|
| PC1 | `Patrocinador + TI` · `Patrocinador + TI; Comité informado` |
| PC2 | `Patrocinador + TI` · `Patrocinador + TI + Finanzas` |
| PC3 | `Patrocinador` · `Comité Directivo` · `Patrocinador + Comité Directivo` |
| PC4 | `Patrocinador + TI` · `Patrocinador + Arquitectura` |
| PC5 | `Operaciones + Patrocinador` · `Operaciones + Patrocinador + Comité` · `Operaciones + Patrocinador + Comité Directivo` |
| PC6 | `Patrocinador` · `Patrocinador + Dueño del Negocio` |
| PC7 | `Dueño del Negocio` · `Dueño del Negocio + Finanzas` · `Dueño del Negocio + Finanzas; Comité informado` |

Se aplica en la importación (`empty`/`keys`, usados por `planImport`), **no** en `readWorkbook`: el Tablero sigue
mostrando el texto tal cual. *Por qué:* el exportador escribe el sugerido cuando no hay uno capturado; sin esta regla,
importar un libro exportado «capturaría» textos que la persona nunca escribió. *Contra:* si alguien escribió a mano
exactamente un texto sugerido, se pierde (la app volverá a sugerir el mismo texto, así que no se ve diferencia).
**Recomendación: aprobar.**

**(c) Beneficios por nombre normalizado.** Los beneficios no tienen ID en el modelo ni en la hoja. Se identifican por
el nombre sin tildes, mayúsculas ni signos («Ahorro de energía» = «ahorro de energia.»). Al crear se conservan todos,
también los de nombre repetido; al completar gana el primero de cada nombre. *Alternativa descartada:* agregar un ID de
beneficio, que exige migración y cambiar exportación y lectura (fuera de alcance). **Recomendación: aprobar.**

**(d) `status = Activo` nunca es vacío.** «Nuevo proyecto» guarda `Activo` por defecto y no hay forma de distinguirlo
de un `Activo` elegido. Se trata como valor: nunca se pisa. Solo un `status` `null` (datos viejos) se llena.
**Recomendación: aprobar** (conservador: un dato elegido nunca se pisa; el coste es que un proyecto creado a mano y
cerrado en el libro sigue `Activo`, y la vista previa lo muestra como distinto para que la persona lo cambie a mano).

**(e) Elementos sin ID: se generan al crear, se omiten al completar.** Al crear, cada hito, RAID o prueba sin ID
recibe el siguiente libre (§2) y se importa, con aviso. Al completar no se importa (no se puede comparar con lo que
ya hay) y la vista previa avisa cuántos quedaron fuera. *Por qué:* generar IDs al completar rompería «mismo libro dos
veces = nada que importar» (EDGE-2): cada importación agregaría copias. **Recomendación: aprobar** (ver L-11).

## 4. Fusión y descarte

- **Validación:** cada sección resultante pasa por `validateSection` con `stored` (los datos viejos de la app no la
  congelan).
- **Descarte fino primero:** si el problema apunta a un campo o a un elemento **añadido por la importación**, se
  descarta **ese campo o elemento** con aviso y se revalida (máximo dos pasadas).
- **Descarte de sección:** si tras dos pasadas la sección sigue sin validar, se descarta la **sección entera** del
  proyecto, con aviso. El resto del proyecto se importa.
- **Rechazo del proyecto** (estado `invalid`): solo cuando no se puede construir `general` al crear: sin nombre, ID sin
  formato `P-###` o sin IDs libres.
- **Casos reales:** fecha fin anterior a la de inicio al llenar solo una de las dos (se descarta el campo llenado); ID
  de elemento vacío o repetido; PC repetido.
- **Borrador sin guardar:** si la persona tiene un borrador de una sección que la importación modificaría, **se
  descarta esa sección** con aviso. Así el formulario abierto no pisa lo importado ni al revés.
- Todo se calcula en la vista previa (`inspect`): lo que se muestra es lo que se guarda, y se recalcula con el estado
  actual al aplicar.

## 5. Estados de cada proyecto del libro y terminología

El «conflicto de ID» de la spec son **dos** estados del plan. En la interfaz no aparecen las palabras `exists` ni
`conflict`: se usan las etiquetas de esta tabla.

| Estado (código) | Etiqueta en la interfaz | Cuándo | Acciones (modo crear · modo completar) |
|---|---|---|---|
| `new` | **Nuevo** | ID libre: ni en la app ni en la carpeta del equipo | «Crear» · no ocurre |
| `exists` | **Ya existe en la app** | ID de un proyecto de la app (AC3) | «Completar el existente» o «Crear con ID nuevo (P-0NN)» · «Completar» |
| `conflict` | **ID ocupado en la carpeta del equipo** | ID libre en la app pero ocupado por una copia publicada en la carpeta del equipo (de otra persona, o propia que la app no tiene) (AC8) | «Crear con ID nuevo (P-0NN)» · no ocurre |
| `invalid` | **No se puede importar** | motivo en §6 | ninguna |
| `upToDate` | **Sin cambios** | existe y no hay nada que llenar ni agregar (los avisos no cuentan) | ninguna |

«Nuevo» viene marcado; «Ya existe en la app» e «ID ocupado en la carpeta del equipo» exigen elegir una acción antes de aplicar.
«Tomar el proyecto publicado por otra persona» está diferido en la spec.

## 6. Textos en español

Sin rutas técnicas ni errores crudos (principio 11). El texto del libro se muestra solo como texto (nunca HTML ni
fórmula), recortado a 200 caracteres con «…». Números con miles con punto y decimales con coma (`420.000`, `3,37`),
fechas `AAAA-MM-DD`, porcentajes con `%`. `{…}` marca un valor que se sustituye.

**Grupos de la vista previa:** «Se llenará», «Se agregará», «Distinto en el Excel» (cada línea: «En la app: {valor} ·
En el Excel: {valor}»), «Avisos». Libro sin nada que hacer: **«Nada que importar: la app ya tiene todo lo que trae
este libro.»** Si lo que quedaría por traer lo frena un borrador sin guardar (aviso de borrador), en su lugar:
**«Sin cambios que importar; hay secciones en borrador que no se tocan.»**

**Motivos de `invalid`:**

- «El ID «{id}» no tiene el formato P-### de la app.»
- «El proyecto no tiene nombre.»
- «No quedan IDs libres: la app llega hasta P-999.»

**Errores de la operación:**

| Código | Texto |
|---|---|
| `NoTeamFolder` | «Elige la carpeta del equipo o comprueba que esté accesible.» |
| `NotXlsx` | «Solo se pueden importar libros .xlsx. Los archivos .xlsm y .xls no se aceptan.» |
| `FileTooBig` | «El archivo pesa más de 10 MB, el máximo que se acepta.» |
| `Unreadable` | «No se pudo leer el libro: {motivo del lector}.» |
| `NoProjects` | «El libro no trae proyectos que se puedan importar.» |
| `TargetNotInBook` | «El libro no trae el proyecto {id}.» |
| `TargetNotInApp` | «El proyecto {id} no está en la app.» |
| `PreviewExpired` | «La vista previa caducó. Vuelve a elegir el archivo.» |
| `PreviewStale` | «Los datos cambiaron desde la vista previa. Vuelve a elegir el archivo para verla actualizada.» |
| `InvalidSelection` | «La selección no es válida. Vuelve a marcar los proyectos.» |
| `NothingToUndo` | «No hay ninguna importación que deshacer.» |
| `UndoStale` | «Ya no se puede deshacer: hubo otro cambio de datos después de importar.» |
| `CannotUnpublish` | «No se pudo retirar la copia publicada de {id} de la carpeta del equipo. No se deshizo nada; vuelve a intentarlo con la carpeta disponible.» |
| `Unexpected` | «Algo falló y no se guardó nada. Vuelve a intentarlo.» |

**Avisos (`Notice.kind`):**

| Tipo | Texto |
|---|---|
| `ids` (crear) | «{n} hitos sin ID recibieron uno nuevo ({primero} a {último}).» (ídem «elementos RAID», «pruebas») |
| `ids` (completar) | «{n} hitos del Excel no tienen ID y no se importaron: no se pueden comparar con los que ya hay.» |
| `dropped` | «{id} repetido en el libro: se usa la primera fila.» |
| `dropped` | «Beneficio «{nombre}» repetido en el libro: se usa el primero.» (solo al completar) |
| `dropped` | «Un beneficio sin nombre no se importó.» (con conteo si son varios) |
| `dropped` | «No se importó {campo o elemento}: {motivo}.» |
| `dropped` | «No se importó la sección {sección}: {motivo}.» |
| `draft` | «Tienes cambios sin guardar en {sección}; guárdalos o descártalos y vuelve a importar.» |
| `params` | «Los pesos de clasificación del libro son distintos de los del equipo. Se usan los del equipo; los Parámetros no cambian.» |
| `params` | «Los rangos de presupuesto o duración del libro son distintos de los del equipo. Se usan los del equipo; los Parámetros no cambian.» |
| `quality` | los avisos del lector, tal cual (los mismos que muestra el Tablero) |

El aviso de pesos solo sale si los pesos salieron del libro (`weightsSource: 'libro'`), nunca si el lector rellenó con
los estándar.

## 7. Casos borde

| Caso | Comportamiento |
|---|---|
| **EDGE-1** Libro sin proyectos o sin las hojas esperadas | `NoProjects`, o `Unreadable` con el motivo del lector (p. ej. «sin hoja Proyectos»). Nada cambia |
| **EDGE-2** Mismo libro dos veces | La segunda vez cada proyecto sale «Sin cambios» y la vista previa dice «Nada que importar». Se cumple porque: (e) no genera IDs al completar; los beneficios se comparan por nombre; el aprobador sugerido ya quedó `null` la primera vez y sigue tratándose como `null`; lo descartado la primera vez se vuelve a descartar con el mismo aviso. Los avisos pueden seguir saliendo sin cambiar el estado |
| **EDGE-3** Proyecto cerrado en la app | Se puede completar. `status` `Cerrado` no es vacío: nunca se reabre |
| **EDGE-4** Proyecto sin clasificar o sin fechas en el libro | Se importa; las calificaciones y fechas quedan vacías y salen los avisos `quality` del Tablero. Tras guardar, la app lo muestra «Sin clasificar» como cualquier otro |
| **EDGE-5** Base vacía o con proyectos de otros autores | Sin cambios de comportamiento: con base vacía todo sale «Nuevo» (salvo IDs ocupados en la carpeta: «ID ocupado en la carpeta del equipo»); los proyectos de otros autores solo cuentan como IDs ocupados |
| Fila del libro **sin ID de proyecto** | Límite aceptado (L-21): el lector la descarta sin aviso, igual que en el Tablero; la importación no la lista ni la cuenta. Ver §8 |
| ID con valor pero sin formato `P-###` | Llega a la vista previa como «No se puede importar» con su motivo |

## 8. Decisiones para el responsable

Cada punto trae mi recomendación y la alternativa. Aprobar la página aprueba la recomendación, salvo que el
responsable escriba otra cosa.

**L-10 — `Activo` se conserva, pero PC `Pendiente` y `No aplica` sí se llenan aunque la persona los haya elegido.**
Es una asimetría a propósito. `status` es un solo campo por proyecto y elegir `Activo` es habitual. Las casillas PC
nacen las siete con `Pendiente` / `No aplica`, y casi siempre ese valor significa «aún sin capturar». La app no
distingue en ningún caso el valor por defecto del elegido.
- *Recomendación:* **confirmar la regla del plan.** La decisión `Pendiente` significa literalmente «sin decidir», así
  que llenarla con la decisión del libro es correcto. Para la conformidad Ciber/OT, cada llenado se ve en la vista
  previa («Se llenará: PC3 · Conformidad Ciber/OT») y la importación se puede deshacer.
- *Alternativa:* tratar `cyberOtConformity = No aplica` como valor (igual que `Activo`) y llenar solo la decisión.
  Protege un «No aplica» elegido a propósito en un proyecto sin componente OT, pero ningún PC de un libro exportado
  u original recuperaría su conformidad Ciber/OT al completar.

**L-11 — Los elementos sin ID nunca llegan a un proyecto existente.** Ni en la primera importación al completar ni
en las siguientes (precisión e).
- *Recomendación:* **confirmar.** La salida para la persona es poner los IDs en el Excel y volver a importar, o
  capturarlos a mano; el aviso dice cuántos quedaron fuera.
- *Alternativa:* al completar, agregar un elemento sin ID si ningún elemento de la app tiene exactamente el mismo
  contenido. Rompe EDGE-2 en cuanto la persona edite uno de ellos (la siguiente importación lo agregaría de nuevo).
  No la recomiendo.

**L-7 — IDs altos del libro pueden agotar el espacio de IDs.** El ID propuesto para «Crear con ID nuevo» es el
máximo entre la carpeta del equipo, la app **y los IDs del libro**, más uno (plan §3.2, `nextFreeId`). Un libro con
IDs altos (p. ej. rangos por persona, P-9xx) hace saltar los números y, cerca de P-999, deja proyectos como «No se
puede importar: no quedan IDs libres».
- *Recomendación:* **aceptar y documentar.** Es la misma regla de «Nuevo proyecto» (máximo más uno); reservar los IDs
  del libro evita que un ID propuesto choque con un proyecto «Nuevo» del mismo libro. El caso de los rangos por
  persona ya está en la spec como «área no formulable».
- *Alternativa:* proponer el **primer hueco libre** en lugar del máximo más uno. Evita el agotamiento, pero puede
  reutilizar el ID de un proyecto que se borró o se reasignó y cuya copia vieja alguien aún tenga, y se aparta de la
  regla de «Nuevo proyecto».

**L-8 — Un borrador guardado sobre lo importado sobrevive al deshacer.** Los borradores no suben la revisión de
datos (plan §3.1), así que crear un borrador en una sección importada no invalida el deshacer. Al deshacer, el
borrador sigue ahí; si la persona luego lo guarda, vuelve a meter lo importado.
- *Recomendación:* **aceptar y documentar.** Es coherente con la regla «deshacer mientras no haya otro cambio de
  datos» (un borrador no es un dato guardado) y no cambia el contrato.
- *Alternativa:* que `import.undo` informe en su resultado qué secciones restauradas tienen borrador («Tienes cambios
  sin guardar en Hitos de P-014 hechos después de importar»). Más claro, pero agrega un campo al resultado y toca
  T219 y T225. No descarta el borrador en ningún caso: sería perder lo que la persona escribió.

**Límite aceptado — fila del libro sin ID de proyecto (L-21).** El lector descarta sin aviso una fila de la hoja
Proyectos sin ID (`read-workbook.ts:871-873`), igual que en el Tablero. La importación no la lista ni la cuenta:
cambiarlo movería lo que ve el Tablero y su página de formato (T126, aprobada).
- *Recomendación:* **aceptar como límite conocido.** La persona ve en la vista previa los proyectos que sí llegaron.
- *Alternativa:* un aviso de libro «{n} filas de Proyectos sin ID no se leyeron». Exige que el lector cuente esas
  filas: cambio aditivo en `readWorkbook` y en la página del formato de lectura, con su propia aprobación.

**Corrección menor al plan — prefijo de pruebas (§2).** `PR-NN` (como la app) en lugar de `T-NN`.
*Recomendación:* aprobar `PR-NN`.

## Cambios por pmo-cronograma — fusionado 2026-12-09

Fusión de §5 de [cambios-excel-proyecto-y-copia](cambios-excel-proyecto-y-copia.md) (spec [pmo-cronograma](../sdd/specs/pmo-cronograma.md), CR-31, CR-34). Con cronograma en el
proyecto, **hitos y % del libro no se importan**; sin él, entran como valores **de referencia**.

| Sección | Antes | Ahora |
|---|---|---|
| *1. «Vacío» por campo*, `scheduleProgressPct` | se llena si la app lo tiene `null` | **solo** si el proyecto no tiene cronograma; llena el % de referencia |
| *1.*, Hitos (elemento entero) | se agrega por ID | **solo** si no tiene cronograma; se agrega como hito de referencia |
| *2. Identidad*, Hitos | por `milestoneId` | igual, aplicado a los hitos de referencia y solo sin cronograma |
| *6. Avisos*, `dropped` | — | con cronograma, los textos aprobados: «No se importó la sección Hitos: el proyecto tiene cronograma.» y «No se importó % avance del cronograma: el proyecto tiene cronograma.» |
| *6. Errores*, `ScheduleBook` | un libro de cronograma daba «No es un libro PULSE: no tiene la hoja «Proyectos».» | «Este es un libro de cronograma, no de proyectos. Impórtalo desde la pestaña Cronograma del proyecto con «Importar cronograma desde Excel».» |
| *7. Casos borde*, EDGE-2 | mismo libro dos veces = nada | igual; con cronograma, los avisos salen cada vez sin cambiar el estado |
| Modo **crear** | hitos y % se importan | igual: un proyecto nuevo no tiene cronograma, así que entran como referencia |
| Columnas «Origen» y «Origen del % de avance» | — | se ignoran: todo hito o % importado es de referencia |

El cronograma **no** viaja en el libro del proyecto: viaja en el libro del cronograma
([formato-excel-cronograma](formato-excel-cronograma.md)). El deshacer es uno solo para las dos importaciones (CR-34).

## Cambios por pmo-transferencia-cierre — fusionado 2026-12-13

Fusión de §5 de [cambios-copia-y-tablero-transferencia](cambios-copia-y-tablero-transferencia.md) (spec [pmo-transferencia-cierre](../sdd/specs/pmo-transferencia-cierre.md), CT-24). La transferencia se captura en la app y **no** se importa: el libro de
transferencia (`_meta` `type` = `pmo-transferencia`, o con hoja «Entrega» y sin «Proyectos») se rechaza.

| Sección | Antes | Ahora |
|---|---|---|
| *6. Errores*, nuevo código `TransferBook` | un libro de transferencia daba «No se pudo leer el libro: No es un libro PULSE: no tiene la hoja «Proyectos».» | «Este es un libro de transferencia, no de proyectos. La transferencia se captura en la app y no se importa.» (aplica también al modo completar; no toca la base) |
| *3. Las cinco precisiones* | — | sin cambio: la importación no toca la sección `transfer` (una prueba lo fija) |

## Revisiones

- 2026-12-06 — Borrador (T201) a partir del plan §3.2, §4.2 y §4.3 y de la spec enmendada; campos verificados en el
  código. **Pendiente de aprobación del responsable (G1, T202).**
- 2026-12-06 — G1 aprobada por el responsable (T202).
- 2026-12-06 — Adición aprobada en G2 (T229): código `TargetNotInApp` («El proyecto {id} no está en la app.»), que
  añadió el bloque C para el modo completar con un proyecto que no está en la app.
- 2026-12-09 — Fusión de los cambios de la spec `pmo-cronograma` (hitos y % solo sin cronograma, `ScheduleBook`; T361,
  CR-31). Fuente aprobada: [cambios-excel-proyecto-y-copia](cambios-excel-proyecto-y-copia.md) §5.
- 2026-12-13 — Fusión de los cambios de la spec `pmo-transferencia-cierre` (rechazo del libro de transferencia, código
  `TransferBook`; T440, T446, CT-24; texto aprobado por el responsable el 2026-12-13, cierra Q-6). Fuente aprobada: [cambios-copia-y-tablero-transferencia](cambios-copia-y-tablero-transferencia.md) §5.
