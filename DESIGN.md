---
name: PULSE · PMO
description: Una herramienta de escritorio donde cada pantalla responde primero qué le falta al proyecto para pasar su próximo Punto de Control.
colors:
  dark:
    ground: "#1b1815"
    surface: "#221e1a"
    raised: "#2b2621"
    border: "#3a3327"
    rule: "#2f2a22"
    control: "#554b3c"
    ink: "#f2ece1"
    muted: "#b3a994"
    faint: "#a39a86"
    accent: "#ff9a33"
    accent-text: "#ffb066"
    accent-soft: "#3a2a14"
    good: { ink: "#5fcf98", bg: "#1c2b21" }
    warn: { ink: "#eab155", bg: "#33281a" }
    crit: { ink: "#f07a70", bg: "#3a221f" }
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
    good: { ink: "#1f6b43", bg: "#e3f3e8" }
    warn: { ink: "#8a5207", bg: "#fbefd9" }
    crit: { ink: "#9c2a22", bg: "#fbe3e0" }
typography:
  text: { fontFamily: "IBM Plex Sans", fontSize: "15px", lineHeight: "22px", weights: [400, 500, 600] }
  data: { fontSize: "14px", lineHeight: "20px", use: "tablas y matriz densas" }
  ids: { fontFamily: "IBM Plex Mono", use: "solo IDs (P-014, PC3)" }
  figures: "IBM Plex Sans con font-variant-numeric: tabular-nums"
  scale: [12, 14, 15, 18, 22, 26]
rounded: { card: "8px", control: "6px", chip: "4px" }
spacing: { scale: [4, 8, 12, 16, 20, 24, 32], gutter: "16px", canvas: "24px 32px", cardPad: "20px" }
controls: { height: "34px", hitArea: ">= 44px" }
motion: { fast: "120ms", mid: "220ms", large: "420ms", easing: "cubic-bezier(.2, .8, .2, 1)", press: "scale(.97)", properties: [opacity, transform, color, background], reducedMotion: "off" }
dials: { variance: 2, motion: 3, density: 7 }
rules: ["DESIGN.md", "02-DOCS/wiki/design/principios-de-diseno.md", "anthropic-skills:anti-slop-design"]
direction: { id: "data-terminal", seed: 427948842, keep: [palette, type] }
---

# DESIGN.md — PULSE · PMO

Fuente: el boceto aprobado `02-DOCS/wiki/design/bocetos/pmo-proyecto.html` (2026-12-02) y los
[principios de diseño](02-DOCS/wiki/design/principios-de-diseno.md). Los valores salen del CSS del boceto y de
las mediciones del inspector, no de memoria. Toda pantalla nueva lee este archivo; solo se reescribe si se
reemplaza el sistema.

## Overview

- **Modo:** Operate (pantallas de trabajo, sesiones largas).
- **Estilo:** `data-terminal` con la paleta y la tipografía PULSE. Toda selección (pestaña, navegación, fila
  decisiva) se marca con **una línea naranja de 1 px, ancha como su etiqueta**. Los números llevan su signo y
  su unidad en texto, no en color.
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
  tres niveles (ink, muted, faint), todos ≥ 4,5:1 sobre su superficie.
- **Acento naranja ≤ 3 % de los píxeles:** líneas de selección, la estación de la fase actual, enlaces. Nunca
  como relleno de botones o fondos.
- **Botón principal:** relleno de ink (crema en oscuro, casi negro en claro), uno por pantalla. El inspector
  avisa «palette-cream» por el crema de PULSE: se mantiene a propósito por marca.
- **Estados:** píldora de tinte pálido + texto del mismo tono + ícono SVG (✓, !, ✕, ○). Nunca solo color.
  Lo que no aplica o no tiene dato es una raya gris «—».

## Typography

- Dos familias: IBM Plex Sans para todo, IBM Plex Mono solo para IDs. Las cifras van en Plex Sans con
  dígitos tabulares y alineadas a la derecha. Las fuentes van **dentro del instalador** (licencia OFL).
- Escala de 6 tamaños (≈ ×1,2 desde 15): 12 (meta, píldoras) · 14 (datos densos: matriz, tablas, migas,
  enlaces) · 15 (texto) · 18 (título de panel; h1 en teléfono) · 22 (h1) · 26 (cifra principal del panel).
  Pesos: 400, 500, 600. Títulos con `text-wrap: balance`, párrafos con `pretty`.
