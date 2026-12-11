---
type: plan
title: Plan — Núcleo PMO · Cronograma del proyecto
description: CÓMO se construye el cronograma dentro del proyecto — dominio puro de cálculos (CR-01 a CR-12) y de hitos y % vigentes, sección `schedule` del proyecto con migración v3 aditiva, copia publicada v2, importación del libro 25 con el patrón ranura/token y deshacer compartido, exportación a Excel, Gantt y PDF propios, Tablero con su fecha de corte; pruebas por CR, bloques con tier y riesgos.
tags: [sdd, plan, pmo, cronograma]
timestamp: 2026-12-07T21:00:00Z
topic: sdd
slug: pmo-cronograma
status: approved
---

# Plan — Núcleo PMO · Cronograma del proyecto

> Spec: [pmo-cronograma](../specs/pmo-cronograma.md) (aprobada 2026-12-07, CR-01 a CR-50) · Constitución
> [v2.1.1](../constitution.md) · Páginas G1 aprobadas: [formato-libro-cronograma](../../pmo/formato-libro-cronograma.md),
> [formato-excel-cronograma](../../pmo/formato-excel-cronograma.md),
> [cambios-excel-proyecto-y-copia](../../pmo/cambios-excel-proyecto-y-copia.md) · Hereda los planes
> [pmo-proyecto](pmo-proyecto.md), [pmo-portafolio](pmo-portafolio.md) y [pmo-importacion](pmo-importacion.md) ·
> Estado: **aprobado por el responsable el 2026-12-07 (diseño §0–§7 y decisiones D-1 a D-12 tal cual)** · Última actualización: 2026-12-07
> Este plan dice **cómo**. No trae código. La sección *Tasks* (T301 en adelante) la añadió la fase `tasks` **después** de que el
> responsable aprobara el diseño. Las páginas G1 son vinculantes para formatos y textos; donde este plan necesita algo
> que ellas no dicen, lo marca como **decisión abierta** (§7) en lugar de inventarlo.

## 0. Restricciones globales

Se heredan **todas** las de `pmo-proyecto` §0, `pmo-portafolio` §0 y `pmo-importacion` §0.3. Se copian **literales**
abajo (§0.1 a §0.3) para quien trabaje aislado; §0.4 trae las propias de este plan, que **precisan** las heredadas
donde chocan (están listadas al final de §0.4).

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

### 0.3 Heredadas de `pmo-importacion` §0.3 (copia literal)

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

### 0.4 Propias de este plan

Valores exactos, para quien trabaje aislado y para quien revise:

- **Sin dependencias nuevas** (principio 18): Gantt en HTML + SVG propio, PDF con `webContents.printToPDF` (como el
  Tablero), Excel con `exceljs` 4.4.0 y `jszip` 3.10.2 ya instalados, validación con `zod` 4. Ninguna librería de
  gráficos, de fechas, de tablas ni de pruebas por propiedades (generador con semilla fija escrito en la prueba).
- **Base:** esquema de la base de la versión **2 a la 3**, con **una** migración **aditiva** (tres tablas nuevas; ninguna
  tabla ni columna existente cambia; ningún dato se mueve). Antes de migrar, **copia de respaldo automática** de
  `pulse.db` (§4.5). Hacia adelante solo; la vuelta atrás manual está documentada y probada (§4.5).
- **Formatos y versiones** (página [cambios-excel-proyecto-y-copia](../../pmo/cambios-excel-proyecto-y-copia.md) §6):
  copia publicada `meta.module = "pmo-proyecto"`, `schemaVersion` **1 → 2**; Excel del proyecto `_meta.type =
  "pmo-proyecto"`, `schemaVersion` **1 → 2**; Excel del cronograma `_meta.type = "pmo-cronograma"`, `schemaVersion`
  **1** (artefacto nuevo). Cada versión con ejemplo en `fixtures/` y prueba que lo lee; las versiones 1 se siguen
  leyendo (8a, CR-47).
- **Topes del cronograma:** **250 tareas** y **12 fechas clave** por proyecto; fase **1 a 7**; duración entero **≥ 0**;
  % de avance **0 a 100** (vacío ≠ 0 en la captura, 0 en el cálculo); **una** dependencia por tarea; **una** línea base.
- **Reglas de cálculo, literales de la spec** (*Cálculos*): peso = duración con mínimo 1; avance efectivo = 100 si
  % = 100 o (fin real y % vacío), si no % (vacío = 0); estado en este orden **Completada → Atrasada → En riesgo → En
  curso → No iniciada**, con «En riesgo» = inicio plan < corte sin inicio real y sin avance, **o** fin plan − corte
  **≤ 1** con avance efectivo **< 90**; una regla con fecha vacía no se cumple; hitos próximos = Hito = Sí, no
  completados, fin plan en **[corte, corte + 14]**; fechas clave: Sin fecha → Sin actividad ligada → En fecha (margen
  ≥ 0) → Choque; redondeo de % mostrado al entero con **0,5 hacia arriba**, cálculos y señales con el valor exacto.
- **Correspondencia de estados (decisión 7 del 2026-12-07):** Completada → Completado; Atrasada → Atención; En riesgo →
  En riesgo; En curso y No iniciada → Saludable. Ningún hito del cronograma es «Crítico».
- **Fecha de corte por vista:** Cronograma, su PDF y su Excel = la del cronograma o, vacía, hoy (en el Excel, la fecha
  de exportación); pantalla del proyecto y «Mis proyectos» = hoy; Tablero = su fecha de corte. **«Hoy» es siempre la
  fecha local del equipo**, la misma en el proceso principal y en la interfaz (§4.6), y en las pruebas un reloj fijo.
- **Lo calculado no se guarda:** ni estado, ni peso, ni avance, ni hitos ni % vigentes van a la base ni a `data` de la
  copia (solo a `computed`, informativo). Hitos (`milestones[]`) y `general.scheduleProgressPct` guardados son **de
  referencia**: nunca se borran, nunca se mezclan, no se capturan de nuevo (§3.4).
- **Una sola regla de «vigentes»:** hitos y % vigentes salen de **una** función pura (`schedule/vigentes`); la pantalla
  del proyecto, «Mis proyectos», la copia (`computed`), el Excel del proyecto y el Tablero la llaman con su fecha de
  corte. Nadie más recalcula hitos ni %.
- **IPC: de 27 a 31 operaciones** (`scheduleImport.inspect`, `scheduleImport.apply`, `schedule.exportExcel`,
  `schedule.exportPdf`); leer y guardar el cronograma usan `projects.get` y `projects.update` (sección `schedule`);
  deshacer y su estado siguen siendo `import.undo` e `import.status`, **compartidos** (§3.2). Cambiar el contrato toca
  los sitios de §3.7.
- **Revisión de datos:** el mismo `dataRevision` de `createApp`, **solo `handle` lo escribe**; `scheduleImport.apply`
  entra en `DATA_CHANGING_OPERATIONS` y sube la revisión solo si aplicó algo. **Ningún `await`** dentro de
  `scheduleImport.apply` ni de `import.undo`.
- **Libro de cronograma = entrada no confiable:** solo `.xlsx`; los topes literales del lector del Tablero (10 MB
  comprimido, 50 MB descomprimido, 16 MiB por hoja, 2 MiB por otra parte, 500 partes, 2 000 filas por hoja, 50 hojas,
  5 000 caracteres por celda, partes OOXML permitidas, sin imágenes ni macros); lectura solo en el proceso principal;
  el renderer nunca manda ruta ni contenido del libro; nada se escribe hasta aplicar.
- **Textos:** los de las páginas G1 (§8 de [formato-libro-cronograma](../../pmo/formato-libro-cronograma.md), §1 de
  [formato-excel-cronograma](../../pmo/formato-excel-cronograma.md), §4.4 y §5 de
  [cambios-excel-proyecto-y-copia](../../pmo/cambios-excel-proyecto-y-copia.md)), copiados tal cual a un módulo
  `reasons` del cronograma; un texto nuevo solo entra con la aprobación del responsable (§7, D-10).
- **Rendimiento** (principio 22 y metas del plan, §5.3): Tablero con 200 copias v2 de 250 tareas en **≤ 5 s** (meta de
  la máquina de desarrollo **≤ 3,5 s**); recálculo de un cronograma de 250 tareas **≤ 5 ms** (mediana de 100 corridas);
  modelo del Gantt de 250 tareas **≤ 10 ms**.
- **Accesibilidad:** WCAG 2.2 AA; tabla, Resumen, Fechas clave, Gantt, diálogos y vista previa **solo con teclado**,
  foco visible, cada estado con texto o glifo; **0 violaciones de axe** en cada pantalla nueva.
- **Gates literales de cada tarea:** `npx prettier --check src e2e` · `npx eslint src e2e --max-warnings 0` ·
  `npx tsc --noEmit -p .` · `npx vitest run` · `npm run e2e` (cuando la tarea toca el flujo de punta a punta o la
  interfaz) · `npm run perf` (cuando toca el Tablero o el recálculo). Un gate que no corrió se reporta «no corrió».
- **Puertas del responsable:** G1 **cumplida** (las tres páginas aprobadas el 2026-12-07); **G2** = boceto aprobado
  por escrito **antes de cualquier interfaz** (pestaña Cronograma con tabla, Resumen, Fechas clave y Gantt; sección de
  hitos y avance de la pantalla del proyecto con vigentes y referencia; vista previa de la importación; maquetación del
  PDF; texto de Datos del Tablero). Dominio, base, servicio e IPC no esperan a G2.
- **Aislamiento de quien implementa:** sin commit, sin push, sin cambio de rama; el commit lo hace el responsable al
  aprobar cada bloque. Autoría humana, sin pie de IA (14). Ninguna llamada de red, ni en pruebas.

**Precisiones de lo heredado.** (1) «Sin migración de esquema» de `pmo-importacion` §0.3 era de esa spec; esta trae la
migración v3 (arriba). (2) «Operaciones IPC: de 23 a 27» pasa a **27 → 31**. (3) «Excel: solo exportación en este
spec» y «hojas PULSE» de `pmo-proyecto` se amplían con el **libro del cronograma** (exportar e importar, 3b v2.1.1).
(4) «Solo lectura» sigue valiendo para el Tablero: reconoce los libros de cronograma sin leer su contenido.
(5) «Copias publicadas = entrada no confiable» incluye ahora `data.schedule` (validado contra esquema v2 con sus
topes).

## 1. Contexto y restricciones

- **Criterios que más pesan:** CR-13 a CR-19 (de dónde salen hitos y %, y no perder lo capturado: cambian lo que ven
  todas las pantallas y el Tablero), CR-18 y CR-47 (migración y versiones anteriores), CR-28 (copia y recuperación),
  CR-32 a CR-44 (importación de un libro no confiable), CR-34 (deshacer compartido), CR-46 (rendimiento).
- **Fuentes vinculantes de formato:** las tres páginas G1. Sus **propuestas** quedaron aprobadas con las páginas (lo
  dice cada una: «la propuesta de cada una es la regla vigente si se aprueba la página sin otra indicación»). Siguen
  **por confirmar con el libro real** P-1 a P-9 (encabezados, % avance, logo, fórmulas, hoja Proyecto) y E-1 a E-6
  (anchos, títulos, listas del exportado): el diseño es tolerante a ellos (§7, R1).
- **Lo que el código dice y la spec o las páginas solo suponían** (leído el 2026-12-07):
  1. La base está en la **versión 2** (`src/modules/pmo/main/schema.ts`, `pmoMigrations`); `migrate` corre todas las
     pendientes en **una** transacción y rechaza una base más nueva (`newerVersion`, «Actualiza la app»). No hay
     copia de respaldo antes de migrar.
  2. **Cinco lectores** de copias publicadas fijan `schemas: { 1: … }`: `publisher.ts` (autocomprobación),
     `recovery.ts` (dos veces), `portfolio/loader.ts`, `api.ts` (`problemsOf`) e `ids.ts` (`readPublishedIds`, con un
     esquema de identidad laxo). C-2 de la página es **parcial**: una copia v2 que `ids.ts` no entiende cae en
     `problems`, y `publishedIds` **sí** toma el ID del nombre del archivo (`P-###.json`); lo que se pierde es su autor
     y su detección como choque (`findIdConflicts`). Igual hay que aceptar la v2.
  3. El lector del Tablero avisa con `schemaVersion ≠ "1"` en `_meta` (`read-workbook.ts`, `authorWarnings`) y
     rechaza todo libro sin hoja «Proyectos» (`readLoaded`) antes de mirar nada más (C-1 y C-4 de las páginas).
  4. `parsePercent` (`portfolio/cells.ts`) no ve el formato de la celda: ≤ 1 es fracción (C-3).
  5. **«Hoy» difiere entre procesos:** el principal usa `now().slice(0, 10)` sobre un instante ISO en **UTC**
     (`api.ts`), la interfaz usa la fecha **local** (`ui/format.ts`, `todayIso`). En Honduras (UTC−6), de 18:00 a
     24:00 el principal ya está «mañana». CR-14 y CR-16 exigen la misma cifra en proyecto y Tablero: se corrige (§4.6).
  6. `SectionRows` tiene siete secciones; `SECTIONS` lo recorren el repositorio, la validación, el esquema de `formKey`
     de los borradores (`api.ts`) y la importación del libro de portafolio (`import/plan.ts`, `guard.ts`,
     `test-compare.ts`, `test-oracle.ts`), que además lee `ProjectContent[section]`.
  7. El deshacer (`UndoRecord`) vive **dentro** de `ImportService` (`import/service.ts`); la ranura
     (`import/session.ts`) está tipada a `ProjectContent[]`. Compartirlos exige extraerlos.
  8. El Tablero corre los agregados **en la interfaz** (`ui/portfolio/usePortfolio.ts` llama `portfolio.load` y luego
     `aggregate.ts`); lo que viaja por IPC es `PortfolioProject[]` completo.
  9. Borradores: tope `MAX_DRAFT_CHARS = 256 KiB` por formulario (`api.ts`). Copia: tope `MAX_COPY_BYTES = 5 MB`.
- **Fuera de alcance (no crecer hacia ello):** Transferencia y Cierre; arrastrar barras o editar desde el Gantt;
  permisos; Tutorial; convertir hitos de referencia en tareas; cascada de fechas o camino crítico; varias líneas base;
  dependencias múltiples o con desfase; calendarios y recursos; calcular la fase actual o el estado del proyecto;
  cronograma completo en el Tablero; sincronización continua con el libro 25; crear un proyecto desde un libro 25;
  notificaciones, MS Project, plantillas, curva S.

## 2. Arquitectura

```text
 [renderer, sin Node]                               [proceso principal]                                  [disco]
  Pestaña Cronograma ──── projects.get / update ──▶ ProjectService ──▶ validación (forma + schedule/validate)
   tabla + editor de fila,   (sección `schedule`)       │                 │
   Resumen, Fechas clave,                               │                 ▼
   Gantt, línea base,                                   │            ProjectRepository ─(1 transacción)─▶ [pulse.db v3]
   borrador (drafts.*)                                  │                 schedule · schedule_task · schedule_key_date
     │  schedule/* (puro)                               ▼
     │  recalcula en vivo                       computeProject ── schedule/vigentes (hoy) ── salud, nivel, PC
     │                                                  │
  Hitos y avance (vigentes +                    refresh ─▶ publisher ─▶ copia v2 ───────────────────▶ [carpeta del equipo]
   «Referencia»), solo lectura                          │
                                                        │
  Importar cronograma ─ scheduleImport.inspect ─▶ cuadro nativo ─▶ readScheduleBook (topes) ◀── .xlsx elegido
   vista previa, confirmar       │                      │
                                 │               planScheduleImport (puro) ◀── cronograma actual
                                 │               ranura (sesión genérica, token, revisión)
                   scheduleImport.apply ─▶ recalcula plan ─▶ repo.writeImport (sección `schedule`) ─▶ UndoStore (compartido)
                   import.undo / status ─▶ ImportService.undo (mismo código para los dos libros)
  Exportar ─ schedule.exportExcel ─▶ export/schedule-xlsx (puro sobre datos) ─▶ «Guardar como» ─▶ .xlsx
  PDF ───── schedule.exportPdf ───▶ printToPDF horizontal de la vista visible ─▶ «Guardar como» ─▶ .pdf

  Tablero ── portfolio.load ─▶ loader ─▶ copias v1/v2 (+ digest del cronograma) · libros (+ «Libro de cronograma»)
   aggregate.ts: resolveVigentes(proyectos, corte del Tablero) una vez ──▶ el resto de agregados sin cambios
```

| Componente | Responsabilidad | Puro / E/S |
|---|---|---|
| `src/modules/pmo/schedule/` (**nuevo**) | Tipos del cronograma; aritmética de días ISO; cálculos CR-01 a CR-12; hitos y % vigentes y el «digest» para el Tablero; reglas de validación CR-21/CR-22; operaciones de edición (siguiente ID, quitar con efectos, fijar/reemplazar línea base); modelo del Gantt; nombres de fase y 17 responsables | **puro**: sin E/S, sin `exceljs`, sin reloj, sin DOM; lo usan principal e interfaz |
| `src/modules/pmo/schedule-import/` (**nuevo**) | Lector del libro de cronograma (bytes → lectura tolerante), plan de importación puro, textos de la página G1 §8, servicio `inspect`/`apply` | lector y plan **puros sobre bytes/datos**; el servicio es del principal |
| `src/modules/pmo/import/session.ts` y `undo-store.ts` | Ranura genérica por tipo de contenido; **un** registro de deshacer compartido por las dos importaciones | principal, en memoria |
| `src/modules/pmo/export/schedule-xlsx.ts` (**nuevo**) | Libro del cronograma v1 (formato-excel-cronograma), valores calculados con `schedule/` | puro sobre datos → `Uint8Array` |
| `model.ts`, `main/schema.ts`, `repository.ts`, `validation.ts`, `service.ts`, `compute.ts`, `published-copy.ts` | Sección `schedule`; migración v3; lectura y escritura; validación; vigentes en lo calculado; copia v2 | principal |
| `portfolio/` (`read-workbook`, `normalize`, `loader`, `aggregate`, `model`) | Reconocer el libro de cronograma; leer copias v1/v2; digest; vigentes con el corte del Tablero | puro + lectura de carpeta (ya existente) |
| `export/sheets.ts` | Excel del proyecto v2 (Hitos y % vigentes con su origen) | puro sobre datos |
| `import/plan.ts` | Enmienda de `pmo-importacion`: hitos y % solo como referencia y solo sin cronograma | puro |
| `ui/schedule/` (**nuevo**), `ui/` existentes | Pestaña Cronograma, vista previa de la importación, hitos y avance de solo lectura, impresión | renderer |

