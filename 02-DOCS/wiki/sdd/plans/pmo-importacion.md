---
type: plan
title: Plan — Núcleo PMO · Importar proyectos desde Excel
description: CÓMO se construye la importación de libros PULSE a la app — plan de importación puro (diff y fusión), cuatro operaciones IPC con vista previa sin escritura, aplicar atómico, deshacer en memoria, interfaz con boceto, pruebas y riesgos.
tags: [sdd, plan, pmo, importacion]
timestamp: 2026-12-06T18:00:00Z
topic: sdd
slug: pmo-importacion
status: approved
---

# Plan — Núcleo PMO · Importar proyectos desde Excel

> Spec: [pmo-importacion](../specs/pmo-importacion.md) (aprobada 2026-12-06, clarificada) · Hereda los planes
> [pmo-proyecto](pmo-proyecto.md) y [pmo-portafolio](pmo-portafolio.md) y la [constitución](../constitution.md) v2.1.0 ·
> Estado: **aprobado por el responsable el 2026-12-06 («Apruebo el plan»)** · Última actualización: 2026-12-06
> Este plan dice **cómo**. No trae código ni lista de tareas (la fase `tasks` la escribe y el responsable la aprueba
> aparte). La definición de «vacío» y las reglas de fusión viven en la página de wiki `pmo/importacion-excel.md`
> (principio 24), que se escribe y aprueba **antes** de implementar la fusión (§6).

## 0. Restricciones globales

Se heredan **todas** las de `pmo-proyecto` §0 y `pmo-portafolio` §0. Se copian **literales** abajo (§0.1 y §0.2) para
quien trabaje aislado; §0.3 trae las propias de este plan, que precisan las heredadas donde chocan.

### 0.1 Heredadas de `pmo-proyecto` §0 (copia literal)

Toda tarea las cumple aunque no las repita. El revisor las lee primero.

- **Stack:** Electron + React + TypeScript, instalador para Windows; npm con un solo `package-lock.json`
  versionado; versiones fijadas en `package.json` (constitución 1-2).
- **Datos:** SQLite local por persona, embebida; **nunca** dentro de una carpeta sincronizada (la base vive en
  la carpeta de datos de usuario de la app). Esquema versionado con migración hacia adelante probada por
  versión (3a, 8a).
- **Compartir:** cada guardado publica una copia de **solo lectura** del proyecto en la carpeta del equipo
  (OneDrive). Sin servidor, sin nube fuera de M365, sin credenciales, **sin ninguna llamada de red** (4a, 17).
- **Excel:** solo exportación en este spec; hojas y encabezados PULSE (Proyectos, Clasificación, Puntos de
  Control, Hitos, RAID, Pruebas, Beneficios, Parámetros) + hoja oculta `_meta` con versión de esquema, tipo
  `pmo-proyecto`, ID, autor y fecha (3b). Solo `.xlsx`, sin fórmulas ni macros (17).
- **Electron seguro:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; la interfaz solo
  toca disco por un `preload` con API mínima y tipada; cada argumento que llega al proceso principal se valida
  (16). CSP estricta sin orígenes remotos.
- **Copias publicadas y archivos de parámetros = entrada no confiable:** se validan contra esquema antes de
  usarse; lo inválido se lista con su motivo en español, nunca se ignora en silencio (11, 17).
- **Calidad:** ESLint + Prettier sin advertencias; TS `strict`, sin `any` sin comentario; TDD con Vitest;
  **≥ 80 % de líneas** en dominio, base, migraciones, publicación y exportación (5-7).
- **Idioma:** interfaz, mensajes, hojas, columnas, docs y commits en español; identificadores en inglés (9).
- **Módulos:** código PMO en `src/modules/pmo/`, compartido en `src/shared/`; nada de `energy-plants` (10).
- **Commits:** gitmoji + Conventional Commits en español; autoría humana, sin `Co-Authored-By` ni pie de IA
  (12, 14).
- **Accesibilidad:** WCAG 2.2 AA, todo con teclado, foco visible, estado nunca solo por color (19).
- **Borradores:** un cierre inesperado pierde como máximo el último campo editado (20).
- **Rendimiento:** la app abre en ≤ 5 s (21).
- **Formato de números y fechas en pantalla:** como el spec — miles con punto, decimales con coma
  (`420.000`, `3,37`); fechas ISO `AAAA-MM-DD` en tablas.
- **Reglas PULSE:** solo las de *Comportamiento* y Anexos A-C del spec, con los valores exactos de ahí (pesos
  15/12/12/10/10/10/10/8/8/5; cortes 2,5 y 3,8; RAID 7 y 15; presupuesto 12 y 25 puntos; meses = días ÷ 30 a
  un decimal; valor en el corte cae en el puntaje menor).
- **Diseño:** tokens y reglas de `DESIGN.md`; fuentes IBM Plex Sans y Plex Mono **dentro del instalador**.
- **Frontend anti-slop:** toda pantalla y componente sigue `anthropic-skills:anti-slop-design` en la forma
  adaptada de `02-DOCS/wiki/design/principios-de-diseno.md` §anti-slop: escala de 6 tamaños
  (12 · 14 · 15 · 18 · 22 · 26 px), diales varianza 2 · movimiento 3 · densidad 7, estados cargando / vacío /
  error / éxito en cada bloque, tablas con encabezado fijo y orden, y la **revisión de 6 preguntas** antes de
  dar una pantalla por hecha. Orden si chocan: constitución → `DESIGN.md` → principios → skill.

### 0.2 Heredadas de `pmo-portafolio` §0 (copia literal)

Se heredan **todas** las de `pmo-proyecto` §0 (stack, Electron seguro, sin red, entrada no confiable, calidad
≥ 80 %, español, módulos, commits, WCAG 2.2 AA, rendimiento ≤ 5 s, formato es-ES, anti-slop). Añadidas o
precisadas aquí:

- **Solo lectura:** el Tablero no escribe nada en la carpeta del equipo ni en la base (spec, *Qué debe respetar*).
- **Un libro es entrada no confiable:** tope de tamaño, validación de cada hoja y celda, nada se ejecuta (ni
  fórmulas ni macros), todo texto se muestra como texto. Lo ilegible se lista con su motivo en español.
- **Reglas PULSE = las del dominio.** Salud, nivel, riesgo, avance de beneficios y Puntos de Control salen de
  `src/modules/pmo/domain/`; el Tablero **no** reimplementa ninguna. Valores del original, ya iguales: cortes
  2,5 y 3,8; RAID 7 y 15; presupuesto 12 y 25 puntos; pesos 15/12/12/10/10/10/10/8/8/5.
- **Sin dependencia nueva de gráficos:** barras, dispersión, matriz 5×5, ruta de PC y calendario se dibujan con
  SVG y CSS propios (misma razón que el original; menos superficie, sin red).
- **Compatibilidad pedida el 2026-12-05:** el Tablero debe leer los libros originales de los colaboradores.

**Dos heredadas se precisan en este plan:** «Excel: solo exportación en este spec» era el alcance de `pmo-proyecto`;
esta spec añade la **importación** de `.xlsx` (principio 3b). «Solo lectura» es del **Tablero** y sigue valiendo para
él; la importación sí escribe en la base y publica, pero solo al aplicar o deshacer (nunca en la vista previa).

### 0.3 Propias de este plan

Valores exactos, para quien trabaje aislado y para quien revise:

- **Stack y versiones:** Electron + React + TypeScript `strict`, npm con un solo `package-lock.json`; Vitest para
  pruebas; `zod` 4 para validar argumentos; `exceljs` 4.4.0 y `jszip` 3.10.2 ya están en `package.json`.
  **Ninguna dependencia nueva** en este plan (principio 18); tampoco una librería de pruebas basadas en propiedades:
  la propiedad de §5 usa un generador con semilla fija escrito en la propia prueba.
- **Datos:** la base SQLite sigue en la carpeta de datos de usuario, nunca en una carpeta sincronizada (4a). **Sin
  migración de esquema** (§4): ninguna tabla ni columna nueva; el esquema se queda en su versión actual.
- **Excel solo entrada no confiable y solo `.xlsx`:** nunca `.xlsm` ni `.xls`; sin fórmulas ejecutadas ni macros; la
  lectura es **`readWorkbook`** con sus topes literales (10 MB comprimido, 50 MB descomprimido, 16 MiB por hoja,
  2 MiB por otra parte, 500 partes, 2 000 filas por hoja, 200 proyectos, 50 hojas, 5 000 caracteres por celda) y su
  lista de partes permitidas. La importación **no** redefine el formato de lectura (`pmo/formato-lectura-portafolio.md`).
- **Electron seguro:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. **El renderer nunca toca el
  disco, nunca manda una ruta de archivo ni el contenido de un libro**: el cuadro nativo y la lectura son del proceso
  principal. Cada argumento IPC se valida con `zod` estricto en el proceso principal antes de actuar (16).
- **Nada se escribe antes de aplicar:** la vista previa no escribe en la base, en la carpeta del equipo ni deja
  temporales (AC6). Cada llamada a `apply` escribe en transacciones completas: con `continueOnFailure = false`, **una
  sola** para todos los proyectos marcados; con `true`, **una por proyecto**. Un fallo nunca deja un proyecto a medias.
- **No se pisa nada:** solo se llenan campos vacíos y se agregan elementos con ID de elemento nuevo. Ningún valor
  guardado en la app cambia por una importación. Los pesos y rangos del libro **no** se importan ni modifican los
  Parámetros del equipo.
- **Lo calculado no se importa:** nivel, puntaje, salud, próximo PC, % de avance de beneficios y nivel de escalamiento
  salen de `src/modules/pmo/domain/` al leer; la importación no reimplementa reglas ni lee resultados guardados.
- **Cada guardado publica** la copia del proyecto (4b): lo importado y lo deshecho pasan por `refresh` (queda «Pendiente
  de publicar» hasta que la copia nueva se escribe). Nunca queda «Publicado» con una copia vieja.
- **Mensajes:** todo motivo en español, sin ruta técnica ni error crudo (11); el texto del libro se muestra solo como
  texto (nunca HTML ni fórmula) y se recorta a 200 caracteres en la vista previa.
- **Operaciones IPC:** de **23 a 27** (`import.inspect`, `import.apply`, `import.undo` e `import.status`, esta última
  de solo lectura; enmienda del 2026-12-06, §3.1). Cambiar el contrato toca los seis sitios de §3.5.
- **Revisión de datos:** un solo contador `dataRevision` en `createApp` (`src/main/api.ts`); **solo `handle` lo
  incrementa**; `ImportService` lo lee con `revision(): number` inyectada (§3.1). Ningún `await` dentro de `apply` ni de
  `undo`.
- **Calidad:** ESLint + Prettier sin advertencias, `tsc --noEmit` limpio, TDD (rojo → verde → refactor),
  **≥ 80 % de líneas** en `src/modules/pmo/import/`, en los métodos nuevos del repositorio y en el servicio de
  importación (principio 7: importación de Excel es lógica de dominio).
- **Gates literales de cada tarea:** `npx prettier --check src e2e` · `npx eslint src e2e --max-warnings 0` ·
  `npx tsc --noEmit -p .` · `npx vitest run` · `npm run e2e` (este último cuando la tarea toca el flujo de punta a
  punta o la interfaz). Un gate que no corrió se reporta «no corrió», nunca «pasó».
- **Idioma:** interfaz, mensajes, docs y commits en español; identificadores en inglés (9).
- **Accesibilidad:** WCAG 2.2 AA, todo con teclado, foco visible, estado nunca solo por color; sin lector de pantalla
  real verificado hasta la prueba manual.
- **Diseño:** tokens de `DESIGN.md` y la revisión anti-slop de 6 preguntas; **la interfaz no se construye sin el boceto
  aprobado por escrito** (§6).
- **Aislamiento de quien implementa:** una tarea ve solo su bloque de *Interfaces* y esta sección. **Sin commit, sin
  push, sin cambio de rama**: el commit lo hace el responsable al aprobar cada bloque. Autoría humana, sin pie de IA
  (14). Ninguna llamada de red, ni en pruebas.

## 1. Contexto y restricciones

- **Criterios que más pesan** (numerados por orden en la spec, §5): AC4 y AC5 (completar sin pisar), AC6 (vista previa
  sin escritura), AC7 y AC9 (deshacer y publicación), AC3 y AC8 (conflicto de ID), AC11 (libro hostil), AC2 y AC13
  (misma información que el original y que el Tablero).
- **Lo que ya existe y se reutiliza, sin tocar su comportamiento:** `readWorkbook` (devuelve `ProjectContent[]` ya
  normalizado, nunca lanza, con topes; solo gana el campo aditivo `weightsSource`, y **ninguna regla de importación**
  —ni la del aprobador sugerido— se aplica dentro del lector: lo que ve el Tablero y la página del formato de lectura
  no cambian); `validateSection` y `SECTION_SCHEMAS` (reglas por sección, ID de fila único y
  obligatorio); `IdService` de `main/ids.ts` (app + carpeta del equipo; gana dos piezas aditivas, §3.3); `service.refresh` (recalcula, instantánea, `Pendiente`,
  publica); `publisher.publish/unpublish`; `repo.get`, el ensamblado de proyecto con las siete secciones.
- **Lo que el código dice y la spec solo suponía** (verificado leyendo `repository.ts`, `service.ts`, `model.ts`, `ProjectsList.tsx`):
  1. «Nuevo proyecto» guarda `status: 'Activo'` por defecto; **no hay forma de distinguir** «Activo por defecto» de
     «Activo elegido». Es el único valor por defecto real de `GeneralData` (el resto nace `null`).
  2. Un Punto de Control **siempre existe** como casilla (el repositorio entrega los 7, vacíos con decisión «Pendiente»
     y conformidad «No aplica»): no es un elemento que «se agrega» sino una casilla que se llena.
  3. **Los beneficios no tienen ID de elemento** (`BenefitRecord` no lo trae; la hoja tampoco). Hitos, RAID y pruebas
     sí (`milestoneId`, `itemId`, `testId`), obligatorios y únicos al guardar (sin distinguir mayúsculas).
  4. El lector ya reduce los IDs de proyecto repetidos **dentro** de una hoja a la primera fila (con aviso) y los PC
     repetidos de un proyecto; **no** deduplica IDs de hito, RAID ni prueba.
  5. `repo.updateSection` abre su propia transacción: no se puede llamar varias veces dentro de una (hace falta un
     método de repositorio nuevo, §3.3).
- **Fuera de alcance (no crecer hacia ello):** importar pesos o rangos; sobrescribir valores; `.xlsm`/`.xls`; copias
  `.json`; sincronización continua; Cronograma, Transferencia y Cierre; historial de importaciones o varios niveles de
  deshacer; elegir campo por campo.

## 2. Arquitectura

```text
 [renderer, sin Node]                          [proceso principal]                         [disco]
  ImportScreen (vista previa, casillas,   ──IPC──▶  import.inspect ─▶ cuadro nativo ─▶ lee .xlsx ──▶ archivo elegido (solo lectura)
  detalle, resultado, Deshacer)                      │                    readWorkbook (topes)
   entradas: «Nuevo proyecto» y proyecto             ▼
                                                  ImportSession (1 ranura, en memoria: contenido del libro + revisión + token)
                                                     │
                                         planImport (puro) ◀── estado de la app (proyectos, IDs ocupados, borradores, parámetros)
                                                     │  ImportPlan → ImportPreview (DTO de texto)
                                      ──IPC──▶  import.apply(token, selecciones)
                                                     │  recalcula el plan con el estado actual → composeWrites (puro)
                                                     ▼
                                       ImportService ─▶ repo.writeImport (1 transacción) ─▶ [pulse.db]
                                                     │      │  deshacer: UndoRecord en memoria
                                                     │      └─▶ service.refresh ─▶ publisher ─▶ [carpeta del equipo]
                                      ──IPC──▶  import.undo ─▶ (retira copias de lo creado) ─▶ 1 transacción ─▶ republica lo completado
```

Componentes, todos en `src/modules/pmo/import/` salvo los marcados:

| Componente | Responsabilidad | Puro / E/S |
|---|---|---|
| `empty` | Define «vacío» por campo (tabla de §4.2), la comparación «mismo valor» (recorta texto, `null` ≡ vacío) y la regla del aprobador sugerido (§4.2) | puro |
| `keys` | Identidad de un elemento de lista: ID de hito/RAID/prueba, nombre normalizado de beneficio, número de PC | puro |
| `plan` | `planImport(libro, estado de la app, parámetros) → ImportPlan`: por proyecto, estado, llenados, agregados, distintos, avisos, descartes | puro |
| `compose` | `ImportPlan + selección → ImportWrite[]`: las secciones completas que se escribirán (o el proyecto entero si es nuevo) | puro |
| `guard` | Valida cada sección resultante con `validateSection`; descarta lo que no valida, con aviso | puro |
| `reasons` | Textos de motivo, aviso y etiquetas en español (los fija la página de wiki) | puro |
| `session` | Una ranura en memoria: token aleatorio, contenido leído, revisión de datos, caducidad | principal, sin disco |
| `service` | Orquesta `inspect`, `apply`, `undo`, `status`; arma `UndoRecord`; llama a repo, `refresh` y publicador; **lee** la revisión de datos, nunca la escribe | principal |
| `IdService.folderIds` y `nextFreeId` (en `main/ids.ts`) | IDs que ocupa la carpeta del equipo en una sola lectura; siguiente ID libre dado un conjunto de IDs ocupados o reservados (§3.3) | principal / puro |
| `dataRevision` (en `src/main/api.ts`) | Contador de cambios de datos; solo `handle` lo incrementa (§3.1) | principal |
| `repo.writeImport` / `repo.removeProject` (en `main/repository.ts`) | Escritura transaccional de varios proyectos o secciones; quitar un proyecto | principal, SQLite |
| `ImportScreen` y entradas (en `ui/`) | Vista previa, casillas, detalle, resultado, deshacer; teclado y estados | renderer |

