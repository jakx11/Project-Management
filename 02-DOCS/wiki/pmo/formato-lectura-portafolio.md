---
type: reference
title: Formato de lectura del Tablero del portafolio (libros PULSE y copias publicadas)
description: Qué lee el Tablero, de dónde, con qué tolerancias y qué hace con lo inesperado: hojas, columnas por nombre, vocabularios, modelo unificado PortfolioProject, repetidos, errores y avisos, casos de prueba y preguntas abiertas (spec pmo-portafolio, T126, principio 24). El lector copia esta página.
tags: [pmo, portafolio, excel, lectura, pulse]
timestamp: 2026-12-05T21:00:00Z
---

# Formato de lectura del Tablero — libros PULSE y copias publicadas

El Tablero del portafolio (spec [pmo-portafolio](../sdd/specs/pmo-portafolio.md), plan
[pmo-portafolio](../sdd/plans/pmo-portafolio.md)) **lee en solo lectura** tres orígenes y los junta en un solo
modelo, `PortfolioProject`. Esta página es la fuente del **lector** (T102 a T106): qué se acepta, qué se tolera y
qué se rechaza. La página hermana [formato-excel-pulse](formato-excel-pulse.md) describe lo que **escribe** la
app; esta describe lo que **lee** el Tablero, que incluye además los libros originales de los colaboradores.

**Estado:** borrador para revisión del responsable antes de T101. Todo lo que **no sale de las fuentes** está
marcado «propuesta» o va en «Preguntas abiertas» (§13); no se decidió aquí.

**Fuentes** (extraídas, no de memoria): el libro original `PULSE_Datos_de_Proyectos_*.xlsx` (medido con exceljs),
el Tablero original `21_Tablero_Estatus_Portafolio_PULSE.html` (funciones `norm`, `readTable`, `parseWorkbook`,
`build`, `mergeLoaded`), el dominio `src/modules/pmo/domain/`, el exportador `src/modules/pmo/export/`, la copia
publicada `src/modules/pmo/main/published-copy.ts` y el lector de carpeta `src/shared/team-folder/read.ts`.
El libro original disponible es **la plantilla en blanco** (sin filas de datos): ver §13, «No verificado».

## Reglas generales

- **Solo lectura.** El Tablero abre cada archivo para leerlo; nunca lo escribe, renombra ni borra, ni deja
  temporales en la carpeta del equipo (constitución 4c).
- **Entrada no confiable** (constitución 11, 17). Nada se ejecuta: **no se evalúan fórmulas** (de una celda con
  fórmula solo se lee el resultado guardado; sin resultado guardado, la celda es vacía) y **no se ejecutan
  macros** (`.xlsm` se rechaza). Todo texto se trata como texto: uno que empiece con `=`, `+`, `-` o `@` se
  conserva tal cual y la interfaz lo muestra como texto, nunca como fórmula ni como HTML.
- **Nunca lanza.** `readWorkbook` devuelve proyectos o un motivo «no se pudo leer»; ningún fallo de un archivo
  tumba el resto del portafolio (principio 11).
- **Valor inesperado = campo vacío + aviso.** Una celda que no cumple el tipo esperado se lee como vacía (`null`)
  y suma a un aviso. **Los avisos de celdas se agrupan por hoja y columna** con el número de filas afectadas
  (como hace el original: «N hitos sin fecha válida»), no uno por celda.
- **Se lee el valor, no el formato mostrado.** Fecha = celda con valor de fecha o número de serie (§4, Fecha);
  porcentaje = número. Los formatos de número del original (`dd/mm/yyyy`, `$#,##0`, `0%`) y los de la app
  (`aaaa-mm-dd`, `#,##0.00`, `0 %`) no importan.
- **Fechas de Excel en UTC.** exceljs entrega una fecha como `Date` en UTC (verificado); se toman año, mes y día
  UTC. Una celda numérica sin formato de fecha llega como número de serie y se convierte igual (§4).

## 1. Qué lee el Tablero y de dónde

| Origen | Qué es | Dónde está | Extensión | Autor sale de | Formato (`source.format`) |
|---|---|---|---|---|---|
| Libro original | Libro de PULSE que cada colaborador mantiene: varios proyectos, 9 hojas de la herramienta más hoja «Archivo» | `<persona>/…/Herramienta de Proyectos/*.xlsx` (el escáner prioriza esa carpeta) | `.xlsx` | hoja «Archivo», celda B4 | `xlsx` |
| Libro exportado por la app | «Exportar a Excel» de `pmo-proyecto`: un proyecto, hoja oculta `_meta` | cualquier subcarpeta del equipo | `.xlsx` | hoja `_meta`, clave `author` | `xlsx` |
| Copia publicada | `pmo-proyecto/<ID>.json` que escribe «Publicar» | `<persona>/pmo-proyecto/<ID>.json` | `.json` | `meta.author` | `json` |

- **Solo `.xlsx` y `.json`.** `.xlsm` (macros) y `.xls` (formato antiguo) se rechazan y se listan en `problems`
  con su motivo; el original los aceptaba (`/\.xls[xm]$/`), el Tablero de la app **no** (constitución 4c, 17). El
  escáner omite en silencio los temporales `~$*` y las carpetas que empiezan por `.` o `_`.
- **Tope de tamaño y de filas** (constitución 4c exige tope; el original no fija número). Valores **propuesta**:

| Tope | Valor propuesto | Por qué |
|---|---|---|
| Tamaño del archivo `.xlsx` | **10 MB** (10 485 760 bytes) | La plantilla original pesa 164 KB con todas sus filas con formato; 10 MB son unas 60 veces eso. Un libro con la capacidad máxima (40 proyectos, 300 filas por hoja) cabe de sobra. Más que eso no es un libro PULSE. |
| Tamaño sin comprimir (suma de los bytes **reales** de las partes del zip) | **50 MB** | Un `.xlsx` es un zip: el tope comprimido no frena una bomba de compresión. **No se confía en el tamaño que declara el zip** (lo controla quien lo fabrica): antes de `exceljs` se descomprime cada parte en flujo, con conteo propio de bytes, y se aborta al pasar el tope sin guardar la parte (revisión adversarial H1, 2026-12-05). |
| Una hoja (`xl/worksheets/*.xml`) o `xl/sharedStrings.xml`, bytes reales | **16 MiB** cada una | 2 000 filas × 60 columnas son 120 000 celdas, a unos 50 bytes cada una son unos 6 MB; 16 MiB deja casi tres veces de margen. Sin tope por parte, 50 MB de una sola hoja agotan la memoria al cargarla. |
| Cualquier otra parte XML (`workbook`, `styles`, `_rels`, `[Content_Types]`, `docProps`, `theme`, comentarios, tablas…), bytes reales | **2 MiB** cada una | Las de un libro PULSE pesan decenas de KB; el estilo del original, unos 100 KB. |
| Partes (archivos) dentro del zip | **500** | Un libro de 50 hojas lleva unas 70. |
| Partes que se aceptan | solo OOXML conocidas (lista en `KNOWN_PARTS`) | Se **rechaza** el libro entero si trae `xl/media/*` (imágenes), `xl/embeddings/*`, `xl/vbaProject.bin`, `xl/activeX/*`, `xl/printerSettings/*` o cualquier otra parte que no sea OOXML conocida: un libro PULSE no las lleva y son el vehículo de la bomba de memoria. |
| Copia `.json` | **5 MB** (ya existe: `MAX_COPY_BYTES`) | Lo fija `src/shared/team-folder/read.ts`; una copia v1 real pesa decenas de KB. |
| Filas por hoja (`rowCount` físico, incluidas las vacías con formato) | **2 000** | La capacidad del original es 44 (Proyectos), 304 (PC, Hitos, RAID, Pruebas) y 154 (Beneficios) filas: 2 000 es unas 6,5 veces la mayor. Más filas se rechaza el archivo entero (§10). **Se aplica a todas las hojas del libro, también a las que el Tablero no lee**, contando las etiquetas `<row` mientras se descomprime, antes de cargar el libro: una hoja ajena enorme mata el proceso aunque nadie la lea. |
| Proyectos por libro | **200** | 5 veces la capacidad del original (40) e igual al techo de 200 proyectos en 5 s (principio 22, AC13). |
| Columnas leídas por hoja | **60** | La hoja más ancha tiene 22 (Clasificación de la app); el resto no se lee. |
| Hojas por libro | **50** | El original trae 13 y el exportado 10. |
| Longitud de un texto de celda | **5 000 caracteres** (se recorta y se avisa) | El texto más largo previsto es un comentario de estatus. |
| Importe | 0 a 1 000 000 000 000 | Cifras absurdas (T103) se leen como vacías con aviso. |

  Cada tope se reporta en el motivo «no se pudo leer» con su cifra (§10). **Todos son propuesta**: se confirman en
  la revisión de T126 y se miden en T113 (200 proyectos en ≤ 5 s con caché por archivo; la lectura de `.xlsx` es
  lo más lento).

## 2. Hojas

Nombre comparado **sin tildes, sin mayúsculas y sin espacios en los bordes** (`normalizeName` de
`src/modules/pmo/export/read.ts`; «Puntos de control», «PUNTOS DE CONTROL» y «Puntos de Control» son la misma
hoja). Una hoja oculta se lee igual que una visible. Las hojas que no están en la tabla se ignoran.

| Hoja | Obligatoria | Qué aporta | Si falta |
|---|---|---|---|
| Proyectos | **sí** | Datos generales: una fila por proyecto | **Rechazo** del archivo: «sin hoja Proyectos» (§10) |
| Clasificación | no | Las 8 calificaciones manuales, las 4 anclas, la lista de complejidad tecnológica y los **pesos** (fila sobre el encabezado) | Aviso: los proyectos del archivo quedan «Sin clasificar» y los pesos son los estándar |
| Puntos de Control | no | Una fila por Punto de Control de cada proyecto | Aviso: sin Puntos de Control (ver Q10) |
| Hitos | no | Hitos con fecha y estado | Aviso: sin hitos |
| RAID | no | Riesgos, incidencias, dependencias y supuestos | Aviso: sin RAID |
| Pruebas | no | Casos de prueba | Aviso: sin pruebas |
| Beneficios | no | Beneficios | Aviso: sin beneficios |
| Parámetros | no | Rangos de Presupuesto y Duración (y, en los exportados, los pesos) | Aviso: rangos estándar (Anexo A) |
| Archivo | no | Responsable y rango de IDs del **original** (posicional, §5) | Sin aviso por sí sola; si tampoco hay `_meta`, aviso de «autor no identificado» |
| `_meta` | no | Autor y fecha del **exportado** (§5) | Ídem |
| Instrucciones, Guía de calificación, Tipos de beneficio, Listas | — | Texto y listas de ayuda | Se ignoran siempre |

Una hoja opcional que **existe pero no tiene la fila de encabezado** «ID proyecto» (§3) se trata como ausente y
da el aviso «La hoja «X» no tiene la fila de encabezados; se ignora». Si es **Proyectos**, el archivo se rechaza
como «de otra cosa» (§10).

## 3. Encabezado, columnas por nombre y filas de datos

