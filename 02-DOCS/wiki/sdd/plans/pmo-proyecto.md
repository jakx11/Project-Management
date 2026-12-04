---
type: plan
title: Plan — Núcleo PMO · Proyecto y gobierno
description: Plan técnico de pmo-proyecto a nivel de estructura — componentes, contratos, datos, pruebas, orden y riesgos.
tags: [sdd, plan, pmo]
timestamp: 2026-12-02T23:59:00Z
topic: sdd
slug: pmo-proyecto
status: approved
---

# Plan — Núcleo PMO · Proyecto y gobierno

> Spec: [../specs/pmo-proyecto.md](../specs/pmo-proyecto.md) · Constitución: [../constitution.md](../constitution.md) v2.0.0 ·
> Diseño: [`DESIGN.md`](../../../../DESIGN.md) + [boceto aprobado](../../design/bocetos/pmo-proyecto.html) · Estado: **aprobado** (2026-12-04)
> Última actualización: 2026-12-04 (ajustes de `analyze`: entrega directo a `main`, hoja Parámetros, T030 y
> done-checks de reglas, rechazos y migración fallida)

Este plan dice **cómo** se construye. No trae código: los contratos se escriben en pseudotipos y la sintaxis
concreta la deciden las skills de stack (`electron`, `react`, `typescript`, `testing-web`, `sqlite-turso`,
`accessibility`) en `implement`.

## 0. Restricciones globales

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

## 1. Contexto y restricciones

- **Lo que más pesa en el diseño:** CA-03/CA-22/CA-27 (cálculo de nivel y recálculo por parámetros),
  CA-17/CA-18 (publicación con cola y recuperación), CA-25/CA-26 (ID sin servidor), CA-16 (borradores),
  CA-24/CA-32 (exportación PULSE), CA-19 (migraciones y fixtures).
- **No funcionales:** arranque ≤ 5 s; 1 persona por base (sin escritura concurrente desde otras máquinas);
  carpeta del equipo puede faltar en cualquier momento (OneDrive detenido, sin permiso, disco lleno).
- **Fuera de alcance (no tocar):** importación de Excel (`pmo-importacion`), Portafolio (`pmo-portafolio`),
  cronograma, transferencia/cierre, clasificación de cambios, módulo de Plantas, editar cortes fijos, permisos.

## 2. Arquitectura

```text
┌──────────────────────── Proceso de interfaz (renderer, sin Node) ─────────────────────────┐
│  UI React (pantallas PMO)  ──usa──▶  Dominio PULSE (funciones puras, sin E/S)            │
│        │  window.pulse.* (solo vía preload)                                               │
└────────┼──────────────────────────────────────────────────────────────────────────────────┘
         │ IPC invoke/handle, argumentos validados
┌────────▼──────────────────────── Proceso principal (Node) ────────────────────────────────┐
│  Servicio de proyectos ──▶ Repositorio SQLite (+ migraciones) ──▶ [pulse.db en datos de usuario]
│        │                                                                                    │
│        ├──▶ Publicador (cola «pendiente») ──▶ [Carpeta del equipo / OneDrive]  (EXTERNO)    │
│        ├──▶ Lector de la carpeta del equipo (IDs, parámetros, recuperación) ◀── [misma]    │
│        ├──▶ Exportador Excel ──▶ [archivo .xlsx elegido por la persona]                     │
│        └──▶ Preferencias (tema, carpeta) ──▶ SQLite                                         │
└────────────────────────────────────────────────────────────────────────────────────────────┘
```

- **Dominio PULSE** (interno, `src/modules/pmo/domain`) — calcula nivel, matriz de PC, próximo PC, RAID,
  escalamiento, salud y beneficios a partir de datos capturados y parámetros. Puro: mismo dato → mismo
  resultado; sin fecha del sistema (recibe `today`).
- **UI React** (interno, `src/modules/pmo/ui` + `src/shared/ui`) — muestra y captura; aplica `DESIGN.md`.
- **Preload** (interno, `src/preload`) — expone `window.pulse` con las operaciones de §3, nada más.
- **Servicio de proyectos** (interno, `src/modules/pmo/main`) — orquesta: guarda en la base, recalcula,
  publica.
- **Repositorio SQLite** (interno, `src/shared/db` + tablas PMO en el módulo) — guarda **solo lo capturado**,
  borradores, preferencias y la instantánea de parámetros usados por proyecto.
- **Publicador** (interno) — escribe la copia de forma atómica; si falla, marca «Pendiente de publicar» y
  reintenta.
- **Lector de la carpeta del equipo** (interno, `src/shared/team-folder`) — recorre copias y parámetros,
  valida, informa los inválidos.
- **Exportador Excel** (interno, `src/modules/pmo/export`) — libro PULSE + `_meta`.
- **Carpeta del equipo** (externo) — sistema de archivos sincronizado; puede no estar.

**Decisión principal:** **el dominio PULSE es una librería pura y compartida; todo acceso a disco vive en el
proceso principal detrás de una API IPC estrecha; la base guarda solo lo capturado y todo lo calculado se
deriva al leer.** Porqué: (a) el 70 % de los criterios (CA-02 a CA-15, CA-21 a CA-23, CA-27 a CA-29) son
reglas que se prueban como funciones puras, rápido y sin Electron; (b) principio 16 exige que la interfaz no
toque disco; (c) si nada calculado se guarda, un cambio de parámetros (CA-27) o de reglas nunca deja datos
viejos — se recalcula al abrir. La única excepción guardada es la instantánea «parámetros usados + último
nivel» por proyecto, que el spec pide para el aviso de CA-27 y para la copia publicada.

