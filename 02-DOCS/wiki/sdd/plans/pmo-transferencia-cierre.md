---
type: plan
title: Plan — Núcleo PMO · Transferencia y Cierre del proyecto
description: CÓMO se construye la transferencia y el cierre dentro del proyecto — dominio puro (resumen, dos veredictos, cumplimiento del cronograma), novena sección `transfer` del proyecto guardada como documento validado en una tabla nueva (migración v4 aditiva), copia publicada que sube a v3 solo cuando hay transferencia, lectura por bloque (una transferencia ilegible no tumba el proyecto), Excel del libro 27, dos actas en PDF, Tablero con resumen y filtro; pruebas por CT, bloques con tier y riesgos.
tags: [sdd, plan, pmo, transferencia, cierre]
timestamp: 2026-12-11T20:00:00Z
topic: sdd
slug: pmo-transferencia-cierre
status: approved
---

# Plan — Núcleo PMO · Transferencia y Cierre del proyecto

> Spec: [pmo-transferencia-cierre](../specs/pmo-transferencia-cierre.md) (aprobada y aclarada 2026-12-11, CT-01 a CT-29) ·
> Constitución [v2.1.1](../constitution.md) · Boceto aprobado: [pmo-transferencia-cierre-boceto](../progress/pmo-transferencia-cierre-boceto.md)
> (52 estados, D1…D15) · Páginas del principio 24 aprobadas 2026-12-11:
> [modelo](../../pmo/modelo-transferencia-cierre.md), [formato Excel](../../pmo/formato-excel-transferencia.md),
> [cambios en copia y Tablero](../../pmo/cambios-copia-y-tablero-transferencia.md) · Hereda los planes
> [pmo-proyecto](pmo-proyecto.md), [pmo-portafolio](pmo-portafolio.md), [pmo-importacion](pmo-importacion.md) y
> [pmo-cronograma](pmo-cronograma.md) · Estado: **aprobado por el responsable el 2026-12-11 (diseño §0–§7 y decisiones D-1 a D-10 tal cual; D-11 y D-12 aprobadas el 2026-12-11)** ·
> Última actualización: 2026-12-11
> Este plan dice **cómo**. No trae código. Las páginas del principio 24 y el boceto son vinculantes para formatos,
> textos y pantallas; donde este plan necesita algo que ellos no dicen, lo marca como **decisión** (§7) en lugar de
> inventarlo. La sección *Tasks* la añade la fase `tasks` después de aprobar este diseño.

## 0. Restricciones globales

Se heredan **todas** las de [pmo-cronograma §0](pmo-cronograma.md) (que a su vez copia las de `pmo-proyecto`,
`pmo-portafolio` y `pmo-importacion`). Los valores que más pesan se repiten **literales** aquí para quien trabaje
aislado; el revisor los lee primero.

- **Stack y dependencias:** Electron + React + TypeScript `strict`; npm con un solo `package-lock.json`; Vitest;
  `zod` 4 para validar; `exceljs` 4.4.0 y `jszip` 3.10.2 ya instalados. **Ninguna dependencia nueva** (principio 18).
  PDF con `webContents.printToPDF`, como el Tablero y el cronograma. Sin librería de gráficos, de fechas ni de
  pruebas por propiedades.
- **Datos:** SQLite local por persona, embebida, **nunca** en una carpeta sincronizada. Esquema de la base de la
  versión **3 a la 4** con **una** migración **aditiva** (una tabla nueva; nada existente cambia ni se mueve),
  probada, con la copia de respaldo automática que ya hace la migración a v3 (3a, 8a).
- **Compartir:** cada guardado publica la copia de **solo lectura** (4a, 4b); **ninguna llamada de red**, ni en
  pruebas (17). Publicación segura del 2026-12-11: nunca se pisa la copia de otra persona.
- **Excel solo exportación en este plan** (3b): libro aparte `{ID}-transferencia.xlsx` con las 9 hojas del libro 27 y
  hoja oculta `_meta` (`type` `pmo-transferencia`, `schemaVersion` 1, ID, autor, fecha). Solo `.xlsx`, **solo
  valores, sin fórmulas ni macros**; porcentajes como porcentaje real (98 se guarda 0,98 con formato `0 %`).
- **Electron seguro:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; la interfaz solo toca
  disco por el `preload` con API mínima y tipada; cada argumento IPC se valida con `zod` estricto en el principal (16).
  El renderer nunca manda una ruta ni el contenido de un archivo.
- **Copias publicadas = entrada no confiable** (11, 17): se validan contra esquema; lo inválido se lista con su motivo
  en español, nunca en silencio. El contenido de `transfer` es entrada no confiable aunque `data` sea válido.
- **Calidad:** ESLint + Prettier sin advertencias; `tsc --noEmit` limpio; TDD (rojo → verde → refactor); **≥ 80 % de
  líneas** en `src/modules/pmo/transfer/`, en la exportación del libro 27, en la migración, en la copia y en los
  métodos nuevos del repositorio y del servicio (5-7).
- **Gates literales de cada tarea:** `npx prettier --check src e2e` · `npx eslint src e2e --max-warnings 0` ·
  `npx tsc --noEmit -p .` · `npx vitest run` · `npm run e2e` (cuando toca el flujo de punta a punta o la interfaz) ·
  `npm run perf` (cuando toca el Tablero o la copia). Un gate que no corrió se reporta «no corrió», nunca «pasó».
- **Idioma:** interfaz, mensajes, hojas, columnas, docs y commits en español; identificadores en inglés (9).
- **Módulos:** código en `src/modules/pmo/`; nada de `energy-plants` (10). Commits gitmoji + Conventional Commits en
  español, autoría humana, sin `Co-Authored-By` ni pie de IA (12, 14).
- **Accesibilidad:** WCAG 2.2 AA; todo con teclado, foco visible, cada estado con texto o glifo, **0 violaciones de
  axe** en cada pantalla nueva; borrador: un cierre inesperado pierde como máximo el último campo editado (19, 20).
- **Diseño:** tokens de `DESIGN.md` y la revisión anti-slop de 6 preguntas; escala de 6 tamaños; estados cargando /
  vacío / error / éxito en cada bloque. **La interfaz sigue el boceto aprobado** (52 estados): sin boceto aprobado no
  hay interfaz, y esa puerta ya está cumplida (G2 = boceto aprobado 2026-12-11).
- **Formato en pantalla:** miles con punto y decimales con coma; fechas ISO `AAAA-MM-DD` en tablas; el costo y el
  presupuesto en USD, como el proyecto.
- **Aislamiento de quien implementa:** una tarea ve solo su bloque de *Interfaces* y esta sección. **Sin commit, sin
  push, sin cambio de rama**: el commit lo hace el responsable al aprobar cada bloque.

**Valores propios de este plan (exactos):**

- **Sin topes de filas** (suposición validada de `pmo-proyecto`): la app no limita puntos, pendientes, contratos,
  fases, grupos ni lecciones. Los límites que sí hay son de **seguridad de la entrada**, no de captura: copia
  publicada ≤ 5 MB (`MAX_COPY_BYTES`, ya existe); cada texto ≤ **2 000** caracteres (notas ≤ **5 000**); fecha
  `AAAA-MM-DD` válida; porcentaje 0 a 100; enteros finitos.
- **Reglas de cálculo, literales de la spec** (*Cálculos* y *Los dos veredictos*): puntos activos = estado ≠ N/A;
  avance = cumplidos ÷ activos en entero (0 % sin activos); críticos pendientes = críticos activos − críticos
  cumplidos; contratos por vencer = fin en **[hoy, hoy + 90]** ambos incluidos, vencidos = fin **antes de hoy**, sin
  fecha de fin no cuenta; servicios entregados sin monitoreo = (con monitoreo, con fecha de entrega y monitoreo ≠ N/A)
  − (monitoreo «Sí»); variación del costo = costo real ÷ presupuesto aprobado − 1, vacía si el presupuesto falta o
  es 0; cumplimiento del cronograma = duración de la línea base ÷ (duración de la línea base + desviación) × 100, entero,
  solo con cronograma con línea base y duración positiva (si no, a mano, 0 a 100).
- **Textos de los veredictos, literales:** «SÍ: se puede firmar» (+ « (con pendientes registrados)» en el de
  Transferencia o « (con observaciones menores registradas)» en el Final si queda cualquier pendiente abierto) ·
  «NO todavía · puntos críticos sin cumplir: N · pendientes de severidad Alta abiertos: M». El Final lista cada motivo
  con su número: «sin fases o módulos definidos», «actas de transferencia sin firmar: N», «no hay puntos críticos
  activos», «puntos críticos sin cumplir: N», «pendientes de severidad Alta abiertos: N».
- **El punto del Acta de Aceptación Final** se reconoce por una **marca propia** (`isFinalActPoint`) que solo la
  plantilla pone (en el que trae como T-36); nunca por número ni por texto.
- **IDs:** `T-nn`, `P-nn`, `C-nn`, consecutivos por tipo con **contadores propios**; un ID quitado nunca se reutiliza.
- **«Hoy»** es la fecha **local** del equipo, la misma en el proceso principal y en la interfaz, con **reloj inyectado**
  (ya corregido en `pmo-cronograma` §4.6: se reutiliza `src/shared/day.ts`). Toda prueba que depende de «hoy» corre con
  el reloj fijo. En el Tablero, «hoy» para contratos es **su fecha de corte**.
- **Lo calculado no se guarda:** resumen, veredictos, cumplimiento del cronograma y contadores del Tablero **no** van a
  la base ni a `data` de la copia; solo a `computed.transfer` (informativo, ningún lector lo toma como verdad).
- **Una sola regla:** el resumen y los veredictos salen de **una** función pura (`transfer/summary`); la pestaña, el
  encabezado del proyecto, el aviso, las dos actas, el Excel, `computed` de la copia y el Tablero la llaman. Nadie más
  recalcula.
- **Datos que vienen del proyecto, nunca copiados:** ID, nombre, tipo, ubicación, gerente, patrocinador y presupuesto
  aprobado salen de `general` al mostrar, imprimir o exportar.
- **IPC: de 31 a 33 operaciones** (`transfer.exportExcel`, `transfer.exportPdf`); leer y guardar usan `projects.get` y
  `projects.update` con la sección `transfer`.
- **Versiones y formatos** (página de cambios §6): base **3 → 4**; copia publicada `schemaVersion` **2 → 3 solo
  cuando el proyecto tiene transferencia** (decisión Q-1, propuesta B); Excel del proyecto **sin cambio** (v2);
  Excel de la transferencia `pmo-transferencia` v**1**. Cada versión con ejemplo en `fixtures/` y prueba que lo lee (8a).
- **Rendimiento (principio 22):** Tablero con **200** copias de transferencia con 80 puntos, 60 pendientes y 60
  contratos (y su cronograma de 250 tareas) en **≤ 5 s** (meta de la máquina de desarrollo **≤ 3,5 s**); resumen de
  una transferencia de ese tamaño **≤ 2 ms** (mediana de 100 corridas).
- **Textos:** los de las páginas aprobadas y los **212 textos nuevos del boceto** (aprobados con él) y los dos de T452, copiados tal cual
  a `transfer/texts.ts`; un texto distinto solo entra con la aprobación del responsable (§7, D-9).

**Precisiones de lo heredado.** (1) «Sin migración de esquema» de `pmo-importacion` §0.3 era de esa spec; aquí hay
migración v4. (2) «Operaciones IPC: de 27 a 31» de `pmo-cronograma` pasa a **31 → 33**. (3) «Excel: solo exportación» y
las hojas PULSE de `pmo-proyecto` se amplían con el **libro de la transferencia** (3b v2.1.1: se exporta, no se importa).
(4) «Solo lectura» del Tablero sigue valiendo: reconoce el libro de transferencia sin leer su contenido (4c).
(5) «Copias publicadas = entrada no confiable» incluye ahora `data.transfer`, validada **aparte** del resto (§3.5).

## 1. Contexto y restricciones

- **Criterios que más pesan en el diseño:** CT-18 y CT-25 (copia, recuperación y lectura tolerante: tocan a todos los
  lectores de copias), CT-19 (migración), CT-20 (rendimiento del Tablero), CT-11/12/12b (veredicto final con la marca del
  punto T-36), CT-17 (cumplimiento desde el cronograma), CT-24 (Excel idéntico al libro 27).
- **Fuentes vinculantes:** modelo (campos, plantilla de 44 + 10 + 6, reglas), formato Excel (hojas y encabezados),
  cambios en copia y Tablero (v3, lectura por bloque, panel). Sus **preguntas abiertas con propuesta** quedan
  decididas aquí como **la propuesta** (las páginas se aprobaron sin otra indicación): ver D-10.