1. **Fila del encabezado:** la primera, entre las **20 primeras filas**, cuya **celda A** (primera columna)
   normalizada es «id proyecto» (`findHeaderRow`). En el original y en el exportado es la **fila 4** (filas 1 y 2
   título y subtítulo; la 3 solo la usa Clasificación para los pesos); también vale la fila 1 (libros v1 sin
   título). Más allá de la fila 20 no se busca.
2. **Columnas por nombre, nunca por posición ni por letra.** Cada encabezado se convierte en una **clave
   tolerante** y la columna se identifica por esa clave:
   - se normaliza como una hoja (sin tildes, minúsculas, sin espacios en los bordes) **y además se quitan todos
     los caracteres que no son letras ni dígitos** (igual que `norm` del original). Así «Probabilidad (1-5)»,
     «% avance del cronograma» y «PC1 – Listo para el kickoff» / «PC1 Listo para el kickoff» (con y sin raya)
     dan la misma clave sin reglas especiales;
   - las variantes de nombre listadas en las tablas de §4 se aceptan **además** de lo anterior;
   - el encabezado que está vacío no define columna; si dos columnas dan la misma clave, **gana la primera** y se
     avisa (el original dejaba ganar la última: ver §11). *Propuesta.*
   - una columna que falta: si es **calculada** o **nueva de la app** (§4, columna «Si falta») no se avisa; si es
     de las del original, aviso «La hoja «X» no tiene la columna «Y»» y todos sus valores quedan vacíos.
3. **Una fila es dato solo si trae ID de proyecto** (celda de «ID proyecto» no vacía tras recortar espacios; un
   número como 700 se lee como el texto «700»). Las filas sin ID, aunque tengan otros valores, se ignoran sin
   aviso. Se leen las filas de debajo del encabezado hasta la última (tope 2 000, §1).
4. **IDs.** La comparación de IDs entre hojas es **exacta tras recortar espacios** (igual que el original; no
   distingue entre `P-001` y `p-001`). El formato del ID no se valida en los libros (el original acepta
   cualquier texto; la copia JSON sí exige `P-NNN`).
5. **Filas hijas huérfanas.** Una fila de Clasificación, Puntos de Control, Hitos, RAID, Pruebas o Beneficios cuyo
   ID de proyecto **no existe en la hoja Proyectos del mismo archivo** se **ignora con aviso** (cuántas filas y
   hasta 6 IDs distintos, como el original).
6. **Filtros de fila por hoja** (heredados del original; la fila que no los cumple se ignora sin aviso):

   | Hoja | La fila cuenta si trae… |
   |---|---|
   | Hitos | «Hito» o «Fecha» |
   | RAID | «Descripción» o «Probabilidad (1-5)» |
   | Pruebas | «Caso de prueba» |
   | Beneficios | «Beneficio» |
   | Puntos de Control | «Punto de Control» (y se identifica su número: §4.4) |
   | Clasificación | solo el ID de proyecto |

## 4. Columnas por hoja

**Tipos esperados** (qué se acepta; todo lo demás es «valor inesperado» → vacío + aviso agrupado):

| Tipo | Se acepta | Modelo |
|---|---|---|
| Texto | texto, número o booleano (se convierte a texto); se recorta en los bordes; vacío tras recortar = `null`; más de 5 000 caracteres se recorta. Una fecha o un error en una columna de texto es inesperado | `string \| null` |
| Calificación 1–5 | entero 1 a 5 (también `3.0` y el texto «3»). `3.5`, `0`, `6` o texto no numérico son inesperados | `Rating` |
| Importe USD | número finito de 0 a 1 000 000 000 000, o texto que **tras quitar `$`, `,` y espacios** sea solo dígitos con punto decimal opcional. «1.250.000» (puntos de miles) es inesperado y **no** se interpreta como 1,25 (el original usaba `parseFloat` y sí lo hacía; ver Q15) | `number \| null` |
| Número | número finito (misma regla de texto que Importe; admite negativos) | `number \| null` |
| % avance | número o texto. Con **valor ≤ 1 se toma como fracción** (0,3 = 30 %); con **1 < valor ≤ 100 como puntos de porcentaje** (30 = 30 %), regla del original (`a > 1 ? a/100 : a`); un texto que termina en «%» es siempre puntos («0.5%» = 0,5 puntos). Fuera de 0 a 100 es inesperado. El modelo guarda **0 a 100**. El valor exacto 1 se lee como 100 % (ambiguo: Q15) | `number \| null` (0–100) |
| Fecha | (a) celda con valor de fecha; (b) número de serie entre 20 000 y 90 000 (regla del original); (c) texto `aaaa-mm-dd` (con o sin hora detrás) o `dd/mm/aaaa`, `dd-mm-aaaa`, `dd.mm.aaaa` (**día primero**, como el original). La fecha debe existir en el calendario (31/02 es inesperado) | ISO `AAAA-MM-DD` o `null` |
| Lista cerrada | un valor de la lista de §6 (comparado por clave tolerante) | enumeración |
| Lista abierta | texto; se canoniza si coincide con la lista, si no se conserva como está | `string \| null` |

Las tablas dicen en **Si falta** qué ocurre cuando la **columna** no existe: «aviso» o «silencio».

### 4.1 Proyectos

| Columna (nombre canónico) | Variantes aceptadas | Tipo | Campo del modelo | Si falta |
|---|---|---|---|---|
| ID proyecto | — (define el encabezado) | Texto | `sourceId` (y clave de unión con las demás hojas) | no hay hoja |
| Proyecto | — | Texto | `general.name` (vacío: se deja `''` y aviso, Q11) | aviso |
| Dueño del Negocio | — | Texto | `general.businessOwner` | aviso |
| Socio de Negocio de TI | — | Texto | `general.itBusinessPartner` | aviso |
| Gerente de proyecto | — | Texto | `general.projectManager` | aviso |
| Fase actual | — | Lista cerrada (fases) | `general.phase` (desconocida: `null` + aviso) | aviso |
| Estado del proyecto | — | Lista cerrada (estado del proyecto) | `general.status` (vacío: `null`, sin aviso; desconocido: `null` + aviso) | aviso |
| Inicio planificado del proyecto | — | Fecha | `general.startDate` | aviso |
| Fecha fin planificada | — | Fecha | `general.plannedEndDate` | aviso |
| Presupuesto aprobado (USD) | — | Importe USD | `general.approvedBudgetUsd` | aviso |
| Presupuesto ejecutado (USD) | — | Importe USD | `general.executedBudgetUsd` | aviso |
| % avance del cronograma | — | % avance | `general.scheduleProgressPct` | aviso |
| Decisión pendiente | — | Texto | `general.pendingDecision` | silencio |
| Comentario de estatus | — | Texto | `general.statusComment` | silencio |
| Tipo de proyecto | — | Lista abierta (tipos de proyecto, §6) | `general.projectType` (fuera de la lista: se conserva y aviso, como el original) | aviso |
| Patrocinador | — | Texto | `general.sponsor` *(solo exportado)* | silencio |
| Ubicación | — | Texto | `general.location` *(solo exportado)* | silencio |
| Nivel de gobierno | — | **se ignora** (calculado) | — se recalcula (§7) | silencio |
| Próximo Punto de Control | — | **se ignora** (calculado) | — se deriva de los PC | silencio |
| Fecha del Punto de Control | — | **se ignora** (calculado) | — | silencio |

«Nivel de gobierno» está en la **columna 17** del original y en la **18** del exportado, y «Tipo de proyecto» al
revés (18 y 17): por eso se lee por nombre. En un libro sin la hoja «Puntos de Control», el original usaba
«Próximo Punto de Control» y «Fecha del Punto de Control» de Proyectos; el modelo de la app no tiene dónde
guardarlos (Q10).

### 4.2 Clasificación

| Columna (nombre canónico) | Variantes aceptadas | Tipo | Campo del modelo | Si falta |
|---|---|---|---|---|
| ID proyecto | — | Texto | unión con Proyectos | no hay hoja |
| Impacto al negocio | — | Calificación 1–5 | `classification.factors.businessImpact` | aviso |
| Complejidad tecnológica | — | Calificación 1–5 | puntaje **efectivo** de la complejidad tecnológica; ver «Complejidad tecnológica» abajo | aviso |
| Complejidad de implementación | — | Calificación 1–5 | `classification.factors.implementationComplexity` | aviso |
| Dependencias | — | Calificación 1–5 | `classification.factors.dependencies` | aviso |
| Criticidad operacional | — | Calificación 1–5 | `classification.factors.operationalCriticality` | aviso |
| Número de áreas involucradas | — | Calificación 1–5 | `classification.factors.areasInvolved` | aviso |
| Número de proveedores | — | Calificación 1–5 | `classification.factors.vendorCount` | aviso |
| Riesgo residual general | — | Calificación 1–5 | `classification.factors.residualRisk` | aviso |
| Ciberseguridad | **Ancla: Ciberseguridad** | Calificación 1–5 | `classification.anchors.cyber` | aviso |
| Impacto OT | **Ancla: Impacto OT** | Calificación 1–5 | `classification.anchors.ot` | aviso |
| Impacto regulatorio | **Ancla: Impacto regulatorio** | Calificación 1–5 | `classification.anchors.regulatory` | aviso |
| Continuidad de negocio | **Ancla: Continuidad de negocio** | Calificación 1–5 | `classification.anchors.continuity` | aviso |
| Lista de complejidad tecnológica | — | texto de **6 caracteres 0/1** (p. ej. `010110`) | `classification.techChecklist` (cualquier otra cosa: `null`, sin aviso si está vacía; con aviso si trae texto) *(solo exportado)* | silencio |
| Presupuesto | — | **se ignora para el nivel** | el dominio lo calcula (§7); no tiene campo en el modelo (Q4) | silencio |
| Duración | — | ídem | ídem | silencio |
| Puntaje ponderado | — | **se ignora** (calculado) | — | silencio |
| Nivel por puntaje | — | **se ignora** (calculado) | — | silencio |
| Nivel por anclas | — | **se ignora** (calculado) | — | silencio |
| Nivel de gobierno final | — | **se ignora** (calculado) | — | silencio |
| Proyecto | — | **se ignora** (calculado: fórmula de búsqueda; puede traer «⚠ ID no existe») | el nombre sale de Proyectos | silencio |
| Tipo de proyecto | — | **se ignora** (en la app es copia de Proyectos) | el tipo sale de Proyectos | silencio |

- **Anclas con y sin prefijo.** El nombre de ancla se acepta como «Ancla: Ciberseguridad» (original) o
  «Ciberseguridad» (app); basta que la clave tolerante coincida con cualquiera de las dos. El original **exigía**
  el prefijo y leía las anclas por posición; el Tablero de la app las lee por nombre.
- **Diez factores y cuatro anclas.** De los 10 factores del libro, Presupuesto y Duración son calculados; las
  otras 8 y las 4 anclas son las que captura la persona y las que lee el Tablero.