*Alternativa descartada:* guardar los valores calculados en la base para leer más rápido. Con decenas de
proyectos por persona el cálculo cuesta microsegundos; guardarlos agrega un riesgo de datos desfasados sin
beneficio.

## 3. Interfaces y contratos

### 3.1 Dominio PULSE (puro)

```text
classify(data: ClassificationInput, params: TeamParams) -> Classification
  ClassificationInput = { manualFactors: 8 × (1..5 | empty), approvedBudgetUsd?, startDate?, plannedEndDate?,
                          anchors: { cyber, ot, regulatory, continuity } each (1..5 | empty) }
  Classification = Unclassified { missing: FieldName[] }
                 | Classified { level, weightedScore (2 decimales), levelByScore, levelByAnchors,
                                decidedBy: "score" | AnchorName, budgetScore, durationScore, durationMonths }
  - presupuesto y duración: valor en el corte → puntaje menor; meses = días ÷ 30 a un decimal
  - ancla vacía no eleva; las 4 vacías → Unclassified; falta factor/presupuesto/fecha → Unclassified con nombres
  - pesos que no suman 100 → Unclassified { missing: ["pesos"] } con aviso

controlPoints(level, anchors, benefits: Benefit[]) -> ControlPoint[7]
  ControlPoint = { n: 1..7, phase, name, applies: bool, notApplicableReason?, mode: "Ágil"|"Breve"|"Formal",
                   approvers: string, cyberOtVeto: bool }
  - reglas de Comportamiento §Puntos de Control y Anexo C, tal cual

nextControlPoint(points, decisions) -> { n, plannedDate, blockedByVeto: bool } | AllApproved
  - un PC con conformidad «Veto» no cuenta como aprobado: sigue siendo el próximo, con blockedByVeto = true
    («Bloqueado por veto Ciber/OT»); suposición del spec del 2026-12-04
riskLevel(risk, projectLevel) -> { score?, level?: "Bajo"|"Medio"|"Alto", escalation: string[] }
health(project, today) -> { status: "Saludable"|"Atención"|"Crítico", cause?, signals: Signal[4] }
  Signal = { name, status | NotComputed { missing }, reason: string }
benefitProgress(baseline?, target?, actual?) -> percent (0..100) | empty
isMonetaryBenefit(type) -> bool   (Ahorro de costos, Incremento de margen, Prevención de pérdidas)
levelChangeNotice(previous: Snapshot, current: Classification) -> string | none   (CA-27)
```

### 3.2 API del preload (`window.pulse`) — única puerta de la interfaz al disco

Toda respuesta es `Ok<T> | Err { code, message }` con `message` en español. El proceso principal valida cada
argumento contra el esquema del contrato antes de actuar.

```text
setup.getState() -> { teamFolder?: path, teamFolderAvailable: bool, theme: "dark"|"light", author,
                      dbState: "ok" | "MigrationFailed", dbError?: string }
setup.chooseTeamFolder() -> path | Cancelled               (diálogo nativo; se guarda una vez)
setup.setTheme(theme) -> ok
projects.list() -> ProjectSummary[]                        (ID, nombre, nivel, salud, estado de publicación)
projects.proposeId() -> "P-###" | Err(NoTeamFolder)        (CA-25)
projects.create(id, generalData) -> Project | Err(InvalidId | DuplicateId | NoTeamFolder)
projects.get(id) -> Project + { publication: "Publicado"|"Pendiente de publicar", notices: string[] }
projects.update(id, section, rows) -> Project | Err(Validation[])   (una sección: general, clasificación,
                                                                       pc, hitos, raid, pruebas, beneficios)
projects.reassignId(oldId, newId) -> ok | Err   (solo si hay choque de IDs publicado, CA-26)
drafts.save(formKey, fieldValues) -> ok        (por campo, al cambiar; CA-16)
drafts.get(formKey) -> fieldValues | none ;  drafts.discard(formKey)
params.get() -> { params, source: "equipo"|"por defecto (Anexo A)" }      (CA-28)
params.save(params) -> ok | Err(WeightsNot100 | OutOfRange)   (la UI avisa antes; afecta a todo el equipo)
export.toExcel(id) -> savedPath | Cancelled | Err(CannotWrite)            (CA-24, CA-32)
recovery.scan() -> { found: ProjectRef[], conflicts: Id[], invalid: { file, reason }[] }
recovery.apply(ids, replaceConflicts: Id[]) -> restoredCount              (CA-18)
teamFolder.problems() -> { file, reason }[]     (copias ilegibles, otro módulo, versión desconocida, IDs duplicados)
```

### 3.3 Copia publicada (formato v1)

```text
<carpeta del equipo>/<subcarpeta propia opcional>/pmo-proyecto/<ID>.json      (escritura atómica: temporal + renombrar)
{ meta: { module: "pmo-proyecto", schemaVersion: 1, projectId, author, publishedAt (ISO), appVersion },
  paramsUsed: TeamParams, computed: { level, weightedScore, health, nextControlPoint },   ← solo para lectores
  data: { general, classification, controlPoints[], milestones[], raid[], tests[], benefits[] } }
```

- `data` es la fuente para recuperar (CA-18); `computed` es informativo para el futuro Portafolio y nunca se
  lee de vuelta como verdad.
- Lector: rechaza `module` distinto, `schemaVersion` desconocida o JSON inválido → `{ file, reason }`.
- *Por qué JSON y no `.xlsx` o `.db`:* legible por el Portafolio sin abrir SQLite (una base en OneDrive se
  daña), validable por esquema, versionable y sin fórmulas.

