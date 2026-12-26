---
type: progress
title: Textos antes y después — 2.3.0
description: Inventario de los textos que cambiaron entre la 2.2 y la 2.3, para revisión del usuario.
tags: [sdd, progress]
timestamp: 2026-12-26T01:00:00Z
topic: sdd
slug: cambios-2-3-textos
---

# Textos: antes (2.2) y después (2.3)

**Aprobada por el usuario el 2026-12-26.**

Generada comparando los textos visibles del código, del catálogo y de la plantilla Excel de plantas.
329 textos cambiados, 25 nuevos y 18 retirados. 135 marcados como instrucción (columna «I»): se muestran justificados.
Un guion (—) indica que el texto no existía o ya no existe. Las plantillas se ven partidas donde llevan un dato variable.

## main/api.ts

| Antes | Después | I |
|---|---|---|
| La carpeta del equipo no está disponible. Elígela o vuelve a conectar OneDrive. | La carpeta del equipo no está disponible. Elíjala o vuelva a conectar OneDrive. |  |
| El choque es entre copias de otras personas: no se resuelve cambiando el ID de tu proyecto. Avisa a quienes lo publicaron. | El choque es entre copias de otras personas: no se resuelve cambiando el ID de su proyecto. Avise a quienes lo publicaron. |  |
| Hay datos que corregir antes de guardar. | Corrija los datos para guardar. |  |
| Los pesos deben sumar 100 %. | Ajuste los pesos para que sumen 100 %. |  |
| Hay un valor fuera de rango en los parámetros: los pesos van de 0 a 100 y los rangos deben crecer. | Corrija los parámetros: los pesos van de 0 a 100 y los rangos deben crecer. |  |
| No se pudo guardar el archivo. Si está abierto en Excel, ciérralo y vuelve a intentarlo. | No se pudo guardar el archivo. Si está abierto en Excel, ciérrelo y vuelva a intentarlo. |  |
| Se apartó la base dañada, pero no se pudo crear una nueva. Tus datos no se borraron: la base dañada quedó guardada con la fecha en su nombre. | Se apartó la base dañada, pero no se pudo crear una nueva. Sus datos no se borraron: la base dañada quedó guardada con la fecha en su nombre. |  |
| No se pudo apartar la base dañada: puede que otro programa la tenga abierta. No se movió ni se borró nada. Cierra ese programa y vuelve a intentarlo. | No se pudo apartar la base dañada; no se movió ni se borró nada. Cierre el programa que la tenga abierta y vuelva a intentarlo. |  |
| Tu base de datos es de una versión más nueva de PULSE PMO. Actualiza la app para abrirla. No se movió ni se borró nada. | Su base de datos es de una versión más nueva de PULSE PMO; no se movió ni se borró nada. Actualice la app para abrirla. |  |
| La base de datos no se pudo abrir por un problema pasajero (puede que otro programa la esté usando). No se movió ni se borró nada. Vuelve a intentarlo. | La base no se pudo abrir por un problema pasajero; no se movió ni se borró nada. Cierre otros programas que la usen y vuelva a intentarlo. |  |
| La carpeta del equipo no está disponible ahora. Revisa que OneDrive esté conectado y vuelve a intentarlo. | La carpeta del equipo no está disponible ahora. Revise que OneDrive esté conectado y vuelva a intentarlo. |  |
| No se pudo guardar el PDF. Comprueba que la carpeta existe y que el archivo no está abierto en otro programa, y vuelve a intentarlo. | No se pudo guardar el PDF. Compruebe que la carpeta existe y que el archivo no está abierto en otro programa, y vuelva a intentarlo. |  |
| Esta transferencia aún no está guardada. Guárdala para exportarla o imprimirla. | Guarde la transferencia para exportarla o imprimirla. |  |
| Este es un libro de proyectos, no de cronograma. Impórtalo desde Mis proyectos con «Importar desde Excel». | Este es un libro de proyectos, no de cronograma. Impórtelo desde Mis proyectos con «Importar desde Excel». |  |
| Este libro de cronograma es de una versión más nueva de PULSE PMO. Actualiza la app para importarlo. | Este libro de cronograma es de una versión más nueva de PULSE PMO. Actualice la app para importarlo. |  |
| No se puede importar: el libro supera el tope de 250 tareas por cronograma. No cambió nada. | Para importar, deje en el libro 250 tareas como máximo por cronograma. No cambió nada. |  |
| No se puede importar: el libro supera el tope de 12 fechas clave por cronograma. No cambió nada. | Para importar, deje en el libro 12 fechas clave como máximo por cronograma. No cambió nada. |  |
| Tienes cambios sin guardar en el cronograma. Guárdalos o descártalos y vuelve a importar. | Guarde o descarte los cambios del cronograma y vuelva a importar. |  |
| Confirma la importación para continuar. | Confirme la importación para continuar. |  |
| . Tu proyecto | . Su proyecto |  |
| queda pendiente de publicar para no reemplazarla: reasigna su ID. | queda pendiente de publicar para no reemplazarla: reasigne su ID. |  |
| No se pudo retirar la copia publicada del proyecto. Revisa que la carpeta del equipo esté disponible y vuelve a intentarlo; no se eliminó nada. | No se pudo retirar la copia publicada del proyecto. Revise que la carpeta del equipo esté disponible y vuelva a intentarlo; no se eliminó nada. |  |
| quedó en la carpeta de datos con la fecha en el nombre. No se borró nada. Cierra los programas que puedan tener la base abierta y vuelve a intentarlo. | quedó en la carpeta de datos con la fecha en el nombre. No se borró nada; cierre los programas que puedan tener la base abierta y vuelva a intentarlo. |  |

## modules/energy-plants/catalog/catalog.json

| Antes | Después | I |
|---|---|---|
| Fecha de inicio del proyecto | Inicio planificado del proyecto |  |
| Si existen: ¿se necesitará un enlace dedicado solo para ellos? | Si existen: ¿se necesitará un enlace dedicado solo para ellas? |  |
| Confirmar al Gerente de Proyecto de Tecnología, al Sponsor Ejecutivo y los contactos de Construcción, EPC y Tecnología. | Confirmar al Gerente de Proyecto de Tecnología, al Sponsor Ejecutivo y a los contactos de Construcción, EPC y Tecnología. |  |
| Si hay PMU y RTU: integrarlos, con enlace dedicado si se definió, y activarlos en las fechas y con los acuerdos reglamentarios acordados con el ente regulatorio. | Si hay PMU y RTU: integrarlas, con enlace dedicado si se definió, y activarlas en las fechas y con los acuerdos reglamentarios acordados con el ente regulatorio. |  |
| PMU y RTU operativos según los acuerdos con el ente regulatorio (si aplica). | PMU y RTU operativas según los acuerdos con el ente regulatorio (si aplica). |  |
| 100% de los puntos críticos del paquete de transferencia cumplidos. | 100% de los puntos críticos de la verificación de transferencia cumplidos. |  |

## modules/energy-plants/domain/schema.ts

| Antes | Después | I |
|---|---|---|
| : el máximo | filas como máximo. |  |
| de filas está superado. | — |  |
| : escribe un número, 0 o más. | : escriba un número, 0 o más. |  |
| : escribe un número entero, 0 o más. | : escriba un número entero, 0 o más. |  |
| : no es una fecha válida (AAAA-MM-DD). | : escriba una fecha válida (AAAA-MM-DD). |  |
| KB). Acorta los textos más largos. | KB). Acorte los textos más largos. |  |

## modules/energy-plants/ui/ChecklistSub.tsx

| Antes | Después | I |
|---|---|---|
| aún está pendiente. Puedes avanzar en este, pero revísala. | aún está pendiente. Puede avanzar en este, pero revísela. | sí |

## modules/energy-plants/ui/CuestionarioSub.tsx

| Antes | Después | I |
|---|---|---|
| según tu respuesta (entre «Por confirmar» y «No»). Lo marcado a mano no se tocó. | según su respuesta (entre «Por confirmar» y «No»). Lo marcado a mano no se tocó. | sí |

