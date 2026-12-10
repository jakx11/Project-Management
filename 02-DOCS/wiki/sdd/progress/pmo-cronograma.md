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
- 2026-12-08 — T340 y T343 (nivel 2, bloque E1) aprobadas por el usuario en el chat; commit del bloque E1 aprobado.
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

## Bloque B1 (T309–T316)

Dominio puro `src/modules/pmo/schedule/` (2026-12-08). Sin E/S, sin reloj (el corte entra como `IsoDay`), sin
dependencias nuevas. Sin commit ni push. Ningún archivo fuera de `schedule/` cambió (salvo esta nota y `decisions.md`).

- **T309** (`types.ts`, `dates.ts`): rojo `npx vitest run src/modules/pmo/schedule/dates.test.ts` → «Cannot find
  module './dates'». Verde 3/3: `daysBetween('2027-03-10','2027-03-11') = 1`, `('2027-06-15','2027-06-30') = 15`,
  `('2028-02-28','2028-03-01') = 2`, `addDays('2027-03-01', 14) = '2027-03-15'`; mismo resultado con `TZ=UTC`,
  `America/Tegucigalpa` y `America/New_York` (la prueba comprueba que el desfase horario cambió de verdad), incluido
  el cambio de horario de EE. UU. del 2027-03-14.
- **T310** (rojo): `compute.test.ts` con una prueba por CR, `CR-01` a `CR-12` (`grep -c "CR-"` → 18). Con un
  `compute.ts` de relleno que lanza «sin implementar»: **17 de 17 fallan**, cada una por la función ausente.
- **T311** (`compute.ts`): verde 17/17 (luego 18 con `compareIds`). Literales: CR-01 pesos 9/40/1 y 89 %; CR-03 fase
  2 = 45, fase 3 = 100; CR-04 los seis estados; CR-05 bordes (fin = corte → En riesgo; 90 % → En curso; inicio = corte
  → No iniciada; sin fechas → No iniciada); CR-06 con `cutoffOf`; CR-07 +15, +25, −5, `sinLineaBase`, `sinFin`; CR-08
  03-01 y 03-15 sí, 03-16 y completado no; CR-09 −2/+3/0 y los cuatro estados; CR-10 03-20 con corte 03-01 y 03-20;
  CR-11 1/1/2/1/1 y vacío; CR-12 12,5 → 13 y la señal de presupuesto del dominio real (`health`) da Atención con el
  exacto y Saludable con el redondeado; CR-23 peso sin fechas; CR-25 17 responsables.
- **T312** (`vigentes.ts`): rojo (módulo inexistente) → verde 8/8 (CR-13, CR-14, CR-15 con la señal de hitos real,
  CR-17, digest, `STATUS_TO_MILESTONE`). Propiedad `vigentes.property.test.ts`: 200 casos, semilla 20261207, cortes
  aleatorios; comprueba además que el generador recorre los cinco estados. **Mutación de control:** «Atrasada →
  Crítico» en `STATUS_TO_MILESTONE` → la propiedad **falla** («caso 2, corte 2027-06-29: expected … to deeply equal
  …»); revertida → verde.
- **T313** (`validate.ts`): rojo (módulo inexistente) → verde (24 pruebas): una fila por caso de CR-22 (ID repetido
  con otra mayúscula, ID vacío, fase 0 y 8, Actividad vacía, fin plan < inicio plan, fin real < inicio real, duración
  −1 y 2,5, % −1 y 101, dependencia inexistente, a sí misma, ciclo A→B→A y de tres, criterio en tarea no hito,
  Actividad de 301), CR-21 (tarea 251 y fecha clave 13 con el tope; 250 y 12 aceptadas), topes D-5 de cada texto,
  fechas clave sin nombre o repetidas por nombre normalizado, fechas inexistentes, exención por `stored`.
- **T314** (`edit.ts`): rojo (módulo inexistente) → verde 5/5: CR-20 (base = plan con «v1» y fecha; reemplazar con
  «v2» cambia todo y la desviación pasa de 15 a 0), CR-24 (efectos nombran «Compras» y «Comité»; `removeTask` vacía la
  dependencia y la liga; la entrada no cambia), `nextTaskId(['1','3','x']) = '4'`, `([]) = '1'`.
- **T315** (`gantt.ts`): rojo (módulo inexistente) → verde 4/4: CR-26 (fases 1 y 3 en dos grupos en orden, rombo con
  `isMilestone`, barra base, `cutoffOffset` 9) y CR-23 (sin inicio o fin plan → `bar: null`).
- **T316** (`perf.perf.ts`): el gate puede fallar: con presupuestos de 0,0001 ms las tres medidas fallan; con los
  reales, `npm run perf -- src/modules/pmo/schedule/perf.perf.ts` → 3/3 verde. **Cifras** (mediana de 100, máquina de
  desarrollo): `computeSchedule` 250 tareas **0,36 ms** (≤ 5), `gantt.model` 250 tareas **0,22 ms** (≤ 10), `resolve`
  de 200 digests de 250 tareas **2,2 ms** (≤ 50).
- **Cobertura** (`npx vitest run src/modules/pmo/schedule --coverage --coverage.include='src/modules/pmo/schedule/**'`):
  líneas **100 %** (272/272), sentencias 99,4 %, ramas 96,6 %, funciones 100 %.
- **Puertas:** `npx vitest run src/modules/pmo/schedule` ✅ (7 archivos, 62 pruebas) · `npx vitest run src/modules/pmo
  src/shared` ✅ (85 archivos, 1 796 pruebas) · `npx tsc --noEmit -p .` ✅ · `npx eslint --max-warnings 0 .` ✅ · `npx
  prettier --check src e2e` ✅ · `npm run perf` (solo el de `schedule/`) ✅ · e2e: **no corrió** (no pedido).
- **Tier:** `npx @ericrisco/rsc risk --base HEAD src/modules/pmo/schedule/*.ts` → **tier 1** (clase `default`, 1
  revisor, sin aprobación humana). Revisión: **no corrió** todavía.
- **Desvíos y decisiones** (detalle en `decisions.md`, 2026-12-08, bloque B1): fin de la línea base por fechas base;
  rango del Gantt abarca el corte y barras con fin exclusivo; `stored` solo exime topes de texto; validación de fechas
  reales también aquí; `roundPct` con tolerancia 1e-9; rutas `schedule.tasks[i].campo`; `owner` admite vacío;
  `test-fixtures.ts` propio con su `createRng`; `keyDateKey` copiada de `benefitKey`.
