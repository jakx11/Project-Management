---
name: PULSE · PMO
description: Una herramienta de escritorio donde cada pantalla responde primero qué le falta al proyecto para pasar su próximo Punto de Control.
colors:
  dark:
    ground: "#1a1714"
    surface: "#242019"
    raised: "#2d281f"
    border: "#3a3327"
    rule: "#2f291f"
    control: "#554b3c"
    ink: "#f2ece1"
    muted: "#b5ab97"
    faint: "#a39a86"
    accent: "#ff9a33"
    accent-text: "#ffa84d"
    accent-soft: "#3d2a10"
    on-accent: "#1b1815"
    good: "#5ad1a0"
    warn: "#eab155"
    crit: "#f79288"
    sidebar: { bg: "#211d19", line: "#3a3327", active-bg: "#3d2a10", mark: "#ff9a33" }
  light:
    ground: "#f6f3ee"
    surface: "#ffffff"
    raised: "#faf8f4"
    border: "#e6e0d6"
    rule: "#efeae2"
    control: "#cfc6b6"
    ink: "#211d17"
    muted: "#5f574a"
    faint: "#6b6253"
    accent: "#ff8800"
    accent-text: "#a84600"
    accent-soft: "#ffebd1"
    on-accent: "#211d17"
    good: "#1b6b46"
    warn: "#8a5207"
    crit: "#a8281f"
    sidebar: { bg: "#ece5d8", line: "#d9d0bf", active-bg: "#ffd9a8", mark: "#ff8800" }
typography:
  display: { fontFamily: "Archivo", weights: [600, 700], use: "títulos (h1, h2) y cifras de KPI" }
  text: { fontFamily: "IBM Plex Sans", fontSize: "15px", lineHeight: "22px", weights: [400, 500, 600, 700] }
  data: { fontSize: "14px", lineHeight: "20px", use: "tablas y matriz densas" }
  ids: { fontFamily: "IBM Plex Mono", use: "solo IDs (P-014, PC3)" }
  figures: "Archivo en cifras de KPI (34 px); IBM Plex Sans con dígitos tabulares en tablas"
  scale: [12, 14, 15, 18, 22, 26, 30, 34]
rounded: { card: "14px", control: "10px", nav: "12px", pill: "999px" }
spacing: { scale: [4, 8, 12, 16, 20, 24, 32], gutter: "16px", canvas: "24px 32px", cardPad: "20px" }
controls: { height: "40px", small: "34px" }
motion: { fast: "120ms", mid: "220ms", sidebar: "200ms", large: "420ms", easing: "cubic-bezier(.2, .8, .2, 1)", press: "scale(.97)", properties: [opacity, transform, color, background], reducedMotion: "off" }
dials: { variance: 3, motion: 3, density: 7 }
rules: ["DESIGN.md", "02-DOCS/wiki/design/principios-de-diseno.md", "anthropic-skills:anti-slop-design"]
direction: { id: "data-terminal", seed: 427948842, keep: [palette, type] }
---

# DESIGN.md — PULSE · PMO

Fuente: el boceto aprobado `02-DOCS/wiki/design/bocetos/pmo-proyecto.html` (2026-12-02), el **look and feel de CMI**
(`02-DOCS/wiki/design/bocetos/look-and-feel-cmi.html`, aprobado 2026-12-05, que reemplaza los colores, radios,
barra lateral y cabecera del primero) y los
[principios de diseño](02-DOCS/wiki/design/principios-de-diseno.md). Los valores salen del CSS del boceto y de
las mediciones del inspector, no de memoria. Toda pantalla nueva lee este archivo; solo se reescribe si se
reemplaza el sistema.

## Overview

- **Modo:** Operate (pantallas de trabajo, sesiones largas).
- **Estilo:** look and feel de CMI sobre la base `data-terminal`: naranja protagonista, radios generosos, cifras
  grandes en color de estado. Los números llevan su signo y su unidad en texto, no solo en color.
