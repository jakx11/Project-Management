# Paquete de contexto: PULSE y la app PMO

Dec 2, 2026 · @Yankel Wilfredo Hernandez Murillo

## 1. Objetivo

Se construyó y se mantiene PULSE, el conjunto de herramientas con que el equipo de TI Energía de CMI Multinergia gestiona su portafolio y el ciclo de vida de sus proyectos. La etapa más reciente buscó que los datos generales de un proyecto (ID, nombre, responsables) se capturen una sola vez y las demás herramientas los lean.

**Quién lo mantiene.** Yankel Hernandez, PULSE Portfolio Manager en CMI Multinergia, quien trabaja en español. El herramental son dashboards HTML de un solo archivo, libros xlsx y un paquete de carpetas para 7 miembros del equipo (Alex Roman, Andres Alvarez, Carlos Corrales, Carlos Umaña, Juan Manuel Lopez, Rafael Pereira y Yankel Hernandez).

**Trabajo anterior** (solo se conoce el listado resumido, no el detalle):

- Despliegue de los dashboards al paquete del equipo.
- Un libro xlsx del «Caso 3».
- El proyecto EI&DF.
- La revisión de una guía de funciones de Claude.
- Un Whiteboard de la metodología.
- Una prueba de transferencia y cierre con la planta Tecales (Solar Generation Sur).

**Trabajo de esta etapa:**

- Fuente única de datos de proyecto: el libro `PULSE_Datos_de_Proyectos_<Nombre>.xlsx` de cada miembro manda, y los dashboards de Cronograma y de Transferencia y Cierre lo leen.
- Una sección nueva en el Tutorial «Flujo Metodología PULSE» que explica ese flujo.
- La migración del libro del proyecto P-700 (EI&DF) a la plantilla vigente.
- Una comparación de plataformas externas por si el portafolio pasa algún día a un servicio compartido (no se implementó).

## 2. Artefactos creados

