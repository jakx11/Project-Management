---
type: plan
title: Plan — Núcleo PMO · Tablero del portafolio
description: CÓMO se construye el Tablero del portafolio dentro de la app — lector de libros, modelo unificado, agregados puros, interfaz de cinco pestañas, pruebas y riesgos.
tags: [sdd, plan, pmo, portafolio]
timestamp: 2026-12-05T14:00:00Z
topic: sdd
slug: pmo-portafolio
status: approved
---

# Plan — Núcleo PMO · Tablero del portafolio

> Spec: [pmo-portafolio](../specs/pmo-portafolio.md) (aprobada 2026-12-05) · Hereda el plan
> [pmo-proyecto](pmo-proyecto.md) y la [constitución](../constitution.md).
> Aprobado por el responsable el 2026-12-05 («apruebo el plan»). Fuente de comportamiento: el Tablero original (21) y las reglas del dominio ya construido.

## 0. Restricciones globales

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

## 1. Contexto y restricciones

- La spec fija comportamiento; este plan lo reparte en componentes. Criterios cubiertos: ver §5.
- **Dos formatos conviven en la carpeta del equipo** y esta es la decisión que más pesa (§2):
  - Copias **JSON** `pmo-proyecto/<ID>.json`, ya publicadas por la app (plan `pmo-proyecto` §3.3): validadas
    por esquema, sin pérdida, con los parámetros usados. Son la base de la recuperación (CA-18).
  - Libros **`.xlsx`** originales (uno por responsable, varios proyectos, hoja «Archivo» posicional) y los que
    exporta la app (uno por proyecto, formato igualado al original en la fase C).
- El lector genérico `src/shared/team-folder/read.ts` ya lee JSON con esquema; **no** sirve tal cual para `.xlsx`.
- Lo calculado dentro de un libro puede venir **sin valor guardado** si nadie lo abrió en Excel; el Tablero
  original recalcula desde los datos y no confía en lo almacenado. Aquí igual.
- Depende de la fase B (look and feel de CMI) y de la fase C (exportación con el formato original) para la
  interfaz y para el caso «libro exportado por la app»; el lector y los agregados puros no dependen de ellas.

## 2. Arquitectura

```text
 carpeta del equipo (OneDrive, solo lectura)
   ├─ <persona>/…/Herramienta de Proyectos/*.xlsx   (originales)
   ├─ …/*.xlsx exportados por la app                (formato igualado, fase C)
   └─ <persona>/pmo-proyecto/<ID>.json              (copias publicadas, ya existen)
        │
  [proceso principal]
   escáner de carpeta ─► lector .xlsx ─┐
        │                              ├─► normalizador ─► PortfolioProject[] + problemas
        └─► lector JSON (existente) ───┘        │
                                          fusión y ID repetidos
        │  caché por archivo (ruta + fecha + tamaño)
   IPC  portfolio.load()  ──────────────────────────────────────────┐
                                                                    ▼
  [renderer]   agregados puros (fecha de corte, filtros) ─► PortfolioScreen
                  dominio PULSE (classify, health, riskLevel…)       ├─ Portafolio
                                                                    ├─ Proyecto
                                                                    ├─ Riesgos
                                                                    ├─ Hitos y beneficios
                                                                    └─ Datos
```

Componentes (una responsabilidad cada uno), en `src/modules/pmo/portfolio/` y `src/modules/pmo/ui/portfolio/`:

| Componente | Responsabilidad | Interno/externo |
|---|---|---|
| `scan` | Recorre la carpeta (4 niveles, omite `~$*` y carpetas `.`/`_`, prioriza «Herramienta de Proyectos») y lista archivos candidatos | proceso principal, toca disco |
| `read-workbook` | Un `.xlsx` → proyectos y avisos: busca hojas por nombre sin tildes, la fila «ID proyecto», columnas por nombre, fechas y números tolerantes | principal, puro sobre bytes |
| `normalize` | Une lo leído de `.xlsx` y de JSON en un solo modelo `PortfolioProject` con su origen | puro |
| `merge` | ID repetidos, mismo proyecto en dos formatos, etiqueta de archivo, rangos de ID | puro |
| `cache` | Evita releer lo que no cambió | principal |
| `aggregate` | Con corte y filtros: indicadores, ordenamientos, titular, matriz, calendario, beneficios | renderer, **puro** |
| UI de pestañas | Dibuja; no calcula reglas | renderer |

