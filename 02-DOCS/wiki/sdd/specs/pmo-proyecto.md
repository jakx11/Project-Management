---
type: spec
title: Spec — Núcleo PMO · Proyecto y gobierno
description: QUÉ y PORQUÉ del registro de un proyecto PULSE en la app — datos generales, nivel de gobierno, Puntos de Control, hitos, RAID, pruebas, beneficios y salud del proyecto.
tags: [sdd, spec, pmo]
timestamp: 2026-12-04T12:00:00Z
topic: sdd
slug: pmo-proyecto
status: clarified
branch: spec-pmo-proyecto
---

# Spec — Núcleo PMO · Proyecto y gobierno

> Slug: `pmo-proyecto` · Estado: aclarado (revisado por constitución v2.0.0) · Creado: 2026-12-02
> Hereda: [constitución](../constitution.md) v2.0.0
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
el tope de 40, ni deja a la app como fuente principal de los datos (constitución v2.0.0, principios 3a y
4a). Por eso no alcanza. **No construir** queda registrado como dirección válida y descartada por el
responsable el 2026-12-02.

## Objetivos

- Una persona del equipo registra un proyecto PULSE **una sola vez, en la app**, y lo vuelve a encontrar al
  abrirla sin pedir nada más. La app es la fuente principal de los datos.
- Cada guardado deja una **copia de solo lectura** del proyecto en la carpeta del equipo, para que el resto
  del equipo y el Portafolio la vean, y para que ningún dato viva solo en un equipo.
- El nivel de gobierno, el modo de aprobación de cada Punto de Control y la salud del proyecto **los
  calcula la app** con las reglas PULSE vigentes, sin que nadie los escriba.
- Las reglas que hoy solo están escritas en el Tutorial (regla de ancla del RAID, escalamiento) **se
  aplican**, no solo se muestran.
- Con un botón, el proyecto se **exporta a `.xlsx`** con el formato del libro de portafolio PULSE (mismos
  nombres de hojas y columnas), legible por cualquier persona.

## Fuera de alcance

- Cronograma, Fechas clave y Resumen del cronograma → spec `pmo-cronograma`.
- Transferencia y Cierre (paquete, pendientes, contratos, firmas) → spec `pmo-transferencia-cierre`.
- La vista Portafolio que junta varios proyectos, filtros por gerente, beneficios por tipo → spec `pmo-portafolio`.
- **Importar** desde Excel (un Excel exportado por la app o un libro PULSE heredado: por persona, 25, 27),
  incluido tomar un proyecto publicado por otra persona para seguir editándolo → spec `pmo-importacion`.
- Ver proyectos de otras personas → spec `pmo-portafolio` (lee las copias publicadas).
- Editar los datos en Excel y que vuelvan a la app sin importar: no existe; Excel no es fuente de datos.
- Clasificación de cambios (Menor, Moderado, Mayor) → decisión diferida (umbral sin definir).
- Base compartida en la nube, SharePoint Lists, Microsoft Graph, Databricks → fuera por constitución (principio 4).
- Módulo de Plantas de Energía → módulo separado (principio 10).
- Envío de correos, notificaciones o recordatorios de escalamiento: la app **muestra** a quién se escala,
  no avisa a nadie.
- Permisos por persona dentro de la app: cada persona edita solo los proyectos de su propia base; el acceso a
  la carpeta del equipo lo da SharePoint.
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
4. **Registrar riesgos/incidencias/dependencias/supuestos (RAID), pruebas y beneficios**, con los
   campos y valores permitidos del paquete (§3.1 y lista de valores), más el campo nuevo **«Ancla afectada»**
   en el RAID. *(Enmendado el 2026-12-08 por la spec `pmo-cronograma`.)* «Registrar hitos» sale: la persona
   **ve los hitos vigentes** (los del cronograma o, sin cronograma, los de referencia capturados antes), de solo
   lectura y con su origen. Los datos generales ya no permiten capturar el % de avance del cronograma: se muestra
   el **vigente** con su origen (cierra la suposición validada el 2026-12-02 sobre el % de avance).
5. **Guardar como borrador y retomar** cualquier formulario; un cierre inesperado pierde como máximo el
   último campo editado (principio 20). Excepción: el diálogo «Nuevo proyecto» no guarda borrador; es corto y el
   proyecto no existe hasta guardarlo (decisión del responsable, 2026-12-10).