- **Riesgos:** (1) `EMPTY_SCHEDULE` está congelado por fuera pero sus listas no: quien lo use no debe mutarlas (todo
  el dominio devuelve objetos nuevos). (2) El texto de la señal «no calculada: falta el cronograma» (CR-17) no es de
  este bloque: cambia en `domain/health.ts` (§3.4). (3) Los mensajes de validación son nuevos (el plan solo fija la
  forma «Tarea 7 · Fin plan: …»): conviene que el responsable los vea antes de T333.

### Revisión de cierre B1 + divergencia, ronda 1 (2026-12-08)

Correcciones de la revisión de 3 lentes del bloque B1 (`src/modules/pmo/schedule/`, sin commit) y de la divergencia
desde `6a17553`. Cada punto con su prueba primero. «Rojo contra el código» = la prueba falló con el código de antes;
«rojo contra el mutante» = la prueba ya pasaba con el código, y se probó que mata el mutante descrito (archivo mutado
en el sitio y restaurado byte a byte, comprobado con `cmp`).

- **C1** (`validate.ts`, fecha clave con nombre que se normaliza a vacío): rojo contra el código («🚀» único daba «ya
  hay otra fecha clave con ese nombre») → verde: la clave `''` no se compara. Decisión fijada en prueba: dos «🚀» y
  un «!!!» tampoco dan repetido (no son comparables). Revertir el arreglo vuelve a rojo.
- **C2** (`dates.ts` `utcOf`, años 0–99): rojo contra el código (`daysBetween('0027-03-01','2027-03-01')` daba 36 525)
  → verde 730 485 con `new Date(0)` + `setUTCFullYear`; `addDays('0027-03-01', 1) = '0027-03-02'`.
- **C3** (`dates.test.ts`, falsador de la aritmética local): prueba nueva con `TZ=Asia/Tokyo` (comprueba que el
  desfase es negativo) y `addDays('2027-03-01', 14) === '2027-03-15'`. Mutante `utcOf` → `new Date(y, m − 1, d)
  .getTime()`: la prueba de Tokyo falla; la de Tegucigalpa/Nueva York **sigue verde** (no discriminaba). Comentario
  corregido: el cambio de horario no discrimina (47 h = 1,96 días y `Math.round` lo devuelve a 2).
- **T1** (`compute.ts` `statusAt`): prueba «CR-05 · bordes de En riesgo» con 5 tareas; rojo contra los 4 mutantes
  (`<= 2`; sin `actualStart === null`; sin `effectivePct === 0`; `AT_RISK_PCT = 85`), cada uno solo con esta prueba.
- **T2** (`validate.ts`): prueba «bordes válidos» (fase 7; inicio plan = fin plan; Actividad 300 y Criterio 2 000 en un
  hito); 301 y 2 001 rechazados ya estaban. Rojo contra los mutantes `phase >= 7`, `plannedEnd <= plannedStart` y tope
  −1 solo en Actividad y Criterio (este último solo lo mata la prueba nueva).
- **T3** (`gantt.ts`): prueba «el rango abarca las fechas base» (base 2027-02-01, plan 2027-03-01 → `range.from`
  '2027-02-01', barra base `{0, 10}`, barra plan `{28, 38}`). Rojo contra el mutante que quita las fechas base del
  rango.
- **T4** (importación, «Sin cambios» sin borrador): pruebas nuevas en `plan.test.ts` (un aviso `dropped` con borrador
  en RAID que no cambia → `draftBlocked` falso y conteo 0), `ImportDetail.test.tsx` (avisos quality/params/dropped/ids →
  «Nada que importar») y `ImportScreen.test.tsx` (`draftBlocked: 0` con aviso `dropped` → «Nada que importar»). Rojo
  contra los mutantes `notices.length > 0` en `plan.ts` e `ImportDetail.tsx` y `draftBlocked >= 0` en la pantalla.
  **Divergencia por el recorte a 200, confirmada y cerrada:** `ImportDetail` miraba `p.notices` (recortada) y la
  pantalla la marca del plan. Prueba con 200 avisos y el `draft` fuera del recorte: rojo contra el código → verde con
  `ProjectPreview.draftBlocked?: true` (la misma marca del plan) y `ImportDetail` decidiendo por ella.
- **T5** (`api.test.ts`): dos pruebas con `projects.get` que lanza (trampa en `now`): entre inspect y apply la vista
  previa sigue valiendo; entre apply y undo deshacer sigue disponible. Rojo contra el mutante que sube la revisión en
  todo `catch` (sin `DATA_CHANGING_OPERATIONS.includes`).
- **T6** (`published-copy.test.ts`): `Object.keys(COPY_SCHEMAS) == ['1']` sustituida por: contiene
  `COPY_SCHEMA_VERSION`, la v1 es `publishedCopyV1Schema` y ninguna clave pasa de la versión actual. Rojo contra los
  mutantes «sin v1» y «versión 3 futura»; con la forma de T326 (`{1, 2}`, versión 2) la aserción nueva pasa.
- **N1** (`edit.ts` `nextTaskId`, `compute.ts` `compareIds`): rojo contra el código (2^53 + 1 → «9007199254740992»;
  `compareIds` daba 0) → verde con `BigInt` (decisión en `decisions.md`).
- **Aceptados sin cambio (fuera de alcance de esta ronda):** F4 (docstring de `stored`), F5 (`removeTask` con IDs
  duplicados heredados), F6 (`gantt.model` con un `computed` de otro cronograma) y `deviationReason`.
- **Puertas:** `npx vitest run src/modules/pmo src/main src/shared src/renderer` ✅ (93 archivos, 2 072 pruebas) ·
  `npx tsc --noEmit -p .` ✅ · `npx eslint --max-warnings 0 .` ✅ · `npx prettier --check src e2e` ✅ · `npm run perf --
  src/modules/pmo/schedule/perf.perf.ts` ✅ (3/3) · e2e: **no corrió** (no pedido).
- **Líneas cambiadas:** código de producción +36 −14 (`compute.ts`, `dates.ts`, `edit.ts`, `validate.ts`, `plan.ts`,
  `types.ts`, `ImportDetail.tsx`); pruebas +216 −4. `schedule/` no está en git: medido contra la copia previa.

## G2 (T331): boceto aprobado el 2026-12-08

- **Aprobado por el usuario** con las recomendaciones del agente: 59 estados del boceto
  (`progress/pmo-cronograma-boceto.md`, `img/pmo-cronograma-pantallas/pmo-cronograma-boceto.html`).
