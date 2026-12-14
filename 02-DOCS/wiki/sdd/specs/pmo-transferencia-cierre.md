---
type: spec
title: Spec — Núcleo PMO · Transferencia y Cierre del proyecto
description: QUÉ y PORQUÉ de la transferencia a Operaciones y el cierre de un proyecto dentro de la app — datos de la entrega, fases o módulos, paquete de verificación, pendientes, contratos y servicios, indicadores, firmas y lecciones, el veredicto del acta, las dos actas en PDF y la exportación del libro 27.
tags: [sdd, spec, pmo, transferencia, cierre]
timestamp: 2026-12-11T15:00:00Z
topic: sdd
slug: pmo-transferencia-cierre
status: implemented
branch: claude/transferencia-cierre-final
---

# Spec — Núcleo PMO · Transferencia y Cierre del proyecto

> Slug: `pmo-transferencia-cierre` · Estado: aprobada por el responsable el 2026-12-11 («Apruebo la spec»); *clarify* cerrado el 2026-12-11; boceto y páginas del principio 24 (a)(b)(c) aprobados el 2026-12-11 · Creado: 2026-12-11
> Hereda: [constitución](../constitution.md) v2.1.1 (3a, 3b, 4a, 4b, 7, 8a, 9, 11, 16, 17, 19, 20, 22, 24).
> Spec del Núcleo PMO: la 3.ª de las 4 decididas el 2026-12-02 y la **última de la v1.0** (decisión del 2026-12-10).
> Ya existen `pmo-proyecto`, `pmo-importacion`, `pmo-portafolio` y `pmo-cronograma`.
> Fuentes de reglas, leídas el 2026-12-11: [paquete de contexto](../../../raw/paquete-contexto-pulse-app-pmo.md)
> §3.3 y §4.7, y los archivos reales de la carpeta PULSE_CMI: el libro 27 (`27_PULSE_Transferencia_Hoja_de_Datos.xlsx`),
> el dashboard 28 (`28_PULSE_Dashboard_de_Transferencia_y_Cierre.html`), las plantillas 07 (Acta de Aceptación y
> Transición) y 08 (Cierre de Proyecto) y el árbol `Estructura_Carpetas_Entregables_Transferencia`. Cuando el paquete
> y los archivos difieren, mandan los archivos (ver *Puntos a clarificar*).

## Problema y por qué

Al final de un proyecto, el gerente entrega a Operaciones lo construido y luego cierra el proyecto (Fase 5
Despliegue y Fase 6 Cierre, Puntos de Control PC5 y PC6). Hoy eso vive fuera de la app, en el libro 27 y el
dashboard 28, un archivo por proyecto. Tiene tres costos:

- **Se copian datos.** Nombre, tipo y gerente del proyecto se copian al libro 27 con el módulo «Datos del
  portafolio», y el resto se escribe otra vez a mano (patrocinador, ubicación).
- **El cierre no vuelve.** Si el acta se puede firmar, cuántos puntos críticos faltan o qué contratos vencen no
  llega al proyecto ni al Tablero. La PMO no ve qué proyectos están listos para cerrar sin abrir cada libro
  (paquete §7, duda 7).
- **No hay respaldo.** El libro 27 vive en el equipo de cada persona, fuera de la base y de la copia publicada
  (principios 3a, 4a y 4b).

## Qué pasa si no lo construimos (costo de no construirlo)

- La v1.0 sale sin la parte final del ciclo de vida: cada gerente sigue usando el libro 27 y el dashboard 28 en
  paralelo a la app, con los datos del proyecto copiados.
- El Tablero sigue sin mostrar el estado de cierre: un proyecto con 28 puntos críticos pendientes se ve igual
  que uno listo para firmar.
- Los contratos y garantías que se entregan a Operaciones (y sus fechas de vencimiento) quedan en un archivo
  suelto, sin respaldo en la carpeta del equipo.
- **El costo es bajo en el corto plazo:** el responsable confirmó el 2026-12-11 que **ningún proyecto** pasará por
  transferencia pronto. El costo real es dejar la v1.0 incompleta frente al alcance decidido el 2026-12-10.

## La alternativa más barata

1. **No construirla:** seguir con el libro 27 y el dashboard 28 y cerrar la v1.0 ya. No cuesta nada y funciona
   (hubo una prueba real con Tecales). No alcanza porque el cierre sigue sin llegar al proyecto ni al Tablero, y el
   libro sigue sin respaldo.
2. **Solo leer el libro 27** y mostrar el veredicto en el proyecto y el Tablero. Es barata, pero deja el libro como
   fuente y contradice 3b (Excel solo para exportar e importar).
