---
type: spec
title: Spec — Núcleo PMO · Proyecto y gobierno
description: QUÉ y PORQUÉ del registro de un proyecto PULSE en la app — datos generales, nivel de gobierno, Puntos de Control, hitos, RAID, pruebas, beneficios y salud del proyecto.
tags: [sdd, spec, pmo]
timestamp: 2026-12-02T23:00:00Z
topic: sdd
slug: pmo-proyecto
status: draft
branch: spec-pmo-proyecto
---

# Spec — Núcleo PMO · Proyecto y gobierno

> Slug: `pmo-proyecto` · Estado: borrador · Creado: 2026-12-02
> Hereda: [constitución](../constitution.md) v1.0.0
> Fuente: [Paquete de contexto PULSE y la app PMO](../../../raw/paquete-contexto-pulse-app-pmo.md) (en adelante, «el paquete»),
> el Tutorial «Flujo de la metodología PULSE» y el Tablero de Estatus del Portafolio (21), leídos el 2026-12-02.
> Primer spec del Núcleo PMO. Los siguientes: `pmo-cronograma`, `pmo-transferencia-cierre`, `pmo-portafolio`.

## Problema y por qué

El equipo de TI Energía (7 personas) gestiona su portafolio con PULSE: dashboards HTML de un solo archivo
y libros `.xlsx`. Cada persona tiene **un libro con hasta 40 proyectos** y un rango propio de IDs; el
cronograma y la transferencia de cada proyecto viven en archivos aparte. Para trabajar hay que elegir el
archivo y dar permiso en cada sesión, cada mejora se copia a mano a 14 carpetas (normales y protegidas), y
algunas reglas escritas en el Tutorial no las aplica ninguna fórmula (la regla de ancla del RAID). El
registro y el gobierno de un proyecto son la base que leen el cronograma, la transferencia y el portafolio:
si esta base no es confiable, nada de lo demás lo es.

## Qué pasa si no lo construimos

- El equipo sigue con las herramientas actuales, que **funcionan**. El costo es fricción, no parálisis.
- Fricción concreta: elegir archivo y reconectar en cada sesión; repartir cada cambio de herramienta a
  14 carpetas; tope de 40 proyectos por persona; rangos de IDs que hay que administrar.
- Reglas sin aplicar: un riesgo que toca un ancla no escala; el escalamiento Alto tiene dos versiones.
- Sin este spec no se pueden escribir los otros tres del Núcleo PMO, porque todos leen sus datos.

## La alternativa más barata

Seguir con los HTML y los libros, y solo corregir las dos reglas rotas (anclas y escalamiento) dentro del
libro. Resuelve la incoherencia de reglas, pero no el reparto a 14 carpetas, ni el permiso por sesión, ni
el tope de 40, ni el archivo por persona que choca con la constitución (principio 3: un archivo por
proyecto). Por eso no alcanza. **No construir** queda registrado como dirección válida y descartada por el
responsable el 2026-12-02.

## Objetivos

- Una persona del equipo registra un proyecto PULSE **una sola vez**, en un archivo propio de ese proyecto,
  y la app lo vuelve a abrir sin pedir nada más.
- El nivel de gobierno, el modo de aprobación de cada Punto de Control y la salud del proyecto **los
  calcula la app** con las reglas PULSE vigentes, sin que nadie los escriba.
- Las reglas que hoy solo están escritas en el Tutorial (regla de ancla del RAID, escalamiento) **se
  aplican**, no solo se muestran.
- El archivo resultante es un `.xlsx` legible por cualquier persona del equipo, con los mismos nombres de
  hojas y columnas que PULSE.

## Fuera de alcance

- Cronograma, Fechas clave y Resumen del cronograma → spec `pmo-cronograma`.
- Transferencia y Cierre (paquete, pendientes, contratos, firmas) → spec `pmo-transferencia-cierre`.
- La vista Portafolio que junta varios proyectos, filtros por gerente, beneficios por tipo → spec `pmo-portafolio`.
- **Importar** libros PULSE existentes (por persona, 25, 27) → spec aparte, más adelante.
- Clasificación de cambios (Menor, Moderado, Mayor) → decisión diferida (umbral sin definir).
- Base compartida en la nube, SharePoint Lists, Microsoft Graph, Databricks → fuera por constitución (principio 4).
- Módulo de Plantas de Energía → módulo separado (principio 10).
- Envío de correos, notificaciones o recordatorios de escalamiento: la app **muestra** a quién se escala,
  no avisa a nadie.