- **Puntos abiertos resueltos con la recomendación:** 137 textos nuevos, «Atrasada» crítica, dos etiquetas de corte,
  «completó P-014» frente a «el cronograma de P-014», dos botones primarios, importación sin pantalla de inicio,
  mensajes de validación por añadir a la página G1.
- **Pendiente en T333:** avisar o limpiar el criterio al quitar la marca de Hito; explicar «sin línea base»
  cuando ninguna tarea tiene fechas.
- En git solo van el HTML y las capturas `*-1440.png` y `*-claro.png`; el resto se regenera desde el HTML.

## Bloque B2 (T317–T319): migración v3 y respaldo previo — 2026-12-08

**Estado: implementado, revisado y commiteado. Aprobación humana de nivel 2 (T318, T319) dada por el usuario por escrito en el chat el 2026-12-08: «Apruebo y commit».**

- **T317** (pruebas rojas, `schema.test.ts`, 10 con «CR-18»): base v2 con datos (3 hitos, uno con fecha pasada, 40 %, PC,
  RAID, pruebas, beneficios, borradores, preferencias) → versión 3, tres tablas vacías, volcado de todas las tablas v2
  idéntico; migración que falla a medias → base en v2 igual; vuelta atrás de TI (borrar las tres tablas y `schema_version
  = 2`) → volcado idéntico; restricciones de forma (ID en blanco, duración < 0, % fuera de 0–100, fase 1–7, STRICT,
  índice único `lower(trim())`, cascada).
- **T318**: migración 3 en `main/schema.ts` (aditiva: `schedule`, `schedule_task`, `schedule_key_date`; no toca nada
  existente). Ejemplo versionado `fixtures/base-v2/pulse.db`; el test exige que sea exactamente lo que genera
  `seedBaseV2` (regenerar: `PULSE_REGENERATE_FIXTURES=1 npx vitest run src/modules/pmo/main/base-v2.fixture.test.ts`).
- **T319**: `shared/db/backup.ts` + `createApp.open()`: versión guardada 1–2 → copia `pulse.antes-v3-AAAA-MM-DD-HHMMSS.db`
  en la carpeta de datos (checkpoint `TRUNCATE` comprobado, sin pisar nada); si falla → no se migra, `transient`, mensaje
  sin ruta. Opción solo de pruebas `AppOptions.copyFile`.
- **Cambios laterales:** `.gitattributes` (`*.db binary`); `.gitignore` (`*.db`, `-wal`, `-shm`, con excepción del
  ejemplo); `shared/db/migrations.test.ts` (versión 3, 13 tablas: la misma afirmación con el número nuevo).
- **Puertas:** `npx vitest run src/modules/pmo src/main src/shared src/renderer` ✅ (95 archivos, 2 094 pruebas, 1 omitida a
  propósito) · `tsc --noEmit` ✅ · `eslint --max-warnings 0 .` ✅ · `prettier --check src e2e` ✅.
- **Revisión nivel 2 (3 revisores de contexto nuevo):** seguridad 0 blocker / 0 should-fix / 2 nits · corrección 0 / 0 /
  2 nits + 1 pregunta · pruebas 0 blocker / **1 should-fix** / 1 nit + 1 pregunta. Mutantes: 5 del implementador + 14 de
  los revisores; los que sobrevivían se cubrieron con pruebas nuevas y ahora se detectan.
  - **Corregido:** el test del ejemplo no fijaba su contenido (should-fix) → ahora se compara con una base generada por
    `seedBaseV2`; restricciones de `schedule_task` sin prueba (nit) → probadas; `Number.isInteger` sin prueba → probada;
    `.gitignore` (nit de seguridad).
  - **Aceptado, sin cambio:** (a) el índice único usa `lower()`/`trim()` de SQLite (solo ASCII y solo espacios), más
    débil que `taskKey` de JS: la validación de negocio (T313/T322) lo rechaza antes de escribir y la base nunca es más
    estricta que JS; (b) el nombre del respaldo tiene resolución de un segundo: un reintento en el mismo segundo tras un
    respaldo bueno con migración fallida muestra «no se pudo guardar la copia» y se corrige solo al segundo siguiente;
    (c) si la migración falla de forma persistente cada arranque deja otra copia, sin tope de retención (caso estrecho:
    copia OK y migración que no se completa).
  - **Pregunta abierta (fuera del alcance de B2):** `src/main` no pide bloqueo de instancia única
    (`requestSingleInstanceLock`); con dos instancias, otra podría escribir entre el checkpoint y la copia. Decidir si se
    añade en otro bloque.
- **Líneas cambiadas:** +691 −6 en 11 archivos antes de las correcciones de la revisión (producción: `schema.ts` +55,
  `backup.ts` +84, `api.ts` +22 −2; el resto, pruebas, ejemplo y apoyo de pruebas).

## Reglas de proceso desde 2026-12-08 (límite semanal de uso)
Una sesión nueva por bloque desde D, con traspaso en este archivo; un solo revisor por bloque (lentes de seguridad y
datos donde el plan las pide); panel de tres solo en T340 y T343. Detalle y motivo: `decisions.md`, 2026-12-08.

## Bloque C (T320–T329): modelo, repositorio, validación, servicio, copia v2, lectores, IPC y PDF — 2026-12-08
- **Hecho:** el cronograma es la 8.ª sección (`SECTIONS` 8, `BOOK_SECTIONS` 7, `emptySchedule()`); repositorio
  (`readSchedule`/`writeSchedule`, `writers.schedule`); validación por `scheduleIssues`; vigentes en `compute.ts`
  (hitos y % del cronograma si hay ≥1 tarea; si no, referencia a mano); D-6 (borradores viejos de hitos/% aún se
  guardan y se consumen); copia publicada v2 con `COPY_SCHEMAS {1: v1→upgradeV1, 2}` y `COPY_SCHEMA_VERSION = 2`;
  lectores (recuperación, publicador, `portfolio/normalize`); IPC 27→31 (`schedule.exportPdf`,
  `scheduleImport.*` como stubs hasta T348); PDF apaisado (`landscape` fijo en `main.ts`).
- **Regla de la fecha:** vista, PDF y Excel del cronograma usan el corte; pantalla del proyecto, «Mis proyectos»,
  salud y copia publicada usan **hoy**; el Tablero, su propio corte.