**La decisión que más pesa — dos lectores, un modelo.** El Tablero lee `.xlsx` **y** las copias JSON, y las
normaliza al mismo modelo. Alternativa descartada: que la app publique también un `.xlsx` en la carpeta (una sola
vía de lectura). Descartada porque duplicaría cada publicación, el `.xlsx` pierde la instantánea de parámetros
usada y obligaría a tocar el flujo de publicación y recuperación ya aprobado (T012–T018, tier 2). *Contra:* dos
lectores que mantener. *Mitigación:* ambos producen el mismo modelo y una prueba de equivalencia (§5) compara un
proyecto leído de un `.xlsx` y de su JSON.
**Mismo proyecto en dos formatos** (mismo ID y mismo autor): gana la lectura más reciente y **no** se avisa de
repetido; con autor distinto sí hay repetido, con sufijo y aviso (spec, caso borde). El autor sale de la hoja
«Archivo» o `_meta` (originales y exportados) o de `meta.author` (JSON). **Autor desconocido = autor distinto**
(decidido el 2026-12-05): se conservan ambos con sufijo y aviso.

## 3. Interfaces y contratos

### 3.1 Modelo unificado (puro)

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

El nivel, el puntaje, la salud y el riesgo **no** vienen en el modelo: se calculan con el dominio.

### 3.2 Contrato del lector de libros

```text
readWorkbook(bytes, fileName) -> { projects, author | null, idRange | null, warnings } | Unreadable(reason)
  - hojas: Proyectos (obligatoria; sin ella el archivo se rechaza), Clasificación, Hitos, RAID, Pruebas,
    Beneficios, Puntos de Control, Parámetros (rangos de Presupuesto y Duración y pesos; si falta, valores
    estándar con aviso) y Archivo (opcionales, con aviso si faltan)
  - solo `.xlsx`: el escáner omite `.xlsm`, `.xls` y otras extensiones (constitución 4c, 17) y las lista en
    `problems` si están en la carpeta de proyectos
  - encabezado: la fila cuya primera columna es «ID proyecto», en las primeras 20 filas
  - una fila es dato solo si trae ID de proyecto; filas hijas con ID inexistente se ignoran con aviso
  - nunca lanza: todo fallo es Unreadable con motivo en español, sin ruta técnica
  - tope de tamaño y de filas por hoja; un valor de celda no esperado = campo vacío + aviso
```

### 3.3 API del preload (una operación nueva)

`portfolio.load(): IpcResult<LoadResult>` — sin argumentos; lee la carpeta del equipo ya configurada. Sin carpeta
→ error `NoTeamFolder` (la interfaz lleva a elegirla). Total de operaciones: **22** (`setup.setSidebar` ya fue la
21). El contrato sigue validado en el proceso principal; el renderer nunca toca el disco.

`portfolio.exportPdf({ tab, filters, cutoff }): IpcResult<{ saved: boolean }>` — segunda operación nueva (total
**23**): el proceso principal imprime la pestaña visible a PDF en horizontal, abre el cuadro «Guardar como» y
devuelve `saved: false` si la persona cancela; un fallo es `IpcResult` con mensaje en español sin ruta técnica.

### 3.4 Agregados (renderer, puros)

```text
summarize(projects, { cutoff, filters, includeClosed }) -> { kpis, take, rows, scatter, lifecycle,
                                                             nextControlPoints, topRisks, byType, … }
```
Todas son funciones de `(proyectos, fecha de corte, filtros)`; no leen reloj ni disco (la fecha entra como dato).

## 4. Modelo de datos y flujo

- **Sin base nueva.** El Tablero no persiste datos de proyectos; lo leído vive en memoria del proceso principal con
  una caché por archivo (ruta + fecha de modificación + tamaño).
- **Preferencias:** tema y última pestaña en las preferencias que ya existen. Filtros y fecha de corte, en memoria.
- **Flujo de carga:** al abrir el Tablero, al volver a la ventana y cada 3 minutos el renderer pide
  `portfolio.load()`. El principal escanea, relee solo lo que cambió, normaliza, fusiona y responde. Una carga en
  curso no se duplica (la segunda espera a la primera). Si falla, la interfaz conserva lo último bueno y avisa.
- **Libros no descargados por OneDrive** o con permiso denegado: archivo en `problems` con el motivo, como ya hace
  el lector de copias.

## 5. Estrategia de pruebas

