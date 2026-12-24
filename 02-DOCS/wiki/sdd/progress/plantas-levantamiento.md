# Progreso — plantas-levantamiento

Spec: [specs/plantas-levantamiento.md](../specs/plantas-levantamiento.md) · Plan y tareas: [plans/plantas-levantamiento.md](../plans/plantas-levantamiento.md) · Análisis: [analysis/plantas-levantamiento.md](../analysis/plantas-levantamiento.md)

Modo: autopiloto (sí adelantado del responsable, 2026-12-23). Rama `claude/plantas-nuevas-lev-f73a88`. Versión objetivo 2.0.0.

## Decision queue

- [review-after] S1 — RAID se conserva; Hitos, Pruebas y Beneficios se ocultan en plantas, spec, T606
- [review-after] S2 — La planta nace con cronograma y sin las 4 macro, spec, T602
- [review-after] S3 — «45 preguntas» = las respondibles (48 filas menos G1–G3), spec, T601
- [review-after] S4 — La fase PULSE se deriva del paso actual, spec CA-21, T602
- [review-after] S5 — La compuerta pendiente avisa pero no bloquea, spec, T608
- [review-after] S6 — La transferencia solo se prellena antes del primer guardado, spec, T614
- [review-after] S7 — Filas y textos de requerimientos editables como en el dashboard actual, spec, T610
- [review-after] S8 — La plantilla oficial en blanco queda en el repositorio público, spec, T613
- [review-after] S9 — Sin «Importar desde Excel» en una planta, spec, T606
- [review-after] S10 — Las firmas de aprobación son registro, no flujo, spec, T612
- [review-after] S11 — Boceto aprobado por el agente; falta revisión visual del responsable, progreso, boceto
- [review-after] S12 — El documento del Levantamiento (guardado y borrador) tiene tope de 1 MiB, plan, T601/T604
- [review-after] S13 — Si las 8 fechas oficiales no caben en las 12 Fechas clave, una oficial vacía cede su sitio a una con fecha y el resto se avisa, spec, T602
- [review-after] S14 — No se guarda un COD anterior a la fecha de inicio del proyecto, spec, T602
- [review-after] S15 — La planta se crea siempre en modo «con cronograma», spec, T602
- [review-after] S16 — La sincronía de requerimientos con el cuestionario la aplica la pantalla (`applyAutoRequirements`), no el servicio, plan, T609/T610
- [review-after] S17 — Las fechas clave con fecha cuentan como hitos (vencida y sin compuertas listas: «Atención») en ficha, lista y Tablero, spec CA-22, T603

- [review-after] S18 — «Proyecto» guarda primero los datos generales y luego el documento; si lo segundo falla, lo general queda guardado y el resto sigue como borrador, spec CA-05, T607
- [review-after] S19 — «Exportar a Excel» de una planta sigue sacando el libro PMO hasta que T613 lo cambie por el del Levantamiento, spec CA-18, T606
- [review-after] S20 — «Editar datos» se muestra como última pestaña de la planta, spec CA-03, T606
- [review-after] S21 — En el Cuestionario cada pregunta de lista tiene además «Detalle»; E3 son dos fechas (respuesta = PMU, detalle = RTU), spec CA-07, T608
- [review-after] S22 — Por una planta ilegible la ficha propia sigue la conducta del núcleo al abrir; el Tablero la marca «Planta nueva» con «Levantamiento ilegible», spec CA-16, T609
- [review-after] S23 — Quitar una fila no pide confirmación: queda en el borrador y «Descartar cambios» la recupera hasta que se guarda, spec CA-10 a CA-13, T610
- [review-after] S24 — Una fila nueva recibe un ID libre editable (REQ-001, EQ-01, S-01), spec CA-10, T610
- [review-after] S25 — Las listas anchas (requerimientos, equipos, personal, tickets) se editan con el lápiz bajo la fila; las cortas, en la propia fila y sin lápiz, spec CA-10 a CA-13, T610
- [review-after] S26 — Al pasar el encargado de un ticket a no externo, el proveedor se borra para no guardar un dato que no se ve, spec CA-12, T611
- [review-after] S27 — «Proyecto / PID» del libro exportado es «nombre del proyecto · PID»; la columna A de «Supuestos» lleva el ID editado en la app, spec CA-18, T613
- [review-after] S28 — Las hojas protegidas permiten ajustar anchos y altos, como la plantilla (el dashboard de referencia lo bloqueaba), spec CA-18, T613
- [review-after] S29 — El diálogo de eliminar un proyecto sigue exportando el libro PMO, que no lleva el Levantamiento; «Exportar a Excel» de la ficha sí lo lleva, spec CA-18, T613
- [review-after] S30 — Con entrega parcial la transferencia sin guardar nace con una fase «Sección n» por sección (hasta 30; con más, «Proyecto completo»), spec CA-23, T614
- [review-after] S31 — Un libro con las hojas Proyecto, Fechas, Cuestionario y Checklist y sin «Proyectos» se toma por Levantamiento, spec CA-19, T614