- **Puertas:** `npx vitest run src/modules/pmo src/main src/shared src/renderer` ✅ (96 archivos, 2 165 pruebas, 1
  omitida a propósito) · `tsc --noEmit` ✅ · `eslint --max-warnings 0 .` ✅ · `prettier --check src e2e` ✅ ·
  T326 (`npm run perf`, «esquema v2»): 1 263 ms ≤ 2,5 s (medido antes de las correcciones de la revisión; no repetido).
- **Revisión (un revisor por lente, reglas de proceso 2026-12-08):** corrección, seguridad/datos y pruebas.
  - **Corregido:** la copia v2 no aplicaba las reglas de valor del cronograma al leer (ahora `copyScheduleLimits` usa
    `scheduleIssues`); la salud usaba el corte en vez de hoy (ahora `today`); `update('milestones')` sobre un proyecto
    inexistente da NotFound antes de la regla D-6. Pruebas añadidas: ida y vuelta completa del repositorio (dependencias,
    reales, línea base, notas, 2 fechas clave, `baseline: null` con corte), hoy frente a corte, hitos de referencia
    moviendo la señal, D-6 con borrador de «general» sin el campo, 12 fechas clave exactas, campo de más, valores
    imposibles en la copia v2 y `upgradeV1` sin % de referencia.
  - **Aceptado, sin cambio:** D-6 se puede forzar vía `drafts.save` (el renderer es de confianza); el tope de borrador
    cuenta caracteres; `sameProjectData` compara 7 secciones (el cronograma se compara en `api.test.ts`, CR-28);
    `landscape` vive en `main.ts` y no es verificable a nivel `api`; EBUSY se simula con carpeta inexistente; la rama
    `changedData` de `scheduleImport.apply` queda sin prueba hasta T348; sin tope de duración en días (nit).

### Traspaso del bloque C → D (T332–T339)
- Plan: `02-DOCS/wiki/sdd/plans/pmo-cronograma.md`; constitución v2.1.1; sesión nueva (regla 1), misma rama/worktree.
- **Pregunta para T338:** el formulario nuevo de «general» no debe guardar `scheduleProgressPct` en su borrador (si no,
  D-6 lo trataría como borrador viejo y dejaría escribir el % a mano).
- **Abiertos (de bloques anteriores):** bloqueo de instancia única; coma decimal en `parsePercentCell` antes de T343;
  M-2/R12 antes de F; libro de muestra 25 (P-1); prueba manual T124 del Tablero; el usuario borra `diag.png` y
  `pmo-fase-b-pantallas-antes/`; verificar `npm ci`/empaquetado con el override de `tar`; 11 avisos `uuid` (moderados)
  vía exceljs.
- Después: E1 (T340–T353; panel solo T340 y T343), E2 (T354), F (T355–T359), G (T360–T365).

## Bloque D (T332–T339): pestaña Cronograma y pantalla del proyecto — 2026-12-08
- **Hecho (sin commit, a la espera de «Apruebo y commit»):**
  - T332–T337: pestaña «Cronograma» (entre Puntos de Control y Hitos) en `src/modules/pmo/ui/schedule/`: Tabla con editor
    por diálogo (validación en vivo, tope de 250 tareas, confirmación de la primera tarea con referencia, Quitar con
    efectos nombrados, renombrar arrastra `dependsOn`/`linkedTaskId`), Resumen, Fechas clave (tope de 12), Gantt de solo
    lectura con teclado, línea base en un paso (D-3), fecha de corte, borrador por fila en edición (CR-48), PDF e impresión
    (`@media print`). El borrador del cronograma no lleva hitos ni `scheduleProgressPct`.
  - T338: Hitos de la pantalla del proyecto en solo lectura (`ProjectMilestones`, `MilestoneRows`, `ReferenceBlock`):
    vigentes con su origen («Del cronograma» / «Referencia (capturado a mano)»), bloque de referencia (CR-13, CR-17,
    CR-19). Datos generales ya no captura el %: muestra el vigente con su origen (`GeneralTab` + `GeneralForm`;
    `formToGeneral(form, progressPct)` manda el valor guardado). Resumen muestra el avance vigente y el de referencia.
    Borrador antiguo (D-6): `old-draft.tsx` ofrece «Guardar como referencia» o «Descartar»; `GeneralTab` lo resuelve
    **antes** de montar el formulario, así el borrador nuevo nunca lleva `scheduleProgressPct` (pregunta heredada de C).
    Se borró `MilestonesForm.tsx` y sus pruebas de edición.
  - T339: `ScheduleKeyboard.test.tsx` (recorrido con teclado, foco devuelto, axe en 0 por vista y diálogo).
- **Puertas:** vitest `src/modules/pmo src/main src/shared src/renderer` ✅ (106 archivos, 2 243 pruebas, 1 omitida) ·
  `tsc --noEmit` ✅ · `eslint --max-warnings 0 .` ✅ · `prettier --check src e2e` ✅.
- **Proceso:** `npx @ericrisco/rsc risk` no devolvió nada (se cuelga): nivel 1 decidido a mano. **Un revisor para todo el
  bloque** (regla de bloque, decisiones 2026-12-08), con lentes de corrección y D-6, no uno por tarea. Rojo primero: las
  pruebas se escribieron antes del código (módulo ausente), pero no se ejecutaron en rojo una a una; la prueba del
  hallazgo medio tampoco se vio fallar antes de la corrección (el revisor sí la reprodujo con una temporal).
- **Revisión (1 ronda):** 0 altos, 1 medio, 4 bajos.
  - **Corregido:** `useDraft.markSaved` dejaba el temporizador del borrador vivo tras guardar con `override` (línea base):
    reescribía un borrador idéntico a lo guardado; ahora lo cancela si lo tecleado después ya es lo guardado (+ prueba en
    `BaselineDialog.test.tsx`). `KeyDates` buscaba la tarea ligada sin `taskKey` (mayúsculas/espacios).
  - **Aceptado, sin cambio:** guardar con una fila pendiente restaurada la descarta sin aviso; Gantt/Resumen/Tabla con IDs
    repetidos de datos viejos mezclan claves; el PDF imprime el borrador (corte sin guardar) pero el archivo se nombra con
    el corte guardado; si `drafts.get` falla de forma transitoria, `GeneralTab` muestra el formulario y su autoguardado
    pisaría el borrador antiguo; «Guardar como referencia» de general guarda también los otros campos del borrador; con
    `editing` viejo en hitos un índice obsoleto sobrescribe otra fila; pruebas de teclado del Gantt no comprueban el foco en
    la fila destino y la de «el foco se dibuja» es de texto sobre el CSS; PrintTable siempre en el DOM (peso con 250 tareas);
    el diseño de impresión (hoja apaisada) no se vio en una impresión real; botones de Excel e importación (E1/E2) aún no
    están en la pestaña.