- **Elemento propio:** la **línea de vida PULSE**. Las 7 fases son estaciones sobre las 7 columnas de PC1 a
  PC7. Las fases cerradas llevan un punto lleno con ✓ dibujado; la fase actual lleva un anillo naranja y
  «Fase actual»; las futuras llevan un punto hueco.
- **Diales (anti-slop-design):** varianza 2, movimiento 3, densidad 7. Tono utilitario y denso, cálido. Toda
  pantalla del frontend pasa la revisión de 6 preguntas de `principios-de-diseno.md` antes de entregarse.
- **Pregunta de la pantalla del proyecto:** «¿Qué le falta para pasar su próximo Punto de Control?». La
  responde la frase bajo el título («Próximo: PC3 … Falta …») y el botón principal («Registrar decisión de PC3»).

## Colors

- Oscuro por defecto; el claro está **diseñado aparte**, no invertido. La elección se recuerda por persona.
- Capas: fondo cálido → superficie un paso más clara (oscuro) o blanca (claro) → bordes de 1 px → texto en
  tres niveles (ink, muted, faint). Valores oficiales: los de la cabecera YAML, tomados del CSS del boceto.
- **Contraste medido con script (WCAG, texto ≥ 4,5:1):** ink 15,2 / 13,8 (oscuro, sobre ground / surface) y
  15,1 / 16,8 (claro); muted ≥ 6,4 en ambos; faint ≥ 5,2 oscuro y ≥ 5,4 claro; accent-text ≥ 7,6 oscuro y ≥ 4,9
  claro (sobre ground, surface, raised y active); on-accent sobre accent 8,35 oscuro y 7,0 claro; píldoras de estado
  ≥ 4,5 sobre surface y ground (la de la barra lateral lleva fondo sólido porque sobre su fondo tonal en claro
  llegaba a 4,05-4,30; la píldora naranja lleva `accent-soft` por la misma razón). Todo token nuevo se mide igual.
- **Píldoras con tinte opaco (2026-12-10):** el tinte de la píldora se mezcla sobre `surface`, no sobre lo que haya
  debajo, para que una fila alterna, elegida o con el ratón encima no le baje el contraste (con tinte transparente
  quedaban en 4,34-4,49:1). `crit` oscuro sube de `#f58a80` a `#f79288` por la misma razón. Lo vigilan
  `src/renderer/contraste.test.ts` (tokens, ambos temas) y `e2e/contraste.ts` (axe en Electron: Cronograma, Tablero
  y Proyecto).
- **Naranja protagonista.** Se permite como **relleno** en: botón primario, chip activo, ítem activo de la barra
  (`sb-act-bg`) y borde superior de 3 px de las KPI; como línea en: pestaña activa (3 px), línea bajo la cabecera
  (3 px), marca de la barra; como texto: `accent-text` (enlaces, parte naranja del título, eyebrow). Texto sobre
  relleno naranja: `on-accent`. Se acepta que `#ff8800` en claro tenga 2,2:1 contra el fondo como forma sin texto
  (decisión de la persona responsable, 2026-12-05): el estado nunca depende de él, siempre va también texto y glifo.
- **Botón primario:** relleno `accent` con texto `on-accent`. Uno por pantalla. Peligro: solo borde y texto `crit`.
  Desactivado: borde punteado y texto `muted`.
- **Estados:** píldora (pastilla completa) con tinte del color de estado al 17 %, borde al 38 %, texto del mismo
  tono + **glifo + texto siempre**. Nunca solo color. Lo que no aplica es una raya gris «—».
- Bordes de campos: se mantiene `control` (el boceto usa `border`, más tenue); aun así queda por debajo de 3:1
  como forma (pregunta abierta en decisions.md).

## Typography