- **Complejidad tecnológica.** La columna trae el puntaje efectivo (en el exportado: el manual si estaba forzado,
  si no el derivado de la lista; vacío si no se evaluó). Regla de lectura (derivada de `effectiveTechScore` y de
  la migración de `published-copy.ts`; ver Q19):
  - hay lista válida **y** el puntaje es vacío o igual a `techScoreFor(n.º de unos)` → `techChecklist` = lista,
    `techForced` = `false`;
  - hay lista válida y el puntaje es **distinto** → `techChecklist` = lista, `techForced` = `true`,
    `factors.techComplexity` = puntaje;
  - sin lista (originales) y con puntaje → `techChecklist` = `null`, `techForced` = `true`,
    `factors.techComplexity` = puntaje (es la regla con que migró la base);
  - sin lista y sin puntaje → `techChecklist` = `null`, `techForced` = `false` (sin evaluar).
- **Limitaciones conocidas de esta regla** *(Q19, resuelto el 2026-12-05; las fija `normalize.test.ts`)*: el libro no
  guarda si el valor estaba forzado, solo el puntaje efectivo. (a) Un valor forzado **igual** al que daría la lista
  se lee como no forzado: el nivel es el mismo y solo se pierde la marca. (b) Un valor forzado **vacío** con la
  lista marcada se lee con el puntaje de la lista, mientras que la copia JSON da «sin clasificar»: el libro y la
  copia pueden diferir en ese caso. Con lista que no son seis 0/1 la lista queda sin evaluar **y avisa**. El valor
  manual (`factors.techComplexity`) solo se guarda si `techForced`; si no, es `null` también en la copia JSON, para
  que los dos orígenes den el mismo modelo.
- **Pesos.** Están en la **fila inmediatamente superior al encabezado** (fila 3), **en la misma columna de cada
  uno de los 10 factores** (incluidos Presupuesto y Duración), como números entre 0 y 1 (15 % = 0,15). Se leen
  por la columna de cada factor, no por posición. Condiciones: 10 pesos presentes, finitos, y suma 1. Si falta
  la fila, algún peso, o no suman 1: **pesos estándar** (0,15 / 0,12 / 0,12 / 0,10 / 0,10 / 0,10 / 0,10 / 0,08 /
  0,08 / 0,05, orden del Anexo B: `ANNEX_A_PARAMS`) con aviso. Tolerancia de la suma: ver Q14.
  En los libros exportados también hay una tabla de pesos en Parámetros (§4.8): si la fila 3 falta o es
  inválida **y** esa tabla es válida, se usa la de Parámetros (*propuesta*; Q14).

### 4.3 Puntos de Control

Cada proyecto tiene hasta 7 filas (PC1 a PC7).

| Columna (nombre canónico) | Variantes aceptadas | Tipo | Campo del modelo | Si falta |
|---|---|---|---|---|
| ID proyecto | — | Texto | unión con Proyectos | no hay hoja |
| Punto de Control | **«PC1 – Listo para el kickoff»** (raya) y **«PC1 Listo para el kickoff»** (espacio) | Texto con número | `controlPoints[].n` (ver abajo) | aviso |
| Fecha planificada | — | Fecha | `controlPoints[].plannedDate` | aviso |
| Fecha real | — | Fecha | `controlPoints[].actualDate` | aviso |
| Decisión | — | Lista cerrada (decisiones) | `controlPoints[].decision` (vacía o desconocida: «Pendiente»; desconocida con aviso) | aviso |
| Quién aprueba | — | Texto | `controlPoints[].approver` (el exportado escribe el aprobador del Anexo C cuando no hay uno capturado: no se distingue) | silencio |
| Conformidad Ciber/OT | — | Lista cerrada (conformidad) | `controlPoints[].cyberOtConformity` (vacía: «No aplica», como el original; desconocida: «Pendiente» y aviso) | aviso |
| Condiciones u observaciones | — | Texto | `controlPoints[].notes` | silencio |
| Modo de aprobación | — | **se ignora** (calculado por nivel) | — | silencio |
| Proyecto | — | **se ignora** (calculado) | — | silencio |

- **Número de PC.** Se toma del texto de la columna «Punto de Control»: `PC` seguido de un dígito de 1 a 7 al
  principio (`/^\s*PC\s*([1-7])\b/i`), sin importar la raya ni el resto del nombre. El original ordenaba por el
  **nombre** (`localeCompare`); el Tablero de la app usa el número. Una fila sin número reconocible se ignora con
  aviso.
- **PC repetido** del mismo proyecto: gana la **primera** fila y se avisa (la copia JSON lo rechaza; *propuesta*
  para libros).
- **Una fila de PC sin captura no es un registro** *(resuelto el 2026-12-05)*: la fila con número de PC pero sin
  fecha planificada, fecha real, decisión, conformidad ni notas se ignora **sin aviso** (el exportador escribe
  siempre las siete filas de PC; sin esta regla un libro exportado daría siete registros y su copia JSON, los que
  existan). Para el dominio da lo mismo: un PC sin registro está pendiente.
- La **matriz de PC** (a cuáles aplican, modo, aprobadores, veto) y el «próximo PC» salen del dominio
  (`controlPoints`, `nextControlPoint`), no de lo guardado.

### 4.4 Hitos

| Columna (nombre canónico) | Variantes | Tipo | Campo del modelo | Si falta |
|---|---|---|---|---|
| ID proyecto | — | Texto | unión | no hay hoja |
| ID hito | — | Texto | `milestones[].milestoneId` | silencio |
| Hito | — | Texto | `milestones[].name` (`''` si falta) | aviso |
| Responsable | — | Texto | `milestones[].owner` | silencio |
| Fecha | — | Fecha | `milestones[].date` (inválida: `null`; el hito no se dibuja en el calendario) | aviso |
| Criterio de aceptación | — | Texto | `milestones[].acceptanceCriteria` | silencio |
| Estado | — | Lista cerrada (estado del hito) | `milestones[].status` (desconocido: `null` + aviso) | aviso |
| Proyecto | — | **se ignora** (calculado) | — | silencio |

### 4.5 RAID

| Columna (nombre canónico) | Variantes | Tipo | Campo del modelo | Si falta |
|---|---|---|---|---|
| ID proyecto | — | Texto | unión | no hay hoja |
| ID | — | Texto | `raid[].itemId` | silencio |
| Tipo | — | Lista cerrada (tipo RAID) | `raid[].type` (vacío o desconocido: ver Q9) | aviso |
| Descripción | — | Texto | `raid[].description` | aviso |
| Probabilidad (1-5) | «Probabilidad» | Calificación 1–5 | `raid[].probability` | aviso |
| Impacto (1-5) | «Impacto» | Calificación 1–5 | `raid[].impact` | aviso |
| Responsable | — | Texto | `raid[].owner` | silencio |
| Mitigación | — | Texto | `raid[].mitigation` | silencio |
| Disparador | — | Texto | `raid[].triggerEvent` | silencio |
| Contingencia | — | Texto | `raid[].contingency` | silencio |
| Fecha de revisión | — | Fecha | `raid[].reviewDate` | silencio |
| Estado | — | Lista cerrada (estado RAID) | `raid[].status` (desconocido: `null` + aviso; `null` cuenta como vigente) | aviso |
| Ancla afectada | — | Lista cerrada: «Ciberseguridad», «Impacto OT», «Impacto regulatorio», «Continuidad de negocio» (también con «Ancla: ») | `raid[].affectedAnchor` *(solo exportado; desconocido: `null` + aviso)* | silencio |
| Puntaje | — | **se ignora** (calculado) | — | silencio |
| Nivel de escalamiento | — | **se ignora** (calculado) | — | silencio |
| Proyecto | — | **se ignora** (calculado) | — | silencio |

### 4.6 Pruebas

| Columna (nombre canónico) | Variantes | Tipo | Campo del modelo | Si falta |
|---|---|---|---|---|
| ID proyecto | — | Texto | unión | no hay hoja |
| ID | — | Texto | `tests[].testId` | silencio |
| Caso de prueba | — | Texto | `tests[].name` | aviso |
| Resultado | — | Lista cerrada (resultado) | `tests[].result` (desconocido: `null` + aviso) | aviso |
| Severidad si falla | «Severidad» | Lista cerrada (severidad) | `tests[].severity` (desconocida: `null` + aviso) | aviso |
| Comentario | — | Texto | `tests[].comment` | silencio |
| Proyecto | — | **se ignora** (calculado) | — | silencio |

### 4.7 Beneficios

| Columna (nombre canónico) | Variantes | Tipo | Campo del modelo | Si falta |
|---|---|---|---|---|
| ID proyecto | — | Texto | unión | no hay hoja |
| Beneficio | — | Texto | `benefits[].name` | aviso |
| Tipo de beneficio | — | Lista cerrada (tipos de beneficio) | `benefits[].type` (vacío o desconocido: `null` = «Sin tipo» + aviso, como el original) | aviso |
| KPI | — | Texto | `benefits[].kpi` | silencio |
| Línea base | — | Número | `benefits[].baseline` | aviso |
| Meta | — | Número | `benefits[].target` | aviso |
| Fecha de medición | — | Fecha | `benefits[].measurementDate` | silencio |
| Valor real medido | — | Número | `benefits[].actual` | aviso |
| Estado | — | Texto (la lista de §6 es de ayuda) | `benefits[].status`, **sin validar** (el modelo lo guarda libre) | silencio |
| % avance hacia meta | — | **se ignora** (calculado) | — se recalcula (§7) | silencio |
| Proyecto | — | **se ignora** (calculado) | — | silencio |

### 4.8 Parámetros

El **original** no la lee (su Tablero no usa los rangos). El **lector de la app** sí, para recalcular Presupuesto
y Duración. Se localiza por **texto de encabezado**, no por fila ni por celda fija:

| Qué | Cómo se encuentra | Dónde está hoy |
|---|---|---|
| Rangos de Presupuesto (4 límites, USD, incluidos) | la celda cuyo texto normalizado es «hasta (usd, incluido)»; los **4 números de las 4 celdas siguientes hacia abajo** | original: `C13:C16`; exportado: `C6:C9` |
| Rangos de Duración (4 límites, meses, incluidos) | la celda «hasta (meses, incluido)»; los 4 números de abajo | original: `G13:G16`; exportado: `G6:G9` |
| Pesos de los 10 factores (solo exportado) | las filas bajo el encabezado «Factor» / «Peso», valor en la columna «Peso» (porcentaje: 0,15) | exportado: `B14:D23` |

Los límites deben ser 4 números finitos **estrictamente crecientes**; si no, se usan los **estándar** (Anexo A:
Presupuesto 50 000 / 150 000 / 500 000 / 2 000 000 USD; Duración 2 / 4 / 8 / 14 meses) con aviso. Cada tabla se
valida por separado. La fila 5 del puntaje («sin tope») y las columnas de texto «Rango que aplica» se ignoran.
El original trae además un bloque «Fuente y supuestos» (filas 3 a 10) y un cálculo por proyecto (filas 20 a 61)
que **no se leen**.

## 5. Hoja «Archivo», hoja `_meta` y copia JSON: autor y rango de IDs

El **autor** identifica de quién es cada archivo para decidir si dos lecturas del mismo ID son del mismo autor
(§9). Orden de búsqueda en un libro (*propuesta* para el orden; las dos fuentes salen de los orígenes):
`_meta` → «Archivo» → ninguno.

