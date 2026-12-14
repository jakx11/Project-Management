# Progreso — pmo-v1-2-cambios

Spec: [specs/pmo-v1-2-cambios.md](../specs/pmo-v1-2-cambios.md) · Plan y tareas: [plans/pmo-v1-2-cambios.md](../plans/pmo-v1-2-cambios.md) · Análisis: [analysis/pmo-v1-2-cambios.md](../analysis/pmo-v1-2-cambios.md)

Modo: autopiloto (el responsable dio el sí por adelantado el 2026-12-14). Rama `claude/cambios-v1-2-e5c436`. Implementación en bloques A–F, un commit por bloque.

## Decisiones confirmadas por el usuario

- **2026-12-14 — Versión objetivo = 1.2.0.** Confirmada por el usuario (la lista decía «v1.2.0», la sesión «1.1»). No es suposición.

## Decision queue

Cada duda se resolvió como suposición, con su base; el responsable puede corregirla.

| ID | Suposición tomada | Base | review-after |
|---|---|---|---|
| S2 | La carga usa el logo original (`pulse-logo-original.jpg`) empaquetado en la app + animación CSS naranja; sin recursos de internet. | Principio 17 y encargo. | merge a main |
| S3 | «Cambiar carpeta» reutiliza el selector actual (`#/carpeta`); no se mueven las copias ya publicadas a la carpeta nueva, solo se publican las pendientes (una persona que quiera todo allí usa «Recuperar»/guarda de nuevo). | Mínimo cambio; mover copias entre carpetas de otros equipos es riesgoso. | merge a main |
| S4 | Eliminar borra también la copia publicada **propia** (no las de otras personas). «Guardar en Excel» exporta y deja el aviso 2 abierto: no elimina sola. | «No podrá recuperar el proyecto» y la copia es parte del proyecto (4b). | release |
| S5 | La papelera vive en una columna final de la fila de «Mis proyectos» (a la derecha del nombre/fila). | Texto «a la derecha del texto». | merge a main |
| S6 | «Plantas Nuevas = Sí» solo muestra el error y bloquea «Crear proyecto»; no guarda nada. | Módulo llega en v2.0. | v2.0 |
| S7 | Modo sin cronograma: se guarda como `scheduleMode` (`con`/`sin`) con migración aditiva v5; se agregan Inicio real y Fin real al proyecto; los hitos manuales dejan de ser «de referencia» y se editan. Un proyecto existente queda en «con». | «Agregar campos si no existen»; 8a exige migración probada. | release |
| S8 | Ayudas flotantes: texto visible al pasar el mouse y al enfocar con teclado (WCAG 1.4.13: descartable con Esc, persistente al pasar el puntero). | Principio 19. | merge a main |
| S9 | Botón principal tras el último PC aprobado: «Ir a Transferencia y cierre» hasta que el proyecto esté cerrado. Los PC que no aplican se saltan (ya lo hace `nextControlPoint`). | Siguiente paso lógico del ciclo de vida. | merge a main |
| S10 | «Solo texto» = campos de nombres de persona (dueño, patrocinador, gerente, socio, responsables, aprobadores): letras, espacios, `.`, `-`, `'`, `,`. Descripciones, ubicación, tipos y comentarios quedan libres porque llevan cifras legítimas (p. ej. «Planta 2»). | Evita bloquear texto real. | merge a main |
| S11 | Las 4 macro del cronograma van en las fases PULSE 2, 3, 4 y 6, con IDs `M-1`…`M-4`, sin fechas; solo en proyectos **nuevos** con cronograma. | Fases del ciclo ↔ nombres de la lista. | merge a main |
| S12 | Encabezados fijos en las tablas largas con columnas que importan (Mis proyectos, tareas del cronograma, Portafolio, RAID, hitos, pruebas, transferencia). | «Tablas cuyos nombres de columna importan». | merge a main |
| S13 | Se quitan solo los avisos informativos de parámetros por defecto; se conservan «archivo no válido» y «cambió de nivel». | Esos piden una acción. | merge a main |
| S14 | Para release en GitHub solo queda el instalador 1.2.0; retirar la release v1.0.0 es destructivo y se pregunta aparte. | Instrucción del encargo. | release |

## Bloques

### Bloque B (T506-T508): eliminar proyecto y «Plantas Nuevas»

