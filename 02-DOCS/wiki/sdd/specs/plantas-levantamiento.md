---
type: spec
title: Spec — Plantas Nuevas · Levantamiento y Seguimiento (PULSE PMO 2.0.0)
description: QUÉ y PORQUÉ del módulo de Plantas Nuevas — una planta es un proyecto con 12 pasos y compuertas, fechas clave, cuestionario, levantamiento y requerimientos, cuyos datos fluyen al cronograma, la transferencia y el Tablero.
tags: [sdd, spec, plantas, v2.0.0]
timestamp: 2026-12-23T18:00:00Z
topic: sdd
slug: plantas-levantamiento
status: implemented
branch: claude/plantas-nuevas-lev-f73a88
---

# Spec — Plantas Nuevas · Levantamiento y Seguimiento

**Origen.** Encargo del responsable en autopiloto (2026-12-23), con el sí adelantado para toda la cadena.
Lista para enero de 2027. Versión objetivo: **2.0.0**.
**Constitución.** v2.1.1, sin enmienda. El módulo vive en la misma app, separado y con sus propios artefactos
(principio 10 y descripción del producto).

> Reordenada el 2026-12-23, después de implementar, bajo las secciones de la plantilla de spec. El alcance y los
> criterios de aceptación no cambiaron.

## Problema y por qué

Hoy cada planta se lleva en un Excel con su dashboard HTML, que funciona. **Copiarlo daría paridad, no valor.**
El ID, las personas y las fechas se vuelven a escribir en el cronograma, en la transferencia y en el portafolio.

## Objetivos

Que esos datos se escriban una sola vez y aparezcan en el cronograma, en la transferencia y en el Tablero del
portafolio, con la planta en el mismo «Mis proyectos».
**Criterio de éxito: si el diseño no logra ese flujo, el módulo no cumple** (CA-20 a CA-24 lo prueban).

## Usuarios y contexto

El Gerente de Proyecto de Tecnología es el único dueño de cada planta y la llena en su app de escritorio. Los
demás ven la copia publicada en la carpeta del equipo, en solo lectura. Operaciones y los dashboards actuales
leen el Excel exportado.

## Qué pasa si no lo construimos

Se sigue con el Excel y el dashboard actuales: el registro funciona, pero las plantas quedan fuera de «Mis
proyectos» y del Tablero, y los datos se duplican a mano.

## La alternativa más barata

Seguir con el dashboard HTML y el Excel sin cambios. Se descarta porque no logra el flujo de datos de los
objetivos.

## Qué podrá hacer el usuario

Crear una planta nueva como proyecto; llenar sus datos y 8 fechas clave;
responder el cuestionario de arranque; marcar los 141 puntos de los 12 pasos y ver sus 12 compuertas; llevar
requerimientos, equipos, personal, tickets técnicos, supuestos, aprobaciones y cambios; ver el avance;
exportar a Excel con el formato del libro actual; y seguir con el cronograma y la transferencia existentes.

## Qué resultado obtiene

Las pantallas del [boceto](../progress/plantas-levantamiento-boceto.html); un
libro `.xlsx` con las mismas hojas y columnas que «Hoja de Datos de Levantamiento y Seguimiento de Plantas
Nuevas», que el dashboard HTML actual puede vincular y leer.

## Qué debe respetar

Principios 4a, 4b, 7, 8a, 9, 10, 11, 16, 17, 19, 20 de la constitución; un solo
dueño por planta; no usa Clasificación ni PC1–PC7; transferencia y cronograma son los existentes; reglas
generales de la app (filtros de tipo, ayudas flotantes, lápiz y papelera, «Agregar» abajo, «Volver arriba»,
encabezados fijos, versión abajo a la izquierda); identidad PULSE sin recursos de internet; repositorio
público: solo datos inventados.

## Cómo lo demuestra

Un criterio por comportamiento (abajo) con prueba de dominio, servicio o componente;
la exportación se prueba contra la plantilla oficial en blanco; verificación completa (prettier, eslint
`--max-warnings 0`, tsc, vitest) y panel de tres refutadores sobre el diff de tier 2.

## Puntos a clarificar

- **Suposición tomada** Las decisiones sin preguntar a la persona están en «Suposiciones tomadas» y en la cola de
  decisiones del progreso, como `review-after`.
- **Decisión diferida** Lo listado en «Diferido» queda para 2.1 o después.

## Fuera de alcance

Importar el libro o datos existentes (arranque en limpio) · edición simultánea por varios · Reporte de todas las
plantas, Frente SAP, Transición a Operaciones (carpetas) y precarga del cronograma con las actividades de los
12 pasos (2.1 o después) · convertir un proyecto normal en planta o al revés · editar los textos del protocolo ·
adjuntar archivos · notificaciones · firma del instalador por TI.

## Comportamiento