3. **Solo lo de la firma** (paquete, pendientes, firmas y veredicto), dejando contratos, indicadores y lecciones
   para después. Sale antes, pero la entrega a Operaciones queda incompleta.

El responsable eligió el 2026-12-11 la versión **completa, dentro del proyecto**, sin importar libros 27
existentes. *Objeción registrada:* la transferencia ocurre una vez por proyecto, nadie la usará pronto y el
tamaño se parece al del cronograma; el responsable decidió seguir porque la v1.0 es «la app completa sin plantas
nuevas» (2026-12-10).

## Objetivos

- Capturar y mantener la transferencia y el cierre de un proyecto **en la app, dentro del proyecto**: misma base
  local, misma copia publicada y misma recuperación.
- Partir de la **plantilla PULSE del libro 27**: los 44 puntos de verificación en 7 grupos (28 críticos), los 10
  contratos y servicios típicos, las 6 firmas y la carpeta sugerida de cada punto.
- Calcular con las reglas PULSE el avance del paquete, los críticos pendientes, los pendientes por severidad, los
  contratos por vencer y vencidos, los servicios entregados sin monitoreo, las actas y firmas, la variación del
  costo y los dos veredictos: **«¿Se puede firmar el Acta de Transferencia?»** y **«¿Se puede firmar el Acta de
  Aceptación Final?»**.
- **No copiar lo que el proyecto ya sabe:** nombre, ID, tipo, ubicación, gerente y patrocinador salen del
  proyecto; el «cumplimiento del cronograma» sale del cronograma cuando existe.
- Mostrar el estado de cierre en el proyecto y en el **Tablero**, sin cerrar el proyecto por su cuenta.
- Imprimir en PDF las **dos actas** que hoy imprime el dashboard 28.
- Exportar la transferencia y el cierre a un Excel con el formato del libro 27.

## Fuera de alcance

- **Importar libros 27** existentes (decisión del 2026-12-11: nadie tiene uno lleno). Se puede agregar después
  como spec de importación (3b).
- **Cerrar el proyecto o aprobar PC5 y PC6 automáticamente.** El estado «Cerrado» y las decisiones de los Puntos de
  Control siguen siendo manuales, en la matriz de `pmo-proyecto`.
- **El documento de Cierre de Proyecto (plantilla 08)** en PDF: sigue en Word. Tampoco la Decisión ni el Modo de
  aprobación de las plantillas 07 y 08 dentro de esta pestaña: ya viven en la matriz de Puntos de Control.
- **Confirmación de beneficios PC7** (línea base, meta y valor real): ya vive en Beneficios de `pmo-proyecto`.
- **Crear carpetas** en el disco o en SharePoint, adjuntar o abrir evidencias: la «carpeta sugerida» y la
  «evidencia» son texto.
- Umbrales, metas o semáforos para los indicadores de cierre (el libro 27 no los tiene).
- **Permisos** por persona o rol, **Tutorial** y **plantas nuevas** (fuera de la v1.0).
- Enviar actas por correo, firmas electrónicas o recordatorios de vencimiento de contratos.

## Usuarios y contexto

- **Gerente de proyecto:** al acercarse el Go-Live captura la entrega, avanza el paquete con su equipo, registra
  pendientes y contratos, y recoge las firmas. Trabaja en su base, como en el resto de la app.
- **PMO (el responsable):** en el Tablero ve qué proyectos están en transferencia, cuáles pueden firmar el acta y
  qué contratos vencen, para decidir el PC6.
- **Operaciones, Ciberseguridad, Patrocinador y Comité:** no usan la app; reciben y firman las actas impresas.

## Qué podrá hacer el usuario

El dueño del proyecto (la persona en cuya base está) puede, en una pestaña **«Transferencia y cierre»** del
proyecto:

1. **Datos de la entrega:** ver los datos que vienen del proyecto (ID, nombre, tipo, ubicación, gerente,
   patrocinador) y capturar el sistema o servicio entregado, la modalidad (Parcial o Definitiva), la fecha de
   Go-Live, quiénes entregan (líder técnico TI/OT, líder de Ciberseguridad), quiénes reciben (dueño del servicio,
   responsable de soporte y mantenimiento, responsable técnico de operación) y la versión y fecha del documento.
2. **Fases o módulos de entrega:** con modalidad Definitiva, una sola fila «Proyecto completo»; con Parcial,
   agregar, editar y quitar fases con alcance, fechas de transferencia y Go-Live, estado (Por entregar, En
   transferencia, Entregada), Acta de Transferencia firmada y su fecha, aceptación (Sin condiciones o Con
   pendientes registrados), Acta de Aceptación Final firmada y su fecha.
