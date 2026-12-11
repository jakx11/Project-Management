---
type: review
timestamp: 2026-12-10
branch: spec-pmo-proyecto
commit: cccfdc2b232afbfe531c74134632676c99fd2364
base: main (d207e3f)
specs: [pmo-proyecto, pmo-importacion, pmo-portafolio, pmo-cronograma]
tier: 2
---

# Revisión de cierre de la rama `spec-pmo-proyecto`

**15 hallazgos: 0 bloqueantes, 6 a corregir, 3 menores (tope de REVIEW.md) y 6 preguntas** (dos de ellas para el responsable). Además: 6 menores descartados por el tope, y pendientes heredados de los registros de avance.

**Veredicto: APROBADO CON OBSERVACIONES.** Ningún hallazgo bloquea la unión a `main`. Antes de unir se recomienda corregir los 6 «a corregir», que son pequeños, responder las 2 preguntas del responsable y hacer la prueba manual T124.

## Alcance y método

- Rango: `main...cccfdc2`, 100 commits, unos 1 062 archivos (unas 82 000 líneas en `src/` y `e2e/`).
- Riesgo: nivel 2, porque toca migraciones, el proceso principal y la base de datos. Por eso hubo panel completo.
- Seis revisores en paralelo, cada uno sin contexto previo y con cuatro entradas (contrato, spec, commit exacto, comandos). Cuatro eran de corrección, uno por spec; uno de seguridad y privacidad sobre toda la rama; y uno de pruebas como evidencia, también sobre toda la rama.
- Cada hallazgo «a corregir» pasó por un verificador que partía de que el hallazgo era falso. Fueron 10 verificaciones: 6 confirmados, 2 sin demostrar (pasan a pregunta) y 1 refutado en parte.
- Recuento: 30 hallazgos reportados → 30 únicos → 6 confirmados como «a corregir».
- Informes completos de cada lente (fuera del repo, en el scratchpad de la sesión): `cierre-proyecto.md`, `cierre-importacion.md`, `cierre-portafolio.md`, `cierre-cronograma.md`, `cierre-seguridad.md`, `cierre-pruebas.md`.

## Puertas comprobadas en esta revisión

| Puerta | Resultado |
|---|---|
| `npx vitest run` completo | **1 fallo**, 2 615 pasan, 2 omitidas (generadores de fixtures). El fallo es la prueba intermitente C3: falla de la prueba, no de la app |
| `npx tsc --noEmit -p .` | limpio |
| `npm audit --omit=dev` | 1 alta (`unzipper`), aceptada por el responsable. El revisor de seguridad **verificó** la premisa: solo la usa el lector por flujo de exceljs, que la app no usa. Toda lectura es `xlsx.load(Buffer)` |
| Por lente | importación 721/723 (2 por tiempo agotado bajo carga, solas pasan) · portafolio 396 · proyecto 666 · cronograma 1 170 · seguridad 486 |
| **No corrido aquí** | `npm run e2e` (el último registro dice 45/45, commit `5653817`), `eslint`, cobertura global, `npm run make` |

## A corregir (confirmados, no bloquean)

| # | Spec | Hallazgo | Dónde | Verificación |
|---|---|---|---|---|
| C1 | proyecto (CA-27) | Al recuperar un proyecto no se guarda `last_level`. El primer cambio de parámetros tras recuperar no muestra «El nivel pasó de X a Y». Arreglo: tomar el nivel de `computed` de la copia publicada | `src/modules/pmo/main/repository.ts:550` | CONFIRMADO por traza; sin prueba que lo cubra |
| C2 | portafolio (AC3) | En la vista vacía, los archivos ilegibles solo se cuentan: no se ve ni su nombre ni su motivo, y la pestaña Datos no existe en ese estado. Es la clase de falla 2 de REVIEW.md | `src/modules/pmo/ui/portfolio/PortfolioStates.tsx:121` | CONFIRMADO; ninguna prueba cubre `problemCount > 0` |
| C3 | cronograma (CR-24) | Prueba intermitente: afirma «Borrador sin guardar» con reloj real mientras el borrador se guarda a los 400 ms | `src/modules/pmo/ui/schedule/TaskTable.test.tsx:187` | CONFIRMADO: 4 de 10 corridas en paralelo fallan. `ScheduleTab.test.tsx` quedó REFUTADO |
| C4 | constitución 19 | Ninguna prueba automática vigila el contraste en Cronograma, Tablero ni Proyecto. axe en jsdom lo desactiva, y el único axe real está en `importacion.e2e.ts` | `src/renderer/test-utils.tsx:62` | CONFIRMADO. Los tokens se midieron una vez (DESIGN.md) y la decisión está registrada; es falta de evidencia, no incumplimiento |
| C5 | cronograma (CR-32) | Abrir y cancelar el editor de una tarea deja un borrador idéntico a lo guardado. La importación lo rechaza («Guárdalos o descártalos»), pero «Guardar» y «Descartar» están desactivados con 0 cambios. No se pierden datos | `src/modules/pmo/ui/schedule/ScheduleTab.tsx:123`, `schedule-import/service.ts:82`, `ui/fields.tsx:239` | CONFIRMADO por traza |
| C6 | cronograma (CR-22) | La duración de una tarea no tiene tope superior. Por encima de unos 9,22e18, la columna `INTEGER STRICT` la rechaza y la persona ve un error genérico sin campo. La transacción se deshace y no hay pérdida | `src/modules/pmo/schedule/validate.ts:184` | CONFIRMADO; reproducido en `node:sqlite` |