## Bloques

### Bloque A (T601–T604) — terminado

- Dominio en `src/modules/energy-plants/domain/`; el núcleo lo usa solo por `PlantPort` (`src/shared/plant/types.ts`), que `src/main/api.ts` inyecta.
- Base v6 (tabla `plant`, respaldo `antes-v6`), repositorio, servicio con sincronización al proyecto, copia publicada v4 (solo plantas), recuperación, cálculo y Tablero.
- IPC: `projects.create(id, general, plant?)` y `projects.update(id, 'plant', documento)`.
- Pendiente para otros bloques: pantallas de la planta, siguiente compuerta en el Tablero y exportar a Excel.
- Antes de fusionar: `REVIEW.md` pide revisión humana de `src/main`, `src/preload` y `src/shared/schema` (análisis M-3).

### Bloque B (T605–T609) — terminado

- Compartido movido a `src/renderer/ui/`: campos, filtros de entrada, filas, borrador (`useDraft`), formato y errores de formulario.
- Crear planta, lista, ficha (pestañas, botón a la siguiente compuerta, KPIs, Resumen), Levantamiento (Proyecto, Fechas, Cuestionario, Checklist) y Tablero con ficha de solo lectura.
- Composición en `src/renderer/plant-screens.tsx` por los huecos de `src/modules/pmo/ui/plant-slots.ts`.
- Una sub-pantalla nueva del Levantamiento es un componente con `SubProps` (`editor`, `arg`, `today`) y una línea en `SUBS` de `src/modules/energy-plants/ui/Levantamiento.tsx`; las filas se editan con `editor.edit` y comparten borrador y «Guardar».
- Controles: prettier (`src`, `e2e`), eslint sin avisos, tsc y vitest 3430 pasan, 7 omitidas. Vistazo a la app real en tema oscuro y 1280 px. No se ejecutaron: recorridos e2e del proyecto, tema claro, anchos de tableta y teléfono, `npm audit` (sin dependencias nuevas).
- `prettier --check .` marca 8 JSON de `fixtures/` que este bloque no tocó.
- Pendiente: cierre (T616) con verificación y revisión del conjunto; fechas «del Levantamiento» en el cronograma y transferencia prellenada (T614).

### Bloque C (T610–T612) — terminado

- Siete sub-pantallas nuevas: Requerimientos, Equipos, Personal y equipos, Tickets técnicos, Supuestos, Aprobaciones y Cambios.
- La pieza común es `src/modules/energy-plants/ui/row-list.tsx` (tabla, «Agregar» arriba y abajo, tope explicado, lápiz y papelera, fila que se abre sola si se rechaza un dato).
- El Resumen (CA-09) ya mostraba las cifras de estas secciones; se añadió la prueba.
- Controles: prettier (`src`, `e2e`), eslint sin avisos, tsc y vitest pasan. No se ejecutó la app ni hubo capturas: falta mirar estas pantallas en los dos temas.

### Bloque D (T613–T614) — terminado

- Exportación en `src/modules/energy-plants/export/` (`plant-xlsx.ts` llena la plantilla; `excel-fixes.ts` son los rodeos a exceljs). La plantilla va dentro del paquete de main con el sufijo `?base64` (`vite.base64.ts`), sin reglas de empaquetado. IPC `plant.exportExcel(id)`; `_meta` compartido en `src/shared/xlsx/meta.ts`.
- Transferencia prellenada: semilla neutra (`src/modules/pmo/transfer/seed.ts`) que arma `src/renderer/plant-screens.tsx`; solo mientras no hay una guardada. Fechas «del Levantamiento» en Fechas clave. Un Levantamiento en la carpeta del equipo se lista con su motivo.
- Controles: prettier, eslint sin avisos, tsc y vitest 3469 pasan, 7 omitidas. Un libro de muestra con datos inventados abrió con openpyxl y con Microsoft Excel (solo lectura, sin aviso de daño; fórmulas calculadas). No se ejecutaron: la app empaquetada ni `npm run make`, los recorridos e2e, capturas. Antes de fusionar, `src/main`, `src/preload` y `src/shared` piden revisión humana.
- Esto cierra S19.

