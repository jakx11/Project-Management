---
type: progress
title: Boceto — Transferencia y cierre del proyecto (para aprobar antes de `plan`)
description: Boceto HTML estático de la pestaña «Transferencia y cierre» (Resumen con dos veredictos, Entrega, Paquete, Pendientes, Contratos, Cierre y firmas, las dos actas en vista de impresión, aviso en el proyecto y Tablero), con capturas, decisiones de diseño, cobertura CT-01 a CT-29 y textos nuevos a aprobar.
tags: [sdd, progress, pmo, transferencia, cierre, boceto]
timestamp: 2026-12-11T18:00:00Z
topic: sdd
slug: pmo-transferencia-cierre
status: approved
---

# Boceto — Transferencia y cierre del proyecto

**Aprobado por el responsable el 2026-12-11.** Cierra la pregunta abierta que bloqueaba `plan` en la
[spec](../specs/pmo-transferencia-cierre.md). Modelo: [pmo-cronograma-boceto.md](pmo-cronograma-boceto.md).

## 1. Qué hay y cómo abrirlo

- **Boceto:** [img/pmo-transferencia-cierre-pantallas/pmo-transferencia-cierre-boceto.html](img/pmo-transferencia-cierre-pantallas/pmo-transferencia-cierre-boceto.html).
  Se abre con doble clic y funciona sin internet (`grep http` no encuentra nada).
  - Arriba, el recuadro **«Solo boceto»**: selector de los **52 estados**, «Anterior»/«Siguiente», línea «Cubre:» con los CT y las decisiones de cada estado, selector de ancho (1440 / 768 / 375) y casilla **«Marcar textos nuevos»**.
  - Cada estado tiene dirección propia: `...boceto.html#02-resumen-no`. «Fondo claro» cambia el tema (oscuro por defecto).
  - Los diálogos atrapan el foco; Escape los cierra; en las confirmaciones el foco inicial va a «Cancelar».
- **Lenguaje visual:** el CSS de la app va copiado tal cual (`pulse.css` actual, `screens.css`, `capture.css`, `import.css`, `PortfolioTab.css` y los del Tablero). Lo nuevo usa el prefijo `tc-` y solo tokens de DESIGN.md.
- **Datos de ejemplo (ficticios):** P-021 «Migración del sistema de monitoreo Planta Aurora», corte 2027-03-01 (el de CT-07). Plantilla real del libro 27: 44 puntos, 7 grupos, 28 críticos, 10 contratos, 6 firmas. Las cifras salen de aplicar las reglas de la spec.
- **Capturas** (Chrome, página completa) en [img/pmo-transferencia-cierre-pantallas/](img/pmo-transferencia-cierre-pantallas/): los 52 estados a 1440 (`<estado>-1440.png`), 14 estados principales a 375 y 4 en claro a 1440 (`-claro`).

## 2. Comprobaciones hechas

| Comprobación | Resultado |
|---|---|
| Errores de consola, 52 estados a 1440/768/375 | 0 |
| Desborde horizontal, 52 estados a 1440/768/375 | 0 (a 375 el estado «cargando» desbordó una vez y se corrigió) |
| axe-core (wcag2a/aa, 21aa, 22aa), 52 estados a 1440, 768 y 375 | 0 violaciones tras corregir tablas desplazables sin foco, un esqueleto y un contraste |
| Recursos de red | ninguno |

**No se hizo:** prueba con lector de pantalla real; recorrido completo con teclado de cada estado (solo diálogos); revisión del tema claro de todos los estados (solo 4 capturas en claro, revisadas con axe en oscuro).
**Hallazgo:** `contraste.test.ts` y la app usan `--crit: #f79288`; el boceto del cronograma tenía el valor viejo. Este boceto ya copia el `pulse.css` actual.

## 3. Estados

