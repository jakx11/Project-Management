---
type: reference
title: Modelo de la transferencia y el cierre del proyecto (pmo-transferencia-cierre)
description: Modelo conceptual de la transferencia y el cierre: datos de la entrega, fases, paquete de 44 puntos en 7 grupos (28 críticos), pendientes, 10 contratos, indicadores, 6 firmas y lecciones; plantilla inicial literal, reglas de cálculo, IDs y ayudas. Condición previa (a) del principio 24.
tags: [pmo, transferencia, cierre, modelo, plantilla]
timestamp: 2026-12-11T19:00:00Z
status: approved
---

# Modelo de la transferencia y el cierre del proyecto

**Estado:** `approved — aprobada por el responsable el 2026-12-11` (principio 24 (a)). Con esta aprobación puede empezar `plan`.

Fuentes: spec [pmo-transferencia-cierre](../sdd/specs/pmo-transferencia-cierre.md), libro 27
(`27_PULSE_Transferencia_Hoja_de_Datos.xlsx`) y dashboard 28, leídos el 2026-12-11, y el boceto aprobado
[pmo-transferencia-cierre-boceto](../sdd/progress/pmo-transferencia-cierre-boceto.md). Los nombres de campo son
**conceptuales y provisionales** (sin SQL); el plan fija los definitivos. Formato del Excel:
[formato-excel-transferencia](formato-excel-transferencia.md). Copia publicada y Tablero:
[cambios-copia-y-tablero-transferencia](cambios-copia-y-tablero-transferencia.md).

## 1. Dónde vive

Una transferencia por proyecto, **dentro del proyecto** (misma base, misma copia publicada y misma recuperación).
Es **opcional**: un proyecto no la tiene hasta que se abre su pestaña por primera vez (suposición validada
2026-12-11); en ese momento se crea con la plantilla de §3. «Transferencia vacía» y «sin transferencia» son cosas
distintas: lo segundo es `transfer = ausente`.

## 2. Estructura

| Parte | Campos conceptuales | Notas |
|---|---|---|
| **Entrega** (`delivery`) | `system` (sistema, servicio o activo entregado) · `modality` (vacía, `Parcial`, `Definitiva`) · `goLive` (fecha) · `deliveredBy.techLead`, `deliveredBy.cyberLead` · `receivedBy.serviceOwner`, `receivedBy.supportOwner`, `receivedBy.opsTechOwner` · `documentVersion` | Texto libre salvo fecha y modalidad. **No** guarda ID, nombre, tipo, ubicación, gerente ni patrocinador: salen del proyecto (CT-16). |
| **Fases** (`phases[]`) | `phaseId` · `name` · `scope` · `transferDate` · `goLiveDate` · `status` (`Por entregar`, `En transferencia`, `Entregada`) · `transferActSigned` + `transferActDate` · `acceptance` (vacía, `Sin condiciones`, `Con pendientes registrados`) · `finalActSigned` + `finalActDate` | Con modalidad Definitiva solo existe «Proyecto completo». Sin tope de filas. |
| **Grupos** (`groups[]`) | `groupId` · `name` | Editables (agregar y renombrar). No se quita un grupo con puntos (CT-28). |
| **Puntos** (`points[]`) | `pointId` (`T-nn`) · `groupId` · `text` · `critical` (bool) · `owner` · `phaseId` (o vacío) · `status` (`pendiente`, `cumplido`, `na`) · `date` · `evidence` · `notes` · `suggestedFolder` · `isFinalActPoint` (bool) | `isFinalActPoint` es verdadero solo en el punto que la plantilla trae como T-36 (spec, *Los dos veredictos*): así el veredicto no depende del número ni del texto. |
| **Pendientes** (`punchList[]`) | `itemId` (`P-nn`) · `description` · `severity` (`Alta`, `Media`, `Baja`) · `phaseId` · `owner` · `commitDate` · `impact` · `status` (`Abierto`, `En proceso`, `Cerrado`) · `closeDate` · `notes` | Empieza vacía. |
| **Contratos** (`contracts[]`) | `contractId` (`C-nn`) · `type` (7 valores, §3.2) · `vendor` · `item` (equipo o servicio) · `start` · `end` · `sla` · `contact247` · `serviceClass` (`Principal`, `Redundante`, `Temporal`) · `capacity` · `deliveryDate` · `monitored` (`Sí`, `No`, `N/A`) · `monitoringDate` · `notes` | Las columnas de servicio solo aplican a `Servicio con monitoreo`. |
| **Indicadores** (`indicators`) | `availabilityPct` (0–100) · `cyberIncidents` (entero ≥ 0) · `scheduleCompliancePct` (0–100, **solo a mano**) · `budgetCompliancePct` (0–100) · `actualCost` (número) | `scheduleCompliancePct` se usa solo cuando no hay línea base; con línea base se calcula (§4) y no se almacena. **El presupuesto aprobado no está aquí**: sale del proyecto. |
| **Firmas** (`signatures[6]`) | `role` (editable) · `name` · `date` · `signed` (bool) | Siempre 6, en orden (§3.3). Son registro: no cambian ningún veredicto. |
| **Lecciones** (`lessons[]`) | `topic` (paso o tema) · `lesson` · `owner` (responsable de actualizar) · `date` | Empieza vacía. |
| **Contadores de ID** | `nextPoint`, `nextItem`, `nextContract`, `nextPhase`, `nextGroup` | Un ID quitado **nunca** se reutiliza (CT-15: tras quitar T-44 el nuevo es T-45). |