6. **Ver la lista de sus proyectos y retomar cualquiera** de los guardados en su app.
7. **Indicar una sola vez la carpeta del equipo** (la de SharePoint sincronizada con OneDrive). Ahí la app
   publica las copias de sus proyectos; la persona puede elegir una subcarpeta propia.
8. **Editar los parámetros del equipo** (rangos de Presupuesto y Duración, pesos de los 10 factores) en una
   pantalla aparte, que avisa antes de guardar que el cambio afecta a todos los proyectos.
9. **Cambiar entre fondo oscuro y fondo claro**; la app recuerda la elección de cada persona.
10. **Exportar un proyecto a Excel** con un botón, eligiendo dónde guardar el archivo.
11. **Recuperar sus proyectos** desde sus copias publicadas en la carpeta del equipo, si su base local se
    perdió o cambió de equipo (principio 4b).

Condición previa: la carpeta del equipo está configurada. Nadie necesita credenciales. Los datos se guardan
en la base local de cada persona (principio 3a), que nunca está en una carpeta sincronizada (principio 4a).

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
- **Copia publicada** del proyecto en la carpeta del equipo después de cada guardado, con su estado visible:
  «Publicado» o «Pendiente de publicar» (si la carpeta no está disponible). *(Enmendado el 2026-12-08 por
  `pmo-cronograma`.)* La copia lleva también el cronograma y los valores de referencia (hitos y % capturados
  antes), y cambia su versión de esquema (principio 8a); las copias de la versión anterior se siguen leyendo.
- **Excel exportado** con las hojas del libro de portafolio PULSE (Proyectos, Clasificación, Puntos de
  Control, Hitos, RAID, Pruebas, Beneficios), sus mismos encabezados de columna, una hoja visible
  **Parámetros** con los valores con que se calculó el proyecto (rangos de Presupuesto y Duración y pesos de
  los 10 factores, como la hoja Parámetros del libro PULSE) y una hoja oculta `_meta` con versión de
  esquema, tipo «pmo-proyecto», ID, autor y fecha (principio 3b). *(Enmendado el 2026-12-08 por
  `pmo-cronograma`.)* La hoja Hitos y la columna «% avance del cronograma» llevan los valores **vigentes**
  (calculados del cronograma o, sin cronograma, los de referencia), con su origen indicado.

**Referencia visual.** Un boceto de la pantalla del proyecto (datos generales, nivel de gobierno y matriz de
Puntos de Control), en modo oscuro y en modo claro, **aprobado por el responsable antes de `plan`**.
**Aprobado el 2026-12-02:** [`bocetos/pmo-proyecto.html`](../../design/bocetos/pmo-proyecto.html); el sistema
visual quedó registrado en `DESIGN.md` (raíz del proyecto). Ese boceto
aplica la identidad PULSE y los [principios de diseño adaptados de Hallmark](../../design/principios-de-diseno.md):
fondo oscuro por defecto con cambio a claro, paleta PULSE con el naranja como acento-señal, modo oscuro
diseñado aparte (nunca invertido), máximo 2 familias tipográficas y 3 pesos, escala fija de espacios, 8 estados
por control y movimiento corto que respeta «reducir movimiento». Hasta que el boceto esté aprobado, las
pantallas no tienen referencia y `plan` no empieza.

## Qué debe respetar

- **Constitución v2.0.0** completa; en especial: SQLite local por persona (3a), Excel solo para exportar e
  importar con `_meta` (3b), copia publicada en la carpeta del equipo y base nunca sincronizada (4a), datos
  recuperables desde la copia (4b), TDD y ≥ 80 % de cobertura en dominio (7), migraciones y fixtures (8a),
  español en pantalla, hojas y columnas (9), módulo PMO aislado de Plantas (10), errores visibles (11),
  Electron seguro y copias como entrada no confiable (16-17), WCAG 2.2 AA (19), borrador y recuperación (20).
- **Decisiones del 2026-12-02** (decisions.md): constitución v2.0.0 (la app es la fuente principal, SQLite,
  publicación, Excel para exportar e importar); interfaz en español y código en inglés.
- **Decisiones de este spec (2026-12-02)**, aceptadas por el responsable:
  1. ~~Un `.xlsx` por proyecto con todo adentro~~ *(reemplazada por la constitución v2.0.0: los datos viven
     en la app y se publica una copia por proyecto)*. Se mantiene: se acaban los rangos de IDs por persona y
     el tope de 40.
  2. El ciclo de vida son las **7 fases PULSE** con PC1 a PC7. Las 5 etapas de la constitución quedan como
     texto descriptivo → incorporado en la constitución v2.0.0 (ratificada el 2026-12-02).
  3. La importación (Excel propio y libros PULSE) va en el spec `pmo-importacion`; la exportación conserva
     los nombres de hojas y columnas de PULSE.
  4. Escalamiento Alto = regla del Tutorial (Patrocinador; además Comité Directivo si el proyecto es Estratégico).
  5. Campo nuevo «Ancla afectada» en el RAID; si trae ancla, el riesgo es Alto sin importar su puntaje.
  6. Clasificación de cambios: fuera de este ciclo.