**Decisión principal: el cronograma es la octava sección del proyecto (`schedule`), con un dominio puro aparte
(`schedule/`).** Vive en `SectionRows` junto a las otras siete: se lee con `projects.get`, se guarda con
`projects.update(id, 'schedule', …)`, tiene borrador por `formKey` `P-###:schedule`, viaja en `data.schedule` de la
copia, se restaura con `repo.restore` y la importación del libro 25 lo escribe como un `ImportWrite` de tipo `complete`
con `sections: { schedule }` y `before: { schedule }`. *Por qué:* (a) reutiliza **sin código nuevo** las garantías ya
probadas del camino de guardado (validar → una transacción con el borrador → `refresh` → instantánea → publicar →
`dataRevision` sube en `handle`), que es exactamente lo que piden 4a-4b, 20 y CR-34 («editar una tarea invalida el
deshacer»); (b) el deshacer compartido sale gratis: el `UndoRecord` ya sabe restaurar secciones (`completed` con
`before`), así que `import.undo` deshace igual un libro de portafolio que un libro 25; (c) la recuperación (CR-28) y el
comparador `sameProjectData` cubren el cronograma al recorrer las secciones. *Alternativa descartada:* operaciones
propias `schedule.get`/`schedule.save`/`schedule.setBaseline` y un `Project.schedule` fuera de `SectionRows` (+3
operaciones, 33 en total): más explícito, pero duplica validación, borrador, transacción, publicación y revisión, y
obliga a un tipo nuevo de entrada en el deshacer. *Contra de la elegida:* añadir una sección toca todo lo que recorre
`SECTIONS`; la importación del libro de portafolio **no** debe tocar `schedule`. *Mitigación:* `BOOK_SECTIONS` (las
siete que trae un libro de portafolio y `ProjectContent`) frente a `SECTIONS` (las ocho del proyecto); el compilador
señala cada sitio porque `Record<Section, …>` y `book[section]` dejan de compilar (§3.4).

**Segunda decisión: un solo cálculo de «vigentes» con la fecha de corte como argumento, y un «digest» del cronograma
para el Tablero.** `vigentes(schedule, referencia, corte)` es la única fuente de hitos y % que usan la pantalla del
proyecto (hoy), «Mis proyectos» (hoy), `computed` de la copia (hoy), el Excel del proyecto (corte del cronograma) y el
Tablero (su corte). El estado de un hito depende del corte, pero sus entradas no: el normalizador del Tablero reduce
cada copia v2 a un **digest** sin corte (% global ya calculado + las tareas hito con las fechas y el avance efectivo que
el estado necesita) y la interfaz resuelve el estado con su corte. *Por qué:* la regla vive en un sitio (consistencia
CR-14/CR-16) y por IPC viajan unas decenas de bytes por hito, no 250 tareas por proyecto (CR-46). Responde Q-7 de la
página de cambios. *Descartado:* mandar las tareas completas al Tablero (≈ 30 MB por IPC con 200 × 250) y calcular
vigentes en el normalizador con un corte fijo (el Tablero cambia de corte sin recargar).

## 3. Interfaces y contratos

### 3.1 Dominio puro `schedule/` (sin E/S)

```text
types:
  IsoDay = 'AAAA-MM-DD'
  ScheduleData = { cutoffDate: IsoDay | null,
                   baseline: { version: string | null, date: IsoDay | null } | null,   // null = sin línea base
                   tasks: Task[] /* ≤ 250, orden de la tabla */, keyDates: KeyDate[] /* ≤ 12 */ }
  Task = { id: string, phase: 1..7, activity: string, owner, front: string | null, isMilestone: boolean,
           dependsOn: string | null, durationDays: int ≥ 0 | null, plannedStart, plannedEnd, actualStart, actualEnd,
           baselineStart, baselineEnd: IsoDay | null, progressPct: 0..100 | null, notes: string | null,
           acceptanceCriteria: string | null /* solo si isMilestone */ }
  KeyDate = { name: string, plannedDate, actualDate: IsoDay | null, linkedTaskId: string | null }
  TaskStatus = 'Completada' | 'Atrasada' | 'En riesgo' | 'En curso' | 'No iniciada'
  KeyDateStatus = 'Sin fecha' | 'Sin actividad ligada' | 'En fecha' | 'Choque'
  EMPTY_SCHEDULE = { cutoffDate: null, baseline: null, tasks: [], keyDates: [] }

dates.daysBetween(a: IsoDay, b: IsoDay) -> int        // b − a en días de calendario, aritmética UTC, sin reloj
dates.addDays(a: IsoDay, n: int) -> IsoDay

compute.cutoffOf(s: ScheduleData, today: IsoDay) -> IsoDay            // s.cutoffDate ?? today  (CR-06)
compute.computeSchedule(s: ScheduleData, cutoff: IsoDay) -> ScheduleComputed
  ScheduleComputed = {
    tasks: { id, phaseName, status: TaskStatus, weight: int ≥ 1, effectivePct: number }[]      // mismo orden que s.tasks
    globalPct: number | null                       // exacto; null sin tareas (CR-01, CR-11)
    phasePct: Record<1..7, number | null>          // null si la fase no tiene tareas (CR-03)
    projectEnd: IsoDay | null                      // CR-07, CR-23
    baselineEnd: IsoDay | null
    deviationDays: int | null, deviationReason: 'sinLineaBase' | 'sinFin' | null   // CR-07
    upcomingMilestones: { id, activity, owner, plannedEnd, status }[]             // CR-08, orden por fin plan e ID
    keyDates: { name, phaseName | null, activityEnd | null, marginDays | null, status: KeyDateStatus }[]   // CR-09
    nextKeyDate: { name, plannedDate } | null      // CR-10
    counts: Record<TaskStatus, int>                // CR-11
  }
  - total: nunca lanza con datos validados; mismo (s, cutoff) → mismo resultado; O(n) salvo el orden de próximos
compute.roundPct(x: number) -> int               // 0,5 hacia arriba (CR-12); SOLO para mostrar
compute.PHASE_NAMES, compute.OWNERS (17, paquete §3.2, en su orden)

vigentes.digest(s: ScheduleData) -> ScheduleDigest                                   // sin corte
  ScheduleDigest = { taskCount: int, globalPct: number | null,
                     milestones: { id, activity, owner, plannedStart, plannedEnd, actualStart,
                                   effectivePct, acceptanceCriteria }[] }
vigentes.resolve(d: ScheduleDigest | null, ref: { milestones: MilestoneRecord[], progressPct: number | null },
                 cutoff: IsoDay) -> Vigentes
  Vigentes = { progressPct: number | null, progressSource: 'cronograma' | 'referencia' | null,
               milestones: (MilestoneRecord & { source: 'cronograma' | 'referencia' })[],
               milestonesSource: 'cronograma' | 'referencia' }
  - taskCount ≥ 1 → % = globalPct; hitos = tareas hito (ID = id, Hito = activity, Responsable = owner,
    Fecha = plannedEnd, Criterio = acceptanceCriteria, Estado = correspondencia(statusAt(cutoff)))  (CR-13, CR-15)
  - taskCount = 0 o d = null → los de referencia tal cual; % null → la señal dice «no calculada: falta el cronograma»
    (CR-17; el texto de la señal cambia en `domain/health.ts`, §3.4)
  - invariante: resolve(digest(s), ref, c) da el mismo estado de cada hito que computeSchedule(s, c) (prueba de propiedad)
vigentes.of(s, ref, cutoff) = resolve(digest(s), ref, cutoff)      // atajo para el principal

validate.scheduleIssues(s: unknown-ya-con-forma, stored?: ScheduleData) -> { path, message }[]
  - CR-21: > 250 tareas o > 12 fechas clave, con el tope en el texto
  - CR-22: ID vacío o repetido (recortado, sin distinguir mayúsculas); fase fuera de 1-7; Actividad vacía; fin plan <
    inicio plan; fin real < inicio real; duración negativa o con decimales; % fuera de 0-100; dependencia a un ID que no
    existe, a sí misma o que forma ciclo; criterio de aceptación en una tarea que no es hito; textos sobre su tope (D-5)
  - fechas clave: nombre vacío o repetido (nombre normalizado, regla de beneficios)
  - mensajes en español con la etiqueta del campo («Tarea 7 · Fin plan: …»)
edit.nextTaskId(tasks) -> string                 // mayor ID numérico + 1; si no hay numéricos, «1»
edit.removeEffects(s, taskId) -> { dependents: Task[], keyDates: KeyDate[], isMilestone: boolean }   // CR-24
edit.removeTask(s, taskId) -> ScheduleData       // vacía Depende de y Actividad ligada que apuntaban a ella
edit.fixBaseline(s, version: string, date: IsoDay) -> ScheduleData   // CR-20: base = plan en cada tarea; reemplaza todo
gantt.model(s, computed, cutoff) -> GanttModel
  GanttModel = { range: { from, to } | null, cutoffOffset, groups: { phase, phaseName, rows: GanttRow[] }[] }
  GanttRow = { taskId, label, status, isMilestone, bar: { from, to } | null /* CR-23 sin fechas: null */,
               baseline: { from, to } | null }
  - orden: fases 1 a 7, dentro de cada fase el orden de la tabla; offsets en días desde range.from
```

### 3.2 Operaciones IPC (4 nuevas; total 31)

Convención de `ARGS` (`api.ts`): una tupla por operación, `zod` estricto; `projectId` es el esquema existente.

```text
'scheduleImport.inspect': z.tuple([z.strictObject({ projectId })])
'scheduleImport.apply':   z.tuple([z.strictObject({ token: z.string().min(1).max(100), confirmed: z.boolean() })])
'schedule.exportExcel':   z.tuple([projectId])
'schedule.exportPdf':     z.tuple([z.strictObject({ projectId, view: z.enum(['tabla', 'resumen', 'fechas', 'gantt']) })])
```

```text
scheduleImport.inspect({ projectId }) -> IpcResult<ScheduleImportPreview | { canceled: true }>
  - precondiciones antes del cuadro: el proyecto existe (si no, TargetNotInApp); no hay borrador del cronograma de ese
    proyecto (si lo hay, DraftPending: la importación cambiaría la sección que el formulario tiene abierta)
  - el principal abre el cuadro (filtro .xlsx, un archivo); el renderer no manda ruta; extensión y tamaño (stat ≤ 10 MB)
    antes de leer bytes (`readBook`, el mismo de pmo-importacion)
  - readScheduleBook → planScheduleImport con el cronograma ACTUAL; NO escribe nada (base, carpeta, temporales; CR-32)
  - topes del resultado (250 / 12) superados → error TooManyTasks / TooManyKeyDates con las cifras (CR-36), sin ranura
  - guarda la ranura (contenido leído, projectId, revision(), caducidad 15 min) y responde con token
  - cancelar = { canceled: true } sin tocar la ranura; un inspect que falla tras elegir archivo no reemplaza la ranura
  - errores: TargetNotInApp | DraftPending | NotXlsx | FileTooBig | Unreadable(motivo) | ProjectsBook | NewerScheduleBook
             | TooManyTasks | TooManyKeyDates | Unexpected
scheduleImport.apply({ token, confirmed }) -> IpcResult<ScheduleImportResult>
  - precondiciones: token vigente (si no, PreviewExpired); slot.revision === revision() (si no, PreviewStale); si la
    vista previa pidió confirmaciones (`confirmations` no vacío) y confirmed = false → ConfirmationRequired (no escribe)
  - recalcula el plan con el estado actual; si no hay nada que hacer, responde { applied: false } sin escribir
  - escribe UNA transacción: repo.writeImport([{ kind: 'complete', id, sections: { schedule }, before: { schedule } }])
  - inmediatamente tras el commit: UndoStore.set({ source: 'cronograma', revisionAfter: revision() + 1,
    entries: [{ kind: 'completed', id, before: { schedule } }] }) y la ranura se borra; luego refresh(id) (publica)
  - fallo de escritura: nada cambia, la ranura se conserva (la vista previa sigue disponible, CR-44), código Unexpected
  - ScheduleImportResult = { applied: boolean, projectId, tasksAdded: n, keyDatesAdded: n, filled: n,
                             publication: 'Publicado' | 'Pendiente de publicar', undoAvailable: boolean }
  - errores: PreviewExpired | PreviewStale | ConfirmationRequired | Unexpected
  - síncrono de punta a punta: ningún await (regla de la revisión de datos)
import.undo() / import.status()  — sin cambio de forma, salvo el campo aditivo:
  import.status → { undo: { created, completed, source: 'portafolio' | 'cronograma' } | null }
  - el registro es UNO para toda la app: lo reemplaza cualquier aplicar de cualquiera de las dos importaciones; lo
    invalida cualquier operación de DATA_CHANGING (incluida `projects.update` de la sección `schedule`; CR-34)
schedule.exportExcel(projectId) -> IpcResult<{ saved: boolean }>
  - nombre propuesto `{ID}-cronograma.xlsx`; «Guardar como» con carpeta inicial la del equipo (como export.toExcel)
  - cancelar = { saved: false }; no escribe en la base ni publica; no cambia la revisión
  - errores: NotFound | CannotWrite (texto aprobado, sin ruta) | Unexpected
schedule.exportPdf({ projectId, view }) -> IpcResult<{ saved: boolean }>
  - nombre `{ID}-cronograma-{vista}-{AAAA-MM-DD del corte}.pdf`; «Guardar como»; luego printToPDF de la ventana viva
    con { landscape: true, A4, printBackground, preferCSSPageSize } y `@media print` de la vista (como portfolio.exportPdf)
  - errores: NotFound | PdfFailed | CannotWrite (destino abierto: texto aprobado `CannotWrite`, CR-27)
projects.get / projects.update  — sin cambio de forma; `ProjectView` gana `schedule` (dato) y `computed.vigentes`;
  `update(id, 'schedule', rows)` valida forma + `scheduleIssues`; la sección `milestones` y el campo
  `general.scheduleProgressPct` quedan de solo lectura (§3.4)
```

`DATA_CHANGING_OPERATIONS` gana `scheduleImport.apply` (sube solo si `value.applied`). `MESSAGES` gana los códigos
nuevos con los textos de G1 §8.1 (`ProjectsBook`, `NewerScheduleBook`, `TooManyTasks` y `TooManyKeyDates` con cifras
armadas por el servicio, como `Unreadable`) y los dos que la página no tiene (`DraftPending`, `ConfirmationRequired`;
D-10). La tabla `BAD` de `api.test.ts` cubre **las 31 operaciones**.

### 3.3 Vista previa de la importación (DTO de texto, solo lectura)

```text
ScheduleImportPreview = {
  token, file: string /* solo el nombre */, projectId, nothingToImport: boolean,
  confirmations: ('projectIdMismatch' | 'firstTaskWithReference')[],      // G1 §8.4; CR-40, CR-19
  bookProjectId: string | null,
  adds: Line[], fills: Line[], differs: DiffLine[], skipped: SkippedLine[], notices: string[],
  truncated: { adds, fills, differs, skipped, notices: n }                 // tope 200 líneas por grupo
}
Line = { label: string }                          // «Tarea {id} · {actividad}», «Tarea {id} · {campo}», «Fecha de corte»…
DiffLine = { label, app: string, book: string }   // formato es-ES; texto del libro recortado a 200 con «…»
SkippedLine = { label: string, reason: string }   // «Fila {n} del Excel · Tarea {id}: {motivo}»
```

Los grupos y su texto son los de G1 §8.2: «Se agregará», «Se llenará», «Distinto en el Excel», «No se importa» y
«Avisos». El renderer nunca recibe el libro: solo este DTO.

### 3.4 Núcleo de la importación, lector y cambios en el código existente

```text
readScheduleBook(bytes: Uint8Array, fileName: string) -> ScheduleBookRead | { unreadable: string, code?: 'ProjectsBook' | 'NewerScheduleBook' }
  - mismos chequeos previos que readWorkbook (extensión, firma, zip, partes, tamaños; se reusa `precheck`/`scanZip`)
  - reconoce por hoja «Cronograma» + fila de encabezados en las 20 primeras filas (G1 §1, §3); lee por clave tolerante
    con y sin el último paréntesis; ignora calculadas, Resumen, Listas, Instrucciones; % por formato de celda (G1 §4)
  - nunca lanza; 2 000 filas por hoja; texto > 5 000 recortado con aviso
  ScheduleBookRead = { meta: { type, schemaVersion, projectId } | null, project: { labels comparables, cutoffDate,
                       baselineVersion, baselineDate, bookProjectId }, rows: BookTaskRow[] /* con nº de fila */,
                       keyDateRows: BookKeyDateRow[], warnings: string[] }
planScheduleImport(book: ScheduleBookRead, current: { project: Project /* con schedule */ , today: IsoDay })
    -> ScheduleImportPlan | { rejected: 'TooManyTasks' | 'TooManyKeyDates', counts: { have, adds, cap } }
  ScheduleImportPlan = { preview: Omit<ScheduleImportPreview, 'token' | 'file'>, next: ScheduleData /* ya validado */,
                         changed: boolean }
  - reglas de G1 §5: identidad (tarea por ID recortado sin mayúsculas; fecha clave por nombre normalizado), «vacío»
    por campo (0 es valor; Hito nunca vacío), filas inválidas (todas las de un ID repetido), correcciones con aviso,
    dependencias sobre el cronograma RESULTANTE, línea base (§5.3), topes sobre el resultado (§5.4)
  - `next` pasa `scheduleIssues`; si no la pasa, el plan descarta lo añadido que falla con aviso (como `guard`) y, si
    aun así falla, rechaza con Unexpected (nunca escribe algo inválido)
  - puro: mismo libro + mismo proyecto → mismo plan; nunca lee reloj ni disco
```

