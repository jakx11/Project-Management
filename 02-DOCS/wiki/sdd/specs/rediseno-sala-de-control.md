---
type: spec
title: Spec — Rediseño «sala de control» (Resumen y Tablero) con línea de pulso
description: QUÉ y PORQUÉ del nuevo aspecto de las pantallas Resumen del proyecto y Tablero del portafolio, y de la línea de pulso en la matriz de Puntos de Control. Reemplaza partes del look del 2026-12-05.
tags: [sdd, spec, diseno, rediseno]
timestamp: 2026-12-29T22:00:00Z
topic: sdd
slug: rediseno-sala-de-control
status: aprobada 2026-12-29; enmendada tras el plan
---

# Spec — Rediseño «sala de control»

Referencia aprobada por el responsable el 2026-12-29 («Apruebo B+C»): `02-DOCS/wiki/design/bocetos/rediseno-sala-de-control.html`. Todos los datos del boceto son inventados.

## Problema y por qué
La app se ve como un panel genérico hecho por IA: fila de tarjetas iguales con raya naranja, etiquetas en mayúsculas con espaciado, naranja en casi todo, bordes y esquinas iguales, placa blanca del logo. El responsable quiere conservar colores y tipografías, pero que la app tenga cara propia.

## Cost of not building it
La app sigue pareciendo genérica ante gerencia y los equipos de planta. El costo es de imagen y de legibilidad (la cifra que importa no destaca sobre las demás), no de funcionamiento. Es un costo real pero moderado.

## The cheapest alternative
Opción A del análisis: solo quitar los vicios de plantilla (raya naranja, mayúsculas, menos naranja) sin identidad nueva. Es barata, pero la app seguiría sin rasgo propio ni un modo distinto de leer el estado de un vistazo; el responsable ya la descartó al aprobar B+C.

## Objetivos
- Cada pantalla tiene una cifra protagonista (la salud) claramente mayor que las demás.
- El estado se entiende por forma y texto, no solo por color.
- La matriz de Puntos de Control muestra de un vistazo hasta dónde llegó el proyecto y cómo va su tramo actual.

## Fuera de alcance
- Las demás pantallas (Clasificación, Cronograma, Hitos, RAID, Pruebas, Beneficios, Transferencia y cierre, Parámetros, Recuperar, Plantas): se quedan como están hasta decisión aparte.
- Cambiar colores base o familias tipográficas.
- Cualquier cambio al Excel exportado (no existe Excel del Tablero; el del proyecto sigue el formato PULSE original).
- Cambiar el contenido, los paneles o las filas reales de las pantallas para igualar el boceto.
- La línea de pulso fuera de la matriz (cabecera fina y mini-trazo por fila del Tablero): no aprobadas.
- Cambios de datos, cálculos de salud o reglas de negocio.

## Usuarios y contexto
Gerentes de proyecto, PMO y gerencia que abren la app a diario, en tema oscuro (por defecto) o claro.

## Qué podrá hacer el usuario
Cualquier usuario que hoy ve Resumen y Tablero los ve con el nuevo aspecto, sin cambiar su forma de usarlos: mismas acciones, mismos botones, mismos filtros.

## Qué resultado obtiene
Resumen y Tablero coinciden con el boceto aprobado, en oscuro y en claro: franja de instrumentos con cifra protagonista, indicadores con rombo, triángulo y círculo, cifras en monoespaciada, naranja solo en el botón principal y el punto actual, y línea de pulso en la matriz (tramos aprobados en gris tranquilo, tramo vivo con el color de la salud y latido, tramos futuros punteados). En pantallas estrechas la matriz se presenta como lista vertical por fases. El logo SomosCMI se adapta al tema oscuro (sin placa blanca que compita con el título). El PDF del Tablero adopta el mismo aspecto, con el recorrido en versión estática. El Excel no cambia (conserva el formato PULSE original). El rediseño conserva el contenido y las filas reales de cada pantalla; el boceto manda en estilo y jerarquía, no en contenido. La cabecera nueva aplica solo a Resumen y Tablero.

## Qué debe respetar
- Un estado nunca se expresa solo con color; sin degradados, brillos ni emoji; sombras solo en elementos flotantes (`DESIGN.md`, `principios-de-diseno.md`).
- Oscuro por defecto; el claro se diseña por separado.
- Respetar «reducir movimiento» del sistema: sin animación, el pulso se ve estático.
- Datos, salud y fechas: mismos cálculos que hoy; solo cambia la presentación.
- Reemplaza, con aprobación del responsable, partes del look del 2026-12-05 (eyebrow, título en naranja, línea naranja de cabecera, KPI con borde naranja, etiquetas en mayúsculas). Obliga a enmendar `DESIGN.md` y `principios-de-diseno.md` (la constitución no contiene reglas de aspecto; solo cambia si el responsable decide añadirle un principio de identidad visual).
- Entra como versión propia, después de las sesiones 2.x en curso, para no chocar con ellas.

## Cómo lo demuestra
Capturas de Resumen y Tablero en oscuro y claro, a 1440, 768 y 390 de ancho, comparadas por el responsable con el boceto; el medidor del skill `design` sin fallos; pruebas existentes de la app en verde; la matriz con y sin animación. Quedan en el archivo de verificación.

