---
type: progress
title: Progreso — pmo-cronograma
description: Libro de avance del cronograma del proyecto — registro de aprobaciones del responsable y evidencia por bloque de tareas (T301 a T365).
tags: [sdd, progress, pmo, cronograma]
timestamp: 2026-12-08T12:00:00Z
topic: sdd
slug: pmo-cronograma
---

# Progreso — `pmo-cronograma`

## Registro de aprobaciones

Solo cuenta lo que el responsable escribió. Cada línea cita dónde quedó.

- 2026-12-07 — Constitución **v2.1.1** ratificada (3b y 4c: «los specs de importación»); condición previa de la spec
  cumplida ([propuesta](pmo-cronograma-enmienda-constitucion.md)).
- 2026-12-07 — Spec [`pmo-cronograma`](../specs/pmo-cronograma.md) aprobada (CR-01 a CR-50).
- 2026-12-07 — **G1 cumplida:** las tres páginas de formato aprobadas
  ([formato-libro-cronograma](../../pmo/formato-libro-cronograma.md),
  [formato-excel-cronograma](../../pmo/formato-excel-cronograma.md),
  [cambios-excel-proyecto-y-copia](../../pmo/cambios-excel-proyecto-y-copia.md)).
- 2026-12-07 — Plan [`pmo-cronograma`](../plans/pmo-cronograma.md) aprobado: diseño §0–§7.
- D-1 a D-12 aprobadas el 2026-12-07, tal cual y con la recomendación de cada una (`decisions.md`, «Plan
  `pmo-cronograma` aprobado»).
- 2026-12-07 — D-10: textos `DraftPending` y `ConfirmationRequired` definitivos; entran en
  `formato-libro-cronograma.md` §8.1 con revisión (T302, hecho el 2026-12-08).
- 2026-12-07 — `analyze` PASA (tareas T301 a T365); correcciones M-1, M-3, L-1, L-2, L-5 aplicadas; M-2 queda como
  riesgo R12, a decidir antes del bloque F.
- Pendiente: **G2** (boceto) antes de cualquier interfaz; aprobación humana escrita de cada tarea tier 2 (T317–T319,
  T340, T342–T343) tras sus 3 revisores.

## Bloque A (T301–T308)