## modules/energy-plants/ui/Levantamiento.tsx

| Antes | Después | I |
|---|---|---|
| Lo que escribías quedó guardado como borrador y se recuperó. Revísalo y guarda, o descártalo. | Se recuperó el borrador de lo que escribió. Revíselo y guárdelo, o descártelo. | sí |
| No se guardó nada. Corrige los campos marcados. | No se guardó nada. Corrija los campos marcados. | sí |

## modules/energy-plants/ui/ProyectoSub.tsx

| Antes | Después | I |
|---|---|---|
| Marca todos los que apliquen si la planta es una combinación. | Marque todos los que apliquen si la planta es una combinación. | sí |

## modules/energy-plants/ui/plant-state.ts

| Antes | Después | I |
|---|---|---|
| La fecha de COD no puede ser anterior a la fecha de inicio del proyecto. | El COD debe ser igual o posterior al inicio planificado del proyecto. |  |

## modules/energy-plants/ui/row-list.tsx

| Antes | Después | I |
|---|---|---|
| Llegaste al máximo de | Llegó al máximo de |  |

## modules/pmo/domain/classify.ts

| Antes | Después | I |
|---|---|---|
| Fecha de inicio | — |  |
| Fecha fin planificada | Fin planificado del proyecto |  |
| — | Inicio planificado del proyecto |  |

## modules/pmo/domain/control-points.ts

| Antes | Después | I |
|---|---|---|
| Dueño del Negocio | Dueño del negocio |  |
| Patrocinador + Dueño del Negocio | Patrocinador + Dueño del negocio |  |
| Dueño del Negocio + Finanzas | Dueño del negocio + Finanzas |  |
| Dueño del Negocio + Finanzas; Comité informado | Dueño del negocio + Finanzas; Comité informado |  |

## modules/pmo/domain/factor-guide.ts

| Antes | Después | I |
|---|---|---|
| Tiempo planificado entre la fecha de inicio y la fecha fin del proyecto. | Tiempo entre el inicio planificado y el fin planificado del proyecto. | sí |

## modules/pmo/export/format.ts

| Antes | Después | I |
|---|---|---|
| Socio de Negocio de TI | Socio de negocio de TI |  |
| Comentario de estatus | Comentario de estado |  |
| Una fila por proyecto. El ID debe ser único (ejemplo: P-001). Las celdas grises se calculan solas. Actualiza avance, presupuesto, decisión y comentario en cada revisión. | Una fila por proyecto. El ID debe ser único (ejemplo: P-001). Las celdas grises se calculan solas. Actualice avance, presupuesto, decisión y comentario en cada revisión. | sí |
| Un Punto de Control por fase (siete en total). Registra la fecha planificada, el modo de aprobación, la decisión y, si hay ancla de Ciberseguridad u OT activa, la conformidad de esos equipos en PC2 a PC5. | Un Punto de Control por fase (siete en total). Registre la fecha planificada, el modo de aprobación, la decisión y, si hay ancla de Ciberseguridad u OT activa, la conformidad de esos equipos en PC2 a PC5. | sí |
| Cronograma estructurado de todos los proyectos. Elige el ID del proyecto de la lista. Una fila por hito. | Cronograma estructurado de todos los proyectos. Elija el ID del proyecto de la lista. Una fila por hito. | sí |
| Beneficios esperados de cada proyecto. Elige el tipo de la lista. Solo se actualiza el valor real medido; el avance hacia la meta se calcula solo. | Beneficios esperados de cada proyecto. Elija el tipo de la lista. Solo se actualiza el valor real medido; el avance hacia la meta se calcula solo. | sí |

## modules/pmo/export/schedule-xlsx.ts

| Antes | Después | I |
|---|---|---|
| Depende de | Dependencia |  |
| Inicio plan | Inicio planificado |  |
| Fin plan | Fin planificado |  |
| Inicio base | Inicio de línea base |  |
| Fin base | Fin de línea base |  |
| Fecha plan | Fecha planificada |  |
| Fecha real o confirmada | Fecha real |  |
| Fin plan de la actividad | Fin planificado de la actividad |  |
| Ninguna tarea tiene fin plan. | Ninguna tarea tiene fin planificado. |  |
| Fin de la línea base | — |  |
| Escribe un número entero del 1 al 7. | Escriba un número entero del 1 al 7. |  |
| Elige un responsable de la lista o escribe otro. | Elija un responsable de la lista o escriba otro. |  |
| Elige Sí o No. | Elija Sí o No. |  |
| Escribe un número entero de días, 0 o más. | Escriba un número entero de días, 0 o más. |  |
| Escribe una fecha. | Escriba una fecha. |  |
| Escribe un porcentaje entre 0% y 100%. | Escriba un porcentaje entre 0% y 100%. |  |

## modules/pmo/export/style.ts

| Antes | Después | I |
|---|---|---|
| Usa un valor de la lista o el rango indicado. | Use un valor de la lista o el rango indicado. |  |
| Elige un tipo de la lista. Solo ordena el portafolio: no cambia el nivel de gobierno. | Elija un tipo de la lista. Solo ordena el portafolio: no cambia el nivel de gobierno. |  |
| Escribe un número entero del 1 al 5. | Escriba un número entero del 1 al 5. |  |
| Elige un Punto de Control de la lista. | Elija un Punto de Control de la lista. |  |
| Elige un modo de la lista. | Elija un modo de la lista. |  |
| Elige una decisión de la lista. | Elija una decisión de la lista. |  |
| Elige un valor de la lista. | Elija un valor de la lista. |  |
| Escribe un entero del 1 al 5. | Escriba un entero del 1 al 5. |  |
| Elige un tipo de la lista. | Elija un tipo de la lista. |  |

## modules/pmo/export/transfer-xlsx-rules.ts

| Antes | Después | I |
|---|---|---|
| Elige un estado de la lista. | Elija un estado de la lista. |  |
| Elige ☐ o ☑. | Elija ☐ o ☑. |  |
| Elige una opción de la lista. | Elija una opción de la lista. |  |
| Elige un grupo de la lista. | Elija un grupo de la lista. |  |
| Elige una fase de la lista. | Elija una fase de la lista. |  |
| Elige ☐, ☑ o N/A. | Elija ☐, ☑ o N/A. |  |
| Elige Alta, Media o Baja. | Elija Alta, Media o Baja. |  |
| Elige una clase de la lista. | Elija una clase de la lista. |  |
| Elige Sí, No o N/A. | Elija Sí, No o N/A. |  |
| Elige un tipo de proyecto de la lista. | Elija un tipo de proyecto de la lista. |  |
| Elige una modalidad. | Elija una modalidad. |  |
| Escribe un número entero, 0 o más. | Escriba un número entero, 0 o más. |  |

## modules/pmo/export/transfer-xlsx.ts

| Antes | Después | I |
|---|---|---|
| Puntos del paquete activos | Puntos de verificación activos |  |
| Avance del paquete | Avance de la verificación |  |
| Paquete | — |  |
| PULSE — Paquete de transferencia | PULSE — Verificación de transferencia |  |
| Avance del paquete por grupo | Avance de la verificación por grupo |  |
| Cumplimiento del cronograma (real contra planeado, %) | Cumplimiento del cronograma (real contra planificado, %) |  |
| Cumplimiento del presupuesto (real contra planeado, %) | Cumplimiento del presupuesto (real contra planificado, %) |  |
| Grupos del paquete | Grupos de la verificación |  |

## modules/pmo/import/reasons.ts