**Cambios en el código existente** (contratos, no código):

- **`model.ts`:** `SectionRows.schedule: ScheduleData`; `SECTIONS` = 8; nuevo `BOOK_SECTIONS` = las 7 de antes, que
  usan `ProjectContent`, `import/plan.ts`, `guard.ts`, `test-compare.ts` (para el libro) y `test-oracle.ts`. Los
  comentarios de `milestones` y `general.scheduleProgressPct` pasan a decir «de referencia».
- **`repository.ts`:** `get`/`list` cargan `schedule` (vacío si no hay filas); `updateSection('schedule')` borra e
  inserta las tres tablas y descarta el borrador en **una** transacción; `writeImport` (`create` con `EMPTY_SCHEDULE`,
  `complete` con `schedule`) y `restore` también.
- **`validation.ts`:** forma de la sección `schedule` (esquema `zod` en `SECTION_SCHEMAS`) + `scheduleIssues`.
- **`service.ts` (solo lectura de lo de referencia):** `update(id, 'milestones', …)` responde `Validation` con «Los
  hitos se calculan del cronograma; los capturados a mano se conservan como referencia.» **salvo** para asentar un
  borrador antiguo (D-6); `update(id, 'general', …)` y `create` conservan `scheduleProgressPct` guardado (en `create`,
  `null`) e ignoran el que llegue, con la misma excepción.
- **`compute.ts`:** `computeProject(project, params, today)` llama `vigentes.of(project.schedule, referencia, today)` y
  pasa a `health` los hitos y el % vigentes; `ProjectComputed` gana `vigentes`; `toCopyComputed` añade
  `scheduleProgressPct`, `progressSource`, `milestonesSource` (página de cambios §2.1).
- **`domain/health.ts`:** el faltante «% de avance del cronograma» de la señal de presupuesto pasa a decir «no
  calculada: falta el cronograma» cuando el % vigente es nulo (enmienda CA-23 de `pmo-proyecto`); umbrales y orden sin
  cambios.
- **`published-copy.ts`:** `publishedCopyV2Schema` (v1 + `data.schedule` con sus topes + `computed` ampliado) y
  `COPY_SCHEMAS = { 1: v1→forma v2 con EMPTY_SCHEDULE, 2: v2 }`, la **única** tabla de versiones que usan los cinco
  lectores; `buildPublishedCopy` escribe v2.
- **`ids.ts`:** `copyIdentitySchema` registrado para las versiones 1 y 2.
- **`read-workbook.ts`:** `_meta` `pmo-proyecto` con versión 1 **o** 2 sin aviso (C-1); antes del rechazo «sin hoja
  Proyectos», si el libro pasó los topes y es libro de cronograma (no tiene «Proyectos» y tiene «Cronograma» o `_meta`
  `pmo-cronograma`) devuelve `{ scheduleBook: { author, generatedAt } }` (página de cambios §4.1).
- **`portfolio/model.ts`, `normalize.ts`, `loader.ts`:** `ProjectContent.scheduleDigest: ScheduleDigest | null`
  (`null` en libros y copias v1); `FileInfo.kind: 'proyectos' | 'cronograma'` (aditivo), `projectCount` 0.
- **`portfolio/aggregate.ts`:** `resolveVigentes(projects, cutoff)` al entrar en cada agregado que lee hitos o %
  (reemplaza `milestones` y `general.scheduleProgressPct` por los vigentes con su origen); el resto no cambia.
- **`import/plan.ts` (enmienda `pmo-importacion`):** con `schedule.tasks.length > 0` en el destino, la sección Hitos y
  el campo % no se importan, con los avisos aprobados (`noticeDroppedSection`, `noticeDroppedItem`); `readWorkbook` →
  `scheduleBook` da el código nuevo `ScheduleBook` en `import.inspect` (texto de la página de cambios §5).
- **`export/sheets.ts`:** Excel del proyecto v2 (Hitos y % vigentes con el corte del cronograma, columnas «Origen del
  % de avance» y «Origen», `_meta` versión 2, sin validación de captura del %).

### 3.5 Servicios del principal y qué se inyecta

```text
createScheduleImportService(deps) -> { inspect(args): Promise<Outcome<Preview | { canceled }>>, apply(args): Outcome<Result> }
  deps = { repo: Pick<ProjectRepository, 'get' | 'getDraft' | 'writeImport'>, refresh(id), readBook(path),
           chooseWorkbook(), session: ImportSessionStore<ScheduleSlot>, undo: UndoStore, revision(): number,
           today(): IsoDay, now(): number, newToken(): string }
createImportSession<C>(deps) -> ImportSessionStore<C>            // genérica; dos instancias por base (libro de portafolio y libro 25)
createUndoStore() -> { get(): UndoRecord | null, set(r): void, clear(): void }
  UndoRecord = { source: 'portafolio' | 'cronograma', revisionAfter: number,
                 entries: ({ kind: 'created', id } | { kind: 'completed', id, before: Partial<SectionRows> })[] }
createImportService(deps + { undo: UndoStore })                  // usa el store compartido; su undo() no cambia de lógica
```

`wire(db)` crea las dos sesiones, **un** `UndoStore` y los dos servicios: mueren con la base (como hoy). `Dialogs` no
gana métodos: el cuadro de abrir es `chooseWorkbook` y los de guardar son `chooseSavePath` y `choosePdfPath`.

### 3.6 Interfaz (contratos de pantalla; el aspecto lo fija G2)

- **Pestaña Cronograma** (ruta `#/p/{ID}/cronograma`, `TABS` gana `cronograma`): vistas Tabla, Resumen, Fechas clave y
  Gantt; fecha de corte; línea base (fijar/reemplazar con confirmación que muestra versión y fecha actuales, CR-20);
  Guardar; Importar; Exportar; Imprimir o guardar como PDF; Deshacer importación cuando `import.status` lo ofrece con
  `source = 'cronograma'` para este proyecto. Estado del formulario = borrador (`drafts.save('P-###:schedule')`);
  cada cambio recalcula con `computeSchedule(borrador, cutoffOf(borrador, hoy))` en el renderer.
- **Edición de tareas: tabla de solo lectura navegable + editor de fila** (patrón `row-editor.tsx` de RAID y Pruebas),
  no una cuadrícula editable celda a celda (D-4). Responsable: combo con los 17 sugeridos y texto libre (CR-25).
  Agregar propone `nextTaskId`; quitar muestra `removeEffects` y confirma (CR-24); la primera tarea con valores de
  referencia confirma (CR-19).
- **Gantt:** lista de filas HTML (texto: ID, actividad, fechas, estado con glifo) con las barras en SVG `aria-hidden`;
  **un** punto de tabulación con flechas ↑/↓, Inicio/Fin e Intro (tabindex móvil, D-11); clic o Intro lleva a la fila en
  la Tabla; sin arrastre (CR-26).
- **Pantalla del proyecto:** la pestaña Hitos pasa a solo lectura con los vigentes y su origen, y un bloque
  «Referencia (capturado a mano)» cuando hay valores de referencia; Datos generales muestra el % vigente con su origen
  sin campo de captura; aviso de borrador antiguo (D-6).
- **Importar cronograma:** desde la pestaña; vista previa con los cinco grupos de G1 §8.2, confirmaciones de §8.4,
  Aplicar o Cancelar; resultado con Deshacer.
- **Datos del Tablero:** fila «Libro de cronograma (.xlsx)» con la frase de la spec (página de cambios §4.4).

### 3.7 Ruta de cambios de contrato

`src/shared/ipc/channels.ts` (`OPERATIONS` +4, `DATA_CHANGING_OPERATIONS` +1) · `src/main/api.ts` (`ARGS`, manejadores,
`MESSAGES`, `handle` con la condición de `applied`, tope de borrador del cronograma) · `src/preload/api.ts`
(`PulseApi.schedule`, `PulseApi.scheduleImport`) · `src/renderer/api.ts` (tipos de `Client`, `ProjectView` con
`schedule` y `vigentes`, DTO de §3.3, `import.status` con `source`) · `src/renderer/test-utils.tsx` (`fakeClient`) ·
`src/main/api.test.ts` (tabla `BAD`: «cubre las 31 operaciones»; `DATA_CHANGING` con ocho) · `e2e/harness.ts`
(colas de los cuadros ya existentes). El renderer importa `schedule/` (puro) y **tipos** del DTO; nunca
`schedule-import/` ni el lector.

## 4. Modelo de datos y flujo

### 4.1 Entidades (nivel de modelo; el DDL lo fija la implementación)

- **`schedule`** — una fila por proyecto que tiene fecha de corte o línea base: `project_id` (PK, FK con cascada),
  `cutoff_date`, `baseline_version`, `baseline_date`, `has_baseline`. Sin fila = `cutoffDate` y `baseline` vacíos.
- **`schedule_task`** — `project_id` + `position` (PK, orden de la tabla), `task_id` (texto, obligatorio; único por
  proyecto sobre el ID recortado y sin mayúsculas, con índice), `phase` (1-7), `activity`, `owner`, `front`,
  `is_milestone` (0/1), `depends_on`, `duration_days` (entero ≥ 0), seis fechas `AAAA-MM-DD`, `progress_pct` (0-100 o
  nulo), `notes`, `acceptance_criteria`. Restricciones de forma en la tabla (como las existentes); las de negocio en la
  validación.
- **`schedule_key_date`** — `project_id` + `position` (PK), `name`, `planned_date`, `actual_date`, `linked_task_id`.
- **Sin cambios:** `project.schedule_progress_pct` y `milestone` siguen igual y significan **referencia**. `draft` y
  `preference` sin cambios.
- **En memoria del principal:** dos ranuras (una por importación) y **un** `UndoRecord`; `dataRevision` en `createApp`.

### 4.2 Copia publicada v2

Forma de la página de cambios §2.1, con los nombres de §3.1: `meta.schemaVersion = 2`; `data` = las ocho secciones
(`schedule` con `cutoffDate`, `baseline`, `tasks[]`, `keyDates[]`); `data.milestones` y `data.general.
scheduleProgressPct` = referencia; `computed` informativo con `scheduleProgressPct`, `progressSource` y
`milestonesSource`. Validación v2 = v1 + forma del cronograma + topes 250/12 + IDs únicos. Lectura v1 → forma v2 con
`EMPTY_SCHEDULE` (un solo tipo aguas abajo). Tamaño: una copia típica de 250 tareas ≈ 150 KB; el peor caso con los
topes de texto de D-5 ≈ 1,3 MB, bajo el tope de 5 MB.

### 4.3 Flujo principal — capturar, guardar y publicar (CR-01 a CR-12, CR-28)

1. La persona abre la pestaña Cronograma: `projects.get(id)` trae `schedule` y `computed.vigentes`; si hay borrador
   `P-###:schedule`, se recupera (CR-48).
2. Cada cambio de un campo → borrador (`drafts.save`) y recálculo en el renderer con `computeSchedule` (≤ 5 ms).
3. «Guardar» → `projects.update(id, 'schedule', s)` → forma (`zod`) + `scheduleIssues` (con `stored`) → **una**
   transacción (tres tablas + borrar el borrador) → `refresh`: `computeProject` con `vigentes.of(…, hoy)`, instantánea,
   «Pendiente de publicar», copia v2 → «Publicado» (o «Pendiente» sin carpeta, CA-17). `handle` sube `dataRevision`
   (invalida vista previa y deshacer, CR-34).
4. La respuesta trae el `ProjectView` nuevo: hitos y % vigentes ya actualizados en la misma operación.
5. «Fijar línea base» = `edit.fixBaseline(borrador, versión, hoy)` + Guardar en un solo paso tras la confirmación (D-3).

### 4.4 Flujos secundarios

- **Importar un libro 25 (CR-32 a CR-44):** `inspect` (cuadro → bytes → `readScheduleBook` → `planScheduleImport` con el
  proyecto actual → ranura) → vista previa → confirmaciones → `apply` (recalcula con el estado actual → `writeImport`
  con la sección `schedule` → `UndoStore` → `refresh`) → resultado. `import.undo` restaura `before.schedule` con
  `writeImport` y `refresh` (CR-34).
- **Tablero (CR-14, CR-16, CR-45 a CR-47):** `loader` lee copias con `COPY_SCHEMAS`; `normalize` deja
  `scheduleDigest`; los libros de cronograma salen como `FileInfo.kind = 'cronograma'` sin proyectos ni problemas;
  en la interfaz, `resolveVigentes(proyectos, corte)` una vez por cambio de lectura o de corte (memorizado) y los
  agregados de siempre.
- **Recuperar (CR-28):** `recovery` lee v1 y v2; `repo.restore` escribe las ocho secciones (v1 → cronograma vacío y
  referencia intacta).
- **Exportar (CR-29, CR-30):** proyecto → `sheets.ts` v2 con `vigentes.of(…, cutoffOf(schedule, fecha de exportación))`;
  cronograma → `schedule-xlsx.ts` con `computeSchedule` y el mismo corte; ninguna exportación escribe en la base.

**Consistencia:** el cronograma entero cambia en una transacción (guardar, importar, deshacer, restaurar); no hay
escritura parcial de tareas. Lo calculado nunca se persiste, así que no puede quedar desfasado. La copia se reescribe
entera en cada `refresh`.

### 4.5 Migración v3, respaldo y vuelta atrás

- **Migración 3 (aditiva):** crea `schedule`, `schedule_task` y `schedule_key_date` con sus índices. No toca ninguna
  tabla existente ni mueve datos: los hitos y el % capturados **ya son** la referencia (CR-18: «intactos, sin tareas»).
  Corre dentro de la transacción única de `migrate`; si falla, la base queda en v2.
- **Respaldo previo (D-7):** al abrir una base con versión < 3, antes de `migrate`, se copia `pulse.db` a
  `pulse.antes-v3-AAAA-MM-DD-HHMMSS.db` en la misma carpeta de datos (nunca en la carpeta sincronizada, 4a). Si la
  copia falla, no se migra y se explica en español (causa `transient`, reintentable).
- **Hacia adelante solo, declarado.** Vuelta atrás probada y documentada (no se distribuye en la app): (a) restaurar
  el respaldo previo, o (b) procedimiento para TI: borrar las tres tablas y fijar `schema_version = 2`; una prueba
  demuestra que (b) deja la base idéntica a la v2 de partida (volcado tabla a tabla).
- **Prueba de que una base antigua abre sin pérdida (CR-18):** base v2 construida con `pmoMigrations` 1-2 + datos (3
  hitos, uno con fecha pasada, 40 %, borradores, PC, RAID…) y también el ejemplo versionado `fixtures/base-v2/`; tras
  migrar: el volcado de **todas** las tablas v2 es idéntico byte a byte, cero filas de tareas, y salud, nivel y cifras
  del Tablero iguales antes y después.

### 4.6 «Hoy», fecha de corte y reloj inyectado

- **Un solo «hoy» local:** el principal deja de cortar el instante UTC y usa la fecha **local** del instante inyectado
  (misma función que `todayIso` de la interfaz, movida a `src/shared/`). Afecta a todo lo que hoy usa `today()` en el
  principal (salud de «Mis proyectos», copia, exportación): es una corrección (§1, punto 5), con prueba a las 19:00 de
  UTC−6.
- **Cada vista con su corte:** Cronograma y su PDF → `cutoffOf(schedule, hoy)`; Excel del cronograma y del proyecto →
  `cutoffOf(schedule, fecha de exportación)`; proyecto y «Mis proyectos» → hoy; Tablero → su corte (ya existe). Todo
  pasa el corte como argumento: el dominio nunca lee el reloj.

### 4.7 Despliegue

**Los 7 actualizan a la vez** (Q-1 de la página de cambios, propuesta aprobada). *Riesgo:* una app vieja lista las
copias v2 como «Versión de formato desconocida (2). … Actualiza la app.» y no las muestra en su Tablero; su servicio de
IDs sigue contando el ID por el nombre del archivo (§1, punto 2), pero pierde su autor y la detección de choques.
*Mitigaciones:* (1) la app nueva no republica todo al migrar: una copia pasa a v2 solo cuando se guarda ese proyecto,
así que la exposición crece poco a poco; (2) el mensaje de la app vieja ya dice qué hacer; (3) lista de comprobación de
instalación para el responsable (instalar en los 7 equipos el mismo día, abrir la app una vez para migrar y comprobar
el Tablero); (4) prueba de que el lector de IDs **actual** cuenta un archivo v2 por su nombre (bloque A).
*Descartado:* publicar v1 mientras el proyecto no tenga tareas (dos escritores de formato y la v1 viva sin fecha de
fin) y una versión puente que solo lea v2 (necesitaría el dominio de vigentes entero para no mostrar cifras falsas).
**Vuelta atrás de la app:** revertir los commits del ciclo; cada persona restaura su respaldo `pulse.antes-v3-…` (la app
vieja ve una base v3 como «más nueva» y no la toca); las copias v2 que ya existan seguirán ilegibles para la app vieja
hasta que su dueño guarde ese proyecto con ella. Es caro: por eso la prueba manual del responsable (con su base real)
va **antes** de instalar en los 7.

## 5. Estrategia de pruebas

Niveles: **U** unidad (dominio puro, lector y plan sobre bytes sintéticos), **I** integración (SQLite real en archivo
temporal + carpeta del equipo temporal + publicador real), **C** contrato (`api.ts` con cuadros y reloj inyectados),
**Co** componente (cliente falso + axe), **E** e2e (Electron real, `net-hook.cjs`), **P** rendimiento (`npm run perf`),
**M** manual del responsable. Nunca se simulan SQLite, el sistema de archivos ni el lector; solo cuadros nativos, reloj
e impresión. Libros: constructor sintético del libro 25 (nuevo, junto a `buildWorkbook`) y los exportados por la app.
Cada prueba lleva en su nombre el código **CR-xx**; la salida va a `progress/pmo-cronograma.md`.