- **Lo que el código dice** (leído el 2026-12-11; la spec solo lo suponía):
  1. La base está en la **versión 3** (`main/schema.ts`, `pmoMigrations`); la migración corre en una transacción y ya
     hace copia de respaldo antes de migrar.
  2. `SectionRows` tiene **ocho** secciones (siete de libro, `BOOK_SECTIONS`, y `schedule`); `SECTIONS` las recorren el
     repositorio, la validación, el esquema de `formKey` de borradores y la recuperación. La importación del libro de
     portafolio usa `BOOK_SECTIONS` y **no debe tocar** `transfer`.
  3. `COPY_SCHEMA_VERSION = 2` es **una constante**; `buildPublishedCopy` arma siempre v2; `COPY_SCHEMAS` es `{1, 2}`; la
     leen el publicador (autocomprobación), `recovery.ts` (dos veces), `portfolio/loader.ts`, `api.ts` (`problemsOf`) e
     `ids.ts` (esquema de identidad laxo con `{1, 2}`). Con la decisión B la versión **depende del proyecto**.
  4. El `data` de la copia es un `z.strictObject`: un campo inválido rechaza la copia entera. Para CT-25 la
     transferencia debe validarse en un segundo paso.
  5. El Tablero resuelve hitos y % con un **digest** y su fecha de corte (`scheduleDigest` en `PortfolioProject`); el
     mismo patrón sirve para la transferencia.
  6. `portfolio.exportPdf` y `schedule.exportPdf` imprimen la vista visible en **horizontal** (`main.ts`,
     `printToPDF`). El Acta Final va en **vertical**: hace falta un parámetro de orientación.
  7. El tope del borrador es `MAX_DRAFT_CHARS = 256 KiB` por formulario (`api.ts`).
  8. La vista de **otra persona** no es `ProjectScreen` (proyectos propios) sino `ui/portfolio/ProjectTab.tsx`, la ficha de
     solo lectura del Tablero (Salud, Nivel, Ruta de PC, Hitos, RAID, Pruebas, Beneficios); recibe un `PortfolioProject`,
     es decir, el digest y no el documento completo (hallazgo H-1 del análisis).
- **Fuera de alcance (no crecer hacia ello):** importar libros 27; cerrar el proyecto o aprobar PC5/PC6; el documento de
  Cierre (plantilla 08) en PDF; crear carpetas o abrir evidencias; umbrales o semáforos; permisos; reporte consolidado de
  contratos; «reiniciar transferencia»; correos y firmas electrónicas.

## 2. Arquitectura

```text
 [renderer, sin Node]                              [proceso principal]                                   [disco]
  Pestaña «Transferencia y cierre» ── projects.get / update ──▶ ProjectService ─▶ validación (forma + transfer/validate)
   6 sub-vistas (chips), diálogos de fila,  (sección `transfer`)      │               │
   vistas de las 2 actas, borrador (drafts.*)                         │               ▼
     │ transfer/* (puro): resumen, veredictos, edición                │          ProjectRepository ─(1 transacción)─▶ [pulse.db v4]
     │ recalcula en vivo                                              │               tabla `transfer` (documento validado)
     │                                                                ▼
  Encabezado y aviso del proyecto ◀─ transfer/summary (hoy)    computeProject ── schedule/ (cumplimiento) ── presupuesto
                                                                      │
                                                refresh ─▶ publisher ─▶ copia v2 (sin transferencia) | v3 (con) ─▶ [carpeta del equipo]
  Exportar ─ transfer.exportExcel ─▶ export/transfer-xlsx (puro sobre datos) ─▶ «Guardar como» ─▶ .xlsx
  Imprimir ─ transfer.exportPdf ──▶ printToPDF de la vista del acta (horizontal | vertical) ─▶ «Guardar como» ─▶ .pdf

  Tablero ── portfolio.load ─▶ loader ─▶ copias v1/v2/v3 (+ digest de la transferencia o su motivo) · libros (+ «Libro de transferencia»)
   aggregate.ts: resolveTransfer(proyectos, corte del Tablero) una vez ─▶ panel «Transferencia y cierre por proyecto» + filtro
```

| Componente | Responsabilidad | Puro / E/S |
|---|---|---|
| `src/modules/pmo/transfer/` (**nuevo**) | Tipos; plantilla (44 + 10 + 6 + fase); resumen y veredictos; cumplimiento del cronograma; edición (IDs, quitar con efectos, ayudas al capturar); validación en español; digest para el Tablero; textos | **puro**: sin E/S, sin `exceljs`, sin reloj, sin DOM; lo usan principal e interfaz |
| `src/modules/pmo/export/transfer-xlsx.ts` (**nuevo**) | Libro 27 v1 con `_meta`, valores calculados con `transfer/` | puro sobre datos → `Uint8Array` |
| `model.ts`, `main/schema.ts`, `repository.ts`, `validation.ts`, `service.ts`, `compute.ts` | Novena sección `transfer`; migración v4; lectura y escritura; validación; resumen en lo calculado | principal |
| `main/published-copy.ts`, `publisher.ts`, `recovery.ts`, `ids.ts`, `api.ts` (`problemsOf`) | Copia v3 con versión **por proyecto**; lectura por bloque; recuperación e IDs ocupados con v3 | principal |
| `portfolio/` (`read-workbook`, `normalize`, `loader`, `aggregate`, `model`) | Digest y motivo de la transferencia; reconocer el libro de transferencia; resumen con el corte del Tablero | puro + lectura de carpeta (ya existente) |
| `src/main/api.ts`, `main.ts`, `shared/ipc/channels.ts`, `preload/api.ts` | 2 operaciones nuevas; orientación del PDF | principal / puente |
| `ui/transfer/` (**nuevo**), `ui/ProjectScreen.tsx`, `ui/portfolio/` | Pestaña, vistas de las actas, aviso y encabezado; panel y filtro del Tablero | renderer |

**Decisión principal: la transferencia es la novena sección del proyecto (`transfer`, anulable), con un dominio puro
aparte (`transfer/`).** Igual que `schedule` en `pmo-cronograma`: vive en `SectionRows`, se lee con `projects.get`, se
guarda con `projects.update(id, 'transfer', …)`, tiene borrador por `formKey` `P-###:transfer`, viaja en `data.transfer`
de la copia y se restaura con `repo.restore`. *Por qué:* reutiliza **sin código nuevo** las garantías ya probadas del
camino de guardado (validar → una transacción con el borrador → `refresh` → instantánea → publicar → `dataRevision` sube
en `handle`), que es lo que piden 4a-4b, 20 y CT-18, CT-27; y la recuperación y el comparador `sameProjectData` la cubren
al recorrer las secciones. *Alternativa descartada:* operaciones propias `transfer.get`/`transfer.save` (+2 operaciones,
35 en total): más explícito, pero duplica validación, borrador, transacción, publicación y revisión. *Contra de la
elegida:* `null` es un valor nuevo de sección (hasta ahora todas son arreglos u objetos) y todo lo que recorre `SECTIONS`
debe tratarlo. *Mitigación:* `Record<Section, …>` deja de compilar y el compilador señala cada sitio (§3.4).

**Segunda decisión: una tabla `transfer` con el documento completo validado (no ocho tablas).** La transferencia es un
documento que nadie consulta por dentro en la base: se lee y se guarda entero, y el trabajo por fila ocurre en el dominio
puro. *Por qué:* una migración de una sola tabla (menor riesgo, CT-19), una escritura atómica trivial, y el
esquema crece sin migrar columnas (el documento lleva su propio `schemaVersion`). *Alternativa descartada:* ocho tablas
normalizadas como el cronograma (`schedule`, `schedule_task`, `schedule_key_date`): consultas SQL por punto o contrato
que **nadie** necesita, con ocho `INSERT`/`DELETE` por guardado. *Contra:* sin consulta interna; *mitigación:* si algún
día el Tablero o un reporte consolidado de contratos lo pide (área no formulable de la spec), se agrega una tabla
derivada, no se cambia el documento. La validación del documento (forma y reglas) corre **antes** de escribir y **al
leer** de la base, y un documento ilegible en la base se trata como ilegible visible, nunca como vacío.

**Tercera decisión: una transferencia ilegible no tumba el proyecto, en la copia y en la base.** `data` se valida con
`transfer` como valor opaco; si `data` pasa, `transfer` se valida **aparte** y, si falla, el proyecto se carga con
`transfer` ausente y un **motivo** en español (§3.5, CT-25). Cierra la Q-2 de la página de cambios a favor de la
propuesta (D-4).

## 3. Interfaces y contratos

### 3.1 Dominio puro `transfer/` (sin E/S, sin reloj, sin DOM)

```text
newTransfer(): TransferData
  - la plantilla literal del modelo §3: 44 puntos (28 críticos, todos pendientes, T-36 con la marca isFinalActPoint),
    7 grupos, 10 contratos C-01…C-10, 6 firmas, 1 fase «Proyecto completo» (Por entregar), pendientes y lecciones vacíos,
    indicadores vacíos, modalidad vacía, contadores = siguiente ID de cada tipo

summarize(t: TransferData, ctx: { today: IsoDay, approvedBudgetUsd: number | null,
                                  schedule: ScheduleData | null }) -> TransferSummary
  - puro y determinista; no lee reloj; `today` es dato
  - TransferSummary = { activePoints, donePoints, packagePct, critical: {active, done, pending},
      open: {total, high, medium, low}, closedPunch, contracts: {total, dueSoon, expired},
      services: {delivered, monitored, unmonitored}, modalityLabel, phasesSigned/phases, signaturesDone/6,
      byGroup[], byPhase[], costVariationPct | null, scheduleCompliance: {pct | null, source: 'cronograma' | 'manual'},
      verdictTransfer: Verdict, verdictFinal: Verdict }
  - Verdict = { ok: boolean, text: string, reasons: string[] }   // text = la frase literal de la spec
  - invariante: ok ⇔ la frase empieza con «SÍ»; sin críticos activos ⇒ ok = false con el motivo dicho
  - invariante: las firmas NO entran en ningún veredicto

scheduleCompliance(schedule: ScheduleData | null, today: IsoDay) -> { pct: number | null, source }
  - con línea base y duración > 0: round(D / (D + desviación) × 100); D = días entre el menor baselineStart y el mayor
    baselineEnd; desviación = la de `schedule/compute` (computeSchedule)
  - sin cronograma, sin línea base o D ≤ 0: { pct: null, source: 'manual' } (se captura de 0 a 100)

editing (todas puras: reciben TransferData y devuelven TransferData nuevo o un error tipado)
  addPoint(t, groupId) -> {t, pointId}          // ID = contador del tipo; nunca reutiliza
  removePoint(t, pointId) -> t
  addGroup(t, name) / renameGroup(t, id, name) -> t
  removeGroup(t, groupId) -> t | GroupHasPoints   // «no se permite mientras tenga puntos»
  removePhase(t, phaseId) -> { t, orphaned: { points: n, punch: n } }  // la confirmación la pide la interfaz
  setModality(t, m) -> t                          // Definitiva ⇒ solo «Proyecto completo»
  closePunchItem(t, itemId, today) -> t           // sin fecha de cierre ⇒ la de hoy (CT-13)
  setMonitoring(t, contractId, value, today?) -> t// «Sí» sin fecha de alta ⇒ copia la fecha de entrega (CT-14)
  addContract(t, type) -> t                       // «Servicio con monitoreo» empieza con monitoreo «No»

transferIssues(t: TransferData) -> Issue[]        // { path, message en español }
  - fecha válida; fin de contrato ≥ inicio (CT-29: «El fin (…) es anterior al inicio. Corrige una de las dos fechas.»);
    % 0–100; incidentes entero ≥ 0; IDs únicos; 6 firmas; textos ≤ 2 000 (notas ≤ 5 000); fase existente

digest(t: TransferData) -> TransferDigest          // para el Tablero, sin «hoy»
  - { activePoints, donePoints, packagePct, critical: {active, done, pending}, open: {total, high, medium, low},
      unmonitored, modalityLabel, phases, phasesSigned, signaturesDone, verdictTransfer, verdictFinal,
      contractEnds: IsoDay[], contractsTotal }   // lo que muestran el panel y la ficha de solo lectura (D-11)
  - los veredictos no dependen de la fecha; solo los contratos: por eso viajan sus fechas de fin (≤ 1 por contrato)

resolveTransfer(d: TransferDigest, cutoff: IsoDay) -> { dueSoon, expired, … }   // el Tablero, con su corte
```

### 3.2 Excel `export/transfer-xlsx.ts`

```text
buildTransferWorkbook(project: Project, transfer: TransferData, ctx: { today: IsoDay, author: string, now: string })
  -> Uint8Array   // .xlsx
  - 10 hojas (9 del libro 27 + `_meta` oculta), encabezados en la fila 5, mismos nombres y textos de la página
  - solo valores; texto que empieza con = + - @ se escribe como texto; % como 0,98 con formato `0 %`
  - Resumen con las dos filas añadidas (veredicto final y fecha de corte usada) según la página aprobada
  - sin efectos: no escribe en la base; el «Guardar como» lo hace el principal
```

### 3.3 Operaciones IPC (2 nuevas; total 33)

```text
transfer.exportExcel(projectId: ProjectId) -> { saved: true } | Cancelled | NotStarted | CannotWrite
transfer.exportPdf({ projectId, act: 'transferencia' | 'final' }) -> { saved: true } | Cancelled | NotStarted | CannotWrite
  - argumentos validados con zod estricto; NotStarted = el proyecto no tiene transferencia guardada
  - el principal elige orientación: transferencia = horizontal A4; final = vertical A4
  - ninguna escribe en la base; el nombre sugerido: «{ID}-transferencia.xlsx», «{ID}-acta-transferencia.pdf»,
    «{ID}-acta-aceptacion-final.pdf»
```