| Antes | Después | I |
|---|---|---|
| Lista de verificación de Complejidad tecnológica | Lista de verificación de complejidad tecnológica |  |
| 1 proyecto válido quedó sin importar: con un fallo no se escribe nada. Puedes importar los demás. | 1 proyecto válido quedó sin importar: con un fallo no se escribe nada. Puede importar los demás. | sí |
| proyectos válidos quedaron sin importar: con un fallo no se escribe nada. Puedes importar los demás. | proyectos válidos quedaron sin importar: con un fallo no se escribe nada. Puede importar los demás. | sí |
| Elige la carpeta del equipo o comprueba que esté accesible. | Elija la carpeta del equipo o compruebe que esté accesible. | sí |
| Este es un libro de cronograma, no de proyectos. Impórtalo desde la pestaña Cronograma del proyecto con «Importar cronograma desde Excel». | Este es un libro de cronograma, no de proyectos. Impórtelo desde la pestaña Cronograma del proyecto con «Importar cronograma desde Excel». | sí |
| La vista previa caducó. Vuelve a elegir el archivo. | La vista previa caducó. Vuelva a elegir el archivo. | sí |
| Los datos cambiaron desde la vista previa. Vuelve a elegir el archivo para verla actualizada. | Los datos cambiaron desde la vista previa. Vuelva a elegir el archivo para verla actualizada. | sí |
| La selección no es válida. Vuelve a marcar los proyectos. | La selección no es válida. Vuelva a marcar los proyectos. | sí |
| No se pudo retirar la copia publicada de {id} de la carpeta del equipo. No se deshizo nada; vuelve a intentarlo con la carpeta disponible. | No se pudo retirar la copia publicada de {id} de la carpeta del equipo. No se deshizo nada; vuelva a intentarlo con la carpeta disponible. | sí |
| Algo falló y no se guardó nada. Vuelve a intentarlo. | Algo falló y no se guardó nada. Vuelva a intentarlo. | sí |
| Tienes cambios sin guardar en | Tiene cambios sin guardar en | sí |
| ; guárdalos o descártalos y vuelve a importar. | ; guárdelos o descártelos y vuelva a importar. |  |
| ¿Ya lo tienes en un libro PULSE? | ¿Ya lo tiene en un libro PULSE? |  |
| Elige el archivo | Elija el archivo |  |
| Un libro PULSE .xlsx: el original de un colaborador o uno exportado por la app. Si trae varios proyectos, eliges cuáles. | Un libro PULSE .xlsx: el original de un colaborador o uno exportado por la app. Si trae varios proyectos, elija cuáles. | sí |
| Revisa la vista previa | Revise la vista previa |  |
| Ves qué se crea, qué se llena y qué es distinto. Todavía no se guarda nada. | Vea qué se crea, qué se llena y qué es distinto. Todavía no se guarda nada. | sí |
| Importa | Importe |  |
| Lo que la app ya tiene no se pisa. Puedes deshacer la última importación. | Lo que la app ya tiene no se pisa. Puede deshacer la última importación. | sí |
| Nada se guarda hasta que importes. Lo que la app ya tiene no se pisa y el Excel no cambia. | Nada se guarda hasta que importe. Lo que la app ya tiene no se pisa y el Excel no cambia. | sí |
| Puedes deshacerla mientras no cambies otro dato ni cierres la app. | Puede deshacerla mientras no cambie otro dato ni cierre la app. | sí |
| Se puede deshacer la última importación hasta que cambies otro dato o cierres la app. | Se puede deshacer la última importación hasta que cambie otro dato o cierre la app. | sí |
| . Se puede deshacer hasta que cambies otro dato o cierres la app. | . Se puede deshacer hasta que cambie otro dato o cierre la app. | sí |

## modules/pmo/main/recovery.ts

| Antes | Después | I |
|---|---|---|
| Se conservó el Levantamiento que ya tenías en la app. | Se conservó el Levantamiento que ya tenía en la app. |  |
| No se encontró una copia tuya de | No se encontró una copia suya de | sí |
| en la carpeta del equipo. Pulsa «Buscar otra vez»: puede que OneDrive aún no la haya descargado o que se haya movido. | en la carpeta del equipo. Pulse «Buscar otra vez»: quizá OneDrive aún no la descargó o se movió. |  |
| en la base de datos de la app. Lo que ya estaba en tu app no cambió. Vuelve a intentarlo. | en la base de datos; lo que ya estaba en su app no cambió. Vuelva a intentarlo. |  |

## modules/pmo/main/repository.ts

| Antes | Después | I |
|---|---|---|
| está guardada pero no se puede leer. El resto del proyecto no cambió. Recupera el proyecto desde su copia publicada o guarda la transferencia de nuevo. | no se puede leer; lo demás no cambió. Recupere el proyecto desde su copia publicada o guarde la transferencia de nuevo. |  |
| está guardado pero no se puede leer. El resto del proyecto no cambió. Recupera el proyecto desde su copia publicada o guarda el Levantamiento de nuevo. | no se puede leer; lo demás no cambió. Recupere el proyecto desde su copia publicada o guarde el Levantamiento de nuevo. |  |

## modules/pmo/main/service.ts

| Antes | Después | I |
|---|---|---|
| Los hitos se calculan del cronograma; los capturados a mano se conservan como referencia. | Los hitos se calculan con base en el cronograma; los capturados a mano quedan como referencia. |  |
| . Quita alguna fecha clave propia. | . Quite alguna fecha clave propia. | sí |
| ) es anterior a la fecha de inicio del proyecto y no se usa como fin planificado. Corrige una de las dos. | ) es anterior al inicio planificado del proyecto y no se usa como fin planificado. Corrija una de las dos. | sí |
| La fecha de inicio no puede ser posterior a la fecha de COD del Levantamiento ( | El inicio planificado del proyecto no puede ser posterior al COD del Levantamiento ( | sí |
| ). Cambia primero el COD en Levantamiento > Fechas. | ). Cambie primero el COD en Levantamiento > Fechas. |  |

## modules/pmo/main/validation.ts

| Antes | Después | I |
|---|---|---|
| : la lista de verificación de Complejidad tecnológica debe tener las seis casillas, cada una en sí o no. | : la lista de verificación de complejidad tecnológica debe tener las seis casillas, cada una en sí o no. |  |
| La fecha fin planificada no puede ser anterior a la fecha de inicio. | El fin planificado del proyecto debe ser igual o posterior al inicio planificado. |  |

## modules/pmo/portfolio/aggregate.ts

| Antes | Después | I |
|---|---|---|
| Sin fechas de inicio o de fin: no entra en el calendario del portafolio | Sin inicio planificado o fin planificado del proyecto: no entra en el calendario del portafolio |  |
| Aún no hay proyectos. Carga la carpeta del equipo para ver el estatus del portafolio. | Aún no hay proyectos. Cargue la carpeta del equipo para ver el estado del portafolio. | sí |

## modules/pmo/portfolio/merge.ts

| Antes | Después | I |
|---|---|---|
| copias duplicadas del mismo formato. Se usa la copia más reciente; quita las demás. | copias duplicadas del mismo formato. Se usa la copia más reciente; quite las demás. | sí |
| para no mezclarlos; corrígelo en el archivo. | para no mezclarlos; corríjalo en el archivo. | sí |

## modules/pmo/portfolio/read-workbook.ts

| Antes | Después | I |
|---|---|---|
| El archivo está protegido con contraseña y no se puede leer. Guárdalo sin contraseña. | El archivo está protegido con contraseña y no se puede leer. Guárdelo sin contraseña. | sí |
| El libro contiene elementos que un libro PULSE no lleva (imágenes, macros u otros archivos incrustados). Guárdalo sin ellos. | El libro contiene elementos que un libro PULSE no lleva (imágenes, macros u otros archivos incrustados). Guárdelo sin ellos. | sí |
| Este formato (.xlsm, con macros) no se admite. Guarda el libro como .xlsx. | Este formato (.xlsm, con macros) no se admite. Guarde el libro como .xlsx. | sí |
| Este formato (.xls, Excel antiguo) no se admite. Guarda el libro como .xlsx. | Este formato (.xls, Excel antiguo) no se admite. Guarde el libro como .xlsx. | sí |
| no tiene fecha de inicio o fin válida; no aparecerá en el calendario. | no tiene inicio planificado o fin planificado válidos; no aparecerá en el calendario. |  |