- **Reglas PULSE vigentes** (paquete §4.1, §4.2, §4.4, §4.8 y Tablero 21), resumidas en *Comportamiento*.
- El tipo de proyecto solo ordena el portafolio: **no** entra en el puntaje ni cambia nivel ni Puntos de Control.
- **Decisiones de *clarify* (2026-12-02)**, una por pregunta (ver *Aclaraciones*): carpeta del equipo
  configurada una vez; ID `P-###` siguiente libre e inmutable; parámetros únicos del equipo; beneficio en
  dinero por tipo; diseño PULSE + Hallmark adaptado, sin recursos de internet (fuentes dentro del instalador).

## Cómo lo demuestra

- Una prueba automática por cada criterio de aceptación, nombrada con su código (CA-xx), que corre en cada
  cambio. Su salida queda en el archivo de verificación del spec (`progress/pmo-proyecto.md`).
- Excepción: los criterios marcados *(verificación manual)* (CA-20, CA-24 y CA-31) se comprueban a mano; su
  evidencia (captura y recorrido con teclado, con fecha) queda en el mismo archivo de verificación.
- Los ejemplos numéricos y los Anexos A, B y C son datos de prueba fijos: el resultado esperado está escrito
  aquí, no lo decide quien prueba. Todos los criterios usan los valores por defecto del Anexo A.
- Un ejemplo de la copia publicada y otro del Excel exportado (versión 1) en `fixtures/`, cada uno con una
  prueba que lo lee, y una prueba de migración de la base desde cada versión anterior (principio 8a).

## Comportamiento

**Camino principal.** La persona crea el proyecto, captura sus datos y clasificación, y la app muestra de
inmediato nivel, matriz de Puntos de Control y salud. Cada cambio queda guardado en la app y, al guardar, se
publica la copia del proyecto en la carpeta del equipo.

**Nivel de gobierno** (paquete §4.1, Tutorial):
- Puntaje ponderado = suma de peso × calificación de los 10 factores (pesos de §4.1, suman 100 %). Se exigen
  los 10. ≥ 3,8 → Estratégico; ≥ 2,5 → Estándar; menor → Simple. El puntaje se redondea a 2 decimales y ese
  valor redondeado es el que se compara con los umbrales (3,795 → 3,80 → Estratégico; solo ocurre con pesos
  decimales; decisión del responsable, 2026-12-11).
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
- Próximo PC = el primero **que aplica** cuya decisión no es «Aprobar» ni «Aprobar con condiciones», o que
  tiene conformidad Ciber/OT «Veto» (un PC vetado no cuenta como aprobado y se muestra «Bloqueado por veto
  Ciber/OT»; validado el 2026-12-04). Los PC que no aplican se saltan. Si todos los que aplican están aprobados: «Todos los Puntos de Control aplicables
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

**Publicación.**
- Cada guardado publica una copia de solo lectura del proyecto en la carpeta del equipo (o en la subcarpeta
  de la persona). La copia identifica módulo, versión de esquema, ID, autor y fecha.
- Si la carpeta no está disponible (OneDrive detenido, sin permiso, disco lleno), lo capturado **queda
  guardado en la app**, el proyecto se marca «Pendiente de publicar» y se publica solo cuando la carpeta vuelve.
- Nadie edita la copia publicada: si alguien la modifica a mano, la siguiente publicación la reemplaza.

**Exportación a Excel.** El botón «Exportar a Excel» genera el libro con el formato PULSE descrito en *Qué
resultado obtiene*, en la ubicación que elija la persona. Exportar no cambia nada en la app.

**Recuperación.** «Recuperar mis proyectos» busca en la carpeta del equipo las copias publicadas por esa
persona y reconstruye su base local con ellas; si en la app ya existe un proyecto con el mismo ID, pregunta
antes de reemplazarlo.

