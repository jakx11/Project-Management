---
type: progress
title: Boceto T228 — Importar desde Excel (para la puerta G2)
description: Boceto HTML estático de la importación desde Excel (entradas, vista previa, detalle, conflicto, resumen, resultado, deshacer, errores, vacíos y carga) con capturas a 1440/768/375 px, decisiones de diseño numeradas, cobertura AC1–AC15 y lo que el responsable debe aprobar en G2 (T229).
tags: [sdd, progress, pmo, importacion, boceto, g2]
timestamp: 2026-12-06T23:30:00Z
topic: sdd
slug: pmo-importacion
status: approved
---

# Boceto T228 — Importar desde Excel

**Estado: aprobado el 2026-12-06 por el responsable (G2, T229), D1–D18 y puntos 1–6 de §4 según la recomendación.**
Registro en [pmo-importacion.md](pmo-importacion.md). Las tareas de interfaz (T230 a T235) ya pueden empezar.

## Qué hay y cómo abrirlo

- **Boceto:** [img/pmo-importacion-pantallas/pmo-importacion-boceto.html](img/pmo-importacion-pantallas/pmo-importacion-boceto.html).
  Se abre con doble clic, sin internet (fuentes, logo SomosCMI e icono del pulso incrustados; `grep http` no da
  ningún resultado). Arriba lleva el recuadro **«Solo boceto»** con:
  - un selector con los **35 estados** (y «Anterior» / «Siguiente»);
  - la línea «Cubre:» con los criterios de aceptación y la decisión que muestra cada estado;
  - la casilla **«Marcar textos nuevos»**, que rodea con línea punteada cada texto que **no** sale de `reasons.ts`
    ni de la página G1 (son los que hay que aprobar, ver §4).
- Cada estado tiene su dirección: `pmo-importacion-boceto.html#08-crear-detalle-existe`. El botón «Fondo claro»
  cambia el tema, como en la app. La vista previa es interactiva: casillas, opciones, filtro por estado y «abrir
  detalle» actualizan el resumen.
- **Lenguaje visual:** `src/renderer/pulse.css` y `screens.css` de la app van copiados tal cual; lo propio de la
  importación usa el prefijo `imp-` y solo tokens existentes (DESIGN.md). Barra lateral, cabecera con eyebrow,
  línea naranja, logo en placa, píldoras con glifo, avisos, tablas apilables y diálogo son los de la app. El
  icono del pulso (`assets/icon/icon.png`) va como icono de la pestaña y en el recuadro del boceto.
- **Textos:** estados, grupos, motivos, avisos, errores, `diffText`, `notAppliedSummary`, `FAILED_WRITE`,
  `NOTHING_TO_IMPORT` y etiquetas de sección y campo son **literales** de `src/modules/pmo/import/reasons.ts`
  (copiados el 2026-12-06) y de la página G1; las acciones («Crear», «Completar el existente», «Crear con ID nuevo
  (P-0NN)», «Completar») son las de G1 §5; los avisos de calidad y el motivo de `Unreadable` son literales del lector
  del Tablero (`read-workbook.ts`). Los datos de proyectos son ficticios.

### Capturas

En `img/pmo-importacion-pantallas/`, página completa, tema oscuro: **todos los estados a 1440, 768 y 375 px**
(`<estado>-1440.png`, `-768.png`, `-375.png`; 105 capturas). Extras a 1440: tema claro de 07, 08, 14, 23 y 29
(`-claro.png`) y 08 y 14 con los textos nuevos marcados (`-textos-nuevos.png`). En las capturas la barra de resumen
queda al final de la página; en el boceto vivo va fija al pie.

