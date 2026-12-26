# Decisiones del proyecto (SDD)

Registro append-only. Cada entrada: fecha, decisión, opciones consideradas, porqué.

## 2026-12-02 — Base de la constitución v1.0.0 (ratificada)

| Decisión | Elegida | Opciones consideradas | Porqué |
|----------|---------|-----------------------|--------|
| Tecnología de la app | Electron + React + TypeScript | Tauri + React; .NET WPF/WinUI | Reutiliza los artefactos HTML/React hechos en chats de Claude; sin Rust; instalador Windows. |
| Archivo de intercambio | Excel `.xlsx` con hoja oculta `_meta` | JSON versionado; JSON + Excel | Legible y editable por el equipo. Riesgo de ediciones manuales mitigado con `_meta`, validación y errores visibles. |
| Dashboard del portafolio | Vista dentro de la app, leyendo la carpeta sincronizada con OneDrive | Power BI; página web aparte | Sin licencias extra ni infraestructura; sin credenciales. Contra: solo lo ve quien tiene la app. |
| Idioma | Interfaz, docs y commits en español; código en inglés | Todo en español | Las librerías y herramientas esperan identificadores en inglés. |

## 2026-12-02 — Control de versiones y revisión obligatoria

| Decisión | Elegida | Opciones consideradas | Porqué |
|----------|---------|-----------------------|--------|
| Control de versiones | `git init` con rama `main` | Sin git | Los controles de commit, revisión y entrega del harness requieren git. |
| Revisión obligatoria | `.rsc/sello-config.json` activo (`enabled: true`), con nivel 2 en `src/main/`, `src/preload/`, `src/shared/schema/` y configuración del instalador | Solo informativo en `REVIEW.md` | Lo que está en `REVIEW.md` como "siempre una persona" debe aplicarse, no solo listarse. |

## 2026-12-02 — Alcance del Núcleo PMO (fase specify, spec `pmo-proyecto`)

| Decisión | Elegida | Opciones consideradas | Porqué |
|----------|---------|-----------------------|--------|
| División del Núcleo PMO | 4 specs en orden: `pmo-proyecto`, `pmo-cronograma`, `pmo-transferencia-cierre`, `pmo-portafolio` | Un solo spec del núcleo | Son subsistemas distintos; los otros tres leen los datos del primero. |
| Unidad de archivo | Un `.xlsx` por proyecto con todo adentro | Un libro por persona (PULSE actual, hasta 40 proyectos y rango de IDs) | Cumple la constitución (principio 3); elimina rangos de IDs y el tope de 40. |
| Ciclo de vida | Las 7 fases PULSE con PC1 a PC7 | Las 5 etapas de la constitución | Es la metodología que el equipo ya usa. Requiere enmienda PATCH (v1.0.1) antes de `plan`. |
| Archivos PULSE existentes | No se importan en este ciclo; se conservan nombres de hojas y columnas | Importar desde el primer ciclo | Reduce alcance; la importación será un spec aparte. |
| Escalamiento de riesgo Alto | Regla del Tutorial: Patrocinador; además Comité Directivo en Estratégico | Regla del libro: Comité Directivo siempre | El Tutorial y el Tablero 21 coinciden; el libro era la versión desalineada. |
| Regla de ancla del RAID | Campo nuevo «Ancla afectada»; con ancla, el riesgo es Alto | Dejar la regla solo escrita en el Tutorial | Hoy ninguna fórmula la aplica. |
| Clasificación de cambios | Fuera de este ciclo (decisión diferida) | Incluirla | Falta definir el umbral; ningún archivo la registra hoy. |
| Modo de trabajo ASDD | Aprobar fase por fase | Autopiloto | Primer spec del proyecto; fija el estilo de los siguientes. |

## 2026-12-02 — Clarify de `pmo-proyecto`

| Decisión | Elegida | Opciones consideradas | Porqué |
|----------|---------|-----------------------|--------|
| Dónde se crean los proyectos | Carpeta del equipo (SharePoint sincronizada), configurada una vez; subcarpetas permitidas | Elegir carpeta cada vez | Es la que leerá Portafolio; habilita el ID único sin servidor. |
| ID de proyecto | `P-###`, siguiente libre de la carpeta; inmutable; duplicados se muestran como error | Prefijo por persona (`YH-001`); rangos por persona | Sin rangos; compatible con PULSE. Choque raro por sincronización, detectado y visible. |
| Parámetros de clasificación | Un juego único del equipo en su carpeta; copia en cada proyecto; recálculo con aviso | Fijos en la app; por archivo | Coherencia entre proyectos; un cambio se aplica una vez. |
| Beneficio en dinero (PC7 en Simple) | Por tipo: Ahorro de costos, Incremento de margen, Prevención de pérdidas | Campo Sí/No por beneficio | Sin campo extra; regla automática. |
| Diseño visual | Identidad PULSE, oscuro por defecto con cambio a claro, principios de Hallmark adaptados; boceto aprobado antes de `plan` | Copiar Dashboard 24 y Tutorial | Pedido del responsable. Hallmark (MIT) se usa como referencia, no como dependencia: sin fuentes ni fotos de internet. |

## 2026-12-02 — Constitución v2.0.0: la app es la fuente principal de datos

| Decisión | Elegida | Opciones consideradas | Porqué |
|----------|---------|-----------------------|--------|
| Fuente principal de datos | La app, con base **SQLite** local por persona (embebida, gratis, sin instalación) | Excel `.xlsx` por proyecto (v1.0.0); base por proyecto en la carpeta del equipo; una base única compartida en OneDrive | Pedido del responsable. Una base en carpeta sincronizada se puede dañar con guardados simultáneos. **Reemplaza** la decisión del 2026-12-02 «Archivo de intercambio: Excel `.xlsx` con `_meta`». |
| Cómo se comparten los datos | Copia de solo lectura publicada en cada guardado en la carpeta del equipo (OneDrive); el Portafolio la lee; la base local se reconstruye desde ella | SharePoint Lists vía Graph (pendiente de TI); servidor propio | Sin servidor ni credenciales (principio 4a); ningún dato vive solo en un equipo (4b). |
| Papel de Excel | Exportar (formatos PULSE + `_meta`) e importar cuando haga falta | Excel como captura principal | Pedido del responsable. |
| Importación | Spec aparte `pmo-importacion`: Excel exportado por la app y libros PULSE heredados | Dentro de `pmo-proyecto` | Mantiene acotado el primer spec. |
| Formato de exportación de `pmo-proyecto` | Plantilla del libro de portafolio PULSE: Proyectos, Clasificación, Puntos de Control, Hitos, RAID, Pruebas, Beneficios, más `_meta` | Formato propio | Pedido del responsable: «usando los formatos de los artefactos ya brindados». |
| Dependencia nueva (principio 18) | SQLite | — | Dominio público, embebida, sin servidor, madura. La librería concreta para Electron se elige y justifica en `plan`. |
| Enmienda v1.0.1 | Descartada; su contenido (7 fases PULSE) quedó dentro de v2.0.0 | Ratificarla por separado | Nunca se ratificó; la v2.0.0 la incluye. |

## 2026-12-02 — Boceto de `pmo-proyecto` aprobado

| Decisión | Elegida | Opciones consideradas | Porqué |
|----------|---------|-----------------------|--------|
| Referencia visual | Boceto `02-DOCS/wiki/design/bocetos/pmo-proyecto.html` («Apruebo el boceto») | — | Requisito previo a `plan` (spec, *Qué resultado obtiene*). |
| Estilo base | `data-terminal` (seed 427948842) con paleta y tipografía PULSE | `true-black-flat` | Sesiones largas con tablas densas; el acento queda como una línea de 1 px que marca selección. |
| Navegación | Barra lateral con etiquetas | Riel de íconos (lo que dio el sorteo) | Equipo con nivel técnico mixto: etiquetas por defecto. |
| Tipografía | IBM Plex Sans (texto y cifras con dígitos tabulares) + IBM Plex Mono (solo IDs), dentro del instalador | Archivo + Plex Sans + Plex Mono (3 familias, como el artefacto PULSE) | Máximo 2 familias (Hallmark); sin fuentes de internet. |
| Mayúsculas | No: mayúscula inicial en todo | Encabezados en mayúsculas | Lectura de tablas; Hallmark. |
| Elemento propio | Línea de vida PULSE: 7 fases como estaciones sobre las 7 columnas de PC | Matriz sola | Hace la pantalla de PULSE y no de cualquier herramienta. |

## 2026-12-02 — Plan de `pmo-proyecto` (borrador, pendiente de aprobación)

| Decisión | Elegida | Opciones consideradas | Porqué |
|----------|---------|-----------------------|--------|
| Forma de la app | Dominio PULSE puro y compartido; todo acceso a disco en el proceso principal tras una API IPC estrecha; la base guarda solo lo capturado y lo calculado se deriva al leer | Guardar valores calculados | La mayoría de los criterios se prueban como funciones puras; principio 16; sin datos desfasados al cambiar parámetros (CA-27). |
| Formato de la copia publicada | Un JSON por proyecto, `pmo-proyecto/<ID>.json`, con `meta`, `paramsUsed`, `computed` y `data`; escritura atómica | `.xlsx` publicado; copiar la base `.db` | Validable por esquema, legible sin SQLite, sin fórmulas; una base en OneDrive se daña. |
| Parámetros del equipo | `parametros-equipo.json` en la carpeta del equipo | Dentro de cada copia | Un solo juego para todos (decisión de *clarify*). |
| Autor | Usuario de Windows de la sesión | Nombre capturado en la primera ejecución | Sin campo nuevo; se puede cambiar si el responsable lo pide. |
| Dependencias propuestas (principio 18, se confirman en `implement`) | SQLite con `better-sqlite3` (plan B `node:sqlite`), `exceljs`, `zod`, Electron Forge | `node:sqlite` directo; SheetJS; validadores a mano; electron-builder | Madurez, licencias MIT/dominio público, sin red. El driver se decide con un spike en la tarea 1. |

## 2026-12-02 — *anti-slop-design* para todo el frontend

| Decisión | Elegida | Opciones consideradas | Porqué |
|----------|---------|-----------------------|--------|
| Guía de diseño del frontend | Skill `anthropic-skills:anti-slop-design`, adaptada en `principios-de-diseno.md` (§anti-slop), con orden constitución → `DESIGN.md` → principios → skill | Seguir solo Hallmark + `DESIGN.md` | Pedido del responsable. Las reglas clave se copian al wiki para que valgan sin la skill instalada. |
| Tamaño de texto | 15 px texto, 14 px datos densos; escala de 6 tamaños 12 · 14 · 15 · 18 · 22 · 26 | 16 px (principio anterior); 14 px (boceto original) | La skill pide 15-18 px y 5-6 tamaños; 16 px resta densidad a una herramienta de tablas. Corrige un choque entre los principios (≥ 16) y el boceto (14). |
| Diales | Varianza 2 · movimiento 3 · densidad 7 | — | Pantallas de trabajo en sesiones largas. |
| Boceto aprobado | Ajustado a la nueva escala y a los detalles de pulido; misma estructura | Dejarlo como estaba | La referencia visual debe coincidir con las reglas; inspector 0 fallos en ambos modos. |

## 2026-12-04 — Plan de `pmo-proyecto` aprobado y lista de tareas

| Decisión | Elegida | Opciones consideradas | Porqué |
|----------|---------|-----------------------|--------|
| Plan técnico | Aprobado tal cual, tras leer el PDF visual | Pedir cambios | El responsable lo revisó («ok, revisé el pdf, y podemos continuar»). |
| Bocetos de las demás pantallas | Tarea propia (T020) antes de construir la UI (T021+) | Diseñarlas durante `implement` | Diseño primero: cada pantalla necesita una referencia aprobada (CA-20, CA-30). |
| Entrega | ~~*autochain*: 6 PR por bloque~~ — reemplazada abajo | Un solo PR | 7.000-10.000 líneas superan el presupuesto de revisión de 400. |

## 2026-12-04 — Entrega de `pmo-proyecto`: directo a `main` (hallazgo #1 de `analyze`)

| Decisión | Elegida | Opciones consideradas | Porqué |
|----------|---------|-----------------------|--------|
| Entrega | 6 bloques de commits directo en `main`, sin PR; revisión por tier en cada tarea y `verify` al cerrar cada bloque | Enmendar el principio 13 para exigir PR | Decisión del responsable («Directo a main»). Cumple la constitución tal cual; el equipo sigue siendo de una persona. |
| Parámetros en el Excel | 8.ª hoja visible «Parámetros» (CA-33) | Columnas en `_meta`; quitar la frase del spec | Decisión del responsable («8.ª hoja Parámetros»): el libro PULSE ya la tiene y `_meta` está oculta. |
| Formato Excel en el wiki | Tarea nueva T030 antes de T017 | Escribir los encabezados solo en código | Principio 24; deja revisar las columnas contra la plantilla antes de construir. |

## 2026-12-04 — Dependencias del esqueleto  (feature: pmo-proyecto, task: T001)

Principio 18: cada dependencia nueva se justifica aquí. Todas fijadas a versión exacta en `package.json`.