Lo que la app hace, agrupado por área, está en los criterios de aceptación que siguen.

## Criterios de aceptación

### A. Crear y gobernar una planta

- **CA-01.** En «Nuevo proyecto», «¿Es proyecto de Plantas Nuevas?» = Sí deja crear: desaparece «Módulo
  disponible hasta v2.0». La planta nace con ID, los datos generales capturados, el cronograma vacío (sin las
  4 tareas macro) y el levantamiento en blanco: 141 puntos en ☐, 45 preguntas sin responder, 87 requerimientos
  «Por confirmar», los equipos sugeridos de la plantilla y los 7 roles de firma.
- **CA-02.** La planta aparece en «Mis proyectos» con la etiqueta «Planta nueva» en el lugar del nivel.
- **CA-03.** Sus pestañas son Resumen, Levantamiento, Cronograma, RAID, Transferencia y cierre (más «Editar
  datos»). No muestra Clasificación, Puntos de Control, Hitos, Pruebas ni Beneficios.
- **CA-04.** El botón principal lleva a la **siguiente compuerta pendiente** («Ir a la compuerta del paso N»);
  con las 12 listas, «Ir a Transferencia y cierre»; cerrado, no hay botón. La frase bajo el título dice el paso,
  quién aprueba y cuántos puntos de la compuerta faltan.

### B. Levantamiento (núcleo)

- **CA-05. Proyecto.** Los 13 campos de la hoja «Proyecto». Nombre del proyecto, ubicación, fecha de inicio,
  Gerente de Proyecto de Tecnología y Sponsor **son los datos generales del proyecto** (un solo dato, editable
  desde aquí o desde «Editar datos»). Planta, capacidad (número), tipos (una o varias casillas; en Excel unidos
  con « + »), modalidad, n.º de secciones (solo si es parcial), representantes de Operaciones y EPC, PID y
  versión son propios de la planta.
- **CA-06. Fechas.** Las 8 fechas clave con su paso, qué compromete, «¿Recibida?» (automática), quién la entregó
  y cuándo se recibió.
- **CA-07. Cuestionario.** Las 45 preguntas respondibles por bloques A–H; A1, A2 y A6 se toman de «Proyecto»;
  G1–G3 muestran el conteo de «Personal y equipos». Listas con las opciones oficiales y «otro texto». Las
  preguntas dependientes (B2–B4 de B1, D18 de D17, E2–E4 de E1, F2–F4 de F1) se atenúan si la principal es «No».
- **CA-08. Checklist.** Los 12 pasos con sus 141 puntos (tipo, rol sugerido editable, nombre, fecha compromiso,
  fecha real, ☐/☑/N/A, notas), su avance, sus fechas clave en el encabezado y quién aprueba. Una compuerta está
  **lista** cuando todos sus puntos «Compuerta» están en ☑ o N/A. Se puede trabajar un paso posterior con una
  compuerta pendiente, pero se avisa.
- **CA-09. Resumen.** Avance del Checklist = ☑/(☑+☐); compuertas listas de 12; respuestas de 45; fechas de 8;
  requerimientos confirmados y por confirmar de prioridad Alta; trazabilidad; equipos; personas; tickets
  abiertos e incompletos; firmas. Mismas fórmulas que la hoja «Resumen».

### C. Levantamiento (fase B, en la misma versión)

- **CA-10. Requerimientos.** Filas editables (área, texto, origen, prioridad, verificación, «¿La planta lo
  tendrá?», responsable, fecha, 5 marcas de trazabilidad, evidencia, notas), con agregar, quitar y filtros; tope
  200. Al responder «No» (o «Ninguno», «No tendrán sala de juntas») a un servicio, los requerimientos «Por
  confirmar» cuyo origen solo cita preguntas en «No» pasan solos a «No» y vuelven a «Por confirmar» si cambia la
  respuesta; lo marcado a mano no se toca. Se avisa cuántos cambiaron.
- **CA-11. Equipos** (≤ 80) y **Personal y equipos** (≤ 30): columnas de la hoja; cantidades y puertos solo
  admiten enteros; la fecha requerida posterior a la entrada de colaboradores se marca con texto.
- **CA-12. Tickets técnicos** (≤ 50): estructura oficial (ID en Esfera, fecha, solicitante, razón, IP origen, IP
  destino, red, puertos, información adicional, estado, fecha de atención, encargado, proveedor solo si es
  externo) con «¿Completo?» y lo que falta.
- **CA-13. Supuestos** (≤ 30), **Aprobaciones** (≤ 10 firmas) y **Cambios** (≤ 15).

### D. Guardado, publicación y errores

- **CA-14.** El levantamiento se guarda como un documento, con borrador automático (principio 20): cerrar la app
  no pierde lo tecleado. Cada guardado publica la copia; «Recuperar mis proyectos» restaura la planta completa.