## modules/pmo/portfolio/scan.ts

| Antes | Después | I |
|---|---|---|
| El archivo no está descargado en este equipo o no se pudo leer. Ábrelo en el Explorador para que OneDrive lo descargue. | El archivo no está descargado en este equipo o no se pudo leer. Ábralo en el Explorador para que OneDrive lo descargue. |  |
| Es un acceso directo o enlace; no se sigue. Copia los archivos a una carpeta real. | Es un acceso directo o enlace; no se sigue. Copie los archivos a una carpeta real. | sí |
| carpetas de profundidad: muévelo más arriba. | carpetas de profundidad: muévalo más arriba. | sí |

## modules/pmo/schedule-import/read-book.ts

| Antes | Después | I |
|---|---|---|
| Fecha de inicio | Dueño del negocio |  |

## modules/pmo/schedule-import/reasons.ts

| Antes | Después | I |
|---|---|---|
| ». Revisa la dependencia. | ». Revise la dependencia. | sí |
| . ¿Importarlo de todos modos? Los datos del proyecto no cambian. | ; los datos del proyecto no cambian. ¿Importarlo de todos modos? |  |
| Este proyecto tiene hitos o % de avance capturados a mano. Al importar el cronograma, los hitos y el avance pasarán a calcularse del cronograma. Lo capturado se conserva como «Referencia (capturado a mano)» y deja de contar. | Al importar, los hitos y el % de avance se calculan del cronograma. Lo capturado a mano queda como «Referencia (capturado a mano)». | sí |

## modules/pmo/transfer/delivery.ts

| Antes | Después | I |
|---|---|---|
| Se creó con la plantilla PULSE: | Plantilla PULSE: |  |
| . Nada se guarda hasta que pulses «Guardar transferencia». | . Pulse «Guardar transferencia» para guardar. | sí |

## modules/pmo/transfer/texts-extra.ts

| Antes | Después | I |
|---|---|---|
| No se pudo exportar la transferencia. Vuelve a intentarlo. | No se pudo exportar la transferencia. Vuelva a intentarlo. | sí |
| Hojas: Resumen (indicadores y los dos veredictos), Entrega (datos de la entrega), Fases (fases o módulos), Paquete (puntos de verificación), Pendientes (punch list), Contratos y servicios (garantías, soporte y servicios con monitoreo), Cierre y firmas (indicadores, firmas y lecciones aprendidas) y Listas (grupos y tipos de proyecto). | — |  |
| — | Hojas: Resumen (indicadores y los dos veredictos), Entrega (datos de la entrega), Fases (fases o módulos), Verificación (puntos de verificación), Pendientes (punch list), Contratos y servicios (garantías, soporte y servicios con monitoreo), Cierre y firmas (indicadores, firmas y lecciones aprendidas) y Listas (grupos y tipos de proyecto). |  |

## modules/pmo/transfer/texts.ts

| Antes | Después | I |
|---|---|---|
| Se creó con la plantilla PULSE: 44 puntos en 7 grupos (28 críticos), 10 contratos, 6 firmas y una fase «Proyecto completo». Nada se guarda hasta que pulses «Guardar transferencia». | Plantilla PULSE: 44 puntos en 7 grupos (28 críticos), 10 contratos, 6 firmas y una fase «Proyecto completo». Pulse «Guardar transferencia» para guardar. | sí |
| Ver en el Paquete | — |  |
| no hay puntos críticos activos en el paquete | no hay puntos críticos activos en la verificación |  |
| Datos que vienen del proyecto | Datos del proyecto |  |
| Con modalidad Definitiva solo existe «Proyecto completo». Cambia la modalidad a Parcial para agregar fases. | Con modalidad Definitiva solo existe «Proyecto completo». Cambie la modalidad a Parcial para agregar fases. | sí |
| Con modalidad Parcial puedes agregar, editar y quitar fases o módulos. | Con modalidad Parcial puede agregar, editar y quitar fases o módulos. | sí |
| Paquete de verificación | Lista de verificación |  |
| Siguiente libre. T-44 se quitó y su número no se reutiliza. | — |  |
| Agregar punto T-45 | — |  |
| Renombra un grupo o agrega uno nuevo. Un grupo con puntos no se puede quitar. | Renombre un grupo o agregue uno nuevo. Un grupo con puntos no se puede quitar. | sí |
| Si la dejas vacía al cerrar, se pone la de hoy (2027-03-01). | Si la deja vacía al cerrar, se pone la de hoy (2027-03-01). | sí |
| Sin pendientes todavía. Registra aquí lo que Operaciones acepta recibir con observaciones; los de severidad Alta bloquean la firma del acta. | Sin pendientes todavía. Registre aquí lo que Operaciones acepta recibir con observaciones; los de severidad Alta bloquean la firma del acta. | sí |
| Se copió la fecha de entrega (2027-02-10) porque la dejaste vacía al marcar «Sí». | Se copió la fecha de entrega (2027-02-10) porque la dejó vacía al marcar «Sí». | sí |
| Fecha de inicio no válida: escribe una fecha real, como 2027-02-01. | Fecha de inicio no válida: escriba una fecha real, como 2027-02-01. |  |
| El fin (2027-01-10) es anterior al inicio. Corrige una de las dos fechas. | El fin (2027-01-10) es anterior al inicio. Corrija una de las dos fechas. |  |
| 4. Paquete de verificación | 4. Lista de verificación |  |
| Transferencia ilegible: el campo «paquete» de la copia publicada no tiene un formato que la app reconozca. El resto del proyecto se muestra con normalidad. | Transferencia ilegible: la verificación de la copia publicada no tiene un formato que la app reconozca. El resto del proyecto se muestra con normalidad. |  |
| Tiene 1 pendiente asignado (P-01). Si la quitas, ese pendiente queda sin fase. Los puntos del paquete no cambian. | Tiene 1 pendiente asignado (P-01). Si la quita, ese pendiente queda sin fase. Los puntos de la verificación no cambian. |  |
| «Documentación técnica» tiene 10 puntos. Mueve esos puntos a otro grupo o quítalos, y luego quita el grupo. | «Documentación técnica» tiene 10 puntos. Mueva esos puntos a otro grupo o quítelos, y luego quite el grupo. |  |
| Seguimiento de beneficios agendado. Su número (T-44) no se vuelve a usar. | Seguimiento de beneficios agendado. Los puntos siguientes cambian de número: un Excel o un acta anteriores no coincidirán. |  |
| Instrucciones, Resumen, Entrega, Fases, Paquete, Pendientes, Contratos y servicios, Cierre y firmas, Listas (y _meta) | Instrucciones, Resumen, Entrega, Fases, Verificación, Pendientes, Contratos y servicios, Cierre y firmas, Listas (y _meta) |  |
| La carpeta que elijas; la copia del equipo no cambia. | La carpeta que elija; la copia del equipo no cambia. |  |
| Estás viendo la copia publicada de otra persona. Puedes revisar la transferencia e imprimir las actas, pero no cambiarla. | Está viendo la copia publicada de otra persona. Puede revisar la transferencia e imprimir las actas, pero no cambiarla. | sí |
| — | Ver en la Verificación |  |
| — | El número depende de su posición en la lista. |  |

## modules/pmo/transfer/validate.ts

| Antes | Después | I |
|---|---|---|
| no es válida. Usa el formato AAAA-MM-DD. | no es válida. Use el formato AAAA-MM-DD. | sí |
| ) es anterior al inicio. Corrige una de las dos fechas. | ) es anterior al inicio. Corrija una de las dos fechas. | sí |

## modules/pmo/ui/ClassificationForm.tsx

| Antes | Después | I |
|---|---|---|
| Califica de 1 (bajo) a 5 (alto) · | Califique de 1 (bajo) a 5 (alto) · |  |

## modules/pmo/ui/DeleteProjectDialogs.tsx