### Traspaso del bloque D → E1 (T340–T353)
- Plan: `02-DOCS/wiki/sdd/plans/pmo-cronograma.md`; constitución v2.1.1; sesión nueva, misma rama/worktree.
- La pestaña ya existe: E1 añade a `ScheduleTab` los botones de Excel (exportar) e importar (hoy `scheduleImport.*` son
  stubs hasta T348). `useSchedulePdf`/`PrintButton` en `SchedulePrint.tsx` son el patrón del botón con «Preparando…».
- Para el panel de T340/T343: el cronograma sale de `scheduleOf(draft)`; `view.computed.vigentes` ya trae hitos y % con
  origen; los textos viven en `ui/origin.ts` y en el boceto (pantallas 53–58).
- **Abiertos:** los de C, más probar el PDF en una impresión real y decidir si el aviso «guardar con fila pendiente» merece
  arreglo (aceptado hoy).

## Bloque E1 (T340–T353): importar y exportar el Excel del cronograma, por debajo de la interfaz — 2026-12-08
- **Hecho (sin commit, a la espera de «Apruebo y commit»):**
  - T340: ranura genérica `createImportSession<C>()` y `UndoStore` compartido (`import/undo-store.ts`, `UndoRecord.source`);
    `ImportService` lo usa y `import.status` devuelve `source`. T341–T343: constructor sintético del libro 25
    (`schedule-import/test-book.ts`), pruebas del lector (61 + 6 de endurecimiento) y `readScheduleBook`
    (`read-book.ts`, cobertura de líneas 99,5 %). Arreglo previo: coma decimal en `percentPoints` («50,5» y «50,5 %»).
  - T344: textos del cronograma (`schedule-import/reasons.ts`, G1 §8 literales). T345–T347: `planScheduleImport`
    (`plan.ts`), propiedad «importar sin pisar» (200 casos, semilla 20261208) y `createScheduleImportService`
    (`service.ts`); vista previa de 250 tareas + 12 fechas clave en 120 ms, aplicar 43 ms (límite 2 s).
  - T348: `scheduleImport.inspect/apply` en `api.ts` (misma ranura genérica, **mismo** `UndoStore`); deshacer cruzado por
    `import.undo`. T349–T351: exportador (`export/schedule-xlsx.ts`, ejemplo `fixtures/excel-cronograma-v1/`),
    `schedule.exportExcel` y ida y vuelta por la app real (CR-30, CR-42). T352: Excel del proyecto v2 (`sheets.ts`,
    `_meta` v2, ejemplo `fixtures/excel-exportado-v2/`). T353: enmienda de `pmo-importacion` (hitos y % solo como
    referencia y solo sin cronograma; libro de cronograma → código `ScheduleBook`; `readWorkbook` lo reconoce con
    `scheduleBook` en `WorkbookRead`, sin tocar `loader.ts`: eso es T355).
- **Puertas:** vitest `src/modules/pmo src/main src/shared src/renderer` ✅ (116 archivos, 2 547 pruebas, 2 omitidas: la
  regeneración de fixtures y la heredada) · `tsc --noEmit` ✅ · `eslint --max-warnings 0 .` ✅ · `prettier --check src e2e` ✅.
  (`npm run perf` de T347 lo midió el implementador; no se repitió tras la revisión.)
- **Proceso:** `npx @ericrisco/rsc risk` no devolvió nada (se cuelga): T340 y T343 son nivel 2 por el plan; el resto,
  nivel 1 a mano. Los implementadores fueron subagentes `developer` (TDD con rojo ejecutado, salvo lo indicado abajo).
- **Aprobaciones:** T340 **aprobada por escrito por el usuario** en el chat de esta sesión («apruebo T340»).
  **T343 aprobada por escrito** («Apruebo T343 y commit»), tras el panel y la ronda 1.
- **Panel de tres (T340):** 0 hallazgos bloqueantes; nits: sin prueba del cableado `undo: undoStore` en `api.ts`
  (cubierto por la prueba de T348).
- **Panel de tres (T343), ronda 1:** 2 should-fix de seguridad/corrección, corregidos: regex cuadrático
  `withoutLastParenthesis` sobre texto del libro (un libro de 6,5 KB congelaba 15 s; ahora largo máx. 200, prueba roja
  → verde) y texto «50,5» sin «%» leído como 505 (prueba roja → verde). Mutantes del revisor de pruebas (Hito/Fase en
  bordes, encabezado con solo «ID», 100 exacto) quedan fijados con pruebas nuevas en `read-book.hardening.test.ts`;
  esas pasaban ya con el código, solo cubren el hueco. No se repitió el panel (una ronda).
- **Revisión del bloque (un revisor, lentes seguridad/datos y corrección, T344–T353):** 0 bloqueantes, 0 should-fix,
  2 nits. **Corregido:** `bookProjectId` llegaba al renderer sin recorte (ahora `bookText`, ≤200, prueba añadida; no se vio
  roja antes). **Aceptado, sin cambio:** Hito vacío del libro se compara como «No» y puede salir «Distinto» contra un
  «Sí» de la app (lo manda la spec: «Hito nunca vacío»); proyecto con versión de línea base y libro sin versión pero con
  fechas base: no se importan y sin aviso (no cubierto por §5.3: anotar en el formato); `import.undo` no mira
  `DraftPending` (coherente con el deshacer compartido).
- **Decisiones donde la página dice «Por confirmar»:** `schemaVersion` conocida solo `'1'`; hoja Proyecto: rótulos en las
  12 primeras columnas (la página dice 6; hay 11 rótulos en la tabla de una fila); Nivel de gobierno no se compara (el plan
  no recibe los parámetros del equipo); un ciclo quita la dependencia de todas las tareas del ciclo; `apply` también
  devuelve `DraftPending` (fuera de la lista de §3.2); `readWorkbook` devuelve `projects: []` con `scheduleBook` opcional;
  `ScheduleBook` se excluye de la comparación literal con `importacion-excel.md` hasta T361 (una afirmación de
  `reasons.test.ts` cambió por mandato de la página de cambios §5). T352: tres estilos de Hitos por origen y la validación
  de Estado quedaron para T361. `percentPoints`: «1,234 %» se lee ahora como 1,234 % (coma decimal), no como 1234.