- Mayúscula inicial en todo; sin mayúsculas sostenidas ni espaciado ancho.

## Layout

- Escritorio (> 1100 px): barra lateral con etiquetas de 224 px + lienzo con 24/32 px de margen.
  A 1440: 1440 − 225 − 64 = 1151 px de lienzo; la fila inferior es 3 × 373 + 2 × 16 = 1151.
- Pantalla del proyecto: migas + título (ID en mono) + hallazgo → pestañas → matriz de PC a lo ancho →
  fila de 3 paneles (Nivel de gobierno, Salud, Datos generales) que terminan al mismo borde.
- Tableta (≤ 1100 px): la barra lateral pasa a una barra superior de 48 px con «Menú»; la matriz pasa a
  bloques por fase, 2 por fila.
- Teléfono (≤ 760 px): bloques por fase de 1 en 1; paneles apilados; pestañas en dos filas.

## Imagery

Sin fotos ni ilustraciones. Solo la marca (pulso en un cuadrado redondeado, en naranja) e íconos de línea de
16 px en gris.

## Motion

Solo color, fondo, opacidad y escala, en 120 ms (encima, presionado) y 220 ms; hasta 420 ms para paneles que
entran. Curva `cubic-bezier(.2, .8, .2, 1)`. Botón presionado a `scale(.97)`. Nada entra con animación al
abrir la pantalla. Con «reducir movimiento» se apaga todo.

## Components

- **Botón:** 34 px de alto, radio 6, área de clic ≥ 44 px. Estados: normal, encima, presionado, foco (anillo
  de 2 px), desactivado (borde punteado y texto legible), principal, fantasma.
- **Pestañas:** texto gris; la activa en ink con línea naranja de 1 px.
- **Panel:** superficie + borde de 1 px, radio 8, sin sombra. Encabezado: título 18/600 a la izquierda,
  metadato gris a la derecha. Acción de pie («Ver RAID») fijada abajo.
- **Matriz de PC:** columna de etiquetas de 168 px + 7 columnas iguales; filas separadas por reglas de 1 px;
  la columna del próximo PC con fondo `raised`.
- **Tablas de captura (RAID, hitos, pruebas, beneficios):** encabezado fijo, reglas finas, fila «encima»,
  orden por columna, recorte con descripción emergente, números a la derecha.
- **Estados de bloque:** cargando (esqueleto con la forma final), vacío (qué hacer), error (qué pasó y cómo
  arreglarlo, con «Reintentar»), éxito.
- **Selección y barras de desplazamiento:** selección en `accent-soft`; barra en `control` sobre `ground`.
- **Estado de publicación:** píldora «Publicado» + hora, o «Pendiente de publicar · se publica al volver».
- **Campos (T020):** etiqueta arriba (14/500), control de 34 px; en claro el campo es blanco, en oscuro `ground`.
  Error bajo el campo en rojo con ✕ y la regla en palabras; nada se guarda si hay un error.
- **Calificación 1-5:** cinco botones juntos (`radiogroup`); el elegido lleva el fondo `active`, texto en ink y
  borde fino, nunca el relleno del botón principal. Sin calificar: borde punteado.
- **Resultado en vivo:** junto a cada captura, lo que produce (nivel y puntaje, P × I y escalamiento, avance).
- **Guardado:** cada campo se guarda solo como borrador («Borrador guardado 14:41 · 2 cambios sin guardar»); un
  botón «Guardar …» por vista, al pie, valida, recalcula y publica.
- **Diálogo:** lo único con sombra (dos capas tenues); título 18/600, foco en el primer campo, Escape cierra.
- **Tablas en teléfono:** filas de dos líneas (ID + nombre + estado; el resto en 12 px gris con su etiqueta).
- **Bocetos de referencia:** `02-DOCS/wiki/design/bocetos/` (estilos comunes en `_pulse.css`).

## Do's and Don'ts

- Sí: la cifra o el estado que responde la pregunta es lo más grande del panel.
- Sí: cada cifra con su unidad en gris (USD, %, meses) y su origen cuando es calculada («40,0 % − 31,0 % = 9,0
  puntos»).
- No: degradados, brillos, sombras en tarjetas, íconos en círculos de color, emoji, mayúsculas sostenidas,
  rojo/verde como única señal, recursos de internet.
- Avisos del linter que se aceptan: `mono` (solo IDs) y `shadow` (son líneas de selección de 1 px hechas con
  `box-shadow: inset`, no sombras).
