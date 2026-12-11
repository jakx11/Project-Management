---
type: progress
title: Progreso de implementación — pmo-proyecto
description: Registro append-only de cada tarea de implement (rojo/verde, riesgo, revisión, controles). Fuente de verdad para retomar.
tags: [sdd, implement, pmo]
timestamp: 2026-12-04T13:30:00Z
topic: sdd
slug: pmo-proyecto
---

# Progreso — `pmo-proyecto`

> Append-only. Una tarea con `status: complete` no se vuelve a hacer. Plan: [plan](../plans/pmo-proyecto.md).
> Entrega: 6 bloques de commits; bloque 1 = T001-T003. Modelo: Opus 5.5 en todo (pedido del responsable).

## Decision queue

- **review-after** (T006, 2026-12-04) — Un «Veto» registrado sigue bloqueando un PC aunque ese PC ya no lleve conformidad Ciber/OT (por ejemplo, si después se baja el ancla). El spec dice «tiene conformidad Ciber/OT Veto», sin más. *Recomendación:* dejarlo así; la persona cambia la conformidad a mano si el veto ya no vale. No bloquea.
- **review-after** (T005 → T014, 2026-12-04) — `levelChangeNotice` dice siempre «por cambio de parámetros». T014 debe llamarla **solo** cuando los parámetros del equipo difieren de `paramsUsed`; su prueba CA-27 tiene que cubrir que una edición normal no produce aviso. No bloquea.
- **review-after** (T010 → T019, 2026-12-04) — `migrate` trata un archivo SQLite sin `schema_version` como base vacía y le agrega las tablas PMO. T019 debe abrir **solo** `pulse.db` en la carpeta de datos de la app, nunca una ruta elegida por la persona; y mostrar `message` (español), nunca `detail` (texto técnico del motor). No bloquea.
- **review-after** (T013 → T018, 2026-12-04) — `reassignId` deja reasignar cualquier proyecto local cuyo ID esté en un choque, aunque la copia en choque no sea de la persona. *Recomendación:* T018 solo ofrece reasignar si una de las copias en choque es de la persona (`authors` incluye al usuario de la sesión) o si su proyecto aún no está publicado; al reasignar, borra su copia vieja y publica la nueva. No bloquea.
- **review-after** (T015 → T018, 2026-12-04) — El esquema v1 exige nombre no vacío; el repositorio no. T018 debe rechazar un nombre vacío al validar, o el proyecto quedaría «Pendiente de publicar» para siempre. Y un fallo de esquema se ve igual que una carpeta desconectada: T018/T019 deben distinguir el motivo si la interfaz lo necesita. No bloquea.

- **review-after** (T019 → T026, 2026-12-04) — Con la base dañada (`MigrationFailed`), `recovery.*` responde `DatabaseUnavailable`: recuperar necesita una base nueva y la carpeta del equipo, que hoy se guarda dentro de la base. *Recomendación:* en T026, «Recuperar mis proyectos» aparta `pulse.db` (renombrada con fecha, sin borrarla), crea una nueva, pide la carpeta y recupera. No bloquea el bloque 4.
- **review-after** (T019, 2026-12-04) — El spec deja elegir una subcarpeta propia, pero §3.2 no tiene operación para guardarla; hoy se lee de la preferencia `subfolder` (vacía → raíz de la carpeta del equipo). *Recomendación:* agregar `setup.setSubfolder(nombre)` cuando se haga la pantalla de primera vez (T021). No bloquea.
- **review-after** (T017, 2026-12-04) — Tras cambiar los parámetros del equipo y antes del siguiente guardado, la pantalla muestra el nivel con los parámetros nuevos (y el aviso de CA-27), mientras el Excel muestra el de la instantánea, igual que la copia publicada (CA-33). *Recomendación:* dejarlo así; la hoja Parámetros dice con qué valores se calculó. No bloquea.

- **review-after** (T017, CA-33, 2026-12-04) — El registro de revisiones marca objeciones distintas a CA-33 en 3 rondas. Todas eran sobre **de dónde salen** los parámetros de la hoja y su etiqueta, no sobre si se puede cumplir. Quedó así: valores = instantánea del proyecto (igual a `paramsUsed`); etiqueta «Origen» deducida de esos valores (iguales al Anexo A → «por defecto (Anexo A)», si no → «equipo»), porque la instantánea no guarda el origen. *Recomendación:* aceptarlo; si el equipo fija valores idénticos al Anexo A, la etiqueta dice «por defecto» con los mismos números. No bloquea.
- **review-after** (T020 → T022, 2026-12-04) — El boceto de «Mis proyectos» muestra el motivo de la salud bajo cada píldora; `projects.list` hoy devuelve solo el estado. *Recomendación:* sumar la señal que causa la salud (nombre y texto corto) al resumen en T022. No bloquea.
- **review-after** (T020 → T025, 2026-12-04) — El boceto de Parámetros muestra «Versión 3 · guardada por … el …». *Recomendación:* en T025, mostrarlo solo si el archivo de parámetros guarda versión, autor y fecha; si no, quitar la línea. No bloquea.
- **review-after** (T020 → T021, 2026-12-04) — La primera vez tiene un paso 2 «Tu subcarpeta»: confirma la nota de T019 sobre `setup.setSubfolder`. No bloquea.

## T001 — 2026-12-04