**Sin topes de filas** (suposición validada de `pmo-proyecto`); el libro 27 tenía 80 puntos, 60 pendientes, 60
contratos, 12 fases, 12 grupos y 15 lecciones, y la app no los hereda.

## 3. Plantilla inicial (literal del libro 27)

Se crea al abrir la pestaña por primera vez (CT-01): 44 puntos todos pendientes, 28 críticos, 10 contratos, 6
firmas, una fase «Proyecto completo» en estado `Por entregar`, 7 grupos, sin pendientes ni lecciones, indicadores
vacíos y modalidad vacía. Las cadenas son las del libro 27; si el libro real cambia, cambia esta página.

### 3.1 Los 44 puntos

| ID | Grupo | Punto de verificación | Crítico | Responsable (rol) | Carpeta sugerida |
|---|---|---|---|---|---|
| T-01 | Documentación técnica | Arquitectura final y diagramas as-built (solución, red, integraciones y flujos de datos), validados con Operaciones. | Sí | Arquitecto de solución | `01_Documentacion_tecnica/01_Arquitectura_y_diagramas` |
| T-02 | Documentación técnica | Diagramas de seguridad (zonas, conductos y flujos permitidos) actualizados (si aplica). | Sí | Arquitecto de Ciberseguridad | `01_Documentacion_tecnica/01_Arquitectura_y_diagramas` |
| T-03 | Documentación técnica | Inventario de activos y componentes (equipos, aplicaciones, licencias e interfaces) actualizado. | No | Arquitecto de Infraestructura | `01_Documentacion_tecnica/02_Inventario_y_direccionamiento` |
| T-04 | Documentación técnica | Matriz de direccionamiento IP, VLANs, puertos e interfaces (si aplica). | Sí | Arquitecto de Infraestructura | `01_Documentacion_tecnica/02_Inventario_y_direccionamiento` |
| T-05 | Documentación técnica | Configuración final de los componentes entregados, conforme al levantamiento de requerimientos y equipos. | Sí | Líder técnico | `01_Documentacion_tecnica/03_Configuracion_y_solicitudes` |
| T-06 | Documentación técnica | Solicitudes técnicas cerradas y reglas de firewall y accesos documentadas (razón, origen, destino, red y puertos). | Sí | Arquitecto de Infraestructura | `01_Documentacion_tecnica/03_Configuracion_y_solicitudes` |
| T-07 | Documentación técnica | Lista de señales, integraciones e interfaces con otros sistemas, validada de extremo a extremo (si aplica). | Sí | Líder técnico | `01_Documentacion_tecnica/01_Arquitectura_y_diagramas` |
| T-08 | Documentación técnica | Certificados y actas de pruebas (de fábrica, de sitio, de aceptación de usuario y funcionales) firmados. | Sí | Líder de pruebas | `01_Documentacion_tecnica/04_Pruebas_y_certificados` |
| T-09 | Documentación técnica | Manuales de usuario, operación y mantenimiento de cada sistema. | No | Líder técnico | `01_Documentacion_tecnica/05_Manuales` |
| T-10 | Documentación técnica | Registro de riesgos (RAID) final y registro de cambios del proyecto. | No | Gerente de proyecto | `01_Documentacion_tecnica/06_Riesgos_y_cambios` |
| T-11 | Operación y soporte | Procedimientos operativos (runbooks): arranque, parada, contingencia y escalamiento, entregados a Operaciones. | Sí | Líder técnico | `02_Operacion_y_soporte/01_Procedimientos_operativos` |
| T-12 | Operación y soporte | Capacitación a los equipos de Operaciones y soporte completada, con lista de asistencia y material. | Sí | Gerente de proyecto | `02_Operacion_y_soporte/02_Capacitacion` |
| T-13 | Operación y soporte | Modelo de soporte definido y aceptado por Operaciones: niveles, horarios, mesa de ayuda y responsables. | Sí | Gerente de proyecto | `02_Operacion_y_soporte/03_Modelo_de_soporte` |
| T-14 | Operación y soporte | Periodo de acompañamiento posterior a la entrega (hypercare) definido, con criterios de salida acordados. | No | Gerente de proyecto | `02_Operacion_y_soporte/03_Modelo_de_soporte` |
| T-15 | Operación y soporte | Usuarios finales informados del cambio, con comunicación y guía de uso (si aplica). | No | Gerente de proyecto | `02_Operacion_y_soporte/02_Capacitacion` |
| T-16 | Ciberseguridad y accesos | Respaldos de configuración de todos los componentes críticos. | Sí | Arquitecto de Infraestructura | `03_Ciberseguridad_y_accesos/01_Respaldos_de_configuracion` |
| T-17 | Ciberseguridad y accesos | Procedimiento de respuesta a incidentes entregado y conocido por Operaciones. | Sí | Arquitecto de Ciberseguridad | `03_Ciberseguridad_y_accesos/02_Respuesta_a_incidentes` |
| T-18 | Ciberseguridad y accesos | Listado de usuarios y roles de acceso, con sus vigencias. | Sí | Arquitecto de Ciberseguridad | `03_Ciberseguridad_y_accesos/03_Usuarios_y_roles` |
| T-19 | Ciberseguridad y accesos | Plan de gestión de vulnerabilidades y parches transferido a Operaciones. | Sí | Arquitecto de Ciberseguridad | `03_Ciberseguridad_y_accesos/04_Vulnerabilidades_y_parches` |
| T-20 | Ciberseguridad y accesos | Cuentas y accesos temporales de proveedores, contratistas y equipo del proyecto revocados. | Sí | Arquitecto de Ciberseguridad | `03_Ciberseguridad_y_accesos/03_Usuarios_y_roles` |
| T-21 | Ciberseguridad y accesos | Documento de Dictamen de Ciberseguridad: conclusión formal de Ciberseguridad sobre lo entregado, con hallazgos, riesgos residuales y condiciones para su operación. | Sí | Arquitecto de Ciberseguridad | `03_Ciberseguridad_y_accesos/05_Dictamen_de_ciberseguridad` |
| T-22 | Garantías y soporte | Garantías técnicas y contratos de soporte formalizados y registrados en la hoja Contratos y servicios. | Sí | Abastecimiento Estratégico | `04_Garantias_y_soporte/01_Garantias_y_contratos` |
| T-23 | Garantías y soporte | SLA y contactos de escalamiento de proveedores (24/7) entregados a Operaciones. | Sí | Abastecimiento Estratégico | `04_Garantias_y_soporte/02_SLA_y_escalamiento` |
| T-24 | Garantías y soporte | Plan de mantenimiento preventivo y de ciberseguridad (parches y respaldos periódicos) transferido a Operaciones. | Sí | Arquitecto de Infraestructura | `04_Garantias_y_soporte/03_Mantenimiento_preventivo` |
| T-25 | Garantías y soporte | Licencias y suscripciones de software con su vigencia y renovación. | No | Abastecimiento Estratégico | `04_Garantias_y_soporte/04_Licencias_y_suscripciones` |
| T-26 | Monitoreo y continuidad | Todos los servicios, enlaces y sistemas entregados dados de alta en la plataforma de monitoreo desde el día de la entrega. | Sí | Líder técnico | `05_Monitoreo_y_continuidad/01_Alta_en_monitoreo` |
| T-27 | Monitoreo y continuidad | Alertas probadas, con destinatarios y horarios definidos en Operaciones. | Sí | Líder técnico | `05_Monitoreo_y_continuidad/02_Alertas` |
| T-28 | Monitoreo y continuidad | Plan de continuidad y recuperación (respaldo, restauración y recuperación ante desastres) probado, con acta de la prueba (si aplica). | Sí | Arquitecto de Infraestructura | `05_Monitoreo_y_continuidad/03_Continuidad_y_recuperacion` |
| T-29 | Monitoreo y continuidad | Indicadores de salud del servicio (disponibilidad y rendimiento) definidos y entregados a Operaciones. | No | Líder técnico | `05_Monitoreo_y_continuidad/04_Indicadores_de_salud` |
| T-30 | Monitoreo y continuidad | Inventario de enlaces y servicios de conectividad con proveedor, capacidad, SLA y contacto (si aplica). | No | Líder de Telecomunicaciones | `05_Monitoreo_y_continuidad/01_Alta_en_monitoreo` |
| T-31 | Infraestructura y entornos | Acuerdo con otras áreas u operaciones sobre equipos, servicios o enlaces compartidos: capacidad, horarios y escalamiento (si aplica). | Sí | Arquitecto de Infraestructura | `06_Infraestructura_y_entornos/01_Recursos_compartidos` |
| T-32 | Infraestructura y entornos | Responsable de cada equipo o servicio compartido definido, con contacto y regla de escalamiento (si aplica). | No | Gerente de proyecto | `06_Infraestructura_y_entornos/01_Recursos_compartidos` |
| T-33 | Infraestructura y entornos | Entornos de prueba y preproducción, y sus datos de prueba, dados de baja o transferidos con responsable (si aplica). | No | Líder técnico | `06_Infraestructura_y_entornos/02_Entornos` |
| T-34 | Infraestructura y entornos | Equipos, oficinas o conexiones temporales dados de baja o devueltos, con el inventario actualizado (si aplica). | No | Arquitecto de Infraestructura | `06_Infraestructura_y_entornos/03_Equipos_temporales` |
| T-35 | Cierre administrativo y financiero | Acta de Transferencia a Operaciones firmada (una por fase o módulo si la entrega es parcial). | No | Dueño del servicio (Operaciones) | `00_Actas_y_pendientes/01_Actas_y_firmas` |
| T-36 | Cierre administrativo y financiero | Acta de Aceptación Final firmada tras superar el periodo de garantía o estabilización sin observaciones críticas abiertas. | No | Dueño del servicio (Operaciones) | `00_Actas_y_pendientes/01_Actas_y_firmas` |
| T-37 | Cierre administrativo y financiero | Liberación de retenciones contractuales condicionada al cierre satisfactorio de los pendientes (si aplica). | Sí | Abastecimiento Estratégico | `07_Cierre_administrativo_y_financiero/01_Contratos_y_ordenes_de_compra` |
| T-38 | Cierre administrativo y financiero | Contratos y órdenes de compra del proyecto cerrados. | Sí | Abastecimiento Estratégico | `07_Cierre_administrativo_y_financiero/01_Contratos_y_ordenes_de_compra` |
| T-39 | Cierre administrativo y financiero | Cierre financiero: costo real contra presupuesto aprobado, documentado y reportado al Sponsor Ejecutivo. | Sí | Gerente de proyecto | `07_Cierre_administrativo_y_financiero/02_Cierre_financiero` |
| T-40 | Cierre administrativo y financiero | Frente SAP (si aplica): soporte transferido, activos conciliados con el as-built y primer cierre contable. | Sí | Líder SAP | `07_Cierre_administrativo_y_financiero/03_Frente_SAP` |
| T-41 | Cierre administrativo y financiero | Auditoría de cierre de ciberseguridad: no quedan accesos temporales de proveedores, contratistas ni del equipo del proyecto. | Sí | Auditor | `07_Cierre_administrativo_y_financiero/04_Auditoria_de_cierre` |
| T-42 | Cierre administrativo y financiero | Informe de lecciones aprendidas entregado a la PMO. | No | PMO | `07_Cierre_administrativo_y_financiero/05_Lecciones_aprendidas` |
| T-43 | Cierre administrativo y financiero | Archivo y disposición final de la documentación del proyecto conforme a la política de gestión documental. | No | PMO | `07_Cierre_administrativo_y_financiero/06_Archivo_documental` |
| T-44 | Cierre administrativo y financiero | Seguimiento de beneficios agendado (Fase 7 de PULSE: Realización de Beneficios), con responsable y fecha de revisión. | No | PMO | `07_Cierre_administrativo_y_financiero/07_Seguimiento_de_beneficios` |

