---
type: plan
title: Plan — Rediseño «sala de control» (Resumen, Tablero y línea de pulso)
description: CÓMO se lleva a la app el boceto B+C aprobado el 2026-12-29: capa de estilo, componentes de lectura (franja de instrumentos, indicador con forma, pulso), PDF del Tablero y pruebas. Incluye dos correcciones a la spec que necesitan el sí del responsable.
tags: [sdd, plan, diseno, rediseno]
timestamp: 2026-12-29T23:00:00Z
topic: sdd
slug: rediseno-sala-de-control
status: plan aprobado 2026-12-29; corregido tras el análisis (hallazgos 1, 3, 4, 5)
---

# Plan — Rediseño «sala de control»

Spec: `02-DOCS/wiki/sdd/specs/rediseno-sala-de-control.md` (aprobada 2026-12-29). Referencia visual: `02-DOCS/wiki/design/bocetos/rediseno-sala-de-control.html`.

## 0. Restricciones globales (valen para cada tarea, textuales)
- **Cero cambios de datos y de cálculo.** No se tocan `src/modules/*/domain`, `main`, `import`, base de datos ni migraciones. La salud, el avance y las fechas salen de los mismos valores de hoy (`view.computed.*`).
- **Solo presentación:** componentes y CSS del renderer y de `src/modules/pmo/ui`.
- **Fuentes:** Archivo (títulos y cifra protagonista), IBM Plex Sans (texto), IBM Plex Mono (IDs y cifras de lectura). Sin fuentes nuevas.
- **Paleta:** los tokens de `src/renderer/pulse.css` (oscuro por defecto, claro aparte). Sin colores nuevos fuera de tokens; un token nuevo solo con su par oscuro/claro.
- **Escala de tamaños:** 12/14/15/18/22/26/30/34. Espaciado: 4/8/12/16/20/24/32.
- **Un estado nunca va solo en color** (constitución 19): rombo = crítico, triángulo = atención, círculo = saludable, siempre con texto.
- **Sin degradados, brillos, vidrio ni emoji.** Sombras solo en elementos flotantes. Naranja solo en acción principal, foco y punto actual.
- **Movimiento reducido:** con `prefers-reduced-motion: reduce` el pulso no se anima.
- **Ámbito:** solo Resumen del proyecto y Tablero del portafolio (y su PDF). Las demás pantallas conservan su aspecto.
- **UI en español; identificadores en inglés** (constitución 9). Cada archivo nuevo ≤ 300 líneas; ESLint + Prettier sin avisos; TypeScript `strict`.

## 1. Contexto y restricciones que fijan el diseño
- **Hallazgo 1 — no existe «Excel del Tablero».** El Tablero solo exporta PDF (`webContents.printToPDF`, `PortfolioPrint`). El Excel existente es por proyecto y reproduce el formato del libro PULSE original (constitución 3b; `formato-excel-pulse.md`; pruebas `xlsx-style.test.ts`). Restilarlo rompería esa regla. **Se propone enmendar la spec:** el Excel no cambia; el PDF del Tablero sí. El «pulso estático en Excel» (área no formulable) queda resuelto como «no aplica».
- **Hallazgo 2 — el boceto trae contenido que la app no tiene.** El panel «Qué falta para PC3» y la fila «Hitos vencidos» con esa redacción son del boceto; el Resumen real tiene los paneles Nivel de gobierno, Salud y Datos generales, y la matriz real tiene 8 filas (incluye fecha planificada, fecha real y decisión). **Se propone enmendar la spec:** el rediseño conserva el contenido y las filas actuales de la app; el boceto es referencia de estilo y jerarquía, no de contenido.
- **Hallazgo 3 — ya existe una «línea de vida» en la matriz** (`matrix.css`, `.cell.station`, trazo fino de 1 px). El pulso la reemplaza; no se suma otra.
- **Hallazgo 4 — el PDF imprime siempre en tema claro** y sin barra lateral (`PortfolioPrint.css`): hereda tokens claros, no necesita versión oscura.
- El look vigente (eyebrow, parte naranja del título, línea naranja de 3 px, KPI con borde naranja) vive en `PageHeader`, `Kpis` y `pulse.css`. Es lo que esta entrega reemplaza (decisión 2026-12-29).

## 2. Arquitectura
Cuatro piezas de lectura nuevas o reescritas, todas puramente visuales; ninguna calcula salud.