## Resultado de las correcciones (2026-12-10)

Las 6 quedaron corregidas, todavía sin commit. El responsable decidió el tope de 36 500 días, el nuevo rojo
«Crítico» oscuro y el tinte opaco de las píldoras (ver `decisions.md`, 2026-12-10).

| # | Cómo quedó | Prueba que lo demuestra |
|---|---|---|
| C1 | `restore` guarda el nivel de la copia; solo acepta Simple, Estándar o Estratégico, lo demás queda en NULL | `repository.test.ts` (los 3 niveles, inventado y null), `recovery.test.ts` |
| C2 | La vista vacía lista cada archivo ilegible con su motivo (tabla compartida `UnreadableFilesTable.tsx`, la misma de Datos) | `PortfolioScreen.test.tsx`, con y sin archivos ilegibles |
| C3 | La afirmación ya no depende del reloj | 10 de 10 corridas en paralelo pasan (antes 16 de 16 fallaban) |
| C4 | Guardia rápida de tokens en ambos temas y guardia axe en Electron (Cronograma, Tablero, Proyecto) | `src/renderer/contraste.test.ts`, `e2e/contraste.ts`; ambas comprobadas en rojo con un color malo |
| C5 | Cerrar el editor sin cambios descarta el borrador; `useDraft.discard` ya no pisa lo tecleado durante el descarte | `ScheduleTab.test.tsx` (CR-32, CR-48), `useDraft.test.tsx` |
| C6 | Tope de 36 500 días con mensaje en el campo; CR-22 actualizado | `validate.test.ts` (36 500 vale, 36 501 y 1e19 no), `validation.schedule.test.ts`, `published-copy.test.ts` |

La guardia de contraste encontró dos fallos reales, ya corregidos: «Crítico» oscuro sobre fila par (4,49:1) y las
4 píldoras de estado sobre fila elegida o con el ratón encima (4,34-4,43:1, ambos temas).

**Revisión del diff de las correcciones (nivel 2, tres refutadores):** 0 bloqueantes, 0 a corregir confirmados.
Se atendieron la carrera del descarte asíncrono (pregunta de corrección) y tres huecos de prueba (vista vacía sin
ilegibles, límite exacto de 36 500, nivel Simple). Quedan como notas: `safeFileName` no recorta rutas UNC (hoy no
llegan); el tope no exime datos guardados antes con más de 36 500 días (no hay ninguno conocido); el helper e2e
ignora los `incomplete` de axe; tres pestañas del proyecto (Clasificación, Pruebas, Beneficios) sin guardia de
navegador porque repiten estilos.

**Puertas tras las correcciones:** `tsc`, `eslint --max-warnings 0` y `prettier --check` limpios; `vitest run`
completo 2 632 pasan, 2 omitidas; e2e completas 46 de 46 en 14 archivos (Electron real).

## Pendientes resueltos tras el cierre (2026-12-11)

Decisiones del responsable en `decisions.md` (2026-12-10). Sin commit al escribir esto.