Leer y guardar: `projects.get` devuelve `transfer: TransferData | null`; `projects.update(id, 'transfer', data)` valida con
`transferIssues`, escribe en una transacción y publica. Ninguna operación nueva de lectura.

### 3.4 Cambios al código existente (el compilador los señala)

- `model.ts`: `SectionRows.transfer: TransferData | null`; `SECTIONS` suma `'transfer'`; `BOOK_SECTIONS` **no** (la
  importación del libro de portafolio no la toca).
- `repository.ts`, `validation.ts`, `service.ts`: lectura y escritura de la sección (una fila por proyecto; borrar
  la fila nunca ocurre: no hay «reiniciar»); `formKey` de borradores y `MAX_DRAFT_CHARS` para `:transfer` (D-8).
- `compute.ts`: el resumen entra en lo calculado del proyecto (encabezado, aviso) con `today` inyectado.
- `import/plan.ts`: sin cambio de comportamiento; una prueba fija que **no** toca `transfer`.
- `read-workbook.ts` (Tablero): un libro con `_meta.type = pmo-transferencia` (o con hoja «Entrega» y sin «Proyectos»)
  se **reconoce** (no ilegible, 0 proyectos, sin avisos); la importación de proyectos lo **rechaza** con el texto de la
  página (D-10).

### 3.5 Copia publicada v3 y lectura por bloque

```text
versionFor(project) -> 2 | 3          // 3 solo si project.transfer !== null  (decisión B)
buildPublishedCopy(project, context) -> PublishedCopyV2 | PublishedCopyV3
  - v2: como hoy, sin clave `transfer`          - v3: `data.transfer` y `computed.transfer` (informativo)

readCopy(raw: unknown) -> { copy: PublishedCopy, transferIssue: string | null } | Unreadable(motivo)
  - 1) valida meta, paramsUsed, computed y `data` con `transfer` opaco; falla ⇒ Unreadable (como hoy)
  - 2) si schemaVersion = 3 y hay `transfer`: lo valida aparte con `transferSchema` + `transferIssues`;
       falla ⇒ copy con `transfer = null` y `transferIssue` = motivo en español, SIN tumbar el proyecto
  - lectores: publicador (autocomprobación), recuperación, cargador del Tablero, `problemsOf`, `ids.ts` (identidad laxa
    {1, 2, 3})
  - recuperación: restaura el proyecto sin la transferencia ilegible y la lista con su motivo; no toca el archivo
```

Una app anterior a este plan **rechaza** una copia v3 (versión desconocida) y no cuenta su ID; por eso la decisión B
publica v2 mientras no haya transferencia (D-3). La autocomprobación del publicador valida con el esquema de **la
versión que acaba de escribir**.

### 3.6 Servicios del principal

`ProjectService` recibe `now()` y `today()` inyectados (ya existen para el cronograma); no hay servicio nuevo. El
principal calcula `summarize` con el presupuesto del proyecto y su cronograma; la interfaz lo calcula con los mismos
datos (mismo código puro) y el mismo `today` local.

### 3.7 Interfaz (contratos de pantalla; el aspecto lo fija el boceto aprobado)

- Pestaña «Transferencia y cierre» **al final** (D1); chips Resumen · Entrega · Paquete · Pendientes · Contratos y
  servicios · Cierre y firmas; botones Exportar a Excel (libro 27) e Imprimir cada acta; un solo «Guardar transferencia»
  por vista que guarda **toda** la sección; filas en diálogo con el patrón `row-editor.tsx`.
- Una vista por acta (sin edición) con hojas apiladas en claro; «Imprimir» pide `transfer.exportPdf`; estado «preparando»
  y error con «Reintentar» (estados 34 y 35 del boceto).
- Encabezado del proyecto y aviso de acta final lista (D9): solo texto y botón «Ir a Transferencia y cierre»; no
  cambia estado ni PC6.
- Tablero: panel «Transferencia y cierre por proyecto» con chips «Todos» / «Listos para firmar» y el motivo de una
  transferencia ilegible; no cambia la salud (suposición validada).
- **Vista de otra persona** (`ui/portfolio/ProjectTab.tsx`, D-11): sección «Transferencia y cierre» de **solo lectura** con
  aviso «Solo lectura» y el resumen del digest (los dos veredictos con sus motivos, avance, críticos pendientes, pendientes
  Altos, contratos por vencer y vencidos, servicios sin monitoreo, fases y firmas); sin editar, guardar, imprimir ni exportar.
  El dueño, en su propia pestaña, sí imprime y exporta.

### 3.8 Ruta de cambios de contrato

Cambiar `OPERATIONS` toca los sitios que ya recorre un cambio de contrato: `shared/ipc/channels.ts`, `preload/api.ts`
y su prueba, `main/api.ts` (esquema `zod` y manejador), los tipos del renderer y la prueba de contrato del número de
operaciones (31 → 33).

## 4. Modelo de datos y flujo

### 4.1 Entidades (nivel de modelo; el DDL lo fija la implementación)

- **TransferData** — `schemaVersion` del documento, `delivery`, `phases[]`, `groups[]`, `points[]`, `punchList[]`,
  `contracts[]`, `indicators`, `signatures[6]`, `lessons[]`, `counters`. Campos exactos: página del modelo §2.
- **Tabla `transfer`** — `project_id` (clave y referencia al proyecto, borrado en cascada con él), `document` (texto
  JSON), `updated_at`. **Una fila por proyecto; ausencia de fila = «sin transferencia»**.
- **Lo que no hay:** ni copia del presupuesto, ni del nombre, ni del gerente; ni el cumplimiento del cronograma
  calculado; ni el resumen.

### 4.2 Copia publicada (decisión B)

- Sin transferencia → **v2 sin cambios** (cero impacto para quien no usa la pestaña).
- Con transferencia → **v3**: `meta.schemaVersion = 3`, `data.transfer`, `computed.transfer` (informativo:
  `started`, `packagePct`, `criticalPending`, `openHigh`, `contractsDueSoon`, `contractsExpired`, `verdictTransfer`,
  `verdictFinal`). Una vez que existe, la transferencia no se quita (no hay «reiniciar»), así que no hay vuelta v3 → v2.
- Tamaño: 80 puntos + 60 pendientes + 60 contratos ≈ 100 KB; tope 5 MB sin cambio.

### 4.3 Flujo principal — capturar, guardar y publicar (CT-01, CT-18, CT-27)

1. La persona abre la pestaña; `projects.get` trae `transfer = null` → la interfaz muestra `newTransfer()` como
   **plantilla sin guardar** con el aviso «Transferencia creada» (D2 del boceto). El borrador se guarda al editar.
2. Edita con el dominio puro (cada edición recalcula el resumen en vivo con `summarize`).
3. «Guardar transferencia» → `projects.update(id, 'transfer', data)` → validación (forma + `transferIssues`) → **una
   transacción** (documento + borrador descartado) → `refresh` → copia **v3** → instantánea → `dataRevision` sube.
4. «Empezó» ⇔ la transferencia está **guardada** al menos una vez; exportar, imprimir, el encabezado y el Tablero
   se habilitan con eso (D-6).
5. Recuperar: `recovery` lee la copia v3, restaura el documento tal cual (CT-18).

### 4.4 Flujos secundarios

- **Veredicto final «SÍ» y proyecto no Cerrado:** el cálculo vive en `compute`; la pestaña y el encabezado muestran el
  aviso (CT-21). El estado del proyecto y el PC6 no se escriben nunca.
- **Tablero:** `loader` lee la copia → `readCopy` → `normalize` guarda `transferDigest` o `transferIssue` en
  `PortfolioProject` → `aggregate` resuelve contratos con el corte del Tablero **una vez** → panel y filtro «listos»
  (veredicto de Transferencia **o** Final en «SÍ») (CT-22, CT-25).
- **Exportar Excel / imprimir:** el principal arma datos desde la base (no desde lo que mande el renderer), pide el
  destino con el cuadro nativo y escribe; el renderer solo manda el ID (y qué acta).
- **Presupuesto o cronograma cambian:** como no se copian, el siguiente cálculo ya los refleja (CT-16, CT-17).

### 4.5 Migración v4, respaldo y vuelta atrás

- **Una** migración aditiva: crea `transfer`; nada existente cambia ni se mueve; los proyectos no tienen transferencia
  hasta abrir y guardar (CT-19). Corre en la misma transacción de `migrate`, con el **respaldo automático** previo que ya
  trae la v3.
- Hacia adelante solamente; una base más nueva que la app se rechaza con «Actualiza la app» (como hoy).
- **Vuelta atrás manual** (documentada y probada, igual que v3): restaurar el respaldo. Perder la tabla `transfer` solo
  pierde transferencias; las copias publicadas v3 las **reconstruyen** (4b).

### 4.6 «Hoy» y reloj inyectado

Se reutiliza el reloj local de `pmo-cronograma` §4.6: una función `today(): IsoDay` inyectada en servicio y interfaz;
el Tablero pasa su fecha de corte. Ninguna función de `transfer/` lee el reloj.

### 4.7 Despliegue

Una app que no conoce la v3 no ve esos proyectos ni cuenta su ID. Con la decisión B solo **quien abra y guarde la
pestaña** exige que los demás actualicen; el responsable lo anuncia a los 7 antes de la primera transferencia real
(el responsable confirmó que ninguna será pronto). La app nueva lee v1, v2 y v3.

## 5. Estrategia de pruebas

Cada prueba se nombra con su código (CT-xx). Reloj fijo en toda prueba que dependa de «hoy».

### 5.1 Por criterio

| Criterio | Nivel | Qué afirma | Qué simula |
|---|---|---|---|
| CT-01 | unidad | `newTransfer()` = 44 puntos, 28 críticos, 7 grupos, 10 contratos, 6 firmas, 1 fase, avance 0 %; textos literales | nada |
| CT-02 | unidad | 4 N/A y 20 cumplidos ⇒ 40 activos, 50 % | nada |
| CT-03 | unidad | 27 de 28 críticos ⇒ pendientes 1 y la frase exacta | nada |
| CT-04, CT-05 | unidad | todos los críticos + Media abierto ⇒ «SÍ … (con pendientes registrados)»; con Alta ⇒ «NO todavía … Alta: 1» | nada |
| CT-06 | unidad | todos N/A ⇒ «NO todavía» y dice que no hay críticos activos | nada |
| CT-07 | unidad | hoy 2027-03-01 ⇒ por vencer 2 y vencidos 1; sin fin no cuenta; propiedad: bordes 0 y 90 inclusivos | reloj fijo |
| CT-08, CT-09 | unidad | entregados 2 y sin monitoreo 1; las tres etiquetas de modalidad | nada |
| CT-10 | unidad | +5,0 % y vacía con 0 o vacío | nada |
| CT-11, CT-12, CT-12b | unidad | veredicto final con la marca `isFinalActPoint`: «actas … sin firmar: 1», «SÍ … (con observaciones menores registradas)», y quitar T-36 ⇒ «no hay puntos críticos activos»; quitar otro punto no excluye nada | nada |
| CT-13, CT-14, CT-15 | unidad | cierre toma la fecha de hoy; alta copia la entrega; tras quitar T-44 el nuevo es T-45 | reloj fijo |
| CT-16 | componente | los datos del proyecto salen de `general`, no editables; cambiar el gerente cambia la vista | `Project` de prueba |
| CT-17 | unidad + componente | 200 d y +20 ⇒ 91 %; −10 ⇒ 105 %; sin línea base ⇒ campo 0–100; no editable con línea base | cronograma de prueba |
| CT-18 | integración | guardar ⇒ copia v3 con la transferencia; recuperar la reconstruye igual (`sameProjectData`) | carpeta temporal real, sin red |
| CT-19 | integración | base v3 con datos ⇒ v4 sin pérdida (fixture); sin transferencias; respaldo hecho; base más nueva se rechaza | base real en memoria |
| CT-20 | rendimiento | 200 copias v3 de 80/60/60 + cronograma de 250 ⇒ ≤ 5 s | carpeta de copias generada |
| CT-21 | componente | veredicto final «SÍ» y estado ≠ Cerrado ⇒ aviso con texto; estado y PC6 sin cambio | `Project` de prueba |
| CT-22 | unidad + componente | 3 proyectos, 1 listo ⇒ el filtro muestra solo ese con su veredicto en texto | copias de prueba |
| CT-23 | integración + e2e | el **modelo de la vista** de cada acta trae las secciones de la spec y el veredicto vigente, también «NO todavía»; el PDF real tiene el número de páginas esperado, `/MediaBox` horizontal (Transferencia) o vertical (Final) y no está vacío (D-12) | `printToPDF` real solo en e2e; en integración, el modelo de la vista |
| CT-24 | integración | el `.xlsx` abre con `exceljs`: 9 hojas del libro 27, encabezados en la fila 5, `_meta` válida, 98 ⇒ 0,98 con `0 %`; compara contra el fixture de encabezados | ninguno |
| CT-25 | integración | copia v3 con `transfer` ilegible ⇒ el proyecto se carga, con motivo en español; los demás sin cambio; recuperación igual | copias de prueba (fixture) |
| CT-26 | componente + e2e | tab/shift+tab recorre cada control con foco visible; cada estado con texto o glifo; 0 violaciones de axe | `jsdom` + app real |
| CT-27 | integración | cierre tras editar un punto ⇒ el borrador conserva hasta el último campo | borrador real |
| CT-28 | unidad + componente | quitar fase con 2 pendientes ⇒ quedan sin fase tras confirmar; quitar grupo con puntos ⇒ `GroupHasPoints` | nada |
| CT-29 | unidad + componente | fin antes del inicio ⇒ no se guarda y el mensaje lo explica | nada |

