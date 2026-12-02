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