| Origen | De dónde sale el autor | Rango de IDs | Fecha de la lectura |
|---|---|---|---|
| Libro original | hoja «Archivo», **posicional**: columna B de la fila 4 («Responsable del archivo») | filas 5 y 6 de la columna B («ID inicial», «ID final»), números | fecha de modificación del archivo |
| Libro exportado | hoja `_meta`, la fila cuya `clave` es `author` (se busca por `clave`, no por posición) | no tiene | `_meta` clave `generatedAt` (fecha-hora ISO), si no es válida, la de modificación del archivo (*propuesta*) |
| Copia JSON | `meta.author` (texto no vacío, lo exige el esquema) | no tiene | `meta.publishedAt` (*propuesta*; Q7) |

- **«Archivo» (original):** hoja de 3 columnas («Dato», «Valor», «Nota»), título en la fila 1, encabezado en la
  fila 3. El original lee **por posición** la columna B de las filas 4, 5 y 6 (`rr[3][1]`, `rr[4][1]`,
  `rr[5][1]`); el Tablero de la app hace lo mismo (Q17). El valor se recorta; vacío = «sin dato».
- **Rango de IDs:** válido si «ID inicial» y «ID final» son **enteros**, `inicial ≥ 1` y `final ≥ inicial`; si no,
  el archivo queda **sin rango**. Con rango, un proyecto cuyo ID no termina en un número dentro del rango (se
  compara el número final del ID, `/(\d+)\s*$/`) da el aviso «ID fuera de su rango». Dos archivos con rango que
  se **traslapan** dan aviso. Estos avisos solo aplican a libros que traen «Archivo»; **no** hay «sin rango»
  para los exportados ni las copias, que nunca lo tienen (el original lo avisa solo cuando hay varios
  archivos; aquí se evita el ruido).
- **`_meta` (exportado):** hoja oculta de dos columnas, `clave` y `valor`, una fila por dato:
  `schemaVersion` (`1`), `type` (`pmo-proyecto`), `projectId`, `author`, `generatedAt`. Se leen por `clave`
  (comparada con la clave tolerante). Si `type` existe y no es `pmo-proyecto`, o `schemaVersion` existe y no es
  `1`: aviso y se lee igual (Q16). `projectId` no sustituye al ID de la hoja Proyectos; si difiere, gana la
  hoja y se avisa.
- **Sin autor.** Un libro sin «Archivo» ni `_meta` (o con el autor vacío) tiene `source.author = null`: **autor
  desconocido**. **Un autor desconocido cuenta como autor distinto de cualquier otro, incluso de otro
  desconocido** (decidido por el responsable el 2026-12-05): si su ID se repite, ambos se conservan con sufijo
  y aviso (§9). Aviso de archivo: «No se pudo identificar al responsable del archivo (sin hoja «Archivo» ni
  «_meta»).»
- **Comparación de autores.** Se comparan por su clave tolerante (sin tildes, mayúsculas ni signos). Ojo: el
  autor del original es un nombre escrito a mano («Nombre Apellido») y el de `_meta` y del JSON es el usuario de
  Windows (`nombre.apellido`); la clave tolerante los iguala solo cuando coinciden letra a letra. Si no, serán
  autores distintos (Q5).
- **Etiqueta del archivo** (`source.label`): el autor si lo hay; si no, el nombre del archivo sin extensión, sin
  número inicial `NN_` y sin el prefijo `PULSE_(Herramienta_de_)Datos…`, con los guiones bajos como espacios
  (`srcLabel` del original). Si dos archivos dan la misma etiqueta, el posterior lleva « (n)» con n = su
  posición (1-based) en el orden de archivos (como el original). *Propuesta para exportados y JSON*, que
  repetirían la etiqueta por cada proyecto (Q8).

## 6. Vocabularios aceptados

Listas **literales** de la hoja Listas del original y del exportado (`src/modules/pmo/export/format.ts`,
`LIST_COLUMNS`; las del original coinciden salvo el nombre de los PC) y de las reglas del Tablero. Un valor se
reconoce si su **clave tolerante** (§3) coincide con la de un valor de la lista; el resultado es **siempre el
texto canónico de esta tabla**. Las variantes que cubre esa regla son: mayúsculas, tildes, espacios y signos
(«EN RIESGO», «en  riesgo», «Atencion», «N/A» por «N-A», «PC1 – Listo…» por «PC1 Listo…»). **No se conocen
sinónimos** (p. ej. «Aprobado» o «Terminado») en las fuentes: lo que no coincide es **desconocido** → «sin
dato» (`null`, o el neutro que indica la columna en §4) y aviso. El original comparaba **texto exacto**.

| Lista | Valores canónicos | Se usa en | Si es desconocido |
|---|---|---|---|
| Estado del proyecto | Activo; En pausa; Cerrado | `general.status` | `null` + aviso |
| Fases | Descubrimiento; Inicio; Planificación; Ejecución; Despliegue; Cierre; Realización de Beneficios | `general.phase` | `null` + aviso |
| Punto de Control | PC1 Listo para el kickoff; PC2 Listo para iniciar la planificación; PC3 Listo para Ejecutar; PC4 Listo para Desplegar; PC5 Listo para Operar; PC6 Listo para Cerrar; PC7 Beneficios Confirmados (el original escribe «PC1 – …» con raya) | solo para el número `n` (§4.3) | fila ignorada + aviso |
| Decisión del Punto de Control | Pendiente; Aprobar; Aprobar con condiciones; En espera; No aprobar | `controlPoints[].decision` | «Pendiente» + aviso |
| Conformidad Ciber/OT | No aplica; Pendiente; Conforme; Con observaciones; Veto | `controlPoints[].cyberOtConformity` | «Pendiente» + aviso |
| Modo de aprobación | Visto bueno ágil; Reunión breve; Formal | **no se lee** (lo calcula el dominio) | — |
| Estado del hito | Saludable; Atención; En riesgo; Crítico; Completado | `milestones[].status` | `null` + aviso |
| Tipo RAID | Riesgo; Incidencia; Dependencia; Supuesto | `raid[].type` | ver Q9 |
| Estado RAID | Abierto; En mitigación; Cerrado; Materializado | `raid[].status` | `null` + aviso |
| Resultado de prueba | Pasa; No pasa; Pendiente | `tests[].result` | `null` + aviso |
| Severidad | Crítica; Alta; Media; Baja; N-A | `tests[].severity` | `null` + aviso |
| Estado del beneficio | Realizado; Parcial; No realizado; En medición | **ayuda**: `benefits[].status` es texto libre | se conserva |
| Tipo de beneficio | Reducción de ineficiencias; Incremento de margen; Ahorro de costos; Prevención de pérdidas; Cumplimiento normativo; Mejora del servicio y la experiencia; Mejor información y decisiones | `benefits[].type` | `null` («Sin tipo») + aviso |
| Tipo de proyecto | Analítica; Redes OT; Tecnología e innovación; Aplicaciones; Telecomunicaciones; Oficina de proyectos; Infraestructura; Servicios TI; Ciberseguridad; Presupuesto; Gerencia de sistemas; Otros | `general.projectType` (lista **abierta**) | se conserva el texto + aviso «fuera de la lista» |
| Ancla | Ciberseguridad; Impacto OT; Impacto regulatorio; Continuidad de negocio (con o sin «Ancla: ») | encabezados de Clasificación y `raid[].affectedAnchor` | ver §4 |
| Nivel de gobierno | Simple; Estándar; Estratégico (más «Sin clasificar» en Proyectos) | **no se lee** (calculado) | — |

**Cómo se reconoce un proyecto cerrado:** `general.status === 'Cerrado'` (tras reconocer el texto). Nada más lo
define: **ni la fase** (un proyecto en «Realización de Beneficios» no está cerrado), ni sus hitos ni el PC7. Un
estado vacío o desconocido **no** es cerrado (el original trataba el vacío como «Activo»). Los cerrados se ocultan
salvo «Incluir cerrados» (spec).

Tres vocabularios de las reglas, solo como referencia (las aplica el dominio): un hito `Completado` no cuenta
como pendiente; un riesgo `Cerrado` no es vigente; una prueba cuenta como «No pasa» de severidad `Crítica` o
`Alta` para la señal de Calidad.

## 7. Lo que se recalcula y nunca se lee guardado

El Tablero **no confía en lo guardado** en un libro: si Excel nunca recalculó, la celda puede estar vacía (la
plantilla original **no trae resultado guardado** en ninguna columna calculada: verificado). Todo lo siguiente lo
calcula `src/modules/pmo/domain/`, que es la **única fuente de reglas**; el lector no reimplementa ninguna:

| Dato | Lo calcula | Entradas que lee el lector |
|---|---|---|
| Puntaje de Presupuesto (1–5) | `classify` | presupuesto aprobado y **rangos de presupuesto** del libro (§4.8) o estándar con aviso |
| Puntaje de Duración (1–5) y meses | `classify` | fecha de inicio, fecha fin y **rangos de duración** (o estándar con aviso) |
| Puntaje de complejidad tecnológica efectivo | `effectiveTechScore` | lista, forzado y valor manual (§4.2) |
| Puntaje ponderado, nivel por puntaje, nivel por anclas, **nivel** final | `classify` | los 10 puntajes, los 4 anclas y los **pesos** |
| **Salud** (la peor de cuatro señales: Riesgos, Hitos, Calidad, Presupuesto) | `health` | RAID, hitos, pruebas, presupuesto, avance, fase y la **fecha de corte** |
| Nivel y puntaje de **riesgo** (probabilidad × impacto; ancla afectada = Alto) | `riskLevel` | probabilidad, impacto, ancla |
| **% avance de beneficios** | `benefitProgress` | línea base, meta, real |
| Matriz de Puntos de Control, modo, aprobadores y **próximo PC** | `controlPoints`, `nextControlPoint` | nivel, anclas, beneficios, filas de PC |

Solo para entender (los valores viven en el dominio, no se repiten en el lector): el nivel corta el puntaje en
**2,5 y 3,8**; el riesgo en **7 y 15**; el presupuesto señala atención y crítico con **12 y 25** puntos de
diferencia entre lo ejecutado y el avance.

- **Presupuesto y Duración.** `classify` **no acepta** esos dos puntajes como entrada: siempre los deriva de
  presupuesto aprobado, fechas y rangos. Por eso un valor guardado (o vacío) en las columnas «Presupuesto» y
  «Duración» de Clasificación **no cambia el resultado** y no necesita aviso. Si falta el presupuesto aprobado o
  alguna fecha, el proyecto queda «Sin clasificar» (como en el dominio). Que el modelo no tenga campo para esos
  dos valores está en Q4.
- **Rangos de Presupuesto y Duración:** los del libro (§4.8) o, si falta Parámetros o la tabla es inválida, los
  estándar con aviso. En la copia JSON son `paramsUsed`.
- **Pesos que no suman 1** → pesos estándar con aviso (§4.2). Los pesos del JSON vienen en **porcentaje**
  (suman 100) y se pasan al modelo como fracción (÷ 100).
- **Los `computed` de la copia JSON** (`level`, `weightedScore`, `health`, `nextControlPoint`) son informativos
  («nunca se lee de vuelta como verdad», `published-copy.ts`): el Tablero **no** los usa.