### 3.4 Parámetros del equipo

`<carpeta del equipo>/parametros-equipo.json` con `{ meta: { schemaVersion: 1, savedBy, savedAt }, weights,
budgetRanges[4], durationRanges[4] }`. Si falta o es inválido → Anexo A + aviso.

### 3.5 Excel exportado (formato v1)

Hojas y encabezados copiados de la plantilla del libro de portafolio PULSE (paquete §3.1), una fila por
registro; valores calculados (nivel, puntaje, % avance, nivel de escalamiento) como **valores**, no fórmulas.
8.ª hoja visible **Parámetros**: la instantánea `paramsSnapshot` del proyecto (rangos de Presupuesto y
Duración, pesos de los 10 factores) con la estructura de la hoja Parámetros del libro PULSE (CA-33).
Hoja `_meta` oculta: `schemaVersion=1`, `type=pmo-proyecto`, `projectId`, `author`, `generatedAt`.
La lista exacta de hojas, columnas y campo de origen vive en la página del wiki
`02-DOCS/wiki/pmo/formato-excel-pulse.md` (principio 24), escrita en T030 antes de T017; el código la copia.

## 4. Modelo de datos y flujo

**Entidades (base local)**

- **Project** — id `P-###` (inmutable), nombre y datos generales (Dueño del Negocio, Socio de Negocio de TI,
  Gerente, Patrocinador, Ubicación, Fase actual, Estado, fechas, presupuestos, % avance, Comentario de
  estatus, Tipo), `publicationStatus`, `lastPublishedAt`, `paramsSnapshot` + `lastLevel`.
- **Classification** — 1:1 con Project: 8 factores y 4 anclas (cada uno 1..5 o vacío).
- **ControlPointRecord** — 7 por Project: fecha planificada, real, decisión, quién aprueba (texto
  capturado), conformidad Ciber/OT, observaciones. Modo y aprobadores sugeridos salen del dominio.
- **Milestone**, **RaidItem** (tipo, P, I, ancla afectada, responsable, mitigación, disparador, contingencia,
  revisión, estado), **TestCase**, **Benefit** — N por Project, con los campos del paquete §3.1.
- **Draft** — `formKey`, valores por campo, fecha.
- **Preference** — carpeta del equipo, subcarpeta, tema.
- **SchemaVersion** — una fila; la migración la lee al abrir.

**Autor:** el usuario de Windows de la sesión (sin datos personales nuevos que capturar).

**Flujo principal** (CA-01: crear, guardar, cerrar, reabrir, copia publicada)

1. La UI pide `projects.proposeId()` → el lector recorre `pmo-proyecto/*.json` de la carpeta y subcarpetas +
   la base → devuelve el siguiente libre.
2. La persona confirma; `projects.create` valida formato `P-###` y unicidad → transacción en SQLite.
3. Cada edición de campo va a `drafts.save` (borrador); al confirmar la sección, `projects.update` escribe
   la sección y borra el borrador en **una transacción**.
4. Tras el commit, el servicio recalcula con el dominio, guarda `paramsSnapshot`/`lastLevel` y pide al
   publicador la copia.
5. Publicador: escribe temporal + renombra. Éxito → «Publicado». Fallo → «Pendiente de publicar»; reintenta
   al volver la carpeta (comprobación al enfocar la app y cada 60 s) (CA-17).
6. Al reabrir, `projects.get` lee de SQLite; el dominio calcula todo lo mostrado.

- **Consistencia:** la base es la verdad y es transaccional por sección. La copia publicada es eventual
  (puede ir atrás de la base mientras esté «Pendiente»). Nada se pierde si falla la publicación.
- **Migraciones:** esquema v1 nuevo (sin datos previos). El marco de migraciones y la prueba «v0 → v1» se
  construyen igual desde el inicio para cumplir 8a; v0 = base vacía.
- **Migración que falla:** se hace en una transacción; si falla, se deshace, la base no se abre y
  `setup.getState()` devuelve `dbState: "MigrationFailed"` con el motivo; la UI lo dice y ofrece «Recuperar
  mis proyectos» (spec, *Errores*).

## 5. Estrategia de pruebas

Niveles: **unidad** (dominio puro y validadores), **integración** (servicio + SQLite real en archivo temporal +
carpeta del equipo en carpeta temporal), **contrato** (fixtures de copia y Excel), **e2e** (app real) solo
donde el criterio es de la app completa. Nunca se simula SQLite ni el sistema de archivos: se usan reales en
temporales.