| Criterio de la spec | Nivel | Qué afirma | Qué simula |
|---|---|---|---|
| Libro original + libro exportado → proyectos de ambos y Datos lista dos archivos | integración (principal) | carpeta temporal con ambos | solo el sistema de archivos real en temporal |
| Cifras iguales a «Mis proyectos» | unitaria + integración | un proyecto leído de `.xlsx` y de su JSON da el mismo `PortfolioProject` y mismos nivel/salud/PC que el dominio | nada |
| Archivo ilegible junto a válidos | integración | el resto sale, el malo en `problems` con motivo | libros dañados, vacíos, de otra cosa, grandes |
| ID repetido entre archivos | unitaria (`merge`) | sufijo y aviso; mismo autor y formato distinto = no repetido | – |
| Riesgo Alto → filtro Crítico | unitaria (`aggregate`) | aparece en tabla y en «Riesgos Altos» | – |
| Fecha de corte → hito vencido y salud recalculada | unitaria | cambia con la fecha | fecha inyectada |
| Cerrados ocultos / incluidos | unitaria | filtro | – |
| Refresco al volver o a los 3 min | componente | llama a `load` y repinta | cliente falso y reloj falso |
| Sin internet | e2e | abre y funciona con fuentes y logo | sin red real, detector de conexiones |
| Solo teclado y estado con glifo | componente + axe + manual | todas las acciones alcanzables, 0 violaciones | – |
| Carpeta sin proyectos | componente | mensaje de vacío, no error | – |
| Mismo autor en dos formatos (AC12) | unitaria (`merge`) | se cuenta una vez, el más reciente, sin aviso; autor desconocido = distinto, con sufijo y aviso | – |
| 200 proyectos en ≤ 5 s (AC13) | integración (principal) | 200 proyectos entre `.xlsx` sintéticos y JSON cargan en ≤ 5 s | carpeta temporal generada |
| PDF de la pestaña visible (AC14) | e2e | la acción genera un PDF horizontal con filtros y corte activos; fallo sin ruta técnica | diálogo «Guardar como» |

Además: **golden** de equivalencia de reglas (los casos del Anexo B de `pmo-proyecto` pasan por el Tablero con el
mismo resultado), pruebas de **mutación de control** en `read-workbook` y `merge`, y **fixtures sintéticos**
generados con la librería de Excel que imitan la estructura de los originales (no se copian los libros reales con
nombres de personas). Los libros reales de `Proyecto.zip` se usan solo para una comprobación manual local.

## 6. Orden y dependencias

Dos bloques de entrega (spec, decisión 3). El **lector y los agregados no dependen del diseño**, así que arrancan
sin esperar a B y C; la interfaz sí espera.

1. **Bloque 9 — lectura y modelo** (sin interfaz): primero la página wiki del formato de lectura (T126, principio 24), luego escáner, lector de libros, adaptador desde JSON, normalización y
   fusión, caché, `portfolio.load`, agregados puros. Se puede construir ya.
2. **Bloque 10 — interfaz, pestañas Portafolio, Proyecto y Datos**: necesita B aprobada (boceto del Tablero con la
   paleta de CMI) y C hecha.
3. **Bloque 11 — Riesgos, y Hitos y beneficios.**
4. **Cierre:** e2e sin red, revisión visual con capturas, prueba manual con la carpeta real y sin internet.

## 7. Riesgos y decisiones abiertas

1. **Valores calculados ausentes en un libro** (alto): si Excel nunca recalculó, las calificaciones automáticas
   (Presupuesto, Duración) pueden venir vacías. *Mitigación:* recalcularlas con los rangos del libro, o de los
   estándar con aviso, y probar con un libro sin valores guardados.
2. **Libros protegidos o con contraseña** (medio): la carpeta se llama «protegido». La protección de hoja se lee
   sin problema; un libro cifrado no. *Mitigación:* se lista como ilegible con motivo claro; spike al inicio con un
   libro real.
3. **Variantes del formato original** (medio): hoja «Archivo» posicional, columnas movidas, estados con texto libre.
   *Mitigación:* normalizar vocabulario conocido, tratar lo desconocido como «sin dato» con aviso, y declarar la
   lista de estados aceptados.
4. **Mismo proyecto en JSON y en libro** (medio): puede contarse doble o con autor distinto. *Mitigación:* regla de
   §2 y prueba dedicada.
5. **Rendimiento con muchos libros** (bajo/medio): leer `.xlsx` es lo más lento. *Mitigación:* caché por archivo y
   lectura en el proceso principal sin bloquear la ventana; medir con 30 libros.
6. **Seguridad del libro** (medio): archivo hostil (zip enorme, cifras absurdas). *Mitigación:* tope de tamaño y de
   filas, revisión de seguridad en el lector (nivel 2).