### 5.2 Propiedades y comparadores

- **Propiedad (semilla fija, escrita en la prueba):** para transferencias aleatorias, `summarize` es idempotente;
  `ok` del veredicto ⇔ la frase empieza con «SÍ»; las firmas nunca cambian un veredicto; un ID quitado nunca se
  reutiliza; `sameProjectData(restore(copyOf(p)), p)`.
- **Oráculo del libro 27:** un fixture con los encabezados y textos fijos de la página (hojas, fila 5, filas de
  Resumen); la prueba compara **hoja por hoja**. *Honesto:* el archivo real del libro 27 vive fuera del repositorio; el
  fixture sale de la página aprobada y el responsable lo coteja una vez contra el original (R4).

### 5.3 Rendimiento (presupuesto medible)

`npm run perf` suma un escenario: 200 copias v3 (80 puntos, 60 pendientes, 60 contratos y cronograma de 250 tareas)
⇒ carga ≤ 5 s, meta ≤ 3,5 s; y el resumen de una transferencia grande ≤ 2 ms. Se mide **antes** de construir el panel
(un primer corte con el digest) para retirar R3.

### 5.4 Qué debe ser real

La base SQLite, la carpeta de copias, `exceljs` y `printToPDF` van **reales** en integración y e2e. Se simulan solo el
reloj (fijo) y los cuadros nativos de «Guardar como».

### 5.5 De punta a punta (una sola)

Abrir la pestaña → marcar puntos → registrar un pendiente Alto → ver el veredicto pasar a «NO todavía» y luego a «SÍ» →
imprimir las dos actas → exportar → abrir el `.xlsx` y verificar → ver el proyecto en el Tablero con el filtro. Con axe
y recorrido solo con teclado; capturas fechadas contra el boceto aprobado.

## 6. Secuencia y dependencias

Bloques con su **tier de riesgo** (0 bajo, 1 medio, 2 alto = aprobación humana antes de integrar):

1. **A — contrato y enmiendas** (tier 1) — 33 operaciones, `SectionRows.transfer`, `formKey`, tope de borrador. *Depende de:* nada. **Serial.**
2. **B1 — dominio puro `transfer/`** (tier 1) — tipos, plantilla, resumen, veredictos, cumplimiento, edición, validación,
   digest, textos. *Depende de:* nada. **Paralelizable con A.**
3. **B2 — migración v4 y respaldo** (**tier 2**, aprobación humana) — tabla `transfer`, fixture de la base v3. *Depende de:* A. **Serial.**
4. **C — repositorio, servicio, copia v3 por proyecto, recuperación, IDs y lectura por bloque** (**tier 2**: toca todos los
   lectores de copias) — *Depende de:* A, B1, B2. **Serial.**
5. **E1 — Excel del libro 27** (tier 1) — `export/transfer-xlsx.ts` + fixture de encabezados + ejemplo `.xlsx` versionado (T451). *Depende de:* B1. **Paralelizable con C.**
6. **D — interfaz de la pestaña** (tier 1) — seis sub-vistas, diálogos, borrador, solo lectura, encabezado y aviso.
   *Depende de:* B1, C. **Paralelizable internamente por sub-vista** (archivos disjuntos).
7. **E2 — actas en PDF y botones de exportar** (tier 1) — vistas de las dos actas, `transfer.exportPdf` y orientación,
   `transfer.exportExcel`. *Depende de:* D (vistas), E1. **Serial tras D y E1.**
8. **F — Tablero** (tier 1) — digest, motivo de ilegible, reconocer el libro, panel y filtro, ficha de solo lectura en `ProjectTab` (T450), rendimiento. *Depende de:* B1, C.
   **Paralelizable con D** (carpetas distintas: `portfolio/` y `ui/portfolio/`).
9. **G — e2e, rendimiento y cierre** (tier 1) — escenario `perf`, la e2e única, axe, capturas fechadas, progreso. *Depende de:* todo.

- **Candidatos a paralelo** (alcance disjunto, sin estado compartido): A ∥ B1; E1 ∥ C; D ∥ F.
- **Orden duro y por qué:** B2 antes de C (no hay repositorio sin tabla); C antes de D y F (nada se muestra sin leer);
  E2 después de D (las actas imprimen las vistas); G al final (e2e necesita todo). El escenario de rendimiento de F se
  mide con un primer corte **antes** del panel (R3).
- **Puertas del responsable:** G1 (principio 24) y G2 (boceto) **cumplidas**; queda la aprobación de **este plan** y
  la de B2 y C (tier 2) antes de integrar.

## 7. Riesgos y decisiones abiertas

**Riesgos** (primero lo más probable o grave)

| # | Riesgo | Detonante | Impacto | Mitigación o prueba que lo retira |
|---|---|---|---|---|
| R1 | Cambiar la versión de la copia **por proyecto** deja un lector con la constante vieja | un lector sigue usando `COPY_SCHEMA_VERSION` fijo (hay 5) | copia v3 «ilegible» o v2 rechazada en la autocomprobación | tabla única `COPY_SCHEMAS` por versión (ya existe) y prueba por lector con una copia v2 y una v3 reales |
| R2 | Lectura por bloque: `transfer` ilegible se confunde con «sin transferencia» | validación en dos pasos mal ordenada | el Tablero dice «sin transferencia» cuando está dañada (contra el principio 11) | el resultado lleva `transferIssue` tipado; prueba CT-25 con 5 formas de daño (campo faltante, tipo, fecha, enumeración, texto largo) |
| R3 | CT-20: 200 copias × (cronograma + transferencia) pasan de 5 s | analizar ≈ 50 MB de JSON | rompe el principio 22 | medir con un primer corte antes del panel; digest sin 250 tareas ni 200 filas por IPC; si no alcanza, el digest se guarda precalculado en `computed.transfer` y se lee primero |
| R4 | El libro 27 real no está en el repositorio | anchos, congelado y pestañas «por confirmar»; encabezados con alguna diferencia | Excel que no abre igual en el dashboard 28 | fixture desde la página aprobada + cotejo manual del responsable una vez; los «por confirmar» quedan en la lista de E1 |
| R5 | Una transferencia grande supera el tope del borrador (256 KiB) | ≈ 800 filas sin tope | el borrador de la pestaña rechaza guardar | D-8: subir el tope del `formKey` `:transfer` a 1 MiB; prueba en el límite |
| R6 | Añadir una sección anulable rompe un recorrido de `SECTIONS` que asume arreglo/objeto | olvido en recuperación, comparador o borradores | pérdida de datos al recuperar | el compilador señala cada sitio; prueba de ida y vuelta (propiedad) y de la importación que **no** toca `transfer` |
| R7 | El texto de las declaraciones de aceptación del acta es el del boceto, no el legal | el responsable lo corrige después | reimpresión de actas | los textos viven en `transfer/texts.ts` con un solo lugar de cambio; la pregunta Q-1 del modelo sigue abierta (D-9) |
| R8 | `printToPDF` en vertical/horizontal cambia la paginación esperada | acta con 80 puntos | PDF largo o cortado | prueba e2e con el escenario de 80 puntos: más hojas que con 44, `/MediaBox` correcto y PDF no vacío; el contenido se prueba en el modelo de la vista (D-12) |
| R9 | «Hoy» distinto entre principal y pantalla | reloj en UTC | vencidos distintos en proyecto y Tablero | reloj local único inyectado (ya corregido) y prueba con hora 18:00–24:00 en UTC−6 |

**Decisiones tomadas al planificar** (las registra `decisions.md` y el responsable las aprueba con este plan):

- **D-1** Novena sección `transfer` anulable, con dominio puro aparte (alternativa descartada: operaciones propias).
- **D-2** Almacenamiento: **una tabla con el documento validado** (alternativa descartada: ocho tablas normalizadas).
- **D-3** Copia publicada: v2 mientras no haya transferencia, v3 cuando la hay (cierra Q-1 de la página de cambios).
- **D-4** Lectura por bloque: una transferencia ilegible no tumba el proyecto (cierra Q-2).
- **D-5** Digest de la transferencia para el Tablero; contratos con el **corte del Tablero** (cierra Q-5: `computed.transfer`
  se publica como informativo).
- **D-6** «Empezó» = guardada al menos una vez. Abrir la pestaña solo muestra la plantilla; exportar e imprimir se
  habilitan al guardar (reconcilia la suposición «se abrió al menos una vez» con D2 del boceto, que no guarda al abrir).
- **D-7** Dos operaciones IPC nuevas (31 → 33); el PDF lleva orientación por acta (horizontal Transferencia, vertical Final).
- **D-8** Subir `MAX_DRAFT_CHARS` a 1 MiB **solo** para el borrador de la transferencia.
- **D-9** Los textos (212 del boceto + las páginas) viven en `transfer/texts.ts`; las declaraciones de aceptación siguen
  como las del boceto hasta que el responsable las confirme.
- **D-10** Las **propuestas** de las preguntas abiertas de las tres páginas quedan como regla: panel aparte en el Tablero
  (Q-3), «listo» = veredicto de Transferencia **o** Final «SÍ» (Q-4), las dos filas nuevas del Resumen del Excel y el
  verde del libro 27 para lo calculado, hoja Instrucciones adaptada, «ID · nombre» en Entrega, y el texto de rechazo del libro
  de transferencia en «Importar desde Excel».

- **D-11** Vista de otra persona en el Tablero (`ProjectTab`): sección de **solo lectura con el resumen del digest**, sin
  editar, imprimir ni exportar (esos datos no están en la base de quien mira). **Se aparta de D15 del boceto**, que decía
  «imprimir y exportar siguen disponibles»: eso queda solo para el dueño. Alternativa descartada por ahora: traer el
  documento completo bajo demanda (otra operación IPC y ≈ 100 KB por proyecto abierto). Cierra H-1 del análisis.
- **D-12** Contenido de las actas en PDF: se prueba en el modelo de la vista y, en el PDF real, páginas, orientación
  (`/MediaBox`) y que no está vacío, como el cronograma; **sin dependencia nueva** (principio 18). Cierra M-1.

**Decisiones aún abiertas** (no bloquean el arranque)

- **Cotejo del libro 27 real** (anchos, congelado, pestañas, textos de Instrucciones) — se cierra cuando el responsable
  entregue el archivo o confirme el fixture (R4); no bloquea B1, B2, C ni D.
- **Texto legal de las declaraciones de aceptación** (R7) — se cierra cuando el responsable lo confirme; no bloquea nada
  salvo la aprobación final de E2.
- **Responsable sugerido por rol** (Q-2 del modelo): se deja como rol sugerido editable; se cierra al aprobar el plan.

## Tasks
<!-- generated by tasks on 2026-12-11; IDs are stable, do not renumber. Se numera desde T401 para no chocar con T001-T034 (pmo-proyecto), T101-T126 (pmo-portafolio), T201-T239 (pmo-importacion) ni T301-T365 (pmo-cronograma). -->

**Trazas:** cada fila cita los criterios **CT-xx** de la spec que prueba o habilita. **Gates de cada tarea (no se repiten
en cada fila):** `npx prettier --check src e2e`, `npx eslint src e2e --max-warnings 0` y `npx tsc --noEmit -p .` verdes;
`npx vitest run` completo antes de cerrar un bloque; `npm run e2e` y `npm run perf` solo donde la fila lo dice. **TDD:**
en las tareas de código la prueba nueva se escribe primero y se ve fallar por el motivo correcto (rojo), luego se
implementa (verde); donde el rojo y el verde van en dos filas, la fila «rojo» se da por hecha con la prueba fallando y
la siguiente con la misma prueba en verde. Toda prueba que depende de «hoy» corre con el reloj fijo. **Sin commit,
push ni cambio de rama** dentro de una tarea (§0); el commit lo hace el responsable al aprobar cada bloque.

