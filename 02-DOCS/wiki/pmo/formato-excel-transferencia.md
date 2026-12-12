---
type: reference
title: Formato del Excel exportado de la transferencia y el cierre (pmo-transferencia v1)
description: Hojas, encabezados en la fila 5, valores calculados, hoja oculta _meta (tipo pmo-transferencia, versión 1), porcentajes como porcentaje real y nombre de archivo del libro que genera «Exportar a Excel (libro 27)». Condición previa (b) del principio 24.
tags: [pmo, transferencia, cierre, excel, exportacion]
timestamp: 2026-12-11T19:00:00Z
status: approved
---

# Formato del Excel exportado de la transferencia — pmo-transferencia v1

**Estado:** `approved — aprobada por el responsable el 2026-12-11` (principio 24 (b)). Con esta aprobación pueden empezar `plan` y, después, el exportador y la migración.

«Exportar a Excel (libro 27)» genera un **libro aparte**, uno por proyecto, con las hojas y encabezados del libro
27 (`27_PULSE_Transferencia_Hoja_de_Datos.xlsx`) más `_meta`. Misma decisión que el cronograma: libro aparte, no
hojas extra en el libro del proyecto; el Excel del proyecto **no cambia** (suposición validada 2026-12-11). Este
libro **no se importa** de vuelta (spec, *Fuera de alcance*). Modelo: [modelo-transferencia-cierre](modelo-transferencia-cierre.md).

## Reglas generales

Las de [formato-excel-cronograma](formato-excel-cronograma.md) *Reglas generales*, sin cambios, y estas:

- **Solo valores, sin fórmulas ni macros** (3b y 17). El libro 27 tiene fórmulas en Resumen y en `Cierre y firmas!B12`;
  aquí se escriben como **valor**, calculado por la app al exportar.
- **Encabezado en la fila 5**, datos desde la fila 6; fila 1 título, fila 2 subtítulo. Mismos nombres de hoja y de
  encabezado que el libro 27 (el dashboard 28 los usa para leer).
- **Porcentajes como porcentaje real:** 98 se escribe 0,98 con formato `0 %` y se ve «98 %». (El libro 27 original
  pedía 0–100 pero su formato esperaba 0–1: ahí 98 se veía 9800 %; la spec corrige esa discrepancia.)
- **Fechas** como fecha de Excel, formato `dd/mm/aaaa` como el libro 27.
- **Estado del punto** como el libro 27: `☐`, `☑` o `N/A`. Firmado: `☐` o `☑`. Crítico: `Sí` o `No`.
- **Sin topes en la app:** las hojas llevan las filas que tenga el proyecto; validaciones y formato condicional
  cubren siempre todas las filas escritas (mínimo las del libro 27: 85 en Paquete, 65 en Pendientes y Contratos, 17
  en Fases y Grupos).

## 1. Archivo

| Qué | Valor |
|---|---|
| Destino | el que elige la persona en el cuadro nativo de Windows (principio 16) |
| Nombre propuesto | `{ID}-transferencia.xlsx` (por ejemplo `P-021-transferencia.xlsx`). El del proyecto es `{ID}.xlsx` y el del cronograma `{ID}-cronograma.xlsx`: no chocan |
| Disponible | solo cuando la transferencia ya empezó (la pestaña se abrió al menos una vez) |
| Destino que no se puede escribir | «No se pudo guardar el archivo. Si está abierto en Excel, ciérralo y vuelve a intentarlo.» (existente, `CannotWrite`) |
| Resultado | «Transferencia exportada exitosamente» *(texto nuevo, boceto estado 44)* |

## 2. Hojas

| # | Hoja | Visible | Contenido |
|---|---|---|---|
| 1 | Instrucciones | sí | texto fijo (§2.1) |
| 2 | Resumen | sí | indicadores como valores (§2.2) |
| 3 | Entrega | sí | 14 campos clave-valor (§2.3) |
| 4 | Fases | sí | una fila por fase (§2.4) |
| 5 | Paquete | sí | una fila por punto (§2.5) |
| 6 | Pendientes | sí | una fila por pendiente (§2.6) |
| 7 | Contratos y servicios | sí | una fila por contrato (§2.7) |
| 8 | Cierre y firmas | sí | indicadores, 6 firmas y lecciones (§2.8) |
| 9 | Listas | sí | grupos y tipos de proyecto (§2.9) |
| 10 | `_meta` | **oculta** | tipo, versión, ID, autor y fecha (§3) |

Las 9 primeras son las del libro 27, en su orden (CT-24).

### 2.1 Instrucciones
Texto fijo, **adaptado**: dice qué es el libro (Fase 5 Despliegue y Fase 6 Cierre, PC5 y PC6), que se generó desde la
app, que la app es la fuente y **este libro no se importa**, la leyenda de colores y la descripción de cada hoja. No
lleva la parte del libro 27 sobre «Vincular / Guardar / Recargar» del dashboard. *Texto exacto: Por confirmar.*