```text
view (ProjectView / PortfolioRows)  ──►  adaptadores puros  ──►  componentes
  computed.health, controlPoints,        pulseModel()              <InstrumentStrip>
  nextControlPoint, kpis                 stripModel()              <StateMark>
                                                                    <PulseTrack>
```

1. **`StateMark`** — indicador con forma + texto para Saludable / Atención / Crítico (los tres valores reales de `HealthStatus`; no existe un estado «Sin datos»). Reemplaza el uso suelto de `HealthPill` en las dos pantallas. Una sola fuente de glifos (ya existe `StateIcon`).
2. **`InstrumentStrip`** — franja de una celda protagonista (≥ 1,3× las demás) y celdas de lectura en mono. Sustituye a las tarjetas `Kpis` (Resumen) y a la fila de seis indicadores (Tablero). Recibe celdas ya calculadas.
3. **`PulseTrack`** — SVG de una línea con siete estaciones. Tramos: aprobado (gris, latido calmo), vivo (color de la salud, latido con amplitud según salud) y futuro (punteado plano). Reemplaza la «línea de vida» de `matrix.css`.
4. **Capa de estilo** — nuevos tokens y reglas en `pulse.css` / `matrix.css` / `PortfolioScreen.css`; `PageHeader` pierde eyebrow, parte naranja y línea de 3 px; el logo se adapta al oscuro.

**Decisión principal:** el pulso se dibuja en SVG generado por una función pura `pulseModel()` que devuelve segmentos (`{from, to, kind, amplitude}`), y el componente solo los pinta. Así la geometría se prueba sin navegador y el PDF reutiliza el mismo modelo en estático. Alternativa descartada: canvas o librería de gráficos (más peso, peor accesibilidad, no sirve en PDF).

**Logo:** el logo actual es un PNG sobre fondo blanco (`somoscmi.png`). Adaptarlo al oscuro requiere una versión para fondo oscuro del logo. *No existe hoy en el repo.* Camino por defecto: pedirla a quien lleva la marca; mientras tanto, en oscuro el logo se muestra sin la placa blanca pero sobre una placa del color de superficie con borde fino (menor brillo). Ver riesgo R3.

## 3. Interfaces y contratos
```text
pulseModel(input: {
  stations: 7,
  approved: number,            // 0..7, puntos con decisión Aprobar / Aprobar con condiciones
  currentIndex: number | null, // estación de la fase actual (0..6), null si no hay nivel
  health: 'Saludable'|'Atención'|'Crítico'   // = HealthStatus
}) -> { segments: Segment[], nodes: Node[], caption: string }
  Segment = { from: 0..6, to: 1..6, kind: 'approved'|'live'|'future', amplitude: 0|1|2|3 }
  Node    = { index: 0..6, state: 'approved'|'current'|'future' }
  - determinista; sin fechas ni aleatoriedad en el modelo (el «jitter» del boceto se calcula aparte y estable por índice)
  - `currentIndex: null` (proyecto sin nivel): todo en gris, sin tramo vivo, el caption lo dice. Es el único caso «sin pulso»; no hay un estado de salud aparte.
  - caption: texto en español que nombra salud y tramo («Pulso: crítico · 2 de 7 aprobados · …»)

<PulseTrack model animate: boolean />
  - role="img" con aria-label = caption; el detalle por estación sigue en la matriz (texto)
  - animate solo si el sistema no pide movimiento reducido

stripModel(kind: 'project'|'portfolio', view) -> { hero: Cell, cells: Cell[] }
  Cell = { label: string, value: string, unit?: string, note?: string, state?: HealthState }
  - los valores salen de los mismos cálculos de hoy (kpiFigures / aggregate Kpis); la franja NO los recalcula
  - «—» con nota cuando no hay valor (nunca 0 falso)

<StateMark state size? />   → rombo/triángulo/círculo + texto; nombre accesible = texto
```

## 4. Datos y flujo
Sin datos nuevos y sin cambios de esquema. El flujo es `view → adaptador puro → componente`. La franja del Tablero usa los mismos totales de `aggregate`; los criterios de aceptación exigen que cuadren con las filas (se prueban contra el agregado real, no contra números a mano).
Preferencias de tema ya existentes (`data-theme`) se reutilizan; no hay preferencia nueva.