- Permisos por persona dentro de la app (quién puede editar qué): el acceso lo da la carpeta de SharePoint.
- Cosas que un agente podría agregar «por si acaso» y nadie pidió: plantillas de correo, exportar a PDF,
  gráficos de tendencia, historial de versiones del proyecto, modo multiusuario simultáneo.

## Usuarios y contexto

- **Gerente de proyecto** del equipo de TI Energía (los 7 miembros). Registra y mantiene sus proyectos.
  Trabaja en su equipo Windows con la carpeta de SharePoint sincronizada por OneDrive.
- **PMO / Portfolio Manager** (Yankel Hernandez). Revisa que los proyectos estén completos y bien
  clasificados; más adelante los ve juntos en la vista Portafolio.
- Lectores indirectos: Patrocinador, Dueño del Negocio, Comité Directivo. No usan la app en este ciclo;
  reciben lo que el gerente les muestra o envía.

## Qué podrá hacer el usuario

Cualquier persona con la app instalada y acceso a la carpeta del proyecto puede:

1. **Crear un proyecto nuevo** y capturar sus datos generales (los de la hoja Proyectos del paquete, §3.1,
   más Patrocinador y Ubicación).
2. **Clasificar el proyecto**: calificar de 1 a 5 los ocho factores manuales y las cuatro anclas. Presupuesto
   y Duración no se califican: salen de los montos y fechas.
3. **Registrar los 7 Puntos de Control** (PC1 a PC7) con fecha planificada, fecha real, decisión, quién
   aprueba, conformidad Ciber/OT y observaciones.
4. **Registrar hitos, riesgos/incidencias/dependencias/supuestos (RAID), pruebas y beneficios**, con los
   campos y valores permitidos del paquete (§3.1 y lista de valores), más el campo nuevo **«Ancla afectada»**
   en el RAID.
5. **Guardar como borrador y retomar** cualquier formulario; un cierre inesperado pierde como máximo el
   último campo editado (principio 20).
6. **Abrir un proyecto existente** creado por la app, aunque lo haya creado otra persona.

Condición previa: el archivo debe ser de la app (hoja `_meta` válida, principio 3). Nadie necesita
credenciales; la app no controla quién edita (eso lo decide la carpeta de SharePoint).

## Qué resultado obtiene

- **Nivel de gobierno** (Simple, Estándar o Estratégico) o «Sin clasificar», con el motivo visible: qué
  lo define (puntaje ponderado o qué ancla lo eleva). Referencia mecánica: los 4 casos de prueba del
  Tutorial dan exactamente lo que el Tutorial muestra (ver criterios CA-03).
- **Matriz de Puntos de Control** del proyecto: para cada PC, si aplica, su modo de aprobación (visto bueno
  ágil, reunión breve o formal), quién aprueba y si lleva conformidad Ciber/OT con veto. Referencia: la
  matriz del Tutorial (fases 1 a 7) para el mismo nivel y anclas.
- **Próximo Punto de Control**: el primero que no está aprobado, con su fecha planificada.
- **Nivel y ruta de escalamiento de cada riesgo** (Bajo, Medio, Alto y a quién se escala).
- **Salud del proyecto** (Saludable, Atención o Crítico) y la señal que la causa (riesgos, hitos, calidad o
  presupuesto), siempre con texto o ícono, nunca solo color (principio 19).
- **% de avance hacia la meta** de cada beneficio.
- Un archivo `.xlsx` por proyecto, con los nombres de hojas y columnas de PULSE y su hoja `_meta`.

Referencia visual de las pantallas: el Dashboard de llenado (24) y el Tutorial, que son las herramientas que
el responsable ya usa y aprobó. Se valida en *clarify* (ver Puntos a aclarar).

## Qué debe respetar

- **Constitución v1.0.0** completa; en especial: un archivo por proyecto con `_meta` (3), sin nube ni
  credenciales (4), TDD y ≥ 80 % de cobertura en dominio (7), fixture por versión de esquema (8), español en
  pantalla, hojas y columnas (9), módulo PMO aislado de Plantas (10), errores visibles (11), Electron seguro
  y Excel como entrada no confiable, solo `.xlsx` (16-17), WCAG 2.2 AA (19), borrador y recuperación (20).