**Decisión principal: un módulo puro de «plan de importación» entre el libro y la base, y el contenido del libro
nunca vuelve a pasar por el renderer.** `planImport` es función pura de `(ProjectContent[], estado de la app,
parámetros)`; es lo que se muestra (vista previa), lo que se recalcula al aplicar y lo que se prueba con propiedades.
El proceso principal conserva el libro ya leído (una ranura en memoria, con token) entre `inspect` y `apply`;
`apply` recibe solo `token` + qué proyecto y qué acción. *Por qué:* (a) el principio 16 y 4c: el renderer no es
confiable para llevar datos del libro de vuelta (podría alterar valores entre la vista previa y el guardado, y
así convertir la importación en una escritura arbitraria con validación débil); (b) AC4 «solo se llenan vacíos» se
cumple porque lo que se escribe sale del plan recalculado **con el estado actual** al aplicar, no de lo que la
vista previa mostró; (c) un mismo código define lo que se ve y lo que se guarda, así la vista previa no miente.
*Alternativas descartadas:* (1) que el renderer reciba el libro entero y mande de vuelta lo marcado: más simple,
pero rompe (a) y duplica la validación; (2) volver a leer el archivo en `apply`: el archivo pudo cambiar o
desaparecer entre pasos y la persona aprobó **ese** contenido; (3) escribir un borrador del plan en la base o en un
temporal: viola AC6 y 4a. *Contra:* una ranura en memoria con estado (caduca a los 15 min, se reemplaza con cada
`inspect`; no hay historial). *Mitigación:* el token se ata a la revisión de datos (§3.1); un cambio en medio
devuelve `PreviewStale` y pide rehacer la vista previa.

## 3. Interfaces y contratos

### 3.1 Operaciones IPC (4 nuevas; total 27)

Todas responden `IpcResult` con mensaje en español; el proceso principal valida los argumentos con `zod` estricto
antes de actuar. **Forma de los esquemas (convención de `ARGS` en `api.ts:172-196`: cada operación es una tupla):**

```text
'import.inspect': z.tuple([z.strictObject({ target: projectId.nullable() })])
'import.apply':   z.tuple([z.strictObject({
                    token: z.string().min(1).max(100),
                    selections: z.array(z.strictObject({ sourceId: z.string().min(1).max(50),
                                                         action: z.enum(['create', 'complete', 'newId']) })).min(1).max(200),
                    continueOnFailure: z.boolean() })])
'import.undo':    z.tuple([])
'import.status':  z.tuple([])
```

`projectId` es el esquema ya existente (`z.string().regex(PROJECT_ID_PATTERN)`). Un `sourceId` repetido dentro de
`selections` no lo atrapa `zod`: el servicio responde `InvalidSelection`. `ARGS` termina en `as Record<Operation, …>`
(`api.ts:196`), así que el compilador **no** avisa si falta una clave: la tabla `BAD` de `api.test.ts` debe tener al
menos una fila por cada operación nueva («cubre las 27 operaciones»).

```text
import.inspect(args: { target: ProjectId | null }) -> IpcResult<ImportPreview | { canceled: true }>
  - target null = «Nuevo proyecto» (se listan todos los del libro); target = P-### = «completar este proyecto»
    (se ofrece solo el del libro con el mismo ID)
  - el principal abre el cuadro nativo de archivos (filtro .xlsx, un archivo); el renderer no manda ruta
  - precondición en modo crear (target null): carpeta del equipo disponible (la regla de «Nuevo proyecto», hace falta
    para saber qué IDs ocupa); si no, NoTeamFolder. En modo completar NO se exige: el ID ya es de la app, no se
    ofrece `newId` y, sin carpeta, la copia queda «Pendiente de publicar» al aplicar y `retryPending` la termina
  - lee con readWorkbook tras comprobar extensión .xlsx (sin distinguir mayúsculas) y tamaño con stat (≤ 10 MB)
    antes de leer bytes; construye el ImportPlan; NO escribe nada (base, carpeta del equipo, temporales)
  - guarda en la ranura: contenido leído, `revision()` actual, modo, caducidad; responde con `token`
  - precondición en modo completar: el proyecto `target` existe en la app; si no, TargetNotInApp (con su ID, antes de
    abrir el cuadro). Enmienda de la ronda de corrección 1 del bloque C; el texto no está aún en la página G1
  - cancelar el cuadro = { canceled: true } (ok, sin ranura nueva); un `inspect` que falla (o se cancela) después de
    elegir el archivo **no** reemplaza la ranura anterior
  - `bookWarnings` pasan por `bookText` (sin caracteres de control, 200 caracteres): pueden citar texto del libro
  - errores: NoTeamFolder | TargetNotInApp | NotXlsx | FileTooBig | Unreadable(motivo del lector) | NoProjects
    | TargetNotInBook | Unexpected
```

```text
import.apply(args: { token: string, selections: Selection[], continueOnFailure: boolean }) -> IpcResult<ImportResult>
  Selection = { sourceId: string, action: 'create' | 'complete' | 'newId' }     (sourceId único; máx. 200)
  - precondiciones: el token existe y no caducó (si no, PreviewExpired); `slot.revision === revision()` (si no,
    PreviewStale); sourceId sin repetir (si no, InvalidSelection); cada sourceId existe en el libro de la ranura; la
    acción es una de las que el plan permitió para ese proyecto (si no, ese proyecto va a `failed` con su motivo)
  - recalcula el plan con el estado ACTUAL (una sola lectura de `ids.folderIds()` en modo crear) y escribe solo lo
    que el plan recalculado llena o agrega
  - continueOnFailure = false: UNA transacción para todos los proyectos marcados; si uno falla, se deshace todo y
    se responde con ese proyecto en `failed` y `applied` vacío (la persona decide en el resumen)
  - continueOnFailure = true (la persona ya confirmó «importar los demás»): una transacción por proyecto; los
    que fallan van a `failed`, los demás se aplican
  - tras confirmar la transacción: `service.refresh` por cada proyecto aplicado (publica o deja «Pendiente»)
  - VIDA DE LA RANURA: se borra **solo si algo se aplicó** (`applied` no vacío). Si `applied` queda vacío (nada se
    escribió), la ranura sobrevive intacta y la revisión de datos no cambia (§ «Revisión de datos»), así que
    «Importar los demás» es una **segunda llamada con el mismo `token`** y `continueOnFailure = true`. Tras un
    `apply` que aplicó algo, otro `apply` con ese token da PreviewExpired (hay que volver a elegir el archivo)
  - postcondición: si algo se aplicó, queda un UndoRecord (reemplaza al anterior) con
    `revisionAfter = revision() + 1` (ver abajo; `revision()` es la leída al empezar `apply`, que es síncrono) y
    `undoAvailable = true`. El UndoRecord se registra y la ranura se borra **inmediatamente tras el commit**, antes de
    publicar y armar el resultado: un fallo después del commit no pierde el deshacer (el resultado sale igual, con
    «Pendiente de publicar» en lo que no se pudo publicar)
  - ImportResult = { applied: { sourceId, id, kind: 'created'|'completed', filled: n, added: n,
                      publication: 'Publicado'|'Pendiente de publicar' }[],
                     failed: { sourceId, reason }[], notApplied: string[], undoAvailable: boolean }
    `notApplied` (aditivo, ronda de corrección 1 del bloque C): con `continueOnFailure = false` y algún fallo, los
    `sourceId` válidos que no se escribieron porque el lote no se escribió (orden de la selección); vacío en otro caso.
    Texto del resumen: `notAppliedSummary(n)` de `reasons.ts`. `failed` sale en el orden de la selección
  - errores de la operación: PreviewExpired | PreviewStale | InvalidSelection | NoTeamFolder | Unexpected
```

```text
import.undo() -> IpcResult<{ restored: ProjectId[], removed: ProjectId[], pending: ProjectId[] }>
  - precondición: hay UndoRecord (si no, NothingToUndo) y `record.revisionAfter === revision()` (ningún otro cambio
    de proyectos, creación, reasignación ni recuperación desde entonces); si no, UndoStale y el UndoRecord se borra
  - orden: (1) lo creado: marca «Pendiente», retira su copia publicada (si nunca se publicó, se omite); si una copia
    no se puede retirar, se aborta TODO el deshacer sin cambios y se republica lo ya retirado (CannotUnpublish);
    (2) una transacción restaura las secciones previas de lo completado y quita lo creado; (3) `refresh` de lo
    restaurado (republica)
  - postcondición: el UndoRecord se borra; la copia publicada de cada proyecto restaurado coincide con su estado
  - con CannotUnpublish (nada cambió) el UndoRecord se conserva y la persona puede reintentar. Al revertir, lo ya
    marcado «Pendiente» se vuelve a publicar con `refresh`: un creado que nunca se había publicado (por ejemplo, sin
    carpeta al importar) puede quedar publicado por esa vuelta atrás. Es inofensivo: la copia coincide con la base y
    el estado es el que `retryPending` habría dejado
  - `pending` = proyectos restaurados cuya copia quedó «Pendiente de publicar» por falta de carpeta
```

```text
import.status() -> IpcResult<{ undo: { created: ProjectId[], completed: ProjectId[] } | null }>
  - solo lectura (enmienda del 2026-12-06, decisión del responsable sobre deshacer): `undo` no es null si hay
    UndoRecord y `record.revisionAfter === revision()`; si no, null. Nunca escribe ni sube la revisión
  - la interfaz la llama al entrar (o volver) a la pantalla de importación para decidir si ofrece «Deshacer
    importación»: salir de la pantalla no pierde el deshacer; otro cambio de datos o cerrar la app, sí
```

**Por qué `apply` no recibe contenido del libro:** el renderer manda `token`, IDs de proyecto del libro y una acción de
tres posibles. El resto (valores, elementos) sale de la ranura del principal. Un `sourceId` que no está en la ranura
se rechaza; un token ajeno o caducado no existe.

**Revisión de datos (un solo dueño, enmienda del 2026-12-06).**

- **Dónde vive:** `let dataRevision = 0` en el cierre de `createApp` (`src/main/api.ts`). Sobrevive a un cambio de base
  (`recovery.rebuild`), que además la incrementa.
- **Quién la escribe: solo `handle`.** Tras `await handlers[operation](…)` (`api.ts:613`) —y tras `await rebuild()` en
  la rama de `recovery.rebuild` (`api.ts:610`)— incrementa **una vez** si la respuesta es `ok` y la operación está en
  `DATA_CHANGING = projects.create, projects.update, projects.reassignId, recovery.apply, recovery.rebuild,
  import.apply, import.undo`; para `import.apply`, además, solo si `value.applied.length > 0` (un `apply` que no
  escribió nada no cambia datos y no debe invalidar la ranura: es lo que hace posible «Importar los demás»).
  `params.save`, borradores, publicación, `import.inspect` e `import.status` no la suben: no cambian lo que el
  deshacer restauraría. Una respuesta de error nunca la sube (CannotUnpublish, PreviewStale…).
- **Quién la lee:** `ImportService` recibe `revision(): number` (inyectada; la fuente se fija en T217 y la conecta al
  contador T226). El servicio **nunca** la escribe.
- **Cuándo se lee:** `inspect` guarda `revision()` en la ranura; `apply` compara al empezar; **justo después de que
  `writeImport` confirma y de los `refresh`**, arma `UndoRecord.revisionAfter = revision() + 1`; `undo` y `status`
  comparan `record.revisionAfter === revision()`.
- **Por qué `+ 1` y no que el servicio incremente:** el incremento de `handle` ocurre **después** de que el manejador
  devuelve, así que dentro de `apply` el contador aún vale N y valdrá N + 1 en cuanto `handle` termine. Con un solo
  escritor la regla «sube una vez por operación que cambió datos» se cumple también para `projects.update` y demás,
  que el servicio no ve; si el servicio incrementara por su cuenta habría dos escritores y `import.apply` contaría
  doble (el UndoRecord nacería obsoleto o la guarda se saltaría). El `+ 1` es seguro porque **`apply` y `undo` son
  síncronos de punta a punta** (SQLite, publicador y `refresh` son síncronos, `service.ts:112`): entre que el servicio
  calcula `revisionAfter` y `handle` incrementa solo corre la continuación del `await` (una microtarea), y ninguna
  otra invocación IPC (tarea nueva del bucle de eventos) puede intercalarse. **Regla para quien implemente: ningún
  `await` dentro de `apply` ni de `undo`.** T226 lo fija con una prueba por `handle`: `inspect → apply → status → undo`
  sin nada en medio funciona (el UndoRecord no nace obsoleto), y un `projects.update` entre `apply` y `undo` da
  UndoStale.
- **Lista compartida:** `DATA_CHANGING_OPERATIONS` se exporta de `src/shared/ipc/channels.ts` junto a `OPERATIONS`, para
  que la prueba de `api.ts` recorra la misma lista que usa `handle`.

### 3.2 Vista previa (DTO de texto, solo lectura)

```text
ImportPreview = { token, file: string /* solo el nombre del archivo */, mode: 'create' | { complete: ProjectId },
                  bookWarnings: string[], projects: ProjectPreview[], nothingToImport: boolean }
ProjectPreview = {
  sourceId, name,
  state: 'new' | 'exists' | 'conflict' | 'invalid' | 'upToDate',
  choices: ('create' | 'complete' | 'newId')[],     // ver la tabla de abajo
  proposedId?: ProjectId,                           // el que recibiría con 'newId' (se reasigna al aplicar)
  reason?: string,                                  // solo `invalid`
  summary?: { general, classification, controlPoints, milestones, raid, tests, benefits: counts },   // new y conflict; exists con newId (G2)
  fills: Line[],  adds: Line[],  differs: DiffLine[],
  notices: Notice[],                                // calidad del libro, pesos/rangos distintos, descartes, borradores
  truncated: { fills, adds, differs, notices: n }   // cuántos no se listaron (tope 200 líneas por grupo)
}
Line = { section, label, value: string /* ≤ 200 car., formateado es-ES */ }
DiffLine = { section, label, app: string, book: string }
Notice = { kind: 'quality' | 'params' | 'dropped' | 'draft' | 'ids', text }
```

- `state`: **nuevo** = ID libre (ni en la app ni en la carpeta); **ya existe** = ID de un proyecto de la app (modo
  completar); **conflicto** = ID libre en la app pero **ocupado por una copia publicada en la carpeta del equipo**
  (otra persona; misma regla que `ids.isAvailable`, calculada con `AppView.folderIds`): solo se puede asignar ID
  nuevo, porque «tomar el proyecto publicado por otra persona» está diferido en la spec; **no importable** = ID sin
  formato `P-###`, sin nombre, o sin IDs libres (con su motivo); **sin cambios** = existe y no hay nada que llenar ni
  agregar (AC «mismo libro dos veces»).
- **Terminología:** el «conflicto de ID» de la spec (el ID del libro ya está ocupado) son **dos** estados del plan:
  `exists` (ocupado por un proyecto de la app: se puede completar o asignar ID nuevo, AC3) y `conflict` (ocupado solo
  por la copia de otra persona: solo ID nuevo, AC8). La interfaz los muestra con el texto que fije la página G1.
- **`choices` por estado y modo** (cerrado; el servicio rechaza cualquier otra acción con su motivo en `failed`):

  | `state` | Modo crear (`target: null`) | Modo completar (`target: P-###`) |
  |---|---|---|
  | `new` | `[create]` | no ocurre (solo se ofrece el del libro con el ID del objetivo, que existe) |
  | `exists` | `[complete, newId]` | `[complete]` (se entró a completar ese proyecto; no se ofrece crear otro) |
  | `conflict` | `[newId]` | no ocurre |
  | `invalid` | `[]` (no se puede marcar; muestra `reason`) | `[]` |
  | `upToDate` | `[]` (no se puede marcar; se muestra «Sin cambios») | `[]` |

- `proposedId` sale de `nextFreeId` (§3.3): máximo entre `AppView.folderIds`, los IDs de la app **y los IDs de
  proyecto del libro**, más uno, asignado en orden de aparición en el libro y añadiendo cada propuesto al conjunto,
  para que dos conflictos no reciban el mismo ID ni choquen con un proyecto «nuevo» del mismo libro. Una sola lectura
  de la carpeta por `inspect` (y otra por `apply`), nunca una por proyecto. Se recalcula al aplicar; el ID final va en
  `ImportResult.applied[].id`.
- **Fila del libro sin ID de proyecto (aceptado, no se avisa):** el lector la descarta sin aviso
  (`read-workbook.ts:871-873`), igual que en el Tablero. La importación no la lista ni la cuenta: cambiar el lector
  movería lo que ve el Tablero y su página de formato (T126). Se documenta en la página G1 como límite conocido; un
  ID **con** valor pero sin formato `P-###` sí llega y sale `invalid` con su motivo.
- **Valores de `Line`/`DiffLine`:** texto plano, recortado a 200 caracteres con «…» al final si se cortó; números con
  miles con punto y decimales con coma (`420.000`, `3,37`), fechas ISO `AAAA-MM-DD`, porcentajes con `%`. Lo fija una
  función `formatValue` de `reasons` (T207) y lo prueban T210 y T232.