| Dependencia | Versión | Para qué | Licencia | Alternativa descartada |
|-------------|---------|----------|----------|------------------------|
| electron | 45.6.1 | Shell de escritorio (constitución 1) | MIT | — (fijado por la constitución) |
| @electron-forge/cli, maker-squirrel, plugin-vite, plugin-fuses, shared-types, @electron/fuses | 8.0.1 · 2.1.3 | Empaquetar e instalador por usuario de Windows; fusibles de seguridad | MIT | electron-builder: Forge es la herramienta oficial y trae la plantilla Vite |
| electron-squirrel-startup | 1.0.1 | Accesos directos al instalar/desinstalar en Windows | Apache-2.0 | — (requisito de Squirrel) |
| vite, @vitejs/plugin-react | 8.4.1 · 6.3.1 | Compilar main, preload e interfaz | MIT | webpack: más lento, la plantilla oficial usa Vite |
| react, react-dom | 19.3.1 | Interfaz (constitución 1) | MIT | — (fijado por la constitución) |
| zod | 4.6.7 | Validar copias, parámetros y argumentos IPC (plan §7, constitución 16-17) | MIT | Validación a mano: más código y sin tipos derivados |
| typescript | 6.0.3 | Tipado `strict` (constitución 5) | Apache-2.0 | — |
| vitest, @vitest/coverage-v8 | 5.1.2 | TDD y cobertura ≥ 80 % (constitución 7) | MIT | Jest: más lento con ESM/Vite |
| eslint, @eslint/js, typescript-eslint, eslint-plugin-react-hooks, eslint-config-prettier, globals, prettier | 10.16.0 · 10.0.1 · 8.74.0 · 7.1.1 · 10.1.9 · 17.15.0 · 3.10.2 | Lint y formato sin advertencias (constitución 5) | MIT / Apache-2.0 | oxlint + oxfmt (venían en la plantilla): el plan fija ESLint + Prettier |
| @types/node, @types/react, @types/react-dom, @types/electron-squirrel-startup | 22.20.7 · 19.3.3 · 19.3.0 · 1.0.2 | Tipos | MIT | — |

**`npm audit`:** `--omit=dev` → 0 vulnerabilidades. Con dependencias de desarrollo: 1 alta en `tar` ≤ 8.0.1
(GHSA-9hmx-4f52-v64x), traída por `@electron-forge/cli` → `@electron/rebuild` → `node-gyp` → `tar` 7. El arreglo
exige `tar` 8, fuera del rango de node-gyp; forzarlo arriesga romper la compilación nativa (T002). Solo corre en
la máquina de desarrollo al compilar módulos nativos de fuentes conocidas y no entra en el instalador.
**Aceptado**; se revisa al actualizar Forge.

## 2026-12-04 — Driver SQLite: `node:sqlite` (plan B), no `better-sqlite3`  (feature: pmo-proyecto, task: T002)

- **Contexto:** spike del riesgo R-1 (el driver nativo no compila o no se empaqueta para Electron).
- **Opciones:** (a) `better-sqlite3` 13.2.0, la recomendación del plan: módulo nativo. (b) `node:sqlite`, integrado
  en el Node de Electron. (c) sql.js (WASM): descartado sin probar, porque escribe toda la base en memoria y
  la vuelca entera al guardar.
- **Evidencia:** Electron 45.6.1 trae Node 24.23.0, y `node:sqlite` abre, escribe y lee sin bandera. El instalador
  `PULSE PMO-0.1.0 Setup.exe` (Squirrel, por usuario, sin administrador) se instaló en modo silencioso.
  `PULSE PMO.exe --self-check` escribió y releyó una fila en `%APPDATA%\PULSE PMO\pulse.db` (`ok: true`,
  salida 0). Las pruebas de Vitest usan la misma API en Node 26.
- **Decisión:** `node:sqlite` (`DatabaseSync`), con diario WAL y claves foráneas activas.
- **Por qué:** sin módulo nativo, no hay que compilar dos veces (ABI de Electron y ABI de Node para las
  pruebas), ni sacarlo del empaquetado de Vite, ni desempaquetarlo del asar. Además es la misma API en las
  pruebas y en la app, y no agrega ninguna dependencia (principio 18). **Riesgo aceptado:** la API figura como
  «release candidate» en Node 24. Si cambia al actualizar Electron, lo detectan las pruebas de la capa
  `src/shared/db`, y el plan A (`better-sqlite3`) sigue disponible.
- **npm 11 bloquea los scripts de instalación por defecto:** se aprueban solo `electron@45.6.1` (descarga su
  binario) y `electron-winstaller@5.4.4` (elige el 7z del instalador) en `allowScripts` de `package.json`. Sin
  esto, `npm install` deja Electron sin binario.
- **`npm audit --omit=dev`:** 0 vulnerabilidades.
- **Ubicación de los datos (revisión de T002):** `userData` se fija en `%LOCALAPPDATA%\PULSE PMO`, no en
  Roaming (`%APPDATA%`). Los perfiles móviles y la redirección de carpetas por GPO copian Roaming a un servidor,
  y la base no puede vivir en una carpeta sincronizada (3a/4a). La comprobación usa su propio `self-check.db`,
  de modo que `pulse.db` queda vacía para las migraciones (T010). Además escribe, cierra, reabre y relee.
  Repetida en la app instalada: `ok: true`, salida 0.
- **Empaquetado:** `packagerConfig.tmpdir: false`. Con la carpeta temporal, el antivirus corporativo bloqueaba
  el renombrado de la plantilla copiada (`EPERM`, 3 intentos seguidos). Sin ella, `npm run make` sale con 0.

## 2026-12-04 — Fuentes IBM Plex empaquetadas (T003)

- **Contexto:** DESIGN.md usa IBM Plex Sans y Plex Mono; CA-31 y la constitución 17 prohíben recursos de
  internet en la app.
- **Opciones:** (a) `@fontsource/ibm-plex-sans` y `@fontsource/ibm-plex-mono` 5.3.0 por npm. (b) Copiar los
  `.woff2` a mano al repositorio. (c) Fuentes del sistema (Segoe UI): no cumple DESIGN.md.
- **Decisión:** (a), versiones fijadas exactas, solo el subconjunto latino (incluye acentos y ñ): Sans 400/500/600
  y Mono 400. Licencia OFL-1.1.
- **Por qué:** npm deja la versión y la licencia trazables, y Vite copia los archivos al paquete. La CSP
  (`font-src 'self'`) impide cargarlas de fuera. Comprobado en la app empaquetada: carga «IBM Plex Sans» sin
  errores de CSP, sin red.
- **`npm audit --omit=dev`:** 0 vulnerabilidades.
- **CSP:** se inserta como `<meta>` solo en el paquete (plugin de Vite con `apply: 'build'`). El servidor de
  desarrollo no la lleva, porque el HMR de Vite usa scripts en línea.

## 2026-12-04 — Formato del Excel PULSE aprobado (feature: pmo-proyecto, task: T030)

- **Contexto:** el exportador (T017) copia la página `02-DOCS/wiki/pmo/formato-excel-pulse.md` (principio 24). En el
  repositorio no hay un libro PULSE con que compararla; seis posiciones de columna eran supuestas.
- **Decisión:** el responsable aprueba la página tal como está: «Apruebo T030». Quedan confirmadas las seis
  posiciones (Nivel de gobierno en la col. 18 de Proyectos; Presupuesto y Duración intercalados en Clasificación;
  Puntaje y Nivel de escalamiento tras Impacto en RAID; % avance antes de Estado en Beneficios; columnas nuevas al
  final; nombres exactos).
- **Por qué:** sin esta aprobación, la prueba celda a celda de T017 compararía contra un formato no validado.

## 2026-12-04 — Librería de Excel: `exceljs` 4.4.0 (feature: pmo-proyecto, task: T017)

- **Contexto:** «Exportar a Excel» escribe un `.xlsx` con 8 hojas, una hoja oculta `_meta` y formatos de celda, sin
  Excel instalado y sin red (principios 17 y 18).
- **Opciones:** (a) `exceljs` 4.4.0 (MIT), la recomendación del plan. (b) SheetJS: la versión de npm está
  congelada y las nuevas se publican fuera de npm. (c) Escribir el XML de Office a mano: demasiado código propio
  para hojas ocultas y formatos.
- **Decisión:** (a), versión fijada exacta.
- **`npm audit --omit=dev`:** 0 críticas, 0 altas, 7 moderadas, todas de dependencias de `exceljs`:
  `uuid` < 11.1.1 (falta de control de límites en v3/v5/v6 cuando se pasa un búfer; `exceljs` solo usa v4) y
  `glob` (un patrón `ignore` absoluto se salta si la ruta tiene llaves; lo usa `archiver` para comprimir carpetas,
  y aquí solo se comprimen búferes en memoria). Ninguna se alcanza desde nuestro uso. La corrección que propone
  npm baja a `exceljs` 3.4.0, una versión vieja: se descarta.
- **Riesgo aceptado:** `exceljs` no publica desde 2024. Si un aviso alto o crítico aparece, se revisa la opción (c).

## 2026-12-04 — Bocetos de las demás pantallas aprobados (feature: pmo-proyecto, task: T020)

- **Contexto:** cada pantalla necesita una referencia aprobada antes de construir la interfaz (CA-20, CA-30;
  decisión del plan «Bocetos de las demás pantallas»).
- **Decisión:** el responsable aprueba los cinco bocetos: «apruebo». Están en `02-DOCS/wiki/design/bocetos/`:
  `mis-proyectos.html`, `primera-vez.html`, `captura.html` (clasificación, Puntos de Control, hitos, RAID, pruebas,
  beneficios y datos generales), `parametros.html` y `recuperar.html`, con estilos y shell comunes en `_pulse.css`
  y `_shell.js`. Heredan `DESIGN.md` y el boceto aprobado de la pantalla del proyecto; no se repartió una dirección
  nueva.
- **Evidencia:** `lint.mjs --app` 0 FAIL; `inspect.mjs --app` 0 FAIL en las cinco pantallas a 1440, 768 y 375 px,
  en fondo oscuro y claro (más las vistas de PC con veto y del editor RAID). Avisos aceptados: crema PULSE, mono
  solo en IDs, líneas de 1 px con `box-shadow`, panel lateral fijo más corto que la columna principal. Un revisor
  sin contexto dio «fix»; sus cinco defectos se corrigieron (calificación seleccionada sin relleno de botón
  principal, motivo de salud visible en teléfono, «Recuperar proyectos» en una línea, guardar siempre visible en
  Parámetros, marca de datos de ejemplo en todas las pantallas).
- **Entrega del bloque 6:** el responsable pide correr T021–T029 en una **sesión nueva con el modelo Sonnet**, para
  ahorrar uso semanal; Opus queda para las tareas tier 2.

## T026 — Recuperar, exportar y base rota (2026-12-04)

- **Operación nueva `recovery.rebuild` (20 operaciones):** con la base dañada pide la carpeta del equipo **antes** de
  mover nada (si la persona cancela, todo queda igual), aparta `pulse.db` como `pulse.db.rota-AAAA-MM-DD-HHMMSS`
  (con `-wal`/`-shm` y sufijo `-2`, `-3` si el nombre existe; nunca se borra), crea una base nueva y guarda la
  carpeta. Los proyectos se traen con `recovery.scan`/`apply` desde la pantalla, con casillas: la persona decide.
- **`openDatabase` suelta el archivo si no es una base:** antes dejaba el manejador abierto y en Windows no se
  podía apartar el archivo (EPERM). Corregido con prueba (archivo con basura).
- **«Exportar a Excel» vive en la pantalla del proyecto** (`ExportButton`, junto al sello de publicación, como en el
  boceto `pmo-proyecto.html`); cancelar el diálogo de guardar no muestra error.
- **Sin carpeta + ruta `#/recuperar`:** ya no cae en la primera vez; muestra el estado «Sin carpeta» del boceto.

### T026 — correcciones de la revisión (nivel 2)

- **Apartar es todo o nada:** `pulse.db`, `-wal` y `-shm` se renombran juntos; si uno falla, lo ya movido vuelve a su
  nombre en orden inverso y se responde con el código nuevo **`ArchiveFailed`** («No se movió ni se borró nada…»).
  Si además deshacer falla, el mismo código lleva un mensaje que nombra lo que quedó con la fecha. Motivo: un `-wal`
  separado de su base se descarta al abrir una base nueva y se pierden transacciones.
- **Nombre libre para los tres:** el sufijo `-2`, `-3` se elige si existe el nombre o su `-wal`/`-shm` (en Windows
  renombrar sobrescribe).
- **Fecha local** en el nombre apartado (como `when()` de la interfaz), no UTC.
- **Dos «Recuperar» a la vez:** tras el diálogo de carpeta se vuelve a mirar si la base ya funciona (`DatabaseOk`).
- **Reintento tras `RebuildFailed`:** si el intento anterior creó una `pulse.db` nueva que no pudo actualizarse, el
  reintento la reutiliza (está vacía: nunca se abrió para la persona) y responde con el nombre de la base rota ya
  apartada. Solo en memoria: si la app se reinicia entre medias, esa base vacía se aparta como `-2`. No se borra nada.
- **`AppOptions.rename`** (solo pruebas) para forzar un renombrado que falla.
- **Abiertas para la persona (spec, no decididas):** (Q1) `MigrationFailed` incluye «base de una versión más nueva» y
  fallos pasajeros: ahí «Recuperar mis proyectos» apartaría una base sana. (S2) `rebuild` guarda solo `teamFolder`,
  no la subcarpeta de T021: las publicaciones siguientes pueden duplicar IDs.

## T027 — pruebas e2e con la app Electron real (2026-12-05)