### 5.1 Por criterio

| CR | Nivel | Qué afirma | Qué simula |
|---|---|---|---|
| 01 | U | pesos 9, 40, 1; global 89 % | — |
| 02 | U | fin real + % 50 → efectivo 50, no Completada | — |
| 03 | U | fase 2 = 45 %, fase 3 = 100 % | — |
| 04 | U | seis estados con corte 2027-03-10 (tabla) | — |
| 05 | U | bordes: fin = corte → En riesgo; 90 % → En curso; inicio = corte → No iniciada; sin fechas → No iniciada | — |
| 06 | U + Co | corte vacío = hoy (2027-03-10 → Atrasada); corte 2027-03-01 → En curso; la pestaña muestra el corte usado | reloj |
| 07 | U | fin, desviación +15, +25 con tarea sin base, −5, vacía con motivo, fin vacío | — |
| 08 | U | próximos con 03-01 y 03-15; no 03-16 ni el completado | — |
| 09 | U | márgenes −2/+3/0 y los cuatro estados en su orden | — |
| 10 | U | próxima = 2027-03-20 con corte 03-01 y con corte 03-20 | — |
| 11 | U + Co | conteo 1/1/2/1/1; sin tareas: mensaje de cómo empezar y avance vacío | cliente falso |
| 12 | U | muestra 13 % (12,5); señal de presupuesto Atención con 24,6 % (12,1 puntos exactos) | — |
| 13 | I + Co | dos hitos vigentes con ID, nombre, responsable y fecha = fin plan, «del cronograma», sin edición | — |
| 14 | U + I | En curso en Cronograma (corte 03-01) y proyecto (hoy 03-10); Tablero con corte 03-10 no vencido, 03-20 Atrasada→vencido | reloj |
| 15 | U | Atención (no Crítico); 100 % → Completado y no pendiente; En curso → Saludable | — |
| 16 | I | % vigente 30, señal Atención (20 puntos) **igual** en `projects.get` y en `summarize` del Tablero sobre la copia v2 | — |
| 17 | U + Co | referencia 40 % → 10 puntos sin Atención, etiqueta «Referencia (capturado a mano)»; sin valor: «no calculada: falta el cronograma» | — |
| 18 | I | migración v2 → v3 sin pérdida (§4.5): volcado idéntico, 0 tareas, salud, nivel y Tablero iguales; respaldo creado; procedimiento de vuelta atrás | base v2 sintética y `fixtures/base-v2/` |
| 19 | Co + I | aviso y confirmación en la primera tarea; tras guardar, vigentes solo del cronograma y referencia visible sin contar | — |
| 20 | U + Co | base = plan con «v1» y fecha; reemplazar pide confirmación con «v1» y su fecha; la desviación se recalcula | reloj |
| 21 | U + Co | tarea 251 y fecha clave 13 rechazadas con el tope | — |
| 22 | U + C | cada caso rechazado con su texto en español; `projects.update` responde `Validation` y no escribe | — |
| 23 | U | sin barra, fuera del fin, peso en el avance | — |
| 24 | U + Co | nombra dependiente y fecha clave; confirmar vacía la dependencia y la liga; cancelar no cambia nada | — |
| 25 | Co | 17 sugeridos y texto libre aceptado | — |
| 26 | U + Co | grupos 1 y 3 en orden, rombo, barra base, línea de corte; Intro o clic lleva a la tarea; sin arrastre | — |
| 27 | C + E | PDF horizontal (ancho > alto) de cada vista con nombre, corte y versión de base; destino bloqueado → `CannotWrite` sin ruta | cuadro, escritura bloqueada |
| 28 | I | copia v2 con cronograma y referencia; sin carpeta → «Pendiente», se publica al volver; recuperar en base vacía → mismo cronograma y referencia | carpeta que desaparece |
| 29 | I | Excel del proyecto: Hitos con las 2 tareas hito, % 30, «Origen», criterio; sin cronograma, los de referencia; ejemplo v2 en `fixtures/` | — |
| 30 | I | ida y vuelta del cronograma en proyecto vacío = igual (tareas con criterio, fechas clave, base, corte); `_meta` oculta `pmo-cronograma` v1; ejemplo v1 en `fixtures/` | — |
| 31 | I | Excel del proyecto con cronograma → importar como nuevo: 2 hitos y 30 % de referencia, sin tareas; completar un proyecto con cronograma: avisos «no se importa» | — |
| 32 | I | tras `inspect`: volcado de la base y lista/mtimes de la carpeta idénticos, sin temporales | — |
| 33 | U + I | agrega la 4, la 3 no cambia y salió como «Distinto en el Excel» | — |
| 34 | I + C | deshacer restaura y la copia coincide; tras `projects.update` (una tarea) o otra importación, `import.status` = null y `UndoStale` | — |
| 35 | C + I | `.xlsm`, `.xls`, dañado, > 10 MB, sin hoja Cronograma: texto en español sin ruta y nada cambia | cuadro |
| 36 | U + C | 200 + 60 tareas y 12 + 1 fechas clave: rechazo entero con 200, 60 y 250 (y 12, 1, 12) | — |
| 37 | U | las filas de CR-37: tres «no se importa» con motivo; 120 → 100, 2,5 → 3, Hito vacío → No, dependencia descartada, cada una con aviso | — |
| 38 | U | la 5 se agrega con la dependencia y un aviso que nombra «Compras» y «Diseño» | — |
| 39 | U | v1/v2: ninguna fecha base; v1/v1: solo vacías; sin base: versión, fecha y fechas base (y las dos filas propuestas de G1 §5.3) | — |
| 40 | U + I | avisos de datos del proyecto; ID distinto exige confirmar (`ConfirmationRequired` sin `confirmed`); `general` intacto tras aplicar | — |
| 41 | U | Resumen con 10 % ignorado; la app muestra 89 % | — |
| 42 | I | segunda importación del mismo libro: «Nada que importar» | — |
| 43 | I | proyecto Cerrado: se edita e importa, sigue Cerrado | — |
| 44 | I | fallo de escritura forzado: cronograma igual, `Unexpected` en español, ranura viva (se puede reintentar) | fallo de escritura |
| 45 | U + I + Co | libro 25 heredado y exportado en la carpeta: ni proyecto ni ilegible ni aviso; Datos los lista como «Libro de cronograma» | — |
| 46 | P | 200 copias v2 × 250 tareas: `portfolio.load` + agregados ≤ 5 s (meta ≤ 3,5 s en desarrollo) | carpeta temporal |
| 47 | I | copia v1 y Excel v1 de `fixtures/`: sin errores, sin cronograma, hitos y % de referencia que cuentan como antes | — |
| 48 | Co + E | tarea a medio capturar: cierre forzado y reapertura recuperan todo menos el último campo | proceso que se mata |
| 49 | Co + E + M | recorrido solo con teclado de cada pantalla nueva; foco visible; 0 violaciones de axe; estado con texto o glifo | — |
| 50 | E | recorrido completo (incluido PDF) con el detector de red: 0 intentos del principal, 0 peticiones fuera de `file:`/`data:`/`blob:` | — |

### 5.2 Propiedades y comparadores

- **Vigentes = cronograma:** para cronogramas aleatorios (semilla fija, 200 casos) y cortes aleatorios,
  `resolve(digest(s), ref, c)` da el mismo estado y fecha por hito que `computeSchedule(s, c)` y el mismo % que
  `globalPct`. Mutación de control: cambiar la correspondencia de estados debe fallar la propiedad.
- **Importar sin pisar (G1 §5):** cronograma `A` y libro `B` aleatorios: todo campo no vacío de `A` queda igual; toda
  tarea y fecha clave de `A` queda igual y en su sitio; lo agregado tiene ID o nombre nuevos; lo que cambió estaba
  vacío; idempotencia («Nada que importar» al repetir); el resultado pasa `scheduleIssues`; nunca más de 250/12. Dos
  capas: pura (plan) y con la base real (`writeImport` + `repo.get`).
- **Golden «Mis proyectos» = Tablero** (ampliación de `golden.test.ts`): con corte del Tablero = hoy, salud, nivel,
  hitos y % iguales para proyectos con cronograma, sin cronograma y con solo referencia.
- **Comparador:** `sameProjectData` recorre las ocho secciones (deshacer y recuperación); el de ida y vuelta del libro
  del proyecto sigue con las siete del libro.

### 5.3 Rendimiento (presupuesto medible)

| Medida | Presupuesto | Cómo |
|---|---|---|
| Tablero, 200 copias v2 × 250 tareas, carga en frío hasta agregados listos | ≤ 5 s (principio 22); meta ≤ 3,5 s en la máquina de desarrollo | `portfolio/perf.perf.ts` ampliado |
| … de eso, leer + `JSON.parse` + esquema v2 | ≤ 2,5 s | mismo, por tramo |
| Carga útil extra por IPC frente a v1 | ≤ 1 MB (digest, no tareas) | tamaño de `structuredClone` del resultado |
| `computeSchedule` de 250 tareas | ≤ 5 ms (mediana de 100) | `schedule/perf.perf.ts` |
| `gantt.model` de 250 tareas | ≤ 10 ms | mismo |
| `resolveVigentes` de 200 proyectos | ≤ 50 ms | mismo |
| Vista previa de un libro 25 de 250 tareas | ≤ 2 s | `schedule-import/perf.perf.ts` |

Si el esquema v2 se pasa de su tramo, el plan prevé un validador del cronograma escrito a mano con las mismas reglas
(R5), no relajar la validación.

- **Línea e2e:** solo lo que necesita Electron real: borrador tras cierre, cuadros, PDF real, sin red, anchos
  375/768/1440 sin desborde y capturas fechadas contra el boceto. Todo lo demás por debajo.
- **Revisiones:** `refuter-security` sobre el lector, `inspect` y `apply` (bytes no confiables, ranura, DTO) y sobre el
  IPC; revisión de datos sobre la migración, `updateSection('schedule')`, `writeImport` con cronograma y `undo`.

## 6. Secuencia y dependencias

Bloques con dependencias y tier previsto (`npx @ericrisco/rsc risk` corrido el 2026-12-07 sobre las rutas esperadas;
`implement` lo recalcula sobre el diff real y gana ese). Entrega por bloques, revisión por bloque y commit del
responsable al aprobar cada uno.

1. **Bloque A — enmiendas al código existente y a las specs cerradas** · depende de: nada · **tier 1** (docs tier 0).
   (a) Specs `pmo-proyecto`, `pmo-portafolio` y `pmo-importacion` enmendadas con su revisión (lista de la spec,
   *Enmiendas a specs cerradas*). (b) `read-workbook.ts`: `_meta` `pmo-proyecto` versión 1 o 2 sin aviso (C-1).
   (c) `ids.ts`: identidad para versiones 1 y 2, más la prueba de que hoy un `P-###.json` v2 ya ocupa su ID por el nombre
   (C-2). (d) `COPY_SCHEMAS` como única tabla de versiones para los cinco lectores (solo v1 aún; refactor sin cambio
   de comportamiento). (e) `cells.ts`: lectura de % por formato de celda, aditiva (el Tablero no cambia; C-3).
   (f) «Hoy» local único en principal e interfaz (§4.6). (g) Exportar del lector las piezas que reusará el del
   cronograma (`precheck`, `findSheet`, clave tolerante), sin cambiar su comportamiento. [paralelo con B1]
2. **Bloque B1 — dominio puro `schedule/`** · depende de: nada · **tier 1**. Tipos, días, cálculos (CR-01 a CR-12),
   vigentes y digest (CR-13 a CR-17 por debajo), validación (CR-21, CR-22), edición (CR-20, CR-24, siguiente ID),
   modelo del Gantt (CR-23, CR-26), propiedad de vigentes, `schedule/perf.perf.ts`. [paralelo con A]
3. **Bloque B2 — migración v3 y respaldo** · depende de: B1 (tipos) · **tier 2** (`schema.ts` y `migrations.ts`:
   clase `migrations`, aprobación humana). Migración aditiva, respaldo previo, procedimiento de vuelta atrás probado,
   `fixtures/base-v2/`, CR-18 a nivel de base.
4. **Bloque C — modelo, repositorio, servicio, copia v2 e IPC** · depende de: A, B1, B2 · **tier 1** (con revisión de
   datos explícita). `SectionRows.schedule`, `SECTIONS`/`BOOK_SECTIONS`; repositorio (`get`, `list`, `updateSection`,
   `writeImport`, `restore`); validación; servicio (referencia de solo lectura, asentar borrador antiguo D-6);
   `computeProject` con vigentes; señal «falta el cronograma»; copia v2 y `COPY_SCHEMAS` {1, 2} en los cinco lectores;
   recuperación v2; **superficie** del contrato 27 → 31 (esquemas, tipos, `fakeClient`, `BAD`) y tope de borrador del
   cronograma; `schedule.exportPdf` conectado (no depende de la importación). Espiga de rendimiento del esquema v2 al
   empezar (R5). CR-13, 16, 17, 19 (servicio), 22 (contrato), 28, 43, 47 (copias).
5. **Puerta G2 — boceto** · depende de: nada (puede empezar ya) · tier 1 por ruta. Pestaña Cronograma (Tabla, Resumen,
   Fechas clave, Gantt, diálogos de línea base, quitar con efectos, primera tarea), hitos y avance del proyecto
   (vigentes y referencia, borrador antiguo), vista previa de la importación (cinco grupos, confirmaciones,
   resultado y deshacer), maquetación del PDF horizontal y texto de Datos; 375/768/1440. **Ninguna interfaz de D, E2
   ni F2 empieza sin la aprobación escrita.**
6. **Bloque D — interfaz del cronograma y PDF** · depende de: G2, B1, C · **tier 1**. Ruta y pestaña, tabla y editor
   de fila, Resumen, Fechas clave, Gantt con teclado, línea base, borrador, impresión; pestaña Hitos y Datos generales
   de solo lectura con referencia; axe y teclado. CR-06, 11, 13, 17, 19-21, 24-27, 48, 49 (componente).
7. **Bloque E1 — importación y exportación por debajo de la interfaz** · depende de: A, B1, C · **tier 2 en la
   sesión** (`import/session.ts`: clase `auth`, 3 revisores, aprobación humana); el lector da **tier 1** en `rsc` y se
   recomienda elevarlo (D-9). Sesión genérica y `UndoStore` compartido (refactor con las pruebas de `pmo-importacion`
   intactas), lector del libro, constructor sintético del libro 25, plan y textos, servicio `inspect`/`apply`,
   conexión de las dos operaciones y de `schedule.exportExcel`; exportador del libro del cronograma y `fixtures/`
   v1; Excel del proyecto v2 y `fixtures/` v2; enmienda de `import/plan.ts` y código `ScheduleBook`. CR-29 a CR-42
   y CR-44, propiedad de importar sin pisar, `perf` de la vista previa.
8. **Bloque E2 — interfaz de la importación** · depende de: G2, E1, D (la pestaña) · tier 1. Botón, vista previa,
   confirmaciones, resultado y deshacer; teclado y axe.
9. **Bloque F — Tablero, «Mis proyectos», Recuperar y referencia de hitos** · depende de: B1, C (y A para C-1) ·
   tier 1. F1 sin interfaz: reconocimiento del libro de cronograma, digest en el normalizador, `kind` en `FileInfo`,
   `resolveVigentes` en los agregados, golden ampliado, `perf` CR-46. F2 (tras G2): texto de Datos. CR-14, 16, 45-47.
   [F1 paralelo con D y E1]
10. **Bloque G — e2e y cierre** · depende de: todo · tier 1 (docs tier 0). `e2e/cronograma.e2e.ts` (crear tareas,
    Resumen, línea base, importar con vista previa y deshacer, PDF, sin red, teclado, anchos, borrador tras cierre);
    fusión de los cambios en `formato-excel-pulse.md`, `formato-lectura-portafolio.md` e `importacion-excel.md` con su
    revisión; capturas fechadas contra el boceto; **prueba manual del responsable** con un libro 25 real y su base real
    sin internet (antes de instalar en los 7, §4.7); `verify` con la matriz CR-01 a CR-50.

- **Orden duro:** B1 antes de todo lo que calcula; B2 antes de C (el repositorio escribe tablas que crea B2); C antes
  de D, E1 y F (sección, copia v2 y contrato); G2 antes de cualquier interfaz; E1 antes de E2; G al final.
- **Paralelo seguro:** A ∥ B1 ∥ G2 al empezar; tras C: D ∥ E1 ∥ F1 (archivos disjuntos salvo `api.ts`: la conexión de
  operaciones de E1 y el PDF de C se hacen en tareas distintas y en serie sobre ese archivo).
- **Tamaño estimado (honesto):** 8.000 – 11.000 líneas cambiadas (≈ 55 % pruebas), unos 80 archivos nuevos o tocados,
  **65 tareas** (T301 a T365, ver *Tasks*). La primera estimación (45 – 55) no contaba la entrada G1 de D-10, las dos
  tareas de G2, los pares de prueba roja y verde ni la medida del arranque con migración (T365). Supera con mucho el
  presupuesto de 400 líneas y 12 archivos: se entrega por bloques.

## 7. Riesgos y decisiones abiertas

**Riesgos** (ordenados por probabilidad × impacto)