### 3.3 Núcleo puro y repositorio

```text
planImport(book: ProjectContent[], app: AppView, params: TeamParams, mode: 'create' | { complete: ProjectId }) -> ImportPlan[]
  AppView = { projects: Project[] /* con sus 7 secciones */, folderIds: ReadonlySet<ProjectId>, draftSections(id): Section[] }
    - folderIds sale de UNA llamada a `ids.folderIds()` por inspect/apply (vacío en modo completar sin carpeta)
  ImportPlan = { sourceId: string, state: ProjectPreview['state'], choices: Selection['action'][],
                 preview: ProjectPreview /* sin token: lo añade el servicio */,
                 create: SectionRows | null      /* el proyecto entero listo para crear, ya validado por guard;
                                                    null si `invalid` */,
                 complete: { sections: Partial<SectionRows>, before: Partial<SectionRows> } | null
                                                 /* secciones ENTERAS fusionadas y validadas, y las previas;
                                                    null si el ID no es de la app */,
                 proposedId: ProjectId | null }
  - por proyecto del libro: estado (§3.2), fills, adds, differs, notices, y lo que se escribiría ya validado por `guard`
  - aplica las reglas de importación (vacío, identidad, aprobador sugerido, IDs generados al crear) — nunca el lector
  - nunca lee reloj ni disco; mismo libro + mismo estado → mismo plan
composeWrites(plan: ImportPlan, selection: Selection, assignedId?: ProjectId) -> ImportWrite
  ImportWrite = { kind: 'create', id, data: SectionRows }
              | { kind: 'complete', id, sections: Partial<SectionRows>, before: Partial<SectionRows> }
  - 'complete' contiene las secciones ENTERAS ya fusionadas (app + lo nuevo) y `before` las mismas secciones previas
guardSections(project-or-empty, candidate: Partial<SectionRows>) -> { sections, dropped: Notice[] }
  - corre `validateSection` por sección con `stored`; ver §4.3 (qué se descarta y cómo)
```

```text
repo.writeImport(writes: (ImportWrite | { kind: 'remove', id })[]) -> void | lanza tras ROLLBACK
  - UNA transacción (BEGIN IMMEDIATE): 'create' inserta el proyecto con sus secciones; 'complete' reescribe solo las
    secciones dadas con los escritores existentes; 'remove' borra el proyecto y sus hijos y sus borradores
  - no toca borradores de 'complete'; sube `updated_at`; no cambia la publicación (la fija `refresh`)
repo.removeProject(id)  — implementado con 'remove' dentro de writeImport; sin llamada suelta
service.refresh(id)     — se expone en la interfaz del servicio (ya existe interno): recalcula, instantánea, Pendiente, publica
```

```text
// src/modules/pmo/main/ids.ts — aditivo; proposeId, findIdConflicts, reassignId e isAvailable no cambian de comportamiento
IdService.folderIds(): IdResult<ReadonlySet<string>>
  - los IDs que ocupa la carpeta del equipo (copias legibles + IDs leídos del nombre de una ilegible: la misma función
    privada `publishedIds` de hoy), con UNA lectura de la carpeta; NoTeamFolder si no hay carpeta
nextFreeId(used: Iterable<string>): IdResult<string>        // función pura exportada
  - máximo número entre los IDs `P-###` de `used`, más uno; NoIdsLeft si pasa de 999. `used` puede traer IDs
    reservados (los del libro y los ya propuestos), que es la «propuesta con IDs reservados» que necesita §3.2
  - `proposeId()` pasa a llamarla con carpeta ∪ app (mismo resultado que hoy; sus pruebas no cambian)
```

Por qué así y no `isAvailable` por proyecto: `isAvailable` vuelve a leer la carpeta en cada llamada (`ids.ts:101-105`);
con 200 proyectos serían 200 lecturas de OneDrive (R7). `publishedIds` es privada (`ids.ts:51`) y `proposeId()` no
admite IDs extra (`ids.ts:78-84`), por eso hace falta tocar `ids.ts` (T239).

### 3.4 Quién llama a quién y qué se inyecta

`wire(db)` (dentro de `createApp`, `api.ts:272-305`) crea `ImportService` junto a `repo`, `service` y `publisher`, y lo
guarda en `Ready`. Así la ranura y el `UndoRecord` **mueren con la base**: un `recovery.rebuild` que abre otra base
crea otro `ImportService` vacío (y además sube la revisión). El contador `dataRevision` vive fuera de `wire`, en
`createApp`, y se pasa como función.

```text
createImportService(deps: ImportServiceDeps): ImportService
ImportServiceDeps = {
  repo: Pick<ProjectRepository, 'get' | 'listIds' | 'getDraft' | 'setPublication' | 'writeImport'>,
                                                             // setPublication marca «Pendiente de publicar» antes de retirar una copia
  ids: Pick<IdService, 'folderIds'>,                         // T239
  refresh(id: ProjectId): ServiceResult<ProjectView>,        // service.refresh, T215
  unpublish(id: ProjectId): boolean,                         // publisher.unpublish
  teamParams(): TeamParams,
  hasTeamFolder(): boolean,
  readBook(path: string): Promise<{ ok: true, bytes: Uint8Array } | { ok: false, code: 'NotXlsx' | 'FileTooBig' | 'Unreadable' }>,
                                                             // extensión y `stat` antes de leer bytes
  chooseWorkbook(): Promise<string | null>,                  // Dialogs.chooseWorkbook, T225/T226
  revision(): number,                                        // lectura del contador de `handle` (§3.1)
  now(): number,                                             // ms, para la caducidad de la ranura
  newToken(): string                                         // crypto.randomUUID
}
ImportService = {
  inspect(args: { target: ProjectId | null }): Promise<ImportOutcome<ImportPreview | { canceled: true }>>,
  apply(args: { token: string, selections: Selection[], continueOnFailure: boolean }): ImportOutcome<ImportResult>,   // síncrono
  undo(): ImportOutcome<{ restored: ProjectId[], removed: ProjectId[], pending: ProjectId[] }>,                        // síncrono
  status(): ImportOutcome<{ undo: { created: ProjectId[], completed: ProjectId[] } | null }>
}
ImportOutcome<T> = { ok: true, value: T } | { ok: false, code: ImportErrorCode, message?: string }
  // message: el texto ya armado cuando lleva un valor: Unreadable (motivo del lector), TargetNotInBook,
  // TargetNotInApp y CannotUnpublish (ID del proyecto); el resto usa MESSAGES de api.ts
ImportErrorCode = NoTeamFolder | NotXlsx | FileTooBig | Unreadable | NoProjects | TargetNotInBook | TargetNotInApp
                | PreviewExpired | PreviewStale | InvalidSelection | NothingToUndo | UndoStale | CannotUnpublish
                | Unexpected
```

`repo.setPublication(id, status, publishedAt)` ya existe (`repository.ts:38`). Todo inyectable para probar sin Electron.
`Dialogs` gana `chooseWorkbook(): Promise<string | null>`; en `main.ts` es `dialog.showOpenDialog` con
`properties: ['openFile']` y filtro `.xlsx`.

### 3.5 Ruta de cambios de contrato (los seis sitios)

`src/shared/ipc/channels.ts` (`OPERATIONS` +4 y `DATA_CHANGING_OPERATIONS`) · `src/main/api.ts` (esquemas `zod` en
`ARGS`, manejadores, `MESSAGES` con los códigos nuevos, contador de revisión en `handle`) · `src/preload/api.ts`
(`PulseApi.import` y `createPulseApi`) · `src/renderer/api.ts` (tipos de `Client.import` y los DTO de §3.2) ·
`src/renderer/test-utils.tsx` (`fakeClient`: grupo `import`) · `src/main/api.test.ts` (tabla `BAD`: «cubre las 27
operaciones»; el de preload itera `OPERATIONS` solo). `Dialogs` se construye a mano en `api.test.ts` (varias veces) y
en `main.ts`: añadir `chooseWorkbook` en cada sitio. Más `e2e/harness.ts` (§5). El renderer solo importa **tipos** del DTO, nunca `plan`.

## 4. Modelo de datos y flujo

**Sin tablas ni columnas nuevas, sin migración.** Lo único que persiste es lo que ya persiste un guardado (las siete
secciones de un proyecto, `paramsSnapshot`, estado de publicación y la copia en la carpeta). El deshacer **no** se
guarda en disco (spec: no sobrevive al cierre de la app). En memoria del proceso principal: `ImportSession` (una
ranura) y `UndoRecord` (uno), dentro de `ImportService` (por base, §3.4), y `dataRevision` (un entero, en `createApp`).
El `UndoRecord` vive hasta el siguiente cambio de datos, un deshacer o el cierre de la app; **salir de la pantalla no
lo toca** (`import.status` lo vuelve a ofrecer).

```text
ImportSession = { token, mode, fileName, content: ProjectContent[], revision, expiresAt }      // caduca a 15 min
UndoRecord    = { revisionAfter, entries: ({ kind:'created', id } | { kind:'completed', id, before: Partial<SectionRows> })[] }
```

### 4.1 Flujo principal — crear dos proyectos de un libro original (AC1)

1. «Nuevo proyecto → Importar desde Excel» llama a `import.inspect({ target: null })`.
2. El principal abre el cuadro; la persona elige el `.xlsx`; se comprueba extensión y tamaño; `readWorkbook` devuelve
   los proyectos o un motivo; `planImport` los clasifica (nuevo / ya existe / conflicto / no importable); se guarda la
   ranura y se responde la vista previa. **Nada escrito.**
3. La persona marca dos proyectos (los «nuevos» vienen marcados; «ya existe» y «conflicto» exigen elegir acción) y
   aplica: `import.apply({ token, selections, continueOnFailure: false })`.
4. El principal recalcula el plan con el estado actual, arma `ImportWrite[]`, escribe todo en una transacción,
   guarda el `UndoRecord` y llama a `refresh` de cada proyecto (copia publicada). Responde `ImportResult`.
5. La interfaz muestra el resultado con `Deshacer importación` y un camino a «Mis proyectos» (que vuelve a leer la
   lista). Si la persona sale y vuelve a la pantalla de importación, la pantalla llama a `import.status`: si el
   `UndoRecord` sigue vigente (la revisión no cambió) se sigue ofreciendo «Deshacer importación»; si hubo otro cambio
   de datos o se reinició la app, ya no. Dónde se ve el aviso al volver lo fija el boceto (G2); que se ofrezca o no,
   lo fija este plan.

### 4.2 Definición de «vacío» por campo (la página de wiki la hace vinculante)

Se enumera leyendo `model.ts`, `repository.ts` y `ProjectsList.tsx`. **Se llena solo si el campo de la app está
vacío y el del libro trae valor.** Comparación para «distinto»: texto recortado (`null` ≡ vacío); números y fechas
ISO exactos.

| Sección | Campos | Vacío en la app |
|---|---|---|
| Datos generales | `businessOwner`, `itBusinessPartner`, `projectManager`, `sponsor`, `location`, `phase`, `startDate`, `plannedEndDate`, `pendingDecision`, `statusComment`, `projectType` | `null` |
| Datos generales | `approvedBudgetUsd`, `executedBudgetUsd`, `scheduleProgressPct` | `null` (**0 es un valor**, no vacío) |
| Datos generales | `name` | **nunca** (obligatorio): no se llena; si difiere, «distinto» |
| Datos generales | `status` | `null` solamente. **`Activo` NO es vacío**: es el valor por defecto de «Nuevo proyecto» y no se distingue del elegido; un `Cerrado` del libro sobre un `Activo` de la app se muestra como «distinto» |
| Clasificación | las 8 calificaciones manuales (salvo la complejidad tecnológica) y las 4 anclas | `null` |
| Clasificación | grupo de complejidad tecnológica: `techChecklist` + `techForced` + calificación `techComplexity` | vacío solo si **los tres** están en `null / false / null`; entonces se llena **como grupo** |
| Puntos de Control | por casilla PC1–PC7: `plannedDate`, `actualDate`, `approver`, `notes` | `null` |
| Puntos de Control | `decision` | `Pendiente` (valor de una casilla sin capturar) |
| Puntos de Control | `cyberOtConformity` | `No aplica` (ídem) |
| Hitos, RAID, pruebas, beneficios | un elemento nunca se llena por dentro: o se agrega entero o no se toca | — |

Dos reglas de Puntos de Control **que la spec no dice y la página debe aprobar** (cambian el resultado visible):
(1) las casillas PC se **llenan campo a campo** con la misma definición de vacío; una casilla totalmente vacía que el
libro trae con captura se muestra como «Se agregará: PC3» y una parcial como «Se llenará: PC3 · Fecha real». Sin esto,
un proyecto con fechas planificadas ya capturadas jamás recibiría las aprobaciones del libro. (2) El exportador de la
app escribe como «Quién aprueba» el aprobador sugerido del Anexo C cuando no hay uno capturado
(`export/sheets.ts:156`, `point.approvers`), y `controlPoints()` le añade « + Comité Directivo» en PC3 y PC5 cuando un
ancla vale 5 y el nivel no es Estratégico (`control-points.ts:108-109`). Por eso un aprobador del libro igual
(recortado, sin distinguir mayúsculas) a **cualquiera de los textos sugeridos posibles de ese PC** —los de los tres
niveles y, en PC3 y PC5, las variantes con « + Comité Directivo»— se trata como no capturado (`null`): así un libro
exportado no «captura» textos que la persona nunca escribió.
**Dónde se aplica (decisión):** en el módulo de importación (`empty`/`keys`, usados por `planImport`), al comparar,
al llenar y al construir el proyecto que se crea. **No** en `readWorkbook`: el lector sigue devolviendo el texto tal
cual, de modo que el Tablero y la página `pmo/formato-lectura-portafolio.md` (T126, aprobada) no cambian.
**Qué se exporta del dominio:** no la tabla `APPROVERS`, sino una función derivada de ella y de la misma regla del
sufijo, para que no puedan divergir:
`suggestedApproversFor(n: ControlPointNumber): readonly string[]` (en `domain/control-points.ts`), que devuelve todos
los textos que `controlPoints()` puede escribir como `approvers` para ese PC; `controlPoints()` pasa a usar la misma
constante del sufijo.

### 4.3 Identidad de elementos y qué pasa con lo raro

| Sección | Identidad del elemento | Libro: ID repetido | Libro: elemento sin ID |
|---|---|---|---|
| Hitos | `milestoneId` (recortado, sin distinguir mayúsculas, como `rowIdIssues`) | gana la primera fila; el resto se descarta con aviso («H-01 repetido en el libro») | **crear:** recibe el siguiente ID libre de la sección (`H-NN`, `R-NN`, `PR-NN`; G1: la app genera `PR-NN` para pruebas) con aviso; **completar:** no se importa, aviso con el conteo (no se puede comparar, y generarlo rompería «mismo libro dos veces = nada que importar») |
| RAID | `itemId` | ídem | ídem |
| Pruebas | `testId` | ídem | ídem |
| Beneficios | **nombre normalizado** (sin tildes, mayúsculas ni signos; no hay ID en el modelo) | **crear:** se conservan todos; **completar:** gana la primera, el resto aviso | no aplica (la clave es el nombre; un beneficio sin nombre no se importa, con aviso) |
| Puntos de Control | número `n` (PC1–PC7) | el lector ya deja la primera fila | no aplica |

Elemento de la app **sin ID** (datos viejos): no se compara y nunca bloquea. Un elemento del libro cuyo ID ya existe
en la app **no se toca** aunque su texto difiera: va a «Distinto en el Excel» con los dos valores (también campos que
la app tiene vacíos dentro de un elemento existente: no se llenan).

**Datos del libro que no validan (decisión):** cada sección resultante pasa por `validateSection` con `stored`
(para que los datos viejos de la app no la congelen). Un problema que apunte a un campo o fila **añadidos por la
importación** se **descarta ese campo o elemento** con un aviso («No se importó … : motivo») y se revalida (máx. dos
pasadas); si la sección sigue sin validar, **se descarta la sección entera** del proyecto con aviso. Solo se rechaza el
**proyecto** cuando no se puede construir `general` al crear (sin nombre, ID sin formato `P-###` o sin IDs libres).
Casos reales: fecha fin anterior al inicio al llenar solo una de las dos (se descarta el campo llenado); ID de elemento
vacío o repetido; PC repetido. Todo esto se calcula en `inspect`, así la vista previa ya lo muestra. Un borrador sin
guardar de una sección que la importación modificaría **descarta esa sección** con aviso («Tienes cambios sin guardar en
Hitos; guárdalos o descártalos y vuelve a importar»): así el formulario abierto no pisa lo importado ni al revés.

**Avisos de pesos y rangos:** `planImport` compara los pesos (× 100) y los rangos del libro con los del equipo; si
difieren da un aviso `params`. Para no avisar de lo que el lector rellenó con estándar hace falta saber de dónde salieron
los pesos: se agrega `weightsSource: 'libro' | 'estándar' | 'copia'` a `ProjectContent` (cambio aditivo, igual que
`rangesSource`, que ya admite `'copia'`): `'libro'` si los pesos salieron de la hoja Clasificación o de Parámetros del
libro, `'estándar'` si el lector rellenó con los estándar, `'copia'` en `normalize.ts` para la copia JSON publicada
(la importación nunca la recibe, pero el tipo es compartido). Solo con `'libro'` se compara. Nada se escribe en
Parámetros. El campo es obligatorio: hay que darle valor en todos los constructores de `ProjectContent`
(`read-workbook.ts:885`, `normalize.ts:74-97`, `ui/portfolio/test-fixtures.ts:61` y los objetos literales de
`aggregate.test.ts`, `golden.test.ts`, `normalize.test.ts` y `ProjectTab.test.tsx`).