7. **Desvío de reglas** (medio): el Tablero y «Mis proyectos» deben coincidir siempre. *Mitigación:* golden común y
   cero lógica de reglas fuera del dominio.
8. **Dependencia de B y C** (medio): cambia el aspecto y el formato de lectura de los exportados. *Mitigación:* el
   orden de §6.

**Decisiones tomadas al planificar** (se anotan en `decisions.md`): dos lectores y un modelo; sin gráficos de
terceros; la caché vive en el proceso principal; sin base nueva.

**Decididas por el responsable el 2026-12-05:** se aprueba leer el JSON sin publicar un `.xlsx` (§2); el Tablero **sí** lleva «Imprimir o guardar como PDF» de la pestaña visible (impresión a PDF desde el proceso principal, sin dependencia nueva; se verifica en el e2e y la maquetación se fija en el boceto).

**Abierta, para el responsable:** libros reales de `Proyecto.zip` para un fixture
anonimizado, si se quiere uno más fiel que los sintéticos.

## Tasks
<!-- generated by tasks on 2026-12-05; IDs are stable, do not renumber. Se numera desde T101 para no chocar con T001-T034 de pmo-proyecto. -->

Criterios de la spec, numerados por orden de aparición en *Acceptance criteria*: **AC1** libro original + exportado ·
**AC2** cifras = «Mis proyectos» · **AC3** archivo ilegible · **AC4** ID repetido · **AC5** riesgo Alto → filtro Crítico ·
**AC6** fecha de corte · **AC7** cerrados · **AC8** refresco al volver / 3 min · **AC9** sin internet · **AC10** teclado
y glifo · **AC11** sin proyectos. **PDF** pasó a ser **AC14** tras el análisis (ver más abajo).

Correcciones al plan que salen de esta lista: (a) §3.3 decía «Total de operaciones: 21», pero `setup.setSidebar` ya
fue la 21; `portfolio.load` hace **22**. (b) El PDF «desde el proceso principal» necesita su propia operación
(`portfolio.exportPdf`): hace **23**. (c) El lector acepta los nombres de ancla con y sin el prefijo «Ancla: » y los de
Puntos de Control con y sin raya, porque el original y la app difieren (fase C, dudas 1 y 3).
Riesgo: el nivel sale de `rsc risk` sobre las rutas previstas; el plan pide además revisión de seguridad en el lector
(T103), que se exige en su done-check aunque `rsc` dé nivel 1.

Adiciones tras el análisis de coherencia (2026-12-05): **T126** (más abajo, en el bloque 9) va **antes** de T101 por el principio 24;
los IDs no se renumeran. Criterios nuevos de la spec: **AC12** mismo autor en dos formatos · **AC13** 200 proyectos en
≤ 5 s · **AC14** PDF (sustituye a la traza «PDF»). Casos borde con traza propia: **EDGE-1** proyecto sin fechas o sin
clasificar · **EDGE-2** se recuerdan tema y última pestaña, los filtros se reinician.