- status: complete
- red: `npx vitest run` → 1 failed: `expected '' to be 'PULSE PMO'` (stub `APP_NAME = ''`; falla la aserción, no el import)
- green: misma prueba pasa; `npm test -- --coverage` 1/1, líneas 100 %
- base: plantilla oficial `create-electron-app --template vite --typescript` (Forge 8, Vite 8, Electron 45.6.1); oxlint/oxfmt → ESLint + Prettier (§0); solo instalador Squirrel de Windows; versiones fijadas exactas; `.gitattributes` con LF
- files: package.json, package-lock.json, forge.config.mts, vite.*.config.mts, vitest.config.mts, tsconfig.json, eslint.config.mjs, .prettierrc.json, .prettierignore, .gitattributes, .gitignore, index.html, src/main/main.ts, src/preload/preload.ts, src/renderer/main.tsx, src/shared/app-info(.test).ts, src/modules/pmo/.gitkeep, decisions.md
- risk: tier 1 (default, docs) — 1 revisor
- review: 3 reportados → 3 únicos → 3 corregidos en la ronda 1 (falta dependencia en decisions.md; umbral de cobertura 80 % no aplicado; `@electron-forge/shared-types` sin declarar). Los 3 se comprobaron leyendo los archivos; no hizo falta re-revisión porque las correcciones se verifican con los mismos comandos.
- controls: tests ✅ build (typecheck) ✅ security (`npm audit --omit=dev` 0) ✅ traceability ✅ (const. 1-2, 5-7, 18). `npm run build` (empaquetar) **no corrido** aquí: lo cubre T002 con `npm run make`.
- decision: `tar` alta solo en desarrollo, aceptada (decisions.md 2026-12-04 — Dependencias del esqueleto)

## T002 — 2026-12-04

- status: complete (tier 2 aprobado por el responsable: «Apruebo T002»)
- spike: `node:sqlite` funciona en Electron 45.6.1 (Node 24.23.0) sin módulo nativo → plan B elegido; `better-sqlite3` no se instaló (decisions.md, «Driver SQLite»)
- red: `npx vitest run src/shared/db` → 2 failed (`Error: no implementado`, stub); ronda 1: 2 failed en `selfCheckFile` (stub devolvía `{ ok: false }`)
- green: 6/6 pruebas; `connection.ts` 100 % líneas
- installer: `npm run make` → `out/make/squirrel.windows/x64/PULSE PMO-0.1.0 Setup.exe`; instalado con `--silent` (por usuario, sin administrador); `PULSE PMO.exe --self-check` → salida 0, `self-check.json`: `ok: true`, `readAfterReopen` = `written` (2026-12-04T19:31:08.608Z), Electron 45.6.1, `userData` en `%LOCALAPPDATA%\PULSE PMO`
- files: src/shared/db/connection(.test).ts, src/main/main.ts, forge.config.mts (`tmpdir: false`), package.json (`allowScripts`), decisions.md
- risk: tier 2 (default, docs, migrations) — 3 refutadores
- review: 5 reportados → 5 únicos (2 nit, 3 question; 0 blocker, 0 should-fix) → los 5 corregidos en la ronda 1: base fuera de Roaming; self-check en su propio archivo; cierre-reapertura dentro de Electron; salida garantizada si falla el reporte; prueba que mata el mutante `ORDER BY ASC`
- controls: tests ✅ build (`npm run make`) ✅ security (`npm audit --omit=dev` 0) ✅ traceability ✅ (CA-01, CA-19 persistencia; const. 3a, 4a, 18)
- nota: la primera instalación de prueba dejó `%APPDATA%\PULSE PMO\pulse.db` (con la tabla `app_health`), que ya no se usa; se puede borrar a mano

## T003 — 2026-12-04

- status: complete (tier 1, sin aprobación humana requerida; commit pedido por el responsable: «Sí, haz el commit»)
- red: `npx vitest run src/main` → 5 failed, 1 passed (stubs vacíos; falla la aserción, no el import)
- green: 14/14 pruebas; `security.ts` 100 % líneas
- empaquetado: `npm run package` → el `index.html` lleva la CSP como primer hijo del `<head>`; fuentes `.woff2` copiadas como archivos (no `data:`). App empaquetada inspeccionada por DevTools: carga «IBM Plex Sans», CSP presente, sin errores de consola, `typeof require`/`process` = `undefined`
- files: src/main/security(.test).ts, src/main/main.ts, src/renderer/fonts.ts, src/renderer/base.css, src/renderer/main.tsx, vite.renderer.config.mts, package.json, package-lock.json, decisions.md
- risk: tier 1 (default) — 1 revisor
- review: 2 reportados → 2 únicos (2 nit, 0 blocker, 0 should-fix). Corregido: `injectCspMeta` acepta `<head>` con atributos y falla el build si no hay `<head>` (+2 pruebas). Aceptado: el cableado de `will-navigate` y `setWindowOpenHandler` en `main.ts` no tiene prueba de unidad (necesita Electron real); lo cubrirá la prueba de punta a punta. Nota para T019: el preload con `sandbox: true` no puede importar módulos `node:`.
- controls: tests ✅ build (`npm run package`) ✅ security (`npm audit --omit=dev` 0) ✅ traceability ✅ (CA-31; const. 16-18)

## Bloque 2 (T004-T009) — 2026-12-04

Dominio PULSE puro en `src/modules/pmo/domain/` (`types.ts` y `format.ts` comunes). T009 se hizo antes que T006 porque T006 usa `isMonetaryBenefit`.
Riesgo de todo el bloque: tier 1 (default) con `rsc risk --base 5c58d57`. Revisión: 1 revisor con contexto limpio para las 6 tareas (funciones puras de la misma carpeta, sin contratos cruzados con otras capas), con hallazgos registrados por tarea en el ledger.
Controles del bloque: tests ✅ (76/76; dominio 100 % líneas) · build (typecheck + lint) ✅ · security: sin dependencias nuevas ✅ · traceability ✅ (cada prueba lleva su `CA-xx` o `regla:`).

### T004 — classify
- status: complete
- red: `npx vitest run src/modules/pmo/domain -t "CA-0[2-5]|CA-22"` → 16 failed (`Error: no implementado`)
- green: 16/16; los 4 casos del Anexo B dan 1,00 · 2,71 · 3,37 · 4,50 con sus niveles
- files: classify(.test).ts, types.ts, format.ts
- review: 1 question (duración puntuada con meses redondeados o sin redondear, sin prueba que lo fije) → resuelta con la prueba de 61 días (2,03 → 2,0 → puntaje 1), según el spec «a un decimal»