## 5. Estrategia de pruebas (por criterio de la spec)
| Criterio | Nivel | Qué afirma | Qué simula |
|---|---|---|---|
| Salud crítica: rombo + texto, ≥ 1,3× | Unidad + render (Vitest/Testing Library) | `StateMark` crítico tiene texto «Crítico» y forma de rombo; la celda protagonista usa un tamaño ≥ 1,3× el de las demás (tokens) | `view` de ejemplo |
| Estado sin color | Unidad | cada estado tiene glifo distinto y texto; ningún estado depende de una clase de color | — |
| Pulso hasta PC3, resto punteado | Unidad (`pulseModel`) | segmentos approved/live/future correctos para 0..7 aprobados y `currentIndex` | — |
| Movimiento reducido | Render | con `matchMedia('(prefers-reduced-motion: reduce)')` verdadero, `animate` es falso y no hay clase de animación | `matchMedia` |
| Totales del Tablero cuadran | Integración | la franja = suma real de las filas del agregado | agregado de ejemplo con nombres inventados |
| 390 px sin scroll horizontal; matriz en lista | E2E (Playwright, ya existe) + inspector | `scrollWidth ≤ innerWidth` a 390 y 768; la matriz es lista vertical | app real |
| Contraste AA en oscuro y claro | Prueba existente `contraste.test.ts` ampliada con los tokens nuevos | pares texto/fondo ≥ 4,5:1 (3:1 en grande) | — |
| Logo sin placa blanca en oscuro | Render | el logo oscuro no usa `--plate` blanca | — |
| PDF del Tablero | Integración (`PortfolioPrint.test.tsx` ampliado) + revisión de PDF real | el encabezado y la franja del PDF usan el nuevo aspecto; salud legible en blanco y negro (forma + texto) | `printToPDF` simulado; PDF real revisado a mano |
| Acciones existentes intactas | Pruebas existentes (4020) + e2e (65) | siguen en verde sin cambios | — |
| Evidencia visual | Capturas 1440/768/390, oscuro y claro, Resumen y Tablero + `inspect.mjs` sin FAIL | comparación con el boceto por el responsable | — |

Cobertura: la lógica nueva (`pulseModel`, `stripModel`) ≥ 80 % de líneas (constitución 7); los componentes se cubren por render.

## 6. Secuencia y dependencias
1. **Tokens y base** (`pulse.css`): tokens nuevos con par oscuro/claro; prueba de contraste. *Sin dependencias.*
2. **`StateMark` + `pulseModel`** con sus pruebas (TDD). *Depende de 1 solo para tokens.*
3. **`PulseTrack`** y reemplazo de la línea de vida en la matriz; lista vertical bajo 1100 px. *Depende de 2.*
4. **`InstrumentStrip` + `stripModel`**; reemplaza `Kpis` en el Resumen. *Depende de 2.*
5. **Cabecera** (`PageHeader`): sin eyebrow/parte naranja/línea de 3 px; logo adaptado. *Independiente.* Toca todas las pantallas del Shell → ver riesgo R1.
6. **Tablero:** franja, tabla con `StateMark`, columnas Diferencia y Recorrido, filtros compactos. *Depende de 2 y 4.*
7. **PDF del Tablero:** mismo modelo, pulso/recorrido estático, A4 horizontal, tema claro. *Depende de 6.*
8. **Correcciones del revisor** (nodos alineados con columnas, sin celdas de relleno). *Dentro de 3 y 4.*
9. **Cierre:** capturas, inspector, suite completa, e2e, enmienda de `DESIGN.md` y `principios-de-diseno.md` (la constitución no tiene reglas de aspecto y no cambia, salvo que el responsable decida añadirle un principio de identidad visual), manual de usuario con capturas nuevas.

Tareas 2→3 y 2→4 son paralelizables entre sí solo si no comparten archivos; por defecto, secuenciales.