- **No hecho en E1:** cargador del Tablero (`loader.ts`, `FileInfo.kind`), T355 completa.

### Traspaso del bloque E1 → E2 (T354)
- Plan: `02-DOCS/wiki/sdd/plans/pmo-cronograma.md` fila T354 y su «Interfaces»; boceto aprobado
  `progress/img/pmo-cronograma-pantallas/pmo-cronograma-boceto.html` (pantallas 31–35); constitución v2.1.1.
- La API del renderer ya está lista: `Client.scheduleImport.inspect/apply`, `Client.import.status/undo` (`source`),
  `Client.schedule.exportExcel`. E2 monta en `ScheduleTab` el botón «Exportar a Excel» (patrón `useSchedulePdf`/
  `PrintButton`, «Preparando…») y «Importar cronograma desde Excel» con la vista previa de cinco grupos.
- Para la vista previa: `ScheduleImportPreview.bookProjectId` ya llega recortado; mostrar los grupos truncados con su
  cuenta (`truncated`); confirmaciones `projectIdMismatch`/`firstTaskWithReference` con los textos de
  `schedule-import/reasons.ts` (`confirmProjectIdMismatch`, `confirmFirstTaskWithReference`).
- **Abiertos:** los de C/D, más T343 por aprobar, la nota de §5.3 en el formato y los estilos de Hitos de T352 (T361).

## Bloque E2 (T354): importar y exportar el cronograma en la pestaña — 2026-12-09
- **Hecho (sin commit, a la espera de «Apruebo y commit»):** `ScheduleExcel.tsx` (`useScheduleExcel`, botón «Exportar
  cronograma a Excel» con «Preparando…», inhabilitado sin tareas, aviso «Cronograma exportado exitosamente», errores
  técnicos con texto general) y `ScheduleImport.tsx` (`useScheduleImport`, `ImportButton`, vista previa con los cinco
  grupos abiertos y `truncated` sumado a la cuenta, `ConfirmDialog` con `confirmProjectIdMismatch` y
  `confirmFirstTaskWithReference` (las dos juntas, una sola confirmación), «Importando…», resultado con foco al
  encabezado, «Deshacer importación» con `UndoDialog` compartido, `DraftPending` y demás rechazos con `safe`/`looksTechnical`).
  `ScheduleTab` monta ambos; la pantalla de importar reemplaza el cuerpo (`div hidden`, el borrador sigue vivo).
  Tras aplicar o deshacer se relee el proyecto (`reload` → `markSaved` + `onSaved`).
- **Desviaciones:** el plan dice `ScheduleImport({ client, projectId, onApplied })`; se dividió en hook + botón +
  pantallas porque el botón vive en la barra y la vista previa reemplaza el cuerpo. El botón se llama «Exportar
  cronograma a Excel» (boceto aprobado), no «Exportar a Excel» (choca con el del proyecto). La oferta de deshacer
  también aparece como aviso en la pestaña (no solo en el resultado); `savedTick` la reevalúa tras cada guardado (CR-34).
- **Pruebas:** `ScheduleImport.test.tsx` 39 pruebas (36 en rojo antes del código), CR-32, CR-40, CR-19, CR-34,
  `DraftPending`, teclado, axe 0. `schedule-test-utils.tsx` ganó espías de exportExcel/inspect/apply/status/undo/get.
- **Revisión (un revisor, lentes corrección y seguridad/datos):** 0 altos, 2 medios, 4 bajos. **Corregido:** si `reload`
  falla tras importar, guardar queda bloqueado con aviso (pisaba lo importado); `draft.flush()` antes de leer el libro
  (lo tecleado sin persistir ahora llega como borrador y da `DraftPending`); el foco vuelve al botón al cerrar. Pruebas
  añadidas. **Aceptado, sin cambio:** `apply` en vuelo con la pestaña desmontada no relee el proyecto (al volver se
  recarga y se ofrece deshacer); el diálogo de deshacer reaparece si la oferta vuelve a true; un fallo de `inspect` desde
  una vista previa caducada la deja sin marca de caducada (otro apply da PreviewExpired, sin daño); «Elegir otro
  archivo» desmonta la vista previa mientras lee (el foco salta al encabezado al volver).
- **Proceso:** `rsc risk` no se ejecutó (se cuelga): nivel 1 a mano. No se vio en una ventana real de Electron.
- **Puertas:** vitest `src/modules/pmo src/main src/shared src/renderer` ✅ (117 archivos, 2 587 pruebas, 2 omitidas) ·
  `tsc --noEmit` ✅ · `eslint --max-warnings 0 .` ✅ · `prettier --check src e2e` ✅.
- **Aprobación:** el usuario aprobó el bloque y el commit en el chat («apruebo»).

### Traspaso del bloque E2 → F (T355–T359)
- Plan: `02-DOCS/wiki/sdd/plans/pmo-cronograma.md`; constitución v2.1.1; sesión nueva, misma rama/worktree.
- La interfaz de importar/exportar del cronograma ya está en la pestaña; F toca el Tablero (`loader.ts`,
  `FileInfo.kind = 'cronograma'`, T355), «Mis proyectos» y Recuperar.
- **Abiertos:** los de C/D/E1, más ver la pestaña en Electron real (importar con libro real, PDF/Excel).