| Estado | Bloque | Qué muestra | Cubre |
|---|---|---|---|
| 01-recien-abierta | A · Resumen | Pestaña recién abierta: plantilla PULSE, 44 puntos, 0 % | CT-01 (44 puntos, 28 críticos, 7 grupos, 10 contratos, 6 firmas, 1 fase, avance 0 %), CT-09 («Modalidad por definir») · D1, D2, D3 |
| 02-resumen-no | A · Resumen | Resumen con «NO todavía»: 6 indicadores, avance por grupo y por fase | CT-02 (40 activos, 50 %), CT-07 (por vencer 2, vencidos 1), CT-08 (entregados 2, sin monitoreo 1), CT-09 («Entrega parcial») · D3, D12 |
| 03-resumen-un-critico | A · Resumen | Resumen con un solo crítico pendiente | CT-03 · «NO todavía · puntos críticos sin cumplir: 1 · pendientes de severidad Alta abiertos: 0» |
| 04-resumen-si-con-pendientes | A · Resumen | Resumen con «SÍ: se puede firmar (con pendientes registrados)» | CT-04 · D3 |
| 05-resumen-no-alta | A · Resumen | Críticos cumplidos pero con un pendiente Alta abierto | CT-05 · «NO todavía» con «pendientes de severidad Alta abiertos: 1» |
| 06-resumen-sin-criticos | A · Resumen | Todos los críticos en N/A: no hay puntos críticos activos | CT-06 · el motivo lo dice |
| 07-entrega-definitiva | B · Entrega | Datos de la entrega, modalidad Definitiva: una sola fila «Proyecto completo» | CT-16 (datos del proyecto en solo lectura), CT-09 («Entrega definitiva (one-shot)») · D5 |
| 08-entrega-parcial | B · Entrega | Modalidad Parcial con tres fases | CT-09 («Entrega parcial»), CT-16 · D5 |
| 09-fase-editor | B · Entrega | Editor de fase o módulo | Spec punto 2 (alcance, fechas, estado, actas, aceptación) · D4 |
| 10-paquete | C · Paquete | Paquete completo con filtros, estados y críticos | CT-26 (cumplido, N/A y crítico con texto o glifo), CT-02 · D4 |
| 11-paquete-filtro | C · Paquete | Filtro «Solo críticos» + estado Pendiente | Spec punto 3 (filtrar por texto, grupo, estado y solo críticos) |
| 12-paquete-sin-resultados | C · Paquete | Ningún punto cumple los filtros | Estado vacío del bloque |
| 13-punto-editor | C · Paquete | Editor de punto: T-08 | Spec punto 3 (responsable, fase, fecha, evidencia, notas, carpeta sugerida) · D4 |
| 14-punto-agregar | C · Paquete | Agregar punto: ID T-45 tras quitar T-44 | CT-15 · Crítico = No por defecto |
| 15-grupos | C · Paquete | Grupos de la verificación: renombrar, agregar y quitar | Spec punto 3 (agregar o quitar grupos), suposición validada (grupos editables) · D13 |
| 16-pendientes | D · Pendientes | Pendientes (punch list) con severidad y estado | Spec punto 4 · «Severidad Alta = bloquea la firma del acta» |
| 17-pendiente-editor | D · Pendientes | Editor de pendiente: al cerrar sin fecha se pone la de hoy | CT-13 (cierre sin fecha → 2027-03-01) |
| 18-pendientes-vacio | D · Pendientes | Sin pendientes todavía | Estado vacío del bloque (cómo empezar) |
| 19-contratos | E · Contratos y servicios | Contratos con pastillas: vencido, vence en N d, sin monitoreo | CT-07 (con hoy 2027-03-01), CT-08, CT-26 · D12 |
| 20-contrato-monitoreo | E · Contratos y servicios | Servicio con monitoreo: «Sí» copia la fecha de entrega | CT-14 (alta = 2027-02-10) |
| 21-contrato-errores | E · Contratos y servicios | Contrato con fecha inválida y fin antes del inicio | CT-29 (no se acepta y el mensaje lo explica) |
| 22-cierre | F · Cierre y firmas | Indicadores: cumplimiento calculado (91 %) y variación +5,0 % | CT-10 (+5,0 %), CT-17 (91 %, no editable) · D6 |
| 23-cierre-adelanto | F · Cierre y firmas | Cumplimiento 105 % (terminó antes) | CT-17 (desviación −10 d → 105 %) · D6 |
| 24-cierre-manual-error | F · Cierre y firmas | Sin línea base: se captura a mano, de 0 a 100 (con error) | CT-17 (sin cronograma o sin línea base, a mano) · D6 |
| 25-cierre-sin-presupuesto | F · Cierre y firmas | Sin presupuesto aprobado: la variación queda vacía | CT-10 (presupuesto 0 o vacío) |
| 26-firmas-lecciones | F · Cierre y firmas | Seis firmas y lecciones aprendidas | Spec punto 6 · D7 (las firmas son registro) |
| 27-final-no | G · Aceptación Final | Acta final «NO todavía»: actas de transferencia sin firmar | CT-11 («actas de transferencia sin firmar: 1») · D3 |
| 28-final-si | G · Aceptación Final | Acta final «SÍ (con observaciones menores registradas)» | CT-12 · D3 |
| 29-final-sin-criticos | G · Aceptación Final | Acta final sin críticos activos tras quitar el punto T-36 | CT-12b («NO todavía» y dice que no hay puntos críticos activos) |
| 30-acta-transferencia | H · Actas (PDF) | Acta de Transferencia a Operaciones (A4 horizontal, 3 hojas) | CT-23 (secciones de «Imprimir las actas») · D10 |
| 31-acta-transferencia-no | H · Actas (PDF) | Acta de Transferencia con veredicto «NO todavía» | CT-23 (se imprime aunque diga «NO todavía») |
| 32-acta-final | H · Actas (PDF) | Acta de Aceptación Final (A4 vertical, 2 hojas) | CT-23 · D10 (firmas en blanco, periodo de garantía a mano) |
| 33-acta-final-no | H · Actas (PDF) | Acta de Aceptación Final con veredicto «NO todavía» | CT-23 · críticos sin cumplir y observaciones abiertas visibles |
| 34-pdf-preparando | H · Actas (PDF) | Preparando el PDF (el botón sigue enfocable) | Estado de carga · aria-disabled |
| 35-pdf-error | H · Actas (PDF) | No se pudo guardar el PDF (destino abierto en otro programa) | Estado de error · mensaje existente de la app |
| 36-aviso-cabecera | I · Proyecto y Tablero | Aviso en el encabezado: acta final lista y proyecto no «Cerrado» | CT-21 (aviso con texto; el estado y el PC6 no cambian) · D9 |
| 37-otra-pestana | I · Proyecto y Tablero | Encabezado con veredicto y críticos pendientes, en otra pestaña | Spec «Regreso al proyecto» (veredicto del Acta de Transferencia y críticos pendientes) · D1 |
| 38-tablero | I · Proyecto y Tablero | Tablero: panel «Transferencia y cierre por proyecto» | Spec «Regreso al Tablero» (avance, críticos, Altos, contratos, dos veredictos) · D8 |
| 39-tablero-listos | I · Proyecto y Tablero | Tablero filtrado por «Listos para firmar» | CT-22 (aparece solo ese, con su veredicto en texto) · D8 |
| 40-tablero-ilegible | I · Proyecto y Tablero | Proyecto con la transferencia ilegible | CT-25 (motivo en español; los demás no cambian) |
| 41-quitar-fase | J · Confirmaciones y exportar | Quitar una fase con pendientes asignados | CT-28 (los pendientes quedan sin fase) · el foco inicial va a Cancelar |
| 42-quitar-grupo-no | J · Confirmaciones y exportar | No se puede quitar un grupo con puntos | CT-28 (quitar un grupo con puntos no se permite) · D13 |
| 43-quitar-punto | J · Confirmaciones y exportar | Quitar un punto del paquete | Spec cambios-2-3 · los puntos se renumeran (CR-11) |
| 44-exportado | J · Confirmaciones y exportar | Exportar a Excel (libro 27): hecho | CT-24 (9 hojas del libro 27, hoja _meta, 98 se ve 98 %) |
| 45-exportar-error | J · Confirmaciones y exportar | No se pudo exportar (archivo abierto en Excel) | Estado de error · mensaje existente |
| 46-guardado | K · Guardado y estados | Guardado y publicado | CT-18 (la copia publicada incluye la transferencia) |
| 47-borrador | K · Guardado y estados | Borrador tras un cierre inesperado | CT-27 (se pierde como mucho el último campo editado) |
| 48-pendiente-publicar | K · Guardado y estados | Carpeta no disponible: «Pendiente de publicar» | CT-18 (se publica al volver) |
| 49-solo-lectura | K · Guardado y estados | Copia publicada de otra persona: solo lectura | Spec «Quien solo ve el proyecto en el Tablero lo ve en solo lectura» · D15 |
| 50-cargando | K · Guardado y estados | Cargando (forma final en gris) | Estado de bloque «cargando» |
| 51-error-abrir | K · Guardado y estados | Error al abrir la transferencia | Estado de bloque «error» (Reintentar) |
| 52-error-guardar | K · Guardado y estados | Fallo al guardar: no se guardó nada a medias | CT-27 · mensaje existente «Algo falló y no se guardó nada» |