- Tres familias, todas dentro del instalador y con licencia **SIL Open Font License 1.1 (OFL)**:
  **Archivo** (`@fontsource/archivo` 5.3.0, OFL-1.1, © The Archivo Project Authors) para títulos (h1, h2) y cifras
  de KPI, pesos 600 y 700, como los dashboards originales de CMI; **IBM Plex Sans** (OFL) para el cuerpo, pesos
  400-700; **IBM Plex Mono** (OFL) solo para IDs y contadores. Subconjunto latino (acentos y ñ). El texto de la
  licencia está en `node_modules/@fontsource/archivo/LICENSE`.
- Escala (≈ ×1,2 desde 15): 12 (meta, píldoras) · 14 (datos densos, ítems de la barra) · 15 (texto) · 18 (título de
  panel) · 22 (h1 de pantallas aún sin cabecera nueva) · 26 (cifra de texto) · 30 (h1 de la cabecera) · 34 (cifra de
  KPI). Eyebrow y etiquetas de campo: 11 px en mayúsculas con espaciado ancho, solo ahí.
- Cifras de KPI en Archivo 34 px (30 px en teléfono), en el color de su estado, con unidad en gris. Las tablas
  usan Plex Sans con dígitos tabulares alineados a la derecha.
- Títulos con `text-wrap: balance`, párrafos con `pretty`.

## Layout

- Escritorio (> 1100 px): barra lateral tonal de 236 px + lienzo con 24/32 px de margen. La barra se puede
  esconder (ver Components): el lienzo ocupa todo el ancho.
- Pantalla del proyecto: migas + título (ID en mono) + hallazgo → pestañas → matriz de PC a lo ancho →
  fila de 3 paneles (Nivel de gobierno, Salud, Datos generales) que terminan al mismo borde.
- Tableta (≤ 1100 px): la barra lateral pasa a barra superior con «Menú» (la navegación se despliega en la misma
  barra); el botón de panel no aplica y el estado «escondida» se ignora; la matriz pasa a bloques por fase, 2 por fila.
- Teléfono (≤ 760 px): bloques por fase de 1 en 1; paneles apilados; pestañas en dos filas.

## Imagery

Sin fotos ni ilustraciones. Solo el **logo SomosCMI sobre placa blanca**, únicamente en la cabecera de cada pantalla
(no en la barra lateral), la marca de la barra (un punto naranja) e íconos de línea.

## Motion

Solo color, fondo, opacidad y escala, en 120 ms (encima, presionado) y 220 ms; la barra lateral se esconde en 200 ms (ancho de columna); hasta 420 ms para paneles que
entran. Curva `cubic-bezier(.2, .8, .2, 1)`. Botón presionado a `scale(.97)`. Nada entra con animación al
abrir la pantalla. Con «reducir movimiento» se apaga todo.

## Components

- **Botón:** 40 px de alto (34 px el pequeño), radio 10, borde `border`, hover con borde naranja, foco con anillo de
  2 px en `accent-text`. Principal: relleno naranja. Fantasma: sin fondo.
- **Cabecera de pantalla (`PageHeader`):** eyebrow en pastilla `accent-soft` con texto `accent-text` (11 px, mayúsculas),
  título en Archivo 30/700 con una parte en `accent-text` (el ID, si lo hay, en mono y gris antes del título), fila de
  datos bajo el título (píldoras, gerente, fecha de corte), **línea naranja de 3 px** debajo. A la derecha: botón de
  tema y logo SomosCMI sobre placa blanca. Es el único h1 y la usa toda pantalla del Shell (también primera vez, Parámetros, Recuperar y sus estados de carga y
  error); ya no existe la barra mínima del Shell.
- **Barra lateral (variante A, tonal):** la columna ocupa todo el alto de la página y su contenido se queda fijo (sticky,
  100vh) aunque la página haga scroll; fondo `sidebar-bg`, ítem activo con relleno `sb-act-bg`, texto en negrita y
  una marca naranja de 4 px en el borde izquierdo; títulos de grupo (Trabajo, Ajustes) en 11 px mayúsculas; abajo,
  estado de la carpeta del equipo y quién es la persona (avatar naranja).