### 4.4 Consistencia y publicación

- **Transacción:** un `ImportWrite` por proyecto; `continueOnFailure = false` los agrupa en una sola transacción.
  Sin transacciones anidadas (§1, punto 5): por eso `writeImport` recibe el lote.
- **Single-thread:** tras leer la ranura, `apply` es síncrono (SQLite síncrono, sin `await` entre comprobar y
  escribir), así que ninguna otra operación se cuela entre el recálculo del plan y la escritura.
- **Publicación:** después del commit, `refresh(id)` deja «Pendiente de publicar», escribe la copia y marca
  «Publicado»; un fallo o una carpeta ausente deja «Pendiente» y `retryPending` lo termina. Nunca queda «Publicado» con
  copia vieja. El resultado informa el estado de cada proyecto.
- **Deshacer lo creado:** primero marca «Pendiente» y retira la copia, y solo si se retiró borra el proyecto; un
  cierre entre medias deja un proyecto «Pendiente» que se republica (nunca un proyecto sin copia que parezca publicado).
  Si la copia no se puede retirar, no se deshace nada (mismo criterio que `reassignId`, que revierte si `unpublish`
  falla) y la persona reintenta con la carpeta disponible. Esa vuelta atrás republica con `refresh` lo ya marcado,
  así que un creado que nunca se había publicado puede quedar publicado (inofensivo: copia igual a la base).
  **Deshacer lo completado:** restaura las secciones previas
  y `refresh` republica el estado restaurado (AC9).
- **Datos del libro en memoria:** solo `ProjectContent` ya acotado por los topes del lector (≤ 200 proyectos); sin
  bytes del archivo. La ranura se borra **cuando un `apply` aplica algo** (`applied` no vacío), al reemplazarse con
  otro `inspect`, al caducar (15 min) y al cambiar de base. Un `apply` que no escribió nada (fallo con
  `continueOnFailure = false`, o todos fallidos) **la conserva**, para que «Importar los demás» llame otra vez con el
  mismo token (§3.1).

## 5. Estrategia de pruebas

Niveles como en los planes previos: **unidad** (núcleo puro), **integración** (servicio + SQLite real en archivo
temporal + carpeta del equipo temporal + publicador real), **contrato** (`api.ts` con diálogos inyectados), **componente**
(cliente falso + axe) y **e2e** (Electron real). Nunca se simula SQLite ni el sistema de archivos. Libros de prueba:
`buildWorkbook` de `portfolio/test-fixtures.ts` (originales y exportados sintéticos, dañados, vacíos, ajenos) y el
real `fixtures/excel-exportado-v1/P-001.xlsx`. **No existe hoy un libro original con datos reales** (el del paquete es
la plantilla en blanco): el caso «original de un colaborador» se prueba con el constructor sintético y con la prueba
manual del responsable en T237 (decisión del responsable del 2026-12-06, ya recogida en *How it proves it* de la
spec). Cada prueba lleva en el nombre el código `AC-n`.

**Comparador «igual» (para deshacer y round-trip; `sameProjectData` en `import/test-compare.ts`, solo pruebas).**
Compara las **siete secciones** de `SectionRows` (`general`, `classification`, `controlPoints`, `milestones`, `raid`,
`tests`, `benefits`) con igualdad profunda y orden de filas incluido. **Ignora** los campos de `Project` que no son
datos capturados: `id` (solo en el round-trip con `newId`), `createdAt`, `updatedAt`, `lastPublishedAt`,
`paramsSnapshot`, `lastLevel` y `publicationStatus` (`model.ts:116-125`; `refresh` los reescribe, `service.ts:112`).
- **Deshacer (AC7):** sin diferencias aceptadas. Las siete secciones del proyecto completado son idénticas a las de
  antes de importar.
- **Round-trip (AC2):** compara las secciones que AC2 enumera (generales, clasificación, hitos, RAID, pruebas,
  beneficios) y acepta **solo** estas diferencias, cada una ligada a R5 y con su prueba que la nombra:
  (a) `controlPoints[].approver`: un aprobador igual al sugerido vuelve como `null` (regla §4.2) — no está en la lista
  de AC2; (b) grupo de complejidad tecnológica: un `techForced` cuya calificación coincide con la derivada vuelve como
  no forzado (límite Q19 del formato de lectura); (c) «Estado del beneficio» libre: el texto que el lector no reconoce
  vuelve según la regla del lector (Q19). Cualquier otra diferencia hace fallar la prueba. La lista se copia en
  `progress/pmo-importacion.md` al cerrar T223.

| AC (spec, por orden) | Nivel | Qué afirma | Qué simula |
|---|---|---|---|
| AC1 original con varios proyectos → crear dos | integración + e2e | se crean solo los marcados con sus datos y salen en `projects.list`; la copia de cada uno existe | diálogo de archivos |
| AC2 exportado por la app → igual al original | integración (**round-trip**) | exportar con la app → `readWorkbook` → crear → `repo.get`: mismos datos generales, clasificación, hitos, RAID, pruebas y beneficios que el proyecto de origen; sobre `fixtures/excel-exportado-v1/P-001.xlsx` y sobre un proyecto grande | nada |
| AC3 ID existente → conflicto elegible | unidad (`plan`) + integración | estados `exists`/`conflict`, `choices` correctas, `proposedId` sin choques; `complete` actualiza, `newId` crea con otro ID; sin acción elegida no se escribe | nada |
| AC4 solo se llenan vacíos | unidad + **propiedad** + integración | ver abajo | generador con semilla |
| AC5 H-01 distinto y H-02 nuevo | unidad + integración | se agrega H-02; H-01 idéntico; la vista previa lista H-01 en `differs` con los dos valores | nada |
| AC6 la vista previa no escribe | integración | tras `inspect`: la base idéntica (volcado de tablas), la carpeta del equipo sin cambios (lista de archivos y mtimes), cero temporales | carpeta temporal |
| AC7 deshacer | integración + contrato + componente + e2e | tras `undo`, `sameProjectData(repo.get, antes)` (completado) o el proyecto no existe (creado); `status` ofrece el deshacer tras salir y volver si la revisión no cambió y deja de ofrecerlo tras otro cambio; en e2e, el Tablero ya no muestra el proyecto creado (o muestra el valor restaurado) tras deshacer | — |
| AC8 ID ocupado por copia ajena en la carpeta | integración | estado `conflict`; solo `newId`; `complete` falla con motivo | copia de otro autor en carpeta temporal |
| AC9 copia tras deshacer | integración | la copia publicada coincide con el estado restaurado; lo creado ya no tiene copia; sin carpeta: `pending` y «Pendiente de publicar» | carpeta que desaparece |
| AC10 pesos o rangos distintos | unidad + integración | aviso `params`; `params.get` idéntico antes y después; con `weightsSource: 'estándar'` no hay aviso | archivo de parámetros del equipo |
| AC11 `.xlsm`, `.xls`, ilegible, muy grande | contrato + integración | `NotXlsx`, `FileTooBig`, `Unreadable` con motivo en español **sin ruta**; ni base ni carpeta cambian; libros hostiles ya probados en el lector (zip enorme, partes ajenas) se reusan | diálogo devuelve cada archivo |
| AC12 buenos e inválido | unidad + integración | el inválido sale `invalid` con motivo; los buenos se aplican; con un fallo forzado en `apply`: `continueOnFailure=false` no escribe nada y la ranura sobrevive; una **segunda llamada con el mismo token** y `true` aplica los demás | fallo de escritura forzado en un proyecto |
| AC13 copia publicada y mismas cifras que el Tablero | integración | la copia valida contra `publishedCopyV1Schema`; nivel, salud y próximo PC del proyecto importado = `summarize` sobre `PortfolioProject` del **mismo libro**, con parámetros del equipo = parámetros del libro (con parámetros distintos, el aviso AC10 es la explicación y se prueba aparte) | nada |
| AC14 teclado y estados | componente + axe + manual | recorrido solo con teclado de toda la pantalla, 0 violaciones, estado con texto y glifo, foco al llegar al resultado | cliente falso |
| AC15 sin internet | e2e | el recorrido completo con el detector de red (`net-hook.cjs`): 0 intentos del principal y 0 peticiones de la página fuera de `file:`/`data:`/`blob:` | — |

**Propiedad AC4 («ningún valor existente cambia»), en dos capas a propósito.** Un mismo generador con semilla fija
(PRNG propio en la prueba, 200 casos por corrida, la semilla se imprime al fallar) se corre dos veces: **capa pura**
(T212: `planImport` + `composeWrites` sin base, rápida, con la mutación de control) y **capa con la base real** (T222:
lo mismo pasando por `writeImport` y releyendo con `repo.get`, para atrapar lo que la escritura pudiera alterar). Para
un proyecto `A` aleatorio (cada campo vacío o con valor, listas con y sin ID, casillas PC parciales) y un libro `B`
aleatorio (mismos IDs con otros textos, IDs nuevos, repetidos, sin ID, valores que no validan), se afirma: (1) todo campo de `A` no vacío según §4.2 queda
idéntico; (2) todo elemento de `A` queda idéntico y en su posición; (3) los elementos agregados tienen IDs que `A` no
tenía; (4) los campos que cambian eran vacíos en `A`; (5) **idempotencia:** planificar `B` otra vez sobre el
resultado da «sin cambios»; (6) nada que no valide llega a la base (`validateSection` sobre el resultado). Más una
**tabla de casos fijos** (status `Activo` contra `Cerrado`; PC parcial; grupo de complejidad tecnológica; beneficios
con el mismo nombre; elemento sin ID en crear y en completar; ID repetido en el libro; cero y vacío en presupuesto).
**Mutación de control** en `empty`, `keys` y `plan`: invertir «vacío» o la comparación de ID debe hacer fallar la
propiedad.

- **Línea e2e:** solo lo que necesita Electron real: cuadro nativo sustituido, importación de punta a punta (crear y
  completar) con vista previa, aplicar y deshacer, sin red, anchos 375/768/1440 sin desborde, capturas. El
  `harness` gana la opción de sustituir `dialog.showOpenDialog` para `openFile` con una cola de rutas (hoy solo
  sustituye `openDirectory`); el libro de ejemplo se escribe en una carpeta temporal desde `buildWorkbook`.
- **Lo que debe ser real:** SQLite en archivo, publicador y carpeta del equipo en temporal, `readWorkbook` y `validateSection`
  (nunca simulados). Solo el cuadro nativo y el reloj se fingen.
- **Rendimiento:** un libro de 200 proyectos produce su vista previa en ≤ 5 s y se aplica en ≤ 5 s (meta del plan, de
  la misma vara que el Tablero; no es un principio). Se mide con `npm run perf` (archivo
  `src/modules/pmo/import/perf.perf.ts`), no en la suite normal.
- **Revisión de seguridad** (`review`, lente `refuter-security`) sobre `inspect` (lectura de archivo, token, DTO) y
  sobre `apply` (selección, recálculo); y revisión de datos sobre `writeImport` y `undo`.

## 6. Orden y dependencias

**Dos puertas del responsable detienen el flujo antes de construir:** (G1) la **página de wiki**
`02-DOCS/wiki/pmo/importacion-excel.md` (principio 24) antes de implementar la fusión; (G2) el **boceto** de la
entrada en «Nuevo proyecto», la entrada en el proyecto y la vista previa antes de construir **cualquier** interfaz.
La lógica pura, el repositorio y el IPC se construyen sin G2 (como el lector del Tablero antes de T114).

Los bloques de esta sección usan **la misma partición y las mismas letras que la sección Tasks** (enmienda del
2026-12-06; antes había dos nomenclaturas):

1. **Bloque A — página de wiki, cambios aditivos y fixtures** (T201–T204, T239): la página `importacion-excel.md`
   con la definición de «vacío» por campo (§4.2), la identidad de elementos (§4.3), las reglas de fusión y de descarte,
   los textos de motivo y de aviso en español, los casos borde y las cinco precisiones (PC campo a campo, aprobador
   sugerido, beneficios por nombre, `Activo` no vacío, elementos sin ID); se indexa en `index.md`. **G1 (T202): la
   aprueba el responsable.** Sin esperar a G1: `weightsSource` en el lector y `suggestedApproversFor` en el dominio
   (T203) y las piezas de `IdService` (T239). Los fixtures (T204) van tras G1.
2. **Bloque B — núcleo puro** (T205–T212, tras G1): tipos, `empty`, `keys`, `reasons`, `guard`, `plan`, `compose`;
   generador de casos con semilla; tabla de casos y propiedad pura.
3. **Bloque C — persistencia, servicio, ranura y deshacer** (T213–T224): `repo.writeImport`, `refresh` expuesto,
   `session`, `ImportService` (`inspect`, `apply`, `undo`, `status`, `UndoRecord`, lectura de la revisión);
   integración con SQLite, publicador y carpeta reales (AC1–AC13 por debajo de la interfaz); round-trip contra
   `fixtures/excel-exportado-v1/`; `npm run perf`.
4. **Bloque D — contrato IPC (23 → 27)** (T225–T227): los seis sitios de §3.5, `DATA_CHANGING_OPERATIONS`,
   `Dialogs.chooseWorkbook`, `main.ts`, el contador en `handle`, stub del cuadro en `harness.ts`; pruebas de contrato
   (argumentos inválidos, tabla `BAD`). La superficie (T225) solo necesita los tipos de T205 y corre en paralelo con
   B y C; la conexión (T226) espera al servicio (T221).
5. **Bloque E — boceto (G2) e interfaz** (T228–T235): boceto HTML con el look and feel de CMI (ambas entradas, vista
   previa, resumen con «Deshacer», estados, 375/768/1440, boceto y capturas en `progress/img/pmo-importacion-pantallas/`), **G2
   (T229)** y luego la ruta, `ImportScreen`, lista, detalle, entradas, aplicar/deshacer, teclado y axe. El boceto no
   depende de nada; la interfaz depende de G2 y de T225 (tipos y `fakeClient`), no de T226/T227.
6. **Bloque F — e2e y cierre** (T236–T238): e2e sin red a tres anchos (incluido que el Tablero refleja el deshacer),
   capturas fechadas contra el boceto, **prueba manual del responsable con un libro original real**, `verify` con
   todos los gates y la matriz AC1–AC15.

- **Orden duro (el que fijan las dependencias de las tareas):** G1 antes de toda tarea que use las reglas de fusión
  (T206, T209, T210 y lo que cuelga; principio 24); B antes del servicio (T217 en adelante); T221 antes de T226; G2 y
  T225 antes de la interfaz; el cierre al final. **No** es un orden duro «B antes de C» ni «C antes de D»: T213, T215,
  T216 y T225 solo necesitan los tipos (T205) o G1, y van en paralelo con el núcleo (ver *Orden y paralelismo*).
- **Tamaño estimado (honesto):** 3.900 – 5.700 líneas cambiadas (≈ 55 % pruebas), unos 42 archivos nuevos o tocados,
  **39 tareas** (T201–T239): más que una partición mínima porque las dos puertas son tareas propias y `apply` y `undo`
  van en rojo y verde separados. Supera con mucho el presupuesto de 400 líneas y 12 archivos: se entrega por bloques,
  con revisión por bloque y el commit tras la aprobación del responsable. El riesgo por tarea lo fijó `rsc risk` en la
  sección Tasks.

## 7. Riesgos y decisiones abiertas

**Riesgos** (ordenados)

| # | Riesgo | Disparador | Impacto | Mitigación |
|---|---|---|---|---|
| R1 | **«Completar sin pisar» mal definido**: un valor por defecto real se trata como vacío (o al revés) | `status` `Activo`; casillas PC con `Pendiente` / `No aplica`; ceros; grupo de complejidad tecnológica | **Alto:** se pisa un dato o nunca se llena | §4.2 enumerado por campo y **aprobado en la página (G1)**; propiedad con semilla + tabla de casos + mutación de control; `Activo` conservador (nunca se pisa) |
| R2 | **Deshacer y publicación**: copia vieja o proyecto «Publicado» sin copia | carpeta ausente durante `undo`; cierre entre retirar la copia y borrar | Alto | Orden «Pendiente → retirar copia → borrar»; abortar entero si no se puede retirar; `refresh` siempre; pruebas con carpeta que desaparece (AC9) |
| R3 | **IDs**: ID de proyecto sin formato `P-###` o con rangos del libro antiguo; ID de elemento repetido, vacío, en otra mayúscula; beneficios sin ID | libros originales reales | Alto | `invalid` con motivo; elementos por ID como `rowIdIssues`; repetido = primera fila + aviso; sin ID = generar al crear / omitir al completar; beneficios por nombre normalizado (**decisión a confirmar en G1**) |
| R4 | **Libro hostil** | zip enorme, celdas absurdas, texto con `=`/HTML, 200 proyectos con miles de elementos | Alto | Solo `readWorkbook` (topes y partes permitidas) + extensión y `stat` antes de leer; DTO con texto plano recortado a 200 caracteres y tope de 200 líneas por grupo; ningún camino interpreta texto; revisión de seguridad |
| R5 | **Round-trip imperfecto**: el exportado no regresa idéntico (aprobador sugerido escrito como capturado; complejidad tecnológica forzada igual a la derivada pierde la marca; «Estado del beneficio» libre) | AC2 | Medio | Regla del aprobador sugerido con **todas** sus variantes, incluido « + Comité Directivo» en PC3 y PC5 con un ancla en 5 (`suggestedApproversFor`, §4.2); límites ya documentados en el formato de lectura (Q19); la prueba usa el comparador de §5 y solo acepta las diferencias (a)–(c) que allí se enumeran |
| R6 | **Cifras distintas al Tablero** si los parámetros del equipo difieren de los del libro | nivel con pesos o rangos distintos | Medio | Es el motivo del aviso `params`; la prueba AC13 fija parámetros iguales y otra prueba fija que, distintos, hay aviso |
| R7 | **Recursos y bloqueo**: leer y planificar 200 proyectos en el hilo principal | libro grande | Medio | Una sola lectura (sin caché del Tablero), sin bytes en memoria; medición con `npm run perf` (≤ 5 s); si se pasa, el plan se calcula por proyecto bajo demanda |
| R8 | **Atomicidad multi-proyecto confusa** para quien migra un libro grande | fallo en uno de varios | Medio | Una transacción global por defecto; «importar los demás» explícito; resumen con el fallido y su motivo |
| R9 | **Estado en memoria** (ranura y `UndoRecord`) obsoleto, o deshacer que pisa ediciones posteriores | otro cambio entre `inspect` y `apply`, o antes de `undo` | **Alto** (deshacer restauraría datos viejos) | Un solo escritor del contador (`handle`) y el servicio solo lee `revision()`; `revisionAfter = revision() + 1` con `apply`/`undo` síncronos (§3.1); `PreviewStale`/`UndoStale`; caducidad de 15 min; ranura y `UndoRecord` por base (`wire`); prueba por `handle` de que el registro no nace obsoleto y de que un `projects.update` en medio da `UndoStale` (T226) |
| R10 | **Interfaz sin aprobación** o boceto que cambia el contrato | la persona pide otra estructura | Medio | G2 antes de F; el DTO de §3.2 es de texto y admite otra presentación sin cambiar el IPC |