3. **Paquete de verificación:** marcar cada punto como pendiente, cumplido o N/A; cambiar si es crítico;
   asignar responsable, fase, fecha, evidencia, notas y carpeta sugerida; agregar o quitar puntos y grupos; filtrar
   por texto, grupo, estado y «solo críticos».
4. **Pendientes (punch list):** agregar, editar, cerrar y quitar pendientes con severidad, fase, responsable,
   fecha compromiso, impacto, estado, fecha de cierre y notas.
5. **Contratos y servicios:** agregar, editar y quitar contratos, garantías y servicios con tipo, proveedor,
   fechas, SLA, contacto 24/7 y, para los servicios con monitoreo, clase, capacidad, fecha de entrega y alta en
   monitoreo.
6. **Cierre y firmas:** capturar los indicadores al cierre, las 6 firmas (rol editable, nombre, fecha y firmado) y
   las lecciones aprendidas.
7. **Ver el Resumen** calculado y los dos veredictos.
8. **Imprimir** el Acta de Transferencia a Operaciones o el Acta de Aceptación Final en PDF.
9. **Exportar** la transferencia y el cierre a Excel.

Un proyecto sin transferencia empieza con la plantilla PULSE al abrir la pestaña por primera vez. Quien solo ve el
proyecto en el Tablero (copia publicada de otra persona) lo ve en solo lectura.

## Qué resultado obtiene

- La pestaña sigue el **boceto aprobado por el responsable el 2026-12-11**
  ([`pmo-transferencia-cierre-boceto.md`](../progress/pmo-transferencia-cierre-boceto.md); mismo
  camino que los bocetos de `pmo-proyecto` y `pmo-cronograma`, con la identidad de CMI aprobada el 2026-12-05).
- El Resumen muestra los mismos indicadores y los mismos textos de veredicto que la hoja Resumen del libro 27 y el
  dashboard 28 (ver *Comportamiento*), con los ejemplos numéricos de los criterios de aceptación como referencia.
- Las dos actas en PDF tienen las secciones que hoy imprime el dashboard 28 (ver *Comportamiento*).
- El Excel exportado abre en Excel con las hojas y encabezados del libro 27 y su hoja `_meta`.

## Qué debe respetar

### Condiciones previas

- **Principio 24:** antes del modelo de datos o de cualquier formato hay páginas aprobadas en `02-DOCS/wiki/pmo/`:
  (a) el modelo de la transferencia y el cierre con su plantilla (44 puntos, 7 grupos, 10 contratos, 6 firmas,
  carpetas sugeridas); (b) el formato del Excel exportado (libro 27); (c) los cambios a la copia publicada y al
  Tablero.
- **Boceto aprobado** de la pestaña, del Resumen y de las dos actas.

### Reglas heredadas

- **3a, 4a y 4b:** la transferencia vive en la base local, dentro del proyecto, viaja en la misma copia publicada
  y «Recuperar mis proyectos» la reconstruye. Cada guardado publica la copia, con las reglas de publicación segura
  del 2026-12-11 (nunca se pisa la copia de otra persona).
- **3b:** Excel solo para exportar; la app es la fuente. Esta spec no importa.
- **8a y 7:** la base migra sin perder datos; la copia publicada y el Excel del proyecto cambian de versión, con
  ejemplo en `fixtures/` y lectura de las versiones anteriores; TDD y ≥ 80 % de cobertura en las reglas.
- **11 y 17:** una copia publicada con transferencia inválida se lista con su motivo en español y no tumba el
  resto; su contenido se trata como entrada no confiable.
- **16:** la interfaz llega al disco solo por el puente mínimo y tipado; las operaciones nuevas (leer y guardar
  la transferencia, exportar, generar los PDF) se suman a ese contrato.
- **19 y 20:** WCAG 2.2 AA (teclado completo, foco visible, todo estado con texto o glifo); borrador y
  recuperación como el resto de la app.
- **22:** el Tablero sigue cargando 200 proyectos en ≤ 5 s aunque cada uno traiga su transferencia.
- **Sin topes de filas** (suposición validada de `pmo-proyecto`, 2026-12-02): la app no limita a 80 puntos, 60
  pendientes, 60 contratos, 12 fases, 12 grupos ni 15 lecciones; solo cumple el rendimiento.
- **Reglas de `pmo-proyecto` y `pmo-cronograma` sin cambios:** nivel, salud, Puntos de Control, avance y
  desviación se calculan igual.
- **Fecha de corte:** «hoy» en los vencimientos es la fecha local del equipo.
- **PDF** con la identidad de CMI, como el del cronograma. Funciona sin internet.

## Cómo lo demuestra