### Bloque 9 — lectura y modelo (sin interfaz)

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T126 |  | Escribir la página wiki del formato de lectura del Tablero: modelo `PortfolioProject`, hojas y columnas aceptadas, vocabulario de estados, nombres de ancla y de PC con y sin prefijo/raya, tope de tamaño y de filas, regla de repetidos y autor | `02-DOCS/wiki/pmo/formato-lectura-portafolio.md` existe, está indexada en `02-DOCS/wiki/index.md` y T102 la cita; el responsable la revisa antes de T101 | — | Constitución 24, 4c | 0 |
| T101 |  | Escribir el constructor de libros sintéticos (originales con título y encabezado en fila 4, exportados por la app, dañados, vacíos, de otra cosa) y las pruebas rojas de `read-workbook` para el camino feliz | `npx vitest run src/modules/pmo/portfolio/read-workbook.test.ts` falla porque `read-workbook` no existe, y el constructor genera libros que `exceljs` relee | T126 | AC1, AC3 | 1 |
| T102 |  | Implementar `readWorkbook`: hojas por nombre sin tildes, encabezado «ID proyecto» en ≤ 20 filas, columnas por nombre, anclas con y sin «Ancla: », PC con y sin raya, fechas y números tolerantes, hojas opcionales con aviso | las pruebas de T101 en verde; un libro exportado por la app y uno original dan los mismos proyectos | T101 | AC1 | 1 |
| T103 |  | Endurecer el lector: tope de tamaño y de filas, celdas inesperadas = campo vacío + aviso, filas hijas huérfanas ignoradas con aviso, todo fallo es `Unreadable` con motivo en español sin ruta; prueba de mutación de control | `npx vitest run src/modules/pmo/portfolio/read-workbook.test.ts` verde con casos hostiles (zip enorme, cifras absurdas, sin hoja Proyectos, cifrado, `.xlsm` y `.xls` rechazados con motivo); revisión de seguridad (skill `review`, lente `refuter-security`) sin hallazgos abiertos | T102 | AC3 | 1 |
| T104 |  | Recalcular lo ausente: Presupuesto y Duración sin valor guardado se calculan con los rangos del libro o los estándar con aviso; pesos que no suman 1 → estándar + aviso | prueba con un libro sin valores guardados da el mismo nivel que el dominio con esos datos; aviso presente | T103 | AC2 | 1 |
| T105 |  | Definir `PortfolioProject` y `LoadResult` y el adaptador desde la copia JSON publicada; prueba de equivalencia xlsx ↔ JSON del mismo proyecto | `npx vitest run src/modules/pmo/portfolio/normalize.test.ts` verde: mismo modelo, mismo nivel, salud y PC | T102 | AC2 | 1 |
| T106 | [P] | Fusionar: ID repetido entre archivos con sufijo ·A/·B y aviso; mismo ID y mismo autor en dos formatos = gana el más reciente sin aviso; etiqueta de archivo; mutación de control | `npx vitest run src/modules/pmo/portfolio/merge.test.ts` verde con cuatro casos: autor distinto (sufijo y aviso), mismo autor en dos formatos (una vez, el más reciente, sin aviso), autor desconocido (tratado como distinto, con aviso) y tres archivos con el mismo ID | T105 | AC4, AC12 | 1 |
| T107 | [P] | Escáner de carpeta: 4 niveles, omite `~$*` y carpetas `.`/`_`, prioriza «Herramienta de Proyectos», archivos no descargados o sin permiso van a `problems` | prueba de integración en carpeta temporal real da la lista esperada y el motivo del ilegible; `.xlsm`, `.xls` y otras extensiones se omiten o se listan en `problems`, nunca se leen | T101 | AC1, AC3 | 1 |
| T108 |  | Caché por archivo (ruta + fecha + tamaño) y carga única en vuelo: una segunda petición espera a la primera | prueba: segunda carga no relee archivos sin cambios; una carga simultánea no se duplica; un archivo modificado se relee | T102, T105, T106, T107 | AC8 | 1 |
| T109 |  | Operación `portfolio.load` de punta a punta: canal, preload, validación en `api.ts`, `fakeClient`, `NoTeamFolder`; recuento de operaciones 22 | `npx vitest run src/main/api.test.ts src/modules/pmo/portfolio` verde; carpeta sin proyectos devuelve vacío y no error; sin carpeta devuelve `NoTeamFolder`; `e2e` de integración con libro original + exportado lista ambos | T108 | AC1, AC3, AC11 | 1 |
| T110 | [P] | Agregados puros, parte 1: `summarize` con fecha de corte y filtros (archivo, gerente, tipo, nivel, salud, incluir cerrados): indicadores, titular, filas ordenables | `npx vitest run src/modules/pmo/portfolio/aggregate.test.ts` verde: riesgo Alto aparece al filtrar Crítico; cambiar el corte vuelve vencido el hito y recalcula la salud; cerrados ocultos y visibles; un proyecto sin fechas o sin clasificar se lista con aviso y queda fuera del calendario y del nivel | T105 | AC5, AC6, AC7, EDGE-1 | 1 |
| T111 |  | Agregados puros, parte 2: dispersión, ciclo de vida, próximos PC, riesgos Altos vigentes, matriz 5×5, calendario, hitos vencidos y a 30 días, beneficios por tipo y por proyecto | `npx vitest run src/modules/pmo/portfolio/aggregate.test.ts` verde con casos por función | T110 | AC5, AC6 | 1 |
| T112 |  | Golden de reglas: los casos del Anexo B de `pmo-proyecto` pasan por el Tablero con el mismo resultado; ningún cálculo de reglas fuera de `domain/` | `npx vitest run src/modules/pmo/portfolio/golden.test.ts` verde: además de los casos del Anexo B, para un mismo proyecto el Tablero da la misma salud, nivel y PC que la vista calculada de «Mis proyectos» (`service.get` / `projects.get`), no solo el dominio contra sí mismo; `grep` de umbrales (2,5; 3,8; 7; 15) fuera de `domain/` sin resultados | T104, T111 | AC2 | 1 |
| T113 |  | Cierre del bloque 9: gates completos | `npx prettier --check src e2e`; `npx eslint src e2e --max-warnings 0`; `npx tsc --noEmit -p .`; `npx vitest run` verdes; cobertura de `portfolio/` ≥ 80 %; **200 proyectos** (libros `.xlsx` sintéticos y copias JSON mezclados) cargan con `portfolio.load` en ≤ 5 s | T109, T112 | AC1–AC8, AC13 | — |