- Cualquier cálculo con fecha usa la **fecha de corte** que entra como dato; el lector no lee el reloj.

## 8. Modelo unificado `PortfolioProject` y `LoadResult`

Copia **exacta** del contrato del plan §3.1:

```text
PortfolioProject = {
  key: string,              // ID mostrado (con sufijo ·A/·B si hay repetido)
  sourceId: string,         // ID tal como viene en el archivo
  source: { file, label, author | null, updatedAt, format: 'xlsx' | 'json' },
  general, classification,  // con las 10 calificaciones y 4 anclas tal como vienen
  weights: number[10],      // los del libro, o los de la copia; si no suman 1 → estándar + aviso
  controlPoints[], milestones[], raid[], tests[], benefits[],
  warnings: string[]
}
LoadResult = { projects: PortfolioProject[], files: FileInfo[], problems: {file, reason}[], warnings: string[] }
```

El nivel, el puntaje, la salud y el riesgo **no** vienen en el modelo: se calculan con el dominio. Los tipos de
`general`, `classification`, `controlPoints`, `milestones`, `raid`, `tests` y `benefits` son los de
`src/modules/pmo/model.ts` (`GeneralData`, `ClassificationData`, `ControlPointRecord`, `MilestoneRecord`,
`RaidRecord`, `TestRecord`, `BenefitRecord`); fechas en ISO `AAAA-MM-DD`.

| Campo | Qué es |
|---|---|
| `key` | ID que se muestra y por el que se agrupa. Igual a `sourceId`, salvo repetido de autor distinto o desconocido: `sourceId·A`, `sourceId·B`… (§9) |
| `sourceId` | ID de proyecto tal como viene en el archivo (texto recortado). Nunca lleva sufijo |
| `source.file` | Identifica el archivo del que salió. **Sin ruta técnica en pantalla** (Q8: nombre de archivo o ruta relativa a la carpeta del equipo) |
| `source.label` | Etiqueta corta del archivo para filtros y la pestaña Datos (§5) |
| `source.author` | Autor (§5) o `null` si es desconocido |
| `source.updatedAt` | Fecha-hora ISO de la lectura, para decidir cuál es «la más reciente» (Q7) |
| `source.format` | `'xlsx'` o `'json'` |
| `general` | Datos generales (`GeneralData`) |
| `classification` | Las **8 calificaciones manuales** (`factors`), `techChecklist`, `techForced` y las **4 anclas** (`anchors`); Presupuesto y Duración se derivan (§7 y Q4) |
| `weights` | 10 pesos, **fracción de 0 a 1**, en el orden del Anexo B (`WEIGHTED_FACTORS`: Impacto al negocio, Presupuesto, Complejidad tecnológica, Duración, Complejidad de implementación, Dependencias, Criticidad operacional, Número de áreas involucradas, Número de proveedores, Riesgo residual general). Suman 1; si no, los estándar con aviso. El dominio los espera en % (× 100) |
| `controlPoints`, `milestones`, `raid`, `tests`, `benefits` | Las filas de cada hoja de ese proyecto (vacío si la hoja falta o el proyecto no tiene filas) |
| `warnings` | Avisos de calidad **de ese proyecto** (§10) |
| `LoadResult.files` | Un registro por archivo leído (`FileInfo`: **no está definido en el plan**; propuesta en Q3) |
| `LoadResult.problems` | Archivos que no se pudieron leer: `{ file, reason }` con el motivo en español (§10) |
| `LoadResult.warnings` | Avisos de calidad **de archivo y de la carga** (hoja que falta, rangos, repetidos…) |

### De dónde sale cada campo según el origen

| Campo | Libro original | Libro exportado por la app | Copia JSON |
|---|---|---|---|
| `sourceId` | Proyectos › «ID proyecto» | ídem | `meta.projectId` |
| `key` | = `sourceId` salvo repetido (§9) | ídem | ídem |
| `source.file` | archivo | archivo | archivo |
| `source.label` | autor o nombre del archivo (§5) | ídem | `meta.author` |
| `source.author` | «Archivo» B4, o `null` | `_meta` › `author`, o `null` | `meta.author` |
| `source.updatedAt` | fecha de modificación del archivo | `_meta` › `generatedAt` (o la del archivo) | `meta.publishedAt` |
| `source.format` | `'xlsx'` | `'xlsx'` | `'json'` |
| `general.*` (menos los dos siguientes) | Proyectos (§4.1) | Proyectos (§4.1) | `data.general` |
| `general.sponsor`, `general.location` | `null` (la hoja no los trae) | Proyectos › «Patrocinador», «Ubicación» | `data.general` |
| `classification.factors` (8) | Clasificación (§4.2) | Clasificación (§4.2) | `data.classification.factors` |
| `classification.techChecklist`, `techForced` | por la regla de §4.2 (sin lista) | por la regla de §4.2 (con lista) | `data.classification` (copias viejas sin ellos: `null` y forzado si había valor manual, `published-copy.ts`) |
| `classification.anchors` (4) | Clasificación, anclas con «Ancla: » | Clasificación, anclas sin prefijo | `data.classification.anchors` |
| `weights` | Clasificación, fila 3 sobre cada factor; si no, estándar + aviso | ídem; si falta, tabla de Parámetros; si no, estándar + aviso | `paramsUsed.weights` ÷ 100 (si no suman 1, estándar + aviso) |
| (rangos de Presupuesto y Duración) | Parámetros (§4.8) o estándar + aviso | ídem | `paramsUsed.budgetRanges`, `durationRanges` — **sin campo en el contrato** (Q2) |
| `controlPoints` | Puntos de Control (§4.3) | ídem | `data.controlPoints` |
| `milestones` | Hitos | ídem | `data.milestones` |
| `raid` | RAID (sin «Ancla afectada»: `affectedAnchor` = `null`) | RAID (con «Ancla afectada») | `data.raid` |
| `tests` | Pruebas | ídem | `data.tests` |
| `benefits` | Beneficios | ídem | `data.benefits` |
| `warnings` | los de ese proyecto (§10) | ídem | solo los de fusión; el JSON ya viene validado por esquema |

**Brecha del contrato (informar para el plan, no se edita aquí):** §3.1 no incluye (a) los **rangos** de
Presupuesto y Duración que `classify` necesita (`TeamParams.budgetRanges`/`durationRanges`), (b) el **tipo
`FileInfo`**, (c) un lugar para los puntajes guardados de Presupuesto y Duración, aunque el comentario del
contrato dice «las 10 calificaciones». Q2, Q3 y Q4.

## 9. Repetidos y mismo proyecto en dos formatos

Entrada: todos los `PortfolioProject` de todos los archivos, ya normalizados, en **orden de archivo** (orden
alfabético de la ruta, el mismo en que `readTeamFolder` ordena las copias; el más estable posible). Se agrupan
por `sourceId` (comparación exacta). Dentro de cada grupo:

1. **Mismo autor.** Dos lecturas son «del mismo autor» si ambos autores **no son `null`** y sus claves
   tolerantes (§5) son iguales. Un autor `null` **nunca** es igual a otro (ni a otro `null`).
2. **Mismo autor en dos formatos** (una copia JSON y un libro del mismo autor y mismo ID): se cuenta **una sola
   vez**, gana la **lectura más reciente** (`source.updatedAt` mayor) y **no se avisa**. En un empate gana la
   copia `json` (esquema validado). *Propuesta para el desempate.* Mismo autor y **mismo formato** (dos libros
   iguales): no está en las fuentes (Q6).
3. **Autor distinto o desconocido** (lo que queda en el grupo tras el paso 2 con más de una entrada): **todas**
   se conservan, con sufijo `·A`, `·B`, `·C`… en el **orden de archivo** de la lectura que sobrevivió, y
   `key = sourceId + '·' + letra`. El original solo sufijaba al segundo; aquí **ambos** llevan sufijo
   (decidido el 2026-12-05). *Propuesta:* pasadas las 26 letras se sigue con `·AA`, `·AB`.
4. **Aviso visible** (en `LoadResult.warnings` y en `warnings` de cada afectado), texto sugerido:
   «El ID P-001 está en «A» y en «B». Aparecen como P-001·A y P-001·B para no mezclarlos; corrígelo en el
   archivo.» (con las etiquetas de archivo). Una sola entrada = sin sufijo y sin aviso.
5. Con **tres o más** lecturas: se aplica el paso 2 primero (colapsa las del mismo autor) y el 3 sobre lo que
   queda. Ejemplo: JSON y libro de X + libro de Y con el mismo ID → X cuenta una vez (la más reciente) y, junto
   con Y, ambos reciben sufijo y aviso.
6. **Un mismo archivo no se compara consigo mismo**; un ID repetido **dentro de la misma hoja Proyectos** de un
   libro se resuelve antes (Q12): se conserva la primera fila y se avisa.

## 10. Errores y avisos

### 10.1 «No se pudo leer» (motivos)

Todo motivo va **en español, sin ruta técnica ni error crudo**, y se lista en `problems` junto al nombre del
archivo. Los textos de las **copias JSON** ya existen y se reusan tal cual (`REASONS` de
`src/shared/team-folder/read.ts`: JSON inválido, sin «meta», otro módulo, versión desconocida, datos que no
cumplen el formato, nombre distinto del ID, enlace simbólico, carpeta ilegible).

| Caso | Cómo se detecta | Texto sugerido |
|---|---|---|
| Archivo dañado | no es un zip legible o `exceljs` no lo abre (`xlsx.load` rechaza) | «El archivo está dañado y no se puede abrir como libro de Excel (.xlsx).» |
| Vacío | 0 bytes, o libro sin hojas | «El archivo está vacío.» |
| De otra cosa | contenido que no es un libro `.xlsx` aunque se llame así (no es zip ni OLE: PDF, CSV, texto…) | «El archivo no es un libro de Excel: su contenido es de otro tipo.» |
| Sin hoja Proyectos | libro válido sin hoja «Proyectos» | «No es un libro PULSE: no tiene la hoja «Proyectos».» |
| Hoja Proyectos sin encabezado | «Proyectos» sin «ID proyecto» en la celda A de las 20 primeras filas | «No es un libro PULSE: en la hoja «Proyectos» falta la fila de encabezados (la primera columna debe llamarse «ID proyecto»).» |
| Cifrado o protegido | firma OLE `D0 CF 11 E0 A1 B1 1A E1` en un archivo `.xlsx` (un `.xlsx` cifrado con contraseña es un contenedor OLE, no un zip; **no verificado con un libro real**, plan §7 riesgo 2) | «El archivo está protegido con contraseña y no se puede leer. Guárdalo sin contraseña.» |
| Demasiado grande | tamaño del archivo > 10 MB | «El archivo es demasiado grande para ser un libro PULSE (más de 10 MB).» |
| Demasiado grande al abrirlo | bytes reales descomprimidos > 50 MB en total, > 16 MiB en una hoja o `sharedStrings`, o > 2 MiB en otra parte XML (se mide al descomprimir, no se confía en el tamaño declarado) | «El libro es demasiado grande una vez abierto para ser un libro PULSE.» |
| Partes que un libro PULSE no lleva | imágenes (`xl/media`), objetos incrustados, macros, ActiveX, configuración de impresora o cualquier parte que no sea OOXML conocida | «El libro contiene elementos que un libro PULSE no lleva (imágenes, macros u otros archivos incrustados). Guárdalo sin ellos.» |
| Demasiadas partes | más de 500 archivos dentro del zip | «El libro tiene demasiadas partes internas para ser un libro PULSE (más de 500).» |
| Demasiadas filas | cualquier hoja (leída o no) con más de 2 000 filas | «Una hoja tiene demasiadas filas para ser un libro PULSE (más de 2 000).» |
| Demasiados proyectos | más de 200 filas con ID en la hoja Proyectos | «El libro trae demasiados proyectos para ser un libro PULSE (más de 200).» |
| Demasiadas hojas | más de 50 partes de hoja en el zip (se cuenta antes de abrir el libro) | «El libro tiene demasiadas hojas para ser un libro PULSE (más de 50).» |
| Extensión `.xlsm` | nombre | «Este formato (.xlsm, con macros) no se admite. Guarda el libro como .xlsx.» |
| Extensión `.xls` | nombre | «Este formato (.xls, Excel antiguo) no se admite. Guarda el libro como .xlsx.» |
| Otra extensión (solo si está en la carpeta de proyectos) | nombre | «Solo se leen libros .xlsx; la extensión «.ext» no se admite.» |
| No descargado por OneDrive | la lectura falla por un motivo distinto de permiso o tamaño (`REASONS.notDownloaded`) | «El archivo no está descargado en este equipo o no se pudo leer. Ábrelo en el Explorador para que OneDrive lo descargue.» |
| Sin permiso | `EACCES`/`EPERM` | «No hay permiso para leer el archivo.» |

