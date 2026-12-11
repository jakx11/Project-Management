---
type: progress
title: Progreso de implementación — pmo-portafolio
description: Registro append-only del bloque 9 (lectura y modelo, sin interfaz): tareas, evidencia y decisiones. Fuente de verdad para retomar.
tags: [sdd, implement, pmo, portafolio]
timestamp: 2026-12-05T23:50:00Z
topic: sdd
slug: pmo-portafolio
---

# Progreso — `pmo-portafolio`

> Append-only. Plan: [plan](../plans/pmo-portafolio.md) · Spec: [spec](../specs/pmo-portafolio.md) · Formato de lectura:
> [formato-lectura-portafolio](../../pmo/formato-lectura-portafolio.md). Decisiones con su porqué: [decisions](../decisions.md).
> Entrega: por bloques sobre la rama de trabajo, sin push; el responsable aprueba cada bloque antes de su commit.

## Bloque 9 — lectura y modelo (sin interfaz): COMPLETO, a la espera de aprobación para commit

| Tarea | Estado | Evidencia (archivo de prueba, casos) |
| --- | --- | --- |
| T126 página del formato | hecha | `02-DOCS/wiki/pmo/formato-lectura-portafolio.md`, aprobada 2026-12-05 |
| T101 constructor de libros | hecha | `test-fixtures.ts` (+ `test-fixtures.test.ts`, 6) |
| T102–T104 lector, endurecimiento, recálculo | hechas | `read-workbook.test.ts` (88), `cells.test.ts` (17), `vocab.test.ts` (12); zips hostiles y revisión adversarial H1–H3 en decisions |
| T105 modelo y adaptador JSON | hecha | `normalize.test.ts` (21) |
| T106 fusión | hecha | `merge.test.ts` (19) |
| T107 escáner | hecha | `scan.test.ts` (14) |
| T108 caché y carga única | hecha | `loader.test.ts` (36) |
| T109 `portfolio.load` de punta a punta | hecha | `src/main/api.test.ts` (114, 22 operaciones) |
| T110–T111 agregados | hechas | `aggregate.test.ts` (90) |
| T112 golden y coherencia | hecha | `golden.test.ts` (33), ver abajo |
| T113 cierre del bloque | hecha | gates y cifras, ver abajo |

Nota de honestidad: el detalle rojo/verde de T101–T111 lo escribieron sesiones anteriores y no se reconstruyó aquí; lo
que sí se volvió a ejecutar en el cierre (T113) es todo el conjunto.

### T112 — golden de reglas (2026-12-05)

- **Anexo B de `pmo-proyecto`:** los cuatro casos (1,00 Simple · 2,71 Estándar · 3,37 Estándar por puntaje y Estratégico por
  ancla OT · 4,50 Estratégico) recorren libro original **y** libro exportado → `readWorkbook` → `fromWorkbook` →
  `summarize`; puntaje y nivel iguales a los del dominio.
- **Coherencia con «Mis proyectos»:** 8 proyectos de prueba (SCADA, Simple con 7 PC aprobados y PC7 que no aplica, sin
  clasificar, veto, RAID con ancla/cerrado/sin datos, hitos vencidos y beneficios, sin fechas ni fase, Estratégico con ancla
  en 5). Cada uno pasa por `createProjectService.get` (el `projects.get` real) y por `kpiFigures` (los indicadores de la
  pantalla del proyecto), y se compara con `summarize` sobre ese mismo proyecto: salud, causa y las cuatro señales, nivel,
  avance, próximo PC (número, nombre, fecha, veto), PC aprobados, riesgos Altos vigentes, hitos vencidos, beneficios.
- **Defectos hallados (con prueba roja, corregidos en `aggregate.ts`):**
  1. `approvedCount` contaba aprobaciones de PC que no aplican (PC7 de un Simple sin beneficio en dinero): 7 en el Tablero
     contra 6 en «Mis proyectos». Ahora cuenta solo entre los PC que aplican.
  2. Con todos los PC aprobados el Tablero decía «Los siete aprobados»; «Mis proyectos» y el Excel dicen
     `ALL_APPROVED_MESSAGE` («Todos los Puntos de Control aplicables aprobados»). Ahora usa la del dominio.
- **Casos de §12 que no tenían prueba y se añadieron:** 4 (encabezado en las filas 1 y 20; la 21 no se encuentra) y 30 (el
  «Próximo Punto de Control» guardado en el libro no influye). Ya estaban cubiertos y no se duplicaron: 1–3, 5–29, 31–43 y
  45. El 44 (mutación de control) es un proceso, no una prueba; las mutaciones se probaron en T103/T106.
- **Ninguna regla fuera de `domain/`:** vigilante automático en `golden.test.ts` (cortes 2,5 y 3,8; comparaciones con 7,
  15, 12, 25), con una prueba de que puede fallar, sobre todos los `.ts` de `portfolio/` que no son pruebas; más una
  comprobación de que `aggregate.ts` importa del dominio `classify`, `health`, `riskLevel`, `nextControlPoint` y
  `benefitProgress`. Hallazgos del grep manual (ninguno es una regla duplicada): `NEXT_CONTROL_POINTS_LIMIT = 7` (tope de
  presentación de la lista, no un corte); `[1-7]` en el lector (reconoce «PCn»); `1 a 5` en `cells.ts` (valida la celda
  de calificación); `validWeights`/`validLimits` en `team-params.ts` (validan la entrada del libro, decisión T104/Q14);
  `'Saludable'` como estado por omisión del hito, igual que en `compute.ts`.

### T113 — cierre del bloque 9 (2026-12-05)