| Criterio | Nivel | Qué afirma | Qué se finge |
| --- | --- | --- | --- |
| CA-01 | integración | crear → cerrar base → reabrir → mismos datos; copia con meta completa | carpeta = temporal |
| CA-02, CA-03, CA-04, CA-05, CA-22 | unidad | puntajes, cortes, niveles, «Sin clasificar» con nombres (Anexos A-B) | nada |
| CA-06, CA-07, CA-08, CA-29 | unidad | modos, veto, aplica/no aplica de PC7 | nada |
| CA-09, CA-10 | unidad | nivel por ancla y escalamiento por nivel | nada |
| CA-11, CA-12, CA-13, CA-23 | unidad | señales y salud; `today` fijo | fecha |
| CA-14, CA-21 | unidad | próximo PC, saltando los que no aplican | nada |
| CA-15 | unidad | 100 %, 0 %, vacío | nada |
| CA-16 | integración + e2e | borrador por campo sobrevive a cierre forzado del proceso | — |
| CA-17 | integración | carpeta ausente → «Pendiente»; vuelve → publica y «Publicado» | carpeta que aparece/desaparece |
| CA-18 | integración | 3 copias → base vacía reconstruida; conflicto pregunta (no reemplaza sin `replaceConflicts`) | carpeta temporal |
| CA-19 | contrato + integración | fixtures v1 de copia y Excel se leen; migración v0→v1 sin pérdida | nada |
| CA-25, CA-26 | integración | `P-018` con `P-003`/`P-017` en subcarpetas; `P-001` vacía; choque visible y reasignable | carpeta temporal |
| CA-27, CA-28 | integración | recálculo 3,70 → 3,80 con aviso exacto; Anexo A + aviso sin archivo | archivo de parámetros |
| CA-30 | e2e | primera apertura oscura; cambia a claro y persiste | perfil de usuario temporal |
| CA-32 | integración | cada valor capturado aparece en su hoja/columna PULSE; la base no cambia | archivo destino temporal |
| CA-33 | integración | la hoja Parámetros muestra Impacto 20 % y los rangos usados, iguales a la copia publicada | archivo destino temporal |
| Reglas sin CA (`regla:`) | unidad | ancla 5 → Comité en PC3/PC5; Anexo C; veto bloquea el próximo PC; Medio → Atención; «Pendiente» en fases finales; meta = línea base | nada |
| Casos borde (`rechazo:`) | integración | 4 rechazos con motivo en español y sin escritura | nada |
| Migración que falla | integración | error forzado → base sin cambios y `MigrationFailed` | migración que lanza error |
| CA-24, CA-20, CA-31 | manual | Excel abre sin reparación; teclado y estado con texto; sin red | — (evidencia con fecha en `progress/pmo-proyecto.md`) |
| Revisión anti-slop (principios §anti-slop) | revisión con capturas | las 6 preguntas por pantalla a 375, 768 y 1440 px en los dos modos; evidencia en `progress/pmo-proyecto.md` | — |
| Seguridad Electron (16) | e2e | `require`/`process` no existen en la interfaz; argumentos inválidos al IPC se rechazan | — |
| Sin red (17, CA-31) | e2e | ninguna petición sale de `file://`/`app://` durante el recorrido | — |
| Arranque ≤ 5 s (21) | e2e | tiempo hasta la lista de proyectos | — |

- Cada prueba lleva en su nombre el código del criterio (`CA-xx`), como pide el spec.
- **Línea e2e:** solo lo que necesita Electron real (borrador tras cierre forzado, tema persistente, seguridad,
  sin red, arranque). Todo lo demás va por debajo para que sea rápido.
- **Accesibilidad automática:** auditoría axe sobre cada pantalla en pruebas de componente; complementa CA-20.

## 6. Orden y dependencias

1. **Esqueleto del proyecto** — Electron + React + TS strict, ESLint/Prettier, Vitest con cobertura, carpetas
   `src/modules/pmo`, `src/shared`, `src/preload`; ventana segura (16) y CSP; fuentes Plex empaquetadas.
   Depende de: nada — serial. *Incluye el spike del driver SQLite (R-1).*
2. **Dominio: clasificación** (CA-02-05, CA-22, pesos) — depende de 1 — paralelizable con 3-6.
3. **Dominio: Puntos de Control y próximo PC** (CA-06-08, CA-14, CA-21, CA-29) — depende de 2 (nivel).
4. **Dominio: RAID y escalamiento** (CA-09-10) — depende de 1 — paralelizable.
5. **Dominio: salud** (CA-11-13, CA-23) — depende de 4.
6. **Dominio: beneficios** (CA-15) — depende de 1 — paralelizable.
7. **Base SQLite + marco de migraciones + repositorio** (CA-19 parte base) — depende de 1 — paralelizable con 2-6.
8. **Carpeta del equipo: lector, validación, propuesta de ID, choques, parámetros** (CA-25-28) — depende de 2, 7.
9. **Publicador con cola «Pendiente»** + formato v1 y fixture (CA-01, CA-17, CA-19 parte copia) — depende de 7, 8.
10. **Recuperación** (CA-18) — depende de 8, 9.
11. **Exportador Excel** + hoja Parámetros + fixture (CA-24, CA-32, CA-33, CA-19 parte Excel) — depende de
    2-7, de los parámetros del equipo (T014) y de la página del wiki del formato (T030).
12. **IPC + preload tipados y validados** — depende de 7-11.
13. **UI: shell, tema, primera ejecución (carpeta)** (CA-30) — depende de 12.
14. **UI: pantalla del proyecto** según el boceto, borradores por campo (CA-16, CA-20) — depende de 13.
    Cada paso de UI (13, 14, 15) termina con la revisión anti-slop de 6 preguntas.
15. **UI: secciones de captura (clasificación, PC, hitos, RAID, pruebas, beneficios), parámetros del
    equipo, recuperar, exportar** — depende de 14.
16. **e2e y verificaciones manuales** (CA-20, CA-24, CA-31, arranque, sin red) — depende de 15.

- **Paralelo seguro:** 2, 4, 6 y 7 (archivos disjuntos). 11 puede ir junto a 9-10.
- **Orden duro:** 1 primero (sin runner no hay TDD); dominio antes que servicios; IPC antes que UI.

## 7. Riesgos y decisiones abiertas