| # | Estado | Capturas |
|---|---|---|
| 01 | Mis proyectos: «Importar desde Excel» junto a «Nuevo proyecto» | [1440](img/pmo-importacion-pantallas/01-entrada-mis-proyectos-1440.png) · [768](img/pmo-importacion-pantallas/01-entrada-mis-proyectos-768.png) · [375](img/pmo-importacion-pantallas/01-entrada-mis-proyectos-375.png) |
| 02 | Diálogo «Nuevo proyecto» con la salida a Excel | [1440](img/pmo-importacion-pantallas/02-entrada-nuevo-proyecto-1440.png) · [768](img/pmo-importacion-pantallas/02-entrada-nuevo-proyecto-768.png) · [375](img/pmo-importacion-pantallas/02-entrada-nuevo-proyecto-375.png) |
| 03 | Proyecto existente: junto a «Exportar a Excel» | [1440](img/pmo-importacion-pantallas/03-entrada-proyecto-1440.png) · [768](img/pmo-importacion-pantallas/03-entrada-proyecto-768.png) · [375](img/pmo-importacion-pantallas/03-entrada-proyecto-375.png) |
| 04 | Proyecto cerrado: entrada habilitada | [1440](img/pmo-importacion-pantallas/04-entrada-proyecto-cerrado-1440.png) · [768](img/pmo-importacion-pantallas/04-entrada-proyecto-cerrado-768.png) · [375](img/pmo-importacion-pantallas/04-entrada-proyecto-cerrado-375.png) |
| 05 | Inicio: elegir el archivo (también tras cancelar el cuadro) | [1440](img/pmo-importacion-pantallas/05-crear-inicio-1440.png) · [768](img/pmo-importacion-pantallas/05-crear-inicio-768.png) · [375](img/pmo-importacion-pantallas/05-crear-inicio-375.png) |
| 06 | Cargando | [1440](img/pmo-importacion-pantallas/06-crear-cargando-1440.png) · [768](img/pmo-importacion-pantallas/06-crear-cargando-768.png) · [375](img/pmo-importacion-pantallas/06-crear-cargando-375.png) |
| 07 | Vista previa: lista con los 5 estados y detalle de un «Nuevo» | [1440](img/pmo-importacion-pantallas/07-crear-vista-previa-1440.png) · [768](img/pmo-importacion-pantallas/07-crear-vista-previa-768.png) · [375](img/pmo-importacion-pantallas/07-crear-vista-previa-375.png) · [claro](img/pmo-importacion-pantallas/07-crear-vista-previa-1440-claro.png) |
| 08 | Detalle «Ya existe en la app»: llenar, agregar, distinto, avisos, borrador | [1440](img/pmo-importacion-pantallas/08-crear-detalle-existe-1440.png) · [768](img/pmo-importacion-pantallas/08-crear-detalle-existe-768.png) · [375](img/pmo-importacion-pantallas/08-crear-detalle-existe-375.png) · [claro](img/pmo-importacion-pantallas/08-crear-detalle-existe-1440-claro.png) · [textos nuevos](img/pmo-importacion-pantallas/08-crear-detalle-existe-1440-textos-nuevos.png) |
| 09 | Conflicto «ID ocupado en la carpeta del equipo» con ID nuevo | [1440](img/pmo-importacion-pantallas/09-crear-conflicto-1440.png) · [768](img/pmo-importacion-pantallas/09-crear-conflicto-768.png) · [375](img/pmo-importacion-pantallas/09-crear-conflicto-375.png) |
| 10 | «No se puede importar» con su motivo | [1440](img/pmo-importacion-pantallas/10-crear-invalido-1440.png) · [768](img/pmo-importacion-pantallas/10-crear-invalido-768.png) · [375](img/pmo-importacion-pantallas/10-crear-invalido-375.png) |
| 11 | Nada marcado: «Importar» deshabilitado | [1440](img/pmo-importacion-pantallas/11-crear-ninguno-1440.png) · [768](img/pmo-importacion-pantallas/11-crear-ninguno-768.png) · [375](img/pmo-importacion-pantallas/11-crear-ninguno-375.png) |
| 12 | Vacío: «Nada que importar» | [1440](img/pmo-importacion-pantallas/12-crear-nada-que-importar-1440.png) · [768](img/pmo-importacion-pantallas/12-crear-nada-que-importar-768.png) · [375](img/pmo-importacion-pantallas/12-crear-nada-que-importar-375.png) |
| 13 | Resumen antes de aplicar, importando | [1440](img/pmo-importacion-pantallas/13-aplicando-1440.png) · [768](img/pmo-importacion-pantallas/13-aplicando-768.png) · [375](img/pmo-importacion-pantallas/13-aplicando-375.png) |
| 14 | Resultado: creados, completado y publicación | [1440](img/pmo-importacion-pantallas/14-resultado-1440.png) · [768](img/pmo-importacion-pantallas/14-resultado-768.png) · [375](img/pmo-importacion-pantallas/14-resultado-375.png) · [claro](img/pmo-importacion-pantallas/14-resultado-1440-claro.png) · [textos nuevos](img/pmo-importacion-pantallas/14-resultado-1440-textos-nuevos.png) |
| 15 | Fallo en el lote: nada escrito, `notApplied`, «Importar los demás» | [1440](img/pmo-importacion-pantallas/15-fallo-resumen-1440.png) · [768](img/pmo-importacion-pantallas/15-fallo-resumen-768.png) · [375](img/pmo-importacion-pantallas/15-fallo-resumen-375.png) |
| 16 | Resultado parcial tras «Importar los demás» | [1440](img/pmo-importacion-pantallas/16-resultado-parcial-1440.png) · [768](img/pmo-importacion-pantallas/16-resultado-parcial-768.png) · [375](img/pmo-importacion-pantallas/16-resultado-parcial-375.png) |
| 01b | Mis proyectos después de importar | [1440](img/pmo-importacion-pantallas/01b-mis-proyectos-despues-1440.png) · [768](img/pmo-importacion-pantallas/01b-mis-proyectos-despues-768.png) · [375](img/pmo-importacion-pantallas/01b-mis-proyectos-despues-375.png) |
| 17 | Confirmar «Deshacer importación» | [1440](img/pmo-importacion-pantallas/17-deshacer-confirmar-1440.png) · [768](img/pmo-importacion-pantallas/17-deshacer-confirmar-768.png) · [375](img/pmo-importacion-pantallas/17-deshacer-confirmar-375.png) |
| 18 | Importación deshecha | [1440](img/pmo-importacion-pantallas/18-deshecho-1440.png) · [768](img/pmo-importacion-pantallas/18-deshecho-768.png) · [375](img/pmo-importacion-pantallas/18-deshecho-375.png) |
| 19 | Al volver a entrar: «Deshacer importación» sigue ofrecido | [1440](img/pmo-importacion-pantallas/19-volver-con-deshacer-1440.png) · [768](img/pmo-importacion-pantallas/19-volver-con-deshacer-768.png) · [375](img/pmo-importacion-pantallas/19-volver-con-deshacer-375.png) |
| 20 | `UndoStale`: ya no se puede deshacer | [1440](img/pmo-importacion-pantallas/20-deshacer-caducado-1440.png) · [768](img/pmo-importacion-pantallas/20-deshacer-caducado-768.png) · [375](img/pmo-importacion-pantallas/20-deshacer-caducado-375.png) |
| 21 | `CannotUnpublish` | [1440](img/pmo-importacion-pantallas/21-deshacer-sin-carpeta-1440.png) · [768](img/pmo-importacion-pantallas/21-deshacer-sin-carpeta-768.png) · [375](img/pmo-importacion-pantallas/21-deshacer-sin-carpeta-375.png) |
| 22 | Inicio en modo completar (P-014) | [1440](img/pmo-importacion-pantallas/22-completar-inicio-1440.png) · [768](img/pmo-importacion-pantallas/22-completar-inicio-768.png) · [375](img/pmo-importacion-pantallas/22-completar-inicio-375.png) |
| 23 | Vista previa de completar | [1440](img/pmo-importacion-pantallas/23-completar-vista-previa-1440.png) · [768](img/pmo-importacion-pantallas/23-completar-vista-previa-768.png) · [375](img/pmo-importacion-pantallas/23-completar-vista-previa-375.png) · [claro](img/pmo-importacion-pantallas/23-completar-vista-previa-1440-claro.png) |
| 24 | Completar «Sin cambios» | [1440](img/pmo-importacion-pantallas/24-completar-sin-cambios-1440.png) · [768](img/pmo-importacion-pantallas/24-completar-sin-cambios-768.png) · [375](img/pmo-importacion-pantallas/24-completar-sin-cambios-375.png) |
| 25 | Completar un proyecto cerrado | [1440](img/pmo-importacion-pantallas/25-completar-cerrado-1440.png) · [768](img/pmo-importacion-pantallas/25-completar-cerrado-768.png) · [375](img/pmo-importacion-pantallas/25-completar-cerrado-375.png) |
| 26 | `NoTeamFolder` | [1440](img/pmo-importacion-pantallas/26-error-sin-carpeta-1440.png) · [768](img/pmo-importacion-pantallas/26-error-sin-carpeta-768.png) · [375](img/pmo-importacion-pantallas/26-error-sin-carpeta-375.png) |
| 27 | `NotXlsx` | [1440](img/pmo-importacion-pantallas/27-error-no-xlsx-1440.png) · [768](img/pmo-importacion-pantallas/27-error-no-xlsx-768.png) · [375](img/pmo-importacion-pantallas/27-error-no-xlsx-375.png) |
| 28 | `FileTooBig` | [1440](img/pmo-importacion-pantallas/28-error-muy-grande-1440.png) · [768](img/pmo-importacion-pantallas/28-error-muy-grande-768.png) · [375](img/pmo-importacion-pantallas/28-error-muy-grande-375.png) |
| 29 | `Unreadable` con el motivo del lector | [1440](img/pmo-importacion-pantallas/29-error-ilegible-1440.png) · [768](img/pmo-importacion-pantallas/29-error-ilegible-768.png) · [375](img/pmo-importacion-pantallas/29-error-ilegible-375.png) · [claro](img/pmo-importacion-pantallas/29-error-ilegible-1440-claro.png) |
| 30 | `NoProjects` | [1440](img/pmo-importacion-pantallas/30-error-sin-proyectos-1440.png) · [768](img/pmo-importacion-pantallas/30-error-sin-proyectos-768.png) · [375](img/pmo-importacion-pantallas/30-error-sin-proyectos-375.png) |
| 31 | `TargetNotInBook` (completar) | [1440](img/pmo-importacion-pantallas/31-error-libro-sin-el-proyecto-1440.png) · [768](img/pmo-importacion-pantallas/31-error-libro-sin-el-proyecto-768.png) · [375](img/pmo-importacion-pantallas/31-error-libro-sin-el-proyecto-375.png) |
| 32 | `PreviewExpired` | [1440](img/pmo-importacion-pantallas/32-error-vista-caducada-1440.png) · [768](img/pmo-importacion-pantallas/32-error-vista-caducada-768.png) · [375](img/pmo-importacion-pantallas/32-error-vista-caducada-375.png) |
| 33 | `PreviewStale` | [1440](img/pmo-importacion-pantallas/33-error-datos-cambiaron-1440.png) · [768](img/pmo-importacion-pantallas/33-error-datos-cambiaron-768.png) · [375](img/pmo-importacion-pantallas/33-error-datos-cambiaron-375.png) |
| 34 | `Unexpected` | [1440](img/pmo-importacion-pantallas/34-error-inesperado-1440.png) · [768](img/pmo-importacion-pantallas/34-error-inesperado-768.png) · [375](img/pmo-importacion-pantallas/34-error-inesperado-375.png) |