Recuento: Documentación técnica 10 (T-01–T-10), Operación y soporte 5, Ciberseguridad y accesos 6, Garantías y
soporte 4, Monitoreo y continuidad 5, Infraestructura y entornos 4, Cierre administrativo y financiero 10
(T-35–T-44). Críticos: 28. T-35 (Acta de Transferencia) y T-36 (Acta de Aceptación Final) **no** son críticos.
`isFinalActPoint` = T-36. Los «(si aplica)» se ponen en N/A cuando no corresponden. Carpetas: las del árbol
`Estructura_Carpetas_Entregables_Transferencia` (la app guarda el texto; no crea carpetas).

### 3.2 Los 10 contratos y servicios

| ID | Tipo | Equipo o servicio | Clase | ¿En monitoreo? |
|---|---|---|---|---|
| C-01 | Servicio con monitoreo | Servicio o sistema principal en producción | Principal | No |
| C-02 | Servicio con monitoreo | Servicio de respaldo o redundante (si aplica) | Redundante | No |
| C-03 | Servicio con monitoreo | Servicio o entorno temporal (si aplica) | Temporal | No |
| C-04 | Garantía de equipos | Equipos de cómputo, red y almacenamiento | — | — |
| C-05 | Garantía de equipos | UPS y protección de energía (si aplica) | — | — |
| C-06 | Soporte y mantenimiento | Plataforma o sistema principal (fabricante o integrador) | — | — |
| C-07 | Soporte y mantenimiento | Ciberseguridad: monitoreo y respuesta | — | — |
| C-08 | Servicio en la nube o suscripción | Servicios en la nube y suscripciones (si aplica) | — | — |
| C-09 | Conectividad y telefonía | Enlaces, telefonía o radio (si aplica) | — | — |
| C-10 | Licencias de software | Licencias de software del proyecto | — | — |