**Riesgo (`npx @ericrisco/rsc risk <rutas previstas>`, corrido el 2026-12-11 por grupo de rutas).** Tier 2 por `rsc`:
T402 (`src/main/api.ts` = `electron-main`; `src/preload/api.ts` = `electron-preload`), T414 (`schema.ts` = `migrations`
por el contenido `CREATE TABLE`), T415 y T418 (`api.ts`), T436 y T437 (`api.ts`, `main.ts`). **Elevadas a tier 2 por el
plan §6** (el bloque C «toca todos los lectores de copias»; `rsc` da 1): T420 (esquema y versión por proyecto de la copia
v3) y T421 (los cinco lectores de copias). Toda tarea tier 2 lleva **3 revisores (refuter-correctness, refuter-security,
refuter-tests) y aprobación humana escrita** antes de cerrar, registrada en
`02-DOCS/wiki/sdd/progress/pmo-transferencia-cierre.md`. `rsc` exige para tier 2 una spec con `branch:` que pase
`spec gate`: `pmo-transferencia-cierre.md` lleva `branch: spec-pmo-proyecto` (añadido por esta fase) y
`npx @ericrisco/rsc spec gate` da PASS (5/5, 2026-12-11). `rsc` clasifica por las rutas y el contenido **actual**: un
archivo nuevo sale `default` (tier 1); `implement` recalcula el tier sobre el diff real y gana ese.

**Revisiones explícitas además del tier:** seguridad (`refuter-security`) en T402, T420, T421, T436 y T437 (IPC,
copias y bytes no confiables, ruta de destino); datos en T414, T415, T416, T420, T421 y T422 (migración, escritura
transaccional, restauración y lectura por bloque).

### Bloque A — tipos, contrato IPC y sección

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T401 | [P] | Tipos de la transferencia (`transfer/types.ts`, §3.1 y modelo §2): `TransferData` con `delivery`, `phases[]`, `groups[]`, `points[]`, `punchList[]`, `contracts[]`, `indicators`, `signatures` (6), `lessons[]`, `counters`; enumeraciones cerradas (estado del punto, severidad, estado del pendiente, tipo de contrato, clase, modalidad, aceptación); `Verdict`, `TransferSummary`, `TransferDigest`; `MAX_TEXT = 2000` y `MAX_NOTES = 5000` | `npx tsc --noEmit -p .` limpio y `grep -c "export" src/modules/pmo/transfer/types.ts` ≥ 15; sin ninguna dependencia nueva en `package.json` | — | CT-01 | 1 |
| T402 | [P] | Superficie del contrato 31 → 33 (§3.3, §3.8): `OPERATIONS` + `transfer.exportExcel` y `transfer.exportPdf`; `DATA_CHANGING_OPERATIONS` sin cambio (no escriben datos); `ARGS` con las dos tuplas `zod` estrictas; `MESSAGES` con `NotStarted`; `PulseApi`, `Client`, `fakeClient`, tabla `BAD`; manejadores provisionales que responden `NotStarted` | `npx vitest run src/main/api.test.ts src/preload/api.test.ts src/shared/ipc` verde, rojo primero: la prueba de contrato cuenta **33** operaciones y cada una rechaza un argumento extra, una ruta, un `projectId` mal formado y un `act` fuera de `transferencia`/`final` | T452 | CT-23, CT-24 | 2 |
| T403 | | Sección `transfer` en el modelo: `SectionRows.transfer: TransferData \| null`, `SECTIONS` = 9 (con `transfer` al final), `BOOK_SECTIONS` = las 7 de siempre; el repositorio devuelve `null` sin fila y todo lo que recorre `SECTIONS` queda compilando; la importación del libro de portafolio usa `BOOK_SECTIONS` | `npx tsc --noEmit -p .` limpio y `npx vitest run src/modules/pmo/import src/modules/pmo/main` verde, rojo primero: una prueba fija que importar un libro de portafolio sobre un proyecto con transferencia **no la toca** | T401 | CT-18, CT-19 | 1 |
| T452 | [P] | **Aprobación de los textos que el boceto no trae:** el mensaje `NotStarted` («Esta transferencia aún no está guardada. Guárdala para exportarla o imprimirla.») la explicación del botón deshabilitado («Guarda la transferencia para exportarla o imprimirla.»), el aviso «Solo lectura» de la ficha del Tablero y su vacío «Sin transferencia guardada.»: se añaden al apéndice del boceto con la aprobación del responsable | `grep -n "aún no está guardada" 02-DOCS/wiki/sdd/progress/pmo-transferencia-cierre-boceto.md` da la línea y la aprobación queda fechada en *Revisiones* del plan | — | CT-23, CT-24 | 0 |

**T401 — Interfaces**
- Produces: `interface TransferData { schemaVersion: 1; delivery: Delivery; phases: Phase[]; groups: Group[]; points: Point[]; punchList: PunchItem[]; contracts: Contract[]; indicators: Indicators; signatures: [Signature, Signature, Signature, Signature, Signature, Signature]; lessons: Lesson[]; counters: { point: number; punch: number; contract: number; phase: number; group: number } }`; `Point = { pointId: string; groupId: string; text: string; critical: boolean; owner: string \| null; phaseId: string \| null; status: 'pendiente' \| 'cumplido' \| 'na'; date: IsoDay \| null; evidence: string \| null; notes: string \| null; suggestedFolder: string \| null; isFinalActPoint: boolean }`; `Verdict = { ok: boolean; text: string; reasons: string[] }`. Los demás campos, **literales** de la página del modelo §2.

**T402 — Interfaces**
- Produces: `'transfer.exportExcel': z.tuple([projectId])`, `'transfer.exportPdf': z.tuple([z.strictObject({ projectId, act: z.enum(['transferencia', 'final']) })])`; resultado `{ saved: boolean } \| { error: 'NotStarted' \| 'CannotWrite' \| 'PdfFailed' }`; `NotStarted` = «Esta transferencia aún no está guardada. Guárdala para exportarla o imprimirla.» *(texto aprobado en T452, D-9)*.

**T403 — Interfaces**
- Consumes: `TransferData` (T401).
- Produces: `SectionRows.transfer: TransferData | null`; `SECTIONS: readonly Section[]` (9); `BOOK_SECTIONS: readonly Exclude<Section, 'schedule' | 'transfer'>[]` (las 7, mismo orden).

### Bloque B1 — dominio puro `transfer/`

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T404 | | Plantilla `newTransfer()` (`transfer/template.ts`): 44 puntos con su grupo, texto literal, crítico, responsable sugerido y carpeta (tabla de la página del modelo §3.1), 7 grupos, 10 contratos C-01…C-10, 6 firmas, fase «Proyecto completo» en «Por entregar», contadores al siguiente ID, `isFinalActPoint` solo en el punto que la plantilla trae como T-36 | `npx vitest run src/modules/pmo/transfer/template.test.ts` verde, rojo primero: CT-01 (44 puntos, 28 críticos, 7 grupos, 10 contratos, 3 «Servicio con monitoreo» con monitoreo «No», 6 firmas, 1 fase, 0 pendientes y 0 lecciones); los textos de los 44 puntos y 10 contratos son **iguales** a los de la tabla de la página del modelo (la prueba lee la página y compara fila por fila) | T401 | CT-01 | 1 |
| T405 | | Pruebas **rojas** del resumen y de los dos veredictos con los datos literales de CT-02 a CT-12b (una prueba por criterio, nombrada con su código) | `npx vitest run src/modules/pmo/transfer/summary.test.ts` corre y **falla** solo por falta de implementación (`grep -c "CT-" src/modules/pmo/transfer/summary.test.ts` ≥ 12: CT-02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 12 y 12b) | T401, T404 | CT-02, CT-03, CT-04, CT-05, CT-06, CT-07, CT-08, CT-09, CT-10, CT-11, CT-12, CT-12b | 1 |
| T406 | | Implementar `summarize` y los dos veredictos con sus textos literales (puntos activos, avance, críticos, pendientes por severidad, contratos por vencer y vencidos con `today`, servicios entregados y sin monitoreo, modalidad, actas y firmas, avance por grupo y por fase, variación del costo) hasta poner T405 en verde | `npx vitest run src/modules/pmo/transfer/summary.test.ts` verde (las de T405); cobertura de líneas de `transfer/summary.ts` ≥ 80 % en `npx vitest run --coverage src/modules/pmo/transfer`; una prueba fija que las firmas marcadas **no** cambian ningún veredicto | T405 | CT-02 a CT-12b | 1 |
| T407 | [P] | `scheduleCompliance(schedule, today)` (`transfer/compliance.ts`): duración de la línea base = días entre el menor `baselineStart` y el mayor `baselineEnd`; desviación de `computeSchedule`; `round(D ÷ (D + desviación) × 100)`; sin cronograma, sin línea base o D ≤ 0 → `{ pct: null, source: 'manual' }` | `npx vitest run src/modules/pmo/transfer/compliance.test.ts` verde, rojo primero: CT-17 (línea base de 200 días y +20 ⇒ 91; −10 ⇒ 105; sin línea base ⇒ `manual`; duración 0 ⇒ `manual`) y ninguna lectura del reloj (`grep -n "Date\\.now\|new Date" src/modules/pmo/transfer/compliance.ts` vacío) | T401 | CT-17 | 1 |
| T408 | [P] | Edición pura (`transfer/edit.ts`): `addPoint`, `removePoint`, `addGroup`, `renameGroup`, `removeGroup` (error `GroupHasPoints`), `removePhase` (devuelve cuántos puntos y pendientes quedan sin fase), `setModality`, `closePunchItem` (fecha de hoy si falta), `setMonitoring` (copia la fecha de entrega), `addContract`, `nextId` con contadores que nunca reutilizan | `npx vitest run src/modules/pmo/transfer/edit.test.ts` verde, rojo primero: CT-13 (cierre sin fecha con hoy 2027-03-01 ⇒ 2027-03-01), CT-14 (alta ⇒ 2027-02-10), CT-15 (tras quitar T-44 el nuevo es T-45), CT-28 (fase con 2 pendientes ⇒ quedan sin fase; grupo con puntos ⇒ `GroupHasPoints`), Definitiva ⇒ solo «Proyecto completo» | T401, T404 | CT-13, CT-14, CT-15, CT-28 | 1 |
| T409 | [P] | `transferIssues(t)` (`transfer/validate.ts`): fecha válida, fin de contrato ≥ inicio, porcentajes 0–100, incidentes entero ≥ 0, IDs únicos, 6 firmas, fase existente, textos ≤ `MAX_TEXT` y notas ≤ `MAX_NOTES`; mensajes en español | `npx vitest run src/modules/pmo/transfer/validate.test.ts` verde, rojo primero: CT-29 (fin 2027-01-10 antes de inicio 2027-02-01 ⇒ «El fin (2027-01-10) es anterior al inicio. Corrige una de las dos fechas.»), fecha 2027-02-30, 101 %, −1 incidente, ID repetido, 5 firmas, texto de 2 001 caracteres | T401 | CT-29 | 1 |
| T410 | | `digest(t)` y `resolveTransfer(d, cutoff)` (`transfer/digest.ts`) y las **propiedades** con semilla fija escrita en la prueba (200 casos): `summarize` idempotente; `ok` ⇔ la frase empieza con «SÍ»; un ID quitado nunca se reutiliza; `digest` + `resolveTransfer` = los contratos de `summarize` con el mismo corte | `npx vitest run src/modules/pmo/transfer/digest.test.ts src/modules/pmo/transfer/transfer.property.test.ts` verde, rojo primero; mutación de control: cambiar `<= 90` por `< 90` hace fallar la propiedad | T406, T408 | CT-07, CT-15, CT-22 | 1 |
| T411 | [P] | `transfer/texts.ts`: los textos aprobados (los 212 «textos nuevos» del apéndice del boceto, los de las páginas y las dos declaraciones de aceptación del boceto) en un solo módulo, exportados por clave | `npx vitest run src/modules/pmo/transfer/texts.test.ts` verde, rojo primero: la prueba lee el apéndice de `progress/pmo-transferencia-cierre-boceto.md` y comprueba que **cada** línea, sin el sufijo `_(estado NN)_`, está en `texts.ts` (212 de 212) | T401 | CT-26 | 1 |
| T412 | | Presupuesto del resumen (§5.3): `transfer/perf.perf.ts` | `npm run perf -- src/modules/pmo/transfer/perf.perf.ts` verde: mediana de 100 corridas de `summarize` con 80 puntos, 60 pendientes y 60 contratos ≤ 2 ms; cifra copiada en `progress/pmo-transferencia-cierre.md` | T406 | CT-20 | 1 |

**T406 — Interfaces**
- Consumes: tipos de T401; `IsoDay`, `daysBetween(a, b)` de `schedule/dates`.
- Produces: `summarize(t: TransferData, ctx: { today: IsoDay; approvedBudgetUsd: number | null; schedule: ScheduleData | null }): TransferSummary`; `TransferSummary` con `activePoints`, `donePoints`, `packagePct`, `critical: { active; done; pending }`, `open: { total; high; medium; low }`, `contracts: { total; dueSoon; expired }`, `services: { delivered; monitored; unmonitored }`, `modalityLabel`, `phasesSigned`, `phases`, `signaturesDone`, `byGroup[]`, `byPhase[]`, `costVariationPct: number | null`, `scheduleCompliance: { pct: number | null; source: 'cronograma' | 'manual' }`, `verdictTransfer: Verdict`, `verdictFinal: Verdict`; textos de veredicto **literales** de §0.