| # | Riesgo | Disparador | Impacto | Mitigación |
|---|---|---|---|---|
| R1 | **El libro 25 real no se parece a lo supuesto** (P-1 a P-9: encabezados, % como fracción o puntos, logo que hace rechazar el libro, fórmulas sin resultado guardado, hoja Proyecto) | primer libro real | **Alto:** importación rechazada o vacía | lector por clave tolerante y en las 20 primeras filas; % por formato de celda; pedir **ya** una plantilla o libro anonimizado (P-1) y medirlo como la fase C del libro de portafolio; prueba manual antes de instalar |
| R2 | **Pérdida o cambio de datos al migrar** | base real con borradores, datos viejos o dañados | **Alto** | migración aditiva; transacción única; respaldo previo; volcado idéntico; ejemplo `fixtures/base-v2/`; tier 2 con aprobación humana |
| R3 | **Cifras distintas entre vistas** (proyecto, «Mis proyectos», copia, Excel, Tablero) | dos cálculos de vigentes o dos «hoy» | **Alto:** salud contradictoria | una función de vigentes; digest con propiedad de equivalencia; golden ampliado; «hoy» local único (§4.6) |
| R4 | **Versiones mezcladas en el equipo** | alguien no actualiza | Medio-alto | despliegue simultáneo con lista de comprobación; mensaje de la app vieja; publicación v2 gradual; IDs por nombre de archivo (§4.7) |
| R5 | **Rendimiento del Tablero** con 50 000 tareas validadas con `zod` | 200 copias grandes | Medio | espiga al empezar C; digest por IPC; presupuesto por tramo (§5.3); validador manual como plan B; caché del cargador existente |
| R6 | **Regresión en `pmo-importacion`** al compartir ranura y deshacer y al añadir la octava sección | refactor de `session.ts`/`service.ts`; `SECTIONS` | Medio-alto | `BOOK_SECTIONS`; las pruebas de `pmo-importacion` intactas como red; tier 2 en la sesión; prueba por `handle` del deshacer cruzado (libro 25 tras libro de portafolio y viceversa) |
| R7 | **Tamaño de la copia y del borrador** | notas y criterios largos en 250 tareas | Medio | topes de texto (D-5); tope de borrador del cronograma 2 MiB; prueba con el peor caso bajo 5 MB |
| R8 | **Bordes de fechas** (≤ 1 día, 0, iguales, años bisiestos, corte vacío) | aritmética con `Date` local | Medio | aritmética UTC sobre días ISO en `schedule/dates`; tablas de CR-04/05/07/08/09 y años bisiestos |
| R9 | **Borradores antiguos** con hitos o % al actualizar | persona con cambios sin guardar el día del cambio | Bajo | D-6; prueba con un borrador v2 de cada forma |
| R10 | **Interfaz sin boceto o boceto que cambia el contrato** | otra estructura pedida en G2 | Medio | G2 antes de D/E2/F2; DTO de texto y dominio puro admiten otra presentación |
| R11 | **Accesibilidad del Gantt y de la tabla de 250 filas** | lectores de pantalla, foco | Medio | Gantt como lista con texto y barras `aria-hidden`; tabindex móvil; tabla de solo lectura + editor; axe y recorrido manual |
| R12 | **Abierto, a decidir antes del bloque F: CR-45 frente a Q-5** (M-2 del análisis). CR-45 dice que un libro 25 heredado nunca sale como «no se pudo leer»; Q-5 de la página de cambios (aprobada) y T355 dicen que un libro de cronograma con imagen sigue «no se pudo leer» | la plantilla real del libro 25 trae logo (P-1 sin respuesta) | Medio: CR-45 falla con los libros reales aunque las pruebas pasen | pregunta pendiente del libro 25 (P-1). Con el libro real, el responsable decide: mantener Q-5, o reconocer el libro de cronograma por el nombre de hoja aunque no pase los topes (la alternativa de Q-5). Si cambia, se enmiendan T355 y la página antes de empezar F |

**Decisiones del responsable — todas APROBADAS tal cual el 2026-12-07.** Las demás de este plan son de diseño y se
justifican arriba.

- **D-1 · El cronograma es la octava sección del proyecto** (§2). Descartado: operaciones propias (33 en total), con
  más código duplicado.
- **D-2 · 27 → 31 operaciones** (`scheduleImport.inspect`, `scheduleImport.apply`, `schedule.exportExcel`,
  `schedule.exportPdf`); deshacer y su estado se comparten en `import.undo`/`import.status`. Leer y guardar usan
  `projects.get`/`projects.update`, lo que cumple el principio 16 sin operaciones nuevas.
- **D-3 · «Fijar línea base» no tiene operación propia:** función pura + Guardar en un paso, tras la confirmación. Si hay
  cambios sin guardar, se guardan con la base (el texto de la confirmación lo dice).
- **D-4 · Edición con tabla de solo lectura + editor de fila** (patrón de RAID y Pruebas), no celda a celda (teclado,
  rendimiento con 250 filas, consistencia). Se confirma en G2.
- **D-5 · Topes de texto:** Actividad 300, Responsable y Frente 120, Notas y Criterio 2 000, nombre de fecha clave 200
  caracteres; al importar se recortan con el aviso aprobado «texto recortado».
- **D-6 · Borradores antiguos con hitos o %:** la pantalla del proyecto los muestra con «Guardar como referencia» o
  «Descartar»; el servidor solo acepta escribir hitos o % en ese caso (hay un borrador antiguo de esa sección).
  Descartado: volcarlos solos al migrar.
- **D-7 · Migración hacia adelante con respaldo automático previo** y procedimiento de vuelta atrás probado, no
  distribuido.
- **D-8 · Los 7 actualizan a la vez** (Q-1), con la lista de comprobación de §4.7 y la prueba manual antes de instalar.
- **D-9 · El lector del libro es tier 2** (3 revisores y aprobación humana), como la sesión, aunque `rsc` dé tier 1.
- **D-10 · Dos textos nuevos, definitivos:** `DraftPending` «Tienes cambios sin guardar en el cronograma. Guárdalos o
  descártalos y vuelve a importar.» y `ConfirmationRequired` «Confirma la importación para continuar.» (este último solo
  lo ve quien salta la confirmación). Entran en la página G1 con revisión (T302).
- **D-11 · Gantt con un solo punto de tabulación** (flechas, Inicio/Fin, Intro). Descartado: 250 paradas de Tab.
- **D-12 · «Hoy» local también en el proceso principal** (UTC → local, §4.6), que también toca lo existente; sin ella,
  CR-14 y CR-16 fallan de 18:00 a 24:00.

**Siguen abiertas, sin bloquear el plan:** P-1 a P-14 de [formato-libro-cronograma](../../pmo/formato-libro-cronograma.md)
y E-1 a E-6 de [formato-excel-cronograma](../../pmo/formato-excel-cronograma.md) se confirman con el libro real (R1);
el diseño las tolera y sus valores provisionales son los vigentes. **R12 (CR-45 frente a Q-5) se decide antes del
bloque F**, con la respuesta a P-1.

**Decisiones tomadas al planificar** (anotadas en `decisions.md`, 2026-12-07): D-1 a D-12 (aprobadas), más
`BOOK_SECTIONS`, `COPY_SCHEMAS` único, digest para el Tablero (Q-7), sesión genérica y `UndoStore` compartido,
migración aditiva v3, ninguna dependencia nueva.

## Tasks
<!-- generated by tasks on 2026-12-07; IDs are stable, do not renumber. Se numera desde T301 para no chocar con T001-T034 (pmo-proyecto), T101-T126 (pmo-portafolio) ni T201-T239 (pmo-importacion). -->

**Trazas:** cada fila cita los criterios **CR-xx** de la spec que prueba o habilita. **Gates de cada tarea (no se repiten
en cada fila):** `npx prettier --check src e2e`, `npx eslint src e2e --max-warnings 0` y `npx tsc --noEmit -p .` verdes;
`npx vitest run` completo antes de cerrar un bloque; `npm run e2e` y `npm run perf` solo donde la fila lo dice. **TDD:**
en las tareas de código la prueba nueva se escribe primero y se ve fallar por el motivo correcto (rojo), luego se
implementa (verde); donde el rojo y el verde van en dos filas, la fila «rojo» se da por hecha con la prueba fallando y
la siguiente con la misma prueba en verde. **Sin commit, push ni cambio de rama** dentro de una tarea (§0.4).

**Riesgo (`npx @ericrisco/rsc risk <rutas previstas>`, corrido el 2026-12-07 por fila).** Tier 2 por `rsc`: T318
(clase `migrations` por el contenido `CREATE TABLE` de `schema.ts`) y T340 (clase `auth` por `timingSafeEqual(` en
`import/session.ts`). **Elevadas a tier 2 por indicación del responsable** («B2 migración, E1 session.ts/lector»):
T319 (respaldo previo a la migración, D-7; `rsc` da 1) y T343 (lector del libro 25, D-9; `rsc` da 1 porque
`read-book.ts` aún no existe). T317 y T342 son las pruebas rojas de T318 y T343 (`rsc` da 1): no llevan aprobación
propia, pero sus pruebas las revisan los mismos 3 revisores al cerrar T318 y T343. Toda tarea tier 2 lleva **3
revisores (refuter-correctness, refuter-security, refuter-tests) y aprobación humana escrita** antes de cerrar,
registrada en `02-DOCS/wiki/sdd/progress/pmo-cronograma.md`. `rsc` exige para tier 2 una spec con `branch:` que pase
`spec gate`: `pmo-cronograma.md` lleva `branch: spec-pmo-proyecto` y `npx @ericrisco/rsc spec gate` da PASS
(2026-12-07). `rsc` clasifica por las rutas y el contenido **actual**: un archivo nuevo sale `default`; por eso
`implement` recalcula el tier sobre el diff real y gana ese.

**Revisiones explícitas además del tier:** seguridad (`refuter-security`) en T328, T340, T343, T347 y T348 (IPC,
ranura, bytes no confiables); datos en T318, T319, T321, T327 y T347 (migración, escritura transaccional,
restauración, importación y deshacer).

### Bloque A — enmiendas a lo existente y textos D-10

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T301 | [P] | Enmendar las specs cerradas `pmo-proyecto`, `pmo-portafolio` y `pmo-importacion` con los cambios de *Enmiendas a specs cerradas* de la spec `pmo-cronograma` (una fila de *Revisiones* por spec, con fecha, y el texto enmendado en cada criterio citado) | `grep -c "pmo-cronograma" 02-DOCS/wiki/sdd/specs/pmo-proyecto.md 02-DOCS/wiki/sdd/specs/pmo-portafolio.md 02-DOCS/wiki/sdd/specs/pmo-importacion.md` da ≥ 1 en cada una; `npx @ericrisco/rsc spec gate 02-DOCS/wiki/sdd/specs/pmo-proyecto.md 02-DOCS/wiki/sdd/specs/pmo-portafolio.md 02-DOCS/wiki/sdd/specs/pmo-importacion.md` da PASS en las tres | — | CR-13, CR-16, CR-17, CR-29, CR-31, CR-45, CR-47 | 0 |
| T302 | [P] | **G1 de D-10:** añadir a `pmo/formato-libro-cronograma.md` §8.1 los dos textos aprobados (`DraftPending`, `ConfirmationRequired`) con una línea en *Revisiones* que cite la decisión del 2026-12-07, y abrir `progress/pmo-cronograma.md` con el registro de aprobaciones | `grep -n "DraftPending\|ConfirmationRequired" 02-DOCS/wiki/pmo/formato-libro-cronograma.md` da las dos filas con el texto literal de D-10; `02-DOCS/wiki/sdd/progress/pmo-cronograma.md` existe con la línea «D-1 a D-12 aprobadas el 2026-12-07» | — | CR-40, CR-44 | 0 |
| T303 | [P] | `read-workbook.ts`: `_meta` de tipo `pmo-proyecto` con `schemaVersion` 1 **o** 2 sin aviso (C-1); otro tipo u otra versión siguen con el aviso de siempre | `npx vitest run src/modules/pmo/portfolio/read-workbook.test.ts` verde, rojo primero: un libro con `_meta` versión 2 no da «La hoja «_meta» no es de este formato…»; con versión 3 o tipo `otro` sí; el resto de la suite del lector sin cambios | — | CR-47, CR-31 | 1 |
| T304 | [P] | `ids.ts`: `readPublishedIds` registra el esquema de identidad para las versiones 1 y 2 (C-2); antes, una prueba que fija el comportamiento actual (un `P-###.json` v2 ocupa su ID por el nombre del archivo) | `npx vitest run src/modules/pmo/main/ids.test.ts` verde: la prueba del comportamiento actual pasa **sin** el cambio; con el cambio, una copia v2 aparece en `copies` con su autor y cuenta en `findIdConflicts`; las pruebas existentes sin tocar | — | CR-47, CR-28 | 1 |
| T305 |  | Tabla única de versiones de la copia: `COPY_SCHEMAS` en `published-copy.ts` (por ahora `{ 1: publishedCopyV1Schema }`) y los cuatro lectores completos (`publisher.ts`, `recovery.ts` ×2, `portfolio/loader.ts`, `api.ts` `problemsOf`) la usan; refactor sin cambio de comportamiento | `grep -rn "schemas: { 1:" src --include=*.ts \| grep -v test \| grep -v "ids.ts"` no da resultados; `npx vitest run src/modules/pmo/main src/modules/pmo/portfolio src/main` verde sin tocar pruebas | — | CR-47, CR-28 | 1 |
| T306 | [P] | `cells.ts`: lectura de % por formato de celda, **aditiva** (`parsePercentCell(raw, percentFormatted)`: con formato de porcentaje el número es fracción; sin formato, la regla de `parsePercent`; texto con «%» en puntos; > 100 → 100 con marca `clamped`; negativo → vacío con marca `bad`); `parsePercent` no cambia (C-3) | `npx vitest run src/modules/pmo/portfolio/cells.test.ts` verde, rojo primero, con los cinco casos de G1 §9.7 (0,5 con formato → 50; 1,2 con formato → 100 `clamped`; 30 sin formato → 30; «50 %» → 50; −0,1 → vacío `bad`) y las pruebas de `parsePercent` intactas | — | CR-37 | 1 |
| T307 |  | «Hoy» local único (D-12): `src/shared/day.ts` con `localDay(at: Date): IsoDay`; `createApp` calcula `today` con `localDay(new Date(now()))` y `ui/format.ts` `todayIso` la reutiliza | `npx vitest run src/shared/day.test.ts src/main/api.test.ts src/modules/pmo/ui` verde, rojo primero: con `TZ=America/Tegucigalpa` y `now() = 2027-03-10T01:30:00Z` (19:30 del 9 local), `today` del principal = `2027-03-09` = `todayIso` de la interfaz | T305 | CR-14, CR-16 | 1 |
| T308 |  | Dejar disponibles para el lector del cronograma, sin cambiar el comportamiento del de portafolio: **exportar** `precheck(bytes, fileName)` (hoy `async`, sin exportar, `read-workbook.ts:827`) y `readMeta(wb)` (hoy sin exportar, `:629`); **extraer** `findSheet(wb, name)`, que hoy no existe (la búsqueda de hoja por nombre tolerante está dentro del lector; `findCell`, `:546`, busca celdas y no cambia); `tolerantKey` ya se exporta en `cells.ts` y se reutiliza tal cual. Pueden moverse a `portfolio/tolerant.ts` si no dependen de estado del lector | `npx vitest run src/modules/pmo/portfolio` verde sin tocar pruebas existentes; `grep -nE "export (async )?function (precheck\|findSheet\|readMeta)" src/modules/pmo/portfolio/*.ts` da exactamente tres líneas (la barra invertida delante de cada barra vertical solo escapa la tabla de Markdown; el comando no la lleva) | T303 | CR-35 | 1 |

**T305 — Interfaces**
- Produces: `export const COPY_SCHEMAS: Readonly<Record<number, ZodType<PublishedCopy>>>` en `src/modules/pmo/main/published-copy.ts`; cada lector llama `readTeamFolder(folder, { module: COPY_MODULE, schemas: COPY_SCHEMAS })`. T326 la amplía a `{1, 2}`.

**T307 — Interfaces**
- Produces: `export function localDay(at: Date): string` (`AAAA-MM-DD` con la fecha local) en `src/shared/day.ts`; `todayIso(now?: Date)` de `ui/format.ts` = `localDay(now ?? new Date())`.

**T308 — Interfaces**
- Produces: `precheck(bytes: Uint8Array, fileName: string): Promise<string | null>` (motivo aprobado o `null`), `findSheet(wb: ExcelJS.Workbook, name: string): ExcelJS.Worksheet | undefined`, `tolerantKey(text: string): string`, `readMeta(wb): Map<string, string>`; mismos valores que hoy.