**Qué no es error:** un libro con **protección de hoja o de estructura** se lee con normalidad; los archivos
temporales `~$*` y las carpetas `.`/`_` no se listan.

### 10.2 Avisos de calidad

Prefijo `[etiqueta del archivo] ` cuando hay más de un archivo (como el original). «Archivo» = va a
`LoadResult.warnings`; «Proyecto» = va también a `PortfolioProject.warnings`.

| Cuándo | Ámbito | Texto sugerido |
|---|---|---|
| Falta una hoja opcional | Archivo | «El archivo no trae la hoja «Hitos».» (una por hoja; en Puntos de Control: «…: no se muestran sus Puntos de Control.») |
| Hoja opcional sin encabezado | Archivo | «La hoja «Hitos» no tiene la fila de encabezados; se ignora.» |
| Falta una columna del original | Archivo | «La hoja «Proyectos» no tiene la columna «Tipo de proyecto».» |
| Columna repetida | Archivo | «La hoja «RAID» tiene dos columnas «Estado»; se usa la primera.» |
| Proyecto sin nombre | Proyecto | «El proyecto P-001 no tiene nombre.» |
| Sin fecha de inicio o fin | Proyecto | «El proyecto P-001 no tiene fecha de inicio o fin válida; no aparecerá en el calendario.» |
| Proyecto sin clasificar | Proyecto | «El proyecto P-001 está sin clasificar (falta …); no tiene nivel de gobierno.» (los faltantes los da `classify`) |
| Valor no reconocido de una lista | Archivo | «En la hoja «Hitos», 3 filas tienen un «Estado» desconocido; se leen como sin dato.» |
| Valor con tipo inesperado | Archivo | «En la hoja «Hitos», 2 filas tienen una «Fecha» que no se reconoce; se leen como vacías.» |
| Tipo de proyecto fuera de la lista | Proyecto | «Tipo de proyecto fuera de la lista: P-001 («texto»).» |
| Beneficio sin tipo | Proyecto | «1 beneficio sin tipo (se agrupa como Sin tipo).» |
| RAID sin probabilidad o impacto | Proyecto | «2 registros del RAID sin probabilidad o impacto (no se calcula su puntaje).» |
| Filas hijas con ID inexistente | Archivo | «3 filas de RAID con un ID de proyecto que no existe en la hoja Proyectos (se ignoran): P-009, P-010.» |
| PC sin número | Archivo | «En «Puntos de Control», 1 fila no indica a qué Punto de Control corresponde (PC1 a PC7); se ignora.» |
| PC repetido | Archivo | «El proyecto P-001 tiene el PC3 repetido; se usa la primera fila.» |
| ID repetido en Proyectos | Archivo | «IDs de proyecto repetidos en la hoja Proyectos: P-001; se usa la primera fila.» |
| Pesos inválidos | Archivo | «Los pesos de los factores no suman 100 %; se usaron los pesos estándar de la metodología.» |
| Rangos de Parámetros inválidos o ausentes | Archivo | «No se pudieron leer los rangos de Presupuesto o Duración de la hoja Parámetros; se usaron los estándar.» |
| ID fuera del rango del archivo | Archivo | «2 proyectos tienen un ID fuera de su rango P-700 a P-799: P-001, P-002.» |
| Rangos de dos archivos se traslapan | Archivo | «Los rangos de «A» (P-100 a P-199) y de «B» (P-150 a P-250) se traslapan: pueden repetirse IDs.» |
| Autor no identificado | Archivo | «No se pudo identificar al responsable del archivo (sin hoja «Archivo» ni «_meta»).» |
| `_meta` con otro tipo o versión | Archivo | «La hoja «_meta» no es de este formato (versión o tipo distintos); se leyó igual.» |
| Texto recortado | Archivo | «En la hoja «Hitos», 1 texto era demasiado largo y se recortó.» |
| ID repetido entre archivos | Archivo y Proyecto | texto de §9, paso 4 |

## 11. Diferencias conocidas: original ↔ exportado por la app (y ↔ el Tablero original)

### 11.1 Entre los dos formatos de libro

Las cuatro primeras son las de «Dudas de diseño» de [formato-excel-pulse](formato-excel-pulse.md).

| # | Original | Exportado por la app | Cómo lo tolera el lector |
|---|---|---|---|
| 1 | Proyectos: «Nivel de gobierno» columna 17, «Tipo de proyecto» columna 18 | al revés (18 y 17) | columnas por nombre (§3) |
| 2 | Anclas «Ancla: Ciberseguridad», «Ancla: Impacto OT», «Ancla: Impacto regulatorio», «Ancla: Continuidad de negocio» | sin el prefijo «Ancla: » | acepta ambas (§4.2) |
| 3 | Puntos de Control «PC1 – Listo para el kickoff» (raya) | «PC1 Listo para el kickoff» (espacio) | clave tolerante y número por `PCn` (§4.3) |
| 4 | Filas vacías con borde hasta su capacidad (40 u 300) | solo las filas con datos | irrelevante: se lee por filas con ID de proyecto |
| 5 | Fechas `dd/mm/yyyy`, importes `$#,##0`, porcentajes `0%` | `aaaa-mm-dd`, `#,##0.00`, `0 %` | se lee el valor, no el formato (§Reglas generales) |
| 6 | Columnas calculadas con **fórmula**; la plantilla no guarda su resultado | valores ya calculados por la app al exportar | las calculadas se ignoran y se recalculan (§7) |
| 7 | Sin las columnas «Patrocinador», «Ubicación», «Lista de complejidad tecnológica», «Ancla afectada» | las trae al final de su hoja | opcionales: ausentes = `null`, sin aviso |
| 8 | Hojas: Instrucciones, Parámetros, Guía de calificación, **Archivo**, siete de datos, Tipos de beneficio, Listas | Parámetros, siete de datos, Listas, `_meta` (oculta) | hojas por nombre; ignora las de texto |
| 9 | Autor, en «Archivo» B4 (posicional); varios proyectos por libro (hasta 40) | autor en `_meta`; un proyecto por libro | §5 |
| 10 | Parámetros: rangos en `C13:C16` y `G13:G16`, sin pesos | rangos en `C6:C9` y `G6:G9`, y tabla de pesos en `B14:D23` | por texto de encabezado (§4.8) |
| 11 | Pesos solo en Clasificación, fila 3 | fila 3 **y** tabla de Parámetros | fila 3 primero (§4.2) |
| 12 | Subtítulos de Clasificación y Beneficios mencionan hojas de ayuda | acortados | irrelevante (no se leen) |

### 11.2 Entre el Tablero original y el lector de la app (qué cambia al leer)

Donde el original y el dominio difieren, **manda el dominio** (plan §0: el Tablero no reimplementa reglas).

| # | Tablero original | Lector de la app |
|---|---|---|
| 1 | Anclas y factores **por posición** (`startsWith('ancla')`; 10 columnas entre la 3 y la primera ancla) | por nombre |
| 2 | Lee los puntajes guardados de Presupuesto y Duración | los deriva del presupuesto, las fechas y los rangos (§7) |
| 3 | Con las 4 anclas vacías, el nivel por anclas es «Simple» | `classify` da «Sin clasificar» por falta de ancla (Q13) |
| 4 | Puntaje ponderado sin redondear; tolerancia de la suma de pesos 0,01 | el dominio redondea a 2 decimales y exige suma 100 (Q14) |
| 5 | Riesgo por puntaje máximo; sin ancla afectada | el dominio da «Alto» a un ancla afectada |
| 6 | Estado vacío = «Activo» | `null`; no es cerrado |
| 7 | `.xlsx` y `.xlsm` | solo `.xlsx` |
| 8 | Número con `parseFloat` laxo («12abc» = 12; «1.250.000» = 1,25) | solo números completos (Q15) |
| 9 | Sufijo ·A/·B solo al **segundo** archivo con el ID; letra = posición del archivo en la lista | ambos con sufijo; letra = posición en el grupo (§9) |
| 10 | Pesos del **primer archivo** para todo el portafolio, con aviso si los otros difieren | pesos **por proyecto** (`weights`) |
| 11 | Columna repetida: gana la última | gana la primera, con aviso |
| 12 | PC ordenados por nombre (`localeCompare`) | por número `PCn` |
| 13 | Fase, estados y tipos como texto exacto, sin canonizar (salvo tipos) | canónicos por clave tolerante; desconocido = sin dato + aviso |
| 14 | Etiqueta del archivo: «Archivo» B4 o el nombre | igual, con propuesta para exportados y JSON (§5) |
| 15 | «Sin rango de IDs» avisado con varios archivos | solo para libros que traen «Archivo» |

## 12. Casos de prueba que debe cubrir el lector

Para que T101 los convierta en pruebas rojas. Los libros se generan sintéticos (`buildWorkbook`, plan T101); nunca
se copian libros reales.

**Camino feliz y formatos**

1. Libro **original** sintético (título en fila 1, encabezado en fila 4, hoja «Archivo», anclas con «Ancla: ») →
   proyectos con todos los campos, autor de «Archivo» B4 y rango de IDs.
2. Libro **exportado por la app** (usar `exportProjectToXlsx`) → mismos campos, autor de `_meta`, sin rango, con
   Patrocinador, Ubicación, lista de complejidad y ancla afectada.
3. **Equivalencia:** el mismo proyecto leído de su libro exportado, de un libro original equivalente y de su copia
   JSON da el mismo `PortfolioProject` (salvo `source`) y el mismo nivel, salud y Puntos de Control con el dominio.