## 4. Decisiones de diseño (alternativa y recomendación)

| # | Decisión | Alternativa | Recomendación |
|---|---|---|---|
| D1 | La pestaña «Transferencia y cierre» va **al final**, tras «Beneficios». El encabezado del proyecto muestra en cualquier pestaña el veredicto del Acta de Transferencia y los críticos pendientes (solo si la transferencia empezó) | Entre «Puntos de Control» y «Hitos» | **Al final**: es la última etapa (PC5/PC6) y las pestañas existentes no se mueven |
| D2 | Al abrir por primera vez se muestra la plantilla con un aviso «Transferencia creada» y nada se guarda hasta «Guardar transferencia» | Crearla ya guardada | **Aviso y guardado explícito**: como el resto de la app |
| D3 | Los **dos veredictos** van lado a lado en el Resumen, con pastilla («Lista para firmar» / «Aún no»), la frase exacta de la spec y la lista «Falta:» | Un solo veredicto y el final en otra vista | **Dos paneles**: la PMO decide PC5 y PC6 con ambos a la vista |
| D4 | Seis sub-vistas como chips (Resumen, Entrega, Paquete, Pendientes, Contratos y servicios, Cierre y firmas); las filas se editan en diálogo (patrón del editor de fila). Un solo «Guardar transferencia» por vista | Edición en celda; guardar por fila | **Diálogo + un guardado**: teclado, validación junto al campo, funciona a 375 px |
| D5 | Con modalidad Definitiva o sin definir, «Agregar fase» sigue visible pero con `aria-disabled` y una frase que explica por qué | Ocultarlo o desactivarlo | **Visible y explica**: un botón desactivado no dice nada al lector |
| D6 | El **cumplimiento del cronograma** calculado se muestra como cifra grande **no editable**, con su fórmula en texto y la pastilla «Calculado, no editable»; sin línea base es un campo 0–100 | Campo editable precargado | **Calculado visible**: no se puede contradecir el cronograma y se ve de dónde sale |
| D7 | Las firmas se muestran con casilla «Firmado» y la nota «son registro, no cambian ningún veredicto» | Que bloqueen el veredicto | **Registro** (suposición validada) |
| D8 | El Tablero agrega un panel propio «Transferencia y cierre por proyecto» con filtro «Todos / Listos para firmar» y no toca la salud | Columnas nuevas en «Estatus por proyecto» | **Panel aparte**: la tabla actual ya es ancha y el panel se puede ordenar después |
| D9 | El aviso «acta final lista y proyecto no Cerrado» es un `notice` sobre las pestañas, con texto y botón «Ir a Transferencia y cierre»; no cambia estado ni PC6 | Cambiar el estado solo | **Avisar** (decisión del 2026-12-11) |
| D10 | Las actas se previsualizan en claro: la de Transferencia en **A4 horizontal** (3 hojas, tablas anchas con 6 columnas) y la Final en **A4 vertical** (2 hojas, más texto que tablas). Casillas de aceptación vacías para marcar a mano y el veredicto de la app impreso | Ambas en vertical | **Mixto**: cada una con la orientación que le sienta |
| D11 | Exportar e imprimir van en la barra de la pestaña (3 botones), separados de «Exportar a Excel» del proyecto | En la cabecera del proyecto | **En la pestaña**: el Excel del proyecto no cambia (suposición validada) |
| D12 | Pastillas de contrato con glifo y texto: «Vencido hace N d» (crit), «Vence en N d» (warn), «Entregado sin monitoreo» (crit), «En monitoreo» (good) | Solo color de fila | **Pastillas**: WCAG 2.2 |
| D13 | «Grupos de la verificación» es un diálogo de lista; «Quitar» de un grupo con puntos abre un aviso que explica (no hay forma de quitarlo) | Botón desactivado | **Aviso**: dice qué hacer |
| D14 | Estados de bloque cargando / error con «Reintentar» / vacío con cómo empezar, como el resto de la app | — | Mantener |
| D15 | Vista de solo lectura: aviso «Solo lectura», controles deshabilitados, sin barra de guardado ni botón primario; imprimir y exportar siguen disponibles | Ocultar la pestaña | **Solo lectura** (spec) |