`TargetNotInApp`, `InvalidSelection` y `NothingToUndo` no tienen pantalla propia: la interfaz no los provoca (el
ID viene de la ruta del proyecto, la selección la arma la propia lista y «Deshacer» solo se ofrece si
`import.status` lo dice). Si llegan, usan el mismo aviso que 32–34 con su texto de `ERROR_TEXTS`.

### Comprobaciones hechas (2026-12-06)

- **axe-core** (WCAG 2.0/2.1/2.2 A y AA) sobre los 35 estados a 1440 y 375 px y en claro: **0 violaciones**; ningún
  estado desborda a lo ancho; sin errores de consola.
- **Teclado** (Playwright, vista previa a 1440): Tab recorre tema → «Elegir otro archivo» → filtros → nombre de cada
  proyecto → su casilla u opciones → grupos del detalle (`summary`) → «Cancelar» → «Importar 2 proyectos», con
  contorno de foco en cada uno; Enter sobre un nombre abre su detalle; flecha abajo en las opciones de P-014 elige
  «Completar el existente» y el resumen pasa a «Se crearán 2 · Se completará 1 · No se importan 3».
- **lint** del skill `design` (`--app`): 0 FAIL; 16 avisos heredados del sistema aprobado (mono en IDs, eyebrow,
  sombras de diálogo y pestañas).