- Una prueba automática por criterio de aceptación, nombrada con su código (CT-xx); su salida queda en
  `progress/pmo-transferencia-cierre.md`.
- **Fecha fija:** toda prueba que depende de «hoy» corre con el reloj fijado en la fecha que dice el criterio.
- Ejemplos en `fixtures/` del Excel exportado, de la copia publicada nueva y de una base de la versión anterior
  para la migración.
- Una prueba que abre el Excel exportado y compara hojas y encabezados con los del libro 27.
- Una prueba de punta a punta con la app real: abrir la pestaña, marcar puntos, registrar un pendiente Alto, ver
  el veredicto cambiar, imprimir las dos actas y exportar.
- Revisión visual con capturas fechadas contra el boceto aprobado; recorrido solo con teclado; contraste
  verificado en las pruebas de punta a punta.

## Comportamiento

### Plantilla inicial

- 44 puntos T-01 a T-44 en los grupos Documentación técnica (10), Operación y soporte (5), Ciberseguridad y
  accesos (6), Garantías y soporte (4), Monitoreo y continuidad (5), Infraestructura y entornos (4) y Cierre
  administrativo y financiero (10); 28 críticos; todos pendientes; cada uno con su carpeta sugerida del árbol de
  entregables. El texto exacto de cada punto se fija en la página del modelo (condición previa a).
- 10 contratos C-01 a C-10 (tres «Servicio con monitoreo»: Principal, Redundante y Temporal, con monitoreo «No»).
- 6 firmas: Gerente de proyecto (Entrega), Líder de Ciberseguridad (Entrega), Dueño del servicio de Operaciones
  (Recibe), Responsable de soporte y mantenimiento (Recibe), Sponsor Ejecutivo (Visto bueno) y PMO / Comité
  Directivo (Cierre).
- Una fase «Proyecto completo», en estado Por entregar.

### Cálculos (iguales a la hoja Resumen del libro 27 y al dashboard 28)

- **Puntos activos** = puntos con estado distinto de N/A. **Avance del paquete** = cumplidos ÷ activos (0 % si no
  hay activos), en entero.
- **Críticos pendientes** = críticos activos − críticos cumplidos.
- **Pendientes abiertos** = los que no están Cerrados, por severidad Alta, Media y Baja.
- **Contratos por vencer** = fin entre hoy y hoy + 90 días, ambos incluidos; **vencidos** = fin antes de hoy. Un
  contrato sin fecha de fin no cuenta en ninguno de los dos.
- **Servicios entregados sin monitoreo** = servicios con monitoreo con fecha de entrega y monitoreo distinto de
  N/A, menos los que están en monitoreo («Sí»).
- **Modalidad:** «Entrega parcial», «Entrega definitiva (one-shot)» o «Modalidad por definir».
- **Actas de Transferencia firmadas** contra fases o módulos; **firmas recogidas** contra 6.
- **Avance por grupo** (cumplidos ÷ activos) y **por fase** (estado, fecha de transferencia, pendientes abiertos,
  acta).
- **Variación del costo** = costo real ÷ presupuesto aprobado − 1; vacía si el presupuesto falta o vale 0.

### Los dos veredictos

- **Acta de Transferencia:** «SÍ: se puede firmar» cuando hay al menos un crítico activo, no quedan críticos
  pendientes y no hay pendientes Altos abiertos; agrega « (con pendientes registrados)» si queda cualquier pendiente
  abierto. Si no: «NO todavía · puntos críticos sin cumplir: N · pendientes de severidad Alta abiertos: M», y si no
  hay ningún crítico activo, el motivo lo dice.
- **Acta de Aceptación Final:** «SÍ: se puede firmar» cuando hay al menos una fase, **todas** las fases tienen el
  Acta de Transferencia firmada, hay al menos un crítico activo, no quedan críticos pendientes sin contar el punto
  del Acta de Aceptación Final y no hay pendientes Altos abiertos; agrega « (con observaciones menores
  registradas)» si queda cualquier pendiente abierto. Si no, «NO todavía» con cada motivo y su número.
- **El punto del Acta de Aceptación Final** es el que la plantilla trae como T-36. Se reconoce por ser ese punto
  de la plantilla, no por su número ni su texto: si se quita, no se excluye ningún otro punto; si deja de ser
  crítico, simplemente no cuenta entre los críticos.

### Ayudas al capturar (las del dashboard 28)

- Al cerrar un pendiente sin fecha de cierre, se pone la de hoy.
- Un contrato nuevo de tipo «Servicio con monitoreo» empieza con monitoreo «No»; al marcar «Sí» sin fecha de
  alta, se copia la fecha de entrega del servicio.