### Bloque B1 — dominio puro `schedule/`

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T309 | [P] | Tipos del cronograma (`schedule/types.ts`, §3.1 tal cual) y aritmética de días (`schedule/dates.ts`: `daysBetween`, `addDays`, UTC, sin reloj) | `npx vitest run src/modules/pmo/schedule/dates.test.ts` verde, rojo primero: `daysBetween('2027-03-10','2027-03-11') = 1`, `('2027-06-15','2027-06-30') = 15`, cruce de bisiesto `('2028-02-28','2028-03-01') = 2`, `addDays('2027-03-01', 14) = '2027-03-15'`, mismo resultado con `TZ=America/Tegucigalpa` y `TZ=UTC` | — | CR-07, CR-08, CR-09 | 1 |
| T310 |  | Pruebas **rojas** de `computeSchedule`, `cutoffOf` y `roundPct` con los datos literales de CR-01 a CR-12 (una prueba por CR, nombrada con su código) | `npx vitest run src/modules/pmo/schedule/compute.test.ts` corre y **falla** solo por falta de implementación (12 pruebas `CR-01` … `CR-12` presentes: `grep -c "CR-" src/modules/pmo/schedule/compute.test.ts` ≥ 12) | T309 | CR-01 a CR-12 | 1 |
| T311 |  | Implementar `computeSchedule`, `cutoffOf`, `roundPct`, `PHASE_NAMES` y `OWNERS` (17) hasta poner T310 en verde | `npx vitest run src/modules/pmo/schedule/compute.test.ts` verde (las 12 de T310); cobertura de líneas de `schedule/compute.ts` ≥ 80 % en `npx vitest run --coverage src/modules/pmo/schedule` | T310 | CR-01 a CR-12, CR-23, CR-25 | 1 |
| T312 |  | `vigentes`: `digest`, `resolve` y `of` con la correspondencia de estados; propiedad «vigentes = cálculo» (200 casos con semilla) con mutación de control | `npx vitest run src/modules/pmo/schedule/vigentes.test.ts src/modules/pmo/schedule/vigentes.property.test.ts` verde, rojo primero: CR-13 (dos hitos de cinco tareas), CR-14 (En curso con corte 03-01; con corte 03-20 Atrasada → Atención y fecha pasada), CR-15, CR-17 (sin tareas → referencia; sin referencia → % null); mutación de control (Atrasada → Crítico) hace fallar la propiedad y queda anotada en `progress/pmo-cronograma.md` | T311 | CR-13, CR-14, CR-15, CR-17 | 1 |
| T313 | [P] | `validate.scheduleIssues`: CR-21, CR-22, criterio solo en hitos, fechas clave sin nombre o repetidas, topes de texto D-5 | `npx vitest run src/modules/pmo/schedule/validate.test.ts` verde, rojo primero, con una fila por caso de CR-22 (ID repetido con otra mayúscula, fase 0 y 8, Actividad vacía, fin plan < inicio plan, fin real < inicio real, duración −1 y 2,5, % −1 y 101, dependencia inexistente, a sí misma y ciclo A→B→A), tarea 251 y fecha clave 13 con el tope en el texto, Actividad de 301 caracteres; cada mensaje en español con la etiqueta del campo | T309 | CR-21, CR-22 | 1 |
| T314 | [P] | `edit`: `nextTaskId`, `removeEffects`, `removeTask`, `fixBaseline` | `npx vitest run src/modules/pmo/schedule/edit.test.ts` verde, rojo primero: CR-20 (base = plan en cada tarea, versión «v1» y fecha; reemplazar con «v2» cambia todo), CR-24 (efectos nombran la dependiente y la fecha clave; `removeTask` vacía la dependencia y la liga), `nextTaskId` de `['1','3','x']` = `'4'` y de `[]` = `'1'` | T309 | CR-20, CR-24 | 1 |
| T315 | [P] | `gantt.model`: grupos por fase en orden, filas en orden de la tabla, barra plan, barra base, rombo, desplazamiento del corte, fila sin barra si falta una fecha plan | `npx vitest run src/modules/pmo/schedule/gantt.test.ts` verde, rojo primero: CR-26 (tareas en fases 1 y 3 → dos grupos en orden; hito con `isMilestone`; barra base; `cutoffOffset` correcto) y CR-23 (sin inicio o fin plan → `bar: null`) | T311 | CR-23, CR-26 | 1 |
| T316 |  | Presupuestos del recálculo (§5.3): `schedule/perf.perf.ts` | `npm run perf -- src/modules/pmo/schedule/perf.perf.ts` verde: mediana de 100 corridas de `computeSchedule` (250 tareas) ≤ 5 ms, `gantt.model` ≤ 10 ms, `resolve` de 200 digests ≤ 50 ms; cifras copiadas en `progress/pmo-cronograma.md` | T312, T315 | CR-46 | 1 |

**T311 — Interfaces**
- Consumes: tipos de T309 (`ScheduleData`, `Task`, `KeyDate`, `IsoDay`, `TaskStatus`, `KeyDateStatus`), `daysBetween(a, b): number`, `addDays(a, n): IsoDay`.
- Produces: `computeSchedule(s: ScheduleData, cutoff: IsoDay): ScheduleComputed` (forma literal de §3.1), `cutoffOf(s: ScheduleData, today: IsoDay): IsoDay`, `roundPct(x: number): number`, `PHASE_NAMES: Record<1|2|3|4|5|6|7, string>`, `OWNERS: readonly string[]` (17, orden del paquete §3.2).

**T312 — Interfaces**
- Consumes: `computeSchedule` (T311); `MilestoneRecord` y `MilestoneStatus` de `model.ts`/`domain/health.ts`.
- Produces: `digest(s: ScheduleData): ScheduleDigest`, `resolve(d: ScheduleDigest | null, ref: { milestones: MilestoneRecord[]; progressPct: number | null }, cutoff: IsoDay): Vigentes`, `of(s, ref, cutoff): Vigentes` (formas literales de §3.1); `STATUS_TO_MILESTONE: Record<TaskStatus, MilestoneStatus>` = Completada→Completado, Atrasada→Atención, En riesgo→En riesgo, En curso→Saludable, No iniciada→Saludable.

**T313 — Interfaces**
- Produces: `scheduleIssues(s: ScheduleData, stored?: ScheduleData): { path: string; message: string }[]`; `TEXT_LIMITS = { activity: 300, owner: 120, front: 120, notes: 2000, acceptanceCriteria: 2000, keyDateName: 200 }`; `MAX_TASKS = 250`, `MAX_KEY_DATES = 12`.

### Bloque B2 — migración v3 y respaldo (tier 2, aprobación humana)

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T317 |  | Pruebas **rojas** de la migración 3: base v2 construida con `pmoMigrations.slice(0, 2)` y datos (3 hitos, uno con fecha pasada, 40 %, PC, RAID, pruebas, beneficios, borradores, preferencias); tras `migrate`: versión 3, tres tablas nuevas vacías, volcado de **todas** las tablas v2 idéntico; prueba del procedimiento de vuelta atrás (borrar las tres tablas y `schema_version = 2` → volcado idéntico al de partida) | `npx vitest run src/modules/pmo/main/schema.test.ts` corre y falla solo por la migración que falta (`grep -c "CR-18" src/modules/pmo/main/schema.test.ts` ≥ 2) | T309 | CR-18 | 1 |
| T318 |  | Implementar la migración 3 (aditiva, §4.1) y el ejemplo `fixtures/base-v2/pulse.db` generado por un script de prueba versionado; prueba que lo abre y migra | `npx vitest run src/modules/pmo/main/schema.test.ts src/shared/db/migrations.test.ts` verde (T317 en verde + el ejemplo de `fixtures/base-v2/` migra sin pérdida); **aprobación humana tier 2** registrada en `progress/pmo-cronograma.md` | T317 | CR-18 | **2** (migrations) |
| T319 |  | Respaldo previo a migrar (D-7): en `open()` de `createApp`, con versión guardada < 3, copiar `pulse.db` a `pulse.antes-v3-AAAA-MM-DD-HHMMSS.db` en la carpeta de datos antes de `migrate`; si la copia falla, no se migra, causa `transient` y mensaje en español | `npx vitest run src/shared/db/backup.test.ts src/main/api.test.ts` verde, rojo primero: base v2 → existe el respaldo con contenido igual al original y la base queda en v3; base v3 → no se crea respaldo; copia que falla (inyectada) → la base sigue en v2, `dbCause = 'transient'`, mensaje sin ruta; **aprobación humana tier 2** registrada | T318, T307 | CR-18 | **2** (rsc 1; D-7) |

**T318 — Interfaces**
- Produces: `pmoMigrations[2] = { version: 3, description: 'cronograma del proyecto (tablas nuevas; hitos y % capturados quedan como referencia)', up }`; tablas `schedule`, `schedule_task`, `schedule_key_date` con las columnas de §4.1 (`has_baseline` 0/1; índice único por proyecto sobre el ID de tarea recortado y en minúsculas).

### Bloque C — modelo, repositorio, servicio, copia v2 e IPC

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T320 |  | Sección `schedule` en el modelo: `SectionRows.schedule: ScheduleData`, `SECTIONS` = 8, `BOOK_SECTIONS` = las 7 de antes; la importación del libro de portafolio (`plan.ts`, `guard.ts`, `service.ts`, `test-compare.ts` para el libro, `test-oracle.ts`) usa `BOOK_SECTIONS` | `npx tsc --noEmit -p .` limpio y `npx vitest run src/modules/pmo/import` verde **sin cambiar ninguna afirmación** de las pruebas de `pmo-importacion`; `grep -n "BOOK_SECTIONS" src/modules/pmo/model.ts` da la definición | T309 | CR-28, CR-31 | 1 |
| T321 |  | Repositorio: `get`/`list` cargan `schedule`; `updateSection('schedule')` escribe las tres tablas y descarta el borrador en una transacción; `writeImport` (`create` con cronograma vacío, `complete` con `schedule`) y `restore` también | `npx vitest run src/modules/pmo/main/repository.test.ts` verde, rojo primero, con SQLite real: guardar y releer un cronograma de 250 tareas igual (orden incluido); un fallo forzado en la tercera tabla deja todo como antes; `restore` con cronograma; `writeImport complete {schedule}` con `before`; un proyecto Cerrado acepta la sección (CR-43) | T318, T320 | CR-28, CR-34, CR-43 | 1 |
| T322 |  | Validación de la sección: esquema `zod` del cronograma en `SECTION_SCHEMAS` + `scheduleIssues` en `validateSection('schedule', rows, stored)` | `npx vitest run src/modules/pmo/main/service.test.ts -t "CR-22"` verde, rojo primero: `service.update(id, 'schedule', …)` con cada caso de CR-22 responde `Validation` con su mensaje en español y la base no cambia; con 251 tareas, el tope (CR-21) | T313, T321 | CR-21, CR-22 | 1 |
| T323 |  | Servicio: `milestones` y `general.scheduleProgressPct` de solo lectura (`create` → `null`; `update('general')` conserva el guardado; `update('milestones')` → `Validation` con el texto de §3.4), salvo asentar un borrador antiguo de esa sección (D-6) | `npx vitest run src/modules/pmo/main/service.test.ts -t "referencia"` verde, rojo primero: `update('general', { …, scheduleProgressPct: 70 })` deja el 40 guardado; `update('milestones', …)` sin borrador antiguo → `Validation`; con un borrador `P-001:milestones` previo → se guarda y el borrador desaparece | T321 | CR-13, CR-17, CR-19 | 1 |
| T324 |  | Vigentes en lo calculado: `computeProject` usa `vigentes.of(project.schedule, referencia, today)`; `ProjectComputed.vigentes`; `toCopyComputed` con `scheduleProgressPct`, `progressSource`, `milestonesSource`; `domain/health.ts`: con % vigente nulo, «no calculada: falta el cronograma» | `npx vitest run src/modules/pmo/main/service.test.ts src/modules/pmo/domain/health.test.ts -t "CR-1"` verde, rojo primero: CR-12 (24,6 % ejecutado y 12,5 exacto → Atención), CR-13, CR-15 (hito Atrasada → señal Atención, no Crítico), CR-16 (30 % y 50 % → Atención 20 puntos), CR-17 (40 % de referencia → sin Atención; sin nada → «no calculada: falta el cronograma»), CR-19 (tras la primera tarea, referencia visible y fuera del cálculo) | T312, T323 | CR-12, CR-13, CR-15, CR-16, CR-17, CR-19 | 1 |
| T325 |  | Copia publicada v2: `publishedCopyV2Schema` (v1 + `data.schedule` con topes + `computed` ampliado), `COPY_SCHEMAS = { 1: v1 → forma v2 con cronograma vacío, 2: v2 }`, `buildPublishedCopy` escribe v2; ejemplo `fixtures/copia-publicada-v2/` | `npx vitest run src/modules/pmo/main/published-copy.test.ts` verde, rojo primero: el ejemplo v1 de `fixtures/copia-publicada-v1/` se lee con `schedule` vacío y hitos y % intactos (CR-47); el ejemplo v2 se lee igual a lo escrito; una v2 con 251 tareas o IDs repetidos se rechaza con motivo en español | T320, T305, T324 | CR-28, CR-47 | 1 |
| T326 |  | Espiga de rendimiento del esquema v2 (R5): leer, `JSON.parse` y validar 200 copias v2 de 250 tareas | `npm run perf -- src/modules/pmo/portfolio/perf.perf.ts -t "esquema v2"` verde con ≤ 2,5 s en la máquina de desarrollo; cifra en `progress/pmo-cronograma.md`; si no cumple, la tarea se cierra con el aviso a R5 y T327 no empieza sin la decisión | T325 | CR-46 | 1 |
| T327 |  | Lectores v1/v2: `publisher.ts` (autocomprobación v2), `recovery.ts` (escanea y restaura v1 y v2 con cronograma y referencia), `loader.ts`, `problemsOf`, `ids.ts` (identidad) | `npx vitest run src/modules/pmo/main/recovery.test.ts src/modules/pmo/main/publisher.test.ts src/main/api.test.ts -t "CR-28\|CR-47"` verde, rojo primero, con carpeta temporal real: guardar un proyecto con cronograma y referencia publica una v2 que los trae; sin carpeta → «Pendiente de publicar» y `retryPending` la publica; base vacía + «Recuperar» → `sameProjectData` (ocho secciones) igual; una copia v1 recuperada sale con cronograma vacío y referencia intacta | T325, T326, T319 | CR-28, CR-47 | 1 |
| T328 |  | Superficie del contrato 27 → 31 (§3.2, §3.7): `OPERATIONS` +4, `DATA_CHANGING_OPERATIONS` + `scheduleImport.apply`, `ARGS` con las cuatro tuplas `zod`, `MESSAGES` con los códigos nuevos (textos de G1 §8.1 y D-10), `PulseApi`, `Client`, `fakeClient`, tabla `BAD`; `import.status` con `source`; tope de borrador de `P-###:schedule` = 2 MiB | `npx vitest run src/main/api.test.ts src/preload/api.test.ts` verde, rojo primero: «cubre las 31 operaciones» (una fila de `BAD` por operación nueva: `view` fuera de la lista, `token` vacío, `confirmed` no booleano, `projectId` sin formato); `DATA_CHANGING_OPERATIONS` con ocho; un borrador del cronograma de 1,5 MiB se acepta y uno de 2,1 MiB no | T324 | CR-27, CR-30, CR-32, CR-34, CR-35, CR-40, CR-48 | 1 |
| T329 |  | Conectar `schedule.exportPdf` (§3.2): nombre `{ID}-cronograma-{vista}-{corte}.pdf`, `choosePdfPath`, `printPdf` horizontal, `CannotWrite` si el destino está abierto, `PdfFailed` si falla la generación | `npx vitest run src/main/api.test.ts -t "CR-27"` verde, rojo primero: cancelar → `{ saved: false }`; `printPdf` llamado con `landscape: true`; escritura bloqueada (`EBUSY` inyectado) → código `CannotWrite` con el texto aprobado sin ruta; no cambia `dataRevision` | T328 | CR-27 | 1 |

**T320 — Interfaces**
- Consumes: `ScheduleData`, `EMPTY_SCHEDULE` (T309).
- Produces: `SectionRows.schedule: ScheduleData`; `SECTIONS: readonly Section[]` (8, `schedule` al final); `BOOK_SECTIONS: readonly Exclude<Section, 'schedule'>[]` (las 7 de siempre, mismo orden).

**T321 — Interfaces**
- Consumes: tablas de T318; `SectionRows` (T320).
- Produces: mismas firmas de `ProjectRepository`; `updateSection(id, 'schedule', rows: ScheduleData)`; `writeImport` acepta `sections.schedule` y `before.schedule`; `restore(id, data: SectionRows, …)` con ocho secciones.

**T324 — Interfaces**
- Consumes: `vigentes.of` (T312).
- Produces: `ProjectComputed.vigentes: Vigentes`; `CopyComputed = { level, weightedScore, health, nextControlPoint, scheduleProgressPct: number | null, progressSource: 'cronograma' | 'referencia' | null, milestonesSource: 'cronograma' | 'referencia' }`.

**T325 — Interfaces**
- Consumes: `COPY_SCHEMAS` (T305), `SectionRows` (T320), `CopyComputed` (T324), `MAX_TASKS`/`MAX_KEY_DATES` (T313).
- Produces: `COPY_SCHEMA_VERSION = 2`; `publishedCopyV2Schema`; `type PublishedCopy` (forma v2; lo que devuelven los lectores para v1 y v2).

**T328 — Interfaces**
- Produces (copiar tal cual de §3.2): `'scheduleImport.inspect': z.tuple([z.strictObject({ projectId })])`, `'scheduleImport.apply': z.tuple([z.strictObject({ token: z.string().min(1).max(100), confirmed: z.boolean() })])`, `'schedule.exportExcel': z.tuple([projectId])`, `'schedule.exportPdf': z.tuple([z.strictObject({ projectId, view: z.enum(['tabla','resumen','fechas','gantt']) })])`; `Client.scheduleImport.inspect(args): Promise<IpcResult<ScheduleImportPreview | { canceled: true }>>`, `Client.scheduleImport.apply(args): Promise<IpcResult<ScheduleImportResult>>`, `Client.schedule.exportExcel(id): Promise<IpcResult<{ saved: boolean }>>`, `Client.schedule.exportPdf(args): Promise<IpcResult<{ saved: boolean }>>`; `import.status → { undo: { created: string[]; completed: string[]; source: 'portafolio' | 'cronograma' } | null }`; DTO `ScheduleImportPreview`, `Line`, `DiffLine`, `SkippedLine`, `ScheduleImportResult` de §3.2–§3.3.

### Puerta G2 — boceto

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T330 | [P] | Boceto HTML con el look and feel de CMI: pestaña Cronograma (Tabla con editor de fila, Resumen, Fechas clave, Gantt, diálogos de línea base, quitar con efectos, primera tarea), hitos y avance del proyecto (vigentes, «Referencia (capturado a mano)», borrador antiguo), vista previa de la importación (cinco grupos, confirmaciones, resultado y deshacer), maquetación del PDF horizontal, texto de Datos; 375/768/1440; notas con cada decisión de diseño abierta | `02-DOCS/wiki/sdd/progress/img/pmo-cronograma-pantallas/pmo-cronograma-boceto.html` y `02-DOCS/wiki/sdd/progress/pmo-cronograma-boceto.md` existen; las notas listan cada estado (cargando, vacío, error, éxito) por bloque y la revisión anti-slop de 6 preguntas | — | CR-11, CR-13, CR-17, CR-26, CR-27, CR-32, CR-45, CR-49 | 1 |
| T331 |  | **G2 — puerta del responsable:** aprobación escrita del boceto (o sus cambios) | línea «Boceto aprobado el AAAA-MM-DD por el responsable» en `02-DOCS/wiki/sdd/progress/pmo-cronograma-boceto.md` y en `decisions.md`; **ninguna tarea de D, E2 ni T359 empieza antes** | T330 | CR-49 | 0 |