**Carpeta del equipo e ID.**
- Al primer uso, la app pide la carpeta del equipo. Sin carpeta configurada no se puede crear un proyecto.
- Al crear un proyecto, la app propone como ID `P-` más tres dígitos: el número siguiente al más alto que
  encuentra entre las copias publicadas en la carpeta del equipo y sus subcarpetas y los proyectos de su propia
  app (`P-001` si no hay ninguno). La persona puede aceptarlo
  o escribir otro libre con el mismo formato.
- Una vez creado, el ID no se cambia. Única excepción: si dos copias publicadas tienen el mismo ID (por
  ejemplo, dos personas crearon un proyecto antes de que OneDrive sincronizara), la app de cada autor muestra
  el choque con un error en español y permite reasignar el ID de su propio proyecto.
- Un ID con otro formato, o uno que ya existe, no se acepta y la app dice por qué.

**Parámetros del equipo.**
- Hay un solo juego de parámetros para todo el equipo, guardado en la carpeta del equipo. Todos los proyectos
  calculan con él.
- Cada proyecto guarda los valores con que se calculó la última vez; se ven en su copia publicada y en la
  hoja Parámetros del Excel exportado.
- Si al abrir un proyecto los parámetros del equipo difieren de su copia, la app recalcula y, si el nivel
  cambió, lo dice («El nivel pasó de Estándar a Estratégico por cambio de parámetros»).
- Si no existe el archivo de parámetros del equipo, la app usa los valores del Anexo A y lo dice.

**Beneficio en dinero.** Cuenta como beneficio en dinero un beneficio de tipo *Ahorro de costos*, *Incremento
de margen* o *Prevención de pérdidas*. En un proyecto Simple, PC7 aplica si existe al menos uno.

**Apariencia.** La app abre en fondo oscuro la primera vez; el cambio a claro (y de vuelta) se recuerda por
persona. Ningún recurso visual (fuentes, imágenes) se descarga de internet.

**Casos borde.**
- Proyecto recién creado sin clasificación: «Sin clasificar»; la matriz de PC no se muestra y dice por qué.
- Proyecto «En pausa» o «Cerrado»: se sigue calculando todo; el estado se muestra junto a la salud.
- Factor de puntaje fuera de 1 a 5, probabilidad o impacto fuera de 1 a 5, fecha fin antes que fecha
  inicio, presupuesto negativo: la app no lo acepta y dice por qué, en español.
- Pesos que no suman 100 %: aviso visible; no se calcula el nivel.

**Errores.**
- Carpeta del equipo no disponible: se guarda en la app y queda «Pendiente de publicar» (ver *Publicación*).
- Copia publicada ilegible, de otro módulo o de una versión de esquema desconocida (al proponer ID o al
  recuperar): no se usa, pero se lista con el motivo, en español (principio 11).
- Base local de una versión anterior: se migra al abrir la app, sin perder datos (principio 8a); si la
  migración falla, la app no abre la base, lo dice y ofrece «Recuperar mis proyectos».
- El destino elegido para exportar no se puede escribir (por ejemplo, el archivo está abierto en Excel):
  se avisa y no se pierde nada en la app.

## Criterios de aceptación

- **CA-01** Dado que no hay proyectos, cuando la persona crea uno con nombre y datos generales, guarda y cierra
  la app, entonces al abrirla de nuevo el proyecto está con los mismos datos, y en la carpeta del equipo hay
  una copia publicada que lo identifica con módulo, versión de esquema, ID, autor y fecha.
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
- **CA-11** Dado un hito **vigente** no completado con fecha anterior a hoy y estado «Saludable», venga del
  cronograma (tarea hito Atrasada) o de referencia, con el reloj de prueba fijo, cuando se calcula la salud,
  entonces la señal de hitos es Atención. *(Enmendado el 2026-12-08 por `pmo-cronograma`.)*
- **CA-12** Dado un proyecto con 50 % de presupuesto ejecutado y 30 % de avance **vigente** (del cronograma o,
  sin cronograma, de referencia), cuando se calcula, entonces la señal de presupuesto es Atención (20 puntos);
  con 60 % ejecutado es Crítico (30 puntos). *(Enmendado el 2026-12-08 por `pmo-cronograma`.)*
- **CA-13** Dada una prueba «No pasa» de severidad Alta, cuando se calcula, entonces la salud es Crítico y la
  causa mostrada es «Calidad».
- **CA-14** Dados cuatro PC aprobados (PC1 a PC4) y PC5 pendiente con fecha 2027-01-15, cuando se muestra
  el proyecto, entonces el próximo Punto de Control es PC5 con esa fecha.