| Punto | Cómo quedó | Prueba |
|---|---|---|
| P2 | Un libro de cronograma no es lectura válida: con un libro de proyectos dañado se conserva la última lectura buena | `loader.test.ts` (dañado + cronograma, sin lectura previa, solo cronograma sano) |
| P1 | Retirada la clave `nuevo:general`; excepción anotada en la spec | `src/main/api.test.ts` |
| (d) | `findOwnSubfolder` no elige la raíz si hay algo ilegible: pide elegir subcarpeta | `recovery.test.ts` |
| (f) | Lo recuperado pasa las reglas del guardado en todas las secciones; si no, no se recupera y la copia queda intacta | `recovery.test.ts` (5 casos de generales, hito con fecha inexistente, no reemplaza lo local) |
| Solo lectura | El Tablero no escribe en la carpeta del equipo | `loader.test.ts` |
| Parámetros | Dos aserciones esperan en vez de suponer; 6 corridas en paralelo sin fallo | `ParamsScreen.test.tsx` |
| T124 | Firmada por el responsable | `progress/pmo-portafolio.md` |

Refutadas contra la spec: deshacer una importación de cronograma desde «Importar desde Excel» (un solo deshacer
para la app) y Hito vacío como «No». Confirmadas sin arreglo, a decisión del responsable: publicar puede pisar la
copia de otra persona en la misma carpeta; cambiar de subcarpeta deja una copia duplicada; `recovery.apply` oculta
los fallos al restaurar; el nivel se compara con el puntaje redondeado; un libro a más de 4 carpetas se omite sin
aviso.

Revisión de nivel 2 del diff (corrección, pruebas, seguridad): 0 bloqueantes; los 3 huecos de prueba señalados se
cerraron, cada uno comprobado contra su mutante. Puertas: `tsc`, eslint y prettier limpios; `vitest run` completo
2 647 pasan; e2e 46 de 46.

## Preguntas confirmadas, resueltas (2026-12-11)

Decisiones del responsable («todo como recomiendas») en `decisions.md`, 2026-12-11, con las decisiones de
implementación anotadas debajo.

| Punto | Cómo quedó |
|---|---|
| Publicar sobre copia ajena | No se escribe: el proyecto queda «Pendiente» y Mis proyectos muestra el choque con «Reasignar ID»; reasignar no borra la copia del colega |
| Cambiar de subcarpeta | Se vuelve a publicar en la nueva y, tras escribir bien, se retiran solo las copias propias de la anterior; lo pendiente se recuerda con su carpeta del equipo y sobrevive a cerrar la app |
| Copia vieja ilegible o sin autor | Nunca se borra; tras 5 intentos se deja de esperar y el proyecto queda «Publicado» |
| Recuperar | La pantalla separa «No se recuperaron», con el motivo en español |
| Redondeo del nivel | Se compara el puntaje redondeado a 2 decimales (anotado en la spec) |
| Libro a más de 4 carpetas | Se lista como «No se pudo leer» (solo el nivel inmediato; más hondo sigue omitido) |
| Carpeta | `diag.png` borrado; capturas del cronograma y de la fase B versionadas |

Revisión de nivel 2 en 3 rondas (tope del método): ronda 1 con panel completo (0 bloqueantes; 1 a corregir de
corrección y 3 huecos de prueba, todos cerrados con su mutante); ronda 2 sobre lo nuevo (cerró la ronda 1 y halló
que una edición tras un retiro fallido no se publicaba); ronda 3 (arreglado con prueba roja→verde y revisado). Puertas finales: `tsc`, eslint y prettier limpios; `vitest run` 2 686 pasan, 2 omitidas; e2e 46 de 46.
Queda abierto, aceptado: cambiar la carpeta del equipo no mueve copias; una entrada pendiente de otra carpeta del
equipo queda dormida hasta volver a ella.

## Menores (tope de 3)

1. **proyecto (CA-18):** `recovery.apply` se traga el error de un proyecto, y la pantalla lista todos los elegidos como recuperados (`src/modules/pmo/main/recovery.ts:96`).
2. **proyecto (CA-23):** ninguna prueba fija `health()` con presupuesto aprobado 0. El mutante `<= 0` → `< 0` sobrevive y mostraría «Ejecutado Infinity %» (`src/modules/pmo/domain/health.ts:102`).
3. **cronograma (CR-34):** `undo()` solo mira la revisión de datos. Un borrador tecleado después de importar sobrevive al deshacer y resucita las tareas importadas como borrador.

Descartados por el tope: AC5 de importación sin e2e; la spec de portafolio dice «desde 12» y el código usa `> 12` (corregir la frase); fecha de corte que no se actualiza a medianoche; `sin-red.e2e.ts` no recorre el Tablero; el porcentaje de avance redondeado a 6 decimales. También se descartó `diag.png`, pero se recoge en «Orden» porque expone el usuario de Windows.