- 2026-12-08 — **Bloque A implementado** con TDD (rojo → verde), sin commit. Pendiente de revisión (tier 1: un revisor)
  y de la aprobación del responsable antes del commit.
  - **T301** (docs): enmiendas en `specs/pmo-proyecto.md` (punto 4 de *Qué podrá hacer*, copia y Excel en *Qué
    resultado obtiene*, CA-11, CA-12, CA-16, CA-18, CA-19, CA-20, CA-23, CA-32, suposición del % cerrada),
    `specs/pmo-portafolio.md` (*Behaviour* y dos criterios) y `specs/pmo-importacion.md` (*Non-goals*, regla de hitos
    y %, dos criterios); una revisión fechada el 2026-12-08 en cada una. Done-check: `grep -c "pmo-cronograma"` → 18,
    7 y 8 (antes 3, 2 y 1: el done-check ya pasaba antes del cambio; no prueba el contenido, que se revisa a ojo);
    `npx @ericrisco/rsc spec gate …` → **3/3 PASS**.
  - **T302** (docs, G1 de D-10): `pmo/formato-libro-cronograma.md` §8.1 con `DraftPending` y `ConfirmationRequired`
    literales de D-10 y una revisión del 2026-12-08; este archivo creado. Done-check: `grep -n
    "DraftPending\|ConfirmationRequired"` → las dos filas (356 y 357) más la línea de *Revisiones*; la línea «D-1 a
    D-12 aprobadas el 2026-12-07» está arriba.
  - **T303**: rojo `npx vitest run src/modules/pmo/portfolio/read-workbook.test.ts -t "_meta"` → 1 falla («expected
    [Array(1)] to not include 'La hoja «_meta» no es de este formato…'» con versión 2). Verde: 94/94. La prueba
    existente que usaba la versión 2 como «otra versión» pasa a usar la 3 (es justo el comportamiento que cambia C-1);
    casos nuevos: `pmo-proyecto` v1 y v2 sin aviso; v3, v0 y tipo `otro` (v1 y v2) con aviso.
  - **T304**: la prueba que fija el comportamiento actual («una copia v2 ocupa su ID», `proposeId` → P-008 e
    `isAvailable` → `false`) **pasa sin el cambio**; la nueva («aparece en `copies` con su autor y cuenta en
    `findIdConflicts`») falla sin él (1 de 30). Con el cambio, 30/30; una copia v3 sigue fuera de `copies` y ocupa su
    ID por el nombre. Pruebas existentes sin tocar.
  - **T306**: rojo 5 de 22 («parsePercentCell is not a function»); verde 22/22 con los cinco casos de §9.7 (0,5 con
    formato → 50; 1,2 con formato → 100 `clamped`; 30 sin formato → 30; «50 %» → 50; −0,1 → vacío `bad`) y bordes;
    pruebas de `parsePercent` intactas.
  - **T305**: rojo 2 de 13 en `published-copy.test.ts` (`COPY_SCHEMAS` no existía); verde. Done-check: `grep -rn
    "schemas: { 1:" src --include=*.ts | grep -v test | grep -v "ids.ts"` → sin resultados; `npx vitest run
    src/modules/pmo/main src/modules/pmo/portfolio src/main` → 23 archivos, 754 pruebas en verde. Pruebas existentes
    sin cambios (solo se añadió `COPY_SCHEMAS` a una importación y dos pruebas nuevas al final).
  - **T307** (tras T305): rojo en `api.test.ts` («expected 'Atención' to be 'Saludable'»: el principal cortaba el día
    UTC) y en `day.test.ts`/`format.test.ts` (módulo `shared/day` inexistente). Verde: `npx vitest run
    src/shared/day.test.ts src/main/api.test.ts src/modules/pmo/ui` → 30 archivos, 714 pruebas.
  - **T308** (tras T303): rojo `tolerant.test.ts` (módulo `./tolerant` inexistente); verde. Done-check: `npx vitest
    run src/modules/pmo/portfolio` en verde (15 archivos con `export/`, 622 pruebas) y `grep -nE "export (async
    )?function (precheck|findSheet|readMeta)" src/modules/pmo/portfolio/*.ts` → **exactamente 3 líneas**
    (`read-workbook.ts` `readMeta` y `precheck`, `tolerant.ts` `findSheet`).
  - **Puertas del bloque:** `npx vitest run src/modules/pmo src/main src/shared src/renderer` ✅ (86 archivos, 1 996
    pruebas) · `npx tsc --noEmit -p .` ✅ · `npx eslint --max-warnings 0 .` ✅ · `npx prettier --check src e2e` ✅ ·
    `npx prettier --check .` ✅ (02-DOCS está en `.prettierignore`). Cobertura de líneas de los archivos de dominio
    tocados (`cells.ts`, `read-workbook.ts`, `ids.ts`, `published-copy.ts`): 99,8 %. e2e: **no corrió** (no pedido).
  - `rsc risk --base HEAD` sobre los archivos del bloque: **tier 1** (clases `default`, `docs`; 1 revisor; sin
    aprobación humana). Revisión: **no corrió** todavía.
  - **Desvíos del plan** (detalle en `decisions.md`, 2026-12-08): (1) T308: `findSheet` ya existía en
    `export/read.ts`; se movió con `normalizeName` a `portfolio/tolerant.ts` y `export/read.ts` las reexporta. (2)
    T305: el publicador valida con `COPY_SCHEMAS[COPY_SCHEMA_VERSION]`; alias `PublishedCopy`. (3) T306: tipo propio
    `ParsedPercentCell`. (4) T301: `pmo/importacion-excel.md` no se tocó (va con la regla de importación).
  - **Riesgos:** el done-check de T301 no distingue un cambio real (ya pasaba antes); `COPY_SCHEMAS` tiene una prueba
    que fija las claves `['1']` y fallará a propósito en T326; `export/` depende ahora de `portfolio/tolerant.ts`.

### Review del bloque A (2026-12-08): LISTO

Revisor independiente (tier 1): 0 blockers, 0 should-fix, 1 nit, 1 pregunta. Pasa a la cola de decisiones:
- **Pregunta (antes de T343):** `parsePercentCell` y `parsePercent` tratan la coma como separador de miles, así que un texto «50,5 %» se lee como 505 y se recorta a 100 (`clamped`). La página aprobada solo fija «50 %». Decidir si el cronograma admite coma decimal.
- **Nit:** tras T308, `export/read.ts` importa de `portfolio/tolerant.ts` y `read-workbook.ts` sigue importando de `export/read.ts`. Sin ciclo hoy (`tolerant.ts` es hoja); no añadir imports de `export/` o `read-workbook` a `tolerant.ts`.