- **Ruta elegida: app sin empaquetar, compilada con Vite y manejada con `playwright-core`.** `e2e/build.ts` compila
  main, preload y renderer con las mismas fuentes y la config del renderer (CSP de producción incluida) a
  `.vite/e2e/`, y `_electron.launch` abre el Electron ya instalado. El paquete de Forge no sirve: sus fusibles
  (RunAsNode y EnableNodeCliInspectArguments apagados, constitución 16) impiden a Playwright conectarse; no se
  tocan. Se descartó `electron-forge start` (servidor de desarrollo sin CSP estricta: no probaría el requisito).
  Limitación: las e2e prueban el código y las opciones de ventana, no los fusibles del `.exe` (eso sigue en T028/T029).
- **Dependencia nueva (principio 18): `playwright-core` 1.65.2, exacta, solo devDependency.** Motivo: controlar
  Electron por CDP sin descargar navegadores. No se instaló `@playwright/test`: vitest ya es el ejecutor
  (`vitest.e2e.config.mts`, `include: e2e/**/*.e2e.ts`, un solo proceso, tiempos largos). `npm test` no corre las e2e.
- **Cambio en `src/main/main.ts`:** `userData` respeta el interruptor estándar de Chromium `--user-data-dir` si viene
  en la línea de comandos (`src/main/paths.ts`, con prueba) y, si no, usa `%LOCALAPPDATA%/PULSE PMO` como antes.
  Es seguro: solo cambia dónde guarda sus propios datos la app quien la lanza (ya podía hacerlo con variables de
  entorno), no abre ninguna puerta nueva a la página ni a la red; sin el interruptor el comportamiento no cambia.
- **Diálogo de carpeta:** las e2e sustituyen `dialog.showOpenDialog` desde el proceso principal
  (`electronApp.evaluate`) para elegir una carpeta temporal. No hay código de prueba dentro de la app.
- **Datos temporales:** cada recorrido usa perfil y carpeta de equipo en `os.tmpdir()`, borrados al terminar.
  El cierre forzado usa `taskkill /T /F` (si no, los procesos hijos de Chromium retienen la carpeta).
- **Capturas (T028):** `npm run e2e:shots [-- <carpeta>]` (por defecto `02-DOCS/wiki/sdd/progress/img/pmo-proyecto-t028/`)
  genera 72 PNG (12 pantallas x 375/768/1440 x claro/oscuro) con el proyecto SCADA de muestra. El ancho se fija con
  `page.setViewportSize` (la ventana real varía 1 px por la escala de pantalla).
- **HALLAZGO (CA-16, no corregido):** el borrador se guarda a los 400 ms. Si la ventana se cierra antes (ordenado, no
  solo forzado), lo escrito se pierde: no hay flush en `pagehide`/`beforeunload` y el `useEffect` de limpieza de
  `useDraft` no corre al descargar la página. Comprobado en Electron: teclear y cerrar de inmediato, al relanzar el
  campo vuelve al valor guardado. El recorrido e2e espera el sello «Borrador guardado» antes de matar, como pide la
  spec (pérdida de como máximo el último campo editado).

### T027 — correcciones de la revisión

- **`--user-data-dir` más estricto (`src/main/paths.ts`):** el interruptor solo se acepta si es una ruta **absoluta** y
  ninguno de sus segmentos es `OneDrive`, `SharePoint` o empieza por `OneDrive -` (sin distinguir mayúsculas). Si no, se
  ignora y se usa `%LOCALAPPDATA%/PULSE PMO`. Motivo: la base no puede vivir en una carpeta sincronizada
  (constitución 3a/4a), tampoco por un interruptor puesto por error. Pruebas: vacía, relativa, sincronizada (6 casos),
  absoluta válida y un nombre que solo contiene «OneDrive» dentro de otro (vale).
- **Sin red, ahora también el proceso principal:** `e2e/net-hook.cjs` se carga con `-r` antes que la app (Playwright
  borra `NODE_OPTIONS`, por eso no se usa) y anota en un archivo temporal cada intento no local de fetch, http/https,
  `net.Socket.connect`, `dns.lookup`, `net.request`/`net.fetch` de Electron y `webRequest.onBeforeRequest`. El recorrido
  exige 0. Prueba de control positiva: el detector ve un `fetch` y un `net.request` provocados desde main. Mutante
  comprobado: un `fetch('https://example.com/…')` al arrancar `startApp` hace fallar las dos pruebas. Los interruptores
  de red de Chromium se quedan solo como cinturón: obligan a que la app funcione sin camino a la red; la prueba no
  depende de ellos.
- **`window.pulse` es lo único que el preload añade:** se comparan las propiedades propias de `window` contra un marco
  en blanco (sin preload); la única de más debe ser `pulse`. Mutante comprobado: `exposeInMainWorld('api2', …)` en el
  preload falla con `['api2','pulse']`.
- **Limpieza fiable:** `launch` mata el proceso si falla después de lanzarlo; un registro de pids vivos se mata en
  `afterEach` y `killStragglers` (solo Electron con `--user-data-dir=…pulse-e2e-…`) en el inicio y el `teardown` del
  global-setup; `cleanup` nunca lanza (un fallo de borrado tapaba el error original). Mutante comprobado: selector
  inexistente en `waitForFirstScreen` falla con su error y deja 0 `electron.exe` y ninguna carpeta nueva en `%TEMP%`.
- **No cubierto por e2e (a mano sobre `out/`, en T028/T029):** el arranque ≤ 5 s de la constitución 21 medido en el
  `.exe` empaquetado (las e2e miden la app sin empaquetar: ~1,7 s) y los fusibles del `.exe` (RunAsNode,
  EnableNodeCliInspectArguments, etc., constitución 16), que Playwright no puede ejercitar porque impiden su conexión.
  La prueba de arranque de las e2e es una cota de regresión del código, no la medición de la constitución 21.

## 2026-12-05 — Bloque 6: dependencias de prueba de la interfaz y notas de la cola (feature: pmo-proyecto, tasks: T021–T029)

- **Dependencias nuevas (principio 18), solo devDependencies, versiones exactas, todas MIT:** `@testing-library/dom` 10.4.2, `@testing-library/react` 16.3.3, `@testing-library/user-event` 14.6.14 (pruebas de componente por lo que ve y hace la persona), `jsdom` 31.0.1 (entorno de esas pruebas, por archivo con `// @vitest-environment jsdom`), `axe-core` 4.14.1 (cero violaciones de accesibilidad por pantalla; la regla de contraste está desactivada en jsdom porque no calcula estilos, y los tokens de DESIGN.md la cubren). `playwright-core` 1.65.2 se decidió en T027 (más arriba).
- **Nota T021:** `setup.setSubfolder` valida el nombre con `subfolderProblem` (src/shared/ipc/subfolder.ts) en ambos lados de la frontera IPC.
- **Nota T022 / T026:** `teamFolder.problems` lleva `duplicateId` estructurado; la pantalla ya no lee el texto en español para reconocer un choque de ID.
- **Nota T025:** no se muestra «Versión N · guardada por…» en Parámetros; `TeamParamsRead` no trae versión ni autor. Si se quiere esa línea, hay que añadir esos datos al archivo de parámetros (cambio de formato, no de pantalla).
- **Nota de estructura:** las pantallas del Núcleo PMO viven en `src/modules/pmo/ui/`; el caparazón y las piezas genéricas, en `src/renderer/`.
- **Preguntas abiertas para el responsable (T026), no decididas:** (Q1) ofrecer «Recuperar mis proyectos» cuando la base es de una versión más nueva aparta una base sana; (S2) la reconstrucción no restaura la subcarpeta de T021. Abierta también (T024, S2): unicidad y obligatoriedad de los ID H-nn / R-nn / PR-nn, y el prefijo `PR`, inventado.
- **Laguna conocida de CA-16 (T023/T027):** el borrador se guarda a los 400 ms y no hay vaciado al cerrar la ventana; cerrar de inmediato tras teclear pierde lo de ese instante. Está dentro de «como máximo el último campo», pero conviene decidir si se añade `pagehide`.

## 2026-12-05 — Decisiones de spec del bloque 6 (responsable)

- **Q1 (T026):** bloquear «Recuperar mis proyectos» cuando `MigrationFailed` es una base de versión más nueva o un fallo pasajero; solo se muestra «Actualiza la app» y no se aparta nada. `rebuild` queda para bases realmente rotas.
- **CA-16:** añadir vaciado del borrador pendiente al cerrar la ventana (`pagehide`), con prueba e2e de cierre forzado.
- **S2 (T026):** `rebuild` restaura la subcarpeta de T021 (de las copias publicadas, o la pregunta) y la guarda junto a `teamFolder`.
- **S2 (T024):** los ID H-nn / R-nn / PR-nn son obligatorios y únicos dentro del proyecto. Falta confirmar el prefijo `PR` de pruebas.
- Estado: decididas, **aún sin implementar**. Cada una necesita su tarea con prueba en rojo primero; Q1 y la subcarpeta tocan código de tier 2.

## 2026-12-05 — T031 (Q1) y T032 (S2 de T026): causa del fallo de la base y subcarpeta al reconstruir (feature: pmo-proyecto)

- **Causa del fallo (T031):** `migrate` devuelve `cause: 'corrupt' | 'newerVersion' | 'transient'` y `getState` la expone como `dbCause`. Solo cuentan como `corrupt` los códigos del motor SQLITE_CORRUPT (11) y SQLITE_NOTADB (26), sobre el código primario (`errcode & 0xff`), y una versión guardada inválida. Todo lo demás (bloqueo, disco, permisos, errores sin código del motor, migraciones mal numeradas) es `transient`: ante la duda no se aparta nada.
- **`recovery.rebuild` rechaza** con `NewerDatabase` o `TransientDatabase` (mensaje en español, «No se movió ni se borró nada») **antes** de abrir el diálogo de carpeta. `archive()` y el reintento tras `RebuildFailed` no cambian; un fallo dentro de la reconstrucción conserva la causa `corrupt` para que se pueda reintentar.
- **«Reintentar» sin operación nueva:** con causa `transient`, `setup.getState` vuelve a intentar abrir y migrar la base (nunca aparta nada). Así el contrato IPC sigue con 20 operaciones; el botón «Reintentar» de Recuperar y de Mis proyectos solo vuelve a leer el estado.
- **Subcarpeta al reconstruir (T032):** `findOwnSubfolder` (recovery.ts) mira dónde están las copias válidas de la persona: un solo sitio que sea la raíz o una subcarpeta válida de T021 → se guarda como `subfolder` antes que `teamFolder`. Si no hay copias propias, o están en varios sitios o en una carpeta anidada, se guarda la preferencia `subfolderMissing = '1'`: `getState` dice `subfolderMissing: true`, el publicador no publica (los proyectos quedan «Pendiente de publicar») y la interfaz lleva a «Tu subcarpeta» fuera de la pantalla de recuperar. `setup.setSubfolder` (también con la raíz) quita la marca y publica lo pendiente.

## 2026-12-05 — Spec `pmo-portafolio` (borrador)

- Tablero del portafolio: se **reescribe** sobre el dominio de la app (no se incrusta el HTML original). Lee **todos los libros** de la carpeta del equipo, originales y exportados por la app. Las 5 pestañas, en dos bloques. Todos lo ven, solo lectura.
- Compatibilidad: la exportación de la app debe igualar el formato de los libros originales (fase C) y el Tablero debe nacer con el look and feel de CMI (fase B).
- PDF: en el original son impresión del navegador a PDF en el Cronograma (horizontal) y en la Transferencia (Acta). Se mantienen en `pmo-cronograma` y `pmo-transferencia-cierre`; el Tablero original no lo tiene (pregunta abierta en la spec).
- Tutorial de la metodología: elemento aparte, al final.

## 2026-12-05 — Plan `pmo-portafolio` (borrador)

- Dos lectores, un modelo: el Tablero lee los libros `.xlsx` y las copias JSON ya publicadas, y los normaliza al mismo modelo. No se publica un `.xlsx` desde la app (evita duplicar publicaciones y tocar T012–T018).
- Mismo proyecto en dos formatos y mismo autor: gana la lectura más reciente, sin aviso de repetido. Autor distinto: sufijo y aviso.
- Sin librería de gráficos nueva (SVG y CSS propios); sin base nueva; caché por archivo en el proceso principal; una operación IPC nueva (`portfolio.load`).
- Reglas solo en el dominio; golden común con `Mis proyectos`. Lector y agregados puros se construyen sin esperar al look and feel (B) ni a la exportación igualada (C); la interfaz sí espera.

## 2026-12-05 — Look and feel de CMI aprobado (fase B, base)

Boceto aprobado: `02-DOCS/wiki/design/bocetos/look-and-feel-cmi.html`. Decisiones de la persona responsable:

- **Variante A (tonal)** de barra lateral, con botón para esconderla (ícono estándar de panel lateral) y estado recordado por persona (`setup.setSidebar`, preferencia `sidebarCollapsed`; la operación 21 del contrato IPC).
- **Tipografía:** Archivo en títulos y cifras de KPI (como los dashboards originales); cuerpo IBM Plex Sans; IDs en IBM Plex Mono. Archivo se empaqueta con `@fontsource/archivo` 5.3.0 (OFL-1.1), pesos 600 y 700, subconjunto latino. `npm audit --omit=dev`: sin hallazgos nuevos (siguen las 7 moderadas de `exceljs`).
- **Logo de CMI solo en la cabecera de cada pantalla**, sobre placa blanca; no en la barra lateral. El PNG sale del build como archivo (`assets/somoscmi-*.png`, > 4 KB, no se incrusta); la CSP no cambió (`img-src 'self' data:` ya lo permite).
- **Naranja `#ff8800` en claro aceptado** como en el boceto (2,2:1 como forma sin texto); el estado va también en texto, glifo y relleno.
- **Sin atajo de teclado** para la barra. En ≤ 1100 px la barra pasa a barra superior con «Menú» y el botón de panel no aplica.
- **Tokens del boceto** en `src/renderer/pulse.css`; el naranja pasa a poder usarse como relleno (botón primario, chip activo, ítem activo de la barra, borde de KPI). DESIGN.md reescrito.
- **Decisiones mías dentro del margen, a confirmar:** (1) pesos de Archivo 600 y 700 (el boceto no usa Archivo); (2) el borde de los campos conserva `control` en vez de `border` del boceto; (3) la píldora «naranja» lleva fondo `accent-soft` y las de la barra lateral fondo sólido, porque el tinte del boceto no llegaba a 4,5:1 en claro; (4) grupos «Trabajo» / «Ajustes» en la barra: Mis proyectos / Parámetros del equipo y Recuperar mis proyectos; (5) las pantallas aún sin `PageHeader` reciben del Shell una barra mínima (botón de panel, tema, logo); el botón de tema salió de la barra lateral; (6) altura de controles 34 → 40 px.
- **Pregunta abierta:** el borde de campos (`control`) queda en 1,7-1,9:1 como forma (WCAG 1.4.11 pide 3:1); el boceto usa uno aún más tenue. Hay que decidir si se sube.
- **No verificado:** instalador empaquetado (e2e usa el build sin empaquetar), lector de pantalla real.

- **2026-12-05 · Fase A, Complejidad tecnológica:** el puntaje sale de una lista de verificación de 6 casillas (`min(5, 1+n)`), derivado y no guardado; `techForced` permite forzar el valor 1-5 a mano. Migración v2 sin pérdida: valor manual existente ⇒ `techForced = true` con el mismo valor. Copias JSON viejas se leen con el mismo criterio. Excel: puntaje efectivo en la columna 5 y lista 0/1 en la columna 22.

- **2026-12-05 · Fase C, Excel igual al original:** el libro exportado lleva Parámetros, las 7 hojas de datos, Listas y `_meta` oculta, en el orden relativo del original; título (fila 1), subtítulo (2), pesos solo en Clasificación (3), encabezado en la fila 4 y datos desde la 5. Estilo medido con exceljs en el original (`fixtures/excel-original-estilo/`), todo indexado por nombre de columna. Lector `export/read.ts` (hojas por nombre normalizado, encabezado «ID proyecto» en las 20 primeras filas) para el Tablero. Decisiones mías: orden del original (Parámetros primero, el libro abre en Proyectos); Parámetros reordenado a la disposición del original (cambian las celdas de CA-33, pruebas ajustadas); no se replican formatos de número del original ni `#,##0.##`; sin tablas de Excel, protección ni filas vacías con borde; listas de Excel con rangos de Listas (nombres de PC de la app, con espacio). Dudas abiertas (nombres «Ancla: …», columnas 17/18 de Proyectos, raya en PC) en la página del formato.

- **2026-12-05 · Constitución v2.1.0, principio 4c:** el Portafolio lee en solo lectura los `.xlsx` PULSE heredados y los exportados. *Opciones:* (a) enmendar con 4c; (b) redactar antes la spec `pmo-importacion` y colgar la lectura de ella. *Elegida:* (a), ratificada por el responsable. *Por qué:* es una lectura, no una importación; (b) cuesta más y retrasa el Tablero sin cambiar el comportamiento pedido. *Consecuencia:* el lector rechaza `.xlsm` y `.xls`, aplica tope de tamaño y de filas y lista lo ilegible con su motivo. El análisis `pmo-portafolio` (F1) queda resuelto; F2 a F14 siguen abiertos.

- **2026-12-05 · Página `formato-lectura-portafolio.md` (T126) aprobada:** se aceptan las propuestas por defecto de Q1 a Q18 (topes: 10 MB comprimido, 50 MB descomprimido, 2 000 filas por hoja, 200 proyectos por libro, 5 000 caracteres de celda; anclas vacías = «Sin clasificar» por el dominio; autor distinto salvo coincidencia exacta; RAID sin tipo se conserva con tipo por defecto; sin hoja de PC = «sin dato»; más de 2 000 filas se rechaza). Q19 queda para T105. El plan se parcha: `ranges`/`rangesSource`, `FileInfo` y las 8 calificaciones manuales. *Porqué:* sin libros reales de colaboradores no hay base para otra cosa; la prueba manual de T124 lo confirma con la carpeta real.

- **2026-12-05 · Bloque 9 tramo A (T101 a T105), lector del Portafolio:** `jszip` 3.10.2 pasa a dependencia **directa** (antes solo transitiva de `exceljs`, que ya lo trae en el lockfile, sin duplicar). *Por qué (principio 18):* el lector lee el tamaño descomprimido declarado de cada parte del zip, sin descomprimirlo, para rechazar bombas antes de abrir el libro; importar un paquete transitivo sería frágil. Si falta el tamaño declarado, el libro se rechaza (falla cerrado). *Respuestas del responsable aplicadas:* textos de rechazo distintos para filas, proyectos y hojas (el de 50 hojas es nuevo); `rangesSource` es `'libro'` solo si las dos tablas son válidas, si no las dos estándar; RAID sin tipo se lee «Riesgo» con aviso; Q19 con la regla del original y sus pérdidas documentadas y fijadas por prueba; fila de PC sin captura se ignora. *Decisiones mías, a confirmar:* (1) rango de IDs de «Archivo» como `P-<n>`; (2) años de fecha válidos de 1900 a 2999; (3) la fila 3 (pesos) gana a la tabla de Parámetros; (4) `techComplexity` es `null` si no está forzado, también en la copia JSON; (5) `fileLabel` con autor; (6) avisos agrupados por hoja y columna. *Reparto de trabajo:* un chat lateral empezó T101; se siguió sobre sus archivos y se corrigió con prueba el renombrado de hojas en dos pasos.

- **2026-12-05 · Lector del Portafolio, revisión adversarial (H1, H2, H3):** *Problema:* el tope de 50 MiB leía el tamaño que declara el zip, que controla el atacante (zip de 1,5 MB con una parte real de 1,5 GB y tamaño declarado 1000: 1,7 GB de RSS fuera del heap), y los topes de filas actuaban después de `workbook.xlsx.load`. *Elegido:* `scanZip` examina el zip antes de `exceljs`: nombres permitidos y número de partes (500) sin descomprimir; después cada parte en flujo (`internalStream` de jszip) con conteo propio de bytes reales, que se detiene en cuanto pasa el tope (16 MiB hojas y `sharedStrings`, 2 MiB el resto, 50 MiB en total) y cuenta las filas `<row` de **toda** hoja (tope 2 000, leída o no). Se rechazan `xl/media`, `embeddings`, `vbaProject.bin`, `activeX`, `printerSettings` y toda parte no OOXML conocida. IDs en avisos recortados a 40 caracteres, 6 por aviso y «y N más». *Opciones descartadas:* confiar en el tamaño declarado (roto), límite de heap (el coste está fuera del heap), reescribir el zip sin las hojas ajenas (complejo, sin ganancia frente a rechazar). *Consecuencia:* un libro legítimo con imágenes se rechaza y una hoja ajena de más de 2 000 filas rechaza el libro; **a confirmar por el responsable**. *Evidencia:* los generadores hostiles reproducidos ahora se cortan en milisegundos (parte falsa de 64 MiB: se leen 16 MiB y se corta; hoja de 442 000 filas: 0,2 MB leídos).

- **2026-12-05 · Bloque 9 tramo C (T106 a T113), carga, agregados y cierre:** (1) **Cargador inyectable:** `createApp` crea su propio estado del cargador (`createLoaderState`) y acepta `options.loadPortfolio` solo para pruebas; así la caché y la carga en vuelo viven en la app y no se filtran entre pruebas ni entre carpetas. (2) **Qué se cachea:** clave = ruta + `mtimeMs` + `size`; un libro ilegible **por contenido** (dañado, cifrado, demasiado grande) sí se guarda, porque sigue igual mientras no cambie; un **fallo del disco** (OneDrive sin descargar, permiso) **no**, porque al descargarse el archivo conserva fecha y tamaño y debe poder releerse. (3) **Concurrencia 3** (`READ_CONCURRENCY`): cota de memoria, unos 30 MB de bytes en vuelo con el tope de 10 MB por libro; con 200 proyectos la carga fría es de unos 0,8 a 1,3 s. (4) **Sin clasificar → próximo PC `kind: 'none'`:** igual que `compute.ts` de «Mis proyectos» (sin nivel no hay matriz de PC). (5) **`Unavailable` solo en `portfolio.load`:** ningún agregado puede fallar, son funciones puras; el error de la operación es el del IPC o el del cargador. (6) **Dispersión:** el proyecto sin avance o sin presupuesto ejecutado va a `missing` en lugar de dibujarse en 0, para no aparentar un dato que no existe. (7) **Golden contra «Mis proyectos» (T112):** halló dos diferencias reales y se corrigieron en el Tablero, no en el dominio: los PC aprobados contaban los que no aplican, y el mensaje de «todos aprobados» era propio. *Descartado:* tocar «Mis proyectos» (es la referencia aprobada). *A confirmar:* el umbral de AC13 se verifica con `loadPortfolio`, no con el viaje IPC completo.

- **2026-12-06 · T115, armazón del Tablero:** (1) **Última pestaña en `localStorage` del renderer** (`pulse.portfolio.tab`, con `try/catch` y validación contra `TABS`): el tema ya lo guarda la app en las preferencias del proceso principal, pero no hay operación para la pestaña y el plan fija 23 operaciones (T119 es la 23), así que no se inventó un canal IPC. Si el almacenamiento falla, se abre en Portafolio. (2) **`TabProps` con cuatro campos más** que los del plan (`includeClosed`, `projectKey`, `openProject`, `goTab`): los agregados de T111 reciben `includeClosed` junto a los filtros, la pestaña Proyecto necesita saber qué proyecto eligió el selector de la barra, y las filas y enlaces («Ver matriz», «Ver en Datos») necesitan cambiar de pestaña. `projects` es la lectura completa: cada agregado aplica corte y filtros. (3) **`applicableCount`** en `NextControlPointView` (aprobado en T114, decisión 12), con el mismo criterio que `approvedCount` y comprobado contra `kpiFigures` en la prueba de coherencia. (4) **Contador de Datos** = archivos ilegibles + avisos de la lectura + avisos de cada proyecto (`dataNoticeCount`); T118 debe listar lo mismo. (5) «Imprimir o guardar como PDF» queda deshabilitado con `TODO(T119)`.

- **2026-12-06 · T118 corregido, T119 y T120 (Tablero: avisos, PDF, teclado):** (1) **Avisos contados una vez (defecto de T118).** `LoadResult.warnings` pasa a significar «avisos de la lectura que no pertenecen a un proyecto» (hoja que falta, «última lectura correcta»); los avisos de calidad de un proyecto y los de la fusión (ID repetido) viven **solo** en `PortfolioProject.warnings`, y `loader.ts` ya no los copia con prefijo a `warnings`. `mergeProjects` no cambia (su `MergeResult.warnings` sigue probado). Además `dataNotices(load)` (`portfolio-state.ts`) agrupa por texto: el mismo aviso en dos proyectos es **un** aviso con las dos claves, y un aviso de la lectura que ya está en un proyecto no se repite; `dataNoticeCount` y la pestaña Datos usan esa misma función, así que el número y la lista no pueden diverger. *Cambio de significado:* se actualizaron `loader.test.ts` (la prueba del ID repetido buscaba el aviso en `warnings`) y el fixture `duplicated()` de `DataTab.test.tsx` (que reproducía la forma con doble conteo). (2) **`portfolio.exportPdf` (23.ª operación):** argumentos `{ tab, filters: { file, manager, projectType, level, health, includeClosed }, cutoff }` con zod estricto (pestaña de la lista, filtros con los valores del Tablero, `includeClosed` booleano y corte `AAAA-MM-DD` real). **`includeClosed` va dentro de `filters`**: el plan solo dice `filters`, y «Incluir cerrados» es un filtro más del encabezado impreso. El principal propone `Tablero-<Pestaña>-<corte>.pdf`, abre «Guardar como» (`dialog.showSaveDialog`, sustituible por el e2e igual que exportar a Excel), y solo si hay ruta pide el PDF con `webContents.printToPDF({ landscape, A4, printBackground, preferCSSPageSize })` y lo escribe; cancelar = `ok` con `saved: false`; cualquier fallo (generar, PDF vacío, escribir) = `PdfFailed` con un mensaje fijo en español, nunca el error crudo. Dos piezas nuevas inyectadas en `createApp`: `dialogs.choosePdfPath` y `options.printPdf`. (3) **Sin canal auxiliar renderer–principal:** se imprime la ventana viva con `@media print` (`PortfolioPrint.css`), de modo que lo impreso es exactamente la pestaña, los filtros y el corte activos; los argumentos validados sirven para nombrar el archivo y fijar el contrato, y el encabezado de la hoja (`PrintHeader`, `aria-hidden`, solo visible en papel) sale del mismo estado de la pantalla. *Descartado:* un evento principal→renderer para «preparar» la vista (más piezas y un segundo contrato que la spec no pide). *Límite conocido:* si la persona cambia de pestaña mientras el cuadro «Guardar como» está abierto no puede (el cuadro es modal de la ventana), pero un cambio por un temporizador de lectura (cada 3 min) podría reflejarse en el PDF; se acepta. (4) **Botón con `aria-disabled`, no `disabled`,** mientras trabaja («Preparando…»): un botón deshabilitado pierde el foco y deja al teclado sin lugar; un segundo activar se ignora. El mensaje del principal se muestra solo si es una frase para personas (se reutiliza `looksTechnical` de `DataTabModel`), si no, un texto fijo. (5) **CSS de papel:** el tema claro se fuerza con `html:root[...]` (especificidad por encima de `:root[data-theme]` de `pulse.css`, que ganaba por orden y sacaba el PDF en oscuro: defecto hallado al mirar el PDF real) y se restauran los diseños anchos (seis indicadores, ruta de PC en siete columnas, dos columnas) porque la hoja A4 es más angosta que los cortes responsivos de pantalla. (6) **Teclado (T120):** el cambio de pestaña por un enlace o una fila («Ver en Datos», «Ver motivos», abrir proyecto) dejaba el foco en `body` porque el botón desaparecía con su pestaña; ahora el foco pasa al panel nuevo (`moveTo` en `PortfolioScreen`). La tabla «Estatus por proyecto» recibe nombre accesible (`aria-labelledby`). *A confirmar por el responsable:* la hoja de Portafolio con más de una pantalla de proyectos paginará según el contenido; no se recortó nada.