Tipos permitidos: Garantía de equipos · Soporte y mantenimiento · Servicio con monitoreo · Servicio en la nube o
suscripción · Conectividad y telefonía · Licencias de software · Otro. Los demás campos empiezan vacíos.

### 3.3 Las 6 firmas

1. Gerente de proyecto (Entrega)
2. Líder de Ciberseguridad (Entrega)
3. Dueño del servicio, Operaciones (Recibe)
4. Responsable de soporte y mantenimiento (Recibe)
5. Sponsor Ejecutivo (Visto bueno)
6. PMO / Comité Directivo (Cierre)

## 4. Reglas de cálculo (iguales a la hoja Resumen del libro 27 y al dashboard 28)

Se calculan al leer; **nada de esto se guarda** (la copia publicada lleva un resumen informativo, ver la página de
cambios §1). «Hoy» es la fecha local del equipo.

| Dato | Regla |
|---|---|
| Puntos activos | puntos con estado distinto de `na` |
| Avance del paquete | cumplidos ÷ activos, entero (0 % si no hay activos). Por grupo, igual |
| Críticos activos / cumplidos / pendientes | `critical` y activo / y `cumplido` / activos − cumplidos |
| Pendientes abiertos | `status` ≠ `Cerrado`; desglose Alta, Media, Baja |
| Contratos por vencer | `end` entre hoy y hoy + 90 días, ambos incluidos |
| Contratos vencidos | `end` antes de hoy. Sin `end` no cuenta en ninguno |
| Servicios entregados | `type` = Servicio con monitoreo, con `deliveryDate` y `monitored` ≠ `N/A` |
| Entregados sin monitoreo | entregados − los que tienen `monitored` = `Sí` |
| Modalidad | «Entrega parcial», «Entrega definitiva (one-shot)» o «Modalidad por definir» |
| Actas / firmas | fases con acta firmada contra fases; firmas marcadas contra 6 |
| Por fase | estado, fecha de transferencia, pendientes abiertos de esa fase, acta |
| Variación del costo | `actualCost` ÷ presupuesto aprobado del proyecto − 1; vacía si el presupuesto falta o es 0 |
| Cumplimiento del cronograma | con cronograma **con línea base**: duración de la línea base ÷ (duración de la línea base + desviación) × 100, entero; si la duración no es positiva o no hay línea base, se usa `scheduleCompliancePct` a mano |