**T407 — Interfaces**
- Consumes: `ScheduleData` (`schedule/types`), `computeSchedule(s, cutoff).deviationDays` (`schedule/compute`).
- Produces: `scheduleCompliance(schedule: ScheduleData | null, today: IsoDay): { pct: number | null; source: 'cronograma' | 'manual' }`.

**T408 — Interfaces**
- Produces: `addPoint(t, groupId): { t: TransferData; pointId: string }`; `removeGroup(t, groupId): TransferData | { error: 'GroupHasPoints' }`; `removePhase(t, phaseId): { t: TransferData; orphaned: { points: number; punch: number } }`; `closePunchItem(t, itemId, today: IsoDay): TransferData`; `setMonitoring(t, contractId, value: 'Sí' | 'No' | 'N/A'): TransferData`.

**T410 — Interfaces**
- Produces: `digest(t: TransferData): TransferDigest` = `{ activePoints, donePoints, packagePct, critical: { active; done; pending }, open: { total; high; medium; low }, unmonitored, modalityLabel, phases, phasesSigned, signaturesDone, verdictTransfer: Verdict, verdictFinal: Verdict, contractEnds: IsoDay[], contractsTotal }`; `resolveTransfer(d: TransferDigest, cutoff: IsoDay): { dueSoon: number; expired: number }`.

### Bloque B2 — migración v4 y respaldo (tier 2, aprobación humana)

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T413 | | Pruebas **rojas** de la migración 4: base v3 construida con `pmoMigrations.slice(0, 3)` y datos (proyecto con cronograma de 3 tareas, hitos, PC, RAID, pruebas, beneficios, borradores, preferencias); tras `migrate`: versión 4, tabla `transfer` vacía, volcado de **todas** las demás tablas idéntico al de antes; una base de versión 5 se rechaza con «Actualiza la app» | `npx vitest run src/modules/pmo/main/schema.test.ts src/shared/db/migrations.test.ts` corre y **falla** solo por falta de la migración 4 | T403 | CT-19 | 1 |
| T414 | | Implementar la migración 4 (aditiva, §4.5): tabla `transfer` (`project_id` clave y referencia con borrado en cascada, `document` texto, `updated_at`) y el ejemplo `fixtures/base-v3/pulse.db` generado por un script de prueba versionado; prueba que lo abre y migra | `npx vitest run src/modules/pmo/main/schema.test.ts src/shared/db/migrations.test.ts` verde (T413 en verde + el ejemplo de `fixtures/base-v3/` migra sin pérdida); `git diff --stat` muestra que `V1`, `V2` y `V3` de `schema.ts` **no cambian** | T413 | CT-19 | 2 |
| T415 | | Respaldo previo a migrar con versión guardada < 4 (el mecanismo que ya existe para < 3): `pulse.antes-v4-AAAA-MM-DD-HHMMSS.db` en la carpeta de datos; si la copia falla, no se migra y el mensaje está en español | `npx vitest run src/shared/db/backup.test.ts src/main/api.test.ts -t "respaldo"` verde, rojo primero: con la base v3 aparece el respaldo y su contenido es **idéntico** a la base antes de migrar; con el disco lleno simulado no se migra; con una base ya en v4 no se crea ninguno | T414, T402 | CT-19 | 2 |

**T414 — Interfaces**
- Produces: `pmoMigrations[3] = { version: 4, description: 'transferencia y cierre del proyecto (tabla nueva; ningún proyecto tiene transferencia hasta guardarla)', up }`; tabla `transfer(project_id TEXT PRIMARY KEY REFERENCES project(id) ON DELETE CASCADE, document TEXT NOT NULL, updated_at TEXT NOT NULL) STRICT`.

### Bloque C — repositorio, servicio, copia v3, lectores y recuperación

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T416 | | Repositorio: `get`/`list` cargan `transfer` (`null` sin fila; un documento ilegible en la base responde un error visible tipado `TransferUnreadable` con motivo en español, **nunca** vacío); `updateSection('transfer')` escribe el documento y descarta el borrador en **una** transacción; `writeImport` no la toca; `restore` escribe las nueve secciones | `npx vitest run src/modules/pmo/main/repository.test.ts -t "transfer"` verde, rojo primero: guardar y leer devuelve el mismo documento; un fallo a mitad de escritura no deja ni documento ni borrador a medias; un documento corrupto da `TransferUnreadable`; `restore` ida y vuelta | T403, T414 | CT-18, CT-27 | 1 |
| T417 | | Validación y servicio: `validateSection('transfer', rows)` con esquema `zod` estricto + `transferIssues`; `service.update(id, 'transfer', data)` responde `Validation` con los mensajes en español; `today` inyectado | `npx vitest run src/modules/pmo/main/service.test.ts -t "CT-29\|transfer"` verde, rojo primero: contrato con fin antes del inicio ⇒ `Validation` con el texto de T409 y nada se escribe; un documento con 5 firmas o un campo desconocido ⇒ `Validation` | T409, T416 | CT-29, CT-27 | 1 |
| T418 | | Borrador de la transferencia: `MAX_DRAFT_CHARS` de **1 MiB** solo para el `formKey` `P-###:transfer` (D-8); el resto sigue en 256 KiB | `npx vitest run src/main/api.test.ts -t "tope de borrador"` verde, rojo primero: un borrador de `:transfer` de 900 KiB se guarda; uno de 1 MiB + 1 se rechaza con el mensaje de siempre; uno de otro formulario de 300 KiB se rechaza | T417, T415 | CT-27 | 2 |
| T419 | | Lo calculado: `computeProject` suma `transfer: TransferSummary \| null` con `summarize` (presupuesto aprobado de `general`, `schedule` y `today`); `CopyComputed.transfer` informativo (`started`, `packagePct`, `criticalPending`, `openHigh`, `contractsDueSoon`, `contractsExpired`, `verdictTransfer`, `verdictFinal`); datos del proyecto **no** copiados | `npx vitest run src/modules/pmo/main/compute.test.ts -t "transfer"` verde, rojo primero: CT-16 (cambiar el gerente o el presupuesto en el proyecto cambia lo calculado sin tocar la transferencia), CT-21 (veredicto final «SÍ» y estado ≠ Cerrado ⇒ `finalReadyNotClosed = true`; el estado y el PC6 no cambian) | T406, T407, T416 | CT-16, CT-21 | 1 |
| T420 | | Copia publicada v3: `publishedCopyV3Schema` (`data` con `transfer` **opaco** + `computed.transfer`), `versionFor(project)` (3 solo si `transfer !== null`), `buildPublishedCopy` por versión, `COPY_SCHEMAS = { 1, 2, 3 }`, `readCopy` en dos pasos (`data`, luego `transfer` con `transferSchema` + `transferIssues`) que devuelve `{ copy, transferIssue }`; ejemplos `fixtures/copia-publicada-v3/` (con transferencia; **cinco** ilegibles: campo faltante, tipo, fecha, enumeración, texto largo; sin transferencia) | `npx vitest run src/modules/pmo/main/published-copy.test.ts` verde, rojo primero: un proyecto sin transferencia publica **v2 byte a byte igual** que antes (comparación con el ejemplo de `fixtures/copia-publicada-v2/`); con transferencia publica v3; cada ejemplo ilegible da `transferIssue` en español y el proyecto se lee; una v3 con un campo inválido **fuera** de `transfer` sigue siendo ilegible entera | T403, T409, T419 | CT-18, CT-25 | 2 |
| T421 | | Lectores con la tabla única: `publisher.ts` (autocomprobación con el esquema **de la versión que acaba de escribir**), `recovery.ts` (escanea y restaura v1, v2 y v3; v3 con transferencia ilegible ⇒ restaura el proyecto **sin** la transferencia y lista el motivo; no toca el archivo), `portfolio/loader.ts`, `problemsOf` de `api.ts` e `ids.ts` (identidad laxa `{1, 2, 3}`) | `npx vitest run src/modules/pmo/main/recovery.test.ts src/modules/pmo/main/publisher.test.ts src/modules/pmo/main/ids.test.ts src/main/api.test.ts -t "CT-18\|CT-25"` verde, rojo primero: una copia v3 ocupa su ID y su autor; recuperar una v3 reconstruye la transferencia igual (`sameProjectData`); una v2 y una v1 siguen leyéndose; `grep -rn "schemas: { 1:" src --include=*.ts` vacío | T420, T418 | CT-18, CT-25 | 2 |
| T422 | | Propiedad de ida y vuelta (semilla fija, 100 casos): `sameProjectData(restore(readCopy(copyOf(p))), p)` para proyectos con y sin transferencia, y que cualquier edición quitada nunca reutiliza su ID tras restaurar | `npx vitest run src/modules/pmo/main/transfer-roundtrip.property.test.ts` verde, con una mutación de control (borrar `counters` de la copia hace fallar la propiedad) | T421 | CT-15, CT-18 | 1 |

**T416 — Interfaces**
- Consumes: tabla de T414; `SectionRows` (T403).
- Produces: mismas firmas de `ProjectRepository`; `updateSection(id, 'transfer', rows: TransferData)`; `get(id).transfer: TransferData | null`; error tipado `{ code: 'TransferUnreadable'; message: string }`; `restore(id, data: SectionRows, …)` con nueve secciones.

**T419 — Interfaces**
- Consumes: `summarize` (T406), `scheduleCompliance` (T407).
- Produces: `ProjectComputed.transfer: TransferSummary | null`; `CopyComputed.transfer?: { started: boolean; packagePct: number; criticalPending: number; openHigh: number; contractsDueSoon: number; contractsExpired: number; verdictTransfer: string; verdictFinal: string }`.

**T420 — Interfaces**
- Consumes: `COPY_SCHEMAS` (de `pmo-cronograma`), `TransferData` (T401), `transferIssues` (T409).
- Produces: `COPY_SCHEMA_VERSION` deja de ser una constante global: `versionFor(project: Project): 2 | 3`; `PublishedCopy.transfer: TransferData | null`; `readCopy(raw: unknown): { ok: true; copy: PublishedCopy; transferIssue: string | null } | { ok: false; reason: string }`.

**T421 — Interfaces**
- Consumes: `readCopy` (T420).
- Produces: `RecoveryItem.transferIssue: string | null` (motivo mostrado al recuperar); `PortfolioLoaded.transferIssue` por proyecto; `readPublishedIds` registra el esquema de identidad para las versiones 1, 2 y 3.

### Bloque E1 — Excel del libro 27 (tras B1; en paralelo con C)

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T423 | | Fixture `fixtures/libro-27-encabezados.json` (hojas, filas de Resumen, encabezados de la fila 5 y de la 15 y 24 de Cierre y firmas, textos de listas) escrito **a mano desde la página** [formato-excel-transferencia](../../pmo/formato-excel-transferencia.md) y pruebas **rojas** del libro: 10 hojas (`_meta` oculta), encabezados exactos, `_meta` (`type` `pmo-transferencia`, `schemaVersion` 1, ID, autor, fecha), 98 ⇒ celda 0,98 con formato `0 %`, variación +5,0 % y vacía con presupuesto 0, texto con `=` como texto | `npx vitest run src/modules/pmo/export/transfer-xlsx.test.ts` corre y **falla** solo por falta de implementación (CT-24, CT-10, CT-17 presentes: `grep -c "CT-" …` ≥ 3) | T406, T407 | CT-24, CT-10, CT-17 | 1 |
| T424 | | Implementar `export/transfer-xlsx.ts` (`buildTransferWorkbook`): 10 hojas, valores calculados con `summarize`, estilo de la página (amarillo de captura, verde de calculado, bordes, congelado provisional), formato condicional del libro 27, listas y validaciones, Resumen con las dos filas añadidas, solo valores | `npx vitest run src/modules/pmo/export/transfer-xlsx.test.ts` verde (T423); cobertura de líneas de `transfer-xlsx.ts` ≥ 80 %; ninguna celda con fórmula (`grep -n "formula" src/modules/pmo/export/transfer-xlsx.ts` vacío) | T423 | CT-24, CT-10, CT-17 | 1 |
| T425 | | Libro grande: una transferencia con 80 puntos, 60 pendientes y 60 contratos produce un libro que abre con `exceljs`, con validaciones y formato condicional que cubren **todas** las filas escritas y en un tiempo razonable | `npx vitest run src/modules/pmo/export/transfer-xlsx.test.ts -t "80 puntos"` verde, rojo primero: la última fila de Paquete, de Pendientes y de Contratos tiene su validación; la generación tarda ≤ 1,5 s | T424 | CT-24 | 1 |
| T451 | | Ejemplo versionado del Excel exportado: `fixtures/libro-transferencia-v1/P-021-transferencia.xlsx`, generado por un script de prueba versionado desde `newTransfer()` con datos fijos y reloj fijo, y una prueba que lo lee (8a) | `npx vitest run src/modules/pmo/export/transfer-xlsx.fixture.test.ts` verde, rojo primero: abre con `exceljs`, tiene las 10 hojas, los encabezados de la página y `_meta` versión 1, y el exportador de hoy produce **las mismas hojas y encabezados** (comparación hoja por hoja); T440 prueba que el Tablero lo reconoce | T424 | CT-24 | 1 |