- **2026-12-06 · T123, e2e del Tablero (`e2e/portafolio.e2e.ts`):** (1) **Anchos por viewport emulado** (`page.setViewportSize`, como las capturas de la fase B): `createWindow` no fija tamaño mínimo (1280x800 inicial), así que la ventana real sí puede ser tan angosta; lo que no cubre es el redimensionado nativo, solo el ancho del viewport. (2) **El detector de red es el de `net-hook.cjs`** (ya usado por `sin-red.e2e.ts`); aquí se pasa `netLog` a `launch` y se exigen 0 intentos del proceso principal más 0 peticiones de la página fuera de `file:`/`data:`/`blob:`; no se cortó la red con interruptores de Chromium (eso ya lo prueba `sin-red`). (3) **«Sin carpeta» se prueba a través de la primera pantalla de la app** (guardia `needsFolder` de `App.tsx`, que va antes de la ruta del Tablero): el `NoFolderState` del Tablero es inalcanzable desde la interfaz hoy y solo lo cubre la prueba de componente. (4) **Defecto corregido:** el selector de proyecto de la pestaña Proyecto (`min-width: 380px`) desbordaba 53 px a 375 px; ahora `min(380px, 100%)` en `PortfolioScreen.css`. (5) **Capturas** de cada pestaña y ancho en `02-DOCS/wiki/sdd/progress/img/pmo-portafolio-pantallas/` en cada corrida (`PULSE_PORTAFOLIO_SHOTS=` vacío las desactiva). (6) **Pendiente visto en captura, sin corregir (no es desborde):** a 375 px, en la ruta de PC de la pestaña Proyecto, «Pendiente» se solapa con «hasta 10 may 2027» en PC4.

## 2026-12-06 — Plan `pmo-importacion` (borrador)

- **Plan de importación puro y libro solo en el proceso principal.** *Opciones:* (a) módulo puro `planImport` en `src/modules/pmo/import/`, con el libro leído guardado en una ranura en memoria del principal y un token; el renderer solo manda token, ID del libro y acción; (b) el renderer recibe el libro y devuelve lo marcado; (c) releer el archivo al aplicar. *Elegida:* (a). *Por qué:* el principio 16 y 4c (el renderer no lleva datos del libro de vuelta), el recálculo con el estado actual al aplicar garantiza «no se pisa nada», y un mismo código define lo que se ve y lo que se guarda. (c) falla si el archivo cambia; (b) abre una escritura con validación débil. *Costo:* una ranura con estado (caduca a 15 min).
- **Tres operaciones IPC nuevas: `import.inspect`, `import.apply`, `import.undo` (total 26).** La vista previa no escribe nada; `apply` guarda con una transacción; no hay operación de «cancelar» (la ranura se reemplaza o caduca). El renderer nunca manda rutas ni contenido.
- **«Vacío» enumerado por campo, con valores por defecto reales conservadores.** `status = Activo` (lo escribe «Nuevo proyecto» y no se distingue del elegido) **no** es vacío; los PC se llenan campo a campo (decisión `Pendiente` y conformidad `No aplica` cuentan como vacío); los beneficios no tienen ID en el modelo y se identifican por nombre normalizado; el aprobador igual a uno sugerido del Anexo C se lee como no capturado (el exportador lo escribe así). *Alternativas:* PC como elemento entero (un proyecto con fechas planificadas nunca recibiría aprobaciones); agregar un ID de beneficio (migración y cambios de exportación y lectura). Se confirman en la página `pmo/importacion-excel.md` antes de implementar (principio 24).
- **Lo que no valida se descarta con aviso, no se rechaza el proyecto.** Un campo o elemento añadido que no valida se descarta; si la sección sigue sin validar, se descarta la sección; solo se rechaza el proyecto si no se puede construir `general` al crear. *Por qué:* principio 11 (un problema no tumba el resto) y la vista previa ya lo muestra. Borrador sin guardar en una sección afectada: se descarta esa sección con aviso, no se pisa.
- **Atomicidad:** una transacción por lote (`repo.writeImport`, necesario porque `updateSection` abre la suya); si uno falla se deshace todo y «importar los demás» exige confirmación (`continueOnFailure`). *Por qué:* la spec pide no dejar nada a medias y confirmar para continuar.
- **Deshacer en memoria, con guarda por revisión de datos.** Un contador sube con cada operación que cambia datos de proyectos; `undo` solo vale si no cambió. Lo creado: marcar «Pendiente», retirar la copia y solo entonces borrar; si la copia no se puede retirar, no se deshace nada (como `reassignId`). Lo completado: restaurar secciones y `refresh`. *Por qué:* nunca copia vieja ni proyecto «Publicado» sin copia.
- **Sin migración ni dependencias nuevas.** Sin tablas ni columnas; el deshacer no se persiste. Sin librería de propiedades (principio 18): generador con semilla fija en la prueba. Cambios aditivos mínimos fuera del módulo: `weightsSource` en `ProjectContent` (para avisar de pesos distintos solo cuando el libro los trae) y exportar del dominio los aprobadores sugeridos por PC.
- **Puertas del responsable:** página de wiki (G1) antes de implementar la fusión y boceto (G2) antes de cualquier interfaz; el núcleo, el repositorio y el IPC no esperan a G2.

## 2026-12-06 — Tareas `pmo-importacion` (T201 a T238)

- **Troceo en 38 tareas y seis bloques, con dos puertas del responsable como tareas propias.** (A) T201–T204: página wiki, cambios aditivos (`weightsSource`, aprobadores sugeridos) y fixtures; (B) T205–T212: núcleo puro y propiedad con semilla; (C) T213–T224: `writeImport`, ranura, `inspect`/`apply`/`undo` y round-trip; (D) T225–T227: IPC 23 → 26; (E) T228–T235: boceto e interfaz; (F) T236–T238: e2e, prueba manual y `verify`. Entrega `ask-on-risk` por bloques, sin push, con aprobación del responsable antes de cada commit.
- **G1 = T202 (página `importacion-excel.md` aprobada) y G2 = T229 (boceto aprobado).** Las tareas de fusión (T206, T209, T210) dependen de G1 (principio 24); ninguna tarea de interfaz (T230–T235) empieza antes de G2. El repositorio (T213) y el contrato IPC (T225) solo necesitan los tipos (T205) y corren en paralelo con el núcleo; la interfaz depende además de T225 por los tipos y `fakeClient`.
- **Riesgo por `rsc risk`:** tier 1 casi en todo; **tier 2 solo en T216** (`import/session.ts`, clasificado `auth` por el nombre); el plan preveía tier 2 en `writeImport`, `undo` e `inspect` y `rsc` da 1, así que esas tareas llevan revisión de datos o de seguridad explícita en su done-check. `rsc` exige para tier 2 una spec con `branch:` en su frontmatter que pase `spec gate`; la spec aún no lo tiene (pendiente de decidir antes de T216).
- **Más tareas que las 24–30 del plan** (38) porque las puertas son tareas propias y `apply` y `undo` van en rojo y verde separados por ser donde se pierden datos.

## 2026-12-06 — Enmiendas de spec, plan y tareas `pmo-importacion` tras `analyze` (gate BLOQUEADO)

El análisis de coherencia dio 2 HIGH, 9 MEDIUM y 17 LOW. Se resuelven en la spec y en el plan sin cambiar ningún criterio de aceptación; hay que volver a correr `analyze`.

- **Deshacer sobrevive a salir de la pantalla (decisión del responsable; M7).** *Opciones:* (a) deshacer solo mientras la persona siga en la pantalla, como decía la spec; (b) hasta otro cambio de datos o el cierre de la app. *Elegida:* (b). *Por qué:* la guarda real es la revisión de datos; salir de la pantalla no cambia nada que el deshacer restauraría. Para que la interfaz sepa al volver si se puede ofrecer, se añade **`import.status`**, de solo lectura (23 → **27** operaciones). *Descartado:* un campo en `setup.getState` (mezcla configuración con importación) o una memoria del renderer (no sabría de otros cambios de datos). *A confirmar por el responsable:* la operación nueva.
- **Fixtures sintéticos y prueba manual con un libro real (decisión del responsable; M4).** *Opciones:* (a) pedir un original anonimizado para `fixtures/`; (b) libros sintéticos de `buildWorkbook` más el exportado de `fixtures/` y la prueba manual de T237. *Elegida:* (b): no existe un original con datos en el repositorio. La spec (*How it proves it*) se enmienda.
- **Spec enmendada antes de G1 (decisión del responsable; M1, M8, L-14, L-22).** Los PC se llenan campo a campo (no «aprobados»); los beneficios se comparan por nombre normalizado; los elementos sin ID se omiten al completar y reciben ID al crear; el aprobador sugerido cuenta como no capturado; la vista previa no escribe pero aplicar y deshacer sí publican; se cita `formato-lectura-portafolio.md`. Frontmatter con `branch: spec-pmo-proyecto`; `npx @ericrisco/rsc spec gate` PASS (el gate no comprobó si hay dos specs en la misma rama: «no repository to ask»).
- **Revisión de datos con un solo dueño (H-1).** *Opciones:* (a) el servicio incrementa el contador al importar o deshacer; (b) solo `handle` incrementa y el servicio lee `revision()` y calcula `revisionAfter = revision() + 1`. *Elegida:* (b). *Por qué:* `handle` ya es el único sitio que ve todas las operaciones (`projects.update` incluida); con dos escritores `import.apply` contaría doble y el `UndoRecord` nacería obsoleto o la guarda se saltaría. El `+ 1` es seguro porque `apply` y `undo` son síncronos (SQLite, publicador y `refresh` lo son): ninguna otra invocación IPC se intercala antes de que `handle` incremente. Regla: ningún `await` dentro de `apply` ni de `undo`. `import.apply` solo sube la revisión si aplicó algo.
- **La ranura se borra solo si algo se aplicó (H-2).** *Por qué:* «Importar los demás» es una segunda llamada a `apply` con el mismo token y `continueOnFailure = true`; si la primera llamada falló sin escribir, la ranura y la revisión siguen intactas. *Descartado:* pedir otra vez el archivo (más pasos y la persona aprobó ese contenido).
- **Regla del aprobador sugerido en la importación, no en el lector (M2, M3).** *Opciones:* (a) aplicarla en `readWorkbook`; (b) en `empty`/`keys`/`planImport`. *Elegida:* (b): el Tablero y la página del formato de lectura (T126, aprobada) no cambian. Cubre las variantes con « + Comité Directivo» de PC3 y PC5; el dominio exporta `suggestedApproversFor(n)` derivada de `APPROVERS` y de la misma regla del sufijo, no la tabla.
- **`IdService` gana `folderIds()` y `nextFreeId(used)` (M5, tarea nueva T239).** *Por qué:* `isAvailable` lee la carpeta en cada llamada (200 lecturas con 200 proyectos) y `proposeId()` no admite IDs reservados. *Descartado:* reimplementar la lectura de la carpeta en el módulo de importación (duplicaría la regla de IDs ocupados).
- **Comparador «igual» definido (M9).** Siete secciones con orden; ignora `id` (solo con `newId`), `createdAt`, `updatedAt`, `lastPublishedAt`, `paramsSnapshot`, `lastLevel` y `publicationStatus`. Deshacer: sin diferencias. Round-trip: solo tres diferencias aceptadas, ligadas a R5 (aprobador sugerido → `null`, complejidad forzada igual a la derivada, «Estado del beneficio» libre).
- **Otras precisiones del plan (M6 y LOW):** §0 heredado copiado literal; bloques *Interfaces* en las tareas que los necesitaban; esquemas `zod` como tuplas; `weightsSource` admite `'copia'`; carpeta del equipo exigida solo en modo crear; `ImportService` creado por base en `wire(db)`; la fila del libro sin ID de proyecto se acepta sin aviso (el lector la descarta, como en el Tablero) y se documenta en G1; solo T225 edita `api.test.ts`; `npm run perf`; T236 mira el Tablero tras deshacer; §6 con las mismas letras de bloque que Tasks y 39 tareas. L-10 y L-11 van a la página de G1 (listadas en T201).

## 2026-12-06 — Enmienda de pmo-importacion aprobada (27 operaciones)