### Veredicto del Acta de Transferencia
`SÍ` si hay al menos un crítico activo **y** críticos pendientes = 0 **y** pendientes Alta abiertos = 0. Texto:
«SÍ: se puede firmar» + « (con pendientes registrados)» si queda cualquier pendiente abierto. Si no: «NO todavía ·
puntos críticos sin cumplir: N · pendientes de severidad Alta abiertos: M»; sin críticos activos, el motivo dice
que no hay puntos críticos activos.

### Veredicto del Acta de Aceptación Final
`SÍ` si hay al menos una fase, **todas** tienen el acta de transferencia firmada, hay al menos un crítico activo, no
quedan críticos pendientes **sin contar el punto `isFinalActPoint`** y no hay pendientes Alta abiertos. Texto: «SÍ:
se puede firmar» + « (con observaciones menores registradas)» si queda cualquier pendiente abierto. Si no: «NO
todavía · » + cada motivo con su número («sin fases o módulos definidos», «actas de transferencia sin firmar: N»,
«no hay puntos críticos activos», «puntos críticos sin cumplir: N», «pendientes de severidad Alta abiertos: N»).

## 5. Ayudas al capturar

- Un pendiente que pasa a `Cerrado` sin fecha de cierre toma la de hoy (CT-13).
- Un contrato nuevo de tipo Servicio con monitoreo empieza con `monitored` = `No`; al marcar `Sí` sin fecha de alta,
  se copia `deliveryDate` (CT-14).
