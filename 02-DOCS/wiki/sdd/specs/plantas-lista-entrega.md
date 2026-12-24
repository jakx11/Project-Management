---
type: spec
title: Spec — Lista de entrega propia de Plantas Nuevas (PULSE PMO 2.0.1)
description: Una planta usa en Transferencia y cierre la lista oficial de 33 puntos de Operaciones, en lugar de la genérica de 44.
tags: [sdd, spec, plantas, transferencia, v2.0.1]
timestamp: 2026-12-24T12:00:00Z
topic: sdd
slug: plantas-lista-entrega
status: approved
branch: claude/plantas-nuevas-lev-f73a88
---

# Spec — Lista de entrega propia de Plantas Nuevas

Diseño (boceto en la conversación) y sus tres decisiones aprobados por el responsable el 2026-12-24.

## Problema y por qué

La 2.0.0 muestra en una planta la lista genérica de 44 puntos. Operaciones pide para plantas otra, de 33 puntos
(«Solicitud de Entregables» y carpetas de «Transición a Operaciones»). Los mismos códigos `T-nn` significan cosas
distintas, así que lo capturado no coincide con la solicitud ni con las carpetas.

## Objetivos

Que la transferencia de una planta use los mismos códigos, textos, críticos y carpetas que Operaciones.

## Usuarios y contexto

El Gerente de Proyecto de Tecnología, dueño de la planta. Operaciones recibe las actas y el Excel. La 2.0.0 se
publicó el 2026-12-23 y todavía no hay piloto, así que hay pocas transferencias de planta guardadas.

## Qué pasa si no lo construimos

Cada transferencia de planta habría que rehacerla a mano contra la solicitud oficial antes de entregarla.

## La alternativa más barata

Seguir con la lista genérica y editar o quitar puntos a mano en cada planta. Se descarta: son decenas de cambios
por planta y los códigos seguirían sin coincidir.

## Qué podrá hacer el usuario

Abrir «Transferencia y cierre» en una planta y trabajar con los 33 puntos oficiales; en una planta que ya tenía la
lista genérica con puntos capturados, decidir si cambia.

## Qué resultado obtiene

La pestaña, el Tablero, las dos actas y el Excel con la lista de plantas.

## Qué debe respetar

Constitución v2.1.1. Los proyectos que no son planta no cambian. No se pierde nada capturado sin confirmación.
Contratos, firmas, fases, pendientes e indicadores no cambian. Una copia publicada la siguen leyendo las apps
que leen la 2.0.0. El módulo de PMO y el de plantas no se importan entre sí.

## Cómo lo demuestra

Pruebas de dominio, servicio y componente por criterio; verificación completa (prettier, eslint, tsc, vitest) y
revisión según el riesgo del cambio.

## Fuera de alcance

Crear las carpetas de entrega y leer sus archivos, prellenar la Solicitud y los libros T-06, T-15 y T-17, y los
tres complementarios `C-nn` como puntos (la pestaña ya tiene pendientes e indicadores). Marcar «No aplica» de
forma automática.

## Comportamiento

Los puntos vienen de la hoja «Solicitud» del libro oficial: «Qué debe contener» como texto, «Crítico»,
«Solicitar a» como responsable y la carpeta de destino.

| Grupo | Puntos | Críticos |
|---|---|---|
| Documentación técnica | T-01 a T-09 | T-01 a T-07 |
| Ciberseguridad y accesos | T-10 a T-12 | los 3 |
| Garantías y soporte | T-13 a T-15 | T-13, T-14 |
| Enlaces y monitoreo | T-16 a T-20 | T-16 a T-19 |
| Infraestructura compartida | T-21, T-22 | T-21 |
| Oficinas y equipos temporales | T-23 a T-25 | ninguno |
| Cierre administrativo y financiero | T-26 a T-33 | T-28 a T-31 |

**Diferencia con la hoja oficial (decisión del responsable, 2026-12-24).** La hoja marca como críticos el Acta de
Transferencia (T-26) y el Acta de Aceptación Final (T-27); la app no, como los puntos de acta de la lista general:
si no, el Acta de Transferencia no podría decir «SÍ» sin el acta de Aceptación Final, que se firma después de la
garantía. Quedan 21 puntos críticos, no 23.

## Criterios de aceptación

- **LE-01.** Una planta sin transferencia guardada abre con 33 puntos en los 7 grupos de la tabla, 21 críticos,
  todos «Pendiente». Un proyecto que no es planta abre con los 44 de siempre.
- **LE-02.** Cada punto trae el texto, el responsable y la carpeta del libro oficial. Los condicionales (T-07,
  T-19, T-21 a T-25 y T-31) dicen su condición en el texto.
- **LE-03.** El acta de Aceptación Final es T-27 y la de Transferencia T-26; ninguna de las dos es crítica. El
  Acta de Transferencia puede decir «SÍ» con el Acta de Aceptación Final todavía pendiente.
- **LE-04.** Planta con transferencia guardada y **ningún punto tocado** (mismos puntos de la lista genérica, todos
  «Pendiente», sin fecha, evidencia, notas ni fase, sin puntos agregados ni quitados): al abrir la pestaña, los
  puntos se cambian por los de plantas, se guarda y se avisa. Lo demás de la transferencia se conserva.
- **LE-05.** Planta con algún punto tocado: se conserva y se muestra el aviso con «Cambiar a la lista de plantas».
  Al confirmar, los puntos y los grupos se reemplazan; antes, la confirmación dice cuántos puntos capturados se
  pierden y cuántos grupos renombrados o añadidos se descartan. Al
  cancelar no cambia nada. Los pendientes siguen en la lista.
  Un borrador sin guardar de la 2.0.0 en una planta nunca guardada sigue la misma regla: sin puntos tocados se
  recupera con la lista de plantas y se avisa (no se guarda solo); tocado se conserva con el aviso.
- **LE-06.** Con la lista de plantas, el Tablero, las dos actas y el Excel muestran los 33 puntos y sus conteos.
- **LE-07.** El mensaje de transferencia nueva y los demás conteos de la pestaña salen de la lista real, no de
  «44 puntos, 28 críticos» escritos a mano.

## Puntos a clarificar

- **Suposición tomada** El cambio automático (LE-04) se guarda al abrir la pestaña, sin esperar «Guardar»; si no,
  el Tablero y las actas seguirían con la lista genérica. Base: no hay nada capturado que perder.
- **Suposición tomada** Los textos oficiales de los 33 puntos quedan en el repositorio público, como la plantilla
  del Levantamiento (confirmado por el responsable el 2026-12-23).
- **Decisión diferida** Carpetas de entrega y prellenado de libros: pieza «Transición a Operaciones» de 2.1.