### T005 — levelChangeNotice
- status: complete
- red: `-t "CA-27"` → 4 failed (`expected 'no implementado'`)
- green: 4/4; 3,70 Estándar → 3,80 Estratégico con el aviso exacto
- files: level-change(.test).ts
- review: 1 question (el aviso siempre dice «por cambio de parámetros») → aceptada; queda en la Decision queue para T014

### T006 — controlPoints y nextControlPoint
- status: complete
- red: `-t "CA-0[678]|CA-14|CA-21|CA-29|regla:"` → 15 failed (stub vacío)
- green: 16/16; `regla:` presentes: Anexo C por nivel; ancla 5 → Comité en PC3/PC5; veto bloquea el próximo PC
- files: control-points(.test).ts
- review: 1 nit (la guarda que evita duplicar el Comité en Estratégico no tenía prueba) → corregido con prueba; 1 question (veto viejo) → Decision queue

### T007 — riskLevel
- status: complete
- red: `-t "CA-09|CA-10"` → 6 failed; se quitó una prueba mal planteada (el 7 no sale de ningún par 1-5)
- green: 5/5
- files: risk(.test).ts
- review: 0 hallazgos

### T008 — health
- status: complete
- red: `-t "CA-09|CA-1[123]|CA-23|regla:"` → 13 failed
- green: 13/13; `regla:` presentes: riesgo Medio → Atención; «Pendiente» en Despliegue/Cierre/Realización de Beneficios → Atención
- nota: la brecha de presupuesto se redondea a 6 decimales (0,42 × 100 = 42,00000000000001 rompía el corte de 12)
- files: health(.test).ts
- review: 0 hallazgos

### T009 — benefitProgress e isMonetaryBenefit
- status: complete
- red: `-t "CA-15|regla:"` → 5 failed
- green: 5/5; `regla:` meta = línea base → vacío
- files: benefits(.test).ts
- review: 0 hallazgos

## T010 — 2026-12-04

- status: complete (tier 2 aprobado por el responsable: «Apruebo T010»)
- red: `npx vitest run src/shared/db -t "CA-19|migración falla"` → 7 failed (stub: `currentVersion` −1, `migrate` siempre falla); la prueba «lista mal numerada» pasaba ya con el stub (lo respaldan las demás)
- green: 14/14 en `src/shared/db` con `-t "CA-19|CA-26|migración falla"`; salida `--reporter=verbose` muestra las 7 pruebas «migración falla»; total 87/87; `migrations.ts` 94 % líneas
- files: src/shared/db/migrations(.test).ts, src/modules/pmo/main/schema.ts
- esquema v1: 10 tablas (`STRICT`), ID `P-###` por CHECK, calificaciones 1-5, PC 1-7, claves foráneas con cascada al borrar y al cambiar el ID
- risk: tier 2 (default, migrations) — panel de 3 refutadores (correctness, security, tests), `ledger panel` registrado
- review: 7 reportados → 6 únicos (2 should-fix, 2 nit, 2 question; 0 blocker). Verificados por reproducción (prueba roja antes del arreglo):
  - should-fix: sin `ON UPDATE CASCADE`, reasignar el ID (CA-26, T013) daba `FOREIGN KEY constraint failed` → corregido + prueba CA-26
  - should-fix: el camino «BEGIN falla porque otra conexión tiene la base» no tenía prueba → prueba nueva (devuelve `MigrationFailed`, no lanza)
  - nit: una versión guardada −1 devolvía `ok: true` desde −1 → ahora se valida (entero ≥ 0) + prueba
  - nit: `ROLLBACK` sin protección en el catch → protegido; su error va a `detail`
  - question: el mensaje mezclaba inglés del motor → `message` solo en español; el texto técnico va en `detail`
  - question: archivo ajeno sin versión = base vacía → aceptado; Decision queue para T019
  - nit no corregido: la rama «no se pudo leer la versión» no tiene prueba (no se alcanza por la vía pública: `openDatabase` falla antes)
- controls: tests ✅ build (typecheck + lint) ✅ security (sin dependencias nuevas; SQL sin datos no confiables) ✅ traceability ✅ (CA-19, CA-26, spec *Errores*, const. 8a)

## T011 — 2026-12-04

- status: complete (aprobado por el responsable: «Apruebo T011»)
- red: `npx vitest run src/shared/db src/modules/pmo/main -t "CA-01|CA-16"` → 12 failed (`Error: no implementado`)
- green: 15/15 pruebas de T011 (CA-01 y CA-16); total 102/102; `repository.ts` 100 % líneas
- files: src/modules/pmo/model.ts (tipos de los datos capturados), src/modules/pmo/main/repository(.test).ts
- risk: el plan preveía tier 2; `rsc risk --base 4aeae88` sobre el diff real da **tier 1** (default, sin migraciones), y ese manda → 1 revisor. Se mantiene la aprobación humana que pide el plan.
- review: 3 reportados → 3 únicos (1 should-fix, 1 question, 1 nit; 0 blocker), los 3 corregidos en la ronda 1:
  - should-fix: ninguna prueba demostraba que el borrador se borra en la misma transacción → prueba con un trigger que hace fallar el borrado: la sección no cambia, `updatedAt` tampoco, el borrador sigue
  - question: un JSON dañado (borrador o instantánea) hacía fallar `get`/`list` → se lee como vacío, con prueba; documentado qué se pierde
  - nit: `list()` dependía de `this` → función local, con prueba de métodos sueltos
- controls: tests ✅ build (typecheck + lint) ✅ security (sin dependencias nuevas; nombres de tabla y columna solo de constantes, valores siempre enlazados) ✅ traceability ✅ (CA-01, CA-16, const. 20)

## Bloque 4 (T030, T012-T019) — 2026-12-04