| # | Riesgo | Disparador | Impacto | Mitigación |
| --- | --- | --- | --- | --- |
| R-1 | El driver SQLite nativo no compila o no empaqueta para Electron en el equipo corporativo | Tarea 1 | Alto: bloquea toda la persistencia | Spike en la tarea 1: instalar, reconstruir para Electron y empaquetar un instalador de prueba **antes** del resto. Plan B: `node:sqlite` integrado en el Node de Electron (sin módulo nativo). |
| R-2 | OneDrive en estado raro: archivos «solo en la nube», sincronización a medias, copia vieja | Leer copias/parámetros | Medio: ID propuesto repetido o parámetros viejos | Escritura atómica; lector tolera archivos no descargados (los lista con motivo); choque de IDs visible (CA-26). |
| R-3 | La política de TI bloquea instaladores sin firma o escritura en la carpeta de datos | Primer instalador | Alto para la entrega | Preguntar a TI temprano; instalador por usuario (sin admin). Firmar queda como decisión abierta. |
| R-4 | Exportación no idéntica a la plantilla PULSE (encabezados, orden) | CA-24/CA-32 | Medio | Copiar encabezados de la plantilla real a una constante probada; fixture comparado celda a celda. |
| R-5 | Borrador por campo pierde datos si el proceso muere entre teclas | CA-16 | Bajo | Guardado al cambiar con espera corta (≤ 500 ms) y al perder foco; el spec acepta perder el último campo. |
| R-6 | Las fuentes Plex no cargan sin internet | CA-31 | Bajo | Fuentes dentro del paquete y CSP que prohíbe orígenes remotos; la prueba de red lo detecta. |
| R-7 | Deriva entre reglas del dominio y Tutorial PULSE | Cambios futuros | Medio | Anexos A-C como datos de prueba fijos; nunca se cambian sin cambiar el spec. |

**Decisiones abiertas**

- **Driver SQLite:** recomendado `better-sqlite3` (maduro, síncrono, rápido) con plan B `node:sqlite`. Se
  cierra con el spike de la tarea 1; se registra en `decisions.md` (principio 18).
- **Librería de Excel:** recomendada `exceljs` (MIT, escribe `.xlsx` con hojas ocultas sin Excel instalado). Se
  confirma en la tarea 11 con `npm audit` limpio.
- **Validación de esquemas** (copias, parámetros, argumentos IPC): recomendada `zod` (MIT, tipos TS derivados
  del esquema). Se confirma en la tarea 1.
- **Empaquetado:** Electron Forge (recomendado por la skill `electron`, primera parte) frente a
  electron-builder. Se confirma en la tarea 1. **Firma del instalador:** depende de TI (R-3).
- **Autor = usuario de Windows:** suposición del plan. Si el responsable prefiere el nombre completo, se agrega
  un campo en la primera ejecución.

## Tasks
<!-- generated by tasks on 2026-12-04; IDs are stable, do not renumber -->

Cada tarea se hace con TDD: la prueba con el código del criterio (`CA-xx`) se escribe primero y se ve fallar
(la salida roja queda en `progress/pmo-proyecto.md`); después se hace pasar. «Verde» abajo significa eso.
En la tabla, `\|` es solo el escape de Markdown: el comando real usa `|` (alternativa de la expresión
regular de `-t`). Un done-check con `-t` solo vale si la salida muestra **al menos una prueba ejecutada por
cada criterio citado**; «0 pruebas» es un fallo, no un verde. Las pruebas nombradas `regla:`, `rechazo:` y
`migración falla` se corren **aparte**, con su propio `-t` (por ejemplo `-t "regla:"`), y la salida debe
mostrar **cada una de las pruebas listadas** en la fila; si falta una, la tarea no está hecha aunque el
comando combinado salga en verde.
Riesgo = `npx @ericrisco/rsc risk` sobre las rutas previstas (2026-12-04); `implement` lo recalcula sobre el
diff real.