4. Encabezado en la fila 1, en la fila 20 y en la 21 (no se encuentra: motivo «sin encabezado»).
5. Hojas con nombre en mayúsculas, sin tildes o con espacios en los bordes («  clasificacion », «PUNTOS DE CONTROL»).
6. Columnas en distinto orden y con columnas extra desconocidas intercaladas; «Nivel de gobierno» y «Tipo de
   proyecto» intercambiadas.
7. Anclas con «Ancla: » y sin él; PC con raya y sin raya; PC con número pero nombre distinto («PC3 listo para
   ejecutar»).

**Hojas y filas**

8. Falta **Proyectos** → rechazo «sin hoja Proyectos».
9. Falta cada hoja opcional (una a una) → proyectos leídos + aviso; sin Parámetros → rangos estándar + aviso.
10. Hoja opcional con el encabezado ausente → aviso y se ignora.
11. Fila sin ID de proyecto con datos en otras columnas → ignorada sin aviso.
12. Fila hija con ID inexistente → ignorada con aviso (cuántas y hasta 6 IDs).
13. Filas hijas que no cumplen el filtro de §3 (Hito sin nombre ni fecha, RAID sin descripción ni probabilidad…)
    → ignoradas sin aviso.
14. ID repetido dentro de Proyectos → primera fila, aviso. PC repetido → primera fila, aviso. PC sin número → ignorada.

**Tipos y valores**

15. Fechas: celda de fecha, número de serie (con y sin formato), `aaaa-mm-dd`, `dd/mm/aaaa`, `31/02/2026`
    (inesperada), número 5 (fuera de 20 000–90 000), texto libre.
16. Importes: número, `"$1,250.50"`, `"1.250.000"` (inesperado), negativo, `1e15`, texto no numérico.
17. % avance: `0.3`, `30`, `1`, `100`, `"30%"`, `"0.5%"`, `150`, `-5`.
18. Calificaciones: `3`, `"3"`, `3.0`, `3.5`, `0`, `6`, texto.
19. Texto que empieza con `=`, `+`, `-`, `@` → se conserva como texto (no se evalúa). Fórmula con resultado → se lee el
    resultado; fórmula **sin** resultado → vacío. Celda con error (`#N/A`) → vacío + aviso.
20. Texto de más de 5 000 caracteres → recortado + aviso; ID numérico (700) → «700».
21. Valores de lista: variantes de mayúsculas y tildes se reconocen («en riesgo», «ATENCION», «N/A»); un
    sinónimo («Aprobado») es desconocido → sin dato + aviso; «Cerrado» vs «cerrado ».
22. Estado vacío → `null`, no cerrado; «Cerrado» → cerrado; fase «Realización de Beneficios» no es cerrado.

**Clasificación, pesos y recálculo**

23. Libro **sin valores guardados** en las calculadas (como la plantilla) → mismo nivel que el dominio con esos
    datos; sin aviso por Presupuesto ni Duración.
24. Presupuesto y Duración guardados con un valor **distinto** del que dan los datos → el nivel es el del dominio.
25. Falta presupuesto aprobado o una fecha → «Sin clasificar» con motivo, sin error.
26. Anclas todas vacías → «Sin clasificar» (diferencia con el original, §11.2).
27. Pesos: fila 3 válida; suma ≠ 1; un peso vacío; fila 3 ausente con tabla de Parámetros válida; ambos ausentes →
    estándar + aviso.
28. Rangos: válidos (original y exportado), no crecientes, ausentes → estándar + aviso. Rango de presupuesto
    distinto del estándar cambia el puntaje de Presupuesto.
29. Complejidad tecnológica: los cuatro casos de §4.2 (lista y puntaje iguales, lista y puntaje distintos, sin lista
    con puntaje, sin lista ni puntaje); lista `01011` (5 caracteres) → `null` + aviso.
30. Matriz de PC y «próximo PC» solo del dominio: el valor guardado en «Próximo Punto de Control» no influye.

**Autor, rango y etiqueta**

31. Autor: «Archivo» B4, `_meta` `author`, ninguno (autor `null`), `_meta` y «Archivo» a la vez (gana `_meta`).
32. Rango de IDs: válido; texto, `0`, `final < inicial` → sin rango; ID fuera de rango → aviso; traslape → aviso;
    ningún aviso de «sin rango» en exportados.
33. `_meta` con `type` o `schemaVersion` distintos → aviso y se lee.

**Fusión (T106)**

34. Autor distinto, mismo ID → ·A y ·B + aviso visible.
35. Autor desconocido en ambos → ·A y ·B + aviso (desconocido = distinto de todo).
36. Mismo autor, JSON y libro → una vez, el más reciente, sin aviso; empate gana el JSON.
37. Tres archivos con el mismo ID (dos del mismo autor + uno distinto) → X una vez; X e Y con sufijo y aviso.
38. Mismo autor con formas distintas de escribirlo («Nombre Apellido» y `nombre.apellido`) → mismo autor
    (clave tolerante); «n.apellido» → autor distinto (limitación conocida, Q5).

**Errores y seguridad (T103)**

39. Archivo dañado, vacío (0 bytes), de otra cosa (texto con extensión `.xlsx`), cifrado (firma OLE), `.xlsm`,
    `.xls`, otra extensión → `problems` con el texto de §10.1 y sin ruta técnica; **el resto sigue**.
40. Demasiado grande (> 10 MB), demasiadas filas (> 2 000), más de 200 proyectos, descomprimido > 50 MB (zip hostil).
41. No descargado (lectura falla) y sin permiso (`EACCES`) → motivos distintos.
42. Libro protegido por hoja → se lee sin error.
43. `readWorkbook` **nunca lanza** con bytes aleatorios, una cabecera zip truncada y un `.xlsx` válido sin hojas.
44. **Mutación de control** (T103/T106): quitar el filtro de ID huérfano, la regla de autor desconocido o el tope de
    tamaño hace fallar al menos una prueba.
45. **Solo lectura:** el lector no abre el archivo para escribir ni crea temporales (la carpeta queda igual,
    mismas fechas y tamaños).

## 13. Preguntas abiertas y lo que no se pudo verificar

**Resolución del responsable, 2026-12-05 («Apruebo todo»):** se aprueban las propuestas por defecto de Q1 a Q18, tal
como constan en esta página, y los topes de Q1. Q19 queda para quien implemente, con la prueba de equivalencia. La
tabla conserva el texto original de cada pregunta como registro.

Para el responsable (R) o para quien implementa (I); la **propuesta** de cada fila es ahora la regla vigente.

| # | Quién | Pregunta |
|---|---|---|
| Q1 | R | ¿Se aprueban los topes (10 MB comprimido, 50 MB descomprimido, 2 000 filas por hoja, 200 proyectos por libro, 5 000 caracteres de texto)? Valen para T103 y T113. |
| Q2 | R | El contrato del plan §3.1 no lleva los **rangos de Presupuesto y Duración** que `classify` necesita (`TeamParams`); sin ellos, un libro con rangos propios se clasificaría mal. Propuesta: añadir `ranges: { budget: [n,n,n,n], duration: [n,n,n,n] }` y `rangesSource` (`'libro' \| 'copia' \| 'estándar'`). Hay que reflejarlo en el plan (T105). |
| Q3 | R | `FileInfo` no está definido. Propuesta, tomada de lo que el original guardaba por archivo (`files[]`): `{ file, label, author, updatedAt, format, projectCount, idRange: [string, string] \| null }`. |
| Q4 | R | El comentario del contrato dice «las 10 calificaciones», pero `ClassificationData` solo tiene 8 manuales y `classify` deriva Presupuesto y Duración. ¿Se quitan «las 10» del contrato o se añade un campo con los puntajes guardados (solo para mostrar o detectar discrepancias)? Hoy el lector los ignora. |
| Q5 | R | El autor del original es un nombre escrito a mano en «Archivo» y el de `_meta` y JSON es el usuario de Windows. Solo se igualan si coinciden letra a letra tras quitar signos y mayúsculas. ¿Basta (el riesgo es dos lecturas del mismo autor que se muestran como ·A/·B con aviso) o se necesita una equivalencia explícita? |
| Q6 | R | Mismo ID, mismo autor y **mismo formato** (dos libros del mismo proyecto): no está en las fuentes. Propuesta: una vez, la más reciente, **con** aviso de copia duplicada. |
| Q7 | R | `source.updatedAt`: fecha de modificación del archivo (puede cambiar al sincronizar OneDrive) o fecha interna (`generatedAt`, `publishedAt`)? Propuesta: la interna si existe; empate gana el JSON. |
| Q8 | R | `source.file` y `source.label`: ¿nombre de archivo o ruta relativa a la carpeta del equipo? Varias personas pueden tener un `P-001.json`. ¿Etiqueta de los exportados y copias = autor? Cada libro exportado repetiría la misma etiqueta. |
| Q9 | R | **RAID con «Tipo» vacío o desconocido.** El modelo exige uno de cuatro y el original no lo usa para ninguna regla; perder la fila quitaría riesgos de la salud. ¿Se conserva con un tipo por defecto (cuál) o se amplía el modelo del lector a `null`? |
| Q10 | R | **Sin hoja «Puntos de Control».** El original mostraba el próximo PC de las columnas calculadas de Proyectos; el modelo no tiene campo. Con `controlPoints: []` el dominio vería «PC1 pendiente». ¿Se deja sin próximo PC (propuesta: la interfaz muestra «sin dato» si falta la hoja) o se añade un campo? |
| Q11 | R | **Proyecto sin nombre:** `general.name = ''` y que la interfaz decida el texto; ¿o se usa el ID como nombre? |
| Q12 | R | **ID repetido dentro de la hoja Proyectos de un mismo libro:** el original avisa y mezcla las filas hijas. Propuesta: primera fila gana, aviso. |
| Q13 | R | **Anclas todas vacías:** el original da nivel por anclas «Simple»; el dominio da «Sin clasificar». Aplica el dominio (plan §0). Confirmar que los libros de los colaboradores con anclas vacías aparecerán «Sin clasificar». |
| Q14 | R | **Pesos:** el original acepta suma entre 0,99 y 1,01; el dominio exige 100 con tolerancia de redondeo de coma flotante. Propuesta: tolerancia de redondeo (1e-9); si no suman, estándar + aviso. Y si la fila 3 y la tabla de Parámetros de un exportado difieren, gana la fila 3. |
| Q15 | R | **Números escritos como texto con puntos de miles** («1.250.000») se rechazan. ¿Los colaboradores escriben así? **% avance:** el valor exactamente 1 se toma como 100 % (regla del original); ¿es correcto? |
| Q16 | R | `_meta` con `schemaVersion` o `type` distintos: propuesta leer con aviso. La copia JSON de versión desconocida sí se rechaza (existente). |
| Q17 | R | «Archivo» se lee por posición (B4:B6), como el original: si alguien inserta una fila, falla. ¿Se contrasta además con los rótulos de la columna A («Responsable del archivo», «ID inicial», «ID final»)? |
| Q18 | R | **Más de 2 000 filas:** rechazo de todo el archivo (propuesta) frente a leer las primeras 2 000 con aviso. |
| Q19 | I | La lectura de `techForced` desde un libro (§4.2) es una **deducción** de `effectiveTechScore` y de la migración de la base; confirmar con la prueba de equivalencia (caso 3). |