**Estado del bloque 9** (la tabla no tiene columna de casillas; se marca aquí, con la evidencia en [progress/pmo-portafolio](../progress/pmo-portafolio.md); 2026-12-05):

- [x] T126 · [x] T101 · [x] T102 · [x] T103 · [x] T104 · [x] T105
- [x] T106 · [x] T107 · [x] T108 · [x] T109 · [x] T110 · [x] T111
- [x] T112 (golden, coherencia con «Mis proyectos» y vigilante de umbrales) · [x] T113 (gates, cobertura, 200 proyectos)

**Estado de los bloques 10 y 11 y del cierre** (verificado en la pasada T125, 2026-12-06; evidencia en [progress/pmo-portafolio](../progress/pmo-portafolio.md), sección «T125 — verify final»):

- [x] T114 (boceto aprobado por escrito el 2026-12-06) · [x] T115 · [x] T116 · [x] T117 · [x] T118 · [x] T119 · [x] T120
- [x] T121 · [x] T122 · [x] T123
- [x] T124 (prueba manual con la carpeta real y sin internet: firmada por el responsable el 2026-12-10)
- [ ] T125 (verify hecho el 2026-12-06: **PASA CON RESERVAS**; se cierra cuando T124 esté firmada y se resuelvan las reservas del informe)

**T101 — Interfaces**
- Produces: `buildWorkbook(spec: { layout: 'original' | 'app' | 'broken' | 'empty' | 'other'; projects: …; author?: string }) -> Promise<Buffer>` en `portfolio/test-fixtures.ts`.

**T102 — Interfaces**
- Consumes: la página `02-DOCS/wiki/pmo/formato-lectura-portafolio.md` (T126, fuente del lector: hojas, columnas por nombre, vocabularios, topes, errores y avisos) y los encabezados de `02-DOCS/wiki/pmo/formato-excel-pulse.md`; `readHeaderRow` del lector de la fase C en `src/modules/pmo/export/read.ts` (reutilizar, no duplicar).
- Produces: `readWorkbook(bytes: Uint8Array, fileName: string) -> Promise<{ projects: RawProject[]; author: string | null; idRange: [string, string] | null; warnings: string[] } | { unreadable: string }>`; nunca lanza.

**T105 — Interfaces**
- Produces: `PortfolioProject = { key; sourceId; source: { file; label; author: string | null; updatedAt: string; format: 'xlsx' | 'json' }; general; classification; weights: number[10]; controlPoints; milestones; raid; tests; benefits; warnings: string[] }` y `LoadResult = { projects: PortfolioProject[]; files: FileInfo[]; problems: { file: string; reason: string }[]; warnings: string[] }`, tal como en §3.1, **con tres precisiones de T126**: (1) `PortfolioProject` lleva `ranges: { budget: [n, n, n, n]; duration: [n, n, n, n] }` y `rangesSource: 'libro' | 'copia' | 'estándar'`, que `classify` necesita (Q2); (2) `FileInfo = { file, label, author: string | null, updatedAt, format, projectCount, idRange: [string, string] | null }` (Q3); (3) «las 10 calificaciones» del §3.1 son las **8 manuales** de `ClassificationData` más las 4 anclas; Presupuesto y Duración las deriva `classify` (Q4). Nivel, salud y riesgo **no** van en el modelo.

**T109 — Interfaces**
- Produces: `window.pulse.portfolio.load(): Promise<IpcResult<LoadResult>>`, sin argumentos; errores `NoTeamFolder` | `Unavailable`.

**T110 — Interfaces**
- Produces: `summarize(projects: PortfolioProject[], opts: { cutoff: string /* AAAA-MM-DD */; filters: Filters; includeClosed: boolean }) -> Summary`; no lee reloj ni disco.

**T106 — Interfaces**
- Consumes: `PortfolioProject[]` ya normalizados (T105), cada uno con `source.author: string | null`, `source.updatedAt` y `source.format`.
- Produces: `mergeProjects(projects: PortfolioProject[]) -> { projects: PortfolioProject[]; warnings: string[] }`; `key` = `sourceId` salvo repetido de autor distinto o desconocido (`sourceId·A`, `sourceId·B`, en orden de archivo).