- **No corrido:** `inspect.mjs` del skill `design` (las capturas y axe se hicieron con Playwright + Chrome
  directamente) y la revisión con contexto nuevo (*fresh review*). El diálogo del boceto no atrapa el foco con Tab
  (Escape sí cierra); el `Dialog` real de la app ya lo hace.

## 1. El trabajo y el flujo

- **Quién:** una de las 7 personas de TI Energía; uso ocasional (migrar sus libros una vez, completar un proyecto de
  vez en cuando). **Trabajo:** «pasar mis proyectos del Excel PULSE a la app sin recapturar» o «completar este
  proyecto con lo que tiene el Excel». **Hecho cuando:** el proyecto aparece en «Mis proyectos» con los datos y la
  copia publicada. **Riesgo:** pisar datos (evitado por las reglas), duplicar proyectos, lote a medias (evitado por
  la transacción y el resumen de fallos); todo reversible con «Deshacer importación».
- **Flujo crear:** Mis proyectos (01/02) → Inicio (05) → cuadro nativo → Cargando (06) → Vista previa (07–12) →
  Importar (13) → Resultado (14, o 15 → 16) → Mis proyectos (01b). Deshacer: 14 → 17 → 18; al volver: 19.
- **Flujo completar:** Proyecto (03/04) → Inicio (22) → cuadro → Vista previa (23–25) → «Completar P-014» → 14.