| ID | [P] | Tarea | Done-check | Depende de | Traza | Riesgo |
| --- | --- | --- | --- | --- | --- | --- |
| T001 |  | Crear el esqueleto: Electron Forge + React + TS `strict`, ESLint/Prettier, Vitest con cobertura, carpetas `src/modules/pmo`, `src/shared`, `src/preload`, zod | `npm run lint && npm run typecheck && npm test -- --coverage` salen con 0 y corre 1 prueba de humo; una entrada en `decisions.md` por cada dependencia nueva; `npm audit --omit=dev` sin hallazgos altos ni críticos | — | §0 (const. 1-2, 5-7, 18) | 1 |
| T002 |  | Probar el driver SQLite (spike R-1): `better-sqlite3` reconstruido para Electron y empaquetado; plan B `node:sqlite` | `npm audit --omit=dev` sin hallazgos altos ni críticos; `npm run make` genera el instalador; la app instalada escribe y lee una fila en la carpeta de datos de usuario; decisión del driver en `decisions.md` | T001 | CA-01, CA-19 (persistencia), const. 18 | 1 |
| T003 |  | Configurar la ventana segura, la CSP sin orígenes remotos y las fuentes Plex empaquetadas | prueba de unidad de las opciones de `BrowserWindow` (`contextIsolation`, `sandbox`, `nodeIntegration: false`) y de la CSP: verde; si las fuentes llegan como dependencia npm, entrada en `decisions.md` y `npm audit --omit=dev` sin altos ni críticos | T001 | CA-31, const. 16-18 | 1 |
| T004 | [P] | Implementar `classify` (puntajes, cortes, anclas, «Sin clasificar», pesos ≠ 100) | `npx vitest run src/modules/pmo/domain -t "CA-0[2-5]\|CA-22"` verde con los 4 casos del Anexo B | T001 | CA-02, CA-03, CA-04, CA-05, CA-22 | 1 |
| T005 |  | Implementar `levelChangeNotice` | `npx vitest run src/modules/pmo/domain -t "CA-27"` verde (3,70 → 3,80, texto exacto) | T004 | CA-27 | 1 |
| T006 |  | Implementar `controlPoints` y `nextControlPoint` | `npx vitest run src/modules/pmo/domain -t "CA-0[678]\|CA-14\|CA-21\|CA-29\|regla:"` verde, con pruebas `regla:` para: ancla 5 → Comité en PC3 y PC5; aprobadores del Anexo C por nivel; PC con «Veto» sigue como próximo con `blockedByVeto` | T004 | CA-06, CA-07, CA-08, CA-14, CA-21, CA-29 | 1 |
| T007 | [P] | Implementar `riskLevel` y el escalamiento por nivel | `npx vitest run src/modules/pmo/domain -t "CA-09\|CA-10"` verde | T001 | CA-09, CA-10 | 1 |
| T008 |  | Implementar `health` con `today` fijo | `npx vitest run src/modules/pmo/domain -t "CA-1[123]\|CA-23\|regla:"` verde, con pruebas `regla:` para: riesgo Medio → Atención; prueba «Pendiente» en Despliegue, Cierre o Realización de Beneficios → Atención | T007 | CA-11, CA-12, CA-13, CA-23 | 1 |
| T009 | [P] | Implementar `benefitProgress` e `isMonetaryBenefit` | `npx vitest run src/modules/pmo/domain -t "CA-15\|regla:"` verde (100 %, 0 %, vacío), con prueba `regla:` meta = línea base → vacío | T001 | CA-15 | 1 |
| T010 | [P] | Crear el esquema v1 y el marco de migraciones con prueba v0 → v1 | `npx vitest run src/shared/db -t "CA-19\|migración falla"` verde sobre SQLite real en archivo temporal; la prueba «migración falla» fuerza un error y comprueba que la base queda sin cambios y se devuelve `MigrationFailed` | T002 | CA-19, spec *Errores* | **2** |
| T011 |  | Implementar el repositorio: proyecto, secciones, borradores, preferencias; una transacción por sección | `npx vitest run src/shared/db src/modules/pmo/main -t "CA-01\|CA-16"` verde (cerrar base → reabrir → mismos datos; el borrador se borra en la misma transacción) | T010 | CA-01, CA-16 | **2** |
| T012 | [P] | Implementar el lector de la carpeta del equipo con validación de esquema y lista de problemas | `npx vitest run src/shared/team-folder` verde: JSON inválido, otro módulo, versión desconocida y archivo no descargado salen con motivo en español | T001 | CA-26, R-2 | 1 |
| T013 |  | Implementar la propuesta de ID, la detección de choques y la reasignación | `npx vitest run src/shared/team-folder src/modules/pmo/main -t "CA-25\|CA-26"` verde (`P-018` con `P-003`/`P-017` en subcarpetas; `P-001` en carpeta vacía) | T011, T012 | CA-25, CA-26 | 1 |
| T014 |  | Implementar los parámetros del equipo: leer, guardar, Anexo A por defecto, instantánea y aviso de cambio | `npx vitest run src/modules/pmo/main -t "CA-27\|CA-28"` verde | T005, T011, T012 | CA-27, CA-28 | 1 |
| T015 |  | Implementar el publicador v1 (temporal + renombrar), la cola «Pendiente de publicar» y el fixture de copia | `npx vitest run src/modules/pmo/main -t "CA-01\|CA-17\|CA-19"` verde con una carpeta que desaparece y vuelve | T006, T008, T011, T012 | CA-01, CA-17, CA-19 | 1 |
| T016 |  | Implementar la recuperación (`scan` / `apply` con conflictos) | `npx vitest run src/modules/pmo/main -t "CA-18"` verde: 3 copias reconstruyen la base; un conflicto no se reemplaza sin `replaceConflicts` | T015 | CA-18 | 1 |
| T017 |  | Implementar el exportador Excel con hojas PULSE, hoja Parámetros, hoja `_meta` oculta y fixture | `npx vitest run src/modules/pmo/export -t "CA-19\|CA-32\|CA-33"` verde (celda a celda contra la página de T030; la base no cambia); entrada de `exceljs` en `decisions.md` y `npm audit --omit=dev` sin altos ni críticos | T004-T009, T011, T014, T030 | CA-19, CA-24, CA-32, CA-33, const. 18 | 1 |
| T018 |  | Implementar el servicio de proyectos: guardar → recalcular → instantánea → publicar | `npx vitest run src/modules/pmo/main -t "CA-01\|rechazo:"` verde de punta a punta con carpeta temporal, con 4 pruebas `rechazo:` (factor fuera de 1-5, probabilidad o impacto fuera de 1-5, fin antes que inicio, presupuesto negativo) que devuelven `Err(Validation[])` con motivo en español y no escriben nada | T006, T008, T013, T014, T015 | CA-01, spec *Casos borde* | 1 |
| T019 |  | Exponer `window.pulse` por IPC tipado y validado | `npx vitest run src/preload src/main` verde: cada operación de §3.2 rechaza argumentos inválidos con `Err` en español; con una migración forzada a fallar, `setup.getState()` devuelve `dbState: "MigrationFailed"` y `dbError` en español | T010, T016, T017, T018 | const. 16; base de todos los CA de UI | 1 |
| T020 | [P] | Hacer y aprobar los bocetos de las demás pantallas: Mis proyectos, primera vez (carpeta), secciones de captura, Parámetros, Recuperar | `node .claude/skills/design/engine/scripts/lint.mjs --app` + `inspect.mjs --app` (misma carpeta, skill `design` instalada en el checkout principal) a 1440/768/390 en los dos modos con 0 FAIL; capturas a 375 px para la revisión de 6 preguntas; aprobación del responsable en `decisions.md` | — | CA-20, CA-30 (referencia aprobada de cada pantalla) | 1 |
| T021 |  | Construir el shell, el tema y la primera ejecución (elegir carpeta) | prueba de componente + axe sin violaciones; revisión anti-slop con capturas en `progress/` | T019, T020 | CA-30 | 1 |
| T022 |  | Construir «Mis proyectos» | prueba de componente (lista, vacío, error, cargando) + axe; revisión anti-slop | T021 | CA-01 | 1 |
| T023 |  | Construir la pantalla del proyecto según el boceto, con borradores por campo | prueba de componente con los datos SCADA del boceto + axe; revisión anti-slop | T021 | CA-16, CA-20 | 1 |
| T024 |  | Construir las secciones de captura: clasificación, PC, hitos, RAID, pruebas, beneficios | pruebas de componente por sección (orden, encabezado fijo, estados) + axe; revisión anti-slop | T023 | CA-02 a CA-15, CA-20 | 1 |
| T025 | [P] | Construir la pantalla de parámetros del equipo | prueba de componente: pesos ≠ 100 se avisan antes de guardar; aviso «afecta a todo el equipo»; axe | T021 | CA-27, CA-28 | 1 |
| T026 |  | Construir recuperar, exportar, la lista de problemas de la carpeta y el aviso de migración fallida | pruebas de componente + axe (incluye `dbState: "MigrationFailed"` → mensaje y botón «Recuperar mis proyectos»); revisión anti-slop | T023 | CA-18, CA-24, CA-26, spec *Errores* | 1 |
| T027 |  | Escribir las pruebas e2e: borrador tras cierre forzado, tema persistente, seguridad, sin red, arranque ≤ 5 s | `npm run e2e` verde con los 5 recorridos | T022-T026 | CA-16, CA-30, CA-31, const. 16 y 21 | 1 |
| T028 |  | Hacer las verificaciones manuales con evidencia fechada | entradas con fecha y capturas en `progress/pmo-proyecto.md` para CA-20, CA-24 y CA-31 | T027 | CA-20, CA-24, CA-31 | 1 |
| T029 |  | Pasar todas las comprobaciones y `verify` | cada fila anterior marcada; `npm run lint`, `npm run typecheck`, `npm test -- --coverage` (≥ 80 % en dominio, base, migraciones, publicación, exportación y lector/validación de la carpeta del equipo) y `npm run build` salen con 0 | todas | todos los CA | — |
| T030 |  | Escribir la página del wiki del formato Excel: cada hoja, cada columna en orden, su campo de origen (o «calculado») y la hoja Parámetros | `02-DOCS/wiki/pmo/formato-excel-pulse.md` existe, enlazada en `02-DOCS/wiki/index.md`, con las 8 hojas visibles + `_meta`, y el responsable la aprueba contra la plantilla PULSE (entrada en `decisions.md`) | — | CA-24, CA-32, CA-33, const. 24 | 0 |