- IDs consecutivos por tipo: T-nn, P-nn y C-nn; nunca se reutiliza un ID quitado.
- Con modalidad Definitiva solo existe «Proyecto completo»; al pasar a Parcial se pueden agregar fases.

### Datos que vienen del proyecto

- ID, nombre, tipo, ubicación, gerente de proyecto y patrocinador (= Sponsor Ejecutivo) se muestran desde el
  proyecto y no se capturan aquí; si cambian en el proyecto, cambian aquí.
- **Cumplimiento del cronograma:** si el proyecto tiene cronograma **con línea base**, se calcula y no se edita:
  duración de la línea base ÷ (duración de la línea base + desviación) × 100, redondeado a entero. La duración de la
  línea base son los días entre el menor inicio y el mayor fin de la línea base; la desviación es la que ya calcula
  `pmo-cronograma` (fin del proyecto menos el mayor fin de la línea base, en días). Terminar antes da más de 100 %.
  Sin cronograma, sin línea base o con una duración que no sea positiva, se captura a mano.
- Los indicadores en % se capturan de 0 a 100.

### Regreso al proyecto y al Tablero

- El encabezado del proyecto muestra, si la transferencia empezó, el veredicto del Acta de Transferencia y los
  críticos pendientes.
- El Tablero muestra por proyecto: avance del paquete, críticos pendientes, pendientes Altos abiertos, contratos
  por vencer y vencidos, y los dos veredictos, con filtro «listos para firmar».
- La app **avisa** (texto, no color solo) cuando el Acta de Aceptación Final se puede firmar y el proyecto no está
  «Cerrado»; no cambia el estado ni el PC6.

### Imprimir las actas

- **Acta de Transferencia a Operaciones:** datos de la entrega; fases; paquete por grupo con su avance y los
  críticos marcados; pendientes; declaración de aceptación; casillas «Aceptado sin condiciones / con pendientes
  registrados» con el veredicto; las 6 firmas.
- **Acta de Aceptación Final:** datos del proyecto; antecedentes por fase; periodo de garantía o estabilización
  (en blanco, para llenar a mano); verificación (cumplidos, actas, críticos, pendientes por severidad, firmas,
  lecciones); críticos sin cumplir; observaciones abiertas; puntos de Cierre administrativo y financiero;
  indicadores al cierre; garantías y servicios vigentes; declaración de aceptación final; casillas; las 6 firmas
  en blanco.
- Se puede imprimir aunque el veredicto diga «NO todavía»: el acta lo muestra.

### Exportar

- Un `.xlsx` con las hojas del libro 27 (Instrucciones, Resumen, Entrega, Fases, Paquete, Pendientes, Contratos y
  servicios, Cierre y firmas, Listas), sus encabezados en la fila 5, su hoja `_meta` y los porcentajes guardados
  como porcentaje real (98 se ve 98 %).

### Casos de borde y errores

- Todos los críticos en N/A: el acta no se puede firmar y el motivo lo dice.
- Una fecha inválida o un fin antes del inicio en un contrato: no se acepta y se dice por qué, en español.
- Quitar una fase que tiene puntos o pendientes asignados: se pide confirmación y esos quedan sin fase.
- Quitar un grupo con puntos: no se permite mientras tenga puntos.
- Una copia publicada con la transferencia ilegible: el Tablero lista el motivo y muestra el resto del proyecto.

## Criterios de aceptación

- **CT-01** Dado un proyecto sin transferencia, cuando se abre la pestaña «Transferencia y cierre», entonces hay
  44 puntos (28 críticos) en 7 grupos, 10 contratos, 6 firmas y una fase «Proyecto completo», y el avance es 0 %.
- **CT-02** Dada la plantilla con 4 puntos en N/A (ninguno crítico) y 20 cumplidos, cuando se muestra el Resumen,
  entonces hay 40 puntos activos y el avance es 50 %.
- **CT-03** Dados 28 críticos activos con 27 cumplidos, cuando se muestra el Resumen, entonces críticos pendientes
  vale 1 y el veredicto dice «NO todavía · puntos críticos sin cumplir: 1 · pendientes de severidad Alta abiertos: 0».
- **CT-04** Dados todos los críticos cumplidos y un pendiente Media abierto, cuando se muestra el veredicto,
  entonces dice «SÍ: se puede firmar (con pendientes registrados)».
- **CT-05** Dados todos los críticos cumplidos y un pendiente Alta abierto, cuando se muestra el veredicto,
  entonces dice «NO todavía» con «pendientes de severidad Alta abiertos: 1».
- **CT-06** Dados todos los críticos en N/A, cuando se muestra el veredicto, entonces es «NO todavía» y dice que no
  hay puntos críticos activos.