- **Decisiones del 2026-12-02** (decisions.md): Excel con `_meta`; Portafolio leerá la carpeta sincronizada;
  interfaz en español y código en inglés.
- **Decisiones de este spec (2026-12-02)**, aceptadas por el responsable:
  1. Un `.xlsx` por proyecto con todo adentro; se acaban los rangos de IDs por persona y el tope de 40.
  2. El ciclo de vida son las **7 fases PULSE** con PC1 a PC7. Las 5 etapas de la constitución quedan como
     texto descriptivo → **requiere enmienda PATCH** de la constitución (v1.0.1). **Prerrequisito de
     `plan`:** la enmienda se ratifica antes de planificar, y este spec pasa a heredar esa versión.
  3. No se importan archivos PULSE existentes en este ciclo; se conservan nombres de hojas y columnas.
  4. Escalamiento Alto = regla del Tutorial (Patrocinador; además Comité Directivo si el proyecto es Estratégico).
  5. Campo nuevo «Ancla afectada» en el RAID; si trae ancla, el riesgo es Alto sin importar su puntaje.
  6. Clasificación de cambios: fuera de este ciclo.
- **Reglas PULSE vigentes** (paquete §4.1, §4.2, §4.4, §4.8 y Tablero 21), resumidas en *Comportamiento*.
- El tipo de proyecto solo ordena el portafolio: **no** entra en el puntaje ni cambia nivel ni Puntos de Control.

## Cómo lo demuestra

- Una prueba automática por cada criterio de aceptación, nombrada con su código (CA-xx), que corre en cada
  cambio. Su salida queda en el archivo de verificación del spec (`progress/pmo-proyecto.md`).
- Excepción: los criterios marcados *(verificación manual)* (CA-20 y CA-24) se comprueban a mano; su
  evidencia (captura y recorrido con teclado, con fecha) queda en el mismo archivo de verificación.
- Los ejemplos numéricos y los Anexos A, B y C son datos de prueba fijos: el resultado esperado está escrito
  aquí, no lo decide quien prueba. Todos los criterios usan los valores por defecto del Anexo A.
- Un archivo de ejemplo de la versión 1 del esquema en `fixtures/`, con una prueba que lo abre (principio 8).

## Comportamiento

**Camino principal.** La persona crea el proyecto, captura sus datos y clasificación, y la app muestra de
inmediato nivel, matriz de Puntos de Control y salud. Cada cambio queda guardado en el archivo del proyecto.

**Nivel de gobierno** (paquete §4.1, Tutorial):
- Puntaje ponderado = suma de peso × calificación de los 10 factores (pesos de §4.1, suman 100 %). Se exigen
  los 10. ≥ 3,8 → Estratégico; ≥ 2,5 → Estándar; menor → Simple.
- Presupuesto y Duración se convierten a puntaje con los rangos de Parámetros (§4.1). Un valor justo en el
  corte cae en el puntaje menor. Duración en meses = días entre inicio y fin planificado ÷ 30, a un decimal.
- Nivel por anclas = el máximo de: Ciberseguridad (5 → Estratégico, 4 → Estándar), Impacto OT (≥ 4 →
  Estratégico, 3 → Estándar), Impacto regulatorio (≥ 4 → Estándar, nunca Estratégico), Continuidad (5 →
  Estratégico, 4 → Estándar).
- Un ancla vacía no eleva el nivel (cuenta como menor que el mínimo de su regla). Si **las cuatro** están
  vacías, el proyecto queda «Sin clasificar».
- Nivel final = el mayor de los dos. Si falta algún factor manual, el presupuesto o alguna fecha, o las cuatro
  anclas están vacías: «Sin clasificar», diciendo qué falta.
- Valores por defecto de pesos, rangos y cortes: Anexo A.

**Puntos de Control** (Tutorial):
- Modo por nivel: Simple → los 7 con visto bueno ágil; Estándar → PC2 a PC5 con reunión breve, PC1, PC6 y
  PC7 con visto bueno ágil; Estratégico → los 7 formales.
- Si Impacto OT ≥ 3 o Ciberseguridad ≥ 3 («ancla activa»): PC2 a PC5 llevan conformidad Ciber/OT con veto, y
  ninguno de ellos baja de reunión breve.