- **Botón de panel:** ícono estándar de panel lateral (rectángulo con franja izquierda que se rellena cuando la barra
  se ve). Dos botones comparten `aria-controls` hacia la barra: uno arriba de la barra y otro en la cabecera, solo
  visible con la barra escondida. `aria-expanded`; nombres «Esconder barra lateral» / «Mostrar barra lateral». La
  barra escondida lleva `inert` y `visibility: hidden` (tras los 200 ms): teclado y lector no entran. Al conmutar, el
  foco pasa al otro botón. Sin atajo de teclado. **El estado se recuerda por persona** (preferencia `sidebarCollapsed`,
  operación `setup.setSidebar`, igual que el tema). Respeta `prefers-reduced-motion`.
- **Pestañas:** texto gris en 600; la activa en `accent-text`, 700, con línea naranja de 3 px.
- **Chips de filtro:** pastilla completa de 36 px; el activo se rellena de naranja con borde `accent-text`.
- **KPI:** tarjeta con borde superior naranja de 3 px, etiqueta 11 px mayúsculas, cifra en Archivo 34 px en color de estado
  con glifo (✓ ▲ ✕) y nota en texto; 5 por fila, 2 por fila en teléfono. En la pantalla del proyecto: salud, PC aprobados,
  hitos vencidos, riesgos altos y avance de beneficios (promedio de los medidos; sin umbral de color: aún no definido).
- **Panel:** superficie + borde de 1 px, radio 14, sin sombra. Encabezado: título 18 en Archivo a la izquierda,
  metadato gris a la derecha. Acción de pie («Ver RAID») fijada abajo.
- **Matriz de PC:** columna de etiquetas de 168 px + 7 columnas iguales; filas separadas por reglas de 1 px;
  la columna del próximo PC con fondo `raised`.
- **Tablas de captura (RAID, hitos, pruebas, beneficios):** marco de radio 12 con alto máximo y desplazamiento propio
  (en teléfono, filas apiladas sin tope), encabezado fijo de 11 px en mayúsculas sobre `raised` con línea naranja de
  2 px, filas con cebra tenue y fila «encima» en `accent-soft`,
  orden por columna, recorte con descripción emergente, números a la derecha.
- **Estados de bloque:** cargando (esqueleto con la forma final), vacío (qué hacer), error (qué pasó y cómo
  arreglarlo, con «Reintentar»), éxito.
- **Selección y barras de desplazamiento:** selección en `accent-soft`; barra en `control` sobre `ground`.
- **Estado de publicación:** píldora «Publicado» + hora, o «Pendiente de publicar · se publica al volver».
- **Campos (T020):** etiqueta arriba (11 px, mayúsculas, gris), control de 40 px (34 px dentro de celdas de tabla); en claro el campo es blanco, en oscuro `ground`.
  Error bajo el campo en rojo con ✕ y la regla en palabras; nada se guarda si hay un error.
- **Calificación 1-5:** cinco botones sueltos de 44 × 40 en UNA fila (`radiogroup`, también a 375 px); el elegido lleva
  relleno naranja con texto `on-accent`, como el chip activo. Sin calificar: borde punteado.
- **Resultado en vivo:** junto a cada captura, lo que produce (nivel y puntaje, P × I y escalamiento, avance).
- **Guardado:** cada campo se guarda solo como borrador («Borrador guardado 14:41 · 2 cambios sin guardar»); un
  botón «Guardar …» por vista, al pie, valida, recalcula y publica.
- **Diálogo:** lo único con sombra (dos capas tenues); título 18/600, foco en el primer campo, Escape cierra.
- **Tablas en teléfono:** filas de dos líneas (ID + nombre + estado; el resto en 12 px gris con su etiqueta).
- **Bocetos de referencia:** `02-DOCS/wiki/design/bocetos/` (estilos comunes en `_pulse.css`).