## Bloque F (T355–T359): el Tablero con el cronograma — 2026-12-09
- **Hecho (sin commit, a la espera de «Apruebo y commit»):**
  - T355: `FileInfo.kind: 'proyectos' | 'cronograma'` (`model.ts`, `normalize.ts`); el lector ya reconocía el libro de
    cronograma desde T353 (`scheduleBook`), así que T355 fue el campo, el cargador y las pruebas CR-45 (libro 25 heredado
    y exportado → ni proyecto, ni ilegible, ni aviso; «Proyectos» + «Cronograma» → portafolio; con imagen → «no se pudo
    leer», Q-5). Una carpeta con solo un libro de cronograma lista el archivo (no cae en «sin lectura»).
  - T356: `ProjectContent.scheduleDigest` (`null` en libros y copias v1; `digest(data.schedule)` en v2, aunque no tenga
    tareas). Constructores: `read-workbook.ts`, `normalize.ts` (+ pruebas y `import/test-generator.ts`).
  - T357: `resolveVigentes(projects, cutoff)` en `aggregate.ts`, llamada desde `computeAll` (todos los agregados) y
    memorizada en `useResolvedProjects` (`usePortfolio.ts`) para `PortfolioScreen`/`ProjectTab`. `vigentesSource`
    `{cutoff, milestones, progress}` evita resolver dos veces con el mismo corte. Golden con corte = hoy: con
    cronograma, solo referencia y sin nada, igual que `projects.get`.
  - T358: `perf.perf.ts`, 200 copias v2 × 250 tareas (13 hitos cada una): carga en frío + vigentes + agregados 1 466 ms
    (≤ 5 s; meta 3,5 s ✅), esquema 1 764–2 069 ms (≤ 2,5 s), digest por IPC 638 KiB (≤ 1 MiB). **Con 25 hitos por
    proyecto (1 de cada 10 tareas) el digest llega a 1,19 MiB: pasa el presupuesto**; cada hito pesa ~240 B (cabe ~21
    hitos por proyecto con 200 proyectos). Decidir si importa o se recorta el digest.
  - T359: `DataTab`: Formato «Libro de cronograma (.xlsx)», frase «Libro de cronograma: no se muestra en el Tablero.»,
    Proyectos y Rango «—» (`role="img"`, «Sin dato»), axe 0.
- **Desviaciones:** `useResolvedProjects` recibe el corte porque este vive en el estado de la pantalla, no en
  `usePortfolio`. «Contador de Datos solo cuenta `kind = proyectos`»: se siguió el boceto aprobado (el contador
  «Archivos leídos» incluye los libros de cronograma, 4 de 4) y el contador de avisos no cambia; ambigüedad del plan.
  La prueba de golden 4c rechazó «2,5 s» en un título de prueba (se reescribió).
- **R12 (CR-45 frente a Q-5) sigue abierto:** se siguió el done-check de T355 (libro con imagen → «no se pudo leer»).
  Si el libro 25 real trae logo, falla CR-45; decide el responsable con el libro real (P-1).
- **Puertas:** vitest `src/modules/pmo src/main src/shared src/renderer` ✅ (117 archivos, 2 613 pruebas, 2 omitidas) ·
  `tsc --noEmit` ✅ · `eslint --max-warnings 0 .` ✅ · `prettier --check src e2e` ✅ · `npm run perf -- …/portfolio/perf.perf.ts` ✅.
- **Proceso:** `rsc risk` no se ejecutó: nivel 1 a mano. Rojo ejecutado en T355 (4 fallos), T356 (4), T357 (4; golden
  con mutante: 2), T359 (1). Un revisor (corrección y seguridad/datos): 0 altos, 0 medios, 1 bajo. 5 mutantes suyos
  detectados. **Aceptado, sin cambio:** el atajo de `resolveVigentes` confía en `vigentesSource` (solo lo pone esa
  función); `useResolvedProjects` solo cubierto de forma indirecta.

### Traspaso del bloque F → G (T360–T365)
- Plan: `02-DOCS/wiki/sdd/plans/pmo-cronograma.md`; constitución v2.1.1; sesión nueva, misma rama/worktree.
- G: e2e (T360, incluye ver el Tablero restaurado tras deshacer y la fila de Datos), fusión de formatos (T361: reflejar
  `FileInfo.kind` y el digest), capturas (T362), etc. El Tablero ya lee el cronograma; `PortfolioProject.vigentesSource`
  existe solo tras `resolveVigentes`.
- **Abiertos:** los de C/D/E1/E2, R12, el presupuesto del digest con muchos hitos y la medida real de arranque (T365).
- **Decisión 2026-12-09 (digest por IPC):** se acepta el límite de 1 MiB (válido hasta ~21 hitos por proyecto con 200
  proyectos); sin recorte. Ver `decisions.md`.

## Bloque G (T360–T365): e2e, formatos, capturas, arranque con migración — 2026-12-09
- **Hecho (sin commit, a la espera de «Apruebo y commit»):**
  - T360: `e2e/cronograma.e2e.ts` (+ `cronograma-helpers.ts`), app Electron real y sin red: crear tareas, Resumen, fijar línea base, importar el libro 25 sintético (`full`) con vista previa, deshacer y ver el Tablero (pestaña Proyecto › Hitos) igual que antes, PDF de las 4 vistas (horizontal; los 4 archivos distintos), anchos 1440/768/375 sin desborde, cierre forzado con una tarea sin guardar (CR-48: la tarea y el último campo vuelven como borrador; lo guardado no cambia) y detector de red (0 intentos del principal, 0 peticiones fuera de `file:`/`data:`/`blob:`; CR-50). Mutantes propios detectados: PDF vertical, guardado esperado distinto, foco sin contorno.
  - T361: fusión en `pmo/formato-excel-pulse.md`, `formato-lectura-portafolio.md` e `importacion-excel.md` (cada uno con su sección «Cambios por pmo-cronograma» y línea en Revisiones); incluye `FileInfo.kind` y `ProjectContent.scheduleDigest` (límite de 1 MiB aceptado, decisión 2026-12-09).
  - T362: 54 capturas fechadas (`img/pmo-cronograma-pantallas/app-2026-12-09-<n.º boceto>-<pantalla>-<ancho>.png`, 18 pantallas × 3 anchos; `e2e/cronograma.shots.ts`) y recorrido con teclado automatizado (CR-49: cada vista, editor de tarea y línea base; todo alcanzable con Tab, con contorno o sombra, Escape devuelve el foco).
  - T365: `e2e/arranque.e2e.ts` ampliado: base v2 → v3, un solo `pulse.antes-v3-*.db` (es la v2 intacta, mismas tablas), 2,7–5,3 s en el primer arranque (una vez 5 313 ms con el equipo en frío; 2,7–3,5 s en las demás corridas), segundo arranque 2,9–3,5 s sin otro respaldo. La prueba salió verde al primer intento porque T318/T319 ya existen: no hubo rojo ejecutado (la aserción del respaldo fue la que habría fallado sin ellos).
  - **e2e viejos rotos por C/D, arreglados:** `seedScada` ya no guarda hitos (son de solo lectura, D-6); `guardado` sin la pestaña Hitos; `importacion` sin hito previo en la app (se pierde la aserción «hito distinto»); `seguridad` 27 → 31 operaciones. Suite completa: 14 archivos, 45 pruebas verdes.