## 5. Cobertura CT

| Criterio | Estado(s) que lo muestra(n) |
|---|---|
| CT-01 | 01 |
| CT-02 | 02, 10 |
| CT-03 | 03 |
| CT-04 | 04 |
| CT-05 | 05 |
| CT-06 | 06 |
| CT-07 | 02, 19 |
| CT-08 | 02, 19 |
| CT-09 | 01, 07, 08 |
| CT-10 | 22, 25 |
| CT-11 | 27 |
| CT-12 | 28 |
| CT-12b | 29 |
| CT-13 | 17 |
| CT-14 | 20 |
| CT-15 | 14, 43 |
| CT-16 | 07, 08 |
| CT-17 | 22, 23, 24 |
| CT-18 | 46, 48 |
| CT-19 | No aplica a un boceto: es migración de la base; no tiene pantalla (el boceto solo muestra que la pestaña se crea al abrirla, estado 01). |
| CT-20 | No aplica a un boceto: es rendimiento (200 proyectos en ≤ 5 s); lo mide una prueba. |
| CT-21 | 36 |
| CT-22 | 39 |
| CT-23 | 30, 31, 32, 33 |
| CT-24 | 44 (nombre de hojas y 98 % en texto). El contenido real del .xlsx no es pantalla: lo verifica una prueba que abre el archivo. |
| CT-25 | 40 |
| CT-26 | 10, 19, 22 (glifo y texto en cada estado). El recorrido solo con teclado se probó en los diálogos del boceto (Tab atrapado, Escape); en la app lo prueba la e2e. |
| CT-27 | 47, 52 |
| CT-28 | 41, 42 |
| CT-29 | 21 |