**Decisiones a confirmar en la página de wiki (G1), con mi recomendación entre paréntesis** — no reabren la spec, la
precisan donde el código no daba otra opción; (a), (b), (c) y (e) ya están en *Behaviour* de la spec por la enmienda
del 2026-12-06, y G1 fija el detalle (textos, casos borde): (a) casillas PC llenadas campo a campo (sí); (b) aprobador igual a un
sugerido del Anexo C, con o sin « + Comité Directivo» = no capturado, aplicado en el módulo de importación y no en
el lector (sí); (c) beneficios identificados por nombre normalizado (sí; la alternativa,
agregar un ID de beneficio, exige migración y cambiar exportación y lectura); (d) `status = Activo` nunca se pisa
(sí); (e) elementos sin ID: se generan al crear y se omiten al completar (sí).

**Decisiones abiertas reales:** ninguna bloquea el plan. Quedan **no verificadas** (se confirman con la prueba manual
del cierre): cómo se ve un libro original real con datos (solo hay la plantilla en blanco), si existen libros con IDs
de elemento repetidos o vacíos con frecuencia (define cuánto pesa la omisión al completar), y si la persona espera
llevar «Estado del beneficio» y el aprobador capturado tal cual.

**Decisiones tomadas al planificar** (anotadas en `decisions.md`, 2026-12-06): módulo puro de plan de importación y
contenido del libro solo en el principal con token; tres operaciones (23 → 26), y una cuarta de solo lectura,
`import.status`, por la enmienda del 2026-12-06 (23 → 27); «vacío» enumerado y valores por defecto
reales conservadores; descartar con aviso en vez de rechazar el proyecto; atomicidad y confirmación para continuar;
deshacer en memoria con guarda por revisión de datos y orden de republicación; ninguna dependencia nueva ni librería de
propiedades.

## Tasks
<!-- generated by tasks on 2026-12-06; IDs are stable, do not renumber. Se numera desde T201 para no chocar con T001-T034 (pmo-proyecto) ni T101-T126 (pmo-portafolio). -->

Criterios de la spec, numerados por orden de aparición en *Acceptance criteria* (como en §5): **AC1** crear dos de un libro
original · **AC2** exportado = original · **AC3** ID existente, conflicto elegible · **AC4** solo se llenan vacíos ·
**AC5** H-01 distinto y H-02 nuevo · **AC6** la vista previa no escribe · **AC7** deshacer · **AC8** ID ocupado por copia
ajena · **AC9** copia publicada tras deshacer · **AC10** pesos y rangos distintos · **AC11** `.xlsm`/`.xls`/ilegible/grande ·
**AC12** buenos e inválido · **AC13** copia publicada y mismas cifras que el Tablero · **AC14** teclado y estados ·
**AC15** sin internet. **Casos borde** (la spec no los numera; aquí se les da traza): **EDGE-1** libro sin proyectos o sin
hojas · **EDGE-2** mismo libro dos veces = «nada que importar» · **EDGE-3** proyecto cerrado se puede completar ·
**EDGE-4** proyecto sin clasificar o sin fechas, con los avisos del Tablero · **EDGE-5** base vacía o con proyectos de
otros autores, sin cambios de comportamiento. **EP-1** (camino de error) fallo de guardado = nada a medias.

**Gates de cada tarea (no se repiten en cada fila):** además del done-check de la fila, `npx prettier --check src e2e`,
`npx eslint src e2e --max-warnings 0` y `npx tsc --noEmit -p .` verdes; `npx vitest run` completo antes de cerrar un
bloque; `npm run e2e` solo donde la fila lo dice. **Sin commit, push ni cambio de rama** dentro de una tarea: el commit lo
hace el responsable al aprobar cada bloque (§0).

**Riesgo (`rsc risk`, corrido el 2026-12-06 sobre las rutas previstas de cada tarea).** Resultado: **tier 1** en casi todo
(`default`); **tier 2 solo en T216** (`src/modules/pmo/import/session.ts`: `rsc` lo clasifica `auth` por el nombre
«session», 3 revisores y aprobación humana); **tier 0** en las páginas y registros de `02-DOCS` (G1, aprobaciones, prueba
manual). Observaciones: (a) el plan preveía tier 2 para `repo.writeImport`, `undo` e `inspect`; `rsc` da **1** para esas
rutas y se respeta el número, pero se les pide **revisión de datos / de seguridad explícita en el done-check**, como en
T103 del Tablero; (b) el boceto HTML (`progress/pmo-importacion-boceto.html`) da **1** por ruta, no 0 como preveía §6; (c) `rsc`
avisa que un tier 2 exige una spec con `branch: <rama>` en su frontmatter que pase `npx @ericrisco/rsc spec gate` antes de
push o PR; desde la enmienda del 2026-12-06 la spec lleva `branch: spec-pmo-proyecto` y `npx @ericrisco/rsc spec gate`
pasa (PASS, 8 puntos abiertos tipados). Cada fila fija el tier por el resultado de `rsc` sobre sus rutas; `implement` lo recalcula sobre el diff real y
gana ese.

**Revisión de seguridad** (skill `review`, lente `refuter-security`, sin hallazgos abiertos) en: **T216** (ranura y
token), **T217** (`inspect`: lectura de un archivo no confiable), **T219** (`apply`: selección y recálculo), **T225** y
**T226** (validación `zod` estricta en el IPC, sin ruta ni contenido del libro desde el renderer). **Revisión de datos**
en **T214** (`writeImport`) y **T221** (`undo`); la regla del contador de revisión (§3.1) la revisa el `refuter-security`
de **T226** como parte del IPC.

### Bloque A — página wiki (G1), cambios aditivos y fixtures

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T201 |  | Redactar la página wiki `02-DOCS/wiki/pmo/importacion-excel.md`: definición de «vacío» por campo (§4.2), identidad de elementos y qué pasa con repetidos y sin ID (§4.3), reglas de fusión y descarte, textos de motivo y aviso en español (con la terminología `exists`/`conflict` frente al «conflicto de ID» de la spec, §3.2), y las **cinco precisiones** (ya recogidas en la spec enmendada; la página fija el detalle): (a) PC llenados campo a campo, (b) aprobador igual a cualquiera de los textos sugeridos de ese PC (tres niveles y, en PC3 y PC5, con « + Comité Directivo») = no capturado, aplicado en la importación y no en el lector, (c) beneficios por nombre normalizado, (d) `status = Activo` nunca es vacío, (e) elementos sin ID: se generan al crear y se omiten al completar; más casos borde EDGE-1 a EDGE-5. **Puntos que el análisis del 2026-12-06 pide resolver aquí:** L-10 (`Activo` se conserva pero PC `Pendiente`/`No aplica` sí se llenan aunque la persona los haya elegido: confirmar o cambiar), L-11 (los elementos sin ID nunca llegan a un proyecto existente: confirmar), y el límite aceptado de la fila sin ID de proyecto (§3.2) | `02-DOCS/wiki/pmo/importacion-excel.md` existe, trae la tabla por campo de §4.2 completa, las cinco precisiones con su recomendación y una decisión escrita sobre L-10 y L-11, está indexada en `02-DOCS/wiki/index.md` (`grep -n "importacion-excel" 02-DOCS/wiki/index.md` da una fila) y `npx @ericrisco/rsc risk 02-DOCS/wiki/pmo/importacion-excel.md` da tier 0 | — | Constitución 24; AC4, AC5; EDGE-2 | 0 |
| T202 |  | **G1 — puerta del responsable:** aprobación escrita de la página de T201 (o sus cambios) | registro con fecha en `02-DOCS/wiki/sdd/progress/pmo-importacion.md` («Página `importacion-excel.md` aprobada el AAAA-MM-DD por el responsable») y `status` de la página en `approved`; **ninguna tarea de fusión (T206, T209, T210) ni de núcleo que cite la página empieza antes** | T201 | Constitución 24; AC4 | 0 |
| T203 | [P] | Cambios aditivos fuera del módulo: (1) `weightsSource: 'libro' \| 'estándar' \| 'copia'` en `ProjectContent`, en `readWorkbook` (`readParams` y el constructor de `read-workbook.ts:885`) y en `normalize.ts` (copia JSON = `'copia'`), igual que `rangesSource`; (2) exportar de `domain/control-points.ts` la función `suggestedApproversFor(n)` (todos los textos que `controlPoints()` puede escribir como aprobador de ese PC, incluido « + Comité Directivo» en PC3 y PC5), derivada de la tabla `APPROVERS` y de la misma constante del sufijo que pasa a usar `controlPoints()`, sin cambiar el comportamiento de `controlPoints()` ni de `export/sheets.ts` | `npx vitest run src/modules/pmo/portfolio src/modules/pmo/domain/control-points.test.ts src/modules/pmo/export src/modules/pmo/ui/portfolio` verde, con pruebas nuevas que fijan `weightsSource` en un libro con pesos válidos (`'libro'`), en uno sin ellos (`'estándar'`) y en una copia JSON (`'copia'` con pesos válidos; `'estándar'` si la copia no los trae, como `rangesSource`), que `suggestedApproversFor(3)` contiene `'Patrocinador'`, `'Comité Directivo'` y `'Patrocinador + Comité Directivo'`, que cada `controlPoints(...)[i].approvers` posible (tres niveles, con y sin ancla en 5) está en `suggestedApproversFor(n)`, y que el export sigue idéntico; los constructores de `ProjectContent` actualizados: `read-workbook.ts`, `normalize.ts`, `ui/portfolio/test-fixtures.ts` y los objetos literales de `aggregate.test.ts`, `golden.test.ts`, `normalize.test.ts` y `ProjectTab.test.tsx` (`grep -rn "rangesSource:" src` y `grep -rn "weightsSource" src` dan los mismos archivos, salvo el modelo); `npx tsc --noEmit -p .` limpio | — | AC10; AC2 | 1 |
| T204 |  | Ampliar `buildWorkbook` con los libros de importación: original con varios proyectos, IDs de elemento repetidos y vacíos, beneficios con el mismo nombre, PC con aprobador sugerido (también la variante « + Comité Directivo» de PC3/PC5) y PC parcial, `status` Activo y Cerrado, pesos y rangos distintos, `.xlsm`/`.xls`/dañado/grande, proyecto con ID inválido | `npx vitest run src/modules/pmo/portfolio/test-fixtures.test.ts` verde: cada libro nuevo lo relee `exceljs`/`readWorkbook` con los proyectos y avisos esperados (una afirmación por caso nuevo); el aprobador sugerido llega **tal cual** del lector (la regla es de la importación) | T202, T203 | AC1, AC4, AC5, AC10, AC11, AC12 (infraestructura); EDGE-1, EDGE-4 | 1 |
| T239 | [P] | `IdService` aditivo en `src/modules/pmo/main/ids.ts`: `folderIds()` (IDs que ocupa la carpeta, una lectura, reutiliza la privada `publishedIds`) y la función pura exportada `nextFreeId(used)`; `proposeId()` pasa a usar `nextFreeId` sin cambiar su resultado. Pruebas primero (rojo → verde en esta tarea) | `npx vitest run src/modules/pmo/main/ids.test.ts` verde, rojo primero: `folderIds()` devuelve los IDs de copias legibles y los leídos del nombre de una ilegible, `NoTeamFolder` sin carpeta, y lee la carpeta **una sola vez** por llamada (contador en `readCopies` inyectado); `nextFreeId(['P-001','P-007'])` = `P-008`, con `P-999` da `NoIdsLeft`, ignora textos sin formato `P-###`; las pruebas existentes de `proposeId`, `isAvailable` y `reassignId` siguen verdes sin tocarlas; `npx @ericrisco/rsc risk src/modules/pmo/main/ids.ts` da tier 1 (corrido el 2026-12-06) | — | AC3, AC8 (IDs sin choques, sin un escaneo por proyecto); R7 | 1 |

**T201 — Interfaces**
- Consumes: plan §4.2 (tabla de «vacío») y §4.3 (tabla de identidad); `model.ts`, `repository.ts`, `ProjectsList.tsx` para verificar cada campo.
- Produces: la página aprobada, que es la **fuente vinculante** de `empty`, `keys`, `plan`, `guard` y `reasons` (cada una la cita en su cabecera).

**T203 — Interfaces**
- Consumes: `readParams` (`read-workbook.ts:603-622`), `normalize.ts:74-97`, `APPROVERS` y la regla del sufijo (`control-points.ts:56-84, 108-109`).
- Produces: `ProjectContent.weightsSource: 'libro' | 'estándar' | 'copia'` (`'libro'` si los pesos salieron de la hoja Clasificación o de Parámetros del libro; `'estándar'` si el lector rellenó con el estándar; `'copia'` en la copia JSON de `normalize.ts`); y en `src/modules/pmo/domain/control-points.ts`: `export function suggestedApproversFor(n: ControlPointNumber): readonly string[]` (los textos de los tres niveles para ese PC y, para PC3 y PC5, las variantes de Simple y Estándar con `' + Comité Directivo'`), más la constante del sufijo que comparte con `controlPoints()`. **No** se exporta `APPROVERS`. La cita T206.

**T239 — Interfaces**
- Consumes: `IdServiceDeps.readCopies()` y la privada `publishedIds(content)` de `src/modules/pmo/main/ids.ts`; `repo.listIds()`.
- Produces (aditivo, §3.3): `IdService.folderIds(): IdResult<ReadonlySet<string>>` (una lectura; `NoTeamFolder` sin carpeta) y `export function nextFreeId(used: Iterable<string>): IdResult<string>` (pura; máximo `P-###` de `used` + 1; `NoIdsLeft` si pasa de 999; ignora textos sin formato). `proposeId()`, `findIdConflicts()`, `reassignId()` e `isAvailable()` conservan firma y comportamiento. La usan T208, T210, T217 y T219.