- T506 (CA-03, tier 2: toca `src/main` y `src/preload`): operación IPC `projects.delete(id)` (34 operaciones; entra en `DATA_CHANGING_OPERATIONS`). `ProjectRepository.remove` (hijos y borradores en una transacción), `ProjectService.delete` (NotFound si no existe; retira la copia publicada propia con `publisher.unpublish`, que nunca borra copias de otros autores; sin carpeta del equipo o con la copia bloqueada borra igual la base local y no falla).
- T507 (CA-03): columna final con papelera en «Mis proyectos» y `DeleteProjectDialogs.tsx` (dos confirmaciones; «Guardar en Excel» no elimina; foco inicial en «No»/«Cancelar»).
- T508 (CA-17): `NewPlantsToggle` (role="switch", No por defecto) en «Nuevo proyecto»; con «Sí» muestra «Módulo disponible hasta v2.0» y deshabilita «Crear proyecto». Subcomponente aparte para moverlo en el bloque C.
- Gates: prettier, eslint (--max-warnings 0), `tsc --noEmit` y vitest de main, preload, shared, renderer y pmo/main y pmo/ui, en verde. Pendiente: aprobación humana de T506 (REVIEW.md).

### Bloque C (T509-T511): «Nuevo proyecto» completo y modo sin cronograma

- T509 (S7, tier 2: migración + esquema + copia publicada; toca `src/main` por la prueba de respaldo y el esquema en `src/modules/pmo/main`): migración **v5 aditiva** con tres columnas nuevas en `project` (`schedule_mode` NOT NULL DEFAULT 'con' con CHECK, `actual_start_date`, `actual_end_date`); todo proyecto existente queda «con» y sin fechas reales. Modelo: `GeneralData` suma `scheduleMode`, `actualStartDate`, `actualEndDate` (y `DEFAULT_SCHEDULE_FIELDS`). Copia publicada: el esquema de `general` los lee opcionales con defecto (se siguen leyendo las v1, v2 y v3); al escribir, **solo se incluyen si valen algo distinto del defecto**, así la copia de un proyecto «con» sin fechas reales queda byte a byte como antes (CT-18) y las apps anteriores la siguen leyendo. La recuperación (4b) restaura modo y fechas. Respaldo: `BACKUP_BEFORE_VERSION` pasa a 5 (una base v2, v3 o v4 se copia entera como `pulse.antes-v5-…` antes de migrar). Fixture nuevo `fixtures/base-v4/pulse.db` (excepción en `.gitignore`) con su prueba de lectura/migración. Validación: Inicio real/Fin real son fechas; fin real no anterior al inicio real. Servicio: `MILESTONES_READ_ONLY` solo rige en modo «con»; en «sin» los hitos se guardan.
- T510 (CA-04): `GeneralFields.tsx` es el formulario compartido (Proyecto / Personas / Fechas y presupuesto / Seguimiento) que usan «Datos generales» y la hoja «Nuevo proyecto»; esta usa `formToGeneral`/`GENERAL_FIELDS`. Solo el nombre es obligatorio; estado «Activo» por defecto (como antes). El diálogo ya se desplaza por dentro (`.dialog` con `max-height` y `overflow: auto`). `newGeneral` se eliminó (nadie más lo importaba).
- T511 (CA-12): radiogrupo «Cronograma del proyecto» (Con / Sin cronograma) en «Nuevo proyecto». En modo «sin»: pestaña Cronograma con aviso y «Activar cronograma» (cambia a «con» sin perder datos; `NoScheduleNotice.tsx`); Datos generales muestra Inicio real y Fin real (en «con» no); pestaña Hitos con captura a mano (`MilestonesForm.tsx`, el editor de antes del cronograma, más «Quitar» con confirmación). KPIs y salud no cambian: sin tareas, los vigentes son los hitos a mano.
- Suposiciones nuevas: (1) la copia omite las claves nuevas cuando valen el defecto (compatibilidad con apps 1.1 y CT-18); un proyecto «sin» o con fechas reales sí las escribe y una app 1.1 lo rechazaría como archivo no válido hasta que se actualice. (2) El Excel (importación y exportación de libros de portafolio) no lleva modo ni fechas reales: un proyecto importado queda «con» y exportar/importar no conserva el modo «sin» (la copia publicada sí). (3) El % de avance en modo «sin» no se captura (sigue el valor de referencia; sin dato, la señal de presupuesto no lo usa); las fechas reales no entran todavía en la salud ni en el Portafolio. (4) El modo solo se elige al crear; la única vuelta es «Activar cronograma» (sin → con).
- Pendiente: aprobación humana de T509 (esquema + `src/main`, REVIEW.md).

### Bloque D (T512-T514): botón principal por pasos y ayudas flotantes