**T107 — Interfaces**
- Produces: `scanTeamFolder(root: string) -> Promise<{ candidates: { path: string; kind: 'xlsx' | 'json'; mtimeMs: number; size: number }[]; problems: { file: string; reason: string }[] }>`; nunca lanza; solo `.xlsx` y las copias `.json`.

**T108 — Interfaces**
- Consumes: `scanTeamFolder`, `readWorkbook`, el lector JSON (`src/shared/team-folder/read.ts`) y `mergeProjects`.
- Produces: `loadPortfolio(root: string) -> Promise<LoadResult>`; clave de caché = ruta + `mtimeMs` + `size`; una llamada concurrente reutiliza la promesa en vuelo.

**T111 — Interfaces**
- Produces, además de `summarize` (T110): `scatterPoints(...)`, `lifecycleCounts(...)`, `nextControlPoints(...)`, `topRisks(...)`, `riskMatrix(...)`, `calendarEntries(...)`, `milestoneAlerts(...)`, `benefitsByType(...)`, `benefitsByProject(...)`; todas con `(projects: PortfolioProject[], opts: { cutoff: string; filters: Filters; includeClosed: boolean })` y sin leer reloj ni disco.

**T115 — Interfaces**
- Consumes: `window.pulse.portfolio.load()` (T109) y `summarize` (T110).
- Produces: `TABS: { key: 'portafolio' | 'proyecto' | 'riesgos' | 'hitos' | 'datos'; label: string; Component: (props: TabProps) => ReactElement }[]` y `TabProps = { summary: Summary; projects: PortfolioProject[]; load: LoadResult; cutoff: string; filters: Filters }`.

### Bloque 10 — interfaz: Portafolio, Proyecto, Datos y PDF

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T114 |  | Boceto del Tablero en HTML con la paleta y el logo de CMI de la fase B, las cinco pestañas, estados vacío/error y la maquetación de impresión en horizontal | el responsable aprueba el boceto por escrito (registro en `progress/` con fecha); capturas en `progress/img/pmo-portafolio-boceto/` | T113 | Spec: *What result they get* | 0 |
| T115 |  | Ruta del Tablero, entrada en la barra lateral y `PortfolioScreen` con carga al abrir, al volver a la ventana y cada 3 min; estados vacío, sin carpeta («elegirla») y error que conserva lo último bueno; **registro de pestañas** con un archivo de componente y de CSS por pestaña (para que T116–T118 y T121–T122 no compartan archivos); se recuerdan el tema y la última pestaña y los filtros se reinician al abrir | `npx vitest run src/modules/pmo/ui/portfolio/PortfolioScreen.test.tsx` verde con cliente falso y reloj falso: llama a `load` al volver y a los 3 min; vacío muestra mensaje y no error; reabrir restaura la última pestaña y el tema, y deja los filtros en su valor inicial | T114 | AC8, AC11, EDGE-2 | 1 |
| T116 | [P] | Pestaña Portafolio: seis indicadores, titular, tabla ordenable con filtros y fecha de corte, dispersión SVG, ciclo de vida, próximos PC, riesgos Altos vigentes; «Incluir cerrados» | `npx vitest run src/modules/pmo/ui/portfolio/PortfolioTab.test.tsx` verde; axe 0 violaciones; estado con texto y glifo | T115 | AC5, AC6, AC7, AC10 | 1 |
| T117 | [P] | Pestaña Proyecto: salud en sus cuatro señales, nivel, ruta de PC1 a PC7, hitos, RAID, pruebas por severidad, beneficios | `npx vitest run src/modules/pmo/ui/portfolio/ProjectTab.test.tsx` verde con axe | T115 | AC2, AC10 | 1 |
| T118 | [P] | Pestaña Datos: archivos leídos, contadores, avisos de calidad, «no se pudo leer» con motivo, aviso visible de ID repetido | `npx vitest run src/modules/pmo/ui/portfolio/DataTab.test.tsx` verde: ilegible listado con motivo; repetido con sufijo y aviso | T115 | AC1, AC3, AC4 | 1 |
| T119 |  | «Imprimir o guardar como PDF» de la pestaña visible en horizontal con filtros y corte activos: operación `portfolio.exportPdf` (principal, sin dependencia nueva); recuento de operaciones 23 | `npx vitest run src/main/api.test.ts` verde; e2e: la acción genera un PDF con tamaño > 0 y orientación horizontal, con los filtros y el corte activos, y cancelar el cuadro devuelve `saved: false`; un fallo no muestra ruta técnica | T116, T117, T118 | AC14 | 1 |
| T120 |  | Teclado y estados: todas las acciones del Tablero alcanzables con teclado, foco visible, ningún estado solo por color | `npx vitest run src/modules/pmo/ui/portfolio` verde con axe; recorrido por teclado en test de componente | T116, T117, T118 | AC10 | 1 |