## 2. Decisiones de diseño

Cada una lleva la alternativa y mi recomendación. **Aprobar el boceto aprueba la recomendación, salvo que el
responsable escriba otra cosa.**

**D1 — Entrada al crear.** Botón secundario «Importar desde Excel» junto a «Nuevo proyecto» en Mis proyectos (01),
y además una salida dentro del diálogo «Nuevo proyecto» (02), para quien ya empezó a crear.
*Alternativa:* solo dentro del diálogo (más fiel a «en lugar de capturar desde cero», pero escondido) o un menú
desplegable en «Nuevo proyecto». **Recomiendo:** las dos entradas del boceto; «Nuevo proyecto» sigue siendo el único
primario.

**D2 — Entrada en un proyecto existente.** Botón secundario «Importar desde Excel» junto a «Exportar a Excel» en la
fila de acciones (03), también habilitado en un proyecto cerrado (04, EDGE-3). *Alternativa:* dentro de la pestaña
Datos o en un menú «Más». **Recomiendo:** junto a Exportar (simetría exportar/importar, se encuentra sin buscar).

**D3 — Pantalla propia, no diálogo.** La importación es una ruta (`#/importar` y `#/p/P-014/importar`) con la
cabecera de la app; la barra lateral marca «Mis proyectos». *Alternativa:* diálogo ancho o panel lateral.
**Recomiendo:** pantalla: la vista previa es larga (hasta 200 proyectos y 200 líneas por grupo), necesita
maestro-detalle y permite volver para «Deshacer importación».

**D4 — Pantalla de inicio antes del cuadro nativo.** La entrada abre la pantalla con tres pasos y el botón
«Elegir archivo .xlsx» (05/22); cancelar el cuadro deja esa pantalla sin mensaje. *Alternativa:* abrir el cuadro
nativo directamente al pulsar la entrada (un clic menos). **Recomiendo:** la pantalla de inicio: explica una vez que
no se pisa nada y que se puede deshacer, da un sitio fijo al aviso de «Deshacer» (19) y a los errores previos
(`NoTeamFolder`, 26).

**D5 — Maestro-detalle.** Desde 1100 px, lista a la izquierda y detalle fijo a la derecha; por debajo, el detalle
va debajo de la lista y al abrir un proyecto se desplaza a él y le pasa el foco. *Alternativa:* filas que se
despliegan en el sitio. **Recomiendo:** maestro-detalle (compara proyectos sin perder la lista).

**D6 — Estado con texto y glifo.** Píldoras con las etiquetas de G1 §5: «Nuevo» (naranja, glifo **+**), «Ya existe
en la app» e «ID ocupado en la carpeta del equipo» (ámbar, **!**), «No se puede importar» (rojo, **✕**, con el motivo
debajo), «Sin cambios» (gris, **○**). El glifo **+** es nuevo en la app. *Alternativa:* usar solo los cuatro glifos
existentes («Nuevo» con ✓ verde, que en la app significa «sano»). **Recomiendo:** el **+**.