### Bloque D — interfaz del cronograma y PDF (tras G2)

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T332 |  | Ruta `#/p/{ID}/cronograma` (`TABS` gana `cronograma`) y armazón `ScheduleTab`: carga con `projects.get`, borrador `P-###:schedule` con `useDraft`, fecha de corte (vacía = hoy, se muestra la usada), Guardar con `projects.update` | `npx vitest run src/modules/pmo/ui/schedule/ScheduleTab.test.tsx src/renderer` verde, rojo primero: CR-06 (reloj fijo 2027-03-10, corte vacío → «2027-03-10 (hoy)»), recuperar borrador al montar (CR-48), Guardar llama `projects.update(id, 'schedule', …)` y muestra el resultado | T331, T328, T311 | CR-06, CR-48 | 1 |
| T333 |  | Tabla de tareas de solo lectura + editor de fila: validación en vivo con `scheduleIssues`, Responsable con 17 sugeridos y texto libre, Agregar con `nextTaskId`, Quitar con `removeEffects` y confirmación, confirmación de la primera tarea con valores de referencia | `npx vitest run src/modules/pmo/ui/schedule/TaskTable.test.tsx` verde, rojo primero: CR-21 (tarea 251 rechazada con el tope), CR-22 (mensaje en español junto al campo), CR-24 (nombra dependiente y fecha clave; Cancelar no cambia nada), CR-25 (17 opciones y texto libre), CR-19 (aviso y confirmación al agregar la primera) | T332, T313, T314 | CR-19, CR-21, CR-22, CR-24, CR-25 | 1 |
| T334 | [P] | Vistas Resumen y Fechas clave con `computeSchedule` (redondeo al mostrar, estado con texto y glifo) | `npx vitest run src/modules/pmo/ui/schedule/ScheduleSummary.test.tsx` verde, rojo primero: CR-11 (conteo 1/1/2/1/1; sin tareas, mensaje de cómo empezar y avance vacío), CR-12 (muestra 13 %), CR-09 y CR-10 en pantalla; axe 0 violaciones | T332 | CR-09, CR-10, CR-11, CR-12 | 1 |
| T335 | [P] | Gantt: lista HTML con barras SVG `aria-hidden`, rombo, barra base, línea de corte, tabindex móvil (↑/↓, Inicio/Fin, Intro), clic o Intro lleva a la fila de la Tabla; sin arrastre | `npx vitest run src/modules/pmo/ui/schedule/Gantt.test.tsx` verde, rojo primero: CR-26 (grupos 1 y 3 en orden, rombo, barra base, línea de corte; arrastrar no llama `projects.update`; Intro enfoca la tarea), CR-23 (tarea sin fechas listada sin barra); un solo elemento con `tabIndex=0`; axe 0 violaciones | T332, T315 | CR-23, CR-26 | 1 |
| T336 | [P] | Línea base: «Fijar» y «Reemplazar» con confirmación (versión y fecha actuales) y guardado en un paso (D-3) | `npx vitest run src/modules/pmo/ui/schedule/BaselineDialog.test.tsx` verde, rojo primero: CR-20 (fijar «v1» con reloj fijo → `projects.update` con base = plan; reemplazar muestra «v1» y su fecha; cancelar no llama al cliente) | T332, T314 | CR-20 | 1 |
| T337 |  | Impresión: `@media print` por vista con encabezado (proyecto, corte, versión de base) y botón «Imprimir o guardar como PDF» con `schedule.exportPdf` | `npx vitest run src/modules/pmo/ui/schedule/SchedulePrint.test.tsx` verde, rojo primero: el encabezado impreso lleva nombre, corte y versión; el botón llama `schedule.exportPdf({ projectId, view })` con la vista visible; `CannotWrite` se muestra con el texto aprobado; `aria-disabled` mientras trabaja | T333, T334, T335, T336, T329 | CR-27 | 1 |
| T338 |  | Pantalla del proyecto: pestaña Hitos de solo lectura con vigentes y origen, bloque «Referencia (capturado a mano)», % vigente con origen en Datos generales sin campo de captura, aviso de borrador antiguo con «Guardar como referencia» y «Descartar» (D-6) | `npx vitest run src/modules/pmo/ui/ProjectScreen.test.tsx src/modules/pmo/ui/ListSections.test.tsx` verde, rojo primero: CR-13 (dos hitos «del cronograma» sin controles de edición), CR-17 (etiqueta «Referencia (capturado a mano)» con 40 %), CR-19 (con cronograma, la referencia se ve y no cuenta); sin campo `scheduleProgressPct` editable | T331, T324, T323 | CR-13, CR-17, CR-19 | 1 |
| T339 |  | Teclado y axe de todas las pantallas del bloque D | `npx vitest run src/modules/pmo/ui/schedule/ScheduleKeyboard.test.tsx` verde: recorrido solo con teclado por Tabla, editor, Resumen, Fechas clave, Gantt y diálogos (todas las acciones alcanzables, foco visible por clase, foco devuelto al cerrar un diálogo); axe 0 violaciones en cada vista | T333, T334, T335, T336, T337, T338 | CR-49 | 1 |

**T332 — Interfaces**
- Consumes: `Client.projects.get(id): Promise<IpcResult<ProjectView>>` con `ProjectView.schedule: ScheduleData` y `ProjectView.computed.vigentes: Vigentes`; `Client.projects.update(id, 'schedule', rows)`; `Client.drafts.save('P-###:schedule', values)`; `computeSchedule`, `cutoffOf` (T311); `todayIso` (T307).
- Produces: `ScheduleTab({ client, view, today, onSaved })` y el estado de borrador que usan T333–T337.

**T338 — Interfaces**
- Consumes: `ProjectView.computed.vigentes: Vigentes` (T324) con `Vigentes = { progressPct: number | null; progressSource: 'cronograma' | 'referencia' | null; milestones: (MilestoneRecord & { source: 'cronograma' | 'referencia' })[]; milestonesSource: 'cronograma' | 'referencia' }` (§3.1); los valores de referencia en `ProjectView.milestones` y `ProjectView.general.scheduleProgressPct`; `Client.drafts.get(key): Promise<IpcResult<DraftValues | null>>` y `Client.drafts.discard(key)` con las claves antiguas `P-###:milestones` y `P-###:general`; `Client.projects.update(id, 'milestones' | 'general', rows)`, que el servicio solo acepta con borrador antiguo (D-6, T323) y si no responde `Validation`.
- Produces: pestaña Hitos de solo lectura, bloque `ReferenceBlock({ milestones, progressPct })` con la etiqueta «Referencia (capturado a mano)», y el aviso de borrador antiguo con «Guardar como referencia» y «Descartar».

### Bloque E1 — importación y exportación por debajo de la interfaz

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T340 |  | Ranura genérica y `UndoStore` compartido (§3.5): `createImportSession<C>()`, `createUndoStore()` con `source`, `ImportService` usa el store; `import.status` devuelve `source` | `npx vitest run src/modules/pmo/import` verde **sin cambiar ninguna afirmación** existente, más pruebas nuevas: dos sesiones no se pisan; un registro de `source: 'cronograma'` se deshace con `ImportService.undo` igual que uno de portafolio; **3 revisores + aprobación humana tier 2** registrados | T320 | CR-34 | **2** (auth) |
| T341 | [P] | Constructor sintético del libro 25 (`schedule-import/test-book.ts`) con todos los casos de G1 §9 (seis hojas con encabezado en la fila 5, columnas en otro orden y con o sin paréntesis, encabezado en filas 1/20/21, filas vacías con calculadas, CR-37, CR-38, % con y sin formato, Resumen falso, hoja Proyecto en formulario y en tabla, las cinco filas de §5.3, topes, imagen incrustada, `.xlsm`) | `npx vitest run src/modules/pmo/schedule-import/test-book.test.ts` verde: cada libro lo abre `exceljs` con las hojas y celdas esperadas (una afirmación por caso) | T309 | CR-35, CR-37, CR-38, CR-39, CR-41 | 1 |
| T342 |  | Pruebas **rojas** de `readScheduleBook` (G1 §9, casos 1 a 13) | `npx vitest run src/modules/pmo/schedule-import/read-book.test.ts` corre y falla solo por falta de implementación; `grep -c "CR-3[5-9]\|CR-41" src/modules/pmo/schedule-import/read-book.test.ts` ≥ 5 | T341 | CR-35, CR-37, CR-41 | 1 |
| T343 |  | Implementar `readScheduleBook` (§3.4) con `precheck`, `findSheet`, `tolerantKey`, `readMeta` y `parsePercentCell`; nunca lanza; `ProjectsBook` y `NewerScheduleBook` | `npx vitest run src/modules/pmo/schedule-import/read-book.test.ts` verde (los 13 casos de T342); cobertura de líneas de `read-book.ts` ≥ 80 %; **3 revisores (con `refuter-security`) + aprobación humana tier 2 (D-9)** registrados | T342, T306, T308 | CR-35, CR-37, CR-41 | **2** (rsc 1; D-9) |
| T344 | [P] | Textos del cronograma (`schedule-import/reasons.ts`): G1 §8.1–§8.4 literales, D-10, formato de valores (200 caracteres con «…», es-ES) | `npx vitest run src/modules/pmo/schedule-import/reasons.test.ts` verde, rojo primero: cada código de §8.1 con su texto literal (comparado con la página), `TooManyTasks(200, 60)` = «…tiene 200 tareas y el libro trae 60 nuevas; el tope es 250…», motivos de §8.2 y avisos de §8.3 | T302 | CR-35, CR-36, CR-37, CR-38, CR-39, CR-40 | 1 |
| T345 |  | Pruebas **rojas** de `planScheduleImport`: CR-33, CR-36 a CR-40, CR-42, primera tarea con referencia (CR-19), las dos filas propuestas de §5.3 | `npx vitest run src/modules/pmo/schedule-import/plan.test.ts` corre y falla solo por falta de implementación; una prueba por CR nombrada con su código | T343, T344 | CR-19, CR-33, CR-36, CR-37, CR-38, CR-39, CR-40, CR-42 | 1 |
| T346 |  | Implementar `planScheduleImport` (§3.4) y la propiedad «importar sin pisar» pura (200 casos con semilla, las afirmaciones de §5.2) con mutación de control | `npx vitest run src/modules/pmo/schedule-import/plan.test.ts src/modules/pmo/schedule-import/plan.property.test.ts` verde; mutación (invertir «vacío» o la identidad por ID) hace fallar la propiedad, anotada en `progress/pmo-cronograma.md` | T345, T313 | CR-33, CR-36, CR-37, CR-38, CR-39, CR-40, CR-42 | 1 |
| T347 |  | `ScheduleImportService` (`inspect`, `apply`) con SQLite, carpeta y publicador reales, cuadro y reloj inyectados; propiedad con la base real; medida de la vista previa | `npx vitest run src/modules/pmo/schedule-import/service.test.ts` verde, rojo primero: CR-32 (volcado y carpeta idénticos tras `inspect`), CR-33, CR-40 (`ConfirmationRequired` sin `confirmed`; `general` intacto), CR-42, CR-43 (Cerrado sigue Cerrado), CR-44 (fallo forzado: cronograma igual, `Unexpected`, ranura viva), `DraftPending`, `TooManyTasks`; `npm run perf -- src/modules/pmo/schedule-import/perf.perf.ts` ≤ 2 s con 250 tareas | T346, T340, T321 | CR-32, CR-33, CR-40, CR-42, CR-43, CR-44 | 1 |
| T348 |  | Conectar `scheduleImport.inspect`/`apply` en `api.ts` (`handle` sube la revisión solo si `applied`), deshacer cruzado por `handle` | `npx vitest run src/main/api.test.ts -t "CR-34\|CR-35\|CR-36"` verde, rojo primero: `inspect → apply → import.status (source cronograma) → import.undo` restaura y la copia coincide; un `projects.update` de la sección `schedule` entre `apply` y `undo` → `UndoStale` y `status` null; una importación de portafolio después reemplaza el registro; `.xlsm`/`.xls`/dañado/> 10 MB/sin Cronograma → texto sin ruta y nada cambia; 200 + 60 → `TooManyTasks` con las cifras | T347, T328 | CR-34, CR-35, CR-36 | 1 |
| T349 | [P] | Exportador del libro del cronograma (`export/schedule-xlsx.ts`, formato-excel-cronograma v1) y ejemplo `fixtures/excel-cronograma-v1/` con prueba que lo lee | `npx vitest run src/modules/pmo/export/schedule-xlsx.test.ts` verde, rojo primero: G1-excel §7 casos 1, 2 y 4 (hojas y celdas iguales a la página, sin fórmulas, `_meta` oculta `pmo-cronograma` v1, corte vacío → Resumen dice «se usó la fecha de exportación» con reloj fijo, texto con `=` como texto); el ejemplo de `fixtures/` se relee con `readScheduleBook` | T311, T343 | CR-30 | 1 |
| T350 |  | Conectar `schedule.exportExcel` (`{ID}-cronograma.xlsx`, `CannotWrite`) | `npx vitest run src/main/api.test.ts -t "exportExcel cronograma"` verde, rojo primero: cancelar → `{ saved: false }`; destino bloqueado → `CannotWrite` sin ruta; la base y `dataRevision` no cambian | T349, T348 | CR-30 | 1 |
| T351 |  | Ida y vuelta del cronograma por la app real | `npx vitest run src/modules/pmo/schedule-import/roundtrip.test.ts` verde: exportar un cronograma (con criterio de aceptación, fechas clave, base y corte) e importarlo en un proyecto con cronograma vacío → `sameSchedule` sin diferencias (CR-30); repetir → «Nada que importar» (CR-42) | T350, T347 | CR-30, CR-42 | 1 |
| T352 | [P] | Excel del proyecto v2 (`export/sheets.ts`, página de cambios §1): Hitos y % vigentes con el corte del cronograma, «Origen del % de avance» y «Origen», sin validación de captura del %, `_meta` v2; ejemplo `fixtures/excel-exportado-v2/` | `npx vitest run src/modules/pmo/export/xlsx.test.ts src/modules/pmo/export/xlsx-style.test.ts` verde, rojo primero: CR-29 (dos tareas hito → dos filas en Hitos con criterio y «Del cronograma»; % 30; sin cronograma → referencia con «Referencia (capturado a mano)»); el ejemplo v1 y el v2 de `fixtures/` se leen con `readWorkbook` sin aviso de `_meta` | T324, T303 | CR-29, CR-47 | 1 |
| T353 |  | Enmienda de `pmo-importacion` en `import/plan.ts` e `import.inspect`: hitos y % solo como referencia y solo sin cronograma (avisos aprobados); libro de cronograma → código `ScheduleBook` | `npx vitest run src/modules/pmo/import -t "CR-31"` verde, rojo primero: exportar un proyecto con dos hitos del cronograma y 30 % e importarlo como nuevo → dos hitos y 30 % de referencia, sin tareas; completar un proyecto con cronograma → «No se importó la sección Hitos: el proyecto tiene cronograma.» y el del %; un libro 25 en «Importar desde Excel» → `ScheduleBook` con su texto | T352, T320, T340, T355 | CR-31 | 1 |

**T340 — Interfaces**
- Consumes: `createImportSession` y `UndoRecord` actuales de `src/modules/pmo/import/`.
- Produces: `createImportSession<C>(deps: ImportSessionDeps): ImportSessionStore<C>` (`open({ mode, fileName, content: C, revision }) → token`, `get(token)`, `clear()`; TTL 15 min, token comparado en tiempo constante); `createUndoStore(): { get(): UndoRecord | null; set(r: UndoRecord): void; clear(): void }` con `UndoRecord = { source: 'portafolio' | 'cronograma'; revisionAfter: number; entries: ({ kind: 'created'; id } | { kind: 'completed'; id; before: Partial<SectionRows> })[] }`.

**T343 — Interfaces**
- Consumes: `precheck`, `findSheet`, `tolerantKey`, `readMeta` (T308); `parsePercentCell` (T306); `parseDate`/texto de `cells.ts`.
- Produces: `readScheduleBook(bytes: Uint8Array, fileName: string): Promise<ScheduleBookRead | { unreadable: string; code?: 'ProjectsBook' | 'NewerScheduleBook' }>` (forma de §3.4; cada fila con su número de fila del Excel).

**T346 — Interfaces**
- Consumes: `ScheduleBookRead` (T343), `Project` con `schedule` (T320), `scheduleIssues` (T313), textos (T344).
- Produces: `planScheduleImport(book, { project, today }): ScheduleImportPlan | { rejected: 'TooManyTasks' | 'TooManyKeyDates'; counts: { have: number; adds: number; cap: number } }` con `ScheduleImportPlan = { preview, next: ScheduleData, changed: boolean }`.

**T347 — Interfaces**
- Consumes: `repo.get`, `repo.getDraft`, `repo.writeImport` (T321); `service.refresh`; `readBook(path)` de `import/read-book.ts`; `Dialogs.chooseWorkbook`; `createImportSession<ScheduleSlot>`, `UndoStore` (T340).
- Produces: `createScheduleImportService(deps)` con `inspect({ projectId }): Promise<Outcome<ScheduleImportPreview | { canceled: true }>>` y `apply({ token, confirmed }): Outcome<ScheduleImportResult>` (síncrono, sin `await`); códigos de §3.2.

**T352 — Interfaces**
- Consumes: `ProjectComputed.vigentes: Vigentes` (T324; forma en §3.1 y en *Interfaces* de T338), calculado con el corte del cronograma (`cutoffOf(project.schedule, today)`, T311); `CopyComputed.progressSource` y `milestonesSource` (T324); el lector `readWorkbook(bytes, fileName): Promise<ReadResult>` con `_meta` v1 y v2 aceptadas (T303).
- Produces: hoja Hitos con las filas de `vigentes.milestones` y la columna «Origen» («Del cronograma» o «Referencia (capturado a mano)»); columna «Origen del % de avance»; `_meta.schemaVersion = 2`; ejemplo `fixtures/excel-exportado-v2/P-001.xlsx`.