### Bloque B — núcleo puro de importación (tras G1)

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T205 |  | Definir los tipos del contrato en `src/modules/pmo/import/types.ts` (`ImportPreview`, `ProjectPreview`, `Line`, `DiffLine`, `Notice`, `Selection`, `ImportPlan`, `ImportWrite`, `ImportResult`, `ImportSession`, `UndoRecord`, `ImportOutcome`, `ImportErrorCode`, `ImportStatus`), tal como en §3.1–§3.4 y §4 | `npx tsc --noEmit -p .` limpio y `npx vitest run src/modules/pmo/import/types.test.ts` verde (pruebas de tipos con `expectTypeOf` sobre la forma de `Selection`, `ImportResult`, `ImportPlan` y `ProjectPreview.state`) | T202 | AC6 (DTO de solo texto) | 1 |
| T206 | [P] | `empty` y `keys` con sus pruebas: «vacío» por campo (tabla de la página), comparación «mismo valor», aprobador sugerido = no capturado (con `suggestedApproversFor`; se aplica aquí y **no** en el lector), identidad de hito/RAID/prueba por ID normalizado, beneficio por nombre normalizado, PC por número, ID repetido y sin ID | `npx vitest run src/modules/pmo/import/empty.test.ts src/modules/pmo/import/keys.test.ts` verde, primero **rojo** (se registra la salida) y luego verde; una prueba por fila de §4.2: `0` presupuesto no es vacío, `Activo` no es vacío, PC `Pendiente`/`No aplica` sí lo son, grupo de complejidad tecnológica vacío solo con los tres en `null/false/null`; aprobador `'Patrocinador + Comité Directivo'` en PC3 y `' patrocinador '` cuentan como no capturados, `'Ana Pérez'` sí es capturado; mutación de control: invertir `isEmpty` o la comparación de clave hace fallar estas pruebas | T202, T203, T205 | AC4, AC5; EDGE-2 | 1 |
| T207 | [P] | `reasons`: todos los textos de motivo, aviso y etiquetas en español (`NotXlsx`, `FileTooBig`, `Unreadable`, `NoProjects`, `TargetNotInBook`, conflicto, inválido, descartes, borrador sin guardar, pesos distintos, `UndoStale`, `NothingToUndo`, `CannotUnpublish`) y `formatValue` (recorte a 200 caracteres con «…» y formato es-ES, §3.2) | `npx vitest run src/modules/pmo/import/reasons.test.ts` verde: ningún texto contiene ruta, `Error:`, `undefined` ni HTML, y todos están en español; los textos coinciden con los de la página aprobada; `formatValue` de un texto de 250 caracteres da 200 caracteres terminados en «…», `420000` da `420.000`, `3.37` da `3,37` y una fecha da `AAAA-MM-DD` | T202, T205 | AC8, AC10, AC11, AC12 | 1 |
| T208 | [P] | Pruebas **rojas** de `planImport` (tabla de casos fijos de §5: `Activo` contra `Cerrado`, PC parcial, grupo de complejidad tecnológica, beneficios del mismo nombre, elemento sin ID al crear y al completar, ID repetido en el libro, cero y vacío en presupuesto, aprobador sugerido con y sin sufijo; estados `new/exists/conflict/invalid/upToDate`; `choices` por estado y modo según la tabla de §3.2; `proposedId` sin choques) y el generador con semilla fija (PRNG propio, 200 casos, semilla impresa al fallar) | `npx vitest run src/modules/pmo/import/plan.test.ts` **falla porque `planImport` no existe** (se registra la salida) y el generador produce el mismo conjunto con la misma semilla | T202, T204, T205, T239 | AC3, AC4, AC5, AC8, AC10, AC12; EDGE-2, EDGE-4 | 1 |
| T209 | [P] | `guard`: `guardSections` corre `validateSection` con `stored`; descarta el campo o elemento añadido que no valida con aviso, revalida (máx. dos pasadas) y descarta la sección entera si sigue sin validar | `npx vitest run src/modules/pmo/import/guard.test.ts` verde con cuatro casos: fecha fin anterior al inicio al llenar solo una (se descarta el campo llenado), ID de elemento vacío, ID repetido, PC repetido; los datos viejos de la app no congelan la sección; mutación de control: quitar la segunda pasada o `stored` hace fallar | T206, T207 | AC4 (nada inválido llega a la base), AC12; EDGE-4 | 1 |
| T210 |  | Implementar `planImport`: estado por proyecto, `choices` (tabla de §3.2), `fills`, `adds`, `differs`, `notices` (`quality`/`params`/`dropped`/`draft`/`ids`), borrador sin guardar descarta su sección con aviso, tope de 200 líneas por grupo con `truncated`, valores con `formatValue`, pesos y rangos distintos solo si `weightsSource = 'libro'`, `proposedId` con `nextFreeId` sobre `AppView.folderIds` ∪ app ∪ libro | `npx vitest run src/modules/pmo/import/plan.test.ts` pasa de rojo (T208) a verde; mismo libro más mismo estado da el mismo plan; la segunda planificación del mismo libro sobre el resultado da `upToDate` y `nothingToImport`; un valor de 250 caracteres sale en `Line.value` con 200 y «…», y un presupuesto `420000` como `420.000`; dos conflictos del mismo libro reciben IDs distintos que no chocan con un `new` del libro | T208, T209, T239 | AC1, AC3, AC4, AC5, AC8, AC10, AC12; EDGE-1 a EDGE-5 | 1 |
| T211 |  | Implementar `composeWrites`: del plan y una `Selection`, las secciones **enteras** ya fusionadas (`complete`, con `before`) o el proyecto entero (`create`), con el ID asignado | `npx vitest run src/modules/pmo/import/compose.test.ts` verde: `complete` conserva cada valor y elemento existente en su posición, agrega solo IDs nuevos y trae `before` igual a las secciones previas; `create` con `assignedId` usa ese ID | T210 | AC4, AC5, AC7 (`before`) | 1 |
| T212 |  | Propiedad AC4 pura («ningún valor existente cambia»: 200 casos con semilla, las seis afirmaciones de §5) con mutación de control, y cierre del bloque B | `npx vitest run src/modules/pmo/import` verde incluyendo `plan.property.test.ts`; mutación de control registrada en `progress/pmo-importacion.md`: invertir `isEmpty` en `empty` y la comparación de clave en `keys` y `plan` hace fallar la propiedad (rojo) y al revertir vuelve a verde; `npx vitest run --coverage src/modules/pmo/import` con ≥ 80 % de líneas | T211 | AC4, AC5; EDGE-2 | 1 |

**T205 — Interfaces**
- Produces (copiar tal cual; §3.1–§3.3 y §4):
  `Selection = { sourceId: string, action: 'create' | 'complete' | 'newId' }`;
  `ImportPreview = { token, file: string, mode: 'create' | { complete: ProjectId }, bookWarnings: string[], projects: ProjectPreview[], nothingToImport: boolean }`;
  `ProjectPreview = { sourceId, name, state: 'new' | 'exists' | 'conflict' | 'invalid' | 'upToDate', choices: ('create' | 'complete' | 'newId')[], proposedId?: ProjectId, reason?: string, summary?: { general, classification, controlPoints, milestones, raid, tests, benefits: counts } /* new y conflict; también exists cuando ofrece newId: lo que crearía «Crear con ID nuevo» (aditivo, G2 punto 4) */, fills: Line[], adds: Line[], differs: DiffLine[], notices: Notice[], truncated: { fills, adds, differs, notices: n } }`;
  `Line = { section, label, value: string }`; `DiffLine = { section, label, app: string, book: string }`; `Notice = { kind: 'quality' | 'params' | 'dropped' | 'draft' | 'ids', text }`;
  `ImportWrite = { kind: 'create', id, data: SectionRows } | { kind: 'complete', id, sections: Partial<SectionRows>, before: Partial<SectionRows> }`;
  `ImportResult = { applied: { sourceId, id, kind: 'created' | 'completed', filled: n, added: n, publication: 'Publicado' | 'Pendiente de publicar' }[], failed: { sourceId, reason }[], undoAvailable: boolean }`;
  `ImportSession = { token, mode, fileName, content: ProjectContent[], revision, expiresAt }`;
  `UndoRecord = { revisionAfter: number, entries: ({ kind: 'created', id } | { kind: 'completed', id, before: Partial<SectionRows> })[] }`;
  `ImportPlan = { sourceId: string, state: ProjectPreview['state'], choices: Selection['action'][], preview: ProjectPreview /* sin token */, create: SectionRows | null, complete: { sections: Partial<SectionRows>, before: Partial<SectionRows> } | null, proposedId: ProjectId | null }` (§3.3);
  `ImportOutcome<T> = { ok: true, value: T } | { ok: false, code: ImportErrorCode, message?: string }`;
  `ImportErrorCode = 'NoTeamFolder' | 'NotXlsx' | 'FileTooBig' | 'Unreadable' | 'NoProjects' | 'TargetNotInBook' | 'PreviewExpired' | 'PreviewStale' | 'InvalidSelection' | 'NothingToUndo' | 'UndoStale' | 'CannotUnpublish' | 'Unexpected'`;
  `ImportStatus = { undo: { created: ProjectId[], completed: ProjectId[] } | null }`.

**T206 — Interfaces**
- Consumes: `suggestedApproversFor(n: ControlPointNumber): readonly string[]` (T203); la página aprobada (T202); `ProjectContent` de `src/modules/pmo/portfolio/model.ts`; `GeneralData`, `ClassificationData`, `ControlPointRecord` y demás de `src/modules/pmo/model.ts`. La regla del aprobador vive aquí, no en `readWorkbook` (§4.2).
- Produces: las firmas de `empty` y `keys` **no están fijadas en el plan §3** (son internas del módulo): las fija la prueba roja de esta tarea y las cita T208/T209/T210 por nombre de exportación; no se inventan aquí.

**T208 — Interfaces**
- Consumes (firmas que la prueba roja usa sin que existan aún): `planImport(book: ProjectContent[], app: AppView, params: TeamParams, mode: 'create' | { complete: ProjectId }) -> ImportPlan[]` con `AppView = { projects: Project[], folderIds: ReadonlySet<ProjectId>, draftSections(id): Section[] }` (§3.3, la implementa T210); `ImportPlan`, `ProjectPreview`, `Selection` (T205); `nextFreeId` (T239); `TeamParams` (`src/modules/pmo/domain/types.ts`), `Project` y `Section` (`src/modules/pmo/model.ts`); libros de `buildWorkbook` leídos con `readWorkbook(bytes: Uint8Array, fileName: string): Promise<ReadResult>` (T204).
- Produces: `src/modules/pmo/import/test-generator.ts` (solo pruebas): `createRng(seed: number): () => number` y `randomCase(rng: () => number): { app: Project, book: ProjectContent }`, más `CASES = 200`; lo reutilizan T212 y T222.

**T209 — Interfaces**
- Consumes: `validateSection` y `SECTION_SCHEMAS` (existentes); `empty`/`keys` (T206); textos de `reasons` (T207).
- Produces: `guardSections(project-or-empty, candidate: Partial<SectionRows>) -> { sections, dropped: Notice[] }`.

**T210 — Interfaces**
- Consumes: `empty`, `keys` (T206), `reasons` (T207), `guardSections` (T209), tipos (T205), `ProjectContent.weightsSource` (T203).
- Consumes además: `nextFreeId(used: Iterable<string>): IdResult<string>` (T239) y `formatValue` (T207).
- Produces además (aditivo, G2 punto 4): `preview.summary` = `summaryOf(create)` también en `exists` cuando `choices` incluye `newId` (no en `upToDate`, `invalid` ni en `exists` sin `newId`); `fills`/`adds`/`differs` siguen siendo lo que haría «Completar el existente».
- Produces: `planImport(book: ProjectContent[], app: AppView, params: TeamParams, mode: 'create' | { complete: ProjectId }) -> ImportPlan[]` con `AppView = { projects: Project[] /* con sus 7 secciones */, folderIds: ReadonlySet<ProjectId>, draftSections(id): Section[] }` e `ImportPlan` de T205; nunca lee reloj ni disco; `create` y `complete` ya validados por `guardSections`; `choices` según la tabla de §3.2.

**T211 — Interfaces**
- Produces: `composeWrites(plan: ImportPlan, selection: Selection, assignedId?: ProjectId) -> ImportWrite`; `complete` lleva las secciones enteras fusionadas y `before` las mismas secciones previas.

**T212 — Interfaces**
- Consumes: `createRng`, `randomCase`, `CASES` (T208); `planImport` (T210); `composeWrites` (T211); las exportaciones de `empty` y `keys` que fijó T206 (para las afirmaciones (1) y (4) de §5); `validateSection` (`src/modules/pmo/main/validation.ts:234`).
- Produces: `src/modules/pmo/import/plan.property.test.ts` (sin exportaciones) y el registro de la mutación de control en `progress/pmo-importacion.md`.

### Bloque C — persistencia, servicio, ranura y deshacer

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T213 | [P] | Pruebas **rojas** de `repo.writeImport` con SQLite real en archivo temporal: `create` inserta el proyecto con sus secciones, `complete` reescribe solo las secciones dadas con los escritores existentes, `remove` borra proyecto, hijos y borradores; una sola transacción (`BEGIN IMMEDIATE`) con ROLLBACK si falla el tercero de un lote; no toca borradores de `complete`; sube `updated_at`; no cambia la publicación | `npx vitest run src/modules/pmo/main/repository.test.ts -t writeImport` **falla porque `writeImport` no existe** (salida registrada) | T205 | AC1, AC4, AC7, AC12; EP-1 | 1 |
| T214 |  | Implementar `repo.writeImport` (y `remove`) | las pruebas de T213 en verde; **mutación de control**: quitar el ROLLBACK o escribir fuera de la transacción hace fallar «un fallo a media escritura no deja nada»; ≥ 80 % de líneas en los métodos nuevos; revisión de datos (skill `review`) sin hallazgos abiertos | T213 | AC1, AC4, AC7, AC12; EP-1 | 1 |
| T215 | [P] | Exponer `refresh` en la interfaz del servicio (`service.refresh(id)`), sin cambiar su comportamiento | `npx vitest run src/modules/pmo/main/service.test.ts` verde con una prueba nueva: `refresh` recalcula, deja «Pendiente de publicar» y publica; sin carpeta deja «Pendiente»; las pruebas existentes siguen verdes | T202 | AC9, AC13 | 1 |
| T216 | [P] | `ImportSession` (ranura única en memoria): token con `crypto.randomUUID` inyectable, contenido leído, revisión de datos, caducidad de 15 min, reemplazo en cada `inspect`; se borra **solo** con `clear()` (que el servicio llama cuando un `apply` aplicó algo), al reemplazarse o al caducar; leerla no la consume | `npx vitest run src/modules/pmo/import/session.test.ts` verde con reloj falso, primero rojo: token ajeno o caducado no existe (`PreviewExpired`), un `inspect` nuevo reemplaza la ranura anterior, **dos `get(token)` seguidos devuelven la misma ranura** (base de «Importar los demás»), tras `clear()` el token ya no existe, la ranura no devuelve nunca el contenido del libro por una interfaz pública, solo lo entrega al servicio; revisión de seguridad (skill `review`, lente `refuter-security`) sin hallazgos abiertos | T205 | AC6, AC11, AC12 (token); seguridad 16, 4c | 2 |
| T217 | | `ImportService.inspect` (rojo → verde en esta tarea) y **la fuente de la revisión de datos del servicio**: `createImportService(deps)` con `revision(): number` inyectada (el servicio solo la lee; en pruebas, un contador falso que imita a `handle`); extensión `.xlsx` sin distinguir mayúsculas y `stat` ≤ 10 MB antes de leer bytes (los implementa T217 en el `readBook` real, `import/read-book.ts`, y los prueba contra archivos reales en disco: `.xlsm`, `.xls`, vacío y de más de 10 MB; T226 solo lo conecta), `readWorkbook`, una sola llamada a `ids.folderIds()`, `planImport`, ranura (con `revision()`), `ImportPreview`; cancelar el cuadro = `{ canceled: true }`; `target` ofrece solo el proyecto del libro con el mismo ID; precondición carpeta del equipo (`NoTeamFolder`) solo en modo crear; **no escribe nada** | `npx vitest run src/modules/pmo/import/service.test.ts -t inspect` verde, rojo primero: **volcado de todas las tablas idéntico antes y después, lista y `mtime` de la carpeta del equipo sin cambios y cero temporales** (AC6); `NotXlsx`, `FileTooBig`, `Unreadable(motivo)` y `NoProjects` con mensaje en español sin ruta, base y carpeta intactas (AC11, EDGE-1); `TargetNotInBook`; modo completar sin carpeta del equipo funciona y en modo crear da `NoTeamFolder`; con 50 proyectos en el libro `readCopies` se llama una vez; la ranura guarda el valor de `revision()` del momento; libro con pesos distintos da el aviso `params` y `params.get` no cambia; revisión de seguridad (lente `refuter-security`) sin hallazgos abiertos | T210, T204, T216, T239 | AC6, AC8, AC10, AC11; EDGE-1 | 1 |
| T218 | | Pruebas **rojas** de `ImportService.apply` con SQLite, carpeta del equipo y publicador reales: crear dos de un libro (AC1), conflicto con `complete`/`newId` y sin acción no se escribe (AC3), ID ocupado por copia ajena solo admite `newId` y `complete` falla con motivo (AC8), H-01 distinto y H-02 nuevo (AC5), **secuencia de dos llamadas con el mismo token** (AC12, EP-1): primero `continueOnFailure = false` con un fallo forzado → nada escrito, `applied` vacío, ranura viva y revisión sin cambio; luego, con el **mismo token**, `continueOnFailure = true` → se aplican los demás y el fallido sigue en `failed`; una tercera llamada con ese token da `PreviewExpired`; `PreviewExpired`/`PreviewStale`/`InvalidSelection` (incluido `sourceId` repetido), recálculo con el estado **actual** (cambio entre `inspect` y `apply`), `UndoRecord.revisionAfter = revision() + 1` tras aplicar algo, proyecto cerrado se completa sin reabrirse (EDGE-3), base vacía y proyectos de otros autores (EDGE-5), copia publicada válida contra `publishedCopyV1Schema` | `npx vitest run src/modules/pmo/import/service.test.ts -t apply` **falla porque `apply` no existe** (salida registrada) | T217, T211, T214, T215 | AC1, AC3, AC5, AC8, AC12, AC13; EDGE-3, EDGE-5; EP-1 | 1 |
| T219 | | Implementar `ImportService.apply` (síncrono, **sin ningún `await`**): valida token y `slot.revision === revision()`, recalcula el plan (una lectura de `ids.folderIds()` en modo crear), `composeWrites`, `writeImport` (una transacción o una por proyecto según `continueOnFailure`), llama a `refresh` por cada proyecto aplicado, y **solo si algo se aplicó** guarda el `UndoRecord` con `revisionAfter = revision() + 1` y borra la ranura; devuelve `ImportResult` | las pruebas de T218 en verde; el ID final de `newId` sale de `nextFreeId` sobre la carpeta leída al aplicar ∪ app ∪ libro y no choca con otro proyecto del libro; `refresh` deja «Pendiente de publicar» si falla la carpeta; `grep -n "await" src/modules/pmo/import/service.ts` no da ninguna línea dentro de `apply`; revisión de seguridad (lente `refuter-security`) sobre selección y recálculo sin hallazgos abiertos | T218 | AC1, AC3, AC5, AC8, AC12, AC13; EDGE-3, EDGE-5; EP-1 | 1 |
| T220 | | Pruebas **rojas** de `ImportService.undo` y `status`: tras deshacer, `sameProjectData(repo.get(id), antes)` (comparador de §5, sin diferencias aceptadas) en lo completado, o el proyecto no existe (creado) (AC7); la copia publicada coincide con el estado restaurado y lo creado ya no tiene copia (AC9); orden «Pendiente → retirar copia → borrar»; si una copia no se puede retirar se aborta TODO, se republica lo ya retirado (`CannotUnpublish`) y el `UndoRecord` se conserva; sin carpeta, `pending` y «Pendiente de publicar»; carpeta que desaparece a mitad; `NothingToUndo`; `UndoStale` cuando `revision()` ≠ `revisionAfter`; el `UndoRecord` se borra al deshacer; `status()` devuelve el deshacer mientras `revision() === revisionAfter` (aunque pasen otras operaciones de solo lectura) y `null` tras un cambio de revisión o sin registro | `npx vitest run src/modules/pmo/import/service.test.ts -t undo` y `… -t status` **fallan porque `undo` y `status` no existen** (salida registrada) | T219 | AC7, AC9 | 1 |
| T221 | | Implementar `ImportService.undo` (síncrono, sin `await`) y `status`, con la guarda `record.revisionAfter === revision()` sobre la función inyectada en T217 (aquí no se crea ningún contador) | las pruebas de T220 en verde; **mutación de control** registrada: quitar la guarda por revisión o invertir el orden «retirar copia → borrar» hace fallar; ≥ 80 % de líneas en el servicio; revisión de datos (skill `review`) sin hallazgos abiertos | T220 | AC7, AC9 | 1 |
| T222 | [P] | Propiedad AC4 contra la **base real** (mismo generador de T208; capa con base de §5): las seis afirmaciones con `writeImport` y releyendo con `repo.get`, idempotencia y `validateSection` sobre el resultado; AC10 `params.get` idéntico antes y después | `npx vitest run src/modules/pmo/import/plan.db.property.test.ts` verde (200 casos con semilla impresa) y mutación de control: invertir «vacío» en `empty` la hace fallar | T221, T212 | AC4, AC5, AC10; EDGE-2 | 1 |
| T223 | [P] | Round-trip y coherencia: exportar con la app, `readWorkbook`, crear, y comparar `repo.get` con el origen usando `sameProjectData` de §5 (secciones de AC2; solo se aceptan las diferencias (a)–(c) de §5, cada una con su prueba nombrada) sobre `fixtures/excel-exportado-v1/P-001.xlsx` y un proyecto grande (con un ancla en 5 para cubrir « + Comité Directivo»); nivel, salud y próximo PC del importado igual a `summarize` del mismo libro con parámetros iguales; con parámetros distintos hay aviso `params` | `npx vitest run src/modules/pmo/import/roundtrip.test.ts` verde; una diferencia fuera de (a)–(c) hace fallar (prueba con una alteración a mano); la lista de diferencias aceptadas copiada en `progress/pmo-importacion.md` | T221 | AC2, AC13; EDGE-4 | 1 |
| T224 | | Cierre del bloque C: gates y rendimiento | `npx vitest run` completo, `npx vitest run --coverage src/modules/pmo/import src/modules/pmo/main` con ≥ 80 % de líneas en `import/`, en los métodos nuevos del repositorio, en `ids.ts` y en el servicio; `npm run perf` verde con `src/modules/pmo/import/perf.perf.ts`: un libro de 200 proyectos produce su vista previa en ≤ 5 s y se aplica en ≤ 5 s | T222, T223 | AC1 a AC13 (por debajo de la interfaz) | 1 |