## 7. Riesgos y decisiones abiertas
| # | Riesgo | Disparador | Impacto | Mitigación |
|---|---|---|---|---|
| R1 | La cabecera es compartida: cambiar `PageHeader` cambia **todas** las pantallas, no solo las dos del alcance | Tarea 5 | Alto: contradice «las demás pantallas se quedan igual» | Resuelto (D3): cabecera nueva solo para Resumen y Tablero; `PageHeader` actual intacto para el resto |
| R2 | Choque con versiones 2.x en vuelo (`pulse.css` de 2.031 líneas, `Shell`, pruebas) | Fusionar | Alto | Entrar después de cerrar las 2.x; worktree propio (la rama de trabajo se integra en `main`, sin PR); rebase corto; no tocar archivos de dominio |
| R3 | No hay logo apto para fondo oscuro | Tarea 5 | Medio: marca | Pedir el archivo; hasta entonces placa del color de superficie con borde fino. Criterio de aceptación sigue siendo «sin placa blanca» |
| R4 | Pruebas existentes que afirman textos o clases del look actual (eyebrow, `Kpis`) | Tareas 4–6 | Medio: rojas legítimas | Actualizarlas en la misma tarea que cambia el componente, conservando lo que prueban (cifras, estados) |
| R5 | Pulso poco legible (revisor: grosor, gravedad, desalineación con columnas) | Tarea 3 | Medio | Trazo ≥ 3 px, amplitud distinta por salud, alineación calculada de las columnas reales; juzgar con la animación activa |
| R6 | Rendimiento al pintar muchos trazos en el Tablero | Tarea 6 | Bajo | En el Tablero solo «Recorrido» de 7 marcas (sin pulso), como en el boceto |
| R7 | Excel y formato PULSE original | — | Alto si se toca | Fuera de alcance por hallazgo 1 |

**Decisiones del responsable (2026-12-29)**
- **D1:** el Excel no cambia; el PDF del Tablero sí entra. Aceptada.
- **D2:** se conserva el contenido y las filas reales; el boceto manda en estilo y jerarquía. Aceptada.
- **D3:** cabecera nueva solo en Resumen y Tablero; `PageHeader` actual queda intacto para el resto (R1 resuelto). Aceptada.
- **D4:** todavía no hay logo para fondo oscuro; se usa la placa del color de superficie con borde fino, de forma provisional (R3 sigue abierto como riesgo de marca).

## 8. Dónde corre la construcción
`spec-pmo-proyecto` está abierta, pero hay sesiones 2.x trabajando: la construcción va en un worktree propio, en sesión aparte (Sonnet, esfuerzo bajo, autopiloto, según tu preferencia vigente) y solo después de cerrar las 2.x. Sin merge ni publicación sin tu sí.

## Tasks
<!-- generated by tasks on 2026-12-29; IDs are stable, do not renumber -->
Criterios de la spec, numerados por orden de aparición: AC1 salud crítica con rombo + texto y ≥ 1,3× · AC2 estado sin color · AC3 pulso hasta PC3, resto punteado · AC4 movimiento reducido · AC5 totales del Tablero cuadran · AC6 390 px sin scroll y matriz en lista · AC7 contraste AA oscuro/claro · AC8 logo sin placa blanca · AC9 PDF del Tablero · AC10 Excel idéntico al de hoy · AC11 otras pantallas conservan cabecera · AC12 matriz conserva sus filas · AC13 acciones existentes funcionan igual.