### 2.2 Resumen
Encabezado fila 5: `Indicador | Valor | Detalle`. Mismas filas que el libro 27 (C6–C26), como valores:
Puntos del paquete activos (detalle «de N en total · M no aplican») · Puntos cumplidos · Avance del paquete (`0 %`) ·
Puntos críticos activos · cumplidos · pendientes («Deben quedar en 0 para firmar») · Pendientes abiertos (punch
list) · de severidad Alta («Bloquean la firma del acta») · Media · Baja · Pendientes cerrados · Contratos, garantías y
servicios registrados · Por vencer en los próximos 90 días · Vencidos · Servicios con monitoreo entregados · Servicios
entregados en la plataforma de monitoreo · Servicios entregados sin monitoreo («Deben estar en 0: el monitoreo
empieza el día de la entrega») · Fases o módulos de entrega (detalle: modalidad) · Actas de Transferencia firmadas
(detalle «de N fase(s) o módulo(s)») · Firmas recogidas («de 6 firmas») · **¿Se puede firmar el acta?** (veredicto
del Acta de Transferencia, texto de la spec).
Debajo, **dos añadidos** frente al libro 27 *(propuesta)*: «¿Se puede firmar el Acta de Aceptación Final?» (veredicto
final) y «Fecha de corte usada» («hoy» al exportar, para que los vencimientos sean reproducibles).
Después: bloque «Avance del paquete por grupo» (`Grupo | Cumplidos / activos | Barra de avance | % cumplido`, con la
barra de 20 caracteres `█`/`░`) y bloque «Avance por fase o módulo de entrega» (`Fase o módulo | Estado | Fecha de
transferencia | Pendientes abiertos | Acta firmada`).

### 2.3 Entrega
Encabezado fila 5: `Campo | Valor | Ayuda`; filas 6 a 19, **mismos 14 campos y orden** que el libro 27:
Proyecto · Sistema, servicio o activo entregado · Tipo de proyecto · Ubicación o ámbito (sitio, área o unidad) ·
Modalidad de entrega · Fecha de entrada en operación (Go-Live) · Entrega · Gerente de proyecto · Entrega · Líder
técnico (TI/OT) · Entrega · Líder de Ciberseguridad · Recibe · Dueño del servicio (Operaciones) · Recibe ·
Responsable de soporte y mantenimiento · Recibe · Responsable técnico de operación (TI/OT) · Sponsor Ejecutivo ·
Versión y fecha del documento.
- **Proyecto** = «`{ID}` · `{nombre}`» *(propuesta: el libro dice «Nombre o PID» y la spec pide que el ID aparezca)*.
- Tipo, Ubicación, Gerente y Sponsor Ejecutivo salen del proyecto. Modalidad: «Parcial (por fases o módulos)» o
  «Definitiva (one-shot)» (texto del libro 27) o vacía.

### 2.4 Fases
Encabezados exactos: `# | Fase o módulo | Alcance | Fecha de transferencia | Fecha Go-Live | Estado | Acta de
Transferencia firmada | Fecha del acta | Aceptación | Acta de Aceptación Final firmada | Fecha FAC`.

### 2.5 Paquete
Encabezados exactos: `ID | Grupo | Punto de verificación | Crítico | Responsable | Fase o módulo | Estado | Fecha |
Evidencia (documento o ubicación) | Notas | Carpeta sugerida`.

### 2.6 Pendientes
Encabezados exactos: `ID | Descripción del pendiente | Severidad | Fase o módulo | Responsable | Fecha compromiso |
Impacto en la operación | Estado | Fecha de cierre | Notas`.

### 2.7 Contratos y servicios
Encabezados exactos: `ID | Tipo | Proveedor | Equipo o servicio | Inicio | Fin | SLA | Contacto de escalamiento 24/7 |
Clase de servicio | Capacidad (Mbps, usuarios u otra) | Fecha de entrega del servicio | ¿En monitoreo? | Fecha de alta
en monitoreo | Notas`.

### 2.8 Cierre y firmas
Tres bloques como el libro 27: **Indicadores al cierre** (encabezado fila 5 `Indicador | Valor | Ayuda`, filas 6–12:
Disponibilidad del sistema durante el periodo de estabilización (%) · Incidentes de ciberseguridad durante el
proyecto (n.º) · Cumplimiento del cronograma (real contra planeado, %) · Cumplimiento del presupuesto (real contra
planeado, %) · Presupuesto aprobado · Costo real · Variación del costo (automática)); **Firmas** (encabezado fila 15
`Rol | Nombre | Fecha de firma | Firmado`, filas 16–21); **Lecciones aprendidas** (encabezado fila 24 `Paso (o tema) |
Lección aprendida | Responsable de actualizar | Fecha`, desde la fila 25).
- Disponibilidad, cumplimientos: **porcentaje real** (`0 %`); variación del costo `0,0 %`.
- **Cumplimiento del cronograma:** el valor calculado cuando hay línea base; si no, el capturado. La ayuda lo dice.
- **Presupuesto aprobado:** el del proyecto (no se captura en la app), `#,##0.00`.
- Variación del costo: vacía si el presupuesto falta o es 0.

