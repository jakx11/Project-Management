---
type: reference
title: Principios de diseño — PULSE + Hallmark adaptado
description: Reglas visuales de la app (núcleo PMO y Plantas de Energía): identidad PULSE y conceptos de Hallmark adaptados a una app de escritorio sin internet.
tags: [design, ui, accesibilidad]
timestamp: 2026-12-02T23:30:00Z
topic: design
---

# Principios de diseño — PULSE + Hallmark adaptado

> Decidido en *clarify* de `pmo-proyecto` el 2026-12-02. Vale para toda la app.
> Fuente: [nutlope/hallmark](https://github.com/nutlope/hallmark) (licencia MIT), leído el 2026-12-02:
> README, `skills/hallmark/SKILL.md` v2.0.0 y `references/` `gates.md`, `craft.md`, `dark-mode.md`, `fonts.md`.
> Hallmark es una *skill* para asistentes de código que genera páginas web; aquí solo se toman sus ideas.
> No se instala ni se usa ningún script suyo.

## Identidad (se conserva de PULSE)

- Paleta PULSE: naranja como acento, fondos cálidos, verde / ámbar / rojo para estados.
- **Fondo oscuro por defecto** y botón para pasar a claro. La elección se recuerda por persona.

## Lo que se adopta de Hallmark

| Tema | Regla |
|------|-------|
| Tipografía | Máximo 2 familias y 3 pesos. ~~Texto base ≥ 16 px~~ → **texto 15 px** (interlineado ≈ 1,45) y **14 px solo para datos densos** (tablas, matriz), por *anti-slop-design* (2026-12-02). |
| Color | Cuatro capas: fondo, texto, neutros y acento. Ni negro ni blanco puros como superficie. El acento es una **señal**, no decoración. Nunca rojo/verde como única señal. |
| Modo oscuro | Diseñado aparte, **nunca invertido**. Se verifica el contraste de los dos modos. Sin sombras en oscuro. |
| Contraste | Texto ≥ 4,5:1; texto grande, íconos y anillo de foco ≥ 3:1 (coincide con WCAG 2.2 AA, principio 19). |
| Espaciado | Una escala fija de espacios. Sin valores sueltos donde existe un paso de la escala. |
| Controles | 8 estados en cada control (normal, encima, foco visible, presionado, desactivado, cargando, error, seleccionado). Altura 32–40 px con área de clic ≥ 44 px. |
| Movimiento | Solo color, fondo, desplazamiento, escala y opacidad; 120 / 220 / 420 ms; curva de salida propia, sin rebote; botón presionado a escala 0,97; se detiene con «reducir movimiento». |
| Foco | Siempre visible e inmediato con teclado. |
| Estados | Siempre con texto o ícono además del color (principio 19). |

## Lo que se adapta o se deja fuera

| Regla de Hallmark | Aquí | Porqué |
|-------------------|------|--------|
| Fuentes desde Google Fonts / Fontshare | **Fuentes dentro del instalador**, con licencia libre (OFL o equivalente) | Sin llamadas externas (principio 4). |
| Fotos de Wikimedia | Sin fotos | Sin llamadas externas; no aportan a una herramienta de gestión. |
| Reglas de landing (portada, 6–9 secciones, ≤ 80 palabras por pantalla, tablas de 5 filas) | No aplican | La app tiene tablas largas y densas (RAID, hitos, pruebas). |
| Reglas de redacción en inglés | Se reescriben en español | Principio 9. |
| Prohibir mayúsculas en encabezados y etiquetas | **Se adopta** (decidido con el boceto, 2026-12-02): mayúscula inicial en todo | Las tablas densas leen mejor; visto en el boceto aprobado. |
| Scripts y generación de imágenes (requieren red y clave de API) | No se usan | Principios 4 y 15. |

## Cómo se aprueba

Cada spec con pantallas necesita un **boceto aprobado por el responsable** antes de `plan`. El primero es la
pantalla del proyecto en `pmo-proyecto` (modo oscuro y claro), aprobado el 2026-12-02:
[`bocetos/pmo-proyecto.html`](bocetos/pmo-proyecto.html). El sistema visual que salió de él está en `DESIGN.md`
(raíz del proyecto); los bocetos siguientes lo heredan.

## *anti-slop-design* — regla para todo el frontend (2026-12-02)

> Pedido del responsable: usar la skill `anti-slop-design` (anthropic-skills) en el diseño de las pantallas y en
> todo el frontend. Las reglas clave están copiadas aquí para que valgan aunque quien implemente no tenga la
> skill instalada. Si algo choca, manda este orden: **constitución → `DESIGN.md` → esta página → la skill**.

**Dirección fijada** (paso 1 de la skill):

| | |
|---|---|
| Propósito y usuario | Herramienta de escritorio del equipo PMO (7 personas), uso diario en sesiones largas, en Windows. |
| Tono | Utilitario y denso, cálido (identidad PULSE). |
| Lo memorable | La línea de vida PULSE sobre la matriz de Puntos de Control. |
| Diales | **Varianza 2** · **movimiento 3** · **densidad 7** (de 10). |

**Lo que se suma a las reglas anteriores:**

| Tema | Regla |
|------|-------|
| Escala tipográfica | 6 tamaños: 12 · 14 · 15 · 18 · 22 · 26 px (≈ ×1,2 desde 15). Nada fuera de la escala. |
| Color | Tokens en OKLCH en el código (los hex de `DESIGN.md` son la referencia); neutros teñidos hacia el naranja; el acento solo en 1-2 cosas por pantalla. |
| Estados | Además de los 8 de cada control: **cargando** (esqueleto con la forma final), **vacío** (dice qué hacer), **error** (qué pasó y cómo arreglarlo), **éxito**. |
| Tablas (RAID, hitos, pruebas, beneficios) | Encabezado fijo al desplazar, reglas finas sin cebra, fila con estado «encima», columnas ordenables, texto largo recortado con descripción emergente, números a la derecha con decimales fijos. |
| Movimiento | Explica cambios (entrar, salir, reordenar); nunca decora. Lo que la persona dispara muchas veces al día (atajos de teclado) lleva como mucho un fundido mínimo. |
| Detalles | Títulos con `text-wrap: balance`, párrafos con `pretty`; radios concéntricos; color de selección y barra de desplazamiento con los tokens; ícono de la app y título de ventana definidos. |
| Sombras | Solo en lo que flota (menús, diálogos): dos capas tenues y teñidas. Las tarjetas en reposo no llevan sombra. |
| Textos | Copia real del producto con verbos concretos («Registrar decisión de PC3»), nunca «Enviar» o «Aceptar» sueltos. |

**Revisión antes de entregar cada pantalla** (paso 8 de la skill, obligatoria en `implement`):

1. ¿Hay un solo foco claro y un orden de lectura?
2. ¿Podría ser de cualquier SaaS? Si sí, falta lo propio de PULSE.
3. ¿Pasa la lista de prohibidos (degradados, brillos, vidrio, emoji, tarjetas idénticas con ícono, todo redondeado igual, sombras en todo, datos inventados)?
4. ¿Están todos los estados y sale todo de tokens?
5. ¿Aguanta a 375 px, 768 px y 1440 px, en los dos modos?
6. ¿Cada animación tiene motivo y respeta los tiempos?

**Ya cumplidos por el boceto aprobado:** sin degradados, brillos, vidrio, emoji ni tarjetas idénticas con ícono;
dos familias (Plex Sans + Plex Mono); modo oscuro diseñado aparte; neutros cálidos; acento como señal; datos de
ejemplo marcados. El boceto se ajustó el 2026-12-02 a la escala de 6 tamaños y a los detalles de pulido.

## Enmienda 2026-12-29 · «sala de control» (Resumen y Tablero)

Spec `rediseno-sala-de-control`. **Solo Resumen del proyecto y Tablero del portafolio (y su PDF); ratificada por el
responsable el 2026-12-30.** El detalle de componentes y tokens está en `DESIGN.md` (misma fecha). Principios que
esta enmienda agrega o ajusta para esas dos pantallas:

1. **Una cifra manda.** Cada pantalla tiene una cifra protagonista (la salud) al menos 1,3 veces mayor que las demás.
2. **El estado se lee sin color.** Rombo, triángulo y círculo más el nombre del estado; nunca solo color (también en el
   PDF en blanco y negro).
3. **Mono para leer cifras.** IBM Plex Mono en las cifras de lectura, además de los IDs.
4. **Naranja escaso.** Solo acción principal, foco y punto actual; fuera título naranja, eyebrow en mayúsculas y línea
   naranja de cabecera.
5. **La matriz late.** El pulso muestra hasta dónde llegó el proyecto y cómo va su tramo actual; con movimiento
   reducido queda quieto.
6. **Marca sin placa blanca.** El logo se adapta al tema oscuro (provisional hasta tener el archivo oficial).