- Si algún ancla vale 5, el Comité Directivo aprueba PC3 y PC5 aunque el nivel no sea Estratégico.
- En Simple, PC7 solo aplica si el proyecto tiene un beneficio en dinero que medir.
- Quién aprueba cada PC por nivel: Anexo C (copiado del Tutorial el 2026-12-02).
- Una conformidad «Veto» se muestra como bloqueo del Punto de Control, con texto.
- Próximo PC = el primero **que aplica** cuya decisión no es «Aprobar» ni «Aprobar con condiciones». Los PC
  que no aplican se saltan. Si todos los que aplican están aprobados: «Todos los Puntos de Control aplicables
  aprobados».

**RAID** (paquete §4.2):
- Las reglas valen para los cuatro tipos (Riesgo, Incidencia, Dependencia, Supuesto): toda fila con
  probabilidad e impacto, o con ancla afectada, se puntúa. Una fila sin ambos valores ni ancla no tiene nivel.
- Puntaje = probabilidad × impacto. Alto ≥ 15, Medio ≥ 7, Bajo el resto.
- Si «Ancla afectada» trae un ancla, el nivel es Alto sin importar el puntaje.
- Escalamiento: Bajo → lo gestiona el Gerente de proyecto; Medio → se informa al Patrocinador, revisión cada
  dos semanas; Alto → Patrocinador de inmediato, y Comité Directivo si el proyecto es Estratégico.

**Salud del proyecto** (Tablero 21; la peor de cuatro señales):
- Riesgos: entre los no cerrados, nivel Alto (por puntaje o por ancla) → Crítico; Medio → Atención.
- Hitos (no completados): alguno Crítico → Crítico; alguno En riesgo o Atención, o alguno con fecha pasada →
  Atención.
- Calidad: una prueba «No pasa» de severidad Crítica o Alta → Crítico; una «No pasa» de menor severidad, o
  una «Pendiente» con el proyecto en Despliegue, Cierre o Realización de Beneficios → Atención.
- Presupuesto: % ejecutado (presupuesto ejecutado ÷ presupuesto aprobado) menos % de avance del cronograma
  > 12 puntos → Atención; > 25 puntos → Crítico. Si falta el presupuesto aprobado, el ejecutado o el % de
  avance, esta señal no se calcula y la app dice qué falta; la salud se calcula con las otras tres.
- «Riesgo no cerrado» = cualquier estado distinto de «Cerrado» (incluye «Materializado»).

**Beneficios** (paquete §4.8): % avance = (real − línea base) ÷ (meta − línea base), entre 0 % y 100 %;
vacío si falta un valor o si meta = línea base.

**Casos borde.**
- Proyecto recién creado sin clasificación: «Sin clasificar»; la matriz de PC no se muestra y dice por qué.
- Proyecto «En pausa» o «Cerrado»: se sigue calculando todo; el estado se muestra junto a la salud.
- Factor de puntaje fuera de 1 a 5, probabilidad o impacto fuera de 1 a 5, fecha fin antes que fecha
  inicio, presupuesto negativo: la app no lo acepta y dice por qué, en español.
- Pesos que no suman 100 %: aviso visible; no se calcula el nivel.

**Errores.**
- Archivo sin `_meta` válida, de otro módulo o de una versión de esquema desconocida: no se abre; mensaje
  con el motivo, en español (principio 11).
- Archivo editado a mano en Excel con un valor inválido (fuera de la lista o del rango): se abre; la celda
  se marca con el motivo y **su fila se excluye de todo cálculo** hasta corregirla, diciendo cuál.
- Archivo bloqueado o sin permiso de escritura (por OneDrive u otra persona): se avisa y no se pierde lo
  capturado.
- Archivo con etiqueta de sensibilidad cifrada: mensaje que lo explica; no se intenta leer.
- Archivo `.xlsm` o con macros: se rechaza (principio 17).

## Criterios de aceptación

- **CA-01** Dado que no hay proyectos, cuando la persona crea uno con nombre y datos generales y cierra la
  app, entonces al abrirla de nuevo el proyecto se abre con los mismos datos y su archivo contiene una
  hoja `_meta` con versión de esquema, tipo «pmo-proyecto», ID, autor y fecha.
- **CA-02** Dado un proyecto con presupuesto aprobado de 40.000 USD, inicio 2027-01-04 y fin planificado
  2027-02-15 (1,4 meses), los 8 factores manuales en 1 y las 4 anclas en 1, cuando se calcula con los valores
  del Anexo A, entonces Presupuesto y Duración valen 1, el nivel es Simple y el motivo dice que lo define el
  puntaje ponderado (1,00).