- **CA-15** Dado un beneficio con línea base 10, meta 20 y real 25, cuando se calcula, entonces el avance es
  100 %; con real 5 es 0 %; con meta vacía queda vacío.
- **CA-16** Dado un formulario a medio llenar, cuando la app se cierra de forma inesperada y se vuelve a
  abrir, entonces se recupera todo menos, como máximo, el último campo que se estaba editando. El formulario
  ya no tiene hitos ni % de avance editables; un borrador antiguo con cambios en hitos o % los conserva como
  valores de referencia. *(Enmendado el 2026-12-08 por `pmo-cronograma`.)*
- **CA-17** Dada la carpeta del equipo no disponible, cuando la persona guarda un cambio, entonces el cambio
  queda en la app, el proyecto muestra «Pendiente de publicar», y cuando la carpeta vuelve a estar disponible
  la copia se publica y el estado pasa a «Publicado».
- **CA-18** Dada una base local vacía y tres copias publicadas por esa persona en la carpeta del equipo,
  cuando usa «Recuperar mis proyectos», entonces los tres proyectos aparecen en su app con los mismos datos,
  incluidos su cronograma y sus valores de referencia;
  si uno ya existía con el mismo ID, la app pregunta antes de reemplazarlo. *(Enmendado el 2026-12-08 por
  `pmo-cronograma`.)*
- **CA-19** Dados los ejemplos en `fixtures/` de la copia publicada y del Excel exportado (versión 1 y la
  versión nueva que trae `pmo-cronograma`), y una base de la versión anterior con hitos y % capturados, cuando
  corre la suite, entonces los ejemplos se leen sin errores y la base se migra sin perder datos (los hitos y
  el % pasan a referencia; CR-18 de `pmo-cronograma`). *(Enmendado el 2026-12-08 por `pmo-cronograma`.)*
- **CA-20** *(verificación manual)* Dado cualquier estado de salud o nivel mostrado, cuando se inspecciona la
  pantalla, entonces lleva texto o ícono además del color, y todas las acciones de este spec se pueden hacer
  solo con teclado. Incluye las pantallas de `pmo-cronograma` y la etiqueta «Referencia (capturado a mano)».
  *(Enmendado el 2026-12-08 por `pmo-cronograma`.)*
- **CA-21** Dado un proyecto Simple sin beneficio en dinero, con PC1 a PC6 aprobados y PC7 «no aplica»,
  cuando se muestra el proyecto, entonces el próximo Punto de Control dice «Todos los Puntos de Control
  aplicables aprobados».
- **CA-22** Dado un proyecto con los 10 factores completos (puntaje 2,0), Impacto OT = 4 y las otras tres
  anclas vacías, cuando se calcula, entonces el nivel es Estratégico, elevado por Impacto OT; con las cuatro
  anclas vacías, el nivel es «Sin clasificar».
- **CA-23** Dado un proyecto sin presupuesto ejecutado capturado, cuando se calcula la salud, entonces la
  señal de presupuesto aparece como «no calculada: falta presupuesto ejecutado» y la salud usa las otras tres.
  El avance que usa la señal es el **vigente**; si no hay cronograma ni % de referencia, la señal aparece como
  «no calculada: falta el cronograma». *(Enmendado el 2026-12-08 por `pmo-cronograma`.)*
- **CA-25** Dada una carpeta del equipo con copias publicadas `P-003` y `P-017` (en subcarpetas distintas), cuando se
  crea un proyecto nuevo, entonces la app propone `P-018`; en una carpeta vacía propone `P-001`.
- **CA-26** Dadas dos copias publicadas con ID `P-005` de autores distintos, cuando la app de uno de ellos las
  encuentra, entonces muestra el choque con un error en español y permite reasignar el ID de su propio
  proyecto; en cualquier otro caso, el ID de un proyecto creado no se puede editar.
- **CA-27** Dado un proyecto con factores 5,3,4,3,4,3,4,4,3,3 (orden del Anexo B) y anclas en 1, calculado con
  los pesos del Anexo A (puntaje 3,70, Estándar), cuando los parámetros del equipo cambian Impacto a 20 % y
  Número de proveedores a 3 % y se abre el proyecto, entonces la app muestra puntaje 3,80, nivel Estratégico
  y el aviso «El nivel pasó de Estándar a Estratégico por cambio de parámetros».
- **CA-28** Dada una carpeta del equipo sin archivo de parámetros, cuando se calcula un proyecto, entonces usa
  los valores del Anexo A y muestra que está usando los valores por defecto.