**T424 — Interfaces**
- Consumes: `summarize` (T406), `scheduleCompliance` (T407), `Project` (con `general` y `schedule`).
- Produces: `buildTransferWorkbook(project: Project, transfer: TransferData, ctx: { today: IsoDay; author: string; now: string }): Promise<Uint8Array>`; nombre de archivo `{ID}-transferencia.xlsx`.

### Bloque D — interfaz de la pestaña (tras C; el boceto ya está aprobado)

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T426 | | Estado de la pestaña (`ui/transfer/transfer-state.ts` + hook): plantilla **sin guardar** cuando `transfer` es `null` (con el aviso «Transferencia creada»), documento guardado, borrador por `formKey` `P-###:transfer`, resumen en vivo con `today` local, solo lectura (copia de otra persona), «empezó» = guardada al menos una vez (D-6) | `npx vitest run src/modules/pmo/ui/transfer/transfer-state.test.tsx` verde, rojo primero: abrir sin transferencia muestra la plantilla y **no** escribe (el repositorio falso no recibe ninguna llamada); editar un punto guarda borrador; recargar tras un cierre simulado recupera el borrador (CT-27) | T417, T418, T419 | CT-01, CT-27 | 1 |
| T427 | | Pestaña «Transferencia y cierre» al final de `ProjectScreen` (D1), chips Resumen · Entrega · Paquete · Pendientes · Contratos y servicios · Cierre y firmas, barra de guardar con «Guardar transferencia» y «Descartar cambios», estados cargando / error al abrir / error al guardar / guardado / borrador / pendiente de publicar / solo lectura | `npx vitest run src/modules/pmo/ui/transfer/TransferTab.test.tsx src/modules/pmo/ui/ProjectScreen.test.tsx` verde, rojo primero: la pestaña es la última; sin transferencia ⇒ 44 puntos (CT-01); copia de otra persona ⇒ controles deshabilitados con texto | T426 | CT-01, CT-26 | 1 |
| T428 | [P] | Resumen (`ui/transfer/SummaryView.tsx`): los dos veredictos lado a lado con pastilla y texto, KPIs, avance por grupo y por fase, contratos por vencer y vencidos, servicios sin monitoreo | `npx vitest run src/modules/pmo/ui/transfer/SummaryView.test.tsx` verde, rojo primero con los datos de CT-02 a CT-12b (cada veredicto en texto, **no** solo color; cifras idénticas a `summarize`) | T406, T427 | CT-02, CT-03, CT-04, CT-05, CT-06, CT-11, CT-12, CT-12b | 1 |
| T429 | [P] | Entrega y fases (`ui/transfer/DeliveryView.tsx`, `PhaseDialog.tsx`): datos del proyecto de solo lectura, modalidad (con Definitiva «Agregar fase» sigue visible pero deshabilitada con su explicación), diálogo de fase, confirmación de quitar con «Cancelar» como foco inicial y los pendientes que quedarían sin fase | `npx vitest run src/modules/pmo/ui/transfer/DeliveryView.test.tsx` verde, rojo primero: CT-16 (los datos del proyecto no son editables), CT-09 (las tres etiquetas), CT-28 (quitar fase con 2 pendientes pide confirmación y los deja sin fase) | T408, T427 | CT-09, CT-16, CT-28 | 1 |
| T430 | [P] | Paquete (`ui/transfer/PackageView.tsx`, `PointDialog.tsx`, `GroupsDialog.tsx`): lista con filtros (texto, grupo, estado, solo críticos) y «sin resultados», editor de punto, agregar punto, grupos con el aviso al quitar uno que tiene puntos | `npx vitest run src/modules/pmo/ui/transfer/PackageView.test.tsx` verde, rojo primero: CT-15 (tras quitar T-44 el nuevo es T-45), CT-28 (quitar grupo con puntos no se permite y el aviso dice qué hacer), el filtro «solo críticos» deja 28 | T408, T427 | CT-15, CT-28, CT-26 | 1 |
| T431 | [P] | Pendientes y contratos (`ui/transfer/PunchView.tsx`, `ContractsView.tsx` y sus diálogos): severidades y estados con texto, cerrar sin fecha toma hoy, pastillas de contrato «Vencido hace N d», «Vence en N d», «Entregado sin monitoreo» y «En monitoreo», monitoreo «Sí» copia la fecha de entrega, errores en español junto al campo | `npx vitest run src/modules/pmo/ui/transfer/PunchView.test.tsx src/modules/pmo/ui/transfer/ContractsView.test.tsx` verde, rojo primero: CT-13, CT-14, CT-07 (cuatro contratos de la spec con hoy 2027-03-01), CT-29 (fin antes del inicio no se guarda y el mensaje lo explica) | T408, T409, T427 | CT-07, CT-13, CT-14, CT-29 | 1 |
| T432 | [P] | Cierre y firmas (`ui/transfer/CloseView.tsx`): indicadores, cumplimiento del cronograma **calculado y no editable** con su fórmula en texto, o campo 0–100 sin línea base, variación del costo, las 6 firmas (rol editable) y lecciones | `npx vitest run src/modules/pmo/ui/transfer/CloseView.test.tsx` verde, rojo primero: CT-17 (91 % y 105 % no editables; sin línea base, campo 0–100), CT-10 (+5,0 % y vacío), las firmas no cambian ningún veredicto en pantalla | T407, T427 | CT-10, CT-17 | 1 |
| T433 | | Encabezado del proyecto y aviso: veredicto del Acta de Transferencia y críticos pendientes en cualquier pestaña (solo si la transferencia empezó), aviso con texto y botón «Ir a Transferencia y cierre» cuando el veredicto final es «SÍ» y el proyecto no está «Cerrado» | `npx vitest run src/modules/pmo/ui/ProjectScreen.test.tsx -t "transfer"` verde, rojo primero: CT-21 (el aviso aparece con texto; el estado, el PC6 y la salud **no** cambian); sin transferencia no hay encabezado ni aviso | T419, T427 | CT-21 | 1 |
| T434 | | Recorrido solo con teclado y axe de las seis vistas y todos los diálogos: orden de tabulación, foco visible, foco atrapado y devuelto, Escape, cada estado con texto o glifo | `npx vitest run src/modules/pmo/ui/transfer/TransferKeyboard.test.tsx` verde, rojo primero: 0 violaciones de axe en cada vista y a 375 px sin desborde horizontal | T428, T429, T430, T431, T432, T433 | CT-26 | 1 |

**T426 — Interfaces**
- Consumes: `projects.get`/`projects.update`/`drafts.*` (IPC existente), `newTransfer` (T404), `summarize` (T406), `localDay` de `src/shared/day.ts`.
- Produces: `useTransfer(projectId): { state: 'loading' | 'error' | 'ready'; transfer: TransferData; saved: boolean; started: boolean; readOnly: boolean; summary: TransferSummary; edit(fn): void; save(): Promise<SaveResult>; discard(): void }`.

### Bloque E2 — actas en PDF y botones de exportar (tras D y E1)

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T435 | | Vistas de las dos actas: modelo puro de la vista (`ui/transfer/acta-model.ts`) y componentes `ActaTransferencia.tsx` (A4 horizontal, 3 hojas) y `ActaFinal.tsx` (A4 vertical, 2 hojas), siempre en claro, con las secciones de la spec (*Imprimir las actas*), el veredicto vigente (también «NO todavía»), casillas de aceptación, las 6 firmas y, en la Final, el periodo de garantía en blanco | `npx vitest run src/modules/pmo/ui/transfer/ActaTransferencia.test.tsx src/modules/pmo/ui/transfer/ActaFinal.test.tsx` verde, rojo primero: CT-23 (cada sección de la lista de la spec aparece en el modelo; con «NO todavía» el acta lo dice; los datos del proyecto salen de `general`; 80 puntos paginan sin perder ninguno; el acta lleva el logo y la identidad de CMI incluidos en el instalador, sin ninguna petición a internet) | T406, T427 | CT-23 | 1 |
| T436 | | `transfer.exportPdf`: nombre `{ID}-acta-transferencia.pdf` o `{ID}-acta-aceptacion-final.pdf`, `choosePdfPath`, `printPdf` con parámetro de orientación (Transferencia horizontal, Final vertical) en `main.ts`, `NotStarted` sin transferencia guardada, `CannotWrite` si el destino está abierto, `PdfFailed` si falla la generación | `npx vitest run src/main/api.test.ts -t "CT-23"` verde, rojo primero: cancelar ⇒ `{ saved: false }`; `printPdf` recibe `landscape: true` para la Transferencia y `false` para la Final; sin transferencia ⇒ `NotStarted`; el renderer nunca manda ruta | T402, T435, T421 | CT-23 | 2 |
| T437 | | `transfer.exportExcel`: el principal lee el proyecto de la base (no de lo que mande el renderer), arma el libro con `buildTransferWorkbook`, pide el destino con el cuadro nativo y escribe; `NotStarted` sin transferencia guardada; botones Exportar a Excel (libro 27) e Imprimir cada acta en la pestaña con «preparando», «exportado» y los errores con «Reintentar» | `npx vitest run src/main/api.test.ts src/modules/pmo/ui/transfer/TransferTab.test.tsx -t "CT-24"` verde, rojo primero: sin transferencia guardada los botones están deshabilitados con su explicación; con ella escribe el archivo y el libro abre con `exceljs` con las 9 hojas del libro 27; destino abierto ⇒ `CannotWrite`; no cambia nada en la base | T402, T424, T427, T436 | CT-24 | 2 |

**T436 — Interfaces**
- Consumes: `printPdf(opts: { landscape: boolean }): Promise<Buffer>` (`main.ts`; el parámetro es nuevo, hoy imprime siempre en horizontal), `choosePdfPath`, `ActaTransferencia` / `ActaFinal` (T435).
- Produces: `transfer.exportPdf({ projectId, act }) → { saved: boolean } | { error: 'NotStarted' | 'CannotWrite' | 'PdfFailed' }`.

### Bloque F — Tablero (tras B1 y C; en paralelo con D)

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T438 | | **Primer corte de rendimiento (R3), antes del panel:** escenario en `portfolio/perf.perf.ts` con 200 copias v3 de 80 puntos, 60 pendientes y 60 contratos y cronograma de 250 tareas; mide leer, analizar, validar y sacar el `digest` | `npm run perf -- src/modules/pmo/portfolio/perf.perf.ts -t "transferencia"` verde con ≤ 3,5 s en la máquina de desarrollo (tope 5 s); cifra copiada en `progress/pmo-transferencia-cierre.md`; **si no cumple**, la tarea se cierra con el aviso a R3 y T439 pasa a precalcular el digest en `computed.transfer` | T410, T420 | CT-20 | 1 |
| T439 | | `normalize.ts` y `model.ts`: `PortfolioProject.transferDigest: TransferDigest \| null` y `transferIssue: string \| null` desde `readCopy`; copias v1 y v2 ⇒ ambos `null`; el loader no pierde el proyecto cuando `transferIssue` existe | `npx vitest run src/modules/pmo/portfolio/normalize.test.ts src/modules/pmo/portfolio/loader.test.ts -t "transfer"` verde, rojo primero: CT-25 (copia v3 con `transfer` ilegible ⇒ el proyecto está, con motivo en español, y los demás no cambian); copia v2 ⇒ sin transferencia | T421, T438 | CT-25 | 1 |
| T440 | [P] | `read-workbook.ts` reconoce el libro de transferencia (`_meta.type = pmo-transferencia`, o hoja «Entrega» sin «Proyectos»): ni ilegible ni libro de portafolio, 0 proyectos, sin avisos; y «Importar desde Excel» lo rechaza con el texto de la página de cambios §5 | `npx vitest run src/modules/pmo/portfolio/read-workbook.test.ts src/modules/pmo/import -t "transferencia"` verde, rojo primero: el libro que genera T424 se reconoce en el Tablero y se rechaza en la importación con «Este es un libro de transferencia, no de proyectos. La transferencia se captura en la app y no se importa.»; un libro con «Proyectos» sigue leyéndose como hoy | T424, T451 | CT-24 | 1 |
| T441 | | `aggregate.ts`: `resolveTransfer` una vez con el corte del Tablero; fila del proyecto con avance del paquete, críticos pendientes, pendientes Altos, contratos por vencer y vencidos y los dos veredictos; filtro «listos para firmar» (veredicto de Transferencia **o** Final en «SÍ»); la salud y el nivel **no** cambian | `npx vitest run src/modules/pmo/portfolio/aggregate.test.ts -t "transfer"` verde, rojo primero: CT-22 (tres proyectos, uno listo ⇒ el filtro deja solo ese), CT-07 con el corte del Tablero, la salud de cada proyecto idéntica con y sin transferencia | T410, T439 | CT-22, CT-07 | 1 |
| T442 | | Interfaz del Tablero: panel «Transferencia y cierre por proyecto» con chips «Todos» / «Listos para firmar», pastillas de veredicto con glifo y texto, motivo de una transferencia ilegible y aviso con enlace a Datos, texto «Libro de transferencia (.xlsx)» en Datos | `npx vitest run src/modules/pmo/ui/portfolio -t "transfer"` verde, rojo primero: CT-22 (el filtro muestra solo el listo con su veredicto en texto), CT-25 (el motivo se ve en la fila y en el aviso), 0 violaciones de axe y sin desborde a 375 px | T440, T441 | CT-22, CT-25, CT-26 | 1 |
| T443 | | Medición final de rendimiento con el panel montado | `npm run perf` completo verde: Tablero con 200 copias v3 ≤ 5 s (meta ≤ 3,5 s) con el panel; cifras en `progress/pmo-transferencia-cierre.md` | T442 | CT-20 | 1 |
| T450 | | Ficha de solo lectura en el Tablero (D-11): `ui/portfolio/ProjectTab.tsx` suma la sección «Transferencia y cierre» con el aviso «Solo lectura» y el resumen del digest (los dos veredictos con sus motivos, avance, críticos pendientes, pendientes Altos, contratos por vencer y vencidos, servicios sin monitoreo, fases y firmas), sin ningún control de editar, guardar, imprimir ni exportar | `npx vitest run src/modules/pmo/ui/portfolio/ProjectTab.test.tsx -t "transfer"` verde, rojo primero: proyecto con transferencia ⇒ la sección con cifras idénticas a `resolveTransfer` y ningún botón; sin transferencia ⇒ «Sin transferencia guardada.»; transferencia ilegible ⇒ el motivo en español; los veredictos y las cifras de la ficha salen de la misma función que `summarize` (misma entrada ⇒ mismos textos); 0 violaciones de axe y sin desborde a 375 px | T441, T442 | CT-25, CT-26; spec «Qué podrá hacer» (solo lectura) | 1 |