### T030 — página del formato del Excel

- status: complete — aprobada por el responsable el 2026-12-04 («Apruebo T030»); `02-DOCS/wiki/pmo/formato-excel-pulse.md`, enlazada en `index.md`.
- risk: tier 0 (docs)

### T012 — lector de la carpeta del equipo

- red: `npx vitest run src/shared/team-folder` → `Cannot find module './read'`
- green: 18/18 (JSON inválido, otro módulo, sin meta, versión desconocida, esquema, nombre ≠ ID, no descargado, sin permiso, > 5 MB, carpeta inexistente, orden, BOM, mayúsculas, enlaces, esquema que lanza)
- files: src/shared/team-folder/read(.test).ts — genérico; el esquema de cada versión lo da el módulo dueño
- risk: tier 1 → 1 revisor. review: 3 reportados (1 question, 2 nit; 0 blocker), los 3 corregidos con prueba: enlaces/junctions salen como problema (no se siguen); BOM; esquema que lanza → problema
- controls: tests ✅ build ✅ security (entrada no confiable validada, tope de tamaño, sin seguir enlaces) ✅ traceability ✅ (CA-26, R-2)

### T013 — IDs: propuesta, choques, reasignación

- red: `Cannot find module './ids'`
- green: `-t "CA-25|CA-26"` 16/16 (P-018 con P-003/P-017 en subcarpetas; P-001 en carpeta vacía)
- files: src/modules/pmo/main/ids(.test).ts; `repo.renameId` en repository.ts (cascada + borradores + «Pendiente de publicar»)
- risk: tier 1 → 1 revisor. review: 2 question (0 blocker): borrador huérfano bajo el ID nuevo hacía lanzar `renameId` → corregido con prueba; la otra va a la Decision queue (T018)
- controls: tests ✅ build ✅ security ✅ traceability ✅ (CA-25, CA-26)

### T014 — parámetros del equipo

- red: `Cannot find module './params'`
- green: `-t "CA-27|CA-28"` 22/22 (Anexo A por defecto con aviso, 6 archivos inválidos, guardado atómico, `WeightsNot100`/`OutOfRange`, CA-27 de punta a punta con la base)
- files: src/modules/pmo/main/params(.test).ts — `levelNoticeFor` llama a `levelChangeNotice` solo si los parámetros difieren (honra la nota T005→T014)
- risk: tier 1 → 1 revisor. review: 0 hallazgos
- controls: tests ✅ build ✅ security ✅ traceability ✅ (CA-27, CA-28)

### T015 — publicador v1 y cola «Pendiente de publicar»

- red: `Cannot find module './publisher'`; luego CA-19 rojo hasta escribir el fixture
- green: `-t "CA-01|CA-17|CA-19"` 22/22 (carpeta que desaparece y vuelve; subcarpeta que se sale → pendiente; copia inválida no se publica)
- files: src/modules/pmo/main/published-copy.ts (esquema v1 zod), publisher(.test).ts, fixtures/copia-publicada-v1/ana/pmo-proyecto/P-001.json
- decisión: el publicador nunca crea la carpeta del equipo (OneDrive desmontado no se reemplaza por una carpeta vacía)
- risk: tier 1 → 1 revisor. review: 1 nit + 1 question (0 blocker) → Decision queue (T018)
- controls: tests ✅ build ✅ security (subcarpeta no puede salir de la carpeta del equipo; escritura atómica) ✅ traceability ✅ (CA-01, CA-17, CA-19)

### T016 — recuperación

- red: `Cannot find module './recovery'`
- green: `-t "CA-18"` 10/10 + 2 pruebas de la ronda 1
- files: src/modules/pmo/main/recovery(.test).ts; `repo.restore` (una transacción, reemplazo completo)
- risk: tier 1 → 1 revisor. review: 1 should-fix confirmado por prueba roja: una copia con PC repetido pasaba el esquema y hacía lanzar `apply` a mitad → el esquema rechaza `n` repetido y `apply` sigue con los demás si uno falla
- controls: tests ✅ build ✅ security ✅ traceability ✅ (CA-18, CA-19)

### T030 — aprobación

- El responsable aprobó la página del formato Excel («Apruebo T030»). Entrada en `decisions.md`; la página ya no lleva `status: borrador`.

### T017 — exportador Excel

- red: `Cannot find module './format'` (y luego 2 fallos útiles: puntaje 3,29 por una copia de ejemplo que no seguía el Anexo B; falta del Excel de ejemplo)
- green: `-t "CA-19|CA-32|CA-33"` verde; 29 pruebas en `src/modules/pmo/export`
- files: src/modules/pmo/export/{format,sheets,xlsx}(.test).ts; `fixtures/excel-exportado-v1/P-001.xlsx` (generado por el exportador); copia de ejemplo alineada con el caso SCADA del Anexo B (factores, anclas, salud «Crítico», próximo PC4)
- firma: `exportProjectToXlsx(project, { currentParams, paramsSource, author, generatedAt }, destPath) -> Promise<Ok<ruta> | Err(CannotWrite)>`. Lo calculado sale del dominio con la instantánea del proyecto (`paramsSnapshot`), igual a `paramsUsed` de su copia (CA-33); `currentParams` solo si nunca se calculó.
- dependencia: `exceljs` 4.4.0 (decisión en `decisions.md`); `npm audit --omit=dev` 0 altas, 0 críticas, 7 moderadas no alcanzables
- risk: tier 1 → 1 revisor por ronda. Ronda 1: 1 pregunta (usar la instantánea) + 5 nits, todos corregidos con prueba. Ronda 2: 1 should-fix (la etiqueta de origen salía del contexto, no de la instantánea) + 1 nit (deriva sin formatos), corregidos con prueba roja.
- controls: tests ✅ build ✅ security ✅ (dependencia auditada) traceability ✅

### T018 — servicio de proyectos