- IDs consecutivos por tipo con contadores propios; nunca se reutilizan (CT-15).
- Con modalidad Definitiva solo existe «Proyecto completo»; al pasar a Parcial se pueden agregar fases.
- Quitar una fase con puntos o pendientes asignados pide confirmación y deja esos elementos **sin fase** (CT-28).
- Validación al guardar: fecha inválida o `end` antes de `start` en un contrato no se acepta, con mensaje en español
  (CT-29); los indicadores en % van de 0 a 100; `cyberIncidents` entero ≥ 0.

## 6. Qué no hace

No importa libros 27, no cierra el proyecto ni aprueba PC5/PC6, no crea carpetas ni abre evidencias, no tiene
umbrales ni semáforos para los indicadores, no manda actas por correo y no tiene «reiniciar transferencia».

## Preguntas abiertas

| # | Quién | Pregunta |
|---|---|---|
| Q-1 | R | **Textos de las declaraciones de aceptación** de las dos actas (resumen del dashboard 28): ¿se aprueban tal cual? Van en el PDF, no en el modelo. |
| Q-2 | R | **Responsable por rol:** la plantilla trae roles («Arquitecto de solución»), no personas. Propuesta: se dejan como responsable sugerido, editable. |
| Q-3 | I | **Cambio de gerente o patrocinador** con firmas ya registradas: las firmas guardan su propio nombre y no se actualizan solas. |
| Q-4 | I | **Moneda** del costo real: la del proyecto. |

## Criterios de la spec que cubre

CT-01 a CT-16, CT-12b, CT-17 (fórmula), CT-28 y CT-29 (reglas de §5).

## Revisiones

| Fecha | Cambio | Pendiente |
|---|---|---|
| 2026-12-11 | Borrador tras la aprobación del boceto. | — |
| 2026-12-11 | Aprobada por el responsable. | Preguntas abiertas que pasan a decisión del plan. |