| Antes | Después | I |
|---|---|---|
| ¿Está seguro que desea eliminar el proyecto? | ¿Está seguro de que desea eliminar el proyecto? | sí |
| , si realiza esta eliminación, no podrá recuperar el proyecto. Si no está seguro de eliminarlo por completo, se recomienda que haga una exportación a Excel para recuperarlo en el futuro. ¿Cómo procedo? | , si continúa, no podrá recuperar el proyecto. Si no está seguro de eliminarlo por completo, se recomienda que haga una exportación a Excel para recuperarlo en el futuro. ¿Cómo procedo? |  |
| No se pudo guardar en Excel. Vuelve a intentarlo. | No se pudo guardar en Excel. Vuelva a intentarlo. |  |
| No se pudo eliminar el proyecto. Vuelve a intentarlo. | No se pudo eliminar el proyecto. Vuelva a intentarlo. |  |
| Eliminar Por Completo | Eliminar por completo |  |

## modules/pmo/ui/ExportButton.tsx

| Antes | Después | I |
|---|---|---|
| Vuelve a intentarlo. | Vuelva a intentarlo. |  |

## modules/pmo/ui/GeneralFields.tsx

| Antes | Después | I |
|---|---|---|
| Fin planificado | Fin planificado del proyecto |  |

## modules/pmo/ui/GeneralForm.tsx

| Antes | Después | I |
|---|---|---|
| Lo que escribías quedó guardado como borrador y se recuperó. Revísalo y guarda, o descártalo. | Lo que escribía quedó guardado como borrador y se recuperó. Revíselo y guárdelo, o descártelo. | sí |
| No se captura. Captura el inicio y el fin planificado para estimarlo. | No se captura. Capture el inicio y el fin planificado para estimarlo. | sí |

## modules/pmo/ui/NoScheduleNotice.tsx

| Antes | Después | I |
|---|---|---|
| Este proyecto no usa cronograma: sus fechas y sus hitos se capturan a mano en Datos generales y en Hitos, y esas fechas alimentan la salud y el Portafolio. Si lo activas, no se pierde nada de lo capturado. | Este proyecto no usa cronograma: fechas e hitos se capturan en Datos generales y en Hitos. Al activarlo, se conserva lo capturado. | sí |

## modules/pmo/ui/ParamsScreen.tsx

| Antes | Después | I |
|---|---|---|
| No se pudo guardar. Lo escrito sigue en pantalla: revisa la carpeta del equipo y vuelve a intentarlo. | No se pudo guardar. Lo escrito sigue en pantalla: revise la carpeta del equipo y vuelva a intentarlo. | sí |
| %. Ajusta | %. Ajuste |  |
| La carpeta del equipo no está disponible. Ves los últimos parámetros leídos; para guardar cambios hace falta la carpeta. | La carpeta del equipo no está disponible. Ve los últimos parámetros leídos; conecte la carpeta para guardar cambios. | sí |
| Revisa los pesos | Revise los pesos |  |
| Convierten montos y fechas en un puntaje de 1 a 5. Un valor justo en el corte cae en el puntaje menor. Cada corte debe ser mayor que el anterior. | Convierten montos y fechas en un puntaje de 1 a 5; un valor justo en el corte cae en el menor. Cada corte debe ser mayor que el anterior. | sí |
| No se puede guardar sin la carpeta del equipo. | Conecte la carpeta del equipo para guardar. |  |
| El cambio afecta a todos los proyectos, no solo a los tuyos. Cada proyecto se recalcula la próxima vez que alguien lo abra, y avisa si su nivel cambió (por ejemplo, «El nivel pasó de Estándar a Estratégico por cambio de parámetros»). | El cambio afecta a todos los proyectos, no solo a los suyos. Cada uno se recalcula al abrirlo y avisa si su nivel cambió. | sí |
| Hay valores por corregir: sin ellos no se puede calcular el nivel. | Corrija los valores marcados para calcular el nivel. | sí |
| Con pesos que no suman 100 %, ningún proyecto se clasifica. | Ajuste los pesos a 100 % para clasificar los proyectos. | sí |

## modules/pmo/ui/ProjectMilestones.tsx

| Antes | Después | I |
|---|---|---|
| Para cambiarlos, edita las tareas hito del cronograma. | Para cambiarlos, edite las tareas hito del cronograma. | sí |
| Sin hitos todavía. Los hitos se calculan de las tareas hito del cronograma; agrega la primera tarea para empezar. | Sin hitos todavía. Agregue la primera tarea hito: los hitos se calculan con base en el cronograma. | sí |

## modules/pmo/ui/ProjectScreen.tsx

| Antes | Después | I |
|---|---|---|
| Próximo: | Próximo paso: |  |
| No se pudo abrir el proyecto. Vuelve a intentarlo. | No se pudo abrir el proyecto. Vuelva a intentarlo. |  |

## modules/pmo/ui/ProjectsList.tsx

| Antes | Después | I |
|---|---|---|
| No se pudo leer la lista de proyectos. Vuelve a intentarlo. | No se pudo leer la lista de proyectos. Vuelva a intentarlo. |  |
| Tus proyectos no se pueden mostrar ahora. | Sus proyectos no se pueden mostrar ahora. |  |
| Proyectos en tu app | Proyectos en su app |  |
| Tus datos no se tocaron. Puedes reconstruir la base desde tus copias publicadas. | Sus datos no se tocaron; puede reconstruir la base desde sus copias publicadas. | sí |
| Actualiza la app | Actualice la app |  |
| Instala la versión más reciente de PULSE PMO y vuelve a abrirla. No se movió ni se borró nada. | Instale la versión más reciente de PULSE PMO y ábrala de nuevo; no se movió ni se borró nada. | sí |
| Puede que otro programa la esté usando. No se movió ni se borró nada. | Puede que otro programa la esté usando; no se movió ni se borró nada. | sí |
| Aún no tienes proyectos en esta app. | Aún no tiene proyectos en esta app. |  |
| Todos tus proyectos están Saludables. | Todos sus proyectos están Saludables. |  |
| ya lo usa una copia publicada de otra persona. Tu proyecto queda pendiente de publicar hasta que reasignes su ID. | ya lo usa una copia publicada de otra persona. Su proyecto queda pendiente de publicar hasta que reasigne su ID. | sí |
| está publicado más de una vez en la carpeta del equipo. Hasta que lo cambies, el portafolio no sabe cuál es cuál. | está publicado más de una vez en la carpeta del equipo. Hasta que lo cambie, el portafolio no sabe cuál es cuál. | sí |
| Crea tu primer proyecto. Si ya tenías proyectos en otro equipo, recupéralos desde la carpeta del equipo. | Cree su primer proyecto. Si ya tenía proyectos en otro equipo, recupérelos desde la carpeta del equipo. | sí |
| Siguiente libre entre la carpeta del equipo y tu app. Puedes escribir otro con el formato P-000. | Siguiente libre entre la carpeta del equipo y su app. Puede escribir otro con el formato P-000. | sí |
| Reasignar el ID de tu proyecto | Reasignar el ID de su proyecto |  |
| Tu proyecto « | Su proyecto « |  |
| » comparte ID con otra copia publicada. Cambia el tuyo; la copia vieja se borra de la carpeta del equipo y se publica con el ID nuevo. | » comparte ID con otra copia publicada. Cambie el suyo; la copia vieja se borra de la carpeta del equipo y se publica con el ID nuevo. |  |

## modules/pmo/ui/RaidForm.tsx

| Antes | Después | I |
|---|---|---|
| Sin filas RAID todavía. Registra riesgos, incidencias, dependencias y supuestos: un riesgo Medio sin cerrar pone la salud en Atención y uno Alto, en Crítico. | Sin filas RAID todavía. Registre riesgos, incidencias, dependencias y supuestos: un riesgo Medio sin cerrar pone la salud en Atención y uno Alto, en Crítico. | sí |
| Califica probabilidad e impacto, o marca un ancla afectada, para ver el nivel. | Califique probabilidad e impacto, o marque un ancla afectada, para ver el nivel. | sí |
| Si marcas un ancla afectada, pasa a Alto. | Si marca un ancla afectada, pasa a Alto. | sí |