- red: 2 pruebas rojas de la ronda 1 (reasignar con borrado fallido; `buildCopy` que lanza)
- green: `-t "CA-01|rechazo:"` verde; 4 `rechazo:` sin escritura (base, borradores, copia y archivos iguales)
- files: src/modules/pmo/main/{compute,validation,service}(.test).ts; `ids.isAvailable`; `publisher.unpublish`
- notas de la cola honradas: nombre vacío rechazado (T015→T018); reasignar solo si el choque incluye una copia propia o el proyecto no se publicó, borrando la copia vieja (T013→T018)
- risk: tier 1. Ronda 1: 1 should-fix (borrado de la copia vieja sin comprobar → ahora se deshace el cambio de ID y se devuelve `CannotWrite`) + 1 pregunta (marcar «Pendiente» antes de publicar → hecho) + 1 nit (borradores de la sección rechazada → probado)
- controls: tests ✅ build ✅ security ✅ traceability ✅

### T019 — `window.pulse` por IPC

- red: no se registró una corrida en rojo antes de escribir `api.ts` (las pruebas y el código se escribieron en el mismo paso). La prueba de migración rota sí falló primero (caía sobre una base ya migrada) y se corrigió.
- green: `npx vitest run src/main src/preload` verde: las 18 operaciones rechazan argumentos inválidos con `InvalidArgs` en español; con una actualización de la base forzada a fallar, `getState` da `MigrationFailed` con el `message` en español
- files: src/shared/ipc/channels.ts; src/preload/{api,preload}.ts; src/main/{api,main,security}.ts; solo la página de la ventana puede llamar (`isTrustedSender`); reintento de publicación al enfocar y cada 60 s
- nota T010→T019 honrada: solo se abre `<datos de la app>/pulse.db`; se muestra `message`, nunca `detail`
- risk: tier 1, revisado con la lente de seguridad (es la frontera interfaz ↔ disco). Ronda 1: 0 bloqueos; 5 nits + 1 pregunta. Corregidos con prueba: `getState` y el reintento nunca lanzan; borrador > 256 KB → `DraftTooLarge`. Corregido sin prueba automática: el ancla de confianza es la URL que la ventana cargó primero (no `getURL()` de cada momento); el cableado de `main.ts` depende de Electron y se comprueba en e2e (T027). Pregunta abierta para T026: `teamFolder.problems` entrega rutas absolutas (sirven para abrir el archivo en el Explorador).
- controls: tests ✅ build ✅ security ✅ (revisión de seguridad) traceability ✅

## Bloque 5 (T020) — 2026-12-04

### T020 — bocetos de las demás pantallas

- files: 02-DOCS/wiki/design/bocetos/{mis-proyectos,primera-vez,captura,parametros,recuperar}.html, _pulse.css, _shell.js; DESIGN.md (componentes nuevos)
- done-check: `lint.mjs --app` 0 FAIL; `inspect.mjs --app` 0 FAIL a 1440/768/375 en los dos modos; capturas a 375 px revisadas con las 6 preguntas por un revisor sin contexto («fix», 5 defectos corregidos y reinspeccionados); aprobación del responsable en `decisions.md`
- risk: tier 1 (solo documentación de diseño); sin código de la app
- notas: tres huecos entre boceto y código van a la cola (T021, T022, T025); el bloque 6 corre en sesión nueva con Sonnet

## Bloque 6 (T021–T029) — 2026-12-04

Desviación declarada: las capturas de pantalla y la revisión de las 6 preguntas contra los bocetos se hacen en una sola pasada visual al final (Playwright con Electron, T027/T028), porque `playwright-core` aún no está instalado. Hasta entonces cada pantalla se comprueba con pruebas de componente (SCADA del boceto) y axe, sin evidencia visual.

### T021 — `setup.setSubfolder`

- red/green: `api.test.ts` (3 pruebas nuevas + fila de argumentos inválidos) y `subfolder.test.ts` (31 casos). Nota honesta: `subfolder.ts` se escribió junto con su prueba, no primero en rojo.
- files: src/shared/ipc/{channels,subfolder}(.test).ts; src/preload/api.ts; src/main/api.ts. 19 operaciones.
- validación compartida a ambos lados de la frontera: >80 caracteres, `\ / : * ? " < > |`, controles, espacios o punto al final, `..`, nombres reservados de Windows.
- risk: tier 1, 1 revisor; sus puntos should-fix corregidos.

### T022 — Mis proyectos y primera vez