**T213 — Interfaces**
- Consumes: `ImportWrite` (T205); `createProjectRepository(db, now)` de `src/modules/pmo/main/repository.ts`, `openDatabase`, `migrate` y `pmoMigrations` (como las pruebas existentes de `repository.test.ts`); `SectionRows` de `src/modules/pmo/model.ts`.
- Produces: las pruebas rojas contra `repo.writeImport(writes: (ImportWrite | { kind: 'remove', id: ProjectId })[]): void` (la firma de T214).

**T214 — Interfaces**
- Consumes: `ImportWrite` (T205) y los escritores de sección existentes de `repository.ts`.
- Produces: `repo.writeImport(writes: (ImportWrite | { kind: 'remove', id })[]) -> void` (lanza tras ROLLBACK); `BEGIN IMMEDIATE`, una transacción por llamada; `remove` borra proyecto, hijos y borradores; sin llamada suelta `removeProject`.

**T215 — Interfaces**
- Produces: `service.refresh(id: ProjectId)` en la interfaz del servicio (hoy interno, `const refresh` en `main/service.ts`): recalcula, instantánea, `Pendiente`, publica.

**T216 — Interfaces**
- Consumes: `ImportSession` (T205).
- Produces: `createImportSession(deps: { now(): number, newToken(): string }): { open(input: { mode, fileName, content: ProjectContent[], revision: number }): string /* token */, get(token: string): ImportSession | null /* null = no existe o caducó → PreviewExpired; no consume */, clear(): void }`; una ranura; caducidad 15 min desde `open`; `open` reemplaza la anterior. Solo el servicio la usa; nada de esto cruza el IPC.

**T217, T219, T221 — Interfaces**
- Consumes (§3.4, todo inyectable): `createImportService(deps: ImportServiceDeps)` con `ImportServiceDeps` **copiado de §3.4** (`repo: Pick<ProjectRepository, 'get' | 'listIds' | 'getDraft' | 'setPublication' | 'writeImport'>`, `ids: Pick<IdService, 'folderIds'>` (T239), `refresh(id): ServiceResult<ProjectView>` (T215), `unpublish(id): boolean`, `teamParams(): TeamParams`, `hasTeamFolder(): boolean`, `readBook(path)`, `chooseWorkbook(): Promise<string | null>` (se conecta a `Dialogs.chooseWorkbook` en T226), **`revision(): number`** (la fuente se define en T217: el servicio solo la lee; en pruebas, un contador falso que la prueba sube como lo haría `handle`; T226 la conecta a `dataRevision`), `now(): number`, `newToken(): string`); `planImport` (T210), `composeWrites` (T211), `repo.writeImport` (T214), `createImportSession` (T216), `nextFreeId` (T239), `readWorkbook` (`read-workbook.ts:837`).
- Produces (§3.4): `inspect(args: { target: ProjectId | null }): Promise<ImportOutcome<ImportPreview | { canceled: true }>>`; `apply(args: { token: string, selections: Selection[], continueOnFailure: boolean }): ImportOutcome<ImportResult>` (síncrono); `undo(): ImportOutcome<{ restored: ProjectId[], removed: ProjectId[], pending: ProjectId[] }>` (síncrono); `status(): ImportOutcome<ImportStatus>`. Lectura de la revisión: `inspect` guarda `revision()`; `apply` compara al empezar y, si aplicó algo, `revisionAfter = revision() + 1`; `undo`/`status` comparan con `revisionAfter` (§3.1). Errores: `inspect` → `NoTeamFolder | TargetNotInApp | NotXlsx | FileTooBig | Unreadable | NoProjects | TargetNotInBook | Unexpected`; `apply` → `PreviewExpired | PreviewStale | InvalidSelection | NoTeamFolder | Unexpected`; `undo` → `NothingToUndo | UndoStale | CannotUnpublish`; `status` no falla salvo `Unexpected`.

**T218, T220, T222, T223 — Interfaces**
- Consumes: lo mismo que T217/T219/T221 (bloque de arriba) con dependencias **reales**: `createProjectRepository` sobre SQLite en archivo temporal, `createPublisher` y `createIdService` sobre una carpeta del equipo temporal, `buildWorkbook` (T204) escrito a un `.xlsx` temporal, `publishedCopyV1Schema`; un contador falso `let rev = 0; const revision = () => rev` que la prueba incrementa tras cada operación que cambió datos, como `handle`.
- T220 y T223 consumen además `sameProjectData(a: Project, b: Project, opts?: { ignoreId?: boolean, accept?: ('approverSuggested' | 'techForcedEqualsDerived' | 'benefitStatusFree')[] }): { equal: boolean, differences: string[] }` en `src/modules/pmo/import/test-compare.ts` (solo pruebas; comparador de §5). Lo crea **T220**; T223 lo reutiliza con `accept`.
- T222 consume `createRng`, `randomCase`, `CASES` (T208) y las afirmaciones de T212.
- T223 consume `exportProjectToXlsx` (`src/modules/pmo/export`), `readWorkbook` y `summarize(projects: PortfolioProject[], opts: SummaryOptions): Summary` (`src/modules/pmo/portfolio/aggregate.ts:686`) sobre el `PortfolioProject` del mismo libro.
- Produces: solo pruebas (`service.test.ts`, `plan.db.property.test.ts`, `roundtrip.test.ts`) y `test-compare.ts`. T218 fija además `ImportResult.notApplied: string[]` (§3.1, aditivo): los válidos sin escribir con `continueOnFailure = false` y algún fallo.

### Bloque D — contrato IPC (23 → 27)

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T225 | [P] | Superficie del contrato, pruebas primero: `OPERATIONS` +4 (`import.inspect`, `import.apply`, `import.undo`, `import.status`) y `DATA_CHANGING_OPERATIONS` en `channels.ts`; esquemas `zod` en `ARGS` **como tuplas** según §3.1 (`z.tuple([z.strictObject(...)])` para `inspect`/`apply`, `z.tuple([])` para `undo`/`status`); códigos nuevos en `MESSAGES`; `PulseApi.import` y `createPulseApi`; tipos de `Client.import` y DTO en `renderer/api.ts`; grupo `import` de `fakeClient`; `Dialogs.chooseWorkbook` (firma, y en cada `Dialogs` construido a mano en `api.test.ts` y `main.ts`). Si el mapa de manejadores es exhaustivo, el manejador es provisional y responde `Unexpected` hasta T226. **Esta es la única tarea que edita el título y la tabla `BAD` de `src/main/api.test.ts`** | `npx vitest run src/main/api.test.ts src/preload` verde: la tabla `BAD` tiene al menos una fila por cada operación nueva y rechaza argumentos de más, `selections` vacía o con más de 200, `action` desconocida, `token` no cadena, `target` mal formado, un argumento cualquiera en `undo`/`status` (cada rechazo con mensaje en español); el título dice «cubre las 27 operaciones»; el renderer solo importa **tipos** del DTO, nunca `plan` (`grep -rn "import/plan" src/renderer` sin resultados); revisión de seguridad (lente `refuter-security`) sobre los esquemas sin hallazgos abiertos | T205 | AC6, AC11 | 1 |
| T226 |  | Conectar los manejadores al `ImportService` creado en `wire(db)` (por base); el contador `dataRevision` en `createApp` y su incremento en `handle` según §3.1 (tras `await handlers[…]` y tras `rebuild()`, solo con respuesta `ok` y operación en `DATA_CHANGING_OPERATIONS`; `import.apply` solo con `applied` no vacío); `revision: () => dataRevision` al servicio; `dialog.showOpenDialog` con `properties: ['openFile']` y filtro `.xlsx` en `main.ts` | `npx vitest run src/main/api.test.ts` verde de punta a punta con diálogos inyectados: `inspect` → `apply` → `status` (ofrece) → `undo` **sin nada en medio funciona** (el `UndoRecord` no nace obsoleto); un `projects.update` entre `inspect` y `apply` da `PreviewStale` y entre `apply` y `undo` da `UndoStale` (y `status` deja de ofrecer); un `apply` con fallo y `applied` vacío **no** sube la revisión y la segunda llamada con el mismo token aplica los demás; `params.save`, borradores, publicación, `import.inspect` e `import.status` **no** suben la revisión; `recovery.rebuild` deja un `ImportService` vacío; ninguna respuesta lleva rutas ni el contenido del libro; revisión de seguridad (lente `refuter-security`) sin hallazgos abiertos | T225, T221 | AC1, AC6, AC7, AC11, AC12 | 1 |
| T227 |  | Actualizar los sitios que contaban 23 **fuera de `api.test.ts`** (ese lo hace T225) y el stub del cuadro del e2e: `e2e/harness.ts` sustituye `dialog.showOpenDialog` para `openFile` con una cola de rutas (hoy solo `openDirectory`); `e2e/seguridad.e2e.ts` (23 → 27); el comentario de `portfolio-prefs.ts`; cierre del bloque D | `grep -rn "23 operaciones\|toHaveLength(23)\|plan fija 23" src e2e` sin resultados; `npx vitest run` completo verde; `npm run e2e -- seguridad` verde con `OPERATIONS` en 27; una prueba del `harness` (o el primer paso de T236) abre el cuadro sustituido y recibe la ruta encolada | T226 | Infraestructura de AC1, AC7 y AC15 (el stub del cuadro que usa T236); constitución 16 (superficie IPC contada) | 1 |

**T225 — Interfaces**
- Consumes: los tipos de T205 (`ImportPreview`, `ProjectPreview`, `Selection`, `ImportResult`, `ImportStatus`, `ImportErrorCode`); `projectId` y la convención de tuplas de `ARGS` (`src/main/api.ts:153, 172-196`).
- Produces (§3.1): `window.pulse.import.inspect(args: { target: ProjectId | null }) -> Promise<IpcResult<ImportPreview | { canceled: true }>>`; `window.pulse.import.apply(args: { token: string, selections: Selection[], continueOnFailure: boolean }) -> Promise<IpcResult<ImportResult>>`; `window.pulse.import.undo() -> Promise<IpcResult<{ restored: ProjectId[], removed: ProjectId[], pending: ProjectId[] }>>`; `window.pulse.import.status() -> Promise<IpcResult<ImportStatus>>`; `Dialogs.chooseWorkbook(): Promise<string | null>`; `export const DATA_CHANGING_OPERATIONS: readonly Operation[]` en `channels.ts` (`projects.create`, `projects.update`, `projects.reassignId`, `recovery.apply`, `recovery.rebuild`, `import.apply`, `import.undo`). Esquemas exactos: los de §3.1. Los seis sitios de §3.5: `channels.ts`, `main/api.ts`, `preload/api.ts`, `renderer/api.ts`, `renderer/test-utils.tsx`, `main/api.test.ts`.

**T226 — Interfaces**
- Consumes: `createImportService` e `ImportService` (T217, T219, T221), `Dialogs.chooseWorkbook` y `DATA_CHANGING_OPERATIONS` (T225), `IdService.folderIds` (T239), `service.refresh` (T215), `publisher.unpublish`.
- Produces: `let dataRevision = 0` en `createApp` (único escritor: `handle`, regla de §3.1) y `revision: () => dataRevision` pasado al servicio; `ImportService` dentro de `Ready` (creado en `wire(db)`); los cuatro manejadores `import.*` conectados (`inspect` espera el cuadro; `apply`, `undo` y `status` devuelven sin `await`).