## modules/pmo/ui/RecoverScreen.tsx

| Antes | Después | I |
|---|---|---|
| No se pudo buscar en la carpeta del equipo. Vuelve a intentarlo. | No se pudo buscar en la carpeta del equipo. Vuelva a intentarlo. |  |
| No se eligió ninguna carpeta. No se cambió nada: tu base dañada sigue donde estaba. | No se eligió ninguna carpeta. No se cambió nada: su base dañada sigue donde estaba. |  |
| No se pudo reconstruir la base. Vuelve a intentarlo. | No se pudo reconstruir la base. Vuelva a intentarlo. |  |
| Tu base de datos local no se pudo abrir, así que no hay proyectos que mostrar. | Su base de datos local no se pudo abrir, así que no hay proyectos que mostrar. | sí |
| Instala la versión más reciente de PULSE PMO y vuelve a abrirla: tus proyectos siguen en tu base. No se movió ni se borró nada. | Instale la versión más reciente de PULSE PMO y ábrala de nuevo: sus proyectos siguen intactos en su base. | sí |
| Puede que otro programa la esté usando o que el disco no respondiera. No se movió ni se borró nada. | Puede que otro programa la esté usando o que el disco no respondiera; no se movió ni se borró nada. | sí |
| La base sigue sin poder abrirse. Cierra los programas que puedan usarla y vuelve a intentarlo. | La base sigue sin abrirse. Cierre los programas que puedan usarla y vuelva a intentarlo. | sí |
| Al recuperar, la base dañada se guarda aparte con la fecha, no se borra; se crea una base nueva, la app te pide la carpeta del equipo y trae tus proyectos desde las copias que publicaste. | Al recuperar, la base dañada se guarda aparte; la app crea una nueva y trae sus copias publicadas. La base apartada lleva la fecha en su nombre. | sí |
| No se pudo recuperar. Lo que ya estaba en tu app no se tocó. Vuelve a intentarlo. | No se pudo recuperar. Lo que ya estaba en su app no se tocó. Vuelva a intentarlo. |  |
| . No se borró: puedes conservarla o entregarla a quien te dé soporte. | . No se borró: puede conservarla o entregarla a quien le dé soporte. | sí |
| Tus copias publicadas | Sus copias publicadas |  |
| La carpeta del equipo no está disponible: no se pueden buscar copias. Vuelve a conectar OneDrive o elige la carpeta otra vez. | La carpeta del equipo no está disponible. Vuelva a conectar OneDrive o elija la carpeta otra vez para buscar copias. | sí |
| en la carpeta del equipo ni en sus subcarpetas. Si publicaste con otro usuario de Windows, entra con ese usuario. | en la carpeta del equipo ni en sus subcarpetas. Si publicó con otro usuario de Windows, entre con ese usuario. | sí |
| En tu app | En su app |  |
| en tu app? | en su app? |  |
| Tu app ya tiene « | Su app ya tiene « |  |
| . Si lo reemplazas, lo que capturaste en la app después de la última publicación se pierde y queda la copia publicada. | . Si lo reemplaza, pierde lo capturado después de la última publicación y queda la copia publicada. |  |

## modules/pmo/ui/Summary.tsx

| Antes | Después | I |
|---|---|---|
| Completa la clasificación. | Complete la clasificación. | sí |

## modules/pmo/ui/TechChecklistBox.tsx

| Antes | Después | I |
|---|---|---|
| Puntaje forzado a mano. Pulsa “Volver a automático” para usar la lista de verificación. | Puntaje forzado a mano. Pulse “Volver a automático” para usar la lista de verificación. | sí |

## modules/pmo/ui/benefits-help.ts

| Antes | Después | I |
|---|---|---|
| Último valor medido del indicador. Si aún no hay medición, déjalo vacío: el avance no será 0 %. | Último valor medido del indicador. Si aún no hay medición, déjelo vacío: el avance no será 0 %. | sí |

## modules/pmo/ui/general-form.ts

| Antes | Después | I |
|---|---|---|
| Escribe un número con coma decimal, por ejemplo 420.000 o 31,5. | Escriba un número con coma decimal, por ejemplo 420.000 o 31,5. |  |
| Elige una de las 7 fases PULSE. | Elija una de las 7 fases PULSE. |  |
| Elige Activo, En pausa o Cerrado. | Elija Activo, En pausa o Cerrado. |  |

## modules/pmo/ui/old-draft.tsx

| Antes | Después | I |
|---|---|---|
| Quedó un borrador de Datos generales de antes del cronograma, con un % de avance capturado. El % ya no se captura; puedes guardarlo como referencia o descartarlo. | Quedó un borrador de Datos generales anterior al cronograma, con un % de avance. El % ya no se captura; puede guardarlo como referencia o descartarlo. | sí |
| . Los hitos ya no se capturan; puedes guardarlo como referencia o descartarlo. | . Los hitos ya no se capturan; puede guardarlo como referencia o descartarlo. | sí |
| El borrador tiene datos no válidos. Descártalo. | El borrador tiene datos no válidos. Descártelo. |  |
| El borrador no tiene nombre de hito. Descártalo. | El borrador no tiene nombre de hito. Descártelo. |  |
| No se pudo descartar. Vuelve a intentarlo. | No se pudo descartar. Vuelva a intentarlo. |  |

## modules/pmo/ui/params-form.ts

| Antes | Después | I |
|---|---|---|
| Escribe un número con coma decimal, por ejemplo 12 o 7,5. | Escriba un número con coma decimal, por ejemplo 12 o 7,5. |  |

## modules/pmo/ui/portfolio/DataTab.tsx

| Antes | Después | I |
|---|---|---|
| archivos de autores distintos. Se conservan con sufijo para no perder ninguno; si el autor no se puede determinar, se trata como distinto. Confirma con las personas cuál mantiene el ID. | archivos de autores distintos, que se conservan con sufijo. Confirme con las personas cuál mantiene el ID. | sí |

## modules/pmo/ui/portfolio/DataTabModel.ts

| Antes | Después | I |
|---|---|---|
| No se pudo leer este archivo. Comprueba que se abre en Excel y vuelve a guardarlo como .xlsx. | No se pudo leer este archivo. Compruebe que se abre en Excel y vuelva a guardarlo como .xlsx. | sí |

## modules/pmo/ui/portfolio/PlantsTabViews.tsx

| Antes | Después | I |
|---|---|---|
| Atrasado: punto del Checklist en ☐ con fecha compromiso anterior al corte. El avance de una planta es hechos entre aplicables; el promedio es la media simple de las plantas. | Atrasado: punto del Checklist en ☐ con compromiso anterior al corte. Avance de planta: hechos entre aplicables; el promedio es la media simple. | sí |

## modules/pmo/ui/portfolio/PortfolioNotices.tsx

| Antes | Después | I |
|---|---|---|
| , que pueden estar desactualizados. Lo capturado no se perdió. | , quizá desactualizados; lo capturado se conserva. |  |
| archivos de autores distintos. Se conservan los | — |  |
| . Confirma con las personas cuál mantiene el ID. | . Confirme con las personas cuál mantiene el ID. | sí |

## modules/pmo/ui/portfolio/PortfolioPrint.tsx

| Antes | Después | I |
|---|---|---|
| No se pudo guardar el PDF. Vuelve a intentarlo. | No se pudo guardar el PDF. Vuelva a intentarlo. |  |

## modules/pmo/ui/portfolio/PortfolioStates.tsx