**T119 — Interfaces**
- Consumes: pestaña visible, filtros y fecha de corte del renderer.
- Produces: `window.pulse.portfolio.exportPdf({ tab, filters, cutoff }): Promise<IpcResult<{ saved: boolean }>>` (plan §3.3); `saved: false` si se cancela el cuadro.

### Bloque 11 — Riesgos, y Hitos y beneficios

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T121 | [P] | Pestaña Riesgos: matriz 5×5 SVG de probabilidad por impacto, filtros por vigente/cerrado y nivel, detalle de mitigación, disparador y contingencia | `npx vitest run src/modules/pmo/ui/portfolio/RisksTab.test.tsx` verde con axe; un riesgo Alto vigente aparece en la matriz y en el detalle | T120 | AC5, AC10 | 1 |
| T122 | [P] | Pestaña Hitos y beneficios: calendario del portafolio con avance y línea de corte, hitos vencidos o a 30 días, beneficios por tipo y por proyecto | `npx vitest run src/modules/pmo/ui/portfolio/MilestonesTab.test.tsx` verde con axe; al mover el corte un hito pasa a vencido; un proyecto sin fechas no entra en el calendario y se lista con aviso | T120 | AC6, AC10, EDGE-1 | 1 |
| T123 |  | e2e del Tablero: abre con carpeta de ejemplo (original + exportado + ilegible), recorre las cinco pestañas, sin desborde a 375/768/1440 px y sin conexiones de red | `npm run e2e` verde, incluido `e2e/portafolio.e2e.ts`; el detector de conexiones no registra ninguna | T121, T122, T119 | AC1, AC3, AC9, AC10 | 1 |

**T121 y T122 — Interfaces**
- Consumen `TabProps` (T115) y las funciones de T111; `T121` usa `riskMatrix` y `topRisks`; `T122` usa `calendarEntries`, `milestoneAlerts`, `benefitsByType` y `benefitsByProject`.

### Cierre

| ID | [P] | Task | Done-check | Depends-on | Trace | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T124 |  | Revisión visual con capturas fechadas contra el boceto aprobado y prueba manual con la carpeta real del equipo, sin internet, registrada con fecha en `progress/pmo-portafolio.md` | capturas en `progress/img/pmo-portafolio-pantallas/`; el responsable firma la prueba manual (fecha en el registro) | T123 | AC1, AC9 | 0 |
| T125 |  | Todos los done-checks en verde y `verify` | cada fila de arriba marcada; `npx prettier --check src e2e`, `npx eslint src e2e --max-warnings 0`, `npx tsc --noEmit -p .`, `npx vitest run`, `npm run e2e` verdes; criterios AC1–AC14 y casos borde EDGE-1 y EDGE-2 con evidencia | todas | todos | — |

## Review Workload Forecast

| Dimension | Forecast | Why |
| --- | --- | --- |
| Estimated changed lines | 5.000 – 7.000 (≈ 55 % pruebas) | lector con fixtures y casos hostiles, modelo, fusión, caché, IPC, agregados puros y cinco pestañas con sus pruebas |
| Files / areas | ≈ 45 archivos: `portfolio/` (lectura y agregados), `ui/portfolio/` (cinco pestañas), `main/api.ts`, canales y preload, `renderer/App.tsx` y barra lateral, e2e, docs | tres áreas con contratos entre ellas (lector → modelo → agregados → UI) |
| Risk | máximo tier 1; ninguna tarea de tier 2; 1 revisor por tarea; revisión de seguridad explícita en T103 | `rsc risk` da nivel 1 sobre todas las rutas previstas; T114 y T124 son documentación y prueba manual (0) |
| Suggested delivery | ask-on-risk, por bloques sobre la rama de trabajo, sin push: (9) T126 y T101–T113, (10) T114–T120, (11) T121–T123, cierre T124–T125; el responsable aprueba cada bloque antes de su commit | supera con mucho el presupuesto de 400 líneas y 12 archivos; los bloques mantienen cada revisión pequeña. T114 (boceto) detiene el flujo hasta su aprobación |