**D7 — Un solo control por fila (cambia el done-check de T231).** «Nuevo»: casilla «Crear», marcada. «Ya existe en
la app»: opciones «No importar» (por defecto) · «Completar el existente» · «Crear con ID nuevo (P-020)». «ID ocupado
por otra persona»: «No importar» · «Crear con ID nuevo (P-021)». Así no existe el estado «marcado sin acción» y
nunca se sobrescribe sin elegir (AC3). *Alternativa (la de T231):* casilla más un selector obligatorio, con
«Importar» deshabilitado mientras falte la acción. **Recomiendo:** las opciones con «No importar». Si se aprueba, el
done-check de T231 «conflicto sin acción elegida deshabilita Aplicar» pasa a «un conflicto empieza en No importar y
no cuenta en el resumen»; `selection: Record<string, action | null>` de T230 no cambia (`null` = «No importar»).

**D8 — Resumen antes de aplicar = barra fija al pie, sin diálogo de confirmación.** La barra dice «Se crearán N ·
Se completará N · No se importan N» y el botón lleva el conteo («Importar 3 proyectos»); con nada marcado, «Ningún
proyecto marcado.» y el botón deshabilitado (11); mientras guarda, «Importando…» (13). *Alternativa:* diálogo de
confirmación con la lista. **Recomiendo:** la barra: la vista previa ya es la confirmación y hay deshacer.

**D9 — Detalle en cuatro grupos plegables.** En el orden de `GROUP_LABELS`: «Se llenará» (glifo de casilla
medio llena), «Se agregará» (**+**), «Distinto en el Excel» (**≠**, con la línea «No se aplica: la app conserva su
valor.» y cada valor con el texto de `diffText`: «En la app: … · En el Excel: …», el de la app resaltado),
«Avisos» (**!**; el de borrador en negrita y el grupo se abre solo). Las líneas se agrupan por sección
(`SECTION_LABELS`). `truncated` se muestra como «y N más» al final del grupo. Para «Nuevo» e «ID ocupado», arriba
van los conteos de `summary` por sección y las listas empiezan plegadas. El texto del libro siempre se muestra
literal (P-019 trae `=SUMA(…)` y `<b>`: se ven tal cual). *Alternativa:* una sola tabla con columna «tipo».
**Recomiendo:** los grupos (se leen por pregunta: qué gano, qué no se aplica, qué debo revisar).

**D10 — Fallo en el lote.** Con `continueOnFailure = false` y un fallo, pantalla «No se importó nada» con el
fallido y su motivo (`FAILED_WRITE` o el de `failed`), el texto de `notAppliedSummary(n)` y los que esperan; primario
«Importar los demás» (misma ficha, `continueOnFailure: true`) y «Volver a la vista previa» (15 → 16).
*Alternativa:* diálogo sobre la vista previa. **Recomiendo:** pantalla de resultado (mismo sitio que el éxito; el
foco va a su encabezado).

**D11 — Resultado.** Encabezado con foco al llegar; tabla por proyecto: ID final, nombre (enlace al proyecto),
«Creado»/«Completado», «N llenados · N agregados» y la publicación («Publicado» / «Pendiente de publicar · se
publica al volver»). Primario «Ir a Mis proyectos» (vuelve a leer la lista, 01b); secundario «Deshacer importación»
con la frase de hasta cuándo se puede. *Alternativa:* volver directo a Mis proyectos con un aviso. **Recomiendo:**
la pantalla de resultado.

**D12 — «Deshacer importación» pide confirmación.** Diálogo que nombra lo que se quita y lo que vuelve a su estado
anterior; el botón de confirmar va con estilo de peligro (borde y texto rojos) y el foco empieza en «Cancelar» (17).
*Alternativa:* deshacer al instante (es reversible volviendo a importar). **Recomiendo:** confirmar: quita
proyectos y retira copias de la carpeta del equipo, y el deshacer no se puede rehacer.