**Resuelto el 2026-12-05 al implementar T102 a T105** (instrucciones del responsable):

- Rechazos distintos por causa: más de 2 000 filas, más de 200 proyectos y más de 50 hojas tienen cada uno su texto
  (§10.1); el de 50 hojas es nuevo.
- `rangesSource` es `'libro'` solo si las dos tablas de Parámetros (Presupuesto y Duración) son válidas; si alguna no
  lo es, se usan **las dos** estándar, `'estándar'`, con aviso.
- RAID sin tipo o con tipo desconocido (Q9): tipo por defecto «Riesgo», con aviso («…desconocido o vacío; se leen como
  «Riesgo»»).
- Q19: se aplica la regla de §4.2; sus pérdidas conocidas están ahí.
- Fila de PC sin captura: se ignora (§4.3).
- Se añade a `readWorkbook` el dato `generatedAt` (fecha de `_meta`, ISO) para `source.updatedAt` de los exportados.
  El rango de IDs de «Archivo» se devuelve como texto con el prefijo «P-» (`['P-700', 'P-799']`), que es como lo
  muestra el aviso de §10.2.

**No se pudo verificar**

- **Un libro original con datos.** El único original disponible es la **plantilla en blanco**: ninguna fila de datos
  y ninguna columna calculada con resultado guardado. Los formatos reales de fecha, importe y avance salen del
  código del Tablero original y de las celdas de formato de la plantilla, no de datos reales. Conviene un fixture
  anonimizado (plan §7, abierta).
- **Un libro cifrado real.** La detección por firma OLE es conocimiento general del formato; el plan pide un spike
  (§7, riesgo 2).
- **El tope de bomba de compresión (corregido el 2026-12-05).** La primera versión confiaba en el tamaño que declara
  el zip; una revisión adversarial lo rompió (un zip de 1,5 MB con una imagen real de 1,5 GB y tamaño declarado 1000
  hizo que `exceljs` usara 1,7 GB). Ahora se cuentan los bytes reales al descomprimir en flujo (§1). Pendiente de
  decidir (duda del responsable): un libro **legítimo** con logos o imágenes en `xl/media` se **rechaza**; los
  exportados por la app no las llevan, los originales de los colaboradores podrían.
- **Rendimiento.** Los topes y los 200 proyectos en 5 s no se midieron; T113.
- **Libros de otras herramientas.** El libro del Cronograma tiene otras hojas (Instrucciones, Proyecto, Cronograma,
  Fechas clave, Resumen, Listas) y no comparte con este formato ninguna hoja de datos; no forma parte de esta
  página.
- **Comportamiento de exceljs medido:** una celda con formato de fecha llega como `Date` UTC; sin formato, como
  número de serie; una fórmula sin resultado guardado, como `{ formula }` (el lector la ve vacía); un error, como
  `{ error }`. Sí se verificó con un libro de prueba, no con libros reales.


## Cambios por pmo-cronograma — fusionado 2026-12-09

Fusión de §4 de [cambios-excel-proyecto-y-copia](cambios-excel-proyecto-y-copia.md) (spec [pmo-cronograma](../sdd/specs/pmo-cronograma.md), CR-14, CR-45, CR-46, CR-47). Código:
`src/modules/pmo/portfolio/` (`read-workbook.ts`, `normalize.ts`, `aggregate.ts`).

### Libro de cronograma
Un `.xlsx` que pasa los topes de seguridad (§1 y §10.1: tamaño, partes, filas, hojas, cifrado), **no** tiene hoja
«Proyectos» y tiene una hoja «Cronograma» (clave tolerante) **o** una `_meta` con `type` = `pmo-cronograma`, es un
**libro de cronograma** (heredado, el libro 25, o exportado por la app). El Tablero lo reconoce y **no** lo lee como
proyecto. Un libro con «Proyectos» y también «Cronograma» se lee como libro de portafolio. Un libro que no pasa los
topes (por ejemplo con imágenes) sigue en «no se pudo leer» (Q-5; ver R12 del progreso de la spec).

| Sección | Cambio |
|---|---|
| *1. Qué lee el Tablero* | más el **libro de cronograma**: se reconoce y no aporta proyectos |
| *2. Hojas*, «Proyectos · Si falta» | antes del rechazo se aplica el criterio de arriba; si es libro de cronograma, no hay rechazo |
| *5. `_meta`* | `pmo-proyecto` versión 1 o 2 → sin aviso; `pmo-cronograma` → libro de cronograma; otro tipo o versión → el aviso de siempre |
| *7. Lo que se recalcula* | más: **hitos y % vigentes** de una copia v2 con tareas, con la **fecha de corte del Tablero**; copia v2 sin tareas, v1 y libros: valores de referencia / captura |
| *8. `PortfolioProject`* | más `schedule` (vacío en libros y copias v1); `milestones` y `general.scheduleProgressPct` son los vigentes; `vigentesSource` `{ cutoff, milestones, progress }` lo pone `resolveVigentes` |
| *8. `FileInfo`* | más **`kind: 'proyectos' \| 'cronograma'`**; un libro de cronograma tiene `projectCount` 0 |
| *8. `ProjectContent`* | más **`scheduleDigest`**: resumen del cronograma (`null` en libros y copias v1; `digest(data.schedule)` en copias v2, aunque no tengan tareas). Viaja por la IPC; presupuesto de 1 MiB (200 proyectos, hasta ~21 hitos por proyecto; decisión 2026-12-09, sin recorte) |
| *10.1 No se pudo leer* | el motivo «No es un libro PULSE: no tiene la hoja «Proyectos»» ya no sale para un libro de cronograma |
| *10.2 Avisos* | un libro de cronograma no da avisos (ni «autor no identificado») y no suma al contador de avisos |
| *11.1 Diferencias* | más: libro exportado v2 trae «Origen» y «Origen del % de avance» al final y `_meta` versión 2 |
| *12. Casos de prueba* | más: libro 25 heredado y libro de cronograma exportado (CR-45); proyecto v2 sin aviso de `_meta`; copia v2 con y sin tareas; copia v1 (CR-47); 200 copias × 250 tareas en ≤ 5 s (CR-46) |
| *13. «Libros de otras herramientas»* | lo reemplaza este criterio |

### Pestaña Datos
Un libro de cronograma sale en la lista de **archivos leídos** (el contador «Archivos leídos» lo incluye, según el
boceto aprobado; la spec decía lo contrario y se siguió el boceto). Archivo: nombre y, debajo, «Libro de
cronograma: no se muestra en el Tablero.»; Formato «Libro de cronograma (.xlsx)»; Autor: `_meta` › `author` o «Sin
autor»; Proyectos y Rango de ID: «—» (`role="img"`, «Sin dato»).

### Hitos y % que ve el Tablero
| Origen | Hitos | % de avance |
|---|---|---|
| Copia v2 con al menos una tarea | tareas Hito = Sí; estado con la fecha de corte del Tablero | avance global |
| Copia v2 sin tareas | `milestones[]` de referencia | `scheduleProgressPct` de referencia; vacío → «no calculada: falta el cronograma» |
| Copia v1 | `milestones[]` (referencia) | `scheduleProgressPct` (referencia) |
| Libro de portafolio original / libro de proyecto v1 o v2 | hoja Hitos, como viene | columna 12, como viene |

La salud, el nivel y los Puntos de Control se calculan como hoy.

## Cambios por pmo-transferencia-cierre — fusionado 2026-12-13

Fusión de §1.4, §4 y §5 de [cambios-copia-y-tablero-transferencia](cambios-copia-y-tablero-transferencia.md) (spec [pmo-transferencia-cierre](../sdd/specs/pmo-transferencia-cierre.md), CT-18, CT-22, CT-24, CT-25). Código: `src/modules/pmo/portfolio/` (`read-workbook.ts`,
`normalize.ts`, `loader.ts`, `aggregate.ts`).

### Libro de transferencia
Un `.xlsx` que pasa los topes de seguridad (§1 y §10.1), **no** tiene hoja «Proyectos» y tiene una hoja «Entrega» **o** una
`_meta` con `type` = `pmo-transferencia`, es un **libro de transferencia** (el libro 27 que exporta la app). El Tablero lo
reconoce: ni ilegible ni libro de portafolio, 0 proyectos, sin avisos. Un libro con «Proyectos» se lee como libro de
portafolio, como hoy.

| Sección | Cambio |
|---|---|
| *1. Qué lee el Tablero* | más el **libro de transferencia**: se reconoce y no aporta proyectos |
| *5. `_meta`* | `pmo-transferencia` → libro de transferencia; otro tipo o versión → el aviso de siempre |
| *8. `FileInfo`* | `kind: 'proyectos' \| 'cronograma' \| 'transferencia'`; un libro de transferencia tiene `projectCount` 0 y no cuenta como lectura buena (no pisa la última) |
| *8. `PortfolioProject`* | más **`transferDigest`** (`TransferDigest` o `null`: libros, copias v1 y v2, v3 sin transferencia o con una ilegible) y **`transferIssue`** (motivo en español de una transferencia ilegible, o `null`). El digest se calcula al normalizar con `digest(transfer)`; no viaja la transferencia entera |
| *10.2 Avisos* | una transferencia ilegible no tumba el proyecto: se muestra con su motivo (`transferIssue`), que también se lista en la pestaña Datos; un libro de transferencia no da avisos |
| *12. Casos de prueba* | más: libro 27 exportado y sin `_meta` (CT-24); copia v3 con transferencia ilegible (CT-25); copia v2 sin transferencia; 200 copias v3 de 80 puntos, 60 pendientes y 60 contratos con cronograma de 250 tareas en ≤ 5 s (CT-20; medido ~1 s) |

### Pestaña Datos
Un libro de transferencia sale en la lista de archivos leídos con Formato «Libro de transferencia (.xlsx)», Proyectos 0 y
sin avisos. El motivo de cada transferencia ilegible se lista con los avisos de calidad y cuenta en el contador.

### Lo que el Tablero recalcula de la transferencia
Con la **fecha de corte del Tablero** (`resolveTransfer`): contratos por vencer y vencidos. Avance del paquete, críticos
pendientes, pendientes Altos y los dos veredictos vienen del digest. «Listo para firmar» = el veredicto de Transferencia
**o** el Final en «SÍ» (CT-22). La salud, el nivel y los Puntos de Control **no** cambian.

## Revisiones

- 2026-12-09 — Fusión de los cambios de la spec `pmo-cronograma` (libro de cronograma, `FileInfo.kind`, `scheduleDigest`,
  hitos y % vigentes; T361, CR-45). Fuente aprobada: [cambios-excel-proyecto-y-copia](cambios-excel-proyecto-y-copia.md) §4.
- 2026-12-13 — Fusión de los cambios de la spec `pmo-transferencia-cierre` (libro de transferencia, `FileInfo.kind`
  `transferencia`, `transferDigest` y `transferIssue`; T440, T446, CT-24, CT-25). Fuente aprobada: [cambios-copia-y-tablero-transferencia](cambios-copia-y-tablero-transferencia.md) §1.4, §4 y §5.