## Comportamiento
- Principal: Resumen muestra una franja con la salud como cifra protagonista y las lecturas reales de hoy (cuatro más); el Tablero, la salud del portafolio y sus lecturas reales de hoy (seis indicadores en total). La franja no quita ni inventa lecturas.
- La línea de pulso llega hasta el punto de control actual; su color sigue la salud (crítico, atención, saludable) y su texto de apoyo la nombra.
- Borde: sin datos de avance o sin beneficios, la celda muestra «—» con su explicación, no un cero.
- Borde: con movimiento reducido, el pulso no se anima.
- Borde: la salud es siempre Saludable, Atención o Crítico (no existe un estado «Sin datos»). Si el proyecto no tiene nivel o fase actual, el pulso queda todo en gris, sin tramo vivo, y su texto de apoyo lo dice.

## Criterios de aceptación
- Given Resumen con salud crítica, When se abre, Then la salud se muestra como rombo + texto «Crítico» y es al menos 1,3 veces mayor que las demás cifras de la franja.
- Given cualquier estado de salud, When se mira sin color (escala de grises), Then el estado sigue distinguiéndose por forma y texto.
- Given la matriz de Puntos de Control, When el proyecto está en PC3, Then el pulso llega hasta PC3 y lo posterior es punteado.
- Given «reducir movimiento» activo, When se abre Resumen, Then el pulso no se anima.
- Given el Tablero con varios proyectos, When se abre, Then los totales (salud, presupuesto ejecutado, próximos PC) cuadran con las filas.
- Given un ancho de 390 px, When se abre Resumen, Then no hay desplazamiento horizontal y la matriz es una lista vertical por fases.
- Given los temas oscuro y claro, When se abren ambas pantallas, Then el texto cumple contraste AA.
- Given el tema oscuro, When se abre cualquier pantalla con logo, Then el logo no es una placa blanca y se lee con contraste AA.
- Given el PDF del Tablero, When se genera, Then usa el nuevo aspecto y la salud se distingue por forma y texto también en blanco y negro.
- Given el Excel exportado de un proyecto, When se genera, Then es idéntico al de hoy (formato PULSE original).
- Given cualquier pantalla distinta de Resumen y Tablero, When se abre, Then conserva su cabecera y aspecto actuales.
- Given la matriz de Puntos de Control, When se abre el Resumen, Then conserva todas sus filas actuales (incluidas fecha planificada, fecha real y decisión).
- Given cualquier acción existente de las dos pantallas (exportar, importar, registrar decisión, filtros, imprimir), When se usa, Then funciona igual que antes.

## Puntos a clarificar
- **suposición tomada** — el rediseño cubre solo Resumen y Tablero. *Base:* alcance aprobado con el boceto. *Riesgo:* el resto de pantallas se verá distinto hasta una segunda entrega.
- **suposición tomada** — la monoespaciada se extiende a cifras de lectura, no solo a IDs. *Base:* el boceto aprobado. *Riesgo:* contradice la regla actual «Plex Mono solo para IDs» y exige enmendar `DESIGN.md`.
- **suposición tomada** — el logo pierde la placa blanca en oscuro. *Base:* respuesta del responsable 2026-12-29; aún no hay versión del logo para fondo oscuro, así que mientras tanto va sobre una placa del color de superficie con borde fino. *Riesgo:* sin el archivo oficial, el resultado es provisional.
- **suposición tomada** — el PDF del Tablero entra en esta entrega; el Excel no cambia. *Base:* hallazgo del plan (no existe Excel del Tablero) y aceptación del responsable 2026-12-29. *Riesgo:* ninguno para el Excel; el PDF amplía la carga de prueba.
- **suposición tomada** — se corrigen los pendientes del revisor (nodos alineados, franja sin celdas de relleno, filtros compactos). *Base:* respuesta del responsable 2026-12-29.
- **decisión diferida** — pulso en cabecera y mini-trazo por fila del Tablero.
- **decisión diferida** — rediseño de las demás pantallas.
- **área no formulable** — cómo debe verse el recorrido en el PDF para proyectos con varios tramos vivos; no sé aún si existe ese caso.

## Objeción registrada
Cambiar el look aprobado hace tres semanas pide enmendar `DESIGN.md` y la constitución, y compite con versiones 2.x en vuelo. El responsable decidió seguir; queda anotado.

## Enmiendas
- 2026-12-29 · Tras el plan: el Excel no cambia (no hay Excel del Tablero y el del proyecto sigue el formato PULSE); se conserva el contenido real y el boceto manda en estilo; cabecera nueva solo en Resumen y Tablero; logo provisional sin placa blanca. Aceptadas por el responsable («Acepto tus recomendaciones en 1, 2 y 3; sin logo oscuro todavía»).

## Clarifications
- 2026-12-29 · ¿Logo en placa blanca o adaptado al oscuro? → adaptado → el responsable respondió «sí» a mi recomendación.
- 2026-12-29 · ¿PDF y Excel en esta entrega? → sí, en esta entrega → el responsable lo pidió expresamente (mi recomendación era otra entrega).
- 2026-12-29 · ¿Corregir los pendientes del revisor? → sí → «sí a todo» salvo la 2.