**D13 — Dónde se ofrece deshacer al volver.** Aviso al principio de la pantalla de importación (ambas entradas),
según `import.status` al montar (19); desaparece con `UndoStale` (20). *Alternativa:* también un aviso en Mis
proyectos y en la pantalla del proyecto (más visible, pero llama a `import.status` fuera de la importación: tarea
nueva fuera de T230–T234). **Recomiendo:** solo en la importación y en el resultado, como prevé el plan.

**D14 — Modo completar sin lista.** Un solo proyecto: el detalle a todo el ancho, la frase «El libro trae 6
proyectos; solo se usa P-014.», el resumen «Se llenarán N · Se agregarán N · N distintos no se aplican» y el
primario «Completar P-014» (23). Proyecto cerrado: aviso «se completa sin reabrirlo» y «Estado» sale como distinto
(25). *Alternativa:* la misma lista del modo crear con una fila. **Recomiendo:** sin lista.

**D15 — Errores en línea, no en diálogo.** Aviso con píldora y el texto literal de `ERROR_TEXTS`, con su acción:
lectura («No se pudo leer» + «Elegir otro archivo»), `NoTeamFolder` («Sin carpeta» + «Elegir carpeta del equipo»,
y el botón de elegir archivo deshabilitado), al aplicar («No se importó») y al deshacer («No se deshizo»; en
`CannotUnpublish`, «Reintentar»). Nunca ruta ni error crudo. *Alternativa:* diálogo o notificación pasajera.
**Recomiendo:** en línea (se queda visible y no tapa la pantalla).

**D16 — Filtro por estado en la lista.** Chips «Todos · Nuevo · Ya existe en la app · …» con su conteo, para libros
grandes (hasta 200). *Alternativa:* mostrarlos solo con más de 10 proyectos. **Recomiendo:** mostrarlos solo con más
de 10 proyectos (con 6 ocupan tres líneas a 1440 px); el boceto los muestra siempre para revisarlos.

**D17 — Carga.** La forma final con barras grises y «Leyendo el libro…» en una región `status` (06).
*Alternativa:* un indicador giratorio. **Recomiendo:** la forma final (como el resto de la app).

**D18 — Marca.** El icono del pulso queda en la ventana, el ejecutable y el instalador; dentro de la app la marca
sigue siendo el punto naranja + «PULSE» de la barra lateral. *Alternativa:* poner el pulso en la barra lateral.
**Recomiendo:** no tocar la marca en esta spec.

## 3. Qué cubre cada criterio de aceptación

| AC | Estados | Qué se ve |
|---|---|---|
| AC1 crear dos de un libro con varios | 01, 02, 05, 07, 13, 14, 01b | entrada, dos «Nuevo» marcados, resultado y los dos en Mis proyectos |
| AC2 libro exportado = proyecto original | — | no tiene pantalla propia: es la misma vista previa y el mismo resultado; lo prueba T223/T236 |
| AC3 ID existente → conflicto elegible | 08, 09, 11 | «Ya existe en la app» con «Completar el existente» o «Crear con ID nuevo (P-020)»; empieza en «No importar» |
| AC4 solo se llenan vacíos | 08, 23 | grupo «Se llenará»; nada más cambia |
| AC5 H-01 distinto, H-02 agregado | 08, 23 | H-01 en «Distinto en el Excel» con los dos valores; H-02 en «Se agregará» |
| AC6 la vista previa no escribe | 05, 07, 23 | «Todavía no se guarda nada» / «Nada se guarda hasta que importes» (la prueba es de T217) |
| AC7 deshacer | 14, 17, 18, 19, 20 | botón, confirmación, resultado, oferta al volver y caducado |
| AC8 ID ocupado por la copia de otra persona | 09 | «ID ocupado en la carpeta del equipo», solo «Crear con ID nuevo (P-021)» |
| AC9 la copia coincide tras deshacer | 18, 21 | P-014 «Publicado» tras restaurar; `CannotUnpublish` sin cambios |
| AC10 pesos/rangos distintos | 07, 08, 23 | avisos `noticeRanges` (P-018) y `noticeWeights` (P-014) |
| AC11 .xlsm/.xls/ilegible/grande | 27, 28, 29 | textos de `ERROR_TEXTS`, sin ruta |
| AC12 buenos + inválido | 10, 15, 16 | el inválido no se puede marcar y muestra su motivo; fallo en lote con «Importar los demás» |
| AC13 copia publicada y mismas cifras | 14, 01b | columna «Publicación» por proyecto; los creados en Mis proyectos |
| AC14 teclado, foco, texto o glifo | todos | controles nativos, foco visible, píldoras con glifo; axe 0 y recorrido por teclado |
| AC15 sin internet | todos | el boceto abre sin red; la importación no usa red (ninguna pantalla depende de ella) |