- **CA-03** Dados los 4 casos del Tutorial con las calificaciones del Anexo B, cuando se calculan con los
  pesos del Anexo A, entonces dan los puntajes y niveles de la última columna del Anexo B.
- **CA-04** Dado un presupuesto aprobado de exactamente 150.000 USD, cuando se convierte, entonces el
  puntaje de Presupuesto es 2; con 150.001 USD es 3.
- **CA-05** Dado un proyecto con 9 de 10 factores calificados, cuando se calcula, entonces el nivel es «Sin
  clasificar» y la app nombra el factor que falta.
- **CA-06** Dado un proyecto Estándar sin anclas activas, cuando se muestra la matriz, entonces PC1, PC6 y
  PC7 son visto bueno ágil y PC2 a PC5 son reunión breve, sin conformidad Ciber/OT.
- **CA-07** Dado un proyecto Simple con Ciberseguridad = 3 (no eleva el nivel, pero activa el ancla), cuando
  se muestra la matriz, entonces PC2 a PC5 son reunión breve y llevan conformidad Ciber/OT con veto.
- **CA-08** Dado un proyecto Simple sin beneficio en dinero, cuando se muestra la matriz, entonces PC7 aparece
  como «no aplica» con el motivo.
- **CA-09** Dado un riesgo abierto con probabilidad 2 e impacto 3 (puntaje 6) y «Ancla afectada» =
  Ciberseguridad, cuando se calcula, entonces su nivel es Alto y la salud del proyecto es Crítico.
- **CA-10** Dado un riesgo Alto en un proyecto Estándar, cuando se muestra su escalamiento, entonces dice
  «Patrocinador» y no dice «Comité Directivo»; en un proyecto Estratégico dice ambos.
- **CA-11** Dado un hito no completado con fecha anterior a hoy y estado «Saludable», cuando se calcula la
  salud, entonces la señal de hitos es Atención.
- **CA-12** Dado un proyecto con 50 % de presupuesto ejecutado y 30 % de avance, cuando se calcula, entonces
  la señal de presupuesto es Atención (20 puntos); con 60 % ejecutado es Crítico (30 puntos).
- **CA-13** Dada una prueba «No pasa» de severidad Alta, cuando se calcula, entonces la salud es Crítico y la
  causa mostrada es «Calidad».
- **CA-14** Dados cuatro PC aprobados (PC1 a PC4) y PC5 pendiente con fecha 2027-01-15, cuando se muestra
  el proyecto, entonces el próximo Punto de Control es PC5 con esa fecha.
- **CA-15** Dado un beneficio con línea base 10, meta 20 y real 25, cuando se calcula, entonces el avance es
  100 %; con real 5 es 0 %; con meta vacía queda vacío.
- **CA-16** Dado un formulario a medio llenar, cuando la app se cierra de forma inesperada y se vuelve a
  abrir, entonces se recupera todo menos, como máximo, el último campo que se estaba editando.
- **CA-17** Dado un `.xlsx` sin hoja `_meta`, cuando se intenta abrir, entonces no se abre y se muestra un
  mensaje en español que dice que no es un archivo de la app.
- **CA-18** Dado un archivo de la app editado en Excel con «Estado RAID» = «Quizás» en un riesgo de puntaje
  20, cuando se abre, entonces la celda se marca con el motivo, esa fila no cuenta en la salud y la app dice
  que la excluyó.
- **CA-19** Dado el archivo de ejemplo de la versión 1 del esquema en `fixtures/`, cuando corre la suite,
  entonces se abre sin errores.
- **CA-20** *(verificación manual)* Dado cualquier estado de salud o nivel mostrado, cuando se inspecciona la
  pantalla, entonces lleva texto o ícono además del color, y todas las acciones de este spec se pueden hacer
  solo con teclado.
- **CA-21** Dado un proyecto Simple sin beneficio en dinero, con PC1 a PC6 aprobados y PC7 «no aplica»,
  cuando se muestra el proyecto, entonces el próximo Punto de Control dice «Todos los Puntos de Control
  aplicables aprobados».
- **CA-22** Dado un proyecto con los 10 factores completos (puntaje 2,0), Impacto OT = 4 y las otras tres
  anclas vacías, cuando se calcula, entonces el nivel es Estratégico, elevado por Impacto OT; con las cuatro
  anclas vacías, el nivel es «Sin clasificar».