- **CT-07** Con hoy 2027-03-01, dados contratos con fin 2027-03-01, 2027-05-30, 2027-05-31 y 2027-02-28, cuando se
  muestra el Resumen, entonces por vencer vale 2 (los dos primeros) y vencidos vale 1; un quinto contrato sin fecha
  de fin no cambia ninguno de los dos.
- **CT-08** Dados tres servicios con monitoreo: entregado y «Sí», entregado y «No», y sin fecha de entrega,
  cuando se muestra el Resumen, entonces entregados vale 2 y sin monitoreo vale 1.
- **CT-09** Dada modalidad vacía, Parcial o Definitiva, cuando se muestra el Resumen, entonces la etiqueta es
  «Modalidad por definir», «Entrega parcial» o «Entrega definitiva (one-shot)».
- **CT-10** Dados presupuesto aprobado 100.000 y costo real 105.000, cuando se muestra Cierre y firmas, entonces la
  variación es +5,0 %; con presupuesto 0 o vacío, la variación queda vacía.
- **CT-11** Dadas dos fases con el Acta de Transferencia firmada solo en una, críticos cumplidos salvo T-36 y sin
  pendientes Altos, cuando se muestra el veredicto final, entonces es «NO todavía» con «actas de transferencia sin
  firmar: 1».
- **CT-12** Dadas todas las actas de transferencia firmadas, solo T-36 pendiente entre los críticos y un pendiente
  Baja abierto, cuando se muestra el veredicto final, entonces dice «SÍ: se puede firmar (con observaciones menores
  registradas)».
- **CT-12b** Dadas todas las actas de transferencia firmadas, sin pendientes y con el punto del Acta de Aceptación
  Final quitado y los demás críticos en N/A, cuando se muestra el veredicto final, entonces es «NO todavía» y dice
  que no hay puntos críticos activos.
- **CT-13** Dado un pendiente que pasa a Cerrado sin fecha de cierre, con hoy 2027-03-01, cuando se guarda,
  entonces su fecha de cierre es 2027-03-01.
- **CT-14** Dado un contrato «Servicio con monitoreo» con fecha de entrega 2027-02-10, cuando se marca «Sí» sin
  fecha de alta, entonces la fecha de alta queda 2027-02-10.
- **CT-15** Dado un punto agregado tras quitar T-44, cuando se crea, entonces su ID es T-45.
- **CT-16** Dado un proyecto con nombre, tipo, ubicación, gerente y patrocinador, cuando se abren los datos de la
  entrega, entonces se muestran esos valores sin poder editarlos ahí; al cambiar el gerente en el proyecto, cambia
  aquí.
- **CT-17** Dado un cronograma cuya línea base dura 200 días y con desviación de +20 días, cuando se abre Cierre y
  firmas, entonces el cumplimiento del cronograma vale 91 % y no se puede editar; con desviación de −10 días vale
  105 %; sin cronograma o sin línea base, se captura de 0 a 100.
- **CT-18** Dado un cambio en la transferencia, cuando se guarda, entonces la copia publicada incluye la
  transferencia y «Recuperar mis proyectos» la reconstruye igual.
- **CT-19** Dada una base de la versión anterior, cuando se abre con la nueva versión, entonces la migración no
  pierde datos y los proyectos no tienen transferencia hasta abrir la pestaña.
- **CT-20** Dados 200 proyectos publicados, cada uno con transferencia de 80 puntos, 60 pendientes y 60 contratos,
  cuando se abre el Tablero, entonces carga en ≤ 5 s.
- **CT-21** Dado un proyecto cuyo veredicto final es «SÍ» y que no está «Cerrado», cuando se abre el proyecto,
  entonces se muestra un aviso con texto, y el estado y el PC6 no cambian.
- **CT-22** Dados tres proyectos publicados, uno listo para firmar el Acta de Transferencia, cuando se filtra el
  Tablero por «listos para firmar», entonces aparece solo ese, con su veredicto en texto.
- **CT-23** Dado un proyecto con transferencia, cuando se imprime cada acta, entonces se genera un PDF con las
  secciones listadas en *Imprimir las actas* y el veredicto vigente, también si dice «NO todavía».
- **CT-24** Dado un proyecto con transferencia, cuando se exporta, entonces el `.xlsx` tiene las 9 hojas del libro
  27 con sus encabezados en la fila 5, una hoja `_meta` válida, y una disponibilidad de 98 se ve 98 % en Excel.
- **CT-25** Dada una copia publicada con la transferencia ilegible, cuando se abre el Tablero, entonces el proyecto
  se muestra con un motivo en español para la transferencia y los demás proyectos no cambian.