| Antes | Después | I |
|---|---|---|
| Elige la carpeta del equipo | Elija la carpeta del equipo |  |
| El Tablero junta los libros de todo el equipo, y necesita saber dónde están. Es la misma carpeta sincronizada con OneDrive donde cada persona deja su libro PULSE. | El Tablero junta los libros de todo el equipo desde la carpeta sincronizada con OneDrive donde cada persona deja su libro PULSE. | sí |
| Abre el proyecto en | Abra el proyecto en |  |
| Si ya tienes un libro PULSE, guárdalo como | Si ya tiene un libro PULSE, guárdelo como | sí |
| Vuelve aquí y elige | Vuelva aquí y elija | sí |
| Revisa que | Revise que |  |
| Confirma que la carpeta del equipo se ve en el Explorador de archivos. | Confirme que la carpeta del equipo se ve en el Explorador de archivos. | sí |
| Vuelve a intentarlo, o elige la carpeta de nuevo. | Vuelva a intentarlo o elija la carpeta de nuevo. | sí |

## modules/pmo/ui/portfolio/ProjectTab.tsx

| Antes | Después | I |
|---|---|---|
| Elige un proyecto en el selector de la barra de filtros para ver su detalle. | Elija un proyecto en el selector de la barra de filtros para ver su detalle. | sí |
| no está en la última lectura. Elige otro en el selector de la barra de filtros. | no está en la última lectura. Elija otro en el selector de la barra de filtros. | sí |
| Prevista | — |  |
| — | Fecha planificada: |  |

## modules/pmo/ui/portfolio/RisksTabMatrix.tsx

| Antes | Después | I |
|---|---|---|
| Matriz de 5 por 5; elige una celda para filtrar la lista | Matriz de 5 por 5; elija una celda para filtrar la lista |  |

## modules/pmo/ui/row-editor.tsx

| Antes | Después | I |
|---|---|---|
| Primero sigue editando o descarta este borrador. | Primero siga editando o descarte este borrador. | sí |
| La app se cerró mientras editabas | La app se cerró mientras editaba | sí |
| Dejaste sin guardar | Dejó sin guardar |  |
| . Lo que escribiste quedó guardado como borrador | . Lo que escribió quedó guardado como borrador | sí |

## modules/pmo/ui/schedule/BaselineDialog.tsx

| Antes | Después | I |
|---|---|---|
| tareas con fechas plan; | tareas con fechas planificadas; |  |
| Copia el inicio plan y el fin plan de cada una de las | Se copian el inicio planificado y el fin planificado de las | sí |
| tareas a su inicio base y fin base. Si hay cambios sin guardar, se guardan con la línea base. | tareas a su línea base. Los cambios sin guardar se guardan con ella. |  |

## modules/pmo/ui/schedule/Gantt.tsx

| Antes | Después | I |
|---|---|---|
| Sin inicio o fin plan: sin barra. | Sin inicio o fin planificado: sin barra. |  |

## modules/pmo/ui/schedule/KeyDates.tsx

| Antes | Después | I |
|---|---|---|
| fechas clave, el tope. Para agregar otra, quita una. | fechas clave, el tope. Para agregar otra, quite una. | sí |
| Real o confirmada | — |  |
| No se aplicó nada. Corrige los campos marcados. | No se aplicó nada. Corrija los campos marcados. | sí |
| Viene del Levantamiento: el nombre y la fecha plan se corrigen en el | Viene del Levantamiento: el nombre y la fecha planificada se corrigen en el | sí |

## modules/pmo/ui/schedule/ScheduleExcel.tsx

| Antes | Después | I |
|---|---|---|
| No se pudo exportar el cronograma. Vuelve a intentarlo. | No se pudo exportar el cronograma. Vuelva a intentarlo. |  |

## modules/pmo/ui/schedule/ScheduleImport.tsx

| Antes | Después | I |
|---|---|---|
| No se pudo importar el cronograma. Vuelve a intentarlo. | No se pudo importar el cronograma. Vuelva a intentarlo. |  |
| No se pudo leer el libro. Vuelve a intentarlo. | No se pudo leer el libro. Vuelva a intentarlo. |  |
| No se pudo deshacer la importación. Vuelve a intentarlo. | No se pudo deshacer la importación. Vuelva a intentarlo. |  |
| Se importó, pero no se pudo actualizar la pantalla. Cambia de pestaña y vuelve para verlo. | Se importó, pero no se pudo actualizar la pantalla. Cambie de pestaña y vuelva para verlo. | sí |
| Corrige estas filas en el Excel si las necesitas. | Corrija estas filas en el Excel si las necesita. | sí |

## modules/pmo/ui/schedule/ScheduleSummary.tsx

| Antes | Después | I |
|---|---|---|
| Sin tareas todavía. Captura la primera tarea o importa el libro de cronograma (.xlsx) del proyecto. | Sin tareas todavía. Capture la primera tarea o importe el libro de cronograma (.xlsx) del proyecto. | sí |
| · el mayor fin plan | · el mayor fin planificado |  |

## modules/pmo/ui/schedule/ScheduleTab.tsx

| Antes | Después | I |
|---|---|---|
| El cronograma cambió con la importación y esta pantalla no se actualizó. Cambia de pestaña y vuelve antes de guardar. | El cronograma cambió con la importación y esta pantalla no se actualizó. Cambie de pestaña y vuelva antes de guardar. | sí |
| Escribe la fecha de inicio en «Editar datos» para calcular las fechas. | Escriba el inicio planificado del proyecto en «Editar datos» para calcular las fechas. | sí |
| . Lo que escribiste quedó guardado como borrador y se recuperó. | . Lo que escribió quedó guardado como borrador y se recuperó. | sí |
| No se guardó nada. Corrige lo marcado. | No se guardó nada. Corrija lo marcado. | sí |

## modules/pmo/ui/schedule/TaskEditor.tsx

| Antes | Después | I |
|---|---|---|
| Sin fechas base: la tarea se agrega después de fijar la línea base. | Sin fechas de línea base: la tarea se agrega después de fijar la línea base. |  |
| Sin fechas base. | Sin fechas de línea base. |  |
| Quitar tarea | Eliminar tarea |  |
| Siguiente libre. Puedes escribir otro, sin repetir. | Siguiente libre. Puede escribir otro, sin repetir. | sí |
| Elige uno de la lista o escribe otro. | Elija uno de la lista o escriba otro. | sí |
| — | · ID: la tarea o sus subtareas pasarían del décimo nivel. |  |
| — | Se calcula de las subtareas. |  |

## modules/pmo/ui/schedule/TaskEntryRow.tsx

| Antes | Después | I |
|---|---|---|
| Escribe la actividad | Escriba la actividad |  |

## modules/pmo/ui/schedule/TaskTable.tsx

| Antes | Después | I |
|---|---|---|
| , debajo de la tarea | La tarea |  |
| . Escribe la actividad. | . Escriba la actividad. |  |
| tareas, el tope. Para agregar otra, quita una. | tareas, el tope. Elimine una para agregar otra. |  |
| Sin tareas todavía. Agrega la primera tarea o importa el libro de cronograma (.xlsx) del proyecto. | Sin tareas todavía. Agregue la primera tarea o importe el libro de cronograma (.xlsx) del proyecto. | sí |
| Sin tareas todavía. Carga las actividades del protocolo, agrega una tarea o importa el libro de cronograma (.xlsx). | Sin tareas todavía. Cargue las actividades del protocolo, agregue una tarea o importe el libro de cronograma (.xlsx). | sí |
| Para agregar una tarea escribe en la fila nueva: Enter o Tab pasan a la celda siguiente, Enter en «% avance» la guarda y abre otra, Insertar agrega una fila debajo de la activa y Esc la descarta. Solo la actividad es obligatoria. | En la fila nueva, Enter o Tab pasan a la celda siguiente, Enter en «% avance» la guarda y abre otra, Insertar agrega una tarea y Esc descarta. Solo la actividad es obligatoria. | sí |
| Este proyecto tiene hitos o % de avance capturados a mano. Al agregar la primera tarea, los hitos y el avance pasarán a calcularse del cronograma. Lo capturado se conserva como «Referencia (capturado a mano)» y deja de contar. | Al agregar la primera tarea, los hitos y el avance se calcularán del cronograma. Lo capturado a mano queda como referencia y deja de contar. | sí |
| ¿Quitar la tarea | Eliminar tarea |  |
| Quitar tarea | Elija una tarea |  |
| · El cambio queda en el borrador hasta que guardes el cronograma. | . El cambio queda en el borrador hasta que guarde el cronograma. |  |
| Es hito | Hito |  |
| Depende de ella | — |  |
| : su «Depende de» queda vacío. | : su «Dependencia» queda vacía. |  |
| — | , subtarea de |  |
| — | , al final |  |
| — | Último nivel |  |
| — | está en el décimo nivel, el último que admite la app. Agregue la subtarea en un nivel superior. |  |
| — | Tarea eliminada |  |
| — | Deshacer |  |
| — | Agregar subtarea |  |
| — | ¿A qué tarea desea agregar la subtarea? |  |
| — | ¿Está seguro de que desea eliminar la tarea? |  |
| — | También se eliminará su subtarea. |  |
| — | También se eliminarán sus |  |