## Preguntas

**Para el responsable (los verificadores no pudieron decidir; la spec admite dos lecturas):**

- **P1, proyecto (CA-16):** ¿«formulario a medio llenar» incluye el diálogo «Nuevo proyecto»? Hoy no guarda borrador, y la clave `nuevo:general` está reservada pero sin uso. Si la respuesta es sí, se conecta `useDraft`. Si es no, se quita la clave y se anota en `decisions.md`.
- **P2, portafolio:** ¿un libro de cronograma cuenta como «lectura válida» que desactiva «conservar lo último leído»? Hoy, con un libro de proyectos dañado más un libro de cronograma, el Tablero pasa a 0 proyectos y sobrescribe la última lectura buena (`portfolio/loader.ts:122`). El archivo dañado sí aparece como «no se pudo leer».

**Otras, sin verificar** (se reportan como preguntas; no bloquean):

- proyecto: `writeCopy` sobrescribe la copia del mismo ID sin mirar el autor; cambiar de subcarpeta no vuelve a publicar lo ya publicado (posible choque de ID consigo mismo); con pesos decimales, `Math.round` sube 3,795 a 3,80 (Estratégico).
- importación: «Importar desde Excel» ofrece deshacer una importación de cronograma; «tiene cronograma» = `tasks.length > 0`.
- portafolio: un libro a más de 4 niveles de profundidad se omite sin entrar en `problems`; ninguna prueba demuestra que abrir el Tablero no escribe en la carpeta del equipo.
- pruebas: la causa del fallo intermitente de `ParamsScreen` sigue sin demostrarse. La mejor hipótesis es una aserción de foco sin `waitFor` en `ParamsScreen.test.tsx:223`.
- cronograma: un Hito vacío se muestra como «No» en la vista previa (solo informativo).

## Lo que resistió el ataque

- **Seguridad:** `contextIsolation`, `sandbox` y CSP con `connect-src 'none'`. Los 31 canales IPC validan con zod y comprueban el origen. Ninguna ruta llega desde la pantalla. Los zip/xlsx tienen topes medidos en bytes reales, lista blanca de partes y nunca se extraen a disco. Las escrituras usan temporal + rename. No hay red, telemetría, secretos ni imports cruzados con `energy-plants`.
- **Datos:** importar sin pisar (propiedad con semilla), migración v3 aditiva con respaldo previo que nunca sobrescribe, vuelta atrás, deshacer por revisión, CR-48 (borrador tras cierre forzado), fechas en UTC.
- **Reglas:** cortes de salud 2,5/3,8, 7/15 y 12/25, fusión de ID repetidos con ·A/·B, mismo autor contado una vez, topes de lectura, Tablero solo lectura (por inspección del código).
- **Cobertura de criterios:** pmo-proyecto 33/33 CA con prueba nombrada (CA-20, CA-24 y CA-31 son manuales, ya firmados). Cronograma: CR-01 a CR-49 con prueba que falla, salvo CR-46 (solo perf) y CR-50 (solo e2e). Portafolio: AC3 parcial por C2; AC9 y AC14 parciales, como ya estaba declarado.

## Pendientes heredados (no son hallazgos nuevos)

- **T124**, prueba manual del Tablero con la carpeta real y sin internet: sin firma. Bloquea el cierre de `pmo-portafolio` según su registro.
- Faltan las entradas de `decisions.md` de T116, T117, T121 y T122 (confirmado: no existen).
- Puntos abiertos de `pmo-proyecto`, estado en HEAD:
  - (a), (b) y (c) siguen como estaban, sin pérdida de datos.
  - **(d) es más grave de lo anotado:** con la raíz mal elegida, «Reasignar ID» deja una copia fantasma.
  - (e) no se puede comprobar en el código.
  - (f) está a medias: la copia recuperada pasa zod, pero no las reglas de negocio (fechas, montos, % de 0 a 100, nombre en blanco).

## Orden de la carpeta antes de unir

- 117 capturas sin versionar en `progress/img/pmo-cronograma-pantallas/`.
- `diag.png` en la raíz expone el usuario de Windows; hay que borrarlo antes de cualquier `git add -A`.
- `progress/img/pmo-fase-b-pantallas-antes/` está sin versionar.

## No ejecutado en esta revisión

- `npm run e2e`, `eslint` y la cobertura global.
- El instalador (`npm run make`) y la firma.
- El registro `rsc review ledger panel`, que no se corrió.