- **CA-29** Dado un proyecto Simple cuyo único beneficio es de tipo *Reducción de ineficiencias*, cuando se
  muestra la matriz, entonces PC7 «no aplica»; si se agrega un beneficio de tipo *Ahorro de costos*, PC7 aplica.
- **CA-30** Dada una instalación nueva, cuando se abre la app, entonces se ve en fondo oscuro; si la persona
  cambia a claro, cierra y vuelve a abrir, se ve en claro.
- **CA-31** *(verificación manual)* Dado el equipo sin conexión a internet, cuando se usan todas las pantallas
  de este spec, entonces se ven igual (mismas fuentes) y no hay ningún intento de conexión externa.
- **CA-24** *(verificación manual)* Dado un proyecto exportado con «Exportar a Excel», cuando se abre en Excel,
  entonces se abre sin avisos de reparación y tiene las hojas Proyectos, Clasificación, Puntos de Control,
  Hitos, RAID, Pruebas, Beneficios y Parámetros con los encabezados de la plantilla PULSE, más la hoja
  oculta `_meta`.
- **CA-32** Dado un proyecto con datos en todas sus secciones, cuando se exporta a Excel, entonces cada valor
  capturado aparece en la hoja y columna PULSE que le corresponde, y los datos en la app no cambian. Los hitos
  y el % de avance que aparecen en el Excel son los **vigentes**, no captura. *(Enmendado el 2026-12-08 por
  `pmo-cronograma`.)*
- **CA-33** Dado un proyecto calculado con parámetros del equipo que cambian Impacto a 20 %, cuando se
  exporta a Excel, entonces la hoja Parámetros muestra Impacto 20 % y los rangos de Presupuesto y Duración
  con que se calculó, iguales a los de su copia publicada.

## Puntos a clarificar

- ~~**pregunta abierta** *(bloquea `plan`)* — ¿El responsable aprueba el boceto de la pantalla del proyecto
  (modo oscuro y claro)?~~ **Resuelta el 2026-12-02:** boceto aprobado («Apruebo el boceto»); ver *Aclaraciones*.
- **suposición tomada** *(validada 2026-12-02)* — Se agregan Patrocinador y Ubicación a los datos generales. *Base:* el Cronograma y
  la Transferencia los piden y hoy se escriben a mano (paquete §3.4, §6.2). *Riesgo:* bajo; si no se
  quieren, se quitan dos campos.
- **suposición tomada** *(validada 2026-12-02)* — La app no tiene topes de filas (40 proyectos, 300 RAID, etc.); solo cumple los
  presupuestos de rendimiento de la constitución. *Base:* los topes venían del diseño de la plantilla.
  *Riesgo:* bajo.
- **suposición tomada** *(validada 2026-12-02)* — Solo son editables los rangos de Presupuesto y Duración y los pesos de los 10
  factores (lo que hoy está en la hoja Parámetros). Los cortes de nivel (2,5 / 3,8), del RAID (7 / 15), de
  presupuesto (12 / 25 puntos) y las reglas de anclas son fijos. *Base:* el paquete solo declara editables
  los rangos; los pesos se avisan si no suman 100 %. *Riesgo:* si el responsable quiere editar cortes, crece
  la lista de parámetros y los criterios siguen valiendo solo con los valores por defecto.
- **suposición tomada** *(validada 2026-12-02)* — El presupuesto ejecutado se captura a mano en los datos generales, como hoy.
  *Base:* la hoja Proyectos ya lo tiene. *Riesgo:* bajo.
