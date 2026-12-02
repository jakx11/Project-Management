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
| Tipografía | Máximo 2 familias (títulos y texto) y 3 pesos. Texto base ≥ 16 px, interlineado 1,5–1,65. |
| Color | Cuatro capas: fondo, texto, neutros y acento. Ni negro ni blanco puros como superficie. El acento es una **señal**, no decoración. Nunca rojo/verde como única señal. |
| Modo oscuro | Diseñado aparte, **nunca invertido**. Se verifica el contraste de los dos modos. Sin sombras en oscuro. |
| Contraste | Texto ≥ 4,5:1; texto grande, íconos y anillo de foco ≥ 3:1 (coincide con WCAG 2.2 AA, principio 19). |
| Espaciado | Una escala fija de espacios. Sin valores sueltos donde existe un paso de la escala. |
| Controles | 8 estados en cada control (normal, encima, foco visible, presionado, desactivado, cargando, error, seleccionado). Altura 32–40 px con área de clic ≥ 44 px. |
| Movimiento | Solo desplazamiento y opacidad; 120 / 220 / 420 ms; sin rebote; se detiene con «reducir movimiento». |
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