- **Diferencias con el boceto (T362; comparados a vista: 10-guardado 1440, 21-gantt 768, 32-import-vista-previa 375; el resto por estructura):**
  1. La vista previa de la importación real va dentro de la pestaña (con cabecera del proyecto y pestañas) y no en una pantalla propia «Proyecto · Cronograma · Importación» con título; arriba no hay las 6 fichas de cifras («El libro trae 18 tareas…»): las cifras están en la barra inferior. **A decidir por el responsable.**
  2. Los datos de la prueba son otros (2 tareas, sin base) → salud «Crítico» con 0 % de avance y aviso de parámetros por defecto; el boceto muestra 14 tareas y base v1. Es contenido, no diseño.
  3. Sin diferencias de estructura en la Tabla, el Gantt (leyenda, carriles por fase, línea de corte, ayuda de teclado) ni los diálogos. En el boceto el eje del Gantt a 768 px solapa «SEP 2026» con «OCT»; la app real no.
  - No se capturó 07-primera-tarea (el proyecto de prueba no tiene referencias) ni los estados de error/tope; siguen cubiertos por pruebas de componentes.
- **Pendiente:** T363 (prueba manual del responsable): preparada la lista en `pmo-cronograma-prueba-manual.md`, sin veredicto. T364 (cierre `verify`: matriz CR-01..CR-50, cobertura, `npm audit`, `perf`) **no se hizo**: depende de T363.
- **Puertas:** vitest `src/modules/pmo src/main src/shared src/renderer` ✅ (117 archivos, 2 614 pruebas, 2 omitidas; una primera corrida con el equipo cargado dio 2 fallos por tiempo —zipBomb 20 s y un borrador de TaskTable— que pasan solos y en la segunda corrida completa) · `tsc` ✅ · `eslint --max-warnings 0 .` ✅ · `prettier --check src e2e` ✅ · `npm run e2e` ✅ (antes de los dos retoques finales; después, cronograma y arranque ✅).
- **Proceso:** `rsc risk` no se ejecutó: nivel 1 a mano (solo e2e y documentos). Un revisor (pruebas como evidencia): 0 altos, 4 medios, 4 bajos. **Arreglados:** PDF distinto por vista; respaldo comprobado (v2, mismas tablas). **Aceptados, sin cambio:** el PDF no se lee por dentro (nombre, corte y base: cubierto por `SchedulePrint.test.tsx`, no por el e2e); CR-34 no prueba «Deshacer deja de ofrecerse» ni la copia publicada (pruebas de servicio); el foco acepta cualquier sombra; `page.on('request')` no ve la carga inicial (la cubre el detector del principal y `performance` resources); CR-50 solo en el recorrido principal; `isLocal` admite `devtools:`/`chrome-extension:` como en `sin-red`.
- **Abiertos:** R12 (CR-45 frente a Q-5, libro 25 real con logo, P-1); el contador «Archivos leídos» incluye los libros de cronograma (boceto) aunque el plan diga lo contrario; diferencia 1 del boceto.

### Previo de T364 (2026-12-09, sin cierre)
- `npm audit --omit=dev`: **1 alta**, `unzipper` ≤ 0.12.3 (Zip Slip, GHSA-2756-j7rr-9464), que entra por `exceljs`; el arreglo propuesto es `exceljs@1.7.0` (cambio rompedor). Más 2 moderadas (`glob`, `uuid`, misma cadena). T364 pide «sin altas»: **decide el responsable** (actualizar/anular la dependencia o aceptar el riesgo: la app solo lee libros en memoria, no extrae a disco).
- `npm run perf`: la primera corrida falló por poco (esquema 2 522 ms contra 2 500; importación 6,1 s contra 5 s) con el equipo cargado; la segunda, 8 de 8 en verde.
- Cobertura (`vitest --coverage`): la corrida con instrumentación agota el tiempo en 2 pruebas de libros zip (zipBomb, 20 s) y no dio cifras útiles; sin resolver. T364 sigue sin hacerse.

### Cierre T364 (`verify`) — 2026-12-09
**Veredicto: listo para aprobar, con una excepción pendiente de tu decisión (la vulnerabilidad alta de `unzipper`).**
- Prueba manual T363: pasa (responsable, 2026-12-09).
- Puertas: vitest `src/modules/pmo src/main src/shared src/renderer` 117 archivos, 2 614 pruebas ✅ · `tsc` ✅ · `eslint --max-warnings 0 .` ✅ · `prettier --check src e2e` ✅ · `npm run e2e` 14 archivos, 45 pruebas ✅ · `npm run perf` 8 de 8 ✅ (en una corrida con el equipo cargado falló por 22 ms y por 1,1 s; ver «Previo de T364»).
- Cobertura (v8, corrida de las carpetas del cronograma con tiempo ampliado): `schedule/` 99,4 % · `schedule-import/` 97,6 % · `export/` 98,0 % · `migrations.ts` 95,6 % · `publisher.ts` 94,6 % · `published-copy.ts` 95,2 % (todo ≥ 80 %). La corrida completa con cobertura agota el tiempo en 2 pruebas de libros zip (20 s) por la instrumentación; con `--testTimeout=120000` pasan.
- Fixtures de todas las versiones: `fixtures/` trae `base-v2`, `copia-publicada-v1/v2`, `excel-exportado-v1/v2`, `excel-cronograma-v1`, `excel-original-estilo`; las leen sus pruebas (suite verde).
- Plan de vuelta atrás: el respaldo `pulse.antes-v3-*.db` lo comprueba `e2e/arranque.e2e.ts` (T365: es la v2 intacta).
- **`npm audit --omit=dev`: 1 alta** (`unzipper` ≤ 0.12.3 vía `exceljs`). Se probó el override a `^0.12.5` y **rompe el build** de la app (importa `@aws-sdk/client-s3`, que no está), así que se revirtió (`413d89e`). Opciones: aceptar el riesgo (la app solo lee libros en memoria; `unzipper` solo lo usa el lector por streaming de `exceljs`, que no se usa), o pasar `@aws-sdk/client-s3` como externo en el build y probar. **Decide el responsable.**
- Abiertos: ninguno de R12 (cerrado el 2026-12-10: el libro 25 real traía logo y se leyó, CR-45 se cumple); contador «Archivos leídos» incluye libros de cronograma; diferencia 1 del boceto (vista previa de la importación dentro de la pestaña).
- **Matriz CR → tareas** (la del plan; cada tarea está hecha y su prueba pasa en las puertas de arriba; no se ejecutó una prueba por criterio de forma aislada):

| CR | Tareas |
|---|---|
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