**Cobertura en los dos sentidos:** CA-01 a CA-33 tienen al menos una tarea; toda tarea traza a un criterio o a
un principio de la constitución (T001-T003, T019, T030). Las reglas de *Comportamiento* sin CA se prueban con
pruebas nombradas `regla:` (T006, T008, T009) y los rechazos de *Casos borde* con `rechazo:` (T018).
T030 va en el bloque 4, antes de T017 (los IDs no se renumeran).

### Interfaces por tarea (para quien implemente sin ver el plan)

Las restricciones de §0 valen para todas y no se repiten aquí.

**T004 — Interfaces**
- Produce: `classify(data: ClassificationInput, params: TeamParams) -> Unclassified { missing: FieldName[] } | Classified { level, weightedScore, levelByScore, levelByAnchors, decidedBy: "score" | AnchorName, budgetScore, durationScore, durationMonths }`.
- Reglas: pesos 15/12/12/10/10/10/10/8/8/5; cortes 2,5 y 3,8; meses = días ÷ 30 a un decimal; valor en el corte → puntaje menor; ancla vacía no eleva; las 4 vacías → `Unclassified`.

**T005 — Interfaces**
- Consume: `Classification` (T004). Produce: `levelChangeNotice(previous: { paramsUsed, lastLevel, weightedScore }, current: Classification) -> string | none`.

**T006 — Interfaces**
- Consume: `level` y `anchors` (T004); `isMonetaryBenefit` (T009; si aún no existe, la lista fija Ahorro de costos, Incremento de margen, Prevención de pérdidas).
- Produce: `controlPoints(level, anchors, benefits) -> ControlPoint[7]` con `{ n, phase, name, applies, notApplicableReason?, mode: "Ágil"|"Breve"|"Formal", approvers, cyberOtVeto }`; `nextControlPoint(points, decisions) -> { n, plannedDate } | AllApproved`.

**T007 / T008 — Interfaces**
- `riskLevel(risk, projectLevel) -> { score?, level?: "Bajo"|"Medio"|"Alto", escalation: string[] }` (cortes 7 y 15).
- `health(project, today) -> { status: "Saludable"|"Atención"|"Crítico", cause?, signals: Signal[4] }`; `Signal = { name, status | NotComputed { missing }, reason }`; presupuesto con cortes de 12 y 25 puntos.