- **CA-23** Dado un proyecto sin presupuesto ejecutado capturado, cuando se calcula la salud, entonces la
  señal de presupuesto aparece como «no calculada: falta presupuesto ejecutado» y la salud usa las otras tres.
- **CA-24** *(verificación manual)* Dado un archivo creado por la app, cuando se abre en Excel, entonces se
  abre sin avisos de reparación.

## Puntos a clarificar

- **pregunta abierta** *(bloquea `plan`)* — ¿Cómo se asigna el ID de un proyecto ahora que no hay rangos por
  persona, y cómo se evita que dos personas usen el mismo ID sin un servidor? (Ejemplo: la app propone uno y
  avisa si ya existe en la carpeta.)
- **pregunta abierta** *(bloquea `plan`)* — Parámetros y pesos (rangos de presupuesto y duración, pesos de
  los 10 factores): ¿son **del equipo** (iguales en todos los proyectos) o **de cada archivo**? Si son de cada
  archivo, dos proyectos iguales pueden dar niveles distintos; si son del equipo, hay que decidir dónde viven
  sin servidor.
- **pregunta abierta** — ¿Qué define «beneficio en dinero» para que PC7 aplique en un proyecto Simple?
  (¿Un tipo de beneficio concreto, como Ahorro de costos o Incremento de margen?)
- **pregunta abierta** — ¿Dónde se crea el archivo de un proyecto nuevo: lo elige la persona cada vez o la
  app propone siempre la carpeta sincronizada del equipo?
- **suposición tomada** — Se agregan Patrocinador y Ubicación a los datos generales. *Base:* el Cronograma y
  la Transferencia los piden y hoy se escriben a mano (paquete §3.4, §6.2). *Riesgo:* bajo; si no se
  quieren, se quitan dos campos.
- **suposición tomada** — La app no tiene topes de filas (40 proyectos, 300 RAID, etc.); solo cumple los
  presupuestos de rendimiento de la constitución. *Base:* los topes venían del diseño de la plantilla.
  *Riesgo:* bajo.
- **suposición tomada** — Solo son editables los rangos de Presupuesto y Duración y los pesos de los 10
  factores (lo que hoy está en la hoja Parámetros). Los cortes de nivel (2,5 / 3,8), del RAID (7 / 15), de
  presupuesto (12 / 25 puntos) y las reglas de anclas son fijos. *Base:* el paquete solo declara editables
  los rangos; los pesos se avisan si no suman 100 %. *Riesgo:* si el responsable quiere editar cortes, crece
  la lista de parámetros y los criterios siguen valiendo solo con los valores por defecto.
- **suposición tomada** — El presupuesto ejecutado se captura a mano en los datos generales, como hoy.
  *Base:* la hoja Proyectos ya lo tiene. *Riesgo:* bajo.
- **suposición tomada** — Las reglas del RAID (puntaje, ancla, escalamiento y salud) valen para sus cuatro
  tipos. *Base:* así lo calcula hoy el Tablero 21. *Riesgo:* si el responsable quiere excluir supuestos o
  dependencias, cambia la señal de riesgos.
- **suposición tomada** — En este ciclo, el % de avance del cronograma se captura a mano en los datos
  generales; cuando exista `pmo-cronograma`, se calcula desde ahí y deja de capturarse. *Base:* Decisión 1
  (todo en un archivo) y duda 7 del paquete. *Riesgo:* el campo cambia de capturado a calculado en el
  siguiente spec.
- **suposición tomada** — Las pantallas siguen como referencia el Dashboard de llenado (24) y el Tutorial.
  *Base:* son las herramientas que el responsable ya usa. *Riesgo:* si el responsable quiere otro diseño,
  hace falta un boceto aprobado antes de `plan`.
- **decisión diferida** — Clasificación de cambios (Menor, Moderado, Mayor) y su umbral (duda 4 del paquete).
- **decisión diferida** — Validación de pesos y rangos con el Comité Directivo (duda 15 del paquete).
- **decisión diferida** — Importar libros PULSE existentes (Decisión 3).
- **área no formulable** — Qué pasa cuando dos personas abren y editan el mismo archivo a la vez desde
  OneDrive. Se sabe que puede pasar; todavía no está claro si es un caso real del equipo.