- **CT-26** Dada la pestaña, cuando se recorre solo con teclado, entonces se llega a cada control con foco visible
  y cada estado (cumplido, N/A, crítico, vencido, veredicto) tiene texto o glifo.
- **CT-27** Dado un cierre inesperado de la app tras editar un punto, cuando se vuelve a abrir, entonces se pierde
  como mucho el último campo editado.
- **CT-28** Dada una fase con dos pendientes asignados, cuando se quita y se confirma, entonces los pendientes
  quedan sin fase; quitar un grupo con puntos no se permite.
- **CT-29** Dado un contrato con fin antes del inicio, cuando se guarda, entonces no se acepta y el mensaje lo
  explica en español.

## Puntos a clarificar

- ~~**pregunta abierta** *(bloquea `plan`)* — ¿El responsable aprueba el boceto de la pestaña, del Resumen y de las
  dos actas?~~ **Resuelta el 2026-12-11:** boceto aprobado (52 estados, D1…D15) y páginas del principio 24 aprobadas:
  [modelo](../../pmo/modelo-transferencia-cierre.md), [formato Excel](../../pmo/formato-excel-transferencia.md),
  [cambios en copia y Tablero](../../pmo/cambios-copia-y-tablero-transferencia.md). Q-1 decidida: copia v2 hasta abrir
  la pestaña por primera vez; entonces sube a v3.
- ~~**pregunta abierta** — Fórmula del «cumplimiento del cronograma».~~ **Resuelta el 2026-12-11:** duración de la
  línea base ÷ (duración de la línea base + desviación) × 100 (ver *Datos que vienen del proyecto* y CT-17).
- **suposición tomada** *(validada 2026-12-11)* — Presupuesto aprobado sale del proyecto (ya existe para el nivel y la salud) y no se
  captura aquí; el costo real se captura al cierre. *Base:* no copiar lo que el proyecto ya sabe. *Riesgo:* si el
  presupuesto del proyecto y el del acta difieren a propósito, habría que separarlos.
- **suposición tomada** *(validada 2026-12-11)* — Los indicadores en % se capturan de 0 a 100 y se exportan como porcentaje real.
  *Base:* la ayuda del libro 27 pide 0 a 100, pero su formato espera 0 a 1, así que hoy 98 se ve 9800 %
  (discrepancia del archivo real). *Riesgo:* bajo.
- **suposición tomada** *(validada 2026-12-11)* — Los grupos del paquete son editables (agregar y renombrar), como la hoja Listas del libro
  27. *Base:* el dashboard 28 permite «+ Grupo nuevo». *Riesgo:* bajo.
- **suposición tomada** *(validada 2026-12-11)* — El Tablero solo agrega indicadores y un filtro; no cambia la salud del proyecto. *Base:*
  «Mostrar y avisar» (2026-12-11) y reglas de salud de `pmo-proyecto` sin cambios. *Riesgo:* si la PMO quiere que
  un vencido afecte la salud, es un cambio a `pmo-proyecto`.
- **suposición tomada** *(validada 2026-12-11)* — La transferencia de un proyecto se crea al abrir su pestaña por primera vez, no al crear
  el proyecto. *Base:* la mayoría de los proyectos tarda meses en llegar ahí; el Tablero no debe mostrar 44 críticos
  pendientes en proyectos que ni empezaron. *Riesgo:* bajo.
- **suposición tomada** *(validada 2026-12-11)* — El ID del proyecto aparece en los datos de la entrega y en las actas. *Base:* el libro 27
  no tiene campo de ID (solo «Nombre o PID») y en la app todo proyecto tiene uno. *Riesgo:* ninguno.
- **suposición tomada** *(validada 2026-12-11)* — Un proyecto «En pausa» o «Cerrado» sigue pudiendo editar su transferencia.
  *Base:* `pmo-proyecto` sigue calculando todo en esos estados; las actas finales suelen firmarse después de cerrar.
  *Riesgo:* bajo.
- **suposición tomada** *(validada 2026-12-11)* — Exportar e imprimir solo están disponibles cuando la transferencia ya empezó
  (la pestaña se abrió al menos una vez). *Base:* antes no hay nada que entregar. *Riesgo:* ninguno.
- **suposición tomada** *(validada 2026-12-11)* — El Excel del proyecto (el de `pmo-proyecto` e `importacion`) no cambia: la
  transferencia se exporta solo en su propio libro 27. *Base:* no se importa el 27 (2026-12-11), así que no hace
  falta viajar en el Excel del proyecto. *Riesgo:* bajo; la copia publicada sí la lleva (4b).