- `npx prettier --check src e2e` limpio · `npx eslint src e2e --max-warnings 0` sin salida · `npx tsc --noEmit -p .` sin salida.
- `npx vitest run --coverage`: **57 archivos, 1257 pruebas, todas verdes**. Cobertura de líneas global 98,2 %.
- Cobertura de `src/modules/pmo/portfolio/` (líneas): conjunto 99,5 % · `aggregate.ts` 100 · `cells.ts` 100 · `loader.ts` 100 ·
  `merge.ts` 98,66 · `normalize.ts` 100 · `read-workbook.ts` 99,76 · `scan.ts` 98,24 · `team-params.ts` 93,75 ·
  `test-fixtures.ts` 99,08 (`model.ts` y `aggregate-types.ts` son solo tipos).
- **AC13, 200 proyectos** (`perf.perf.ts` (se corre con `npm run perf`, aparte de `npm test`: mide reloj y en paralelo da falsos rojos): carpeta temporal real con 4 libros originales de 20 proyectos, 60 libros
  exportados de 1 y 60 copias JSON (124 archivos, 200 proyectos, sin problemas). Tres corridas: carga fría + los diez
  agregados = 937, 827 y 1275 ms; carga con caché + agregados = 100, 91 y 99 ms, sin releer ningún archivo. El umbral de la
  prueba es el del criterio (5 000 ms), no uno flojo; el margen real es de unas 4 veces. La caché exige además ser al menos
  4 veces más rápida (real: unas 9 veces).
- `npm run e2e` (Electron real): 9 archivos, 27 pruebas verdes en 137 s; arranque 2222 ms (límite 5000). Ninguna e2e toca aún
  `portfolio.load` con carpeta real.

## Decisiones del tramo C

Quedan en [decisions](../decisions.md), entrada «Bloque 9 tramo C (T106 a T113)».

## Cola de decisiones

- **review-after** (T112) — «Mis proyectos» no muestra el total de PC que aplican junto a los aprobados en el Tablero:
  `NextControlPointView` solo lleva `approvedCount`. Si T116 o T117 quieren «6 de 6», hay que añadir `applicableCount`.
  No bloquea.
- **review-after** (T113) — `perf.perf.ts` (se corre con `npm run perf`) mide `loadPortfolio` (lo que hace `portfolio.load` en el proceso principal), no el
  viaje IPC. El IPC solo serializa el resultado; no se midió su coste con 200 proyectos. No bloquea.

## T114 — boceto del Tablero (2026-12-06)

Boceto visual para aprobar **antes** de construir (plan T114; spec _What result they get_). Es un HTML autónomo, sin internet ni
librerías, con los tokens reales de `src/renderer/pulse.css` (copiados tal cual, tema oscuro y claro con interruptor), las
fuentes de la app y el logo de CMI incrustados. Los datos son de ejemplo (12 proyectos ficticios de TI de energía: 3 críticos,
4 en atención, 4 saludables, 1 cerrado, 1 sin clasificar, 1 sin fechas y el ID P-031 repetido como ·A y ·B).

- **Boceto:** [pmo-portafolio-boceto.html](pmo-portafolio-boceto.html). Ábrelo en el navegador; arriba lleva un recuadro
  «Solo boceto» con los estados (con datos, se conserva la última lectura, cargando, carpeta sin proyectos, sin carpeta, carpeta
  no disponible). Los filtros, el orden de la tabla, los chips de la matriz de riesgos y el tema funcionan; la fecha de corte
  solo cambia los rótulos. «Imprimir o guardar como PDF» llama a la impresión del navegador con la maquetación A4 horizontal.
- **Capturas** (1360 px de ancho, en `img/pmo-portafolio-boceto/`): [01 Portafolio oscuro](img/pmo-portafolio-boceto/01-portafolio-oscuro.png) ·
  [02 Portafolio claro](img/pmo-portafolio-boceto/02-portafolio-claro.png) · [03 Proyecto](img/pmo-portafolio-boceto/03-proyecto.png) ·
  [04 Riesgos](img/pmo-portafolio-boceto/04-riesgos.png) · [05 Hitos y beneficios](img/pmo-portafolio-boceto/05-hitos-beneficios.png) ·
  [06 Datos](img/pmo-portafolio-boceto/06-datos.png) · [07 Carpeta sin proyectos](img/pmo-portafolio-boceto/07-estado-vacio.png) ·
  [08 Sin carpeta](img/pmo-portafolio-boceto/08-estado-sin-carpeta.png) · [09 No disponible](img/pmo-portafolio-boceto/09-estado-error.png) ·
  [10 Impresión horizontal (Portafolio)](img/pmo-portafolio-boceto/10-impresion-horizontal.png). Extras: 11 cargando (claro), 12 se conserva la
  última lectura, 13 a 16 impresión de Proyecto, Riesgos, Hitos y Datos.
- **Impresión:** `@page { size: A4 landscape }`; en papel desaparecen barra lateral, pestañas, filtros, botones y el recuadro de
  boceto, el tema es siempre claro y un encabezado propio lleva logo, pestaña, fecha de corte, filtros activos y lectura.
  Páginas A4 medidas con el PDF de Chromium: Portafolio 4, Proyecto 2, Riesgos 2, Hitos y beneficios 4, Datos 2.

### Decisiones de diseño que el responsable debe confirmar

1. **Orden en Portafolio.** Avisos, seis indicadores, tabla, luego «lo que hay que atender» (próximos PC y riesgos Altos) y al
   final los análisis (dispersión y ciclo de vida). _Recomiendo_ este orden, no el del original (que pone dispersión y ciclo antes).
2. **Titular y acciones visibles en las cinco pestañas.** El titular («3 críticos, 4 en atención y 4 saludables») y «Actualizar» e
   «Imprimir o guardar como PDF» quedan sobre las pestañas. _Recomiendo_ mantenerlos: el titular da contexto y la impresión vale para cualquiera.
3. **Barra de filtros: debajo de las pestañas, no fija.** Archivo, gerente, tipo, nivel, salud, fecha de corte e «Incluir cerrados»
   en Portafolio, Riesgos e Hitos; en Proyecto cambia por el selector de proyecto y el corte; en Datos no aparece. La fecha de corte
   y la última lectura también van en la cabecera, así que se ven aunque la barra no sea fija. _Recomiendo_ no fija (ahorra ~120 px de alto).
4. **Contadores en las pestañas.** Riesgos (riesgos Altos), Hitos y beneficios (vencidos) y Datos (avisos), con número y no solo
   color. _Recomiendo_ dejarlos; si se prefiere sobrio, quitarlos.
5. **Qué se imprime.** Las cinco pestañas, una por vez (la visible), con encabezado propio que repite filtros y corte; los avisos y
   las tablas se imprimen completos y sin scroll. _Recomiendo_ imprimir las cinco; Portafolio ocupa 4 hojas A4, así que si se quiere
   una sola hoja habría que recortar (por ejemplo, sin ciclo de vida ni dispersión).
6. **Densidad.** Tabla de proyectos con ocho columnas y salud como píldora con glifo; causa de la salud reducida a «Señal: Riesgos»
   (el motivo completo está en la pestaña Proyecto y en el título de la celda). Al ancho de 1280 px no hay scroll horizontal; a 1024 la
   barra lateral pasa a barra superior como en el resto de la app.
7. **Matriz de riesgos.** Se rotula cada celda con la zona (ALTO, MEDIO, BAJO) y el puntaje, no solo con color; los riesgos sin
   probabilidad o impacto (Alto por ancla) se listan aparte. La celda elegida filtra la lista y el detalle (mitigación, disparador,
   contingencia) está al lado de la matriz. _Recomiendo_ este reparto.
8. **Calendario.** Una barra por proyecto con avance, rombos de hito (pendiente, completado, vencido) y línea de corte; los
   proyectos sin fechas se listan debajo en vez de dibujarse. Los hitos vencidos y a 30 días van en tablas completas (lo que da
   el texto de cada estado).
9. **Dispersión.** Marcas distintas por salud (círculo, triángulo y rombo), zona rayada para el presupuesto crítico y lista «sin datos»
   debajo. Es SVG propio, sin librería.
10. **Datos.** El libro exportado y la copia publicada del mismo autor se muestran los dos en la tabla, con la nota «se cuenta una vez,
    sin aviso»; el aviso de ID repetido aparece en Portafolio y en Datos. _Pregunta:_ ¿basta con mostrar el aviso arriba de Portafolio
    o prefieres que solo esté en Datos?
11. **Estados.** Sin carpeta, carpeta sin proyectos (con los tres pasos para cargarlos), carpeta no disponible (OneDrive, sin ruta
    técnica), cargando (esqueleto con la forma final) y «se conserva la última lectura» (aviso encima de los datos).
12. **Dato que falta en el modelo.** El boceto muestra «PC aprobados de N que aplican» en Proyecto; hoy `NextControlPointView` solo
    trae `approvedCount` (ya está en la cola de decisiones `review-after` de T112): hay que añadir `applicableCount` si se aprueba así.

Aprobación del responsable: **aprobado por escrito el 2026-12-06** («Apruebo todo»): el boceto y las 12 decisiones de diseño con la recomendación que lleva cada una.

## T125 — verify final (2026-12-06)

Modo cierre: toda la rama `spec-pmo-proyecto` contra `main` (commits `f69cd57`, `efd0bbf`, `d07818a`, desde `6285226` exclusivo; 150 archivos,
+23 344/−18; `src` y `e2e`: 84 archivos). Lo ejecutó un verificador sin tocar `src/` ni `e2e/`. Todo lo de abajo se ejecutó en esta pasada, salvo lo marcado
«no ejecutado». Un check que no corrió no se cuenta como pasado.

**Veredicto: PASA CON RESERVAS** (detalle al final). Hay una reserva que bloquea el cierre de T125: la prueba manual T124 sigue sin firma.

### 1. Gates (salida literal corta)

| Gate | Resultado | Evidencia |
| --- | --- | --- |
| `npx prettier --check src e2e` | pasó | «All matched files use Prettier code style!» |
| `npx eslint src e2e --max-warnings 0` | pasó | sin salida, código 0 |
| `npx tsc --noEmit -p .` | pasó | sin salida, código 0 |
| `npx vitest run` (4 corridas completas) | **inestable**: 2 de 4 en verde | corrida 1 y 3: 64 archivos, 1528 pruebas verdes (79 s y 86 s). Corrida 2: 3 rojas. Corrida 4 (con cobertura): 2 rojas. Ver §5a |
| `npm run perf` (AC13) | pasó | «200 proyectos en 124 archivos · carga fría 1132 ms + agregados 51 ms = 1183 ms · carga con caché 122 ms + agregados 42 ms = 164 ms» (límite 5000 ms; margen ≈ 4,2×). Mide `loadPortfolio`, no el viaje IPC |
| `npm run e2e` (Electron real) | pasó | 11 archivos, 35 pruebas verdes; «Duration 316.71s» (pared 10:32:51 a 10:38:17) |
| Cobertura de `portfolio/` y `ui/portfolio/` | pasó (≥ 80 %) | 18 archivos, 580 pruebas verdes con `--coverage` limitado a esas carpetas: líneas 95,44 % en conjunto. Debajo de 100 %, ninguno bajo 80: `team-params.ts` 93,75 · `PortfolioTabScatter.tsx` 92 · `PortfolioFilters.tsx` 95,23 · `PortfolioScreen.tsx` 96,82 · `PortfolioTabTable.tsx` 96,55 · `DataTabModel.ts` 96,55 · `merge.ts` 98,66 · `scan.ts` 98,24 · `ProjectTab.tsx` 98,73 · `read-workbook.ts` 99,76 · `test-fixtures.ts` 99,08. `perf.perf.ts` figura con 0 % porque `vitest.config.mts` no lo excluye de la cobertura (es código de prueba; ver hallazgo H5) |
| `npm audit --omit=dev` (informativo) | 7 moderadas, 0 altas o críticas | todas por la cadena de `exceljs` 4.4.0 (`uuid <11.1.1`, `archiver`, `zip-stream`, `glob`, `rimraf`), que ya estaba antes de la rama. **`jszip` no figura.** No se instaló nada |

La cobertura global de todo `src/` (umbral 80 % de `vitest.config.mts`) **no se pudo leer en esta pasada**: la corrida completa con cobertura tuvo 2 rojas por tiempo y no imprimió la tabla global. Queda «no ejecutado con éxito»; el dato vigente es el del cierre del bloque 9 (98,2 %).

### 2. Done-checks de T101 a T123

| Tarea | Estado | Evidencia en esta pasada |
| --- | --- | --- |
| T126 página del formato | cumplido | `02-DOCS/wiki/pmo/formato-lectura-portafolio.md` existe, está en `02-DOCS/wiki/index.md` (línea 23) |
| T101 a T105 lector, endurecimiento, recálculo, modelo | cumplido | `read-workbook.test.ts`, `cells.test.ts`, `vocab.test.ts`, `normalize.test.ts`, `test-fixtures.test.ts` en verde. El «falla porque no existe» de T101 es histórico y no se puede repetir |
| T103 revisión de seguridad | cumplido | revisión adversarial H1 a H3 en `decisions.md` (líneas 356 y 358); `scanZip` revisado de nuevo abajo |
| T106, T107, T108 fusión, escáner, caché | cumplido | `merge.test.ts` (casos 34 a 38 y el de tres archivos), `scan.test.ts`, `loader.test.ts` (relee solo lo cambiado, carga única) |
| T109 `portfolio.load` | cumplido | `src/main/api.test.ts` verde; e2e con original + exportado + ilegible lista los archivos |
| T110, T111 agregados | cumplido | `aggregate.test.ts` verde |
| T112 golden | cumplido | `golden.test.ts`: 34 pruebas verdes, incluida «el vigilante detecta un umbral escrito a mano (prueba de que puede fallar)» (línea 541) |
| T113 cierre del bloque 9 | cumplido | gates de esta pasada; 200 proyectos en 1183 ms |
| T114 boceto | cumplido | aprobado por escrito el 2026-12-06 (arriba); capturas en `progress/img/pmo-portafolio-boceto/` |
| T115 a T118 | cumplido | `PortfolioScreen.test.tsx`, `PortfolioTab.test.tsx`, `ProjectTab.test.tsx`, `DataTab.test.tsx` en verde con axe |
| T119 PDF | cumplido con matiz | `api.test.ts` y `e2e/portafolio-pdf.e2e.ts` (5 pruebas) verdes; el matiz está en AC14 |
| T120 teclado | cumplido | `PortfolioKeyboard.test.tsx` verde (orden de foco, flechas, Enter/Espacio, foco visible por CSS, axe por pestaña y estado) |
| T121, T122 Riesgos, Hitos y beneficios | cumplido | `RisksTab.test.tsx` y `MilestonesTab.test.tsx` verdes (con la reserva de estabilidad, §5a) |
| T123 e2e del Tablero | cumplido | `e2e/portafolio.e2e.ts` (3 pruebas) verde: cinco pestañas, 375/768/1440 sin desborde, 0 peticiones fuera del paquete, 0 intentos del proceso principal |
| T124 revisión visual y prueba manual | **firmada 2026-12-10** por el responsable | ver «Firma de T124» al final |

### 3. Trazabilidad AC1 a AC14, EDGE-1 y EDGE-2

«Verde» = el archivo corrió en verde en la última corrida donde no hubo fallo (todos pasan solos). Los criterios llevan el número que les da el plan, por orden de aparición en la spec.

| Criterio | Archivos y pruebas | Qué afirman | Veredicto |
| --- | --- | --- | --- |
| AC1 libro original + exportado | `e2e/portafolio.e2e.ts` «lee la carpeta, recorre las cinco pestañas…»; `loader.test.ts` «carpeta temporal real (AC1, AC3)»; `DataTab.test.tsx` «archivos leídos (AC1)» | 4 filas (P-201, P-202, P-301 exportado, P-001 JSON), cada ID una vez, gerente y cifra 1,68 M; Datos lista `PULSE_Ana.xlsx`, `P-301.xlsx`, `P-001.json` con su formato | cubierto |
| AC2 cifras = «Mis proyectos» | `golden.test.ts` «coherencia — el Tablero da las cifras de «Mis proyectos»…» (8 proyectos contra `projects.get` real); `normalize.test.ts` «equivalencia xlsx ↔ JSON»; `ProjectTab.test.tsx` «T117 · AC2» | salud, causa, cuatro señales, nivel, próximo PC, aprobados iguales entre Tablero y servicio | cubierto |
| AC3 archivo ilegible | `e2e/portafolio.e2e.ts` (`roto.xlsx` en «No se pudo leer», motivo > 10 caracteres, sin `C:\`, `ENOENT` ni pila); `DataTab.test.tsx` «archivo que no se pudo leer (AC3)»; `read-workbook.test.ts` casos hostiles | los válidos siguen; el malo sale con motivo en español sin ruta | cubierto |
| AC4 ID repetido | `merge.test.ts` casos 34, 35, 37 y tres archivos; `DataTab.test.tsx` «ID repetido (AC4)»; `PortfolioScreen.test.tsx` «avisa del ID repetido…»; `e2e/portafolio.e2e.ts` «un mismo ID con autores distintos…» | `P-401·A` y `P-401·B` en la tabla y aviso visible en la región «Avisos del Tablero» y en Datos | cubierto |
| AC5 riesgo Alto → filtro Crítico | `aggregate.test.ts` «AC5»; `PortfolioTab.test.tsx` «AC5: con el filtro de salud Crítico…» y «…Saludable no entra»; `RisksTab.test.tsx` «AC5, riesgo Alto vigente en matriz, detalle y tabla» | aparece en la tabla y en «Riesgos Altos vigentes»; con Saludable no | cubierto |
| AC6 fecha de corte | `aggregate.test.ts` «AC6»; `PortfolioTab.test.tsx` «AC6: un corte posterior…»; `MilestonesTab.test.tsx` «alertas de hitos (AC6)»; e2e (corte 2027-06-01 pone 4 hitos vencidos en el contador y cambia el panel) | hito pasa a vencido, salud pasa a Atención por «Hitos»; el día del corte no vence | cubierto |
| AC7 cerrados | `aggregate.test.ts` «AC7»; `PortfolioTab.test.tsx` «AC7: el proyecto cerrado se oculta y se avisa…» | oculto por omisión, visible con `includeClosed` y marcado | cubierto |
| AC8 refresco al volver y cada 3 min | `PortfolioScreen.test.tsx` «al volver a la ventana (foco)… vuelve a leer; oculto no», «cada 3 minutos vuelve a leer, y deja de hacerlo al cerrar», «no lanza otra lectura si hay una en curso»; `loader.test.ts` «un archivo modificado (fecha) se relee y los demás no», «(fecha real)» | el renderer pide `load` a los 3 min y al volver con reloj falso; el cargador relee solo el libro que cambió | cubierto por capas (no hay prueba que cambie un libro en disco y vea el cambio en pantalla; en Electron real no se probó) |
| AC9 sin internet | `e2e/portafolio.e2e.ts` (0 peticiones fuera de `file:`/`data:`/`blob:`; 0 intentos de conexión en el registro del detector); `e2e/sin-red.e2e.ts` (red cortada, pero **no visita `#/portafolio`**, ver H4) | no hay conexiones desde la página ni desde el proceso principal con el Tablero abierto | **parcial**: el e2e del Tablero no corta la red con los interruptores de Chromium, solo prueba que no intenta salir. La comprobación real sin internet con la carpeta del equipo es la de T124 (pendiente) |
| AC10 teclado y glifo | `PortfolioKeyboard.test.tsx` (Tab una sola vez por elemento, Mayús+Tab, flechas/Inicio/Fin, Enter y Espacio, `aria-selected`, glifo y texto por salud, CSS sin `outline: none`, axe por pestaña y estado); `RisksTab/MilestonesTab/DataTab` axe; e2e flechas y Tab | todo alcanzable, foco visible por CSS, 0 violaciones axe | cubierto. Nota: el contraste no lo mide jsdom (`color-contrast` desactivado en `expectNoViolations`); no verificado en esta pasada con navegador real |
| AC11 sin proyectos | `PortfolioScreen.test.tsx` «carpeta sin proyectos: mensaje con los pasos…»; `loader.test.ts` «carpeta vacía… (AC11)»; e2e «sin carpeta configurada… y una carpeta sin proyectos muestra el vacío» | título «La carpeta del equipo todavía no tiene proyectos», 0 alertas, sin desborde a 3 anchos | cubierto |
| AC12 mismo autor en dos formatos | `merge.test.ts` casos 36 (más reciente, empate a favor de la copia JSON); `loader.test.ts` «el mismo proyecto en JSON y en libro, mismo autor: se cuenta una vez, sin aviso»; `DataTab.test.tsx` «mismo autor… nota informativa» | una vez, la lectura más reciente, sin aviso de repetido | cubierto |
| AC13 200 proyectos ≤ 5 s | `perf.perf.ts` «carga y agrega en 5 s o menos…» (`npm run perf`) | 124 archivos, 200 proyectos; 1183 ms en frío; la caché no relee y es ≥ 4× más rápida | cubierto (mide el cargador del proceso principal, no el IPC) |
| AC14 PDF | `e2e/portafolio-pdf.e2e.ts` (5 pruebas); `PortfolioPrint.test.tsx`; `api.test.ts`; `PortfolioPrint.css` | PDF con `%PDF-`, > 1000 bytes, cada página más ancha que alta; nombre `Tablero-Portafolio-2027-02-15.pdf` (lleva el corte); cancelar devuelve `saved: false`; argumento mal formado rechazado antes del cuadro; fallo de escritura sin ruta | **parcial**: (1) los filtros y el corte activos no se leen en el PDF real: el principal imprime la ventana tal cual y solo usa el corte para el nombre; que el encabezado de hoja lleve filtros y corte solo se prueba en jsdom (`PortfolioPrint.test.tsx` «lleva logo, pestaña, corte y filtros»); (2) el e2e imprime Portafolio, Proyecto y Datos, **no** Riesgos ni Hitos y beneficios (§5b) |
| EDGE-1 sin fechas o sin clasificar | `aggregate.test.ts` «EDGE-1» (aviso, sin nivel, fuera del reparto, sin matriz de PC); `aggregate.test.ts` línea 963 (fuera del calendario, listado aparte); `MilestonesTab.test.tsx` línea 401 | se lista con aviso, no entra en calendario ni nivel | cubierto |
| EDGE-2 se recuerdan tema y pestaña; filtros se reinician | `PortfolioScreen.test.tsx` «restaura la última pestaña y deja los filtros en su valor inicial», «un valor guardado que no es una pestaña se ignora», «en la app: … tema y pestaña vuelven al reabrir» | restaura pestaña y tema, filtros en su valor inicial | cubierto en jsdom; **sin prueba en Electron real** (`e2e/portafolio.e2e.ts` lo cita en el título de la prueba de vacíos pero no lo afirma; ninguna e2e reinicia la app) |

Resumen de los 16 puntos (AC1 a AC14, EDGE-1, EDGE-2): 14 cubiertos (AC8 y EDGE-2 con la salvedad escrita), 2 parciales (AC9, AC14), 0 sin evidencia automática.

### 4. Constitución v2.1.0 y Definición de Hecho

| Principio | Evidencia | Estado |
| --- | --- | --- |
| 4a, 4c lectura de solo lectura | `Grep` de `writeFile\|rename\|unlink\|mkdir\|appendFile\|rm(\|createWriteStream\|copyFile\|truncate` en `loader.ts`, `scan.ts`, `read-workbook.ts`, `cells.ts`, `normalize.ts`, `merge.ts`, `team-params.ts`: **sin escrituras** (las únicas coincidencias son `Table.open` y la columna `status`). E/S de disco real: solo `readFile` (loader), `readdir`/`stat` (scan). `src/shared/team-folder/read.ts` tampoco escribe. Única escritura de la feature: `writeFile(destination, pdf)` en `api.ts:436`, a la ruta que elige la persona en el cuadro nativo «Guardar como» | cumple |
| 4c solo `.xlsx`, topes | `extensionReason` (`read-workbook.ts:691`) rechaza `.xlsm`, `.xls` y cualquier otra con motivo; topes: archivo 10 MiB, 50 MiB descomprimidos, hoja 16 MiB, resto 2 MiB, 500 partes, 2000 filas por hoja; copias JSON con `MAX_COPY_BYTES`; el cargador compara el tamaño del archivo antes de leerlo (`loader.ts:171`) | cumple |
| 7 cobertura del dominio | `portfolio/` ≥ 92 % por archivo; todos sobre 80 % | cumple |
| 9 idioma | mensajes y rótulos en español; identificadores en inglés (revisados en los archivos de la rama) | cumple |
| 10 módulos | `Grep energy-plants` en `src`: solo una cadena dentro de `read.test.ts`; `src/modules` solo contiene `pmo` | cumple |
| 11 errores visibles | ilegible listado con motivo, el resto sigue (AC3); si falla la lectura se conserva la última buena y se avisa (`PortfolioScreen.test.tsx`) | cumple |
| 16 Electron seguro | `src/main/security.ts` y `index.html` sin cambios en la rama; `main.ts` solo añade `choosePdfPath` y `printPdf`; `e2e/seguridad.e2e.ts` verde (solo cambió 21 a 23 operaciones) | cumple |
| 17 sin datos fuera | `e2e/portafolio.e2e.ts` y `e2e/sin-red.e2e.ts` verdes; sin telemetría añadida; cadena de CSP intacta | cumple (AC9 parcial, arriba) |
| 18 dependencias | `jszip` 3.10.2 directa, justificada en `decisions.md:356`; ya era transitiva de `exceljs`; `npm audit`: 0 altas o críticas | cumple |
| 22 rendimiento | 1183 ms contra 5000 ms | cumple |
| 24 página antes del modelo | `formato-lectura-portafolio.md` aprobada 2026-12-05, antes de T101 | cumple |
| Umbrales fuera de `domain/` | vigilante en `golden.test.ts` corre y pasa (34 pruebas) y puede fallar; revisé a mano `ui/portfolio/` (el vigilante solo cubre `portfolio/`): sin umbrales (el único `7` es el rótulo «7 fases») | cumple |

Definición de Hecho, línea por línea:

- [x] ESLint, Prettier y `tsc` limpios (§1).
- [~] Pruebas en verde: **2 de 4 corridas completas con rojas por tiempo agotado**; cada archivo fallido pasa solo; cobertura ≥ 80 % en dominio sí.
- [x] Migraciones y fixtures: sin migraciones nuevas (`git diff 6285226 HEAD --name-only | grep -i migrat` vacío); los lectores de fixtures siguen verdes.
- [x] Idioma, módulos, errores visibles y commits: los tres commits son gitmoji + Conventional Commits en español.
- [x] Autoría humana: autor Yankel Wilfredo Hernandez Murillo en los tres; sin `Co-Authored-By` ni pie de IA (búsqueda en `git log --format=%b`).
- [x] Base fuera de carpeta sincronizada; publicación intacta (ningún archivo del publicador cambió).
- [x] Sin secretos; Electron seguro; sin datos fuera del tenant.
- [x] Lectura de libros: solo `.xlsx`, solo lectura, tope y motivo visible.
- [~] Accesibilidad AA y rendimiento: axe 0 violaciones y 200 proyectos en 1,2 s; contraste no medido con navegador real en esta pasada; sin internet pendiente de T124.
- [~] Decisiones y documentación: hay entradas para T115, T118 a T120 y T123 y para el bloque 9; **no hay entrada con el ID de T116, T117, T121 ni T122** (puede estar fundida en otra; no la encontré).

### 5. Seguridad

| ID | Severidad | Hallazgo | Dónde |
| --- | --- | --- | --- |
| S1 | informativo (correcto) | `portfolio.load` valida `z.tuple([])` y `portfolio.exportPdf` valida `z.strictObject` con pestaña enumerada, filtros acotados (texto ≤ 500, nivel y salud enumerados) y corte real `AAAA-MM-DD`; ambos en el proceso principal antes del manejador | `src/main/api.ts:133-151`, `194-195`, `605-607`; e2e «un argumento mal formado se rechaza antes de abrir ningún cuadro» |
| S2 | informativo (correcto) | El destino del PDF sale solo del cuadro nativo; el nombre por omisión se arma con la pestaña enumerada y el corte validado; no hay ruta controlada por el renderer | `api.ts:429-437`, `main.ts` (`choosePdfPath`) |
| S3 | informativo (correcto) | Ningún error crudo llega al renderer desde la feature: `catch` devuelve `failure('PdfFailed')` o `Unexpected` con textos fijos en español; los motivos de libro son cadenas fijas (`REASONS`); el e2e comprueba ausencia de `C:\`, `ENOENT` y pila. Los nombres de archivo que se listan son relativos a la carpeta del equipo, como pide la spec | `api.ts:438-440`, `627-629`; `read-workbook.ts` (`REASONS`) |
| S4 | informativo (correcto) | `scanZip` no confía en tamaños declarados: examina nombres y número de partes sin descomprimir, y luego descomprime cada parte en flujo contando bytes reales y filas `<row`, y se detiene al pasar el tope. Rechaza partes ajenas (`xl/media`, `vbaProject.bin`, etc.) | `read-workbook.ts:793-822`, `744-780` |
| S5 | informativo, no probado | `JSZip.loadAsync` lee el directorio central antes de contar partes; dentro de los 10 MiB caben muchos miles de entradas. No ejecuté un zip con ~200 000 entradas para medir el coste. Riesgo bajo | `read-workbook.ts:796` |
| S6 | informativo | `DatabaseUnavailable` concatena `dbError` (texto en español de la capa de la base) al mensaje. Es anterior a esta rama y no lo usa el Tablero | `api.ts:612` |

Contexto de aislamiento y CSP: `security.ts` e `index.html` sin cambios; `seguridad.e2e.ts` verde.

### 6. Cabos sueltos

**(a) Flake de carga en `vitest run` completo: confirmado, y no es solo `publisher.test.ts`.** Cuatro corridas completas, 2 con rojas (50 %). Todas son `Test timed out in 5000ms` bajo carga de 64 procesos:

| Corrida | Resultado | Pruebas rojas |
| --- | --- | --- |
| 1 | verde (79 s) | – |
| 2 | 3 rojas (96 s) | `ProjectScreen.test.tsx` T023 «responde la pregunta de la pantalla…» (5 s agotados); `RisksTab.test.tsx` «axe: con una celda elegida, filtro Cerrados…» (5 s agotados) y, en cascada, «axe: vacíos» con `Error: Axe is already running` |
| 3 | verde (86 s) | – |
| 4 (con cobertura) | 2 rojas | `test-fixtures.test.ts` «los auxiliares hostiles: cifrado, zip enorme, sin hojas…» (5 s; el archivo tardó 7307 ms); `RisksTab.test.tsx` «axe: con una celda elegida…» (5 s) |

Repetidas solas: `RisksTab.test.tsx` + `ProjectScreen.test.tsx` = 69 pruebas verdes en 8,56 s; `test-fixtures.test.ts` verde dentro de la corrida limitada a `portfolio/` (18 archivos, 580 pruebas). Conclusión: **flake de carga, no fallo real**. La prueba de Riesgos corre tres veces `axe.run` en una sola prueba con el tope por omisión de 5 s (`RisksTab.test.tsx:589-602`); al agotarse, la ejecución de axe sigue viva y tumba a la siguiente con «Axe is already running». `publisher.test.ts` **no falló** en estas cuatro corridas. No se corrigió (no era mi tarea); recomendación: un tope mayor en las pruebas con axe y en `test-fixtures`, o `testTimeout` global en `vitest.config.mts`.

**(b) PDF de Riesgos e Hitos y beneficios: no verificado.** `PortfolioPrint.css` (268 líneas) no trae reglas propias para la matriz de riesgos ni el calendario; `RisksTab.css` y `MilestonesTab.css` no tienen `@media print` y sus únicos `@media` son de pantalla (760 y 1100 px); el e2e imprime Portafolio, Proyecto y Datos, y las capturas de impresión (`img/pmo-portafolio-t119/`) son de esas tres. Por código no hay motivo para decir que está mal (la hoja es A4 horizontal con zoom 0,85 y `.tablewrap` sin recorte), pero tampoco hay evidencia de cómo salen. Para cerrarlo basta una captura o una prueba e2e de esas dos pestañas.

**(c) Constantes de `classify.ts` no exportadas:** `SCORE_CUT_STANDARD = 2.5` y `SCORE_CUT_STRATEGIC = 3.8` son `const` privadas (`classify.ts:67-68`). Solo informo: el Tablero no las necesita, usa `classify`.

**(d) Última pestaña en `localStorage` con `file://`:** en producción la ventana carga con `loadFile` (`main.ts:47`), origen `file://`. La clave `pulse.portfolio.tab` se guarda con `try/catch` y se valida contra `TABS`. Hay prueba en jsdom y la decisión está en `decisions.md` (T115, que se aparta del plan §4 que decía «preferencias que ya existen»); **ninguna prueba en Electron real reinicia la app**, así que que persista entre sesiones en `file://` no tiene evidencia. Solo informo.

### 7. Otros hallazgos

| ID | Severidad | Hallazgo |
| --- | --- | --- |
| H1 | baja a media | `package.json` quedó con BOM al inicio y con la `description` corrompida («EnergÃ­a», «metodologÃ­a»), introducido en `f69cd57` (`git diff 6285226 HEAD -- package.json`: el primer byte pasó de `7b` a `ef bb bf`). `npm run` sigue funcionando, pero el texto aparece en los metadatos del instalador y un BOM rompe lectores estrictos de JSON. Hay que restaurar UTF-8 sin BOM y el texto original |
| H2 | media (fiabilidad de pruebas) | Flake descrito en §6a: 2 de 4 corridas completas rojas |
| H3 | baja | `diag.png` en la raíz y `progress/img/pmo-fase-b-pantallas-antes/` están sin versionar (anteriores a esta pasada); decidir antes del commit de cierre |
| H4 | baja | `e2e/sin-red.e2e.ts` corta la red de verdad pero no visita `#/portafolio`; `e2e/portafolio.e2e.ts` visita el Tablero pero no corta la red. Juntar ambos (añadir `#/portafolio` a `SCREENS` con la carpeta de ejemplo) daría AC9 completo. Además, dos comentarios de `portafolio.e2e.ts` etiquetan mal: «AC10» para la fecha de corte (es AC6) y «AC9» para el desborde (AC9 es sin internet) |
| H5 | baja | `vitest.config.mts` no excluye `src/**/*.perf.ts` de la cobertura: `perf.perf.ts` cuenta como 0 % y baja la cifra de `portfolio/` de ≈ 99 % a 93,79 % |

### 8. Plan de reversión

- **Qué se revierte:** los tres commits de la rama `spec-pmo-proyecto`, de `6285226` (exclusivo) a `d07818a`: `f69cd57`, `efd0bbf`, `d07818a`. La rama **no está publicada** (`git branch -r --contains d07818a` vacío).
- **Cómo:** (1) rama sin publicar: `git reset --hard 6285226` en la rama (pierde los commits; hacer antes `git branch respaldo-portafolio d07818a`); (2) si ya se mezcló en `main`: `git revert --no-commit d07818a efd0bbf f69cd57` y un commit de reversión, que deja el historial.
- **Base de datos:** ninguna migración ni cambio de esquema (sin archivos de migración en el diff). El Tablero no escribe en la base ni en la carpeta del equipo. No hay datos que deshacer.
- **Dependencia `jszip`:** añadida como directa (`package.json`, y 1 línea en `package-lock.json`). Revertir los commits la quita; ya era transitiva de `exceljs`, así que `npm ci` sigue resolviendo. Quitarla a mano: borrar la línea de `package.json` y correr `npm install`.
- **Efectos que quedan en el equipo de cada persona:** la clave de `localStorage` `pulse.portfolio.tab` (inofensiva, ya no se lee). Las operaciones IPC vuelven de 23 a 21 y `e2e/seguridad.e2e.ts` se revierte con el commit.
- **Qué NO deshace la reversión:** la página `formato-lectura-portafolio.md`, la spec y el plan (viven en commits anteriores a `6285226`).

### 9. Reservas abiertas y veredicto

**Veredicto (2026-12-06): PASA CON RESERVAS.** Gates estáticos, perf y e2e en verde; 12 de 14 AC y los dos casos borde con evidencia automática completa (AC9 y AC14 parciales); ningún hallazgo de seguridad abierto.

Reservas:

1. **T124 pendiente (bloquea el cierre de T125).** Prueba manual con la carpeta real del equipo, sin internet, y revisión visual de capturas contra el boceto. No se marcó. Firma del responsable: `[ ] ____________________  fecha: ____ / ____ / ______`
2. **Estabilidad de `vitest run` completo:** 2 de 4 corridas rojas por tiempo agotado (§6a). Cada archivo pasa solo. No es un fallo de lógica, pero la Definición de Hecho pide «pruebas en verde» y hoy depende de la carga.
3. **AC14 parcial:** el contenido del PDF con filtros y corte no se verifica en el PDF real, y Riesgos y Hitos y beneficios no se imprimen en ninguna e2e (§5b).
4. **AC9 parcial:** sin internet del Tablero solo se prueba por detector, no con la red cortada; lo cierra T124.
5. **H1:** `package.json` con BOM y descripción corrupta, a restaurar antes de empaquetar.
6. Cobertura global de `src/` y decisión de T116, T117, T121, T122 en `decisions.md`: no se comprobaron en esta pasada (arriba).

**No ejecuté:** la prueba manual de T124; la cobertura global de todo `src/` con éxito; `npm run make`/`package` (instalador); captura o PDF real de Riesgos e Hitos y beneficios; un zip hostil con muchísimas entradas; contraste con navegador real; reinicio de la app en Electron para ver la última pestaña. No instalé nada, no toqué `src/` ni `e2e/`, y no hice commit.

### T125 — correcciones posteriores al verify (2026-12-06)

- **H1 corregido:** `package.json` volvió a UTF-8 sin BOM y con la descripción correcta («Energía», «metodología»). Lo había dañado un `Set-Content` de PowerShell 5.1 al añadir el script `perf`. El diff contra el bloque anterior queda en dos líneas: `perf` y `jszip`.
- **H5 corregido:** `vitest.config.mts` excluye `src/**/*.perf.ts` de la cobertura.
- **H2 mitigado, no resuelto:** `testTimeout` global de 20 s en `vitest.config.mts`. Tras el cambio, 5 corridas completas dieron 3 verdes y 2 rojas. Las rojas fueron `ParamsScreen.test.tsx` (una prueba distinta cada vez, de 76 y 119 ms, no por tiempo agotado). Los dos servidores Vite sueltos de los agentes ya se cerraron; las dos corridas posteriores salieron verdes. Reserva abierta: el flake de carga sigue sin causa demostrada.
- **Abierto, sin cambios:** T124 (prueba manual del responsable, sin internet), AC9 y AC14 parciales, PDF de Riesgos y de Hitos sin verificar, y las entradas de `decisions.md` de T116, T117, T121 y T122.

## Firma de T124 (2026-12-10)

El responsable hizo la prueba manual del Tablero con la carpeta real del equipo y sin internet, y la dio por buena en
el chat («probado», 2026-12-10). Con esto quedan cerrados T124 y la parte manual de AC9. T125 se cierra cuando se
resuelvan las demás reservas del informe (ver `reviews/spec-pmo-proyecto-cierre.md`).
Firma del responsable: Yankel Wilfredo Hernandez Murillo · 2026-12-10 (en el chat).