**T439 — Interfaces**
- Consumes: `readCopy` (T420), `digest` (T410).
- Produces: `PortfolioProject.transferDigest: TransferDigest | null`, `PortfolioProject.transferIssue: string | null`.

**T441 — Interfaces**
- Consumes: `resolveTransfer(d, cutoff)` (T410).
- Produces: `ProjectRow.transfer: { packagePct: number; criticalPending: number; openHigh: number; dueSoon: number; expired: number; verdictTransfer: Verdict; verdictFinal: Verdict; ready: boolean } | null`; `Filters.readyToSign: boolean`.

### Bloque G — e2e y cierre

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T444 | | `e2e/transferencia.e2e.ts` con Electron real, **una sola** prueba de punta a punta (§5.5): abrir la pestaña, marcar puntos, registrar un pendiente Alto, ver el veredicto pasar a «NO todavía» y luego a «SÍ», imprimir las dos actas (el PDF tiene el número de páginas esperado, `/MediaBox` horizontal para la Transferencia y vertical para la Final, y no está vacío; el contenido se prueba en el modelo de la vista de T435), exportar y abrir el `.xlsx` con `exceljs`, ver el proyecto en el Tablero con el filtro, cierre forzado con un punto a medio editar y reapertura, detector de red, anchos 375/768/1440 sin desborde, axe | `npm run e2e -- e2e/transferencia.e2e.ts` verde: CT-01, CT-03, CT-05, CT-18, CT-22, CT-23, CT-24, CT-26, CT-27; ninguna petición de red; con 80 puntos el PDF paginado tiene más hojas que con 44 | T437, T436, T442 | CT-01, CT-03, CT-05, CT-18, CT-22, CT-23, CT-24, CT-26, CT-27 | 1 |
| T445 | | Arranque con migración y respaldo: ampliar `e2e/arranque.e2e.ts` con un perfil que trae la base de `fixtures/base-v3/pulse.db` | `npm run e2e -- e2e/arranque.e2e.ts` verde, rojo primero (falla sin T414 y T415): con la base v3, `startupMs` ≤ 5 000 ms hasta la primera pantalla, la base queda en v4 y existe un `pulse.antes-v4-*.db` idéntico al original; los proyectos no tienen transferencia | T415, T444 | CT-19 | 1 |
| T446 | [P] | Fusionar los cambios aprobados en `pmo/formato-lectura-portafolio.md` (libro de transferencia, digest, motivo), `pmo/importacion-excel.md` (rechazo del libro de transferencia) y `pmo/cambios-excel-proyecto-y-copia.md` (tabla de versiones: copia v3 y base v4), cada uno con su línea en *Revisiones*; actualizar la spec (*Revisiones*) | `grep -n "pmo-transferencia" 02-DOCS/wiki/pmo/formato-lectura-portafolio.md 02-DOCS/wiki/pmo/importacion-excel.md 02-DOCS/wiki/pmo/cambios-excel-proyecto-y-copia.md` da la línea de revisión en las tres | T440 | CT-18, CT-24, CT-25 | 0 |
| T447 | | Capturas fechadas contra el boceto y recorrido solo con teclado de cada pantalla nueva | capturas en `02-DOCS/wiki/sdd/progress/img/pmo-transferencia-cierre-pantallas/` (fecha en el nombre) por pantalla y ancho; `progress/pmo-transferencia-cierre.md` lista las diferencias con el boceto (o «ninguna») y el recorrido con teclado | T444 | CT-26 | 1 |
| T448 | | **Prueba manual del responsable** (antes de instalar en los 7, §4.7): una base real migra, abre la pestaña, guarda una transferencia, imprime las dos actas, exporta el libro 27 y lo compara con el original; confirma el texto de las declaraciones de aceptación (R7) y los pendientes «por confirmar» del Excel (R4) | `02-DOCS/wiki/sdd/progress/pmo-transferencia-cierre-prueba-manual.md` con pasos, fecha y veredicto «pasa» del responsable; respuestas a R4 y R7 | T444 | CT-19, CT-23, CT-24 | 0 |
| T449 | | **Cierre (`verify`):** todos los done-checks, gates completos, matriz CT-01 a CT-29 con su prueba y salida en `progress/pmo-transferencia-cierre.md`, cobertura ≥ 80 % en `transfer/`, exportación, migración y copia, fixtures de todas las versiones leídos (base v3, copia v2 y v3, libro 27), plan de vuelta atrás comprobado, `npm audit` sin altas | `npx prettier --check src e2e && npx eslint src e2e --max-warnings 0 && npx tsc --noEmit -p . && npx vitest run && npm run e2e && npm run perf` exit 0, y `npx vitest run --coverage src/modules/pmo/transfer src/modules/pmo/export src/modules/pmo/main src/modules/pmo/portfolio` ≥ 80 % de líneas en cada una; `npm audit --audit-level=high` exit 0 | todas | todos | — |

### Cobertura (criterio → tareas)

| CT | Tareas |
| --- | --- |
| CT-01 | T401, T404, T426, T427, T444 |
| CT-02, CT-03, CT-04, CT-05, CT-06 | T405, T406, T428 |
| CT-07 | T405, T406, T410, T431, T441 |
| CT-08, CT-09 | T405, T406, T429 |
| CT-10 | T405, T406, T423, T424, T432 |
| CT-11, CT-12, CT-12b | T405, T406, T428 |
| CT-13, CT-14 | T408, T431 |
| CT-15 | T408, T410, T422, T430 |
| CT-16 | T419, T429 |
| CT-17 | T407, T423, T424, T432 |
| CT-18 | T403, T416, T420, T421, T422, T444, T446 |
| CT-19 | T403, T413, T414, T415, T445, T448 |
| CT-20 | T412, T438, T443 |
| CT-21 | T419, T433 |
| CT-22 | T410, T441, T442, T444 |
| CT-23 | T402, T435, T436, T444, T448, T452 |
| CT-24 | T402, T423, T424, T425, T437, T440, T444, T446, T448, T451, T452 |
| CT-25 | T420, T421, T439, T442, T446, T450 |
| CT-26 | T411, T427, T430, T434, T442, T444, T447, T450 |
| CT-27 | T416, T417, T418, T426, T444 |
| CT-28 | T408, T429, T430 |
| CT-29 | T409, T417, T431 |

Toda tarea cita al menos un CT y todo CT tiene al menos una tarea. T449 traza a todos. Requisitos de la spec que no son un CT: solo lectura en el Tablero ⇒ T450; ejemplos en `fixtures/` del Excel exportado ⇒ T451; textos nuevos aprobados ⇒ T452. Ninguna tarea toca la
importación de libros 27, el cierre automático del proyecto ni el PC6, el documento de Cierre (plantilla 08), carpetas,
permisos, Tutorial ni plantas nuevas (fuera de alcance).

**Orden y paralelismo.** Arrancan a la vez (archivos disjuntos): T401, T402 y, tras T401, T407, T408, T409 y T411. T403
espera a T401. En B1, T405 → T406 → T410 son serie; T404 va tras T401. B2 es serie (T413 → T414 → T415) y empieza tras T403.
En C todo es serie: comparten `model.ts`, `repository.ts`, `service.ts`, `published-copy.ts` o `api.ts` (T416 → T417 →
T418 → T419 → T420 → T421 → T422). **Serie obligada sobre `api.ts`:** T402 → T415 → T418 → T421 → T436 → T437 (cada una
espera a la anterior aunque estén en bloques distintos). E1 (T423 → T424 → T425) corre en paralelo con C (archivos
propios). Tras C: D (T426 en adelante) y F (T438 en adelante) corren en paralelo entre bloques; dentro de D, T428 a T432 son
`[P]` entre sí (cada una tiene sus archivos y todas esperan a T427), y T434 las cierra. El número de la tarea no fija el
orden: manda *Depends-on*.

## Review Workload Forecast

| Dimension | Forecast | Why |
| --- | --- | --- |
| Estimated changed lines | 7.400 – 10.000 (≈ 55 % pruebas): A ≈ 250, B1 ≈ 1.700, B2 ≈ 450, C ≈ 1.600, E1 ≈ 1.850, D ≈ 1.900, E2 ≈ 700, F ≈ 1.200, G ≈ 500 | dominio puro con propiedades, migración con volcados, novena sección en repositorio, servicio y copia, tres versiones de lectores, libro 27, dos actas, seis vistas y panel del Tablero |
| Files / areas | ≈ 75 archivos nuevos o tocados: `transfer/` (≈ 16), `export/` (≈ 2), `main/` (≈ 10), `portfolio/` (≈ 8), `ui/transfer/` (≈ 22) y `ui/` existentes (≈ 5), `api.ts` y sus cuatro sitios de IPC, `shared/` (≈ 3), `e2e/` (≈ 2), `fixtures/` (3 ejemplos nuevos más el libro 27 de encabezados), 5 páginas y specs de `02-DOCS` | ver §2 y §3.8 |
| Risk | máximo tier 2: **8 tareas** (T402, T414, T415, T418, T436 y T437 por `rsc`; T420 y T421 elevadas por el plan §6), cada una con 3 revisores y aprobación humana; 3 en tier 0 (T446, T448 y T452, solo `02-DOCS`), el cierre T449 sin tier y las otras 40 en tier 1 | migración de la base, versión de la copia por proyecto con cinco lectores, IPC y escritura de archivos del equipo |
| Suggested delivery | `ask-on-risk`, por bloques sobre la rama de trabajo, sin push: (A) T401–T403, T452 · (B1) T404–T412 · (B2) T413–T415 · (C) T416–T422 · (E1) T423–T425, T451 · (D) T426–T434 · (E2) T435–T437 · (F) T438–T443, T450 · (G) T444–T449; el responsable aprueba cada bloque antes de su commit y cada tarea tier 2 aparte | supera con mucho `review_budget` (400 líneas, 12 archivos) de `config.yaml`; cada bloque cabe en una revisión humana |

## Revisiones

- 2026-12-11 — Borrador §0–§7 a partir de la spec aclarada, el boceto y las tres páginas del principio 24 aprobados.
- 2026-12-11 — **Aprobado por el responsable** el diseño §0–§7 y D-1 a D-10 tal cual. La fase `tasks` añade *Tasks*
  (T401 a T449), la cobertura CT-01 a CT-29 y el Review Workload Forecast; añade también `branch: spec-pmo-proyecto` a
  la cabecera de la spec (lo exige `rsc` para las tareas tier 2; `spec gate` da PASS).
- 2026-12-11 — Correcciones tras `analyze` (BLOCKED, 2 HIGH): H-1 (ficha de solo lectura del Tablero: D-11 y T450), H-2 (ejemplo `.xlsx` versionado: T451), M-1 (contenido de las actas sin dependencia nueva: D-12), M-3 (textos nuevos aprobados: T452), M-4 (cobertura de `main/` y `portfolio/` en T449), M-5 (*Depends-on* de la cadena de `api.ts`), L-2 y L-4. Ahora 52 tareas (T401 a T452); los IDs no se renumeran.
- 2026-12-11 — **El responsable aprueba D-11 y D-12** (ficha de solo lectura en el Tablero, apartándose de D15 del boceto; contenido de las actas sin dependencia nueva). Cierra N-1, N-2 y N-3 del segundo `analyze`.
- 2026-12-11 — **T452 hecha:** el responsable aprobó los cuatro textos («Esta transferencia aún no está guardada…», «Guarda la transferencia para exportarla o imprimirla.», «Solo lectura» y «Sin transferencia guardada.»); están en el apéndice del boceto.