- **suposición tomada** *(validada 2026-12-11)* — Las firmas marcadas no cambian ningún veredicto (igual que en el dashboard
  28): son registro. *Base:* el libro 27 y el 28 no las usan en el cálculo. *Riesgo:* bajo.
- **suposición tomada** *(validada 2026-12-11)* — No hay «reiniciar transferencia» en esta versión; para empezar de cero se
  marcan o quitan puntos a mano. *Base:* nadie lo pidió y borra trabajo. *Riesgo:* bajo.
- **decisión diferida** — Importar libros 27 existentes (2026-12-11).
- **decisión diferida** — PDF del documento de Cierre (plantilla 08), Decisión y Modo de aprobación dentro de las
  actas, y «Equipo del proyecto liberado» (punto de la plantilla 08 sin equivalente en los 44).
- **área no formulable** — Si la PMO querrá un reporte consolidado de contratos por vencer de todos los proyectos
  (Operaciones podría pedirlo). Hoy el Tablero cuenta; no lista.

## Aclaraciones

| Fecha | Pregunta | Decisión | Porqué |
|---|---|---|---|
| 2026-12-11 | ¿Cómo se calcula el cumplimiento del cronograma con cronograma en la app? | Duración de la línea base ÷ (duración de la línea base + desviación) × 100; a mano sin línea base | Al cierre el avance global casi siempre es 100 % y no mide el plazo; la desviación ya la calcula `pmo-cronograma`. |
| 2026-12-11 | ¿Se validan las 11 suposiciones? | Sí, las 11 («sí a las 11») | El responsable las revisó en el chat. |
| 2026-12-11 | ¿Cuándo existe la transferencia de un proyecto: al abrir la pestaña o al guardar? | Al abrir se muestra la plantilla **sin guardar**; «empezó» = guardada al menos una vez; exportar e imprimir se habilitan al guardar | Coherente con el boceto aprobado (D2: nada se guarda hasta «Guardar transferencia»); matiza la suposición «se crea al abrir» y «se abrió al menos una vez» (plan D-6). |
| 2026-12-11 | ¿Leer y guardar la transferencia son operaciones nuevas del contrato? | No: usan `projects.get` y `projects.update` con la sección `transfer`; las nuevas son solo exportar Excel y exportar PDF | Mismo camino de guardado que el resto del proyecto (plan D-1); el contrato crece de 31 a 33 operaciones. |

## Revisiones

| Fecha | Cambio | Pendiente |
|---|---|---|
| 2026-12-11 | Borrador escrito tras dos rondas con el responsable: alcance completo, sin importar el libro 27, mostrar y avisar, las 2 actas del 28, cumplimiento del cronograma calculado con respaldo. | Aprobación de la spec; *clarify*; boceto. |
| 2026-12-11 | Revisión en frío (aprobada) con 3 ajustes: el punto del Acta de Aceptación Final se reconoce por ser el de la plantilla; el veredicto final exige un crítico activo (CT-12b); un contrato sin fin no cuenta. El responsable aprueba la spec. | *Clarify*: fórmula del cumplimiento del cronograma; boceto. |
| 2026-12-11 | *Clarify* cerrado: fórmula (a) del cumplimiento del cronograma; 11 suposiciones validadas; estado `clarified`. | Boceto aprobado antes de `plan`; páginas de principio 24. |
| 2026-12-11 | Boceto y páginas del principio 24 (a)(b)(c) aprobados por el responsable; Q-1: copia v2 hasta abrir la pestaña, luego v3. Ya nada bloquea `plan`. | `plan` (decide Q-2…Q-4 y los detalles abiertos de las páginas). |
| 2026-12-11 | Plan aprobado; la fase `tasks` añade `branch: spec-pmo-proyecto` a la cabecera (requisito de `rsc` para tareas tier 2). | `analyze`; implementación por bloques. |
| 2026-12-11 | Aclaraciones M-2 y L-1 del análisis de coherencia (cuándo «empezó» la transferencia; operaciones del contrato). | Re-correr `analyze` tras las correcciones del plan y las tareas. |
| 2026-12-13 | Bloques A a F implementados y aprobados por el responsable; T446: los cambios aprobados se fusionaron en `formato-lectura-portafolio`, `importacion-excel` y `cambios-excel-proyecto-y-copia` (libro de transferencia, `transferDigest` y `transferIssue`, rechazo `TransferBook`, tabla de versiones con copia v3 y base v4). Q-6 cerrada con el texto de rechazo propuesto. | Prueba manual del responsable (T448) y cierre (T449). |
| 2026-12-13 | Implementada y cerrada: bloques A a G fusionados (PR 5, 6, 9 y 10 de `jakx11/Project-Management`); prueba manual del responsable «pasa»; R7 confirmado y R4 aceptado como está. | — |