El responsable aprobó la enmienda de spec, plan y tareas tras el segundo analyze (GATE PASA): operación IPC de solo lectura `import.status` (27 operaciones, no 26), revisión de datos con un solo dueño, ranura que se borra solo si algo se aplicó, deshacer vigente hasta otro cambio de datos o cerrar la app, T239 (ids.ts) y `readBook` real en T217. Siguiente: página G1 (T201–T202).

## 2026-12-06 — G1 aprobada (pmo-importacion)

El responsable aprobó la página `pmo/importacion-excel.md` con todas las recomendaciones: L-10 (Activo se conserva; PC Pendiente/No aplica se llenan), L-11 (sin ID nunca llegan a un proyecto existente), L-7 (mayor ID + 1), L-8 (el borrador sobrevive al deshacer), fila sin ID aceptada como límite; prefijo `PR-NN` en lugar de `T-NN`.

## 2026-12-06 — Bloque A: weightsSource de copia JSON

`weightsSource` es `copia` con pesos válidos y `estándar` si la copia no trae pesos válidos (igual que `rangesSource`); T210 solo compara pesos si es `libro`. Aclarado en la fila T203.

## 2026-12-06 — Bloque B: proyecto bloqueado por borrador

El responsable aceptó que un proyecto cuyo único cambio posible queda bloqueado por un borrador sin guardar salga como `upToDate` («Nada que importar»), con el aviso de borrador visible. No se añade un estado «bloqueado por borrador».

## 2026-12-06 — Bloque C aprobado (T216 tier 2)

El responsable aprobó T216 y el bloque C. Cambios respecto al plan: `ImportResult.notApplied`, código `TargetNotInApp` (falta añadirlo a la página G1, edición del responsable), registro de deshacer justo tras el commit de `apply`. Para el bloque D: integración de `handle`/revisión, `target` P-### en zod, `newToken` con randomUUID.

## 2026-12-06 — G2 aprobada (pmo-importacion, T229)

El responsable aprobó el boceto de la importación (`progress/pmo-importacion-boceto.md`, 35 estados) con las recomendaciones D1–D18 y los puntos 1–6: entradas en Mis proyectos, en el diálogo «Nuevo proyecto» y junto a «Exportar a Excel» (también en un proyecto cerrado); pantalla propia con inicio antes del cuadro nativo; maestro-detalle; glifo **+** para «Nuevo»; **un solo control por fila con «No importar» por defecto** (D7, cambia el done-check de T231); resumen en barra fija sin diálogo; detalle en cuatro grupos plegables; fallo en lote y resultado en pantalla; deshacer con confirmación, ofrecido solo en la importación; modo completar sin lista; errores en línea; filtro por estado solo con más de 10 proyectos; carga con la forma final; marca sin cambios. Además: los textos nuevos de la interfaz pasan a `reasons.ts` (`UI_TEXTS`); `TargetNotInApp` se fija en la página G1; `ProjectPreview.summary` también en `exists` con `newId` (aditivo), y las rutas del boceto quedan en `progress/img/pmo-importacion-pantallas/`. *Alternativas descartadas:* las de cada D en el documento del boceto.

## 2026-12-07 — T237 aprobada (prueba manual)

El responsable probó la importación con un libro real, sin internet, siguiendo los ocho pasos de la guía, y dio el veredicto «pasa». Pendiente: T238 (verify de la rama).

## 2026-12-07 — Reservas de T238 resueltas (pmo-importacion)

El responsable aprobó resolver las reservas del cierre. (1) Una operación de datos que lanza sube la revisión: ante un posible commit antes del fallo, se invalidan vista previa y deshacer; los `Unexpected` del servicio de importación no suben porque los devuelve sin confirmar nada. (2) `conflict` se llama «ID ocupado en la carpeta del equipo» (también sale con copias propias). (3) La confirmación de deshacer avisa de que se quitan los borradores de lo creado; con un solo proyecto se escribe «en él» en vez de «en ellos» por concordancia (a confirmar por el responsable). (4) `NoTeamFolder` dice «Elige la carpeta del equipo o comprueba que esté accesible.». (5) `recovery.rebuild` sigue en `DATA_CHANGING_OPERATIONS` como defensa, sin prueba observable. (6) Sustituye a la decisión «Bloque B: proyecto bloqueado por borrador»: el estado sigue siendo `upToDate`, pero la pantalla dice «Sin cambios que importar; hay secciones en borrador que no se tocan.». Señal: `ImportPlan.draftBlocked` y el campo aditivo `ImportPreview.draftBlocked` (número de proyectos); se descartó derivarla de los avisos del DTO porque se recortan a 200. *Alternativa descartada:* un estado nuevo «bloqueado por borrador» (cambiaba el contrato y la lista).

## 2026-12-07 — Spec `pmo-cronograma` (borrador): decisiones de alcance del responsable

1. **El cronograma vive dentro del proyecto:** misma base local y misma copia publicada en la carpeta del equipo; exportable a Excel. *Descartado:* seguir con el libro 25 y el dashboard 26 (doble captura de hitos y % de avance).
2. **Los hitos salen del cronograma** (hito = tarea con Hito = Sí). La hoja «Hitos» del Excel y los hitos del proyecto pasan a calcularse y dejan de capturarse. También el % de avance del cronograma (cierra la suposición validada en `pmo-proyecto` el 2026-12-02); el Tablero lo lee.
3. **Alcance:** pestaña Cronograma con tabla editable (hasta 250 tareas y 12 fechas clave), Resumen calculado, Fechas clave con margen y estado, Gantt simple de solo lectura (sin arrastrar barras), una línea base reemplazable (versión y fecha) y PDF horizontal. Fuera: Transferencia y Cierre, permisos y Tutorial.
4. **Importar el libro 25** a un proyecto existente, con vista previa y deshacer, como entrada no confiable (principio 17) y con los criterios de `pmo-importacion`.

La spec lista las enmiendas a `pmo-proyecto`, `pmo-portafolio`, `pmo-importacion` y al formato de exportación. Queda abierta, para el responsable, qué hacer con los hitos y el % de avance ya capturados a mano.

**Decisiones añadidas el mismo día (2026-12-07), tras la revisión en frío de la spec:**

5. **Hitos y % de avance ya capturados a mano: se conservan como referencia.** Se guardan y se ven, no se pierden ni se convierten en tareas. Con cronograma mandan los valores calculados; sin cronograma sigue valiendo lo capturado. *Descartadas:* migración única a tareas hito; dejarlos solo para la importación.
6. **Enmienda PATCH v2.1.1 de la constitución:** 3b y 4c dirán «los specs de importación» (`pmo-importacion` y `pmo-cronograma`). Propuesta en `progress/pmo-cronograma-enmienda-constitucion.md`, **sin ratificar**; es condición previa para aprobar la spec.

- **2026-12-07 — Constitución v2.1.1 (PATCH) ratificada** («Ratifico v2.1.1»): 3b y 4c dicen «los specs de importación» (pmo-importacion y pmo-cronograma). Condición previa de la spec pmo-cronograma cumplida; clasificada PATCH (si se viera como regla nueva sería MINOR v2.2.0).

**Respuestas del responsable a las preguntas abiertas de `pmo-cronograma` (2026-12-07; aceptó las 5 recomendaciones):**

7. **Estado del hito** desde la tarea hito: Completada → Completado; Atrasada → Atención; En riesgo → En riesgo; En curso y No iniciada → Saludable (mantiene CA-11 de `pmo-proyecto`). *Descartado:* Atrasada → Crítico.
8. **Criterio de aceptación**: campo opcional solo en tareas hito; va a la hoja Hitos. *Descartado:* columna vacía.
9. **Excel del cronograma**: libro aparte con el formato del libro 25 más `_meta`. *Descartado:* hojas extra en el libro del proyecto.
10. **`pmo-importacion`**: la hoja Hitos y el % de un libro de portafolio se importan solo como valores de referencia y solo en proyectos sin cronograma. *Descartado:* dejar de importarlos.
11. **Tablero**: reconoce los libros de cronograma (heredados y exportados) y los lista en Datos como «Libro de cronograma», sin error. *Descartado:* dejarlos como «no se pudo leer».

La enmienda v2.1.1 de la constitución quedó ratificada el mismo día (condición previa de la spec cumplida).

## 2026-12-07 — Plan `pmo-cronograma` (borrador §0–§7, pendiente de aprobación)

Plan en `plans/pmo-cronograma.md`, sin lista de tareas hasta que el responsable apruebe el diseño. Decisiones propuestas
(las marcadas «D-n» las confirma el responsable; ver §7 del plan):

- **El cronograma es la octava sección del proyecto (`schedule`), con dominio puro aparte (`src/modules/pmo/schedule/`)
  (D-1).** *Opciones:* (a) sección de `SectionRows`, leída y guardada con `projects.get`/`projects.update`; (b)
  operaciones propias `schedule.get/save/setBaseline` y `Project.schedule` fuera de las secciones. *Elegida:* (a).
  *Por qué:* reutiliza validar → transacción con borrador → `refresh` → publicar → `dataRevision`, el deshacer
  compartido restaura la sección con el mismo `UndoRecord` (`completed` + `before`) y la recuperación la cubre. *Costo:*
  `BOOK_SECTIONS` (las siete del libro de portafolio) frente a `SECTIONS` (las ocho), para que la importación del libro
  de portafolio nunca toque `schedule`.
- **IPC de 27 a 31 (D-2):** `scheduleImport.inspect`, `scheduleImport.apply`, `schedule.exportExcel`,
  `schedule.exportPdf`. Deshacer y su estado siguen en `import.undo`/`import.status` (un solo registro para la app;
  `import.status` gana el campo aditivo `source`). `scheduleImport.apply` entra en `DATA_CHANGING_OPERATIONS` y sube la
  revisión solo si aplicó algo. *Descartado:* 33 operaciones con lectura y guardado propios.
- **Una sola regla de hitos y % vigentes con la fecha de corte como argumento, y un «digest» del cronograma para el
  Tablero (responde Q-7 de la página de cambios).** El normalizador reduce cada copia v2 a % global y tareas hito con
  lo que el estado necesita; la interfaz del Tablero resuelve el estado con su corte. *Descartado:* mandar 250 tareas
  por proyecto por IPC; calcular vigentes con un corte fijo en el normalizador.
- **Migración v3 aditiva** (tres tablas nuevas, nada existente cambia: los hitos y el % capturados ya son la referencia),
  con **respaldo automático previo** de `pulse.db` y vuelta atrás manual probada, no distribuida; hacia adelante solo,
  declarado (D-7).
- **`COPY_SCHEMAS` único** para los cinco lectores de copias (publicador, recuperación ×2, cargador del Tablero,
  `problemsOf`, IDs): la v1 se lee a la forma v2 con cronograma vacío.
- **Ranura genérica y `UndoStore` compartido** extraídos de `import/` (la sesión queda tier 2 por `rsc`).
- **«Hoy» local único** en principal e interfaz (D-12): hoy el principal corta el instante UTC y la interfaz usa la
  fecha local; de 18:00 a 24:00 en UTC−6 difieren y CR-14/CR-16 fallarían.
- **Despliegue simultáneo de los 7** (Q-1 aprobada; D-8) con lista de comprobación; publicación v2 gradual (solo al
  guardar cada proyecto). *Descartado:* publicar v1 sin tareas y una versión puente.
- **Interfaz:** tabla de solo lectura + editor de fila (D-4), Gantt HTML + SVG con un punto de tabulación (D-11),
  «Fijar línea base» como función pura + Guardar (D-3), borradores antiguos de hitos o % asentados como referencia por
  decisión de la persona (D-6), topes de texto nuevos (D-5) y dos textos de error nuevos (D-10).
- **Sin dependencias nuevas** (principio 18): Gantt propio, PDF con `printToPDF`, Excel con `exceljs`.
- **Tier (`rsc risk`, 2026-12-07):** tier 2 en la migración (`schema.ts`, `migrations.ts`) y en la sesión
  (`import/session.ts`); el lector del libro da tier 1 y se recomienda elevarlo a 2 (D-9). Puerta G2 (boceto) antes de
  cualquier interfaz.

## 2026-12-07 — Plan `pmo-cronograma` aprobado (D-1 a D-12)

El responsable aprobó el diseño §0–§7 del plan `pmo-cronograma` y las doce decisiones **D-1 a D-12 tal cual**, con la
recomendación de cada una: el cronograma como octava sección `schedule` (D-1); 27 → 31 operaciones con deshacer y
estado compartidos (D-2); «Fijar línea base» como función pura + Guardar (D-3); tabla de solo lectura + editor de fila
(D-4); topes de texto Actividad 300, Responsable y Frente 120, Notas y Criterio 2 000, nombre de fecha clave 200 (D-5);
borradores antiguos de hitos o % asentados como referencia por decisión de la persona (D-6); migración hacia adelante
con respaldo previo y vuelta atrás probada no distribuida (D-7); despliegue simultáneo de los 7 con la prueba manual
antes (D-8); lector del libro elevado a tier 2 (D-9); textos **definitivos** `DraftPending` «Tienes cambios sin guardar
en el cronograma. Guárdalos o descártalos y vuelve a importar.» y `ConfirmationRequired` «Confirma la importación para
continuar.», que se añaden a `pmo/formato-libro-cronograma.md` §8.1 con revisión (D-10); Gantt con un solo punto de
tabulación (D-11); «hoy» local único en principal e interfaz (D-12). Siguiente: fase `tasks` (T301 en adelante) y
`analyze`.