**T010 / T011 — Interfaces**
- Tablas: `project`, `classification` (1:1), `control_point` (7 por proyecto), `milestone`, `raid_item`, `test_case`, `benefit`, `draft`, `preference`, `schema_version`. Solo datos capturados + `params_snapshot` y `last_level`.
- Produce: `repo.updateSection(id, section, rows)`, que escribe la sección y borra su borrador en **una** transacción.

**T012 — Interfaces**
- Consume: §3.3 (copia v1) y §3.4 (parámetros). Produce: `readTeamFolder(root) -> { copies: PublishedCopyV1[], problems: { file, reason }[] }`, que recorre `pmo-proyecto/*.json` en la carpeta y sus subcarpetas; `reason` en español para: JSON inválido, `module` distinto, `schemaVersion` desconocida, archivo no descargado.

**T013 — Interfaces**
- Consume: `readTeamFolder` (T012); `repo.listIds()` (T011). Produce: `proposeId() -> "P-###"` (siguiente al más alto; `P-001` si no hay); `findIdConflicts() -> { id, files: string[] }[]`; `reassignId(oldId, newId) -> Ok | Err(InvalidId | DuplicateId | NoConflict)`.

**T014 — Interfaces**
- `<carpeta>/parametros-equipo.json` = `{ meta: { schemaVersion: 1, savedBy, savedAt }, weights, budgetRanges[4], durationRanges[4] }`; sin archivo o inválido → Anexo A + aviso, con `source: "por defecto (Anexo A)"`.

**T015 — Interfaces**
- Produce: `<carpeta>/<subcarpeta?>/pmo-proyecto/<ID>.json` = `{ meta: { module: "pmo-proyecto", schemaVersion: 1, projectId, author, publishedAt, appVersion }, paramsUsed, computed: { level, weightedScore, health, nextControlPoint }, data: { general, classification, controlPoints[], milestones[], raid[], tests[], benefits[] } }`; estado `"Publicado" | "Pendiente de publicar"`; reintento al enfocar la app y cada 60 s.

**T016 — Interfaces**
- Consume: `readTeamFolder` (T012), filtrado por `meta.author` = usuario de la sesión; `PublishedCopyV1.data` (T015) como fuente; `repo` (T011).
- Produce: `recovery.scan() -> { found: ProjectRef[], conflicts: Id[], invalid: { file, reason }[] }`; `recovery.apply(ids, replaceConflicts: Id[]) -> restoredCount`; un ID en `conflicts` que no esté en `replaceConflicts` no se toca.

**T017 — Interfaces**
- Consume: la página `02-DOCS/wiki/pmo/formato-excel-pulse.md` (T030); `paramsSnapshot` del proyecto (T014); las funciones del dominio (T004-T009) para los valores calculados.
- CA-33 se prueba contra `paramsSnapshot`, que es lo mismo que la copia publicada guarda en `paramsUsed` (T015); no hace falta publicar para exportar.
- Hojas: Proyectos, Clasificación, Puntos de Control, Hitos, RAID, Pruebas, Beneficios, Parámetros + `_meta` oculta (`schemaVersion=1`, `type=pmo-proyecto`, `projectId`, `author`, `generatedAt`). Encabezados copiados de la página de T030 a una constante probada; valores, no fórmulas.
- Produce: `exportProjectToXlsx(project, computed, paramsSnapshot, destPath) -> Ok<savedPath> | Err(CannotWrite)`.

**T018 — Interfaces**
- Consume: `repo.updateSection` (T011), `classify`/`controlPoints`/`health` (T004-T008), `proposeId`/`reassignId` (T013), `params.get` y `levelChangeNotice` (T014, T005), `publish(project) -> "Publicado" | "Pendiente de publicar"` (T015).
- Produce: `projects.create/get/update/list` de §3.2. Orden en `update`: validar → transacción (sección + borrar borrador) → recalcular → guardar `paramsSnapshot`/`lastLevel` → publicar. Una validación fallida devuelve `Err(Validation[])` y no escribe nada.

**T019 — Interfaces**
- Produce exactamente las operaciones de §3.2 (`setup.*`, `projects.*`, `drafts.*`, `params.*`, `export.toExcel`, `recovery.*`, `teamFolder.problems`), cada una `Ok<T> | Err { code, message }`.

## Review Workload Forecast

| Dimensión | Pronóstico | Por qué |
| --- | --- | --- |
| Líneas cambiadas | 7.000-10.000 (≈ 45 % pruebas) | 29 tareas; proyecto nuevo desde cero |
| Archivos / áreas | ≈ 90 archivos en 8 áreas: esqueleto, dominio, base, carpeta del equipo, publicación, Excel, IPC, UI | §2 |
| Riesgo | máximo **tier 2**; 2 tareas tier 2 (T010, T011: migraciones) | piden tres revisores y aprobación humana |
| Entrega sugerida | **6 bloques de commits directo en `main`** (constitución, principio 13), sin PR; cada tarea pasa su revisión por tier antes de su commit, y cada bloque cierra con `verify` en verde — (1) T001-T003, (2) T004-T009, (3) T010-T011, (4) T012-T019 + T030 (antes de T017), (5) T020, (6) T021-T029 | el total pasa con mucho el presupuesto de 400 líneas; los bloques mantienen cada revisión pequeña. T010 y T011 (tier 2) esperan la aprobación del responsable antes de su commit |