## 6. Accesibilidad y revisión anti-slop

- Todo estado lleva texto y glifo (cumplido ☑, N/A, crítico ★, vencido ✕, veredicto ✓/✕); nunca solo color.
- Tablas desplazables con `tabindex="0"` y nombre; a 375 px las tablas se apilan.
- Diálogos: foco inicial, Tab atrapado, Escape, retorno del foco.
- Las 6 preguntas: (1) nada ajeno a la app: CSS copiado y `tc-` con tokens; (2) sin decoración sin función; (3) textos literales de spec/libro 27 o marcados como nuevos (§7); (4) cada estado dice qué pasó y qué hacer; (5) 0 desbordes a 375 px; (6) nada que la spec no pida.

## 7. Qué no se pudo cubrir y dudas abiertas

1. CT-19, CT-20 y el contenido del `.xlsx` de CT-24 no son pantalla (ver §5).
2. El PDF real (paginación, «Página N de M») se ve aquí como hojas apiladas; la paginación final se ajusta al generarlo.
3. Las hojas de acta son más largas con 80 puntos (sin tope): el PDF paginará solo; el boceto muestra los 44.
4. ¿La Aceptación Final debe quedar en vertical y la Transferencia en horizontal (D10)?
5. ¿El panel del Tablero (D8) o columnas dentro de «Estatus por proyecto»?
6. ¿Se aprueban los textos nuevos del Apéndice (212 cadenas, casilla «Marcar textos nuevos»)? Principales: «Transferencia creada…», «Aún no» / «Lista para firmar», «Calculado, no editable», el aviso de cierre (D9), «Solo lectura…», las confirmaciones de quitar fase/punto/grupo, los textos de las dos actas (declaraciones) y los títulos de sección.
7. Las declaraciones de aceptación de las actas son un resumen del dashboard 28; conviene que el responsable confirme el texto legal.
8. Pendiente de la spec (principio 24): páginas del modelo, del formato del Excel y de los cambios a la copia/Tablero en `02-DOCS/wiki/pmo/`.

## Apéndice — Textos nuevos (casilla «Marcar textos nuevos»)