## 2026-12-07 — Correcciones de `analyze` en el plan `pmo-cronograma` (tareas T301 a T365)

El `analyze` de `pmo-cronograma` dio PASA con 3 MEDIUM y 7 LOW. El responsable mandó corregir, **solo en el plan y
las tareas**, cinco de esos hallazgos:

- **M-1:** done-check de T308 con `grep -nE`; `findSheet` se extrae.
- **M-3:** bloques *Interfaces* en T338, T352, T354, T355 y T359; `FileInfo.kind` lo crea T355.
- **L-1:** §6 dice 65 tareas.
- **L-2:** §7 redactado como decisiones aprobadas.
- **L-5:** tarea nueva **T365**, que mide un arranque ≤ 5 s con migración y respaldo (traza CR-18).

**M-2** (CR-45 frente a Q-5 si el libro 25 trae logo) **queda abierto** como riesgo R12. Se decide antes del bloque F
con el libro real (P-1).

Opciones: corregir ahora o aceptar los hallazgos. Se eligió corregir porque son cambios pequeños que evitan bloqueos
al developer aislado en `implement`. El veredicto sigue en PASA.

## 2026-12-08 — `pmo-cronograma`, bloque A (T301–T308): decisiones de implementación

Tomadas por quien implementa, dentro del alcance de cada tarea; ninguna cambia comportamiento observable fuera de lo
que la tarea pide.

- **T308 · `findSheet` ya existía.** El plan decía que había que extraerla; en realidad vivía exportada en
  `src/modules/pmo/export/read.ts` (junto a `normalizeName`) y el lector del Tablero ya la importaba de ahí. Para
  cumplir el done-check literal (tres `export function` en `portfolio/*.ts`) y no duplicarla, `normalizeName` y
  `findSheet` **se movieron sin cambios** a `src/modules/pmo/portfolio/tolerant.ts`; `export/read.ts` las reexporta
  (sus pruebas y sus importadores no cambian). Se movieron las dos porque dejar `normalizeName` en `export/read.ts`
  creaba un ciclo de importación. *Descartado:* una segunda `findSheet` en `portfolio/` (código duplicado) o dejar el
  done-check en dos líneas. `precheck` y `readMeta` se quedan en `read-workbook.ts` (dependen de `LIMITS`, `REASONS`
  y `rawCell`) y solo se exportan.
- **T305 · El publicador valida con la tabla.** `publisher.ts` no lee la carpeta: valida la copia que va a escribir.
  Ahora lo hace con `COPY_SCHEMAS[COPY_SCHEMA_VERSION]` (la versión que publica), no con la versión que diga la
  copia, para que una copia de otra versión siga quedando «Pendiente de publicar». `PublishedCopy` es por ahora un
  alias de `PublishedCopyV1`; T326 lo amplía. `normalize.ts` sigue tipado con `PublishedCopyV1` (sin cambio, T326).
- **T306 · Forma de `parsePercentCell`.** Devuelve `{ value, mark? }` con `mark: 'clamped' | 'bad'` (tipo propio
  `ParsedPercentCell`), no `Parsed<number>`, porque `Problem` del lector del Tablero no tiene «recortado a 100» y no se
  quiso ampliar un tipo compartido. Un texto con «%» negativo («-5 %») es `bad`; un texto con «%» mayor que 100 entra
  con 100 y `clamped`, igual que un número.
- **T307 · Prueba por `handle`.** El «hoy» del principal se prueba por su efecto: con `TZ=America/Tegucigalpa` y
  `now() = 2027-03-10T01:30:00Z`, un hito del 2027-03-09 no está vencido (señal Hitos «Saludable») y uno del 8 sí.
- **T301 · Alcance de la enmienda.** Las tres specs cerradas llevan el texto enmendado en cada criterio citado y una
  revisión fechada el 2026-12-08. La página `pmo/importacion-excel.md` **no** se tocó: se actualiza con la tarea que
  implementa la regla de importación (la spec lo pide, el bloque A no).

## 2026-12-08 — `pmo-cronograma`, bloque B1 (T309–T316): decisiones de implementación

Lo que el plan §3.1 no fijaba y se decidió al implementar el dominio puro `schedule/`:

- **Fin de la línea base = la mayor fecha de fin base de las tareas**, sin mirar `baseline` (versión y fecha). Es la
  fórmula del paquete §4.5. Sin ninguna fecha de fin base, la desviación queda vacía con `sinLineaBase`; con base y sin
  fin del proyecto, `sinFin`. Si faltan las dos, gana `sinLineaBase`.
- **Gantt:** el rango abarca las fechas plan y base de todas las tareas **y el corte**, para que la línea del corte
  siempre se vea (CR-26); sin ninguna fecha plan ni base, `range` y `cutoffOffset` son `null`. Una barra va de su
  primer día a `to` = día siguiente al último (fin exclusivo): un hito de un día mide 1. La etiqueta de la fila es la
  Actividad.
- **`scheduleIssues(s, stored)`:** `stored` solo exime un texto sobre su tope (D-5) que no cambió en la misma tarea
  (por ID) o fecha clave (mismo nombre), como `rowIdIssues`. IDs, fases, fechas, dependencias y % se validan siempre.
  Además de lo que lista el plan, rechaza fechas que no existen (`2027-02-30`) en tareas, fechas clave, corte y línea
  base: así el cálculo nunca recibe un día imposible. Rutas con el prefijo de sección (`schedule.tasks[3].plannedEnd`),
  como `fieldPath` de `main/validation.ts`. Una «Actividad ligada» de fecha clave a un ID inexistente **no** es error:
  la spec la deja como estado «Sin actividad ligada».
- **Mensajes:** «Tarea {id} · {Campo}: …» (o «Tarea de la fila N» si el ID está vacío); fechas clave «Fecha clave
  «{nombre}» · …» (o «de la fila N» si el nombre está vacío o pasa del tope); cifras con punto de miles (2.000).
- **`roundPct`** suma 1e-9 antes de redondear: 0,285 × 100 = 28,4999…96 en coma flotante se muestra 29. Las señales
  siguen usando el valor exacto (CR-12).
- **Orden de hitos próximos:** por fin plan y, si empata, por ID con numéricos por valor antes que los de texto
  (`compareIds`).
- **Identidad de tareas** (dependencias, ligas, repetidos, quitar): ID recortado y sin mayúsculas (`taskKey`), como
  los ID de fila de `pmo-importacion`. **Nombre de fecha clave:** sin tildes, mayúsculas ni signos (`keyDateKey`,
  copia de `benefitKey` para no depender de `import/`).
- **`Task.owner` admite vacío** (`string | null`): el plan no le daba tipo y la spec solo hace obligatorios ID, Fase y
  Actividad.
- **«En riesgo» por inicio** usa el avance **efectivo** = 0 como «sin avance» (una tarea con fin real y % vacío ya es
  Completada antes en el orden).
- **Pruebas:** `schedule/test-fixtures.ts` con constructores y su propio `createRng` (mulberry32, la misma fórmula
  que `import/test-generator.ts`) para no depender del generador de la importación.

## 2026-12-08 — `pmo-cronograma`, revisión de cierre B1 + divergencia, ronda 1: decisiones

- **Fecha clave cuyo nombre se normaliza a vacío** (solo emoji o signos, p. ej. «🚀», «!!!»): su clave `keyDateKey`
  es `''` y **no se compara** con ninguna otra. Una sola no da «ya hay otra fecha clave con ese nombre»; dos «🚀»
  tampoco: sin letras ni números no hay forma justa de decir que son la misma. El nombre sigue siendo obligatorio
  (vacío tras recortar) y con tope.
- **`dates.ts` `utcOf`** construye con `new Date(0)` + `setUTCFullYear`: `Date.UTC` lleva los años 0–99 a 1900–1999.
- **IDs numéricos largos (N1):** `nextTaskId` y `compareIds` trabajan en `BigInt`, no ignoran los IDs de 16 o más
  dígitos: el siguiente ID de «9007199254740993» es «9007199254740994» y uno de 22 dígitos no sale en notación
  científica. Se eligió `BigInt` frente a ignorar: ignorar propondría un ID que puede chocar en orden con el largo.
- **Importación, «Sin cambios» por borradores:** `ProjectPreview.draftBlocked?: true` lleva la misma marca que
  `ImportPlan.draftBlocked`. `ImportDetail` decide por ella y no por `notices`, que se recorta a 200 y podía no traer el
  aviso `draft` (divergencia con la pantalla, que ya contaba la marca del plan). Opcional y solo `true`: los demás
  proyectos no cambian de forma.
- **`COPY_SCHEMAS` en pruebas:** no se fija la lista exacta de versiones (T326 la amplía a `{1, 2}`); se exige que
  lea `COPY_SCHEMA_VERSION`, que la v1 siga con `publishedCopyV1Schema` y que no haya versiones posteriores a la actual.

## 2026-12-08 — pmo-cronograma: dos reglas de proceso por el límite semanal de uso

Motivo: ahorrar consumo semanal (60 % usado, reinicia en 2 d 13 h, uso extra desactivado). El alcance no cambia: siguen
los bloques C, D, E1, E2, F y G completos. Decididas por el responsable (vía rama lateral).

- **Regla 1 — una sesión nueva por bloque.** Cada bloque posterior (D, E1, E2, F, G) arranca en una sesión nueva
  (`start_session`, contexto «fresh», mismo worktree y rama `spec-pmo-proyecto`) con un brief que apunta al plan, a la
  sección de progreso y a la constitución v2.1.1, sin recapitular. El traspaso vive en `progress/pmo-cronograma.md`
  («Traspaso del bloque X»), no en la conversación. El bloque C ya estaba terminado en el árbol cuando llegó la regla
  (tsc limpio, 2 160 pruebas verdes, revisión en curso): se cierra en esta misma sesión y la regla rige desde D.
- **Regla 2 — revisión escalonada.** Nivel 1: un solo revisor por bloque sobre el diff del bloque. Se mantienen dentro
  de esa revisión (o como lente adicional) las que el plan exige: seguridad en T328, T340, T343, T347 y T348; datos en
  T321, T327 y T347. Panel de tres refutadores solo en T340 y T343 (nivel 2, con aprobación escrita antes del commit).
  Mutantes de la lente de pruebas solo en el panel de nivel 2. Cada sesión de bloque deja su traspaso y pide la
  aprobación antes del commit.

## 2026-12-09 · pmo-cronograma, presupuesto del digest por IPC (CR-46)
Con 200 proyectos, el `scheduleDigest` que viaja al renderer pesa unos 240 bytes por hito: 638 KiB con 13 hitos por
proyecto y 1,19 MiB con 25. **Se acepta** el límite de 1 MiB de T358 tal como está, válido hasta unos 21 hitos por
proyecto, y se documenta. No se recorta el digest (`owner` y `acceptanceCriteria` los usan las alertas de hitos del
Tablero) ni se sube el presupuesto. Si un uso real lo supera, se reabre aquí. Decidió el usuario en el chat.

## 2026-12-10 · pmo-cronograma, vista previa de la importación (T362, diferencia 1 con el boceto)
La vista previa de «Importar cronograma desde Excel» queda **dentro de la pestaña Cronograma** (con la cabecera y las
pestañas del proyecto), no en una pantalla propia como en el boceto 32, y sin las fichas de cifras de arriba; las
cifras siguen en la barra inferior («Se agregarán», «Se llenarán», «distintos», «no se importan»). Motivo: funciona,
pasó revisión, la prueba manual (T363) pasó con el libro real, y rehacerla es trabajo de interfaz sin riesgo para
los datos. Si el responsable quiere las fichas o la pantalla propia, es una tarea nueva sobre `ScheduleImport.tsx`.
Decidió la sesión del bloque G por encargo del responsable («resuelve», 2026-12-10); revocable.

## 2026-12-10 · Alcance de la v1.0 y lo que queda fuera
- **v1.0 = la app completa sin el módulo de plantas nuevas.** La última spec de la v1.0 es `pmo-transferencia-cierre`
  (la 3.ª de las 4 del Núcleo PMO decididas el 2026-12-02; nunca se escribió).
- **Plantas nuevas:** quizá v2.0. El responsable usará la v1.0 y después decide.
- **Tutorial:** no entra en la v1.0; queda para después.
Decidió el responsable en el chat (rama lateral), 2026-12-10.

## 2026-12-10 · Revisión de cierre de `spec-pmo-proyecto`: decisiones del responsable
- **Tope de duración de tarea: 36 500 días** (unos 100 años). Fuera de ese tope la tarea no se acepta (CR-22, texto
  ya actualizado). Opciones: sin tope (riesgo de fechas imposibles y desbordes) o un tope más bajo (podría rechazar
  datos reales). Aprobado por el responsable.
- **Rojo «Crítico» del tema oscuro: `#f58a80` → `#f79288`.** Opciones: aclarar el rojo o dar fondo sólido a la
  píldora. Elegido aclarar: cambio casi invisible que vale sobre cualquier fondo.
- **Píldoras de estado con tinte opaco sobre `surface`.** Con tinte transparente, sobre filas elegidas o con el ratón
  encima quedaban en 4,34-4,43:1 (< 4,5). Opciones: tinte opaco o aclarar los 4 colores de estado en los dos temas.
  Elegido el tinte opaco: no cambia el aspecto en filas normales. Lo vigilan `src/renderer/contraste.test.ts` y
  `e2e/contraste.ts`.