- T512 (CA-08, S9): `ui/next-step.ts` con la función pura `nextStep(view)`: sin clasificar → «Completar clasificación» (clasificacion); siguiente PC pendiente → «Registrar decisión de PCn» (pc; con veto Ciber/OT se conserva igual, como antes); todos los PC aplicables aprobados y proyecto no cerrado → «Ir a Transferencia y cierre» (transferencia); cerrado → ninguno. `ProjectScreen` la usa. Un proyecto cerrado sin clasificar sigue mostrando «Completar clasificación» (el orden de la tarea lo pone primero).
- T513 (CA-05, S8): componente `renderer/ui/Tip.tsx` (botón «i» enfocable, `role="tooltip"` + `aria-describedby`, aparece con mouse y foco, persiste sobre el texto flotante, Esc lo descarta; estilos `.tip*` en `pulse.css` con variables del tema). Aplicado a los 10 factores y 4 anclas con `FACTOR_GUIDE` (sin cambios).
- T514 (CA-13): `ui/benefits-help.ts` (8 textos) y prop opcional `tip` en los campos de `fields.tsx` (envuelve etiqueta y «i» en `.label-row`); usado por los 8 campos del editor de beneficios. Los textos los redactó el desarrollador a partir de la hoja «Beneficios» del formato Excel: pendiente de revisión del responsable.
- `texts.test.ts` (212 vs 216 líneas) falla por el commit `9d84e82` (T452, anterior al bloque D), que añadió 4 viñetas al apéndice del boceto sin actualizar la prueba; no es prettier ni este bloque.

### Bloque E (T515-T517): filtros de tipo, «+ Agregar» abajo e íconos de fila

- T515 (CA-14, S10): `ui/input-filters.ts` con `filterNumber(text, { negative })` (dígitos, `.` de miles, una `,` decimal; `-` solo al inicio y solo si el campo lo admite: los tres numéricos de Beneficios) y `filterName` (letras Unicode, marcas, espacios y `. - ' ,`). `NumberField` filtra siempre; `TextField` filtra con `kind="name"`. Numéricos cubiertos: presupuestos, duración y % avance, línea base/meta/real, costo real y demás de «Transferencia y cierre» (todos usan `NumberField`), pesos y rangos de `ParamsScreen` (dos inputs propios). Nombres: dueño, patrocinador, gerente, socio de TI, responsable de hitos, RAID, tareas (`OwnerField`), puntos y pendientes de transferencia, aprobó del PC, nombre de firmas y responsable de lecciones. Quedan libres (S10): descripciones, ubicación, tipo, comentarios, proveedor, contacto 24/7. Los mensajes de error de siempre siguen de respaldo (`1.2` pasa el filtro y el validador lo rechaza); cuatro pruebas que tecleaban letras ahora usan `1.2`.
- T516 (CA-15): `AddRowButton` (`ui/row-kit.tsx`, «+» decorativo, nombre accesible = el texto; `ariaDisabled`/`describedBy` para «Agregar fase»). Arriba y debajo de la última fila (el de abajo solo con filas; vacía queda uno solo): Hitos (manual), RAID, Pruebas, Beneficios, Tareas y Fechas clave del cronograma, Contratos, Pendientes, Puntos del paquete, Lecciones y Fases o módulos. `AddBar`/`EmptyList` ya usan el botón nuevo.
- T517 (CA-16): `RowActions` (lápiz «Editar <qué>» y papelera «Eliminar <qué>», ambos con `title`). Lápiz y papelera en: Hitos (la papelera abre la confirmación de «Quitar hito»), Puntos (confirmación de quitar punto), Fases (confirmación de quitar fase), Tareas (confirmación), Contratos y Pendientes (borran como ya lo hacía el botón del diálogo: quedan en el borrador). Solo lápiz donde no existía borrado en la fila: RAID, Pruebas, Beneficios, Fechas clave (su «Quitar» sigue dentro del diálogo). Solo papelera en Lecciones (se editan en su sitio). Firmas son 6 fijas: sin acciones. Reemplazan al «Editar» de Puntos y al «Quitar» de Hitos y Lecciones; «Mis proyectos» conserva su papelera.
- Inventario (grep «Agregar|Añadir|Nuevo|Editar|Quitar|Eliminar»): fuera de alcance a propósito: «Nuevo proyecto» (acción de pantalla), «Agregar grupo» (campo + botón dentro del diálogo de grupos), «Editar datos» del resumen (no es fila).
- Suposiciones: (1) una columna final «Acciones» (texto solo para lectores) en cada tabla editable; (2) en Hitos/RAID/Pruebas/Beneficios, que ya tenían «Agregar» abajo, se añadió también el de arriba en el encabezado del panel; (3) la papelera de Contratos y Pendientes no pide confirmación porque el botón «Quitar» del diálogo tampoco la pedía.