- **CA-15.** La copia de una planta es de una versión nueva; una app anterior la lista como de versión más
  nueva. Las copias de proyectos sin planta no cambian. La base migra sin pérdida y con respaldo previo.
- **CA-16.** Datos inválidos (texto en un número, fecha imposible, tope excedido) no se guardan: el campo se
  marca con un mensaje en español. Un levantamiento dañado no esconde el proyecto: se dice el motivo.
- **CA-17.** La planta de otra persona se ve en el Tablero y en su ficha en solo lectura (avance, paso,
  compuertas, fechas clave).

### E. Excel

- **CA-18.** «Exportar a Excel» de una planta produce el libro con las 14 hojas (Instrucciones, Resumen,
  Proyecto, Fechas, Cuestionario, Requerimientos, Equipos, Personal y equipos, Tickets técnicos, Supuestos,
  Checklist, Aprobaciones, Cambios, Listas), con encabezados, fórmulas, validaciones y protección de la
  plantilla oficial, más la hoja oculta `_meta` (tipo `plantas-levantamiento`, principio 3b).
- **CA-19.** Un libro de Levantamiento dentro de la carpeta del equipo no se cuenta como proyecto en el Tablero:
  se lista con su motivo (principio 11), y el proyecto se ve por su copia publicada.

### F. Los datos fluyen (criterio de éxito)

- **CA-20.** Las 8 fechas clave aparecen en las «Fechas clave» del cronograma con su nombre oficial; se corrigen
  en el Levantamiento (en el cronograma quedan marcadas «del Levantamiento» y sin editar su nombre ni su fecha
  planificada; la fecha real y la actividad ligada sí).
- **CA-21.** La fecha de COD es el fin planificado del proyecto; la fase PULSE se deriva del paso actual
  (paso 1 → Inicio; 2–7 → Planificación; 8–9 → Ejecución; 10–11 → Despliegue; 12 → Cierre).
- **CA-22.** En el Tablero del portafolio la planta aparece con su avance (el del cronograma si tiene tareas; si
  no, el del Checklist, con su origen), su salud (una fecha clave vencida cuyo paso no tiene la compuerta lista
  pone «Atención»), y «siguiente compuerta» en el lugar del próximo PC, sin contar como «sin clasificar».
- **CA-23.** Una transferencia aún sin guardar nace prellenada: sistema = planta, Go Live = COD, líder técnico =
  Gerente de Proyecto de Tecnología, responsable de tecnología operativa = representante de Operaciones,
  modalidad y secciones = las de la planta.
- **CA-24.** El Gerente, el Sponsor, el nombre y la ubicación se escriben una vez: ninguna pantalla de la planta
  los vuelve a pedir.

## Suposiciones tomadas (autopiloto)

Todas son revisables; su copia en la cola de decisiones está en
[el progreso](../progress/plantas-levantamiento.md).

| ID | Suposición | Base |
|---|---|---|
| S1 | RAID se conserva en las plantas; Hitos, Pruebas y Beneficios se ocultan. | El paso 2.5 pide riesgos principales y RAID alimenta salud y Tablero; los hitos son las fechas clave y el cronograma, las pruebas el paso 10. |
| S2 | La planta nace con cronograma activado y sin las 4 tareas macro. | La precarga de actividades está diferida; las macro PULSE no son los 12 pasos. |
| S3 | «45 preguntas» = las respondibles (48 filas menos G1–G3, que son conteos). | Fórmula «de 45» de la hoja «Resumen». |
| S4 | Fase PULSE derivada del paso actual (tabla de CA-21). | La planta no tiene PC; el Tablero agrupa por fase. |
| S5 | La compuerta no bloquea la captura de pasos siguientes; solo avisa. | El libro actual no bloquea; bloquear impediría registrar trabajo ya hecho. |
| S6 | La transferencia solo se prellena antes de guardarse por primera vez; después no se sobrescribe. | No pisar lo capturado por la persona. |
| S7 | Los requerimientos, equipos y demás filas son editables por completo (también los textos de catálogo de requerimientos), como en el dashboard actual. | Paridad con la herramienta de referencia. |
| S8 | La app incluye la plantilla oficial en blanco (sin datos personales) para exportar con el mismo formato; sus textos quedan en el repositorio público. | El encargo exige los textos oficiales en la app y el mismo formato. |
| S9 | El botón «Importar desde Excel» no se muestra en una planta. | No se importa (encargo). |
| S10 | Sin aprobaciones en la app: las firmas son registro (nombre, fecha, ☑), como en el libro. | Un solo dueño; no hay usuarios aprobadores. |

## Diferido

Precarga del cronograma con las actividades de los 12 pasos (decisión del encargo) · Reporte de plantas ·
Frente SAP · Transición a Operaciones · importar un libro de Levantamiento existente.