## 2026-12-10 · Pendientes del cierre de `spec-pmo-proyecto`: decisiones del responsable
- **T116, T117, T121 y T122 (pestañas Portafolio, Proyecto, Riesgos e Hitos y beneficios del Tablero):** sin
  decisiones fuera de la spec. Se construyeron tal como dicen la spec y el boceto.
- **P1 · CA-16 y el diálogo «Nuevo proyecto»:** el diálogo **no** guarda borrador. Es corto y el proyecto no existe
  hasta guardarlo, así que perderlo cuesta poco. Se retira la clave reservada `nuevo:general`. Opción descartada:
  conectar el autoguardado al diálogo.
- **P2 · ¿un libro de cronograma es «lectura válida» del Tablero?:** **no**. Solo una lectura con proyectos legibles
  reemplaza la última lectura buena; un libro de proyectos dañado ya no deja el Tablero en 0 proyectos. Opción
  descartada: contar el libro de cronograma (un solo archivo roto vaciaba el Tablero).
- **Puntos abiertos de pmo-proyecto:** se arreglan (d) copia fantasma al reasignar ID y (f) lo recuperado pasa las
  reglas de negocio. Se **aceptan** tal como están, por no perder datos y ser raros o intencionados:
  (a) el cierre de ventana usa un canal síncrono (las pruebas cubren que no se pierde lo tecleado);
  (b) errores de SQLite sin código se ofrecen como «Reintentar» aunque reintentar no los resuelva;
  (c) sin subcarpeta elegida solo funciona «Recuperar» (estricto a propósito);
  (e) algunos textos nuevos no están en el boceto y hay capturas de T028 desactualizadas (solo documentación).
- **Preguntas sin verificar de la revisión de cierre:** se verifican todas y se corrigen solo las confirmadas.
Decidió el responsable en el chat, 2026-12-10.

## 2026-12-11 · Preguntas confirmadas del cierre: decisiones del responsable
- **Publicar no pisa la copia de otro autor.** Si en el destino hay una copia del mismo ID de otra persona, no se
  escribe: el proyecto queda «Pendiente» y se muestra el choque de ID. Opción descartada: reemplazar como antes
  (podía borrar el trabajo publicado de un colega).
- **Cambiar de subcarpeta mueve las copias.** La app vuelve a publicar en la nueva subcarpeta y, solo si eso salió
  bien, retira de la anterior las copias propias de esos IDs; nunca borra copias de otros. Opción descartada: dejar
  la copia vieja (choque de ID consigo mismo y copia fantasma al reasignar).
- **Recuperar informa los fallos.** La pantalla separa los proyectos recuperados de los que fallaron, con el motivo.
  Opción descartada: seguir contando como recuperado lo que falló.
- **Redondeo del nivel:** se compara el puntaje ya redondeado a 2 decimales con los umbrales (como hoy); anotado en la
  spec. Solo cambia algo con pesos decimales.
- **Libro a más de 4 carpetas de profundidad:** se lista como «No se pudo leer» con su motivo; sigue sin leerse.
- **Carpeta:** se borró `diag.png` (mostraba el usuario de Windows) y se versionaron las capturas del cronograma y
  del «antes» de la fase B.
Decidió el responsable en el chat («todo como recomiendas»), 2026-12-11.


## 2026-12-11 · Cómo se implementaron las 3 decisiones anteriores (decisiones de implementación)
- **¿De quién es la copia que ya está?** Solo se mira `meta.author` del archivo. Si no se puede leer (sin descargar
  de OneDrive, sin permiso, > 5 MB) no se escribe encima: queda «Pendiente» y se reintenta. Si se lee pero no dice su
  autor (dañado a mano), publicar lo reemplaza, como dice la spec; pero **borrarlo** (reasignar ID, retirar de la
  subcarpeta anterior) no: no se puede probar que sea propio.
- **El choque «bloqueado»** (una sola copia, de otra persona, con el ID de un proyecto de la app) sale en
  `teamFolder.problems` con `duplicateId` y en `findIdConflicts`, y se resuelve con «Reasignar ID» aunque el proyecto
  se hubiera publicado antes. Mis proyectos reusa el aviso «ID repetido» con un texto propio.
- **Mover copias:** lo que falta retirar de la subcarpeta anterior se guarda en la preferencia
  `publishMovesPending` (tabla `preference` existente; sin cambio de esquema) para que sobreviva a cerrar la app;
  `retryPending` y `unpublish` lo terminan. Nunca se retira de un sitio que resulta ser el mismo (otra mayúscula en
  Windows, o mismo archivo en disco). Si la subcarpeta anterior no se conoce (`subfolderMissing` tras reconstruir,
  T032), no se mueve nada: solo se publica lo pendiente, como antes.
- **Recuperar:** un ID elegido que ya no tiene copia propia válida al aplicar también cuenta como fallo, con su
  motivo; un conflicto sin permiso para reemplazar no es fallo (se mantuvo a propósito).
- **Tras la revisión de corrección:** cada retiro pendiente guarda su carpeta del equipo de origen y solo se ejecuta
  en esa carpeta; lo de otra carpeta queda dormido y no deja el proyecto pendiente. Se purga lo de IDs que ya no están
  en la app. Si solo falta retirar, el reintento no reescribe la copia nueva (no cambia la fecha ni genera tráfico).
  Una copia anterior que no se puede probar propia (ilegible o sin autor) no se borra; se deja de
  esperar tras 5 intentos (margen para que OneDrive la descargue) y el proyecto queda «Publicado»; el archivo sigue
  visible como problema de la carpeta. Cualquier publicación del proyecto quita primero su marca de «solo retirar»:
  una edición siempre se escribe antes de solo retirar (CA-17).
Decidió el implementador dentro del encargo del responsable; revocable.

## 2026-12-11 · Alcance de `pmo-transferencia-cierre` (fase specify)

| Decisión | Elegida | Opciones consideradas | Porqué |
|---|---|---|---|
| Alcance | Completa, dentro del proyecto (las hojas del libro 27, veredictos, resumen, actas en PDF, exportar) | Solo lo de la firma; solo leer el libro 27; no construirla | La v1.0 es la app completa sin plantas nuevas (2026-12-10). Objeción registrada: nadie la usará pronto y su tamaño se parece al del cronograma. |
| Importar libros 27 | No; solo exportar | Importar y exportar, como el cronograma | Nadie tiene hoy un libro 27 lleno. |
| Regreso al proyecto y al Tablero | Mostrar y avisar; estado «Cerrado» y PC6 siguen manuales | Cerrar solo; solo dentro del proyecto | La app no decide lo que decide el Comité; la PMO ve el cierre en el Tablero. |
| Documentos impresos | Las 2 actas del dashboard 28 (Transferencia a Operaciones y Aceptación Final) | Más el Cierre (plantilla 08); ninguno | Es lo que hoy entrega el 28; el Cierre sigue en Word. |
| Cumplimiento del cronograma % | Calculado desde el cronograma cuando existe; a mano si no | Siempre a mano | Un solo dato, mismo patrón que el % de avance del proyecto. |
| Modo de implementación | Sesiones aparte con Sonnet 4.5, esfuerzo medio (como el bloque 6) | En esta sesión | Ahorro de tokens y uso. |

Decidió el responsable en el chat, 2026-12-11. Fuentes: libro 27, dashboard 28 y plantillas 07 y 08 reales (PULSE_CMI).

## 2026-12-11 · Plan de `pmo-transferencia-cierre` (fase plan, aprobado por el responsable)

| Decisión | Elegida | Opciones consideradas | Porqué |
|---|---|---|---|
| D-1 Dónde vive | Novena sección `transfer` anulable del proyecto + dominio puro `transfer/` | Operaciones IPC propias `transfer.get/save` | Reutiliza validación, borrador, transacción, publicación y recuperación ya probadas; +0 operaciones de lectura. |
| D-2 Almacenamiento | Una tabla `transfer` con el documento validado (migración v4 aditiva) | Ocho tablas normalizadas como el cronograma | Nadie consulta por dentro; migración mínima (CT-19), escritura atómica simple. |
| D-3 Versión de la copia | v2 sin transferencia, v3 con transferencia (cierra Q-1) | v3 siempre | Solo quien use la pestaña exige que los demás actualicen. |
| D-4 Copia ilegible | `transfer` se valida aparte; si falla, el proyecto se carga con motivo (cierra Q-2) | Rechazar la copia entera | CT-25 y principio 11. |
| D-6 «Empezó» | Guardada al menos una vez; abrir solo muestra la plantilla | Crearla al abrir | Coherente con D2 del boceto (nada se guarda hasta pulsar guardar). |
| D-8 Borrador | Tope de 1 MiB solo para `:transfer` | Mantener 256 KiB | Sin topes de filas: una transferencia grande no debe fallar al guardar. |

Detalle y el resto (D-5, D-7, D-9, D-10) en [el plan](plans/pmo-transferencia-cierre.md) §7. Aprobado por el responsable el 2026-12-11.

## 2026-12-11 · Correcciones del plan de `pmo-transferencia-cierre` tras `analyze`

| Decisión | Elegida | Opciones consideradas | Porqué |
|---|---|---|---|
| D-11 Vista de otra persona | Sección de solo lectura en `ProjectTab` con el resumen del digest; sin editar, imprimir ni exportar | Traer el documento completo bajo demanda | La spec pide que se vea en solo lectura; el digest basta y no suma una operación IPC. Se aparta de D15 del boceto (imprimir y exportar solo para el dueño). |
| D-12 Contenido de las actas | Modelo de la vista + páginas, orientación y no vacío del PDF real | Extraer el texto del PDF con una dependencia | Principio 18: sin dependencia nueva; así lo hace el cronograma. |

Detalle en [el plan](plans/pmo-transferencia-cierre.md) §7 y en el [análisis](analysis/pmo-transferencia-cierre.md).

## 2026-12-14 · Entrega de la v1.0.0 y firma de TI

| Decisión | Por qué |
| --- | --- |
| La firma del instalador por TI se pide **al terminar la v2.0**, no antes. | Decisión del responsable; mientras tanto se instala con «Ejecutar de todas formas». |
| Siguiente versión: **1.1.0**, con una lista de elementos que entregará el responsable. | Decisión del responsable. |
| A los usuarios se entrega la carpeta `entrega/PULSE PMO 1.0.0/` (instalador + guía en HTML) o su `.zip`; también está en la release v1.0.0 de GitHub. | Un solo paquete, sin herramientas extra; `entrega/` queda fuera de git por su tamaño. |

## 2026-12-23 · Plantas Nuevas (2.0.0): alcance y arquitectura
| Decisión | Elegida | Opciones consideradas | Porqué |
|---|---|---|---|
| Alcance | Núcleo (Proyecto, fechas, cuestionario, 12 pasos, resumen) y luego el resto del libro en la misma versión; sin importar | Solo núcleo; importar libros | Decisión del responsable. |
| Relación con lo existente | Proyecto de tipo «Planta nueva», con la transferencia y el cronograma existentes; sin Clasificación ni PC1–PC7 | App o módulo aparte | Decisión del responsable: el valor es que los datos fluyan. |
| Dueño | Uno por planta; los demás ven la copia | Edición simultánea | Decisión del responsable; coherente con SQLite local. |
| Dónde vive el dato | Documento `plant` por proyecto (migración v6, copia v4); el núcleo lo transporta por `PlantPort` | Tablas normalizadas; meterlo en `modules/pmo` | Patrón probado de la transferencia; respeta el principio 10. |
| Excel | Llenar la plantilla oficial en blanco (extraída del dashboard actual) | Generar el libro desde código | «Mismo formato» con el menor riesgo. |
| Implementación | Subagentes Sonnet (esfuerzo medio) por bloques, en esta misma rama | Sesiones hijas con ramas propias | Un solo árbol, sin fusiones entre sesiones. |
| Diseño | Boceto aprobado en autopiloto contra los principios; revisión humana pendiente | Esperar aprobación | Sí adelantado del responsable. |

## 2026-12-24 · Lista de plantas (2.0.1): actas sin marca de crítico
| Decisión | Elegida | Opciones consideradas | Porqué |
|---|---|---|---|
| Críticos de T-26 y T-27 | No críticos (21 críticos); difiere de la hoja oficial en esos dos puntos | Seguir la hoja (23 críticos) | Decisión del responsable: como los puntos de acta de la lista general; el Acta de Transferencia puede decir «SÍ» sin la de Aceptación Final. |

## 2026-12-26 · 2.4.0: vista previa del PDF, reporte HTML y manual

| Decisión | Elegida | Opciones consideradas | Porqué |
|---|---|---|---|
| Dependencia nueva `pdfjs-dist` 6.5.438 (versión exacta) | Dibujar las páginas del PDF en la app | Visor PDF de Chromium | Dibuja bajo la política de contenido sin cambiarla y no abre ventanas ni complementos (principios 17 y 18). Aprobada por el responsable. |
| `unzipper` fijado en 0.12.5; `@aws-sdk/client-s3` fuera de la compilación | `override` y `external` | Dejar el aviso alto de `npm audit` | El principio 18 no admite avisos altos en el instalador; el paquete de AWS solo lo usa un lector de S3 que la app no llama. |
| Reporte HTML | Texto recogido de la hoja que se imprimiría y armado en el proceso principal, con política propia | Armarlo desde los datos | Mismas filas y filtros que el PDF; un solo punto de escapado. |
| Manual | `npm run manual` recorre la app real con datos inventados | Capturas a mano | Se regenera en cada versión (`REVIEW.md`). |

Detalle en [el plan](plans/cambios-2-4.md) y en [el avance](progress/cambios-2-4.md).