## Do's and Don'ts

- Sí: la cifra o el estado que responde la pregunta es lo más grande del panel.
- Sí: todo estado con glifo y texto; el naranja de relleno solo donde Colors lo permite.
- Sí: cada cifra con su unidad en gris (USD, %, meses) y su origen cuando es calculada («40,0 % − 31,0 % = 9,0
  puntos»).
- No: degradados, brillos, sombras en tarjetas, íconos en círculos de color, emoji, mayúsculas sostenidas fuera de
  eyebrow y etiquetas, rojo/verde como única señal, recursos de internet, logo de CMI en la barra lateral.
- Avisos del linter que se aceptan: `mono` (solo IDs) y `shadow` (son líneas de selección de 1 px hechas con
  `box-shadow: inset`, no sombras).

## Enmienda 2026-12-29 · «sala de control» (Resumen y Tablero)

Spec `rediseno-sala-de-control` (boceto aprobado B+C). Aplica **solo al Resumen del proyecto y al Tablero del
portafolio (y su PDF)**; el resto de pantallas conserva las reglas de arriba hasta decisión aparte. **Ratificada por el
responsable (2026-12-30).** Donde choca con lo anterior, manda esta enmienda en esas dos pantallas:

- **Cabecera (`ControlHeader`):** sin eyebrow, título entero en color de texto (ID en mono), línea fina `rule` debajo,
  logo y botón de tema a la derecha. Reemplaza, en esas dos pantallas, la parte naranja del título y la línea naranja
  de 3 px. `PageHeader` sigue igual para las demás.
- **Franja de instrumentos (`InstrumentStrip`):** una sola tarjeta con celdas separadas por líneas finas, no una fila de
  tarjetas con borde naranja. La celda protagonista es la salud (`StateMark` en Archivo 34 px, `--fs-hero`); las
  lecturas van en IBM Plex Mono 26 px (`--fs-cell`): la protagonista es ≥ 1,3× mayor. «—» con nota cuando no hay valor.
- **`StateMark`:** el estado se dice con **forma + texto**: rombo = Crítico, triángulo = Atención, círculo =
  Saludable. El glifo es decorativo; el texto es el nombre accesible. Reemplaza a `HealthPill` en estas pantallas.
- **Pulso (`PulseTrack`):** en la matriz de Puntos de Control, trazo de 3 px: tramo aprobado en gris tranquilo
  (`--pulse-calm`), tramo vivo con el color de la salud y latido de amplitud según la salud, tramo futuro punteado
  (`--pulse-ahead`). Con «reducir movimiento» no se anima. Bajo 1100 px la matriz es lista vertical por fase y el pulso
  se oculta. Reemplaza la «línea de vida» de 1 px.
- **Tipografía:** IBM Plex Mono también para **cifras de lectura** (franja, diferencias, fechas de la matriz), no solo
  IDs. Se extiende la regla «Plex Mono solo para IDs y contadores».
- **Naranja:** solo en la acción principal, el foco y el punto actual (anillo de la fase actual y marca del recorrido);
  ya no en título, línea de cabecera ni borde de las cifras.
- **Logo:** sin placa blanca. La placa es del color de superficie (`--logo-plate`) con borde fino (`--logo-line`); en
  oscuro el PNG se invierte con `filter` (**provisional**: falta el archivo oficial para fondo oscuro).
- **Tablero:** columnas «Diferencia» (ejecutado − avance, en puntos) y «Recorrido» (7 marcas); filtros como franja
  compacta sin tarjeta. **PDF:** mismo aspecto (encabezado con línea fina, franja en una fila, recorrido estático), A4
  horizontal y tema claro; la salud se distingue por forma y texto también en blanco y negro.
- **Excel:** no cambia (conserva el formato PULSE original).