- **área no formulable** — Los controles adicionales por fase del Tutorial (Caso de Negocio, Dictamen de
  Ciberseguridad, Revisión de Arquitectura…): si la app debe registrarlos o solo mostrarlos como guía.

## Revisiones

| Fecha | Cambio | Porqué |
|-------|--------|--------|
| 2026-12-02 | Borrador inicial. | Fase specify de ASDD; 6 decisiones de alcance aceptadas por el responsable (más el modo de trabajo: aprobar fase por fase). |
| 2026-12-02 | Revisión en frío: PC «no aplica» se saltan; anclas parcialmente vacías; tipos del RAID; señal de presupuesto sin datos; celda→fila; verificación manual de CA-20 y CA-24; enmienda como prerrequisito; Anexos A-C; CA-21 a CA-24. | 12 hallazgos del revisor; ninguno de aritmética. |
| 2026-12-02 | Spec aprobado por el responsable, ítem por ítem (no en autopiloto): «Apruebo el spec». | Cierre de specify; sigue `clarify`. |

## Anexo A — Valores por defecto

Pesos (suman 100 %): Impacto al negocio 15 % · Presupuesto 12 % · Complejidad tecnológica 12 % · Duración 10 %
· Complejidad de implementación 10 % · Dependencias 10 % · Criticidad operacional 10 % · Número de áreas
involucradas 8 % · Número de proveedores 8 % · Riesgo residual general 5 %.

| Puntaje | Presupuesto aprobado, hasta (USD, incluido) | Duración planificada, hasta (meses, incluido) |
|---|---|---|
| 1 | 50.000 | 2 |
| 2 | 150.000 | 4 |
| 3 | 500.000 | 8 |
| 4 | 2.000.000 | 14 |
| 5 | más de 2.000.000 | más de 14 |

Cortes fijos: nivel por puntaje 2,5 y 3,8 · RAID 7 y 15 · presupuesto 12 y 25 puntos.

## Anexo B — Casos del Tutorial (copiados el 2026-12-02)

Orden de factores: Impacto · Presupuesto · Compl. tecnológica · Duración · Compl. implementación · Dependencias
· Criticidad · Áreas · Proveedores · Riesgo residual. Presupuesto y Duración ya convertidos a puntaje.

| Caso | Factores | Anclas (Ciber, OT, Reg., Cont.) | Puntaje y nivel esperados |
|---|---|---|---|
| Firmware de switches en oficina | 1,1,1,1,1,1,1,1,1,1 | 1, 1, 1, 1 | 1,00 → Simple |
| Aplicación con proveedor nuevo | 3,2,3,2,3,2,3,3,4,2 | 2, 1, 1, 2 | 2,71 → Estándar |
| Modernización SCADA Planta Umaña | 4,3,4,3,3,3,4,3,3,3 | 4, 4, 2, 3 | 3,37 → Estándar por puntaje; Estratégico por ancla OT |
| Migración del ERP corporativo | 5,5,4,4,5,4,5,5,4,3 | 3, 1, 3, 4 | 4,50 → Estratégico (las anclas dan Estándar) |

## Anexo C — Quién aprueba cada Punto de Control (Tutorial, copiado el 2026-12-02)

| PC | Simple | Estándar | Estratégico |
|---|---|---|---|
| PC1 Listo para el kickoff | Patrocinador + TI | Patrocinador + TI | Patrocinador + TI; Comité informado |
| PC2 Listo para iniciar la planificación | Patrocinador + TI | Patrocinador + TI | Patrocinador + TI + Finanzas |
| PC3 Listo para Ejecutar | Patrocinador | Patrocinador | Comité Directivo |
| PC4 Listo para Desplegar | Patrocinador + TI | Patrocinador + Arquitectura | Patrocinador + Arquitectura |
| PC5 Listo para Operar | Operaciones + Patrocinador | Operaciones + Patrocinador | Operaciones + Patrocinador + Comité |
| PC6 Listo para Cerrar | Patrocinador | Patrocinador + Dueño del Negocio | Patrocinador + Dueño del Negocio |
| PC7 Beneficios Confirmados | Dueño del Negocio | Dueño del Negocio + Finanzas | Dueño del Negocio + Finanzas; Comité informado |

Con ancla activa (Ciber u OT ≥ 3), PC2 a PC5 suman la conformidad Ciber/OT con veto. Si algún ancla vale 5,
el Comité Directivo aprueba PC3 y PC5 aunque el nivel no sea Estratégico.