- **suposición tomada** *(validada 2026-12-04, de `analyze` #8)* — CA-19 se cumple en esta versión con los ejemplos
  v1 y la migración desde una base vacía; la prueba de «migrar sin perder datos» se vuelve real con el
  primer esquema v2. *Base:* no existe una versión anterior con datos. *Riesgo:* bajo; la ruta de
  migración queda probada desde el primer día.
- **suposición tomada** *(validada 2026-12-04, de `analyze` #11)* — Un PC con conformidad «Veto» no cuenta como
  aprobado aunque su decisión diga «Aprobar»: sigue siendo el próximo PC y se muestra «Bloqueado por veto
  Ciber/OT». *Base:* el veto existe para frenar el avance. *Riesgo:* si el Comité quiere que el veto solo
  sea informativo, cambia una regla de `nextControlPoint`.
- **suposición tomada** *(validada 2026-12-02)* — Las reglas del RAID (puntaje, ancla, escalamiento y salud) valen para sus cuatro
  tipos. *Base:* así lo calcula hoy el Tablero 21. *Riesgo:* si el responsable quiere excluir supuestos o
  dependencias, cambia la señal de riesgos.
- **suposición tomada** *(validada 2026-12-02)* — En este ciclo, el % de avance del cronograma se captura a mano en los datos
  generales; cuando exista `pmo-cronograma`, se calcula desde ahí y deja de capturarse. *Base:* Decisión 1
  (los datos del proyecto juntos en la app) y duda 7 del paquete. *Riesgo:* el campo cambia de capturado a calculado en el
  siguiente spec. **Cerrada el 2026-12-08 por la spec `pmo-cronograma`:** el % se calcula del cronograma; el
  capturado se conserva como referencia.
- **suposición tomada** *(validada 2026-12-02)* — «Recuperar mis proyectos» entra en este spec, no en `pmo-importacion`. *Base:* el
  principio 4b exige que ningún dato viva solo en un equipo desde la primera versión. *Riesgo:* bajo; suma
  una acción y el CA-18.
- **suposición tomada** *(validada 2026-12-02)* — Se publica en **cada guardado**, sin botón «Publicar». *Base:* recomendación A
  aceptada («cada vez que guarda»). *Riesgo:* si se prefiere publicar a mano, el Portafolio puede ver datos
  a medio capturar o atrasados.
- ~~**decisión diferida** — Mayúsculas en encabezados de tabla y etiquetas.~~ **Decidida con el boceto
  (2026-12-02):** sin mayúsculas sostenidas; todo en mayúscula inicial.
- **decisión diferida** — Clasificación de cambios (Menor, Moderado, Mayor) y su umbral (duda 4 del paquete).
- **decisión diferida** — Validación de pesos y rangos con el Comité Directivo (duda 15 del paquete).
- **decisión diferida** — Importar desde Excel (propio y libros PULSE) y tomar proyectos de otra persona:
  spec `pmo-importacion`.
- **área no formulable** — Los controles adicionales por fase del Tutorial (Caso de Negocio, Dictamen de
  Ciberseguridad, Revisión de Arquitectura…): si la app debe registrarlos o solo mostrarlos como guía.

## Revisiones

| Fecha | Cambio | Porqué |
|-------|--------|--------|
| 2026-12-02 | Borrador inicial. | Fase specify de ASDD; 6 decisiones de alcance aceptadas por el responsable (más el modo de trabajo: aprobar fase por fase). |
| 2026-12-02 | Revisión en frío: PC «no aplica» se saltan; anclas parcialmente vacías; tipos del RAID; señal de presupuesto sin datos; celda→fila; verificación manual de CA-20 y CA-24; enmienda como prerrequisito; Anexos A-C; CA-21 a CA-24. | 12 hallazgos del revisor; ninguno de aritmética. |
| 2026-12-02 | Spec aprobado por el responsable, ítem por ítem (no en autopiloto): «Apruebo el spec». | Cierre de specify; sigue `clarify`. |
| 2026-12-02 | *Clarify*: 4 preguntas resueltas; suposición de pantallas reemplazada por restricción de diseño PULSE + Hallmark y boceto previo a `plan`; CA-25 a CA-31. | Respuestas del responsable (ver *Aclaraciones*). Suposiciones 1 a 6 pendientes de validar. |
| 2026-12-02 | *Clarify* cerrado: 6 suposiciones validadas por el responsable («Sí, las 6»); estado `clarified`. | Pendiente antes de `plan`: boceto aprobado y enmienda v1.0.1 de la constitución. |
| 2026-12-02 | Spec aclarado aprobado por el responsable, ítem por ítem (no en autopiloto): «Apruebo el spec aclarado». | Cierre de la etapa 2 (Spec) de ASDD. |
| 2026-12-02 | **Revisión por constitución v2.0.0**: datos en la app (SQLite local), publicación de copia de solo lectura, exportación a Excel con formato PULSE, recuperación desde copias; CA-01, CA-17, CA-18, CA-19, CA-24, CA-25, CA-26 reescritos; CA-32 nuevo; importación movida a `pmo-importacion`; cerrada el área «edición simultánea» (cada persona edita solo su base). Estado vuelve a borrador. | Pedido del responsable: «QUIERO QUE LA APLICACION SEA LA FUENTE PRINCIPAL DE INSERCION DE DATOS». Las reglas de negocio no cambian. |
| 2026-12-02 | Suposiciones de recuperación y publicación en cada guardado validadas («Sí, las 2»); estado `clarified`. | Cierre de *clarify* de la revisión v2.0.0. |
| 2026-12-02 | Spec revisado aprobado por el responsable, ítem por ítem (no en autopiloto): «Apruebo el spec revisado». | Cierre de la etapa 2 (Spec) bajo la constitución v2.0.0. Pendiente antes de `plan`: boceto aprobado. |
| 2026-12-02 | Boceto de la pantalla del proyecto aprobado por el responsable: «Apruebo el boceto». Pregunta abierta cerrada; decisión de mayúsculas tomada. | Ya no hay puntos que bloqueen `plan`. |
| 2026-12-04 | *Clarify* desde `analyze` (#3): el Excel lleva una 8.ª hoja visible Parámetros; CA-24 actualizado; CA-33 nuevo. Suposición sobre CA-19 (#8). | Respuesta del responsable: «8.ª hoja Parámetros». |
| 2026-12-04 | Suposiciones de CA-19 (v0 vacía) y del veto (no cuenta como aprobado) validadas: «Sí, las 2». | Cierre de *clarify* desde `analyze`. |
| 2026-12-08 | **Enmienda por la spec `pmo-cronograma`** (sección *Enmiendas a specs cerradas*): hitos y % de avance dejan de ser captura y se muestran los **vigentes** con su origen (punto 4 de *Qué podrá hacer*); la copia publicada lleva cronograma y referencia y sube de versión; el Excel lleva hitos y % vigentes; CA-11, CA-12, CA-16, CA-18, CA-19, CA-20, CA-23 y CA-32 enmendados en su texto; suposición del % de avance cerrada. Ningún otro criterio ni el alcance cambian. | Spec `pmo-cronograma` aprobada por el responsable el 2026-12-07 (tarea T301 de su plan); decisión del 2026-12-07: lo capturado se conserva como referencia. |

## Aclaraciones

| Fecha | Pregunta | Decisión | Porqué |
|-------|----------|----------|--------|
| 2026-12-02 | ¿Dónde se crea el archivo de un proyecto nuevo? | En la carpeta del equipo, configurada una vez por persona; se puede elegir subcarpeta. | Es la carpeta que leerá Portafolio; permite resolver el ID único sin servidor. |
| 2026-12-02 | ¿Cómo se asigna un ID único sin servidor? | `P-###`, la app propone el siguiente al más alto de la carpeta; inmutable; los duplicados se muestran como error y se reasigna uno. | Sin rangos que administrar; compatible con los IDs PULSE actuales. Riesgo aceptado: choque raro por demora de sincronización, que la app detecta. |
| 2026-12-02 | ¿Parámetros del equipo o de cada archivo? | Un solo juego del equipo en su carpeta; cada proyecto guarda copia de lo usado; recálculo con aviso. | Dos proyectos iguales dan el mismo nivel; un cambio del Comité se aplica una vez. Riesgo aceptado: sin permisos, cualquiera puede editarlos (con aviso). |
| 2026-12-02 | ¿Qué es «beneficio en dinero» (PC7 en Simple)? | Tipos *Ahorro de costos*, *Incremento de margen* y *Prevención de pérdidas*. | Ya se captura el tipo; regla automática. Riesgo aceptado: *Reducción de ineficiencias* nunca activa PC7 en Simple. |
| 2026-12-02 | ¿El responsable aprueba el boceto? | Sí: [`bocetos/pmo-proyecto.html`](../../design/bocetos/pmo-proyecto.html), oscuro por defecto y claro; estados «Pendiente de publicar» (`#pendiente`) y «Sin clasificar» (`#sin-clasificar`). | Pasó el inspector a 1440, 768 y 390 px en ambos modos y la revisión en frío («ship»). |
| 2026-12-02 | ¿Mayúsculas en encabezados y etiquetas? | No: mayúscula inicial en todo. | Las tablas leen mejor y coincide con Hallmark; se ve en el boceto aprobado. |
| 2026-12-04 | ¿Dónde se ven en el Excel los parámetros usados? | En una 8.ª hoja visible «Parámetros», con la estructura de la hoja Parámetros del libro PULSE. | El libro PULSE ya la tiene y el equipo la conoce; `_meta` está oculta y es para la máquina. |
| 2026-12-02 | ¿Referencia visual de las pantallas? (era suposición) | Identidad PULSE, fondo oscuro por defecto con cambio a claro, principios de Hallmark adaptados a app de escritorio sin internet; boceto aprobado antes de `plan`. | Pedido del responsable: «me gustan los colores, fondo oscuro, toggle a fondo claro … conceptos de diseño» de Hallmark. |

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