Casos de la spec: EDGE-1 (29, 30), EDGE-2 (12, 24), EDGE-3 (04, 25), EP-1 (15).

## 4. Lo que necesita la aprobación del responsable

1. **El boceto y las decisiones D1–D18** con su recomendación.
2. **Textos nuevos** (no salen de `reasons.ts` ni de G1; se ven con «Marcar textos nuevos»): títulos y botones
   («Importar desde Excel», «Elegir archivo .xlsx», «Elegir otro archivo», «Importar N proyectos», «Importando…»,
   «Cancelar», «Importar los demás», «Volver a la vista previa», «Ir a Mis proyectos», «Deshacer importación»,
   «Reintentar», «Elegir carpeta del equipo», «Completar P-014»); opción «No importar»; cabeceras «Mis proyectos ·
   Importación», «Proyecto · Importación», «Completar desde Excel», «Proyectos del libro», «Elegir el libro», los
   tres pasos del inicio y su frase del cuadro de Windows; la frase de la vista previa («Nada se guarda hasta que
   importes…»), «No se aplica: la app conserva su valor.», «Elegido: …», «Trae estos datos», la nota de «Crear con ID
   nuevo» (ver 4); resumen («Se crearán N», «Se completará N», «No se importan N», «Ningún proyecto marcado.», «Se
   llenarán N», «Se agregarán N», «N distintos no se aplican», «Nada que llenar ni agregar.», «El libro trae N
   proyectos; solo se usa P-0NN.»), «y N más»; resultado («Importación aplicada», «… en parte», «No se importó
   nada», «Creado», «Completado», «N llenados · N agregados», «En espera», «No se importó», «Puedes deshacerla
   mientras…»); deshacer («¿Deshacer la importación?» y su cuerpo, «Se quitan/Se quitaron», «Vuelve/Volvió a su
   estado anterior», «Se puede deshacer» y su frase, «No se deshizo», «Importación deshecha»); «Proyecto cerrado: se
   completa sin reabrirlo.»; píldora «Desde Excel» del diálogo. Recomiendo pasarlos a `reasons.ts` (o a la página G1)
   al construir, para que las pruebas los citen.
3. **Texto de `TargetNotInApp`** («El proyecto {id} no está en la app.»): sigue pendiente de fijar en la página G1
   (viene del bloque C).
4. **Hueco del contrato (aditivo, recomiendo cerrarlo):** un proyecto «Ya existe en la app» no trae `summary`, así
   que si la persona elige «Crear con ID nuevo» el detalle solo puede mostrar lo que haría completar; el boceto lo
   dice con una nota. *Alternativa recomendada:* añadir `summary` también a `exists` (cambio aditivo en T205/T209 y
   en el DTO) para mostrar los conteos del proyecto que se crearía.
5. **Done-check de T231** según D7.
6. **Rutas del entregable:** el plan (T228) pedía `progress/pmo-importacion-boceto.html` y capturas en
   `img/pmo-importacion-boceto/`; por indicación de esta tarea van en `img/pmo-importacion-pantallas/` (el HTML
   incluido). Si se aprueba, corregir el done-check de T228 en el plan a estas rutas.

## Revisiones

- 2026-12-06 — Boceto T228 entregado con 35 estados, capturas a tres anchos, axe 0 y recorrido por teclado.
  **Pendiente de aprobación del responsable (G2, T229).**
- 2026-12-06 — **Aprobado por el responsable (G2, T229)** con todas las recomendaciones. Textos nuevos en
  `reasons.ts` (`UI_TEXTS`, `ACTION_LABELS`); la nota de «Crear con ID nuevo» queda en su primera frase porque
  `summary` llega también a «Ya existe en la app».