### Bloque E2 — interfaz de la importación (tras G2)

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T354 |  | «Importar cronograma desde Excel» en la pestaña: vista previa con los cinco grupos (truncados con su cuenta), confirmaciones de G1 §8.4, Aplicar o Cancelar, resultado y «Deshacer importación» cuando `import.status` lo ofrece con `source = 'cronograma'` para este proyecto | `npx vitest run src/modules/pmo/ui/schedule/ScheduleImport.test.tsx` verde, rojo primero: CR-32 (mostrar no llama a `apply`), CR-40 (confirmar el ID distinto habilita Aplicar), CR-19 (confirmación de primera tarea), CR-34 (Deshacer solo con `source` cronograma y este proyecto; tras otra edición desaparece), `DraftPending` con su texto; teclado y axe 0 violaciones | T331, T332, T348 | CR-19, CR-32, CR-34, CR-40, CR-49 | 1 |

**T354 — Interfaces**
- Consumes (T328, §3.2–§3.3): `Client.scheduleImport.inspect({ projectId }): Promise<IpcResult<ScheduleImportPreview | { canceled: true }>>`; `Client.scheduleImport.apply({ token, confirmed }): Promise<IpcResult<ScheduleImportResult>>`; `Client.import.status(): Promise<IpcResult<{ undo: { created: string[]; completed: string[]; source: 'portafolio' | 'cronograma' } | null }>>`; `Client.import.undo()`; `ScheduleImportPreview = { token; file; projectId; nothingToImport: boolean; confirmations: ('projectIdMismatch' | 'firstTaskWithReference')[]; bookProjectId: string | null; adds: Line[]; fills: Line[]; differs: DiffLine[]; skipped: SkippedLine[]; notices: string[]; truncated: { adds; fills; differs; skipped; notices: number } }`, `Line = { label }`, `DiffLine = { label; app; book }`, `SkippedLine = { label; reason }`; `ScheduleImportResult = { applied: boolean; projectId; tasksAdded; keyDatesAdded; filled; publication: 'Publicado' | 'Pendiente de publicar'; undoAvailable: boolean }`; códigos `DraftPending`, `ConfirmationRequired`, `PreviewExpired`, `PreviewStale`, `TooManyTasks`, `TooManyKeyDates` con los textos de `MESSAGES` (T328, T344).
- Produces: `ScheduleImport({ client, projectId, onApplied })` montado en `ScheduleTab` (T332).
 — Tablero, «Mis proyectos» y Recuperar

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T355 |  | Reconocer el libro de cronograma en el lector del Tablero (`{ scheduleBook: { author, generatedAt } }` tras los topes) y en el cargador (`FileInfo.kind = 'cronograma'`, `projectCount` 0, sin problema ni aviso) | `npx vitest run src/modules/pmo/portfolio/read-workbook.test.ts src/modules/pmo/portfolio/loader.test.ts -t "CR-45"` verde, rojo primero: un libro 25 heredado y uno exportado en la carpeta → ni proyecto ni ilegible ni aviso; un libro con «Proyectos» y «Cronograma» se lee como portafolio; un libro de cronograma con imagen sigue «no se pudo leer» | T308, T327, T341, T349 | CR-45 | 1 |
| T356 |  | Digest en el normalizador: `ProjectContent.scheduleDigest` (`null` en libros y copias v1; `digest(data.schedule)` en v2) en todos los constructores | `npx vitest run src/modules/pmo/portfolio` verde, rojo primero: una copia v2 con tareas trae `scheduleDigest` con el % y las tareas hito; una v1 y un libro, `null`; `grep -rn "rangesSource:" src` y `grep -rn "scheduleDigest" src` dan los mismos archivos de constructores (salvo el modelo) | T312, T325, T355 | CR-14, CR-16, CR-47 | 1 |
| T357 |  | `resolveVigentes(projects, cutoff)` al entrar en los agregados que leen hitos o %, memorizado en `usePortfolio`; golden «Mis proyectos» = Tablero ampliado | `npx vitest run src/modules/pmo/portfolio/aggregate.test.ts src/modules/pmo/portfolio/golden.test.ts -t "CR-14\|CR-16"` verde, rojo primero: CR-14 (corte 2027-03-10 → hito no vencido; 2027-03-20 → vencido y salud recalculada); CR-16 (Atención con 20 puntos igual que `projects.get`); golden con corte = hoy igual para proyectos con cronograma, sin cronograma y solo referencia | T356, T324 | CR-14, CR-15, CR-16 | 1 |
| T358 |  | Rendimiento del Tablero (CR-46): 200 copias v2 × 250 tareas | `npm run perf -- src/modules/pmo/portfolio/perf.perf.ts` verde: carga en frío hasta agregados ≤ 5 s (meta ≤ 3,5 s), tramo de esquema ≤ 2,5 s, carga útil extra por IPC ≤ 1 MB; cifras en `progress/pmo-cronograma.md` | T357, T326 | CR-46 | 1 |
| T359 |  | Pestaña Datos: «Libro de cronograma (.xlsx)» y la frase «Libro de cronograma: no se muestra en el Tablero.» (página de cambios §4.4), sin contar como ilegible ni como aviso | `npx vitest run src/modules/pmo/ui/portfolio/DataTab.test.tsx -t "CR-45"` verde, rojo primero: la fila sale en archivos leídos con Proyectos «—» y Rango «—»; el contador de Datos no cambia; axe 0 violaciones | T331, T355 | CR-45 | 1 |

**T355 — Interfaces**
- Consumes: `precheck`, `findSheet`, `readMeta`, `tolerantKey` (T308); el reconocimiento del libro de cronograma de G1 §1 (hoja «Cronograma» sin hoja «Proyectos», o `_meta` `pmo-cronograma`); el ejemplo exportado de T349; el cargador `loadPortfolio` actual (T327).
- Produces: `WorkbookRead.scheduleBook: { author: string | null; generatedAt: string | null } | null` (con `projects: []`); `FileInfo.kind: 'proyectos' | 'cronograma'` en `src/modules/pmo/portfolio/model.ts` (**lo crea esta tarea**; `'proyectos'` en todo lo que existe hoy); para un libro de cronograma, `FileInfo` con `projectCount: 0` e `idRange: null`, sin entrada en problemas ni avisos.

**T359 — Interfaces**
- Consumes: `LoadResult.files: FileInfo[]` con `FileInfo.kind` (T355) y el modelo de `DataTabModel.ts`.
- Produces: fila de Datos con Formato «Libro de cronograma (.xlsx)», la frase «Libro de cronograma: no se muestra en el Tablero.» debajo del nombre, y Proyectos y Rango «—»; el contador de Datos solo cuenta `kind = 'proyectos'`.

**T356 — Interfaces**
- Consumes: `digest(s): ScheduleDigest` (T312); `PublishedCopy` v2 (T325).
- Produces: `ProjectContent.scheduleDigest: ScheduleDigest | null`. (`FileInfo.kind` no es de esta tarea: lo produce T355.)

**T357 — Interfaces**
- Consumes: `resolve(d, ref, cutoff): Vigentes` (T312); `ProjectContent.scheduleDigest` (T356).
- Produces: `resolveVigentes(projects: PortfolioProject[], cutoff: IsoDay): PortfolioProject[]` (reemplaza `milestones` y `general.scheduleProgressPct` por los vigentes; añade `vigentesSource`); los demás agregados sin cambio de firma.

### Bloque G — e2e y cierre

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T360 |  | `e2e/cronograma.e2e.ts` con Electron real: crear tareas, ver Resumen, fijar línea base, importar un libro 25 sintético con vista previa y deshacer (y ver el Tablero restaurado), generar el PDF de cada vista (página horizontal), cierre forzado con una tarea a medio capturar y reapertura, detector de red, anchos 375/768/1440 sin desborde | `npm run e2e -- e2e/cronograma.e2e.ts` verde: CR-27 (PDF con ancho > alto), CR-34, CR-48 (se recupera todo menos el último campo), CR-50 (0 intentos de red del principal y 0 peticiones fuera de `file:`/`data:`/`blob:`) | T339, T354, T359, T350 | CR-27, CR-34, CR-48, CR-50 | 1 |
| T361 | [P] | Fusionar los cambios aprobados en `pmo/formato-excel-pulse.md`, `pmo/formato-lectura-portafolio.md` e `pmo/importacion-excel.md`, cada uno con su revisión | `grep -n "pmo-cronograma" 02-DOCS/wiki/pmo/formato-excel-pulse.md 02-DOCS/wiki/pmo/formato-lectura-portafolio.md 02-DOCS/wiki/pmo/importacion-excel.md` da la línea de revisión en las tres; las secciones de la página de cambios §1, §4.2 y §5 están reflejadas | T352, T355, T353 | CR-29, CR-31, CR-45 | 0 |
| T362 |  | Capturas fechadas contra el boceto y recorrido solo con teclado de cada pantalla nueva | capturas en `02-DOCS/wiki/sdd/progress/img/pmo-cronograma-pantallas/` (fecha en el nombre) por pantalla y ancho; `progress/pmo-cronograma.md` lista las diferencias con el boceto (o «ninguna») y el recorrido con teclado | T360 | CR-49 | 1 |
| T363 |  | **Prueba manual del responsable** (antes de instalar en los 7, §4.7): base real con hitos capturados migra, libro 25 real se importa, PDF, sin internet | `02-DOCS/wiki/sdd/progress/pmo-cronograma-prueba-manual.md` con pasos, fecha y veredicto «pasa» del responsable; respuestas a P-1..P-9 que el libro real resolvió | T360 | CR-18, CR-35, CR-37, CR-50 | 0 |
| T364 |  | **Cierre (`verify`):** todos los done-checks, gates completos, matriz CR-01 a CR-50 con su prueba y salida, cobertura ≥ 80 % en `schedule/`, `schedule-import/`, migración, publicación y exportación, fixtures de todas las versiones leídos, plan de vuelta atrás comprobado, `npm audit` sin altas | `npx prettier --check src e2e && npx eslint src e2e --max-warnings 0 && npx tsc --noEmit -p . && npx vitest run --coverage && npm run e2e && npm run perf` verdes; `02-DOCS/wiki/sdd/progress/pmo-cronograma.md` con veredicto fechado y la matriz CR-01..CR-50 completa | T358, T361, T362, T363, T365 | CR-01 a CR-50 | 0 |
| T365 |  | Arranque con migración y respaldo (constitución 21; L-5 del análisis): ampliar `e2e/arranque.e2e.ts` con un perfil que trae la base de `fixtures/base-v2/pulse.db` | `npm run e2e -- e2e/arranque.e2e.ts` verde, rojo primero (la prueba nueva falla sin T318/T319 porque no aparece el respaldo): con la base v2, `startupMs` ≤ 5 000 ms hasta la primera pantalla, la base queda en v3 y existe un `pulse.antes-v3-*.db` junto a ella; un segundo arranque (ya v3) no crea otro respaldo y también da ≤ 5 000 ms; cifras en `progress/pmo-cronograma.md` | T319 | CR-18 | 1 |

### Cobertura (criterio → tareas)

| CR | Tareas |
| --- | --- |
| CR-01, CR-02, CR-03, CR-04, CR-05 | T310, T311 |
| CR-06 | T310, T311, T332 |
| CR-07, CR-08 | T309, T310, T311 |
| CR-09 | T309, T310, T311, T334 |
| CR-10 | T310, T311, T334 |
| CR-11 | T310, T311, T330, T334 |
| CR-12 | T310, T311, T324, T334 |
| CR-13 | T301, T312, T323, T324, T330, T338 |
| CR-14 | T307, T312, T356, T357 |
| CR-15 | T312, T324, T357 |
| CR-16 | T301, T307, T324, T356, T357 |
| CR-17 | T301, T312, T323, T324, T330, T338 |
| CR-18 | T317, T318, T319, T363, T365 |
| CR-19 | T323, T324, T333, T338, T345, T354 |
| CR-20 | T314, T336 |
| CR-21, CR-22 | T313, T322, T333 |
| CR-23 | T311, T315, T335 |
| CR-24 | T314, T333 |
| CR-25 | T311, T333 |
| CR-26 | T315, T330, T335 |
| CR-27 | T328, T329, T330, T337, T360 |
| CR-28 | T304, T305, T320, T321, T325, T327 |
| CR-29 | T301, T352, T361 |
| CR-30 | T328, T349, T350, T351 |
| CR-31 | T301, T303, T320, T353, T361 |
| CR-32 | T328, T330, T347, T354 |
| CR-33 | T345, T346, T347 |
| CR-34 | T321, T328, T340, T348, T354, T360 |
| CR-35 | T308, T328, T341, T342, T343, T344, T348, T363 |
| CR-36 | T344, T345, T346, T348 |
| CR-37 | T306, T341, T342, T343, T344, T345, T346, T363 |
| CR-38, CR-39 | T341, T344, T345, T346 |
| CR-40 | T302, T328, T344, T345, T346, T347, T354 |
| CR-41 | T341, T342, T343 |
| CR-42 | T345, T346, T347, T351 |
| CR-43 | T321, T347 |
| CR-44 | T302, T347 |
| CR-45 | T301, T330, T355, T359, T361 |
| CR-46 | T316, T326, T358 |
| CR-47 | T301, T303, T304, T305, T325, T327, T352, T356 |
| CR-48 | T328, T332, T360 |
| CR-49 | T330, T331, T339, T354, T362 |
| CR-50 | T360, T363 |

Toda tarea cita al menos un CR y todo CR tiene al menos una tarea. T301 traza a los CR que enmiendan las specs
cerradas; T364 traza a todos. Ninguna tarea toca Transferencia y Cierre, permisos, Tutorial, arrastre en el Gantt,
cascada de fechas ni varias líneas base (fuera de alcance).

**Orden y paralelismo.** Arrancan a la vez (archivos disjuntos): T301, T302, T303, T304, T306, T309 y T330. T305 va tras
T303 no por archivo sino para no mezclar dos cambios del cargador en una revisión; T307 tras T305 (los dos tocan
`api.ts`); T308 tras T303 (mismo archivo). En B1, T313 y T314 son `[P]` entre sí (archivos propios) tras T309; T315
tras T311. B2 es serie (T317 → T318 → T319). En C todo es serie: comparten `model.ts`, `repository.ts`, `service.ts`,
`published-copy.ts` o `api.ts`. Tras C: D (T332 en adelante), E1 (T340 en adelante) y F (T355 en adelante) corren en
paralelo entre bloques; dentro de cada bloque, `[P]` solo donde la fila lo marca. **Serie obligada sobre `api.ts`:**
T305 → T307 → T319 → T327 → T328 → T329 → T348 → T350 (cada una espera a la anterior aunque estén en bloques distintos). El número de la tarea no fija el orden: manda *Depends-on* (T353 espera a T355). T334, T335 y T336 crean componentes propios y no tocan `ScheduleTab.tsx`; los monta T337, que depende de los
cuatro de la Tabla y las vistas. G2 (T331) bloquea T332,
T338, T354 y T359.

## Review Workload Forecast

| Dimension | Forecast | Why |
| --- | --- | --- |
| Estimated changed lines | 8.000 – 11.000 (≈ 55 % pruebas): A ≈ 600, B1 ≈ 1.800, B2 ≈ 500, C ≈ 2.000, G2 ≈ 0 de código, D ≈ 1.900, E1 ≈ 2.400, E2 ≈ 450, F ≈ 800, G ≈ 550 | dominio puro con propiedades, migración con volcados, octava sección en repositorio/servicio/copia, lector y plan de un libro no confiable, dos exportadores, ocho componentes de interfaz y e2e |
| Files / areas | ≈ 80 archivos nuevos o tocados: `schedule/` (≈ 14), `schedule-import/` (≈ 12), `main/` (≈ 12), `portfolio/` (≈ 10), `import/` (≈ 8), `export/` (≈ 5), `ui/schedule/` (≈ 14) y `ui/` existentes (≈ 6), seis sitios de IPC, `shared/` (≈ 4), `e2e/` (≈ 4), `fixtures/` (4 ejemplos nuevos), 7 páginas y specs de `02-DOCS` | ver §2 y §3.7 |
| Risk | máximo tier 2: **4 tareas** (T318 y T340 por `rsc`; T319 y T343 elevadas por indicación del responsable, D-7 y D-9), cada una con 3 revisores y aprobación humana; 6 en tier 0 (T301, T302, T331, T361, T363, T364: solo `02-DOCS`); las otras 55 en tier 1 (T365 incluida: `rsc` da 1) | migración de la base, ranura y token, lectura de bytes no confiables |
| Suggested delivery | `ask-on-risk`, por bloques sobre la rama de trabajo, sin push: (A) T301–T308 · (B1) T309–T316 · (B2) T317–T319 · (C) T320–T329 · (G2) T330–T331 · (D) T332–T339 · (E1) T340–T353 · (E2) T354 · (F) T355–T359 · (G) T360–T365; el responsable aprueba cada bloque antes de su commit y cada tarea tier 2 aparte | supera con mucho `review_budget` (400 líneas, 12 archivos) de `config.yaml` |

## Revisiones

- 2026-12-07 — Borrador §0–§7 a partir de la spec aprobada y de las tres páginas G1.
- 2026-12-07 — **Aprobado por el responsable** el diseño §0–§7 y D-1 a D-12 tal cual (D-10: `DraftPending` y
  `ConfirmationRequired` definitivos). La fase `tasks` añade *Tasks* (T301 a T364), la cobertura CR-01 a CR-50 y el
  Review Workload Forecast.
- 2026-12-07 — Correcciones pedidas por el responsable tras `analyze` (solo plan y tareas): M-1 (done-check de T308 y
  `findSheet` se extrae), M-3 (*Interfaces* en T338, T352, T354, T355 y T359; `FileInfo.kind` lo crea T355), L-1 (§6:
  65 tareas), L-2 (§7 redactado como decisiones aprobadas), L-5 (tarea nueva T365: arranque ≤ 5 s con migración y
  respaldo). M-2 queda abierto como R12, a decidir antes del bloque F con el libro 25 real (P-1).