## modules/pmo/ui/schedule/task-form.ts

| Antes | Después | I |
|---|---|---|
| escribe un número, por ejemplo 12 o 31,5. | escriba un número, por ejemplo 12 o 31,5. |  |

## modules/pmo/ui/transfer/CloseView.tsx

| Antes | Después | I |
|---|---|---|
| Sin lecciones todavía. Agrega la primera: qué aprendió el equipo y quién la mantiene. | Sin lecciones todavía. Agregue la primera: qué aprendió el equipo y quién la mantiene. | sí |

## modules/pmo/ui/transfer/DeliveryView.tsx

| Antes | Después | I |
|---|---|---|
| Define la modalidad para agregar fases. Con Definitiva solo existe «Proyecto completo». | Defina la modalidad para agregar fases. Con Definitiva solo existe «Proyecto completo». | sí |

## modules/pmo/ui/transfer/GroupsDialog.tsx

| Antes | Después | I |
|---|---|---|
| » tiene 1 punto. Mueve ese punto a otro grupo o quítalo, y luego quita el grupo. | » tiene 1 punto. Mueva ese punto a otro grupo o quítelo, y luego quite el grupo. | sí |
| puntos. Mueve esos puntos a otro grupo o quítalos, y luego quita el grupo. | puntos. Mueva esos puntos a otro grupo o quítelos, y luego quite el grupo. | sí |
| El nombre del grupo no puede quedar vacío. | — |  |
| — | Escriba un nombre para el grupo. |  |

## modules/pmo/ui/transfer/PackageView.tsx

| Antes | Después | I |
|---|---|---|
| Filtros del paquete | Filtros de la verificación |  |
| Su número ( | — |  |
| — | Los puntos siguientes cambian de número: un Excel o un acta anteriores no coincidirán. |  |

## modules/pmo/ui/transfer/PhaseDialog.tsx

| Antes | Después | I |
|---|---|---|
| . Si la quitas, | . Si la quita, | sí |

## modules/pmo/ui/transfer/PointDialog.tsx

| Antes | Después | I |
|---|---|---|
| Escribe el punto de verificación. | Escriba el punto de verificación. |  |
| Siguiente libre. Un ID quitado no se reutiliza. | — |  |
| — | Se asigna al agregar |  |

## modules/pmo/ui/transfer/PunchDialog.tsx

| Antes | Después | I |
|---|---|---|
| Escribe la descripción del pendiente. | Escriba la descripción del pendiente. |  |

## modules/pmo/ui/transfer/transfer-state.ts

| Antes | Después | I |
|---|---|---|
| No se pudo abrir la transferencia. Vuelve a intentarlo. | No se pudo abrir la transferencia. Vuelva a intentarlo. |  |

## renderer/screens/FirstRun.tsx

| Antes | Después | I |
|---|---|---|
| Antes del primer proyecto, indica la carpeta del equipo. Se hace una sola vez. | Antes del primer proyecto, indique la carpeta del equipo. Se hace una sola vez. | sí |
| Elige la carpeta de SharePoint que OneDrive sincroniza en este equipo (por ejemplo «PMO TI Energía - Documentos»). Ahí la app publica una copia de solo lectura de cada proyecto y busca los ID ya usados. Tus datos se guardan en la app, no en esa carpeta. | Elija la carpeta de SharePoint sincronizada con OneDrive, por ejemplo «PMO TI Energía - Documentos». Ahí se publican copias; sus datos quedan en la app. | sí |
| Elige la carpeta de SharePoint que OneDrive sincroniza en este equipo. Ahí la app publica una copia de solo lectura de cada proyecto y busca los ID ya usados. | Elija la carpeta de SharePoint sincronizada con OneDrive. Ahí la app publica copias de solo lectura de sus proyectos y busca los ID ya usados. | sí |
| La carpeta elegida ya no existe en este equipo. Vuelve a conectar OneDrive o elige otra. | La carpeta elegida ya no existe en este equipo. Vuelva a conectar OneDrive o elija otra. | sí |
| Aquí se publican tus proyectos y se buscan los ID ya usados. | Aquí se publican sus proyectos y se buscan los ID ya usados. | sí |
| Se ignoran para los ID; no afectan a tus proyectos. | Se ignoran para los ID; no afectan a sus proyectos. | sí |
| Tu subcarpeta | Su subcarpeta |  |
| Al reconstruir la base no se pudo saber en qué subcarpeta publicabas. Elígela, o publica en la raíz, antes de seguir: hasta entonces tus proyectos no se publican. | Al reconstruir la base no se pudo saber en qué subcarpeta publicaba. Elíjala o publique en la raíz; hasta entonces sus proyectos no se publican. | sí |
| Opcional. Si el equipo ordena las copias por persona, elige una subcarpeta tuya dentro de la del equipo. Si no, se publican en la raíz. | Opcional: si el equipo ordena las copias por persona, elija su subcarpeta. Si no, se publican en la raíz. | sí |
| Aquí aparecerán tus proyectos. ¿Tenías proyectos en otro equipo? Cuando la carpeta esté lista, podrás recuperarlos. | Aquí aparecerán sus proyectos. Si tenía proyectos en otro equipo, podrá recuperarlos cuando la carpeta esté lista. | sí |
| Escribe el nombre de la subcarpeta, por ejemplo tu usuario. Se crea dentro de la carpeta del equipo. | Escriba el nombre de la subcarpeta, por ejemplo su usuario. Se crea dentro de la carpeta del equipo. | sí |

## shared/db/backup.ts

| Antes | Después | I |
|---|---|---|
| No se pudo guardar la copia de seguridad que se hace antes de actualizar la base de datos, así que no se actualizó nada. | — |  |
| Tus datos no cambiaron. Vuelve a intentarlo; si sigue fallando, avisa a TI. | Vuelva a intentarlo; si sigue fallando, avise a TI. |  |
| — | Sus datos no cambiaron: no se pudo hacer la copia de seguridad previa a la actualización. |  |

## shared/db/migrations.ts

| Antes | Después | I |
|---|---|---|
| ). Actualiza la app. | ). Actualice la app. |  |

## shared/ipc/subfolder.ts

| Antes | Después | I |
|---|---|---|
| El nombre no puede pasar de | — |  |
| El nombre no puede empezar ni terminar con espacio, ni terminar con punto. | — |  |
| El nombre no puede empezar con «..». | Escriba un nombre que no empiece con «..». |  |
| Ese nombre está reservado por Windows. Elige otro. | Ese nombre está reservado por Windows. Elija otro. |  |
| — | Use un nombre de |  |
| — | caracteres como máximo. |  |
| — | Escriba un nombre sin espacios al inicio o al final y sin punto al final. |  |

## shared/team-folder/read.ts

| Antes | Después | I |
|---|---|---|
| . Actualiza la app. | . Actualice la app. |  |