### Revisión, ronda 1

Panel de tres revisores. Todos los hallazgos se cerraron con prueba primero.

Defectos:

1. Borrador de «Editar datos» borrado al guardar desde «Proyecto»: `plant-state.ts` lo lee antes y lo repone con solo los datos que cambiaron.
2. Fin planificado anterior al inicio: el servicio rechaza en la fecha de inicio; `plant-sync.ts` nunca escribe un fin anterior al inicio y la ficha avisa. Si inicio y COD cambian juntos, la pantalla guarda primero el que no choca.
3. CA-10, «Por confirmar» a mano: nuevo campo opcional `manual` en el requerimiento.
4. Recuperar con Levantamiento ilegible: al reemplazar se conserva el local; como nuevo, planta con documento vacío; el aviso se mantiene.
5. Borrar el COD: se borra el fin planificado solo si era igual al COD anterior.
6. Seguridad: expresión lineal para los nombres de hoja, con prueba de entrada hostil y tope de tiempo.

Huecos de prueba: a (columnas del Excel), b (celdas amarillas), c (dos pasos), d (fila que cede su sitio), e (CA-09 y KPI de vencidas), f (publicador), g (fechas del Checklist), h (modalidad «Definitiva»), i (COD igual al inicio). Ninguno destapó un defecto nuevo. En b, la plantilla ya trae esas celdas desbloqueadas: quitar el desbloqueo en `excel-fixes.ts` no cambia el libro; la prueba fija el resultado.

Controles: prettier (`src`, `e2e`), eslint sin avisos, tsc y vitest 3505 pasan, 7 omitidas. No se ejecutaron: recorridos e2e, la app real, `npm run build`, `npm audit` (sin dependencias nuevas).

Suposiciones:

- [review-after] S32 — Un requerimiento guardado antes de este cambio no tiene `manual`: su «Por confirmar» sigue siendo automático.
- [review-after] S33 — «El fin venía del COD» significa que es igual al COD anterior, aunque la persona haya escrito la misma fecha a mano.
- [review-after] S34 — Si el inicio llega posterior al COD por una importación, el fin planificado queda como estaba (si es válido) o vacío.

### Cierre 2.0.0 (T615)

- **e2e:** la primera corrida no compilaba (faltaba `base64Asset` en `e2e/build.ts`) y luego fallaban 7 recorridos por expectativas viejas (esquema v4, 33 operaciones, diálogo de «Agregar tarea», tareas macro, hitos con cronograma, globales de zod). Corregidos los recorridos; corrida final: 15 archivos, 51 de 51 pasan; arranque ≤ 2,3 s.
- **App real** (perfil temporal, datos inventados): planta creada por la interfaz, las 11 pestañas, ficha, cronograma, RAID, transferencia, «Editar datos», lista y Tablero, en oscuro y claro, a 1280 y 420 px, sin errores de consola; exportación a Excel con 15 hojas. La app empaquetada arranca y muestra `v2.0.0` abajo a la izquierda.
- **Correcciones:** un Levantamiento sin llenar borraba las fechas clave y la fase recuperadas; «Editar datos» se rechazaba siempre con un inicio ya posterior al COD; la marca «del Levantamiento» salía cortada en Fechas clave.
- **Instalador:** `entrega/PULSE PMO 2.0.0/PULSE PMO-2.0.0 Setup.exe`, 156 974 592 bytes, SHA-256 `6c6803c2f469c5cec63a8dfcdc453942dc57bb4942c0f953470999f6512d2c99`, sin firmar. Junto a él, «Guía de instalación y uso.html».
- **Pendiente:** no se ejecutó el `Setup.exe` (instalar o actualizar sobre 1.2.1 sin probar); sin `npm audit` ni los `.shots.ts`; antes de fusionar, `src/main`, `src/preload` y `src/shared` piden revisión humana.
  - En «Aprobaciones» la casilla «Firmado» se ve doble (casilla y «☐»).
  - En Fechas clave la tabla se desplaza a lo ancho a 1280 px y «Estado» queda cortado a la vista.
  - Una fecha clave recuperada que el Levantamiento no tiene no se puede borrar sin escribirla allí y luego vaciarla.