- Acta de Transferencia: _(estado 01)_
- Aún no _(estado 01)_
- Críticos pendientes: _(estado 01)_
- Transferencia y cierre _(estado 01)_
- Transferencia creada _(estado 01)_
- Se creó con la plantilla PULSE: 44 puntos en 7 grupos (28 críticos), 10 contratos, 6 firmas y una fase «Proyecto completo». Nada se guarda hasta que pulses «Guardar transferencia». _(estado 01)_
- Exportar a Excel (libro 27) _(estado 01)_
- Imprimir Acta de Transferencia _(estado 01)_
- Imprimir Acta de Aceptación Final _(estado 01)_
- punto T-35 _(estado 01)_
- Falta: _(estado 01)_
- puntos críticos sin cumplir: 28 _(estado 01)_
- Imprimir acta _(estado 01)_
- punto T-36 _(estado 01)_
- actas de transferencia sin firmar: 1 _(estado 01)_
- 0 de 44 puntos activos _(estado 01)_
- 0 de 28 cumplidos _(estado 01)_
- 0 vencidos · 10 registrados _(estado 01)_
- ninguno entregado _(estado 01)_
- Avance de la verificación por grupo _(estado 01)_
- cumplidos ÷ activos _(estado 01)_
- Para completar la transferencia _(estado 01)_
- Puntos críticos pendientes _(estado 01)_
- 28 en total _(estado 01)_
- Y 20 más… _(estado 01)_
- Ver en la Verificación _(estado 01)_
- puntos críticos sin cumplir: 11 _(estado 02)_
- pendientes de severidad Alta abiertos: 1 _(estado 02)_
- actas de transferencia sin firmar: 2 _(estado 02)_
- 20 de 40 puntos activos · 4 no aplican _(estado 02)_
- 17 de 28 cumplidos _(estado 02)_
- 1 vencidos · 10 registrados _(estado 02)_
- Fases o módulos de entrega _(estado 02)_
- Entrega parcial _(estado 02)_
- 11 en total _(estado 02)_
- Y 3 más… _(estado 02)_
- puntos críticos sin cumplir: 1 _(estado 03)_
- 30 de 40 puntos activos · 4 no aplican _(estado 03)_
- 27 de 28 cumplidos _(estado 03)_
- 1 en total _(estado 03)_
- Lista para firmar _(estado 04)_
- Hay 1 pendiente no crítico abierto: firmar como «aceptado con pendientes registrados». _(estado 04)_
- 31 de 40 puntos activos · 4 no aplican _(estado 04)_
- 28 de 28 cumplidos _(estado 04)_
- ninguno _(estado 04)_
- No quedan puntos críticos pendientes. _(estado 04)_
- no hay puntos críticos activos en la verificación _(estado 06)_
- 0 de 12 puntos activos · 32 no aplican _(estado 06)_
- 0 de 0 cumplidos _(estado 06)_
- Datos del proyecto _(estado 07)_
- solo lectura _(estado 07)_
- ID del proyecto _(estado 07)_
- Se cambian en el proyecto («Datos generales»); aquí se actualizan solos. _(estado 07)_
- Ir a Datos generales _(estado 07)_
- Datos de la entrega _(estado 07)_
- 9 de 9 campos capturados _(estado 07)_
- Qué recibe Operaciones. _(estado 07)_
- En el Resumen se lee: _(estado 07)_
- Entrega _(estado 07)_
- Recibe _(estado 07)_
- Documento _(estado 07)_
- 1 fase _(estado 07)_
- Agregar fase _(estado 07)_
- Con modalidad Definitiva solo existe «Proyecto completo». Cambia la modalidad a Parcial para agregar fases. _(estado 07)_
- Guardar transferencia _(estado 07)_
- 3 fases _(estado 08)_
- Con modalidad Parcial puedes agregar, editar y quitar fases o módulos. _(estado 08)_
- Editar fase «Fase 2 · Subestación» _(estado 09)_
- Actas _(estado 09)_
- Asignados a esta fase: 0 puntos y 1 pendientes. _(estado 09)_
- Quitar fase _(estado 09)_
- Aplicar a la fase _(estado 09)_
- Lista de verificación _(estado 10)_
- 44 de 44 puntos _(estado 10)_
- Grupos de la verificación _(estado 10)_
- Agregar punto _(estado 10)_
- 11 de 44 puntos _(estado 11)_
- 0 de 44 puntos _(estado 12)_
- Ningún punto cumple los filtros. _(estado 12)_
- Quitar filtros _(estado 12)_
- Editar punto T-08 _(estado 13)_
- Solo texto: la app no crea carpetas ni abre evidencias. _(estado 13)_
- Quitar punto T-08 _(estado 13)_
- Aplicar al punto T-08 _(estado 13)_
- 43 de 43 puntos _(estado 14)_
- El número depende de su posición en la lista. _(estado 14)_
- Agregar punto _(estado 14)_
- Renombra un grupo o agrega uno nuevo. Un grupo con puntos no se puede quitar. _(estado 15)_
- Quitar _(estado 15)_
- Agregar grupo _(estado 15)_
- Aplicar a los grupos _(estado 15)_
- Pendientes (punch list) _(estado 16)_
- 3 abiertos · 1 cerrados _(estado 16)_
- Agregar pendiente _(estado 16)_
- Abiertos: 1 Alta · 1 Media · 1 Baja. _(estado 16)_
- Editar pendiente P-04 _(estado 17)_
- Si la dejas vacía al cerrar, se pone la de hoy (2027-03-01). _(estado 17)_
- Al guardar: _(estado 17)_
- · fecha de cierre 2027-03-01 (hoy). _(estado 17)_
- Quitar pendiente P-04 _(estado 17)_
- Aplicar al pendiente P-04 _(estado 17)_
- 0 abiertos · 0 cerrados _(estado 18)_
- Abiertos: 0 Alta · 0 Media · 0 Baja. _(estado 18)_
- Sin pendientes todavía. Registra aquí lo que Operaciones acepta recibir con observaciones; los de severidad Alta bloquean la firma del acta. _(estado 18)_
- Contratos, garantías y servicios _(estado 19)_
- 10 registrados · 2 por vencer · 1 vencidos _(estado 19)_
- Agregar contrato _(estado 19)_
- Por vencer = fin entre hoy (2027-03-01) y 90 días después. Sin fecha de fin no cuenta en ninguno. _(estado 19)_
- Editar contrato C-01 _(estado 20)_
- Servicio con monitoreo _(estado 20)_
- Se copió la fecha de entrega (2027-02-10) porque la dejaste vacía al marcar «Sí». _(estado 20)_
- Quitar contrato C-01 _(estado 20)_
- Aplicar al contrato C-01 _(estado 20)_
- Editar contrato C-04 _(estado 21)_
- Fecha de inicio no válida: escribe una fecha real, como 2027-02-01. _(estado 21)_
- El fin (2027-01-10) es anterior al inicio. Corrige una de las dos fechas. _(estado 21)_
- Quitar contrato C-04 _(estado 21)_
- Aplicar al contrato C-04 _(estado 21)_
- Indicadores al cierre _(estado 22)_
- sin umbrales ni metas _(estado 22)_
- Valor entre 0 y 100. _(estado 22)_
- 200 d de línea base ÷ (200 d + 20 d de desviación) × 100 = 91 %. _(estado 22)_
- Calculado, no editable _(estado 22)_
- Sale del cronograma del proyecto. _(estado 22)_
- Sale del proyecto («Datos generales»); no se captura aquí. _(estado 22)_
- 105,000 ÷ 100,000 − 1 = +5,0 %. _(estado 22)_
- Firmas _(estado 22)_
- 2 de 6 recogidas · son registro, no cambian ningún veredicto _(estado 22)_
- Lecciones aprendidas _(estado 22)_
- 2 registradas _(estado 22)_
- Agregar lección _(estado 22)_
- 200 d de línea base ÷ (200 d − 10 d de desviación) × 100 = 105 %. _(estado 23)_
- Terminó antes: da más de 100 %. _(estado 23)_
- El valor va de 0 a 100. _(estado 24)_
- Sin presupuesto aprobado: la variación queda vacía. _(estado 25)_
- Todos los puntos críticos están cumplidos y no hay pendientes abiertos. _(estado 27)_
- Hay 1 pendiente no crítico abierto: firmar como «aceptado con observaciones menores registradas». _(estado 28)_
- 0 de 11 puntos activos · 32 no aplican _(estado 29)_
- Vista previa de lo que se guarda como PDF. Siempre en claro, con la identidad de CMI; funciona sin internet. _(estado 30)_
- PULSE · PMO TI Energía · Entrega a Operaciones _(estado 30)_
- Acta de Transferencia a Operaciones _(estado 30)_
- 1. Datos de la entrega _(estado 30)_
- 2. Fases o módulos de entrega _(estado 30)_
- 3. Pendientes (punch list) _(estado 30)_
- 4. Lista de verificación _(estado 30)_
- (crítico) _(estado 30)_
- 5. Declaración de aceptación _(estado 30)_
- Operaciones declara que recibe lo entregado y asume, desde la fecha de este documento, la responsabilidad operativa, de mantenimiento y de ciberseguridad de los sistemas y servicios descritos, con los pendientes registrados en esta acta. _(estado 30)_
- Aceptado sin condiciones _(estado 30)_
- Aceptado con pendientes registrados _(estado 30)_
- Veredicto de la app: _(estado 30)_
- 6. Firmas _(estado 30)_
- El acta se puede imprimir aunque el veredicto diga «NO todavía»: lo muestra en la hoja 3. _(estado 31)_
- Vista previa del PDF. Las firmas van en blanco y el periodo de garantía o estabilización se llena a mano. _(estado 32)_
- PULSE · PMO TI Energía · Cierre _(estado 32)_
- Acta de Aceptación Final _(estado 32)_
- 1. Datos del proyecto _(estado 32)_
- 2. Antecedentes por fase o módulo _(estado 32)_
- 3. Periodo de garantía o estabilización _(estado 32)_
- para llenar a mano _(estado 32)_
- Inicio _(estado 32)_
- Fin _(estado 32)_
- Duración (días) _(estado 32)_
- 4. Verificación _(estado 32)_
- 5. Puntos críticos sin cumplir _(estado 32)_
- Ninguno. _(estado 32)_
- 6. Observaciones abiertas _(estado 32)_
- 7. Cierre administrativo y financiero _(estado 32)_
- 8. Indicadores al cierre _(estado 32)_
- 9. Garantías y servicios vigentes _(estado 32)_
- 10. Declaración de aceptación final _(estado 32)_
- Se acepta de forma final lo entregado tras el periodo de garantía o estabilización. Concluye la responsabilidad del proyecto, se autoriza a Abastecimiento Estratégico a liberar las retenciones contractuales condicionadas, la PMO cierra el proyecto y agenda la Fase 7 (Realización de Beneficios). _(estado 32)_
- Aceptado con observaciones menores registradas _(estado 32)_
- 11. Firmas _(estado 32)_
- Preparando… _(estado 34)_
- No se pudo _(estado 35)_
- El Acta de Aceptación Final se puede firmar y el proyecto no está «Cerrado». La app no cambia su estado ni el PC6: eso se decide en los Puntos de Control. _(estado 36)_
- Ir a Transferencia y cierre _(estado 36)_
- Contenido de la pestaña RAID sin cambios. Lo nuevo es el encabezado: el veredicto del Acta de Transferencia y los críticos pendientes se ven desde cualquier pestaña. _(estado 37)_
- Transferencia y cierre por proyecto _(estado 38)_
- 4 de 4 proyectos _(estado 38)_
- Todos _(estado 38)_
- Listos para firmar _(estado 38)_
- Sin transferencia: la pestaña no se ha abierto. _(estado 38)_
- El Tablero solo cuenta y avisa: la salud del proyecto no cambia con estos indicadores. _(estado 38)_
- 1 de 4 proyectos · filtro: listos para firmar _(estado 39)_
- 1 transferencia ilegible _(estado 40)_
- La copia publicada de P-030 trae una transferencia que no se pudo leer. El proyecto se muestra sin sus datos de cierre; los demás no cambian. _(estado 40)_
- Ver en Datos _(estado 40)_
- 5 de 5 proyectos _(estado 40)_
- Transferencia ilegible: la verificación de la copia publicada no tiene un formato que la app reconozca. El resto del proyecto se muestra con normalidad. _(estado 40)_
- ¿Quitar la fase «Fase 2 · Subestación»? _(estado 41)_
- Tiene 1 pendiente asignado (P-01). Si la quitas, ese pendiente queda sin fase. Los puntos de la verificación no cambian. _(estado 41)_
- No se puede quitar el grupo _(estado 42)_
- «Documentación técnica» tiene 10 puntos. Mueve esos puntos a otro grupo o quítalos, y luego quita el grupo. _(estado 42)_
- Entendido _(estado 42)_
- ¿Quitar el punto T-44? _(estado 43)_
- Seguimiento de beneficios agendado. Los puntos siguientes cambian de número: un Excel o un acta anteriores no coincidirán. _(estado 43)_
- Quitar punto T-44 _(estado 43)_
- Transferencia exportada exitosamente _(estado 44)_
- Archivo _(estado 44)_
- Hojas _(estado 44)_
- Instrucciones, Resumen, Entrega, Fases, Verificación, Pendientes, Contratos y servicios, Cierre y firmas, Listas (y _meta) _(estado 44)_
- Porcentajes _(estado 44)_
- Disponibilidad 98 se guarda como 98 % (porcentaje real en Excel). _(estado 44)_
- Destino _(estado 44)_
- La carpeta que elijas; la copia del equipo no cambia. _(estado 44)_
- Borrador recuperado _(estado 47)_
- La app se cerró antes de guardar. Se recuperaron 3 cambios; falta pulsar «Guardar transferencia». _(estado 47)_
- Solo lectura _(estado 49)_
- Estás viendo la copia publicada de otra persona. Puedes revisar la transferencia e imprimir las actas, pero no cambiarla. _(estado 49)_
- Abriendo la transferencia… _(estado 50)_

### Textos añadidos tras el plan (aprobados por el responsable el 2026-12-11, tarea T452)

- Esta transferencia aún no está guardada. Guárdala para exportarla o imprimirla. _(mensaje `NotStarted`)_
- Guarda la transferencia para exportarla o imprimirla. _(explicación del botón deshabilitado)_
- Solo lectura _(aviso de la ficha de solo lectura del Tablero, D-11)_
- Sin transferencia guardada. _(vacío de esa ficha)_

> D-11 (plan, aprobada 2026-12-11) sustituye el estado 49 y D15 para quien mira el proyecto de otra persona en el Tablero: ve una ficha-resumen sin imprimir ni exportar. La frase del estado 49 que menciona «imprimir las actas» deja de aplicar a esa vista y solo vale para el dueño.