### 2.9 Listas
Encabezado fila 5. Columna A «Grupos del paquete» (los de la transferencia, sin tope); columna B «Tipos de
proyecto» (los 12 del libro 27: Analítica, Redes OT, Tecnología e innovación, Aplicaciones, Telecomunicaciones,
Oficina de proyectos, Infraestructura, Servicios TI, Ciberseguridad, Presupuesto, Gerencia de sistemas, Otros).

## 3. Hoja oculta `_meta`

| clave | valor |
|---|---|
| schemaVersion | `1` |
| type | `pmo-transferencia` |
| projectId | `id` |
| author | usuario de Windows de la sesión |
| generatedAt | fecha y hora ISO de la exportación |

**Tipo de artefacto nuevo** (principio 10), distinto de `pmo-proyecto` y `pmo-cronograma`. Cualquier cambio de hojas
o columnas sube la versión, con ejemplo en `fixtures/` y prueba que lo lee (8a). El Tablero reconoce el libro por
`_meta` › `type` y no lo cuenta como ilegible (ver [cambios-copia-y-tablero-transferencia](cambios-copia-y-tablero-transferencia.md) §4.4).

## 4. Estilo

Colores y fuentes aprobados de [formato-excel-pulse](formato-excel-pulse.md) *Colores y fuentes* (título Cambria 16
negrita, encabezado relleno `EF6600` texto blanco, borde `DCDBD9`). Captura: amarillo `FFF6D9`; fijo: gris; calculado:
verde `D5EDB0` (convención del libro 27, el formato heredado; el libro del proyecto usa gris, ver Q-2). Formato
condicional del libro 27 que se conserva: en Paquete, fila verde `E6F4D0` si `☑` y gris `ECEBE9` si `N/A`, y Crítico
resaltado si crítico pendiente; en Pendientes, Severidad resaltada si Alta y fila gris si Cerrado; en Contratos,
¿En monitoreo? con relleno rojo `FADBD8` si entregado sin monitoreo; en Resumen, el veredicto con relleno rojo si
empieza con «NO». *Anchos, congelado y pestañas: **Por confirmar con el libro 27 real**.* Listas y validaciones: las
del libro 27 (Estado de fase, Aceptación, `☐/☑`, `☐/☑/N/A`, `Sí/No`, Severidad, Estado del pendiente, Tipo de
contrato, Clase, `Sí/No/N/A`; fechas > 01/01/2000 con aviso «Escribir una fecha (dd/mm/aaaa).»).

## 5. Casos de prueba

1. Exportar la plantilla: 10 hojas, encabezados exactos en la fila 5, `_meta` válida (CT-24).
2. Disponibilidad 98 → celda 0,98 con formato `0 %`; en Excel se ve «98 %» (CT-24).
3. Presupuesto 100.000 y costo 105.000 → «+5,0 %»; con presupuesto 0 o vacío → celda vacía (CT-10).
4. Cumplimiento del cronograma con línea base: valor calculado; sin ella: el capturado (CT-17).
5. Texto que empieza con `=`, `+`, `-` o `@` sale como texto (17).
6. Proyecto con 80 puntos, 60 pendientes y 60 contratos: todo cabe y las validaciones los cubren.
7. Exportar no cambia nada en la app y no está disponible si la transferencia no empezó.
8. Comparar hojas y encabezados con una copia del libro 27 real en `fixtures/` (CT-24).

## Preguntas abiertas

| # | Quién | Pregunta |
|---|---|---|
| Q-1 | R | **Dos filas nuevas en Resumen** (veredicto final y fecha de corte). ¿Se aprueban, o solo las del libro 27? |
| Q-2 | R | **Color de lo calculado:** verde del libro 27 (propuesta) o gris del libro del proyecto. |
| Q-3 | R | **Hoja Instrucciones:** texto adaptado (propuesta) o idéntico al del libro 27. |
| Q-4 | I | **«Proyecto» = «ID · nombre»** en Entrega: ¿se acepta? |
| Q-5 | I | Anchos, congelado y pestañas: se miden del libro 27 real al implementar. |

## Criterios de la spec que cubre

CT-10, CT-17 (columna del cronograma), CT-24.

## Revisiones

| Fecha | Cambio | Pendiente |
|---|---|---|
| 2026-12-11 | Borrador tras la aprobación del boceto. | — |
| 2026-12-11 | Aprobada por el responsable. | Preguntas abiertas que pasan a decisión del plan. |