### Bloque E — boceto (G2) e interfaz

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T228 | [P] | Boceto HTML de la interfaz con la paleta y el logo de CMI: entrada en «Nuevo proyecto» y en el proyecto, vista previa con lista de casillas y estado, detalle con «Se llenará / Se agregará / Distinto en el Excel / Avisos», resumen con «Deshacer importación», estados vacío (nada que importar), cargando, error sin ruta, conflicto y parcial, a 375/768/1440 | `02-DOCS/wiki/sdd/progress/img/pmo-importacion-pantallas/pmo-importacion-boceto.html` existe con el recuadro de «Solo boceto» y los estados; capturas en `02-DOCS/wiki/sdd/progress/img/pmo-importacion-pantallas/` (tres anchos por estado principal); el HTML se abre sin red (`grep -n "http" 02-DOCS/wiki/sdd/progress/img/pmo-importacion-pantallas/pmo-importacion-boceto.html` solo da enlaces internos); documento del boceto en `progress/pmo-importacion-boceto.md` (rutas corregidas en G2) | — | Spec: *What result they get*; AC14 | 1 |
| T229 |  | **G2 — puerta del responsable:** aprobación escrita del boceto de T228 | registro con fecha en `02-DOCS/wiki/sdd/progress/pmo-importacion.md` («Boceto aprobado el AAAA-MM-DD por el responsable», con los cambios que haya pedido); **ninguna tarea de interfaz (T230 a T235) empieza antes** | T228 | Spec: *What result they get* | 0 |
| T230 |  | Ruta de la importación y `ImportScreen` (armazón): modo crear y modo completar, llamada a `import.inspect`, llamada a `import.status` al montar (para ofrecer «Deshacer importación» al volver a la pantalla), estados cargando, cancelado, error sin ruta y «nada que importar» (EDGE-1, EDGE-2); puntos de montaje de lista y detalle en archivos propios (`ImportList.tsx`, `ImportDetail.tsx`) | `npx vitest run src/modules/pmo/ui/import/ImportScreen.test.tsx` verde con `fakeClient`: cancelar el cuadro no cambia nada, cada error muestra su motivo en español sin ruta, `nothingToImport` muestra el aviso y deshabilita «Aplicar»; al montar se llama a `import.status` una vez | T229, T225 | AC6, AC7, AC11, AC14; EDGE-1, EDGE-2 | 1 |
| T231 | [P] | `ImportList`: lista de proyectos con un solo control por fila (D7 de G2): «Nuevo» con casilla «Crear» marcada; «Ya existe en la app» con opciones «No importar» (por defecto) · «Completar el existente» · «Crear con ID nuevo (P-0NN)»; «ID ocupado por otra persona» con «No importar» · «Crear con ID nuevo (P-0NN)»; estado con texto y glifo, motivo del inválido, `proposedId` visible | `npx vitest run src/modules/pmo/ui/import/ImportList.test.tsx` verde con axe 0 violaciones: un conflicto («Ya existe en la app» o «ID ocupado por otra persona») empieza en «No importar» y no cuenta en el resumen («Se crearán N · Se completará N»); el inválido no se puede marcar y muestra su motivo | T230 | AC1, AC3, AC8, AC12, AC14 | 1 |
| T232 | [P] | `ImportDetail`: «Se llenará», «Se agregará», «Distinto en el Excel» (los dos valores), «Avisos», con `truncated` («y N más») y texto siempre plano (nunca HTML ni fórmula) | `npx vitest run src/modules/pmo/ui/import/ImportDetail.test.tsx` verde con axe: H-01 listado en «Distinto» con sus dos valores y H-02 en «Se agregará»; texto con `<b>` o `=SUM(` se muestra literal; aviso de pesos distintos visible | T230 | AC4, AC5, AC10, AC14 | 1 |
| T233 | [P] | Entradas: «Importar desde Excel» en «Nuevo proyecto» (`ProjectsList`) y en la pantalla del proyecto (`ProjectScreen`), incluido un proyecto cerrado, sin reabrirlo | `npx vitest run src/modules/pmo/ui/ProjectsList.test.tsx src/modules/pmo/ui/ProjectScreen.test.tsx` verde: ambas entradas llaman a `import.inspect` con `target: null` y con el ID del proyecto; la del proyecto cerrado está habilitada | T230 | AC1, AC3; EDGE-3 | 1 |
| T234 |  | Aplicar, cancelar y resultado: `import.apply` con `continueOnFailure` falso; si hay un fallo, resumen con el fallido y «Importar los demás» como confirmación explícita, que llama **otra vez a `import.apply` con el mismo `token`** y `continueOnFailure: true` (sin volver a abrir el cuadro); resultado por proyecto con publicación («Publicado» / «Pendiente de publicar»), `Deshacer importación` (`import.undo`), foco al resultado y camino a «Mis proyectos» que vuelve a leer la lista; al volver a entrar a la pantalla, «Deshacer importación» según `import.status` | `npx vitest run src/modules/pmo/ui/import` verde con `fakeClient`: un fallo muestra el resumen y no aplica los demás hasta confirmar; «Importar los demás» llama a `import.apply` con el mismo token y `continueOnFailure: true`; deshacer habilita y llama a `import.undo`; `UndoStale` se explica en español y oculta el botón; **al desmontar y volver a montar la pantalla tras salir, sigue ofreciéndose «Deshacer importación» si `import.status` devuelve el registro (la revisión no cambió) y deja de ofrecerse si devuelve `null` (otro cambio de datos o la app reiniciada)**; el foco llega al encabezado del resultado | T231, T232 | AC1, AC3, AC7, AC12, AC14; EP-1 | 1 |
| T235 |  | Teclado y estados: recorrido solo con teclado de toda la pantalla, foco visible, ningún estado solo por color | `npx vitest run src/modules/pmo/ui/import src/modules/pmo/ui/ProjectsList.test.tsx` verde con axe 0 violaciones y un recorrido por teclado (Tab/Espacio/Enter) en prueba de componente de lista, detalle, aplicar, deshacer | T233, T234 | AC14 | 1 |

**T230 — Interfaces**
- Consumes: `window.pulse.import.inspect/apply/undo/status` y los tipos `ImportPreview`, `ProjectPreview`, `Selection`, `ImportResult`, `ImportStatus` (T225); `fakeClient` con el grupo `import`.
- Produces: `ImportScreen(props: { target: ProjectId | null; onDone(): void })`; `ImportList(props: { projects: ProjectPreview[]; selection: Record<string, Selection['action'] | null>; onChange(...): void })` y `ImportDetail(props: { project: ProjectPreview })` en archivos propios para que T231 y T232 no compartan archivos. Estas props son **propuesta de esta lista**, no del plan §3: las confirma el boceto aprobado (T229).

**T231 — Interfaces**
- Consumes: `ImportList(props: { projects: ProjectPreview[]; selection: Record<string, Selection['action'] | null>; onChange(sourceId: string, action: Selection['action'] | null): void })` (armazón de T230; `null` = «No importar», D7); `ProjectPreview.state`, `choices`, `proposedId`, `reason` (T205/T225); textos de la interfaz de `reasons.ts` (`UI_TEXTS`, G2).
- Produces: el componente completo en `src/modules/pmo/ui/import/ImportList.tsx` y su prueba; ninguna exportación nueva.

**T232 — Interfaces**
- Consumes: `ImportDetail(props: { project: ProjectPreview })` (T230); `Line`, `DiffLine`, `Notice`, `truncated` (T205/T225). Los valores ya llegan recortados y con formato es-ES desde el principal (`formatValue`, T207): el componente no reformatea.
- Produces: el componente completo en `src/modules/pmo/ui/import/ImportDetail.tsx` y su prueba.

**T233 — Interfaces**
- Consumes: `ImportScreen(props: { target: ProjectId | null; onDone(): void })` (T230); la ruta de importación de T230; `ProjectsList` y `ProjectScreen` existentes en `src/modules/pmo/ui/`.
- Produces: dos entradas «Importar desde Excel» que abren `ImportScreen` con `target: null` y con el ID del proyecto; ninguna API nueva.

**T234 — Interfaces**
- Consumes: `window.pulse.import.apply(args)`, `import.undo()`, `import.status()` (T225); `ImportResult` (con `notApplied`: el resumen de un fallo nombra los válidos que esperan, texto `notAppliedSummary(n)` de `reasons.ts`), `ImportStatus` y los códigos `PreviewExpired`, `PreviewStale`, `UndoStale`, `NothingToUndo`, `CannotUnpublish` con su mensaje en español (T207/T225); la lista y el detalle (T231, T232).
- Produces: el paso de resultado de `ImportScreen` (resumen de fallidos, «Importar los demás» con el mismo `token`, resultado por proyecto, «Deshacer importación» gobernado por `import.status` al montar); ninguna API nueva.

**T235 — Interfaces**
- Consumes: `ImportScreen`, `ImportList`, `ImportDetail` y las entradas (T230–T234); `axe` y `fakeClient` de `src/renderer/test-utils.tsx`.
- Produces: pruebas de teclado y axe; correcciones de foco o etiquetas en los componentes de T230–T234, sin cambiar sus props.

### Bloque F — e2e y cierre

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T236 |  | e2e de punta a punta (`e2e/importacion.e2e.ts`) con el cuadro nativo sustituido: libro original sintético con varios proyectos (crear dos), libro exportado por la app, conflicto de ID (actualizar el existente y asignar ID nuevo), completar sin pisar con «distinto en el Excel», aplicar y **deshacer** (y comprobar en el Tablero que lo deshecho se refleja), importar el mismo libro dos veces, sin internet, 375/768/1440 sin desborde y capturas | `npm run e2e -- importacion` verde: tras crear y deshacer, el Tablero (`portfolio.load` en la pantalla del Tablero) ya no lista el proyecto creado, y tras completar y deshacer muestra el valor restaurado; 0 intentos de red del principal y 0 peticiones de la página fuera de `file:`/`data:`/`blob:` (`net-hook.cjs`); ancho de contenido ≤ viewport a los tres anchos; capturas en `02-DOCS/wiki/sdd/progress/img/pmo-importacion-pantallas/` | T235, T227 | AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC15; EDGE-2, EDGE-5 | 1 |
| T237 |  | Revisión visual con capturas fechadas contra el boceto aprobado (anti-slop de 6 preguntas) y **prueba manual del responsable con un libro original real** (con Excel real, sin internet), registrada con fecha en `progress/pmo-importacion.md`: es el sustituto acordado (decisión del responsable del 2026-12-06) de un libro original real en `fixtures/`, que no existe; se confirman ahí las decisiones no verificadas de §7 (libros con IDs de elemento repetidos o vacíos, «Estado del beneficio» y aprobador capturado) | capturas en `progress/img/pmo-importacion-pantallas/` contra `pmo-importacion-boceto/`; el responsable firma la prueba manual (fecha en el registro) | T236 | AC1, AC15; EDGE-4; spec *How it proves it* | 0 |
| T238 |  | Todos los done-checks en verde y `verify` | cada fila de arriba marcada en `progress/pmo-importacion.md`; `npx prettier --check src e2e`, `npx eslint src e2e --max-warnings 0`, `npx tsc --noEmit -p .`, `npx vitest run`, `npm run e2e` verdes; criterios AC1–AC15, EDGE-1–EDGE-5 y EP-1 con evidencia; revisión del diff completo contra la spec (`review`) | todas | todos | — |

### Cobertura (criterio → tareas)

| Criterio | Tareas |
|---|---|
| AC1 | T210, T214, T217, T218, T219, T223, T224, T226, T227, T231, T233, T234, T236, T237 |
| AC2 | T203, T223, T236 |
| AC3 | T208, T210, T218, T219, T231, T233, T234, T236, T239 |
| AC4 | T201, T202, T206, T208, T209, T210, T211, T212, T213, T214, T222, T232, T236 |
| AC5 | T206, T208, T210, T211, T212, T218, T222, T232, T236 |
| AC6 | T205, T216, T217, T225, T226, T230, T236 |
| AC7 | T211, T213, T214, T220, T221, T226, T227, T230, T234, T236 |
| AC8 | T207, T208, T210, T217, T218, T219, T231, T239 |
| AC9 | T215, T220, T221 |
| AC10 | T203, T204, T207, T208, T210, T217, T222, T232 |
| AC11 | T204, T207, T216, T217, T225, T226, T230 |
| AC12 | T204, T207, T208, T209, T210, T213, T214, T216, T218, T219, T226, T231, T234 |
| AC13 | T215, T218, T219, T223 |
| AC14 | T228, T230, T231, T232, T233, T234, T235 |
| AC15 | T227, T236, T237 |
| EDGE-1 | T204, T210, T217, T230 |
| EDGE-2 | T206, T208, T210, T212, T222, T230, T236 |
| EDGE-3 | T218, T219, T233 |
| EDGE-4 | T204, T208, T209, T210, T223, T237 |
| EDGE-5 | T210, T218, T219, T236 |
| EP-1 | T213, T214, T218, T219, T234 |

Ninguna tarea sin criterio y ningún criterio sin tarea. Ninguna tarea toca Cronograma, Transferencia, Cierre, `.json` ni pesos o rangos (fuera de alcance).

**Orden y paralelismo:** G1 (T201 → T202) detiene el flujo antes de toda tarea que dependa de las reglas de fusión (T206, T209, T210 y lo que cuelga). Pueden correr en paralelo (archivos y estado disjuntos): T201 con T203, con T239 y con T228 (T239 toca solo `main/ids.ts` y no depende de G1; T208, T210 y T217 la esperan); en B, T206, T207, T208 y T209 (tras sus dependencias; T209 va tras T206/T207); en C, T213, T215 y T216 con el resto de B (T213 solo necesita los tipos de T205: `writeImport` recibe secciones ya compuestas y no depende de las reglas de fusión) y T222 con T223; T225 (contrato) con C; T231, T232 y T233 tras T230. **G2 (T228 → T229) detiene toda la interfaz (T230 a T235)**; la lógica pura, el repositorio, el servicio y el IPC no la esperan. La interfaz depende además de T225 (tipos y `fakeClient` del contrato), que no depende de G2.

## Review Workload Forecast

| Dimension | Forecast | Why |
| --- | --- | --- |
| Estimated changed lines | 3.900 – 5.700 (≈ 55 % pruebas): A ≈ 550, B ≈ 1.200, C ≈ 1.750, D ≈ 500, E ≈ 1.150, F ≈ 450 | núcleo puro con su propiedad, repositorio y servicio con integración real, contrato IPC, cuatro componentes de interfaz y e2e; el boceto y la página wiki no cuentan como código |
| Files / areas | ≈ 42 archivos nuevos o tocados: `src/modules/pmo/import/` (≈ 21), `main/repository.ts`, `main/service.ts` y `main/ids.ts`, `portfolio/` (lector y fixtures), `domain/control-points.ts`, seis sitios de IPC, `ui/import/` (≈ 8), `ProjectsList`/`ProjectScreen`/`App`, `e2e/` (≈ 3), docs | cuatro áreas con contratos entre ellas (libro → plan → escritura → IPC → interfaz) |
| Risk | máximo tier 2: **una** tarea (T216, ranura y token: 3 revisores y aprobación humana por `rsc`); 33 tareas de tier 1 (T239 incluida, `rsc risk` corrido el 2026-12-06), 4 de tier 0 (T201, T202, T229, T237) y el cierre T238; revisión de seguridad en T216, T217, T219, T225 y T226 y de datos en T214 y T221 | `rsc risk` sobre las rutas previstas; el plan preveía tier 2 en `writeImport`, `undo` e `inspect`, que `rsc` da como 1 y se compensan con revisión explícita |
| Suggested delivery | `ask-on-risk`, por bloques sobre la rama de trabajo, sin push: (A) T201–T204 y T239 · (B) T205–T212 · (C) T213–T224 · (D) T225–T227 · (E) T228–T235 · (F) T236–T238; el responsable aprueba cada bloque antes de su commit | supera con mucho el presupuesto de 400 líneas y 12 archivos; los bloques mantienen cada revisión pequeña. Se detiene en G1 (T202), en G2 (T229), en T216 (aprobación humana de tier 2) y en la prueba manual (T237) |

## Revisiones

- 2026-12-06 — Borrador a partir de la spec aprobada y clarificada.
- 2026-12-06 — Aprobado por el responsable el 2026-12-06 («Apruebo el plan»). La fase `tasks` añade la sección Tasks (T201 a T238), la cobertura AC1–AC15 y el Review Workload Forecast; el responsable aprueba cada bloque y cada puerta (G1, G2) aparte.
- 2026-12-06 — **Enmienda tras `analyze` (gate BLOQUEADO: 2 HIGH, 9 MEDIUM, 17 LOW).** Sin cambiar criterios de aceptación; pendiente de que el responsable la revise y de volver a correr `analyze`.
  **H-1:** un solo dueño de la revisión de datos: `dataRevision` en `createApp`, solo `handle` la escribe (con `import.apply` solo si aplicó algo), `ImportService` la lee con `revision(): number` (fuente fijada en T217, conectada en T226); `revisionAfter = revision() + 1` con `apply`/`undo` síncronos y sin `await` (§3.1); quitada de T221.
  **H-2:** la ranura se borra solo si algo se aplicó; «Importar los demás» es una segunda llamada con el mismo token (§3.1, §4.4, T216, T218, T226, T234).
  **M1/M4/M7/M8:** spec enmendada (PC campo a campo, beneficios por nombre, sin ID al completar, aprobador sugerido, deshacer hasta otro cambio o cierre, fixtures sintéticos + prueba manual, `branch:`); `spec gate` PASS.
  **M2/M3:** la regla del aprobador vive en la importación, no en el lector, y cubre « + Comité Directivo» con `suggestedApproversFor` (T203, T206, R5).
  **M5:** `IdService.folderIds()` y `nextFreeId` en `ids.ts`, tarea nueva **T239**; una lectura de carpeta por `inspect`/`apply`.
  **M6:** §0 heredado copiado literal (§0.1, §0.2); bloques *Interfaces* en T208, T212, T213, T218, T220, T222, T223, T231–T235 y firmas completas de `ImportServiceDeps`, `ImportPlan`, `ImportOutcome` y la ranura.
  **M7 (decisión del responsable):** deshacer sobrevive a salir de la pantalla; para que la interfaz lo sepa al volver se añade la operación de solo lectura **`import.status`** (23 → **27**), T230 y T234 con su done-check.
  **M9:** comparador `sameProjectData` (§5): siete secciones, ignora `createdAt`, `updatedAt`, `lastPublishedAt`, `paramsSnapshot`, `lastLevel`, `publicationStatus` (e `id` con `newId`); deshacer sin diferencias, round-trip solo con (a)–(c) de R5 (T220, T223).
  **LOW:** L-12 (T203 con todos los constructores y `'copia'`), L-13 (`formatValue`, T207/T210), L-14 y L-22 (spec), L-15 (tabla de `choices`, terminología), L-16 (carpeta solo en modo crear), L-17 (transacciones), L-18 (§6 con las letras de Tasks y 39 tareas), L-19 (tuplas `zod`), L-20 (servicio por base en `wire`), L-21 (fila sin ID de proyecto aceptada y documentada), L-23 (solo T225 edita `api.test.ts`; traza real de T227), L-24 (`npm run perf`), L-25 (T236 mira el Tablero tras deshacer), L-26 (§5: propiedad en dos capas). L-10 y L-11 quedan listadas en T201 para G1.
- 2026-12-06 — **G2 (T229) aprobada** con el boceto y D1–D18: rutas del done-check de T228 corregidas a `progress/img/pmo-importacion-pantallas/`; done-check de T231 según D7 (un conflicto empieza en «No importar» y no cuenta en el resumen); `ProjectPreview.summary` también en `exists` con `newId` (aditivo, T205/T210, §3.2); `TargetNotInApp` añadido a la página G1; textos nuevos de la interfaz en `reasons.ts` (`UI_TEXTS`).