- `projects.list` suma `healthCause`, `projectType`, `lastPublishedAt`. `teamFolder.problems` lleva `duplicateId` estructurado (ya no se lee el texto en español).
- files: src/renderer/{App,api,route,test-utils,main}.tsx|ts, ui/*, screens/FirstRun.tsx, css copiado de los bocetos; src/modules/pmo/ui/{ProjectsList,format}.
- done-check: pruebas de componente con axe en 0 violaciones.
- risk: tier 1; puntos del revisor corregidos (uno marcado falso, uno intencional).

### T023 — pantalla del proyecto con borradores por campo (CA-16, CA-20)

- red/green: `ProjectScreen.test.tsx`, 25 pruebas con los datos SCADA y axe; tras la revisión se añadieron 4 (reintento tras fallo, rechazo del IPC, edición durante el guardado, PC vencido). Suite completa: 412 verdes, lint y tsc limpios.
- files: src/modules/pmo/ui/{ProjectScreen,Summary,GeneralForm,useDraft,general-form,fields,format,sections,test-fixtures}.ts(x)
- risk: tier 1 → 1 revisor (correctness). Ronda 1: 2 must-fix (se perdía lo escrito durante el guardado; un borrador fallido no se reintentaba y un rechazo del IPC quedaba sin tratar) + 5 should-fix (carrera de `drafts.get`, cola de guardados y descarte, `todayIso` en UTC, «en -N días», errores pegados). Todos corregidos con prueba.
- abiertos, sin corregir (no bloquean): flush al cerrar la ventana (T027 lo comprueba en Electron), ida y vuelta con más de 2 decimales (el servicio solo recibe 2 en la captura), «1.500» leído como 1500 (decisión de formato es-ES, con pista en el campo), pestaña «Datos» sin `aria-current`, pruebas del temporizador de 400 ms con relojes falsos.
- sections.tsx es un stub hasta T024.

### T024 — secciones de captura (CA-02 a CA-16)

- red/green: con `sections.tsx` aún como stub, las 52 pruebas nuevas fallaron (52 de 52); luego pasaron. Mutación de control: cambiar `focus()` por `blur()` hizo fallar 8 pruebas de foco. Tras la revisión se añadieron 11 pruebas (`CaptureReview.test.tsx`), 9 rojas antes de corregir.
- files: src/modules/pmo/ui/{ClassificationForm,ControlPointsForm,MilestonesForm,RaidForm,TestsForm,BenefitsForm}.tsx, section-kit.tsx, row-editor.tsx, row-forms.ts, list-parts.tsx, capture.css, sections.tsx (despachador), fields.tsx; `scoreByRanges` exportada de domain/classify.ts (solo `export`).
- implementada por un agente `developer` por delegación; revisada y registrada aquí.
- risk: tier 1 → 1 revisor (correctness). Ronda 1: 2 must-fix (abrir otra fila pisaba el borrador pendiente; beneficios redondeados a 2 decimales al abrir y guardar) + 4 should-fix (borrador falso al abrir y cerrar, veto fantasma de un borrador viejo, foco tras guardado fallido, orden de «Nivel» en RAID) + nits (RAID en vivo con «Cerrado», vista previa de hitos y pruebas sin nombre). Todos corregidos con prueba.
- abiertos: S2, unicidad y obligatoriedad de los ID H-nn / R-nn / PR-nn (la spec no lo dice; el prefijo `PR` lo inventó la implementación); no hay «eliminar fila» (ni boceto ni spec); el cálculo en vivo usa `paramsSnapshot ?? ANNEX_A_PARAMS` porque `ProjectView` no trae los parámetros vigentes; el resultado de clasificación usa presupuesto y fechas guardados, no el borrador de Datos generales; no se pudo comprobar en un navegador real que el foco se pierda tras un guardado fallido (jsdom conserva el foco en un botón deshabilitado).

### T025 — pantalla de parámetros del equipo

- red/green: la primera corrida falló por falta del módulo; 16 pruebas en verde; mutación de control (forzar `weightsOk = true`) hizo fallar la prueba de pesos ≠ 100. Tras la revisión, 4 pruebas rojas (4 fallos / 16 pasadas) y luego 20 verdes.
- files: src/modules/pmo/ui/{ParamsScreen.tsx,params-form.ts,ParamsScreen.test.tsx}; rama `params` en src/renderer/App.tsx.
- decisión honrada: no se muestra «Versión 3 · guardada por…» (`TeamParamsRead` no trae versión ni autor); una prueba lo fija.
- risk: tier 1 → 1 revisor. Ronda 1: 4 should-fix (se perdía lo escrito durante el guardado; `numText` redondeaba a 2 decimales y inventaba cambios; tolerancia de pesos 1e-6 frente a 1e-9 del servicio; sin cambios no se podía fijar el juego por defecto) + nits. Corregidos con prueba.
- abiertos: la vista previa usa un SCADA fijo (`SCADA_SAMPLE`), no el primer proyecto de la lista; en la app real, `#/parametros` sin carpeta configurada abre la primera vez (el modo solo lectura aparece con carpeta configurada pero no disponible); el «antes» de la confirmación es lo leído al abrir la pantalla (último gana si dos personas guardan).

### T026 — recuperar, exportar y base con migración fallida (TIER 2)

- red/green: `recovery.rebuild` falló con `UnknownOperation` (7 pruebas rojas) y pasó al implementarlo; ExportButton 6/6 rojo antes de montarlo; RecoverScreen: prueba escrita antes que el componente, sin corrida roja previa (se declara). Corrección de la revisión en Opus: pruebas rojas por punto y 8 mutantes de `api.ts` muertos (el 9.º, orden inverso del deshacer, es equivalente).
- files: src/main/{api,api.test}.ts (`recovery.rebuild`, `archive()` todo-o-nada con deshacer, código `ArchiveFailed`), src/shared/db/connection.ts (cierra el manejador si el archivo no es una base; en Windows impedía apartarlo), src/shared/ipc/channels.ts (20 operaciones), src/preload/api.ts, src/renderer/{api,App,test-utils}, src/modules/pmo/ui/{RecoverScreen,ExportButton}(.test).tsx, ProjectScreen.tsx (botón Exportar).
- decisión de orden: se pide la carpeta antes de mover nada (la nota T019→T026 decía mover, crear y luego pedir); así cancelar no deja la base apartada.
- risk: tier 2 (clase `migrations`, por la cadena `CREATE TABLE` de connection.ts) → 3 revisores (correctness, seguridad, pruebas) con Opus. Ronda 1: 0 must-fix; should-fix: apartar `pulse.db` y `-wal`/`-shm` no era atómico (un WAL huérfano se perdía con la base nueva; comprobado con node:sqlite), ninguna prueba ejercitaba el traslado de `-wal`/`-shm`, una prueba de ExportButton no mataba su mutante; nits: colisión de nombre sin mirar `-wal`/`-shm`, carrera de dos `rebuild`, fecha en UTC, estado no recargado tras fallar, rama `catch` sin prueba, `RebuildFailed` dejaba bases vacías acumuladas. Corregidos con prueba. 
- ABIERTO PARA EL RESPONSABLE (no se decidió): (Q1) `MigrationFailed` incluye «base de una versión más nueva» y fallos pasajeros; ahí «Recuperar mis proyectos» apartaría una base sana y lo no publicado dejaría de verse en la app (quedaría solo en el archivo `.rota-…`); (S2) `rebuild` guarda solo `teamFolder`, no la subcarpeta de T021, y las publicaciones siguientes pueden duplicar IDs.
- **Requiere aprobación humana antes de commit** (tier 2).

### T027 — pruebas e2e con la app Electron real (CA-16, CA-30, CA-31 automática, const. 16 y 21)

- red/green: recorrido de seguridad en rojo al poner `sandbox: false`, verde al restaurarlo; en la corrección de la revisión se mataron con mutantes: `fetch` externo desde main al arrancar, un global extra en el preload, `launch` que falla (sin procesos huérfanos).
- `npm run e2e`: 5 archivos, 6 pruebas verdes (borrador tras cierre forzado, tema persistente, seguridad, sin red con detector en el proceso principal y prueba de control positiva, arranque). Arranque medido: 1,9 s con perfil nuevo y 1,9 s con un proyecto (límite 5 s), **sobre la app sin empaquetar**.
- files: e2e/{build,global-setup,harness}.ts, net-hook.cjs, 5 `*.e2e.ts`, capturas.shots.ts, shots.mjs; vitest.e2e.config.mts; src/main/{paths,paths.test}.ts; cambio en src/main/main.ts (`--user-data-dir` solo si es ruta absoluta y no cuelga de OneDrive/SharePoint); package.json (`e2e`, `e2e:shots`, `playwright-core` 1.65.2).
- risk: tier 1 → 1 revisor (pruebas como evidencia). Ronda 1: 6 should-fix + 1 nit (procesos y perfiles huérfanos al fallar, sin-red no veía el proceso principal ni los interruptores, no se probaba que `window.pulse` fuera lo único expuesto, arranque y fusibles sin empaquetar, `--user-data-dir` sin validar, un solo `h1` por ruta). Corregidos; el del paquete se documenta y se confirma a mano.
- no cubierto por e2e: fusibles del `.exe`, arranque del `.exe` empaquetado con el antivirus corporativo.
- restos que la persona debe limpiar en `%TEMP%` (el hook bloqueó borrarlos): `pulse-e2e-perfil-q42Sp9`, `pulse-e2e-equipo-oAkxK9`, `pulse-e2e-perfil-2U8S77`.

### T028 — verificaciones con evidencia fechada (2026-12-05)

- **Hecho por máquina:** 72 capturas de la app real (12 pantallas × 375/768/1440 px × claro/oscuro) en `02-DOCS/wiki/sdd/progress/img/pmo-proyecto-t028/`, con la comprobación de que no hay desborde horizontal de página. Pasada visual contra los bocetos: defectos de 375 px corregidos (reglas de `screens.css` de una pantalla que contaminaban todas las listas apiladas: píldoras sobre texto, ID partido, texto roto palabra por palabra; título de panel partido; fondo de PC3; hueco bajo la barra). Los bocetos comparten dos defectos menores (título de Hitos, fondo parcial de PC3) y siguen igual.
- **CA-31 (sin conexión):** parte automática en verde (e2e sin-red: 0 intentos de conexión externos de la página y del proceso principal, 12 rutas con su título; fuentes IBM Plex dentro del instalador, T003). **Falta la comprobación manual con el equipo sin internet** sobre el instalador.
- **CA-20 (texto o ícono además del color; solo teclado):** texto + glifo de estado cubierto por pruebas de componente y axe (0 violaciones por pantalla). **Falta el recorrido manual solo con teclado**, con fecha, de todas las acciones.
- **CA-24 (Excel sin avisos de reparación, 8 hojas + `_meta`):** la estructura se cubre con pruebas automáticas (T017). **Falta abrir un libro exportado en Excel**, que es lo que el criterio pide.
- **Revisión visual con las 6 preguntas:** hecha por un agente sin contexto sobre las capturas; Pruebas y Beneficios solo se vieron vacíos (con datos, no); no se midió contraste numérico. La aprobación visual final es de la persona responsable.

### T029 — comprobaciones finales (2026-12-05)

- `npm run lint` (eslint `--max-warnings 0` + prettier) 0; `npm run typecheck` 0; `npm test -- --coverage`: 33 archivos, 549 pruebas verdes, cobertura global de líneas 97,0 % (umbral 80 %): por módulo, todos ≥ 90 % en líneas salvo `preload/preload.ts` (0 %, pegamento de Electron cubierto por los e2e). Ramas de `shared/db`: 77,4 % (el umbral del proyecto es de líneas). `npm run e2e` 6 pruebas verdes. `npm run package` OK (`out/PULSE PMO-win32-x64`). `npm audit --omit=dev`: 0 altas/críticas, 7 moderadas de `exceljs` ya aceptadas.
- No se corrió: `npm run make` (instalador), el arranque del `.exe` empaquetado, el `verify` de cierre del skill (no hay `scripts/verify.sh` en este proyecto).
- Nada de los bloques T021–T029 está commiteado. T026 es tier 2: requiere aprobación humana antes de su commit.

## Bloque 7 (T031–T034) — 2026-12-05

Cierra las decisiones de spec del bloque 6 (ver `decisions.md`). Cada tarea con prueba en rojo primero.

- **T031 (Q1) y T032 (subcarpeta)**, `api.ts` compartido, un solo commit. `migrate` devuelve la causa (`corrupt | newerVersion | transient`); `recovery.rebuild` solo corre con `corrupt` y rechaza antes de pedir carpeta; `findOwnSubfolder` restaura la subcarpeta o deja `subfolderMissing` y la app pide elegirla. Pruebas rojas 15+4+7+7; mutantes: 12 en main y 3 en UI detectados (1 sobrevive, inocuo).
- **T033 (CA-16)**: vaciado en `pagehide`/`visibilitychange`; 4 de 5 pruebas rojas antes; e2e de descarga (`reload`) rojo sin los listeners. **Límite honesto:** con `window.close()` el IPC no llega al proceso principal (probado en Electron real). Pide un canal síncrono: decisión del responsable (T033b).
- **T034 (S2 de T024)**: ID obligatorios y únicos por sección; prefijo `PR` confirmado.
- risk: `rsc risk` da tier 1; por tocar la ruta que aparta la base, T031/T032 llevaron además un revisor adversarial en Opus (no los 3 de tier 2): desviación declarada.
- review: 1 must-fix: la regla de T034 sobre toda la sección congelaba secciones viejas con 2+ filas sin ID; corregido (las filas con ID sin cambios respecto a lo guardado quedan exentas), con prueba roja. El mensaje de duplicado nombra ya el ID de la otra fila.
- ABIERTO para el responsable: (a) cierre de ventana, canal síncrono (T033b); (b) errores de SQLite sin código quedan como `transient`: «Reintentar» sin salida; (c) subcarpeta sin elegir bloquea toda la navegación salvo Recuperar; (d) `findOwnSubfolder` puede elegir la raíz si las copias vigentes de la subcarpeta no se leen; (e) textos nuevos sin boceto y capturas de T028 desactualizadas; (f) `recovery.apply` guarda filas sin validar.
- no corrido: `npm run e2e` completo sobre el árbol final; solo el caso nuevo de T033.

## Bloque 8 (cambios acotados tras la prueba del instalador) — 2026-12-05

Prueba manual de la persona responsable el 2026-12-05 sobre el instalador: funcionalidad sin comentarios; **sin red: bien** (CA-31 manual cumplida); **Excel abre sin errores y se maneja bien con teclado** (CA-24 manual y CA-20 manual cumplidas, con estas observaciones: quiere el formato de colores y alineación de los Excel originales, y mejorar el look and feel). Pendientes que salieron de esa prueba: look and feel de CMI (fase B), seis factores de complejidad tecnológica (fase A), formato Excel igual al original (fase C).

- Hecho (tier 1): impactos en una fila (causa: la clase `empty` de `Rate` chocaba con la de las listas; ahora `unrated`); título «RAID (Risk, Assumption, Issue, Dependency)»; «Guardado exitosamente» junto a «Guardar» en todas las secciones (el aviso de arriba quedaba fuera de la vista); «Proyecto exportado exitosamente» o «No se pudo exportar el proyecto»; «Guardar como» abre en la carpeta del equipo con su subcarpeta, o en la carpeta del equipo si la subcarpeta aún no existe; en Parámetros se quita el aviso de arriba.
- Evidencia: 615 pruebas, 9 e2e nuevos en `e2e/guardado.e2e.ts` (comprueban que el mensaje está a la vista, no solo en el DOM), capturas antes y después en `img/pmo-proyecto-bloque8/`. Una prueba del tema (CA-30) falló una vez en la suite completa y pasó 5 de 5 veces después: intermitente por carga.
- No verificado: diálogo nativo real de «Guardar como», `.exe` empaquetado, modo claro, lectores de pantalla.

## Fase A (lista de verificación de Complejidad tecnológica) — 2026-12-05

- Hecho: seis casillas (sí/no) de las que sale el puntaje `min(5, 1 + n)`; modo «forzado» con el valor 1-5 manual. Dominio `tech-checklist.ts`; campos nuevos `techChecklist` (6 booleanos o `null`) y `techForced`; migración v2 (`tech_checklist` TEXT '010110', `tech_forced`): los proyectos con valor manual pasan a forzado con ese valor, así que ningún nivel cambia (prueba sobre datos migrados). Copias JSON viejas se leen igual (forzado si había valor, si no automático sin evaluar). Excel: la columna actual muestra el puntaje efectivo y la **columna 22** «Lista de complejidad tecnológica» la cadena 0/1 (el libro original no tiene esa columna: no se pudo confirmar posición; la fase C la reajusta).
- UI: recuadro «Lista de verificación · Complejidad tecnológica» en Clasificación (casillas `role="checkbox"`, ✓ además del color, «Ninguno aplica (puntaje 1)», «Reiniciar lista», Automático / «Forzar valor» / «Forzado a mano» / «Volver a automático»). Capturas en `img/pmo-fase-a-checklist/`.
- Decisiones propias: en modo forzado las casillas se ven atenuadas y deshabilitadas (la lista se conserva); el contador se oculta en forzado; el fixture `excel-exportado-v1/P-001.xlsx` se regeneró (columna 22 vacía: la copia de ejemplo es vieja).

## Fase C (Excel exportado igual al libro original) — 2026-12-05

- Hecho: `format.ts` (disposición, textos, Listas), `style.ts` (colores, fuentes, anchos, congelados, reglas, validaciones por nombre de columna), `style-apply.ts` (aplica el estilo), `sheets.ts` (filas 1-4, pesos en Clasificación, Parámetros y Listas), `read.ts` (lector estilo Tablero). Página `formato-excel-pulse.md` reescrita con tablas de estilo; la prueba «sin deriva» la compara con el código y el exportado con los valores extraídos del original. Fixture `excel-exportado-v1/P-001.xlsx` regenerado.
- Pruebas rojo-primero: `xlsx-style.test.ts` (203, contra el original), `read.test.ts` (ida y vuelta, encabezado en ≤ 20 filas, libro v1 viejo), `format.test.ts` ampliada, `xlsx.test.ts` ajustada (filas +3, Parámetros nueva disposición, sin deriva con estilo). Mutantes de estilo y de página detectados.
- Encontrado: no existía lector ni protección contra inyección de fórmulas; exceljs escribe texto como texto (probado). exceljs omite el ancho 9: se declara como ancho por omisión.
- Evidencia visual: `img/pmo-fase-c-excel/` (HTML fiel a los estilos leídos, renderizado con Edge; no es Excel). No se abrió en Microsoft Excel.