Hay 10 artefactos o grupos de artefactos que se conocen con detalle. No existe ningún enlace web salvo el de este documento: todo vive como archivos en OneDrive. Las rutas parten de `OneDrive - CMI\Documentos\Seguimiento de Proyectos\Metodología para Proyectos\PULSE_CMI\` (en la tabla, «PULSE\_CMI\\»).

Las fases de la columna «Fase» usan tu clasificación de cinco etapas. PULSE tiene siete fases propias (Descubrimiento, Inicio, Planificación, Ejecución, Despliegue, Cierre y Realización de Beneficios, cada una con un Punto de Control PC1 a PC7). La correspondencia entre ambas solo quedó explícita para Transferencia y Cierre; el resto es inferencia (ver sección 7).

| Artefacto | Ruta | Para qué sirve | Fase |
| --- | --- | --- | --- |
| Dashboard de llenado del portafolio (24) | PULSE\_CMI\\24\_PULSE\_Dashboard\_de\_Llenado\_Portafolio.html | Dashboard HTML bidireccional: lee y escribe el libro del portafolio (botones Vincular y Guardar), muestra indicadores y guía qué falta completar. | Levantamiento |
| Libro del portafolio, plantilla (22) | PULSE\_CMI\\22\_PULSE\_Herramienta\_de\_Datos\_Portafolio.xlsx | Libro xlsx de 13 hojas con los datos de todos los proyectos. Trae 10 proyectos de ejemplo que se borran antes de capturar los reales. | Levantamiento |
| Herramienta de Proyectos por miembro | PULSE\_Equipo\_SharePoint\<Nombre>\\Herramienta de Proyectos\\PULSE\_Datos\_de\_Proyectos\_\<Nombre>.html y .xlsx | Copia personal del dashboard 24 y de su libro, con un rango propio de IDs. Este libro es la fuente única de verdad de los datos de proyecto. | Levantamiento |
| Tablero de Estatus del Portafolio (21) | PULSE\_Equipo\_SharePoint\<Nombre>\\21\_Tablero\_Estatus\_Portafolio\_PULSE.html | Tablero HTML que lee el libro del portafolio (se arrastra o se carga) y se recalcula al instante, sin reportes manuales. | Transversal (seguimiento del portafolio) |
| Dashboard de Cronograma del Proyecto (26) y su hoja de datos (25) | PULSE\_CMI\\26\_PULSE\_Dashboard\_de\_Cronograma\_del\_Proyecto.html y 25\_PULSE\_Cronograma\_Hoja\_de\_Datos.xlsx | Cronograma de un proyecto (un archivo por proyecto): tareas en las 7 fases, dependencias, hitos, fechas clave, línea base y avance. | Planificación y ejecución (inferido) |
| Dashboard de Transferencia y Cierre (28) y su hoja de datos (27) | PULSE\_CMI\\28\_PULSE\_Dashboard\_de\_Transferencia\_y\_Cierre.html y 27\_PULSE\_Transferencia\_Hoja\_de\_Datos.xlsx | Reúne lo que Operaciones recibe y lo que el proyecto cierra (Fase 5 Despliegue y Fase 6 Cierre; PC5 y PC6) y dice si el acta se puede firmar. | Transición y cierre |
| Módulo «Datos del portafolio» (PULSE-PM v1) | Dentro de 26, 28 y sus 28 copias de equipo | Botón que lee el libro de proyectos del miembro y rellena ID, nombre y responsables. Implementa la fuente única. | Transversal (integración) |
| Tutorial «Flujo Metodología PULSE» | PULSE\_Equipo\_SharePoint\<Nombre>\\Tutorial\\Flujo Metodologia Pulse.html | Página interactiva con el simulador de clasificación, el ciclo de 7 fases con sus Puntos de Control, RAID, cambios y la sección nueva de datos del proyecto. | Transversal (metodología) |
| Prueba de transferencia y cierre de Tecales | `...\Seguimiento de Proyectos\ARTEFACTOS\Tecales\` y `C:\Users\yankel.hernandez\Downloads\Tecales\` | Árbol de carpetas «transferencia y cierre» para la planta Tecales (Solar Generation Sur), con fichas y 9 adjuntos originales traídos de Outlook. | Transición y cierre (prueba) |
| Libro de P-700 (EI&DF) migrado | Entregado como descarga: PULSE\_Datos\_de\_Proyectos\_Yankel\_Hernandez\_P-700\_EIDF.xlsx | Datos del proyecto P-700 pasados a la plantilla vigente. | Levantamiento |

También existen los paquetes `PULSE_Equipo_SharePoint` y `PULSE_Equipo_SharePoint_protegido`, cada uno con una carpeta por miembro (Herramienta Cronograma, Herramienta de Proyectos, Herramienta para Entrega de Proyectos a Operaciones y Tutorial). La versión protegida incluye un código de bloqueo de estructura en sus HTML; su propósito exacto no se documentó en esta parte (sección 7).

Creados antes de esta parte y sin ruta ni enlace disponible aquí: el Whiteboard de la metodología, el libro del «Caso 3» y el trabajo de EI&DF.

## 3. Campos y datos que captura cada artefacto

Los tres libros xlsx (portafolio, cronograma y transferencia) son el modelo de datos real: cada dashboard lee y escribe el mismo libro y los encabezados de la fila 5 (fila 4 en el portafolio) no se pueden cambiar. En los tres, amarillo o blanco es captura, gris es fijo y verde es fórmula.

### 3.1 Libro del portafolio (dashboard 24, libro 22 y Herramienta de Proyectos por miembro)

Capacidad: 40 proyectos; 300 filas en Puntos de Control, Hitos, RAID y Pruebas; 150 en Beneficios. El ID de proyecto de cada hoja se elige de una lista tomada de la hoja Proyectos.

| Hoja | Campos que se capturan | Calculados |
| --- | --- | --- |
| Archivo | Responsable del archivo, ID inicial e ID final (rango de IDs que le corresponde al archivo; Yankel tiene 700 a 799). | Ninguno |
| Proyectos | ID proyecto, Proyecto, Dueño del Negocio, Socio de Negocio de TI, Gerente de proyecto, Fase actual, Estado del proyecto, Fecha de inicio, Fecha fin planificada, Presupuesto aprobado (USD), Presupuesto ejecutado (USD), % avance del cronograma, Próximo Punto de Control, Fecha del Punto de Control, Decisión pendiente, Comentario de estatus, Tipo de proyecto. | Nivel de gobierno (viene de Clasificación) |
| Clasificación | ID proyecto y puntaje 1 a 5 de ocho factores (Impacto al negocio, Complejidad tecnológica, Complejidad de implementación, Dependencias, Criticidad operacional, Número de áreas involucradas, Número de proveedores, Riesgo residual general) y de cuatro anclas (Ciberseguridad, Impacto OT, Impacto regulatorio, Continuidad de negocio). | Proyecto, Presupuesto, Duración, Puntaje ponderado, Nivel por puntaje, Nivel por anclas, Nivel de gobierno final, Tipo de proyecto |
| Puntos de Control | ID proyecto, Punto de Control (PC1 a PC7), Fecha planificada, Fecha real, Modo de aprobación, Decisión, Quién aprueba, Conformidad Ciber/OT, Condiciones u observaciones. | Proyecto |
| Hitos | ID proyecto, ID hito, Hito, Responsable, Fecha, Criterio de aceptación, Estado. | Proyecto |
| RAID | ID proyecto, ID, Tipo, Descripción, Probabilidad (1-5), Impacto (1-5), Responsable, Mitigación, Disparador, Contingencia, Fecha de revisión, Estado. | Proyecto, Puntaje, Nivel de escalamiento |
| Pruebas | ID proyecto, ID, Caso de prueba, Resultado, Severidad si falla, Comentario. | Proyecto |
| Beneficios | ID proyecto, Beneficio, Tipo de beneficio, KPI, Línea base, Meta, Fecha de medición, Valor real medido, Estado. | Proyecto, % avance hacia meta |

Hojas de apoyo: Parámetros (rangos editables que convierten presupuesto y duración en puntaje), Guía de calificación (criterio de cada puntaje 1 a 5), Tipos de beneficio (qué significa cada tipo y cómo elegirlo) y Listas.

Valores permitidos (hoja Listas):

| Campo | Valores |
| --- | --- |
| Fase | Descubrimiento, Inicio, Planificación, Ejecución, Despliegue, Cierre, Realización de Beneficios |
| Estado del proyecto | Activo, En pausa, Cerrado |
| Punto de Control | PC1 Listo para el kickoff, PC2 Listo para iniciar la planificación, PC3 Listo para Ejecutar, PC4 Listo para Desplegar, PC5 Listo para Operar, PC6 Listo para Cerrar, PC7 Beneficios Confirmados |
| Modo de aprobación | Visto bueno ágil, Reunión breve, Formal |
| Decisión del Punto de Control | Pendiente, Aprobar, Aprobar con condiciones, En espera, No aprobar |
| Conformidad Ciber/OT | No aplica, Pendiente, Conforme, Con observaciones, Veto |
| Tipo RAID | Riesgo, Incidencia, Dependencia, Supuesto |
| Estado RAID | Abierto, En mitigación, Cerrado, Materializado |
| Resultado de prueba | Pasa, No pasa, Pendiente |
| Severidad | Crítica, Alta, Media, Baja, N-A |
| Estado del hito | Saludable, Atención, En riesgo, Crítico, Completado |
| Estado del beneficio | Realizado, Parcial, No realizado, En medición |
| Tipo de beneficio | Reducción de ineficiencias, Incremento de margen, Ahorro de costos, Prevención de pérdidas, Cumplimiento normativo, Mejora del servicio y la experiencia, Mejor información y decisiones |
| Tipo de proyecto | Analítica, Redes OT, Tecnología e innovación, Aplicaciones, Telecomunicaciones, Oficina de proyectos, Infraestructura, Servicios TI, Ciberseguridad, Presupuesto, Gerencia de sistemas, Otros |

### 3.2 Libro y dashboard de Cronograma (25 y 26)

Un archivo por proyecto; capacidad de 250 tareas y 12 fechas clave.

| Hoja | Campos que se capturan | Calculados |
| --- | --- | --- |
| Proyecto | Proyecto, ID en el portafolio (opcional), Dueño del Negocio, Socio de Negocio de TI, Gerente de proyecto, Patrocinador, Nivel de gobierno (Simple, Estándar o Estratégico), Fecha de inicio, Fecha de corte (opcional; vacía es hoy), Versión y fecha de la línea base. | Ninguno |
| Cronograma | ID, Fase (1 a 7), Actividad, Responsable, Frente (opcional), Hito (Sí o No), Depende de (un solo ID), Duración (días), Inicio plan, Fin plan, Inicio real, Fin real, % avance, Inicio base, Fin base, Notas. | Nombre de la fase, Estado, Peso, Avance efectivo |
| Fechas clave | Fecha clave, Fecha plan, Fecha real o confirmada, Actividad ligada (ID). | Fase de la tarea, Fin plan de la actividad, Margen (días), Estado |
| Resumen | Nada: es solo cálculo. | Todos los indicadores |

Responsables sugeridos (ampliables): Arquitecto de Ciberseguridad, Arquitectura, Calidad y pruebas, Comité Directivo, Compras, Dueño del Negocio, Equipo del proyecto, Finanzas, Gerente de proyecto, Legal, Líder de OT, Operaciones, Patrocinador, PMO, Proveedor, Socio de Negocio de TI, Soporte y mesa de ayuda.

### 3.3 Libro y dashboard de Transferencia y Cierre (27 y 28)

| Hoja | Campos que se capturan | Calculados |
| --- | --- | --- |
| Entrega | Proyecto, Sistema servicio o activo entregado, Tipo de proyecto (puede ser una combinación separada por +), Ubicación o ámbito, Modalidad de entrega (Parcial por fases o módulos, o Definitiva one-shot), Fecha de entrada en operación (Go-Live), Entrega: Gerente de proyecto, Líder técnico (TI/OT) y Líder de Ciberseguridad; Recibe: Dueño del servicio (Operaciones), Responsable de soporte y mantenimiento y Responsable técnico de operación (TI/OT); Sponsor Ejecutivo; Versión y fecha del documento. | Ninguno |
| Fases | Una fila por fase o módulo (hasta 12): Fase o módulo, Alcance, Fecha de transferencia, Fecha Go-Live, Estado (Por entregar, En transferencia, Entregada), Acta de Transferencia firmada, Fecha del acta, Aceptación (Sin condiciones o Con pendientes registrados), Acta de Aceptación Final firmada, Fecha FAC. | Ninguno |
| Paquete | Puntos de verificación (hasta 80; vienen 44 precargados con ID T-01 en adelante): ID, Grupo, Punto de verificación, Crítico (Sí o No), Responsable, Fase o módulo, Estado (pendiente, cumplido o N/A), Fecha, Evidencia, Notas, Carpeta sugerida. | Ninguno |
| Pendientes | Punch list (hasta 60): ID, Descripción, Severidad (Alta, Media, Baja), Fase o módulo, Responsable, Fecha compromiso, Impacto en la operación, Estado (Abierto, En proceso, Cerrado), Fecha de cierre, Notas. | Ninguno |
| Contratos y servicios | Hasta 60: ID, Tipo (Garantía de equipos, Soporte y mantenimiento, Servicio con monitoreo, Servicio en la nube o suscripción, Conectividad y telefonía, Licencias de software, Otro), Proveedor, Equipo o servicio, Inicio, Fin, SLA, Contacto de escalamiento 24/7, Clase de servicio (Principal, Redundante, Temporal), Capacidad, Fecha de entrega del servicio, ¿En monitoreo? (Sí, No, N/A), Fecha de alta en monitoreo, Notas. | Ninguno |
| Cierre y firmas | Indicadores: disponibilidad durante la estabilización (%), incidentes de ciberseguridad (n.º), cumplimiento del cronograma (%), cumplimiento del presupuesto (%), presupuesto aprobado, costo real. Seis firmas con nombre y fecha. Lecciones aprendidas: paso o tema, lección y responsable de actualizar. | Variación del costo |
| Resumen | Nada: es solo cálculo. | Todos los indicadores |

Los 44 puntos del paquete se reparten en 7 grupos: Documentación técnica (10), Operación y soporte (5), Ciberseguridad y accesos (6), Garantías y soporte (4), Monitoreo y continuidad (5), Infraestructura y entornos (4) y Cierre administrativo y financiero (10). 28 son críticos y 16 no. Las seis firmas son: Gerente de proyecto (Entrega), Líder de Ciberseguridad (Entrega), Dueño del servicio de Operaciones (Recibe), Responsable de soporte y mantenimiento (Recibe), Sponsor Ejecutivo (Visto bueno) y PMO o Comité Directivo (Cierre).

### 3.4 Módulo «Datos del portafolio»

Lee la hoja Proyectos del libro del miembro (columna «ID proyecto» como ancla) y escribe en cada herramienta lo siguiente:

| Herramienta | Campos que rellena desde el portafolio |
| --- | --- |
| Cronograma | Proyecto, ID en el portafolio, Dueño del Negocio, Socio de Negocio de TI, Gerente de proyecto, Nivel de gobierno y Fecha de inicio |
| Transferencia y Cierre | Proyecto, Tipo de proyecto y Entrega: Gerente de proyecto |

No rellena Patrocinador ni Ubicación porque el portafolio no los tiene. Para recordar el archivo elegido usa la base local del navegador (IndexedDB, base `pulse_pm`) y la API de acceso a archivos.

## 4. Reglas y cálculos

Todo lo de esta sección sale de las fórmulas reales de los libros y de la sección de reglas del Tutorial. Los umbrales son los que traen hoy los archivos.

### 4.1 Nivel de gobierno de un proyecto (Simple, Estándar, Estratégico)

Se calcula en la hoja Clasificación con dos caminos. El nivel final es el mayor de los dos.

1. Nivel por puntaje: se exige tener los diez factores. Puntaje ponderado = suma de peso × calificación (1 a 5). Si es 3,8 o más, el nivel es 3 (Estratégico). Si es 2,5 o más, es 2 (Estándar). Si es menor, es 1 (Simple).
2. Nivel por anclas: se toma el máximo de las cuatro reglas de la tabla siguiente.

| Ancla | Nivel 3 (Estratégico) | Nivel 2 (Estándar) | Nivel 1 (Simple) |
| --- | --- | --- | --- |
| Ciberseguridad | Calificación 5 | Calificación 4 | Menos de 4 |
| Impacto OT | Calificación 4 o más | Calificación 3 | Menos de 3 |
| Impacto regulatorio | No genera nivel 3 | Calificación 4 o más | Menos de 4 |
| Continuidad de negocio | Calificación 5 | Calificación 4 | Menos de 4 |

Si las cuatro anclas están vacías, el nivel por anclas queda vacío. Si el nivel por puntaje está vacío, el nivel final también.

Pesos de los diez factores (suman 100 %; la hoja avisa si no suman eso):

| Factor | Peso | Factor | Peso |
| --- | --- | --- | --- |
| Impacto al negocio | 15 % | Criticidad operacional | 10 % |
| Presupuesto | 12 % | Número de áreas involucradas | 8 % |
| Complejidad tecnológica | 12 % | Número de proveedores | 8 % |
| Duración | 10 % | Riesgo residual general | 5 % |
| Complejidad de implementación | 10 % | Dependencias | 10 % |

Los factores Presupuesto y Duración no se capturan: se calculan desde la hoja Proyectos con los rangos de la hoja Parámetros.

| Puntaje | Presupuesto aprobado (hasta, USD incluido) | Duración planificada (hasta, meses incluido) |
| --- | --- | --- |
| 1 | 50.000 | 2 |
| 2 | 150.000 | 4 |
| 3 | 500.000 | 8 |
| 4 | 2.000.000 | 14 |
| 5 | Más de 2.000.000 | Más de 14 |

La duración en meses es la diferencia en días entre fecha de inicio y fecha fin planificada, dividida entre 30 y redondeada a un decimal. Si falta el presupuesto o alguna de las dos fechas, el puntaje queda vacío y el nivel no se calcula. Los rangos son una propuesta de trabajo, no un estándar publicado, y se pueden editar en Parámetros.

En la hoja Proyectos, el nivel de gobierno se lee de Clasificación; si el proyecto no está clasificado, muestra «Sin clasificar».

### 4.2 RAID: puntaje y escalamiento

Puntaje = probabilidad × impacto. Es Alto desde 15, Medio desde 7 y Bajo en el resto (1 a 6).

| Nivel | Puntaje | Qué pasa según el Tutorial |
| --- | --- | --- |
| Bajo | 1 a 6 | Lo gestiona el Gerente de Proyecto con su equipo. |
| Medio | 7 a 14 | Se informa al Patrocinador y se revisa cada dos semanas. |
| Alto | 15 a 25 | Escalamiento inmediato al Patrocinador, y al Comité Directivo en nivel Estratégico. |

Regla de ancla: cualquier riesgo que toque una ancla escala como Alto, sin importar su puntaje. Esta regla está escrita en el Tutorial; la fórmula de la hoja RAID solo usa probabilidad × impacto y no la aplica.

### 4.3 Cambios al proyecto

| Clase | Regla | Ruta de aprobación |
| --- | --- | --- |
| Menor | Variación bajo el umbral y sin tocar ancla. | Se registra en el RAID y sigue, sin aprobación adicional. |
| Moderado | Entre Menor y Mayor. | Visto bueno ágil por correo del Patrocinador o del Dueño del Negocio; el correo queda como registro. |
| Mayor | Un cambio que toque una ancla siempre es Mayor. | Solicitud de cambio formal y posible regreso a un Punto de Control anterior. |

El valor del umbral no quedó definido en lo revisado (ver sección 7).

### 4.4 Puntos de Control y modos de aprobación

Cada una de las 7 fases cierra con un Punto de Control (PC1 a PC7). La decisión se registra como Pendiente, Aprobar, Aprobar con condiciones, En espera o No aprobar. El modo de aprobación es Visto bueno ágil, Reunión breve o Formal. En el Visto bueno ágil el aprobador confirma por correo sin sesión y el correo es el registro del Punto de Control. La conformidad de Ciberseguridad y OT puede ser Conforme, Con observaciones o Veto.

### 4.5 Cronograma: estado de cada actividad

La fecha de corte es la que se capture en la hoja Proyecto o, si está vacía, la fecha de hoy.

- Peso de una actividad = su duración en días, con mínimo 1.
- Avance efectivo = 100 % si el % de avance es 100 % o más, o si hay fecha de fin real y el % está vacío. En otro caso es el % capturado.
- Estado, evaluado en este orden: Completada si el avance efectivo es 100 %; Atrasada si el fin plan es anterior a la fecha de corte; En riesgo si ya pasó el inicio plan sin inicio real y sin avance, o si faltan 1 día o menos para el fin plan con avance menor a 90 %; En curso si hay inicio real o algún avance; No iniciada en cualquier otro caso.
- Avance global del proyecto = suma de (peso × avance efectivo) entre la suma de pesos. El avance por fase usa la misma fórmula filtrando por fase.
- Fin del proyecto = la mayor fecha de fin plan. Desviación = fin plan menos la mayor fecha de fin de la línea base, en días.
- Hitos pendientes próximos = hitos no completados con fin plan entre la fecha de corte y 14 días después.

### 4.6 Fechas clave

Fecha considerada = la fecha real o confirmada si existe; si no, la fecha plan. Margen = fecha considerada menos el fin plan de la actividad ligada. Estado: Sin fecha si no hay ninguna de las dos fechas; Sin actividad ligada si no hay actividad o no tiene fin plan; En fecha si el margen es 0 o positivo; Choque si es negativo. La próxima fecha clave es la menor fecha plan que sea igual o posterior a la fecha de corte.

### 4.7 Transferencia y cierre

- Avance del paquete = puntos cumplidos entre puntos activos. Los puntos marcados N/A no cuentan como activos.
- Puntos críticos pendientes = críticos activos menos críticos cumplidos; deben quedar en 0 para firmar.
- Los pendientes de severidad Alta abiertos bloquean la firma del acta. Los de severidad Media y Baja no la bloquean pero se muestran.
- Veredicto «¿Se puede firmar el acta?»: SÍ cuando hay al menos un punto crítico activo, no quedan críticos pendientes y no hay pendientes Altos abiertos; agrega «(con pendientes registrados)» si queda cualquier pendiente abierto. En otro caso dice NO todavía e indica cuántos críticos y cuántos pendientes Altos faltan.
- Contratos: «por vencer» es fin entre hoy y 90 días; «vencidos» es fin anterior a hoy.
- Monitoreo: servicios con monitoreo entregados sin monitoreo = entregados menos los que ya están en la plataforma. Deben estar en 0 porque el monitoreo empieza el día de la entrega.
- La modalidad de entrega decide la etiqueta: Parcial se muestra como entrega parcial y Definitiva como entrega definitiva (one-shot).
- Actas de Transferencia firmadas se cuentan contra el número de fases o módulos; las firmas se cuentan contra 6.

### 4.8 Beneficios

% de avance hacia la meta = (valor real − línea base) ÷ (meta − línea base), limitado entre 0 % y 100 %. Queda vacío si falta cualquiera de los tres valores.

### 4.9 Módulo «Datos del portafolio»

La fila se busca por «ID proyecto». Si el valor del libro del miembro difiere del que está en la herramienta, el módulo lo sobrescribe: el libro manda. El nivel de gobierno se toma del libro; si el proyecto aparece como «Sin clasificar», eso es lo que se copia.

## 5. Decisiones tomadas y su porqué

Cuando el motivo no quedó dicho en la conversación, la tabla lo indica en lugar de inventarlo.

| Decisión | Porqué |
| --- | --- |
| El libro `PULSE_Datos_de_Proyectos_<Nombre>.xlsx` de cada miembro es la única fuente de verdad de los datos del proyecto. | Instrucción de Yankel. Los datos se capturan una vez y las herramientas los leen, para que nadie los reescriba. |
| Las herramientas leen la hoja Proyectos del xlsx directamente, sin archivo JSON intermedio. | Mantiene un solo archivo por miembro y evita copias que se desincronicen. |
| Si un valor de la herramienta difiere del xlsx, se sobrescribe con el del xlsx. | El xlsx manda. Por eso los cambios se hacen siempre en el dashboard 24 y no en la herramienta. |
| El módulo recuerda el archivo elegido en la base local del navegador y pide permiso una vez por sesión («reconectar»). | Evita volver a elegir el archivo en cada apertura. El permiso por sesión lo exige el navegador. |
| El módulo solo rellena campos que existen en el portafolio. Patrocinador y Ubicación siguen a mano. | El portafolio no tiene esos dos campos. |
| Se prefiere la API de acceso a archivos del navegador, con descarga y carga manual como alternativa. | Funciona donde el navegador no ofrece el selector de archivos. Se probó en Chromium forzando esa alternativa. |
| Cada dashboard es un solo archivo HTML con el xlsx de datos al lado. | Es el esquema que ya usa el equipo, en carpetas de OneDrive y SharePoint. No se cambió. |
| El módulo se agregó con un parche que solo añade un bloque nuevo y se puede repetir sin duplicarse. | Se verificó byte a byte que lo único distinto en los 30 archivos es el bloque nuevo, y que el bloqueo de estructura de las copias protegidas sigue intacto. |
| Todo cambio se publica también en las copias del equipo, normales (`PULSE_Equipo_SharePoint`) y protegidas (`PULSE_Equipo_SharePoint_protegido`), de los 7 miembros. | Restricción de Yankel: las actualizaciones deben llegar a las carpetas del equipo. |
| Los dashboards 24 y 21 no se modificaron en el rollout. | No necesitaron cambios; el motivo no quedó detallado. |
| Se agregó al Tutorial la sección «Datos del proyecto: se capturan una vez y las herramientas los leen» en las 14 copias. | Para que cada miembro sepa el flujo nuevo. Se revisó en modo claro y oscuro; en teléfono no se revisó. |
| El nivel de gobierno combina un puntaje ponderado de diez factores con cuatro anclas, y gana el mayor. | El motivo no quedó escrito en la conversación. Así lo definen la plantilla y el Tutorial. |
| Los rangos de Presupuesto y Duración se bajaron respecto a las referencias externas. | La hoja Parámetros explica que las referencias (McKinsey, Texas DIR) son de proyectos más grandes y no aplican directo a CMI. Son una propuesta de trabajo y se pueden editar. |
| El RAID es un solo registro para todo el ciclo (riesgos, incidencias, dependencias y supuestos), y los cambios se clasifican por regla. | El Tutorial dice que reemplaza cuatro registros separados y que la clasificación por regla evita decidir por intuición. |
| Los tres libros usan la misma convención de colores y los encabezados de fila 5 no se cambian. | El motivo no quedó escrito en la conversación. |
| El libro de P-700 se reestructuró a la plantilla vigente copiando los datos tal cual. El original no se tocó. | La plantilla del dashboard 24 cambió: «departamentos» pasó a áreas y se eliminó una columna vacía de Clasificación. Se verificó celda por celda y con recálculo en LibreOffice. |
| La migración se hizo inyectando XML dentro del xlsx, no con ExcelJS. | ExcelJS falló con un estilo de tabla y duplicó las validaciones de datos. La inyección conserva validaciones, formatos condicionales y tablas. |
| Los archivos con etiqueta de sensibilidad cifrada no se procesan. Yankel subió una copia sin cifrar. | Desde aquí ningún archivo cifrado por Microsoft se puede leer. Se sugirió pedir a TI que cambie la etiqueta por defecto. |
| Para el contexto de la app PMO se documentó solo lo que está en archivos y conversación. | Instrucción de Yankel: no inventar y mandar lo dudoso a la sección 7. |

## 6. Cosas que descartamos o dejamos para después

### 6.1 Descartado o no recomendado

| Opción | Por qué no |
| --- | --- |
| Power Automate con un flujo HTTP como servicio de datos | Necesita licencias Premium para el disparador HTTP y es más frágil que leer por Microsoft Graph. |
| Dataverse con Power Apps | Es robusto, pero cuesta licencias y lo tendría que gobernar TI. Se consideró demasiado para esta fase. |
| Supabase, Firebase o Airtable | Sacarían datos de proyectos fuera del tenant de Microsoft 365 y Seguridad probablemente lo bloquearía. Solo servirían para un prototipo con datos de prueba. |
| Base de datos de los Artifacts de Claude como sistema de registro | Los usuarios tendrían que abrir los dashboards desde claude.ai y eso no encaja con los HTML en carpetas. Sirve para prototipar. |
| Databricks como servicio que leen los dashboards | No se puede guardar un token dentro de un HTML y habría que añadir inicio de sesión o un intermedio. Son pocas filas que se editan seguido, y el warehouse cobra mientras está encendido. |
| ExcelJS para reescribir los xlsx | Falló con un estilo de tabla y duplicó las validaciones de datos. |

### 6.2 Dejado para después

- Segunda fase con base compartida en la nube, cuya opción recomendada es SharePoint Lists leídas por Microsoft Graph con inicio de sesión corporativo. Mantendría el flujo actual y dejaría el xlsx como respaldo. No se implementó: depende de la respuesta de TI (ver sección 7).
- Prototipo de solo el portafolio sobre una base compartida, o el borrador del pedido a TI. Se ofrecieron y no se pidieron.
- Sincronizar el portafolio hacia Databricks como destino para análisis, solo si CMI ya lo usa y su equipo de datos lo quiere.
- Actualizar el archivo `00_INDICE_Tecales.md`. Quedó como opcional sin confirmar.
- Copiar el xlsx migrado de P-700 a la carpeta del equipo o a Descargas. Hoy solo se entregó como descarga.
- Actualizar un Tutorial maestro, si existe fuera de las carpetas del equipo. No se encontró ninguno.
- Revisar la nueva sección del Tutorial en vista de teléfono.
- Corregir dos textos que parecen erratas en el libro de P-700: el beneficio «Ahorris generados por comparas reguladas» y el KPI «Ahorros por sobrecostes». No se corrigieron porque son texto de Yankel.
- Rellenar Patrocinador y Ubicación desde el portafolio, que hoy no tiene esos campos.

## 7. Dudas que quedaron abiertas

Estas son las cosas que no quedaron claras o que no se revisaron. El agente que escriba la especificación debe confirmarlas con Yankel antes de darlas por hechas.

1. Cómo se calcula el estatus o semáforo del portafolio. No se revisó el código del Tablero 21 ni del dashboard 24. Sólo se sabe que el tablero muestra salud, hitos, riesgos, beneficios por tipo y filtro por gerente. Estado del proyecto (Activo, En pausa, Cerrado) y Estado del hito (Saludable, Atención, En riesgo, Crítico, Completado) son listas que se capturan a mano. No se sabe si alguna regla las calcula.
2. Inconsistencia en el escalamiento Alto del RAID. La hoja de instrucciones del libro dice que un puntaje de 15 a 25 se escala de inmediato al Comité Directivo. El Tutorial dice que se escala de inmediato al Patrocinador, y al Comité Directivo solo en nivel Estratégico. Falta decidir cuál vale.
3. La regla de ancla del RAID (todo riesgo que toque una ancla escala como Alto) está en el Tutorial, pero la fórmula de la hoja RAID no la aplica. No se sabe cómo se marca que un riesgo toca una ancla.
4. El umbral que separa un cambio Menor de uno Moderado no quedó definido. Tampoco cómo se mide la variación (costo, días u otra).
5. Qué Puntos de Control son obligatorios o condicionales en cada nivel. El Tutorial muestra esa matriz (base, obligatorio, condicional, no aplica) pero no se extrajo. Tampoco se detalló qué es una Reunión breve ni una aprobación Formal, ni cuál modo corresponde a cada nivel.
6. Equivalencia de fases. La columna Fase de la sección 2 usa las cinco etapas que pidió Yankel (levantamiento, planificación, ejecución, transición y cierre), pero PULSE tiene siete fases. La correspondencia entre ambas no se definió en la conversación; la asignación de la sección 2 es una propuesta a confirmar.
7. Flujo de regreso. Hoy los datos del portafolio solo viajan hacia el Cronograma y Transferencia. No se definió si el % de avance del cronograma, la fase actual o el estado de cierre deben volver a la hoja Proyectos, ni cuáles de esos campos se capturan a mano en el portafolio.
8. Dónde vivirán los datos si se pasa a la app. Yankel dijo que el xlsx de cada miembro es la fuente de verdad. Una base compartida en la nube terminaría con eso. No se decidió si la app lo reemplaza o lo respalda.
9. Respuesta de TI. Falta saber si permiten registrar una app en Entra ID con permisos de lectura de SharePoint, que es el prerrequisito de SharePoint Lists con Graph. Falta saber también si pueden cambiar la etiqueta de sensibilidad por defecto, porque con cifrado ninguna herramienta lee el xlsx.
10. Si CMI usa Databricks y si su equipo de datos quiere recibir el portafolio allí. No se preguntó a nadie.
11. Campos que la app tal vez necesite y hoy no existen en el portafolio: Patrocinador y Ubicación. No se decidió si se agregan al libro.
12. Hay límites de capacidad en los libros: 40 proyectos, 300 filas en Puntos de Control, Hitos, RAID y Pruebas, 150 en Beneficios, 250 tareas por cronograma, 12 fechas clave, 80 puntos de paquete y 60 pendientes o contratos. No se dijo si la app debe respetarlos o superarlos.
13. En Cierre y firmas se capturan indicadores de disponibilidad, incidentes, cumplimiento de cronograma y de presupuesto, pero no se revisó qué reglas los interpretan, salvo la variación de costo. Tampoco cómo se vinculan con los de la hoja Cronograma.
14. Otros artefactos anteriores solo estaban en un resumen previo, sin enlace. Sus campos y reglas no se pudieron detallar en las secciones 3 y 4 (ver nota en la sección 2).
15. Los rangos de Presupuesto y Duración son una propuesta de trabajo y los pesos de los factores salen de la plantilla. No hay constancia en la conversación de que alguien los haya validado con el Comité Directivo.