Comandos de verificación (de `package.json`): `npm run lint`, `npm run typecheck`, `npm test`, `npm run e2e`. Todos corren desde la raíz del worktree.

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T001 |  | Crear el worktree `rediseno-sala-de-control` desde `main` (sin PR; las entregas se integran en `main`, constitución 13) y confirmar la línea base verde | `npm run lint && npm run typecheck && npm test` verdes **antes** de tocar nada; se anota el recuento de pruebas | — | todos | 1 |
| T002 |  | Escribir pruebas rojas del contraste para los tokens nuevos (oscuro y claro) | `npx vitest run src/renderer/contraste.test.ts` falla por tokens inexistentes | T001 | AC7 | 1 |
| T003 |  | Agregar los tokens nuevos a `pulse.css` (par oscuro/claro) hasta poner T002 en verde | `npx vitest run src/renderer/contraste.test.ts` verde; pares ≥ 4,5:1 (3:1 en grande) | T002 | AC7 | 1 |
| T004 | [P] | Escribir pruebas rojas de `StateMark` (rombo/triángulo/círculo, texto, nombre accesible) | `npx vitest run src/renderer/ui/StateMark.test.tsx` falla: componente inexistente | T003 | AC1, AC2 | 1 |
| T005 | [P] | Escribir pruebas rojas de `pulseModel` (0..7 aprobados, `currentIndex` nulo, cada salud, caption) | `npx vitest run src/modules/pmo/ui/pulse-model.test.ts` falla: módulo inexistente | T003 | AC3 | 1 |
| T006 |  | Implementar `StateMark` y reemplazar el uso suelto de `HealthPill` en Resumen y Tablero | prueba de T004 verde; `HealthPill` ya no se importa en esas dos pantallas; las pruebas existentes de ambas pantallas siguen verdes | T004 | AC1, AC2 | 1 |
| T007 |  | Implementar `pulseModel` (función pura, sin fechas ni azar) | prueba de T005 verde; cobertura de líneas del archivo ≥ 80 % (`npx vitest run --coverage src/modules/pmo/ui/pulse-model.test.ts`) | T005 | AC3 | 1 |
| T008 |  | Escribir pruebas rojas de `PulseTrack` (segmentos, `role="img"` con caption, sin animación con movimiento reducido) | `npx vitest run src/modules/pmo/ui/PulseTrack.test.tsx` falla | T007 | AC3, AC4 | 1 |
| T009 |  | Implementar `PulseTrack` y sustituir la «línea de vida» de `matrix.css` en el Resumen, conservando las 8 filas de la matriz | prueba de T008 verde; prueba de `Summary` confirma las 8 etiquetas de fila; la antigua regla `.cell.station::before` ya no existe | T008 | AC3, AC4, AC12 | 1 |
| T010 |  | Hacer que la matriz sea lista vertical por fases bajo 1100 px y alinear nodos con columnas | prueba de render: a 390 px no hay tabla horizontal y hay una entrada por fase; alineación comprobada en captura 1440 | T009 | AC6, AC12 | 1 |
| T011 | [P] | Escribir pruebas rojas de `stripModel` y `InstrumentStrip` (celda protagonista ≥ 1,3×, «—» con nota, mismos valores que `kpiFigures`) | `npx vitest run src/modules/pmo/ui/strip-model.test.ts src/modules/pmo/ui/InstrumentStrip.test.tsx` falla | T006 | AC1, AC5 | 1 |
| T012 |  | Implementar `stripModel` e `InstrumentStrip`; reemplazar `Kpis` en el Resumen | prueba de T011 verde; `Kpis.tsx` sin uso y retirado; pruebas existentes del Resumen actualizadas y verdes (R4) | T011, T009 | AC1, AC5, AC13 | 1 |
| T013 |  | Crear la cabecera nueva (sin eyebrow, sin parte naranja ni línea de 3 px) y usarla solo en Resumen y Tablero; `PageHeader` actual intacto | prueba: Resumen y Tablero usan la cabecera nueva; una pantalla de las demás (p. ej. Parámetros) sigue con `PageHeader`; `npx vitest run src/renderer/ui/PageHeader.test.tsx` sigue verde sin cambios | T003 | AC11 | 1 |
| T014 |  | Mostrar el logo sin placa blanca en oscuro (placa del color de superficie con borde fino, provisional) | prueba de render: en tema oscuro el logo no usa `--plate` blanca; contraste del logo ≥ AA en `contraste.test.ts` | T013 | AC8, AC7 | 1 |
| T015 |  | Aplicar la franja y el `StateMark` al Tablero, la columna Diferencia, el Recorrido de 7 marcas y los filtros compactos | `npx vitest run src/modules/pmo/ui/portfolio` verde; prueba de integración: totales de la franja = suma de las filas del agregado | T012, T006 | AC5, AC13 | 1 |
| T016 |  | Aplicar el aspecto nuevo al PDF del Tablero (encabezado, franja, Recorrido estático; A4 horizontal; tema claro) | `npx vitest run src/modules/pmo/ui/portfolio/PortfolioPrint.test.tsx` verde con casos nuevos; salud distinguible por forma y texto en el CSS de impresión (prueba); PDF real generado y revisado a mano | T015 | AC9, AC2 | 1 |
| T017 |  | Probar que el Excel exportado no cambió | `npx vitest run src/modules/pmo/export` verde **sin tocar** ninguna prueba ni archivo de `src/modules/pmo/export` (`git diff --stat -- src/modules/pmo/export` vacío) | T016 | AC10 | 1 |
| T018 |  | Cubrir con e2e el ancho 390/768 y las acciones existentes de las dos pantallas | `npm run e2e` verde con casos nuevos: sin scroll horizontal a 390 y 768; exportar, importar, registrar decisión, filtros e imprimir siguen funcionando | T016, T010 | AC6, AC13 | 1 |
| T019 |  | Capturas 1440/768/390 en oscuro y claro (Resumen y Tablero) y correr el medidor del skill `design` | `node e2e/shots.mjs` genera las 12 capturas; `inspect.mjs` sin FAIL; el responsable las compara con el boceto | T018 | AC1, AC6, AC7, AC8 | 1 |
| T020 |  | Enmendar `DESIGN.md` y `principios-de-diseno.md` (look nuevo, mono para cifras); la constitución no se toca salvo que el responsable decida añadirle un principio de identidad visual | `rsc spec gate` sin cambios; `DESIGN.md` y `principios-de-diseno.md` describen franja, `StateMark`, pulso y reglas de naranja, ratificados por el responsable; `git diff --stat -- 02-DOCS/wiki/sdd/constitution.md` vacío (o enmienda MINOR registrada si se decide añadir el principio) | T019 | AC1..AC13 | 1 |
| T021 |  | Actualizar el manual de usuario con las capturas nuevas (regla de release del responsable, no un criterio de la spec: «Manual visual en cada release») | el manual en `entrega\` muestra Resumen y Tablero nuevos; revisión visual del responsable | T019 | regla de release (sin AC) | 1 |
| T022 |  | Cierre: todo en verde | `npm run lint && npm run typecheck && npm test && npm run e2e` verdes; recuento de pruebas ≥ el de T001 más las nuevas; cada fila anterior marcada | todo lo anterior | todos | — |

**T006 — Interfaces**
- Consumes: `HealthStatus = 'Saludable'|'Atención'|'Crítico'` (de `src/modules/pmo/domain/types.ts`); `StateIcon` (de `src/renderer/ui/icons.tsx`)
- Produces: `StateMark({ state: HealthStatus, size?: number }) -> JSX`; texto visible = el nombre del estado; glifo distinto por estado

**T007 — Interfaces**
- Produces: `pulseModel(input: { stations: 7; approved: number; currentIndex: number | null; health: HealthStatus }) -> { segments: { from: number; to: number; kind: 'approved'|'live'|'future'; amplitude: 0|1|2|3 }[]; nodes: { index: number; state: 'approved'|'current'|'future' }[]; caption: string }`

**T009 — Interfaces**
- Consumes: `pulseModel` (T007); `view.computed.controlPoints`, `view.controlPoints[].decision`, `view.computed.health.status`, `view.general.phase`
- Produces: `PulseTrack({ model, animate }: { model: PulseModel; animate: boolean }) -> JSX` con `role="img"` y `aria-label = model.caption`

**T012 — Interfaces**
- Consumes: `kpiFigures(view, today) -> KpiFigures` (existente, sin cambios); `StateMark` (T006)
- Produces: `stripModel(kind: 'project'|'portfolio', source) -> { hero: Cell; cells: Cell[] }` con `Cell = { label: string; value: string; unit?: string; note?: string; state?: HealthStatus }`; no recalcula nada

## Review Workload Forecast

| Dimension | Forecast | Why |
| --- | --- | --- |
| Estimated changed lines | 1.800 a 2.600 (incluye pruebas y CSS) | 22 tareas; ~5 componentes y modelos nuevos, ~6 archivos CSS tocados, pruebas nuevas y actualizadas |
| Files / areas | ~35 archivos: `src/renderer` (tokens, cabecera, logo), `src/modules/pmo/ui` (Resumen, franja, pulso), `portfolio/` (Tablero, PDF), pruebas, e2e, docs | solo presentación; dominio, base de datos y exportación a Excel sin cambios |
| Risk | máximo tier 1; ninguna tarea de tier 2 | ninguna toca dominio, migraciones, publicación ni exportación; las rutas de pronóstico dan tier 1 con 1 revisor |
| Suggested delivery | autochain: cinco entregas secuenciales de commits (tokens+contraste · StateMark+pulso · franja+cabecera · Tablero · PDF+cierre) desde el worktree, que llegan a `main` sin PR salvo que el responsable lo pida (constitución 13) | supera con creces el presupuesto de 400 líneas y 12 archivos por entrega; cada entrega queda verde por sí sola |

Nota: los pronósticos de riesgo se obtuvieron con `rsc risk` sobre las rutas esperadas (todas tier 1). `implement` recalcula el tier sobre el diff real; el que salga ahí manda.
