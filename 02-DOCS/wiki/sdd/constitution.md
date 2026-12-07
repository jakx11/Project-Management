---
type: constitution
title: PMO App pulse — Constitución
description: Los principios no negociables que obedece cada fase ASDD del proyecto.
tags: [sdd, constitution]
timestamp: 2026-12-02T20:30:00Z
topic: sdd
version: v2.1.1
---

# PMO App pulse — Constitución

> Versión: v2.1.1 · Ratificada: 2026-12-02 · Última enmienda: 2026-12-07
> Reglas de la casa: todo lo que se especifique, planifique o construya debe cumplirlas.
> La mecánica de cada herramienta vive en `02-DOCS/wiki/stack/*`; aquí se fija el principio.

**Qué es el producto.** Una app de escritorio para el equipo PMO que cubre el ciclo de vida del
proyecto de punta a punta con la metodología PULSE: siete fases (Descubrimiento, Inicio, Planificación,
Ejecución, Despliegue, Cierre y Realización de Beneficios), cada una cerrada por un Punto de Control (PC1 a
PC7). **La app es la fuente principal de los datos**: se capturan y se guardan en ella. Cada vez que alguien
guarda, la app publica una copia de solo lectura de sus proyectos en la carpeta del equipo en SharePoint,
sincronizada con OneDrive. La vista *Portafolio* de la misma app lee esas copias y muestra el estatus. Excel
sirve para **exportar** (con los formatos de los artefactos PULSE) y, cuando haga falta, para **importar**;
nunca es la forma principal de capturar ni de guardar. El módulo *Levantamiento de Plantas Nuevas de
Energía* vive en la misma app, pero separado y con sus propios artefactos.

## 1. Stack canon

1. La app es **Electron + React + TypeScript**, con instalador para Windows. Las versiones de Node,
   Electron y React quedan fijadas en `package.json` y en el lockfile. Cambiar de framework es una
   enmienda MAJOR.
2. El gestor de paquetes es **npm**. Hay un único `package-lock.json` y se versiona.
3. ~~El archivo de intercambio es **Excel (`.xlsx`)**, uno por proyecto. Cada archivo lleva una hoja
   oculta `_meta` con: versión de esquema, tipo de artefacto/módulo, ID de proyecto, autor y fecha de
   generación. Sin `_meta` válida, el archivo no es un archivo de la app.~~ *(Reemplazado en v2.0.0 por 3a y 3b.)*
3a. *(v2.0.0)* Los datos se capturan y se guardan en la app, en una base **SQLite local por persona**,
   embebida en la app (sin instalación ni servidor). El esquema de la base tiene versión, y cada cambio de
   versión trae su migración hacia adelante.
3b. *(v2.0.0)* **Excel (`.xlsx`) es solo formato de exportación e importación.** Lo exportado usa los formatos
   de los artefactos PULSE y lleva una hoja oculta `_meta` con: versión de esquema, tipo de artefacto/módulo,
   ID de proyecto, autor y fecha de generación. Un Excel sin `_meta` válida no se importa como archivo de la
   app, salvo los formatos PULSE heredados que definan los specs de importación (`pmo-importacion` para el libro de portafolio y `pmo-cronograma` para el libro del cronograma). *(v2.1.0: la lectura de solo
   lectura del Portafolio se rige por 4c.)*
4. ~~La app **no usa servidor propio ni servicios en la nube** fuera de Microsoft 365. La vista
   Portafolio lee la carpeta de SharePoint **sincronizada localmente con OneDrive**, como archivos
   locales. No hay credenciales ni llamadas a APIs externas en el código.~~ *(Reemplazado en v2.0.0 por 4a.)*
4a. *(v2.0.0)* La app **no usa servidor propio ni servicios en la nube** fuera de Microsoft 365. Los datos
   se comparten publicando, en cada guardado, una **copia de solo lectura** de los proyectos de cada persona
   en la carpeta del equipo en SharePoint, **sincronizada con OneDrive**. La vista Portafolio, el cálculo de
   IDs y los parámetros del equipo usan esa carpeta como archivos locales. **La base SQLite nunca vive en una
   carpeta sincronizada.** No hay credenciales ni llamadas a APIs externas en el código.
4b. *(v2.0.0)* **Ningún dato vive solo en un equipo.** Desde las copias publicadas se puede reconstruir la
   base local de una persona (por ejemplo, si cambia o pierde su equipo).
4c. *(v2.1.0)* La vista Portafolio **también lee, en solo lectura, los libros `.xlsx` PULSE** que haya en la
   carpeta del equipo: los **heredados** (los que cada persona mantenía con las herramientas originales, con o
   sin hoja `_meta`) y los **exportados por la app**. Es una lectura, no una importación: no crea ni modifica
   proyectos, no escribe en la carpeta y no toca la base. Todo libro se trata como entrada no confiable
   (principio 17: solo `.xlsx`, nunca `.xlsm` ni `.xls`; sin fórmulas ejecutadas ni macros; con tope de tamaño y
   de filas), y uno ilegible se lista con su motivo en español sin tumbar el resto (principio 11). Si un mismo
   proyecto aparece en una copia publicada y en un libro, no se cuenta dos veces. Importar un libro a la base
   sigue siendo asunto de los specs de importación, `pmo-importacion` y `pmo-cronograma` (3b).

## 2. Calidad

5. El código pasa **ESLint + Prettier sin errores ni advertencias** en cada commit.
6. TypeScript en modo **`strict`**; `tsc --noEmit` pasa sin errores. No se usa `any` sin un
   comentario que explique por qué.
7. Las pruebas condicionan el cambio: **TDD** (rojo → verde → refactor) con Vitest. La lógica de
   dominio (lectura/escritura de Excel, validación de esquema, cálculo de estatus, agregación del
   portafolio; desde v2.0.0 también base de datos, migraciones, publicación y exportación/importación de
   Excel) tiene **≥ 80 % de cobertura de líneas**.
8. ~~Cada versión de esquema tiene **un archivo Excel de ejemplo en `fixtures/`** y una prueba que lo
   lee. Un cambio que rompe la lectura de archivos de versiones anteriores no se acepta sin
   migración.~~ *(Reemplazado en v2.0.0 por 8a.)*
8a. *(v2.0.0)* Cada versión del esquema de la base tiene una **migración probada** desde la anterior. Cada
   versión del formato publicado y del Excel exportado tiene **un ejemplo en `fixtures/`** y una prueba que lo
   lee. Un cambio que rompe datos o archivos de versiones anteriores no se acepta sin migración.

## 3. Convenciones

9. **Idioma.** Interfaz, mensajes al usuario, documentación, commits y nombres de hojas/columnas del
   Excel: **español**. Identificadores del código (variables, funciones, archivos, carpetas):
   **inglés**.
10. **Módulos separados.** El núcleo PMO (`src/modules/pmo/`) y el módulo de Plantas de Energía
    (`src/modules/energy-plants/`) no se importan entre sí. Lo compartido vive en `src/shared/`.
    Cada módulo tiene su propio esquema de Excel y su propio tipo en `_meta`.
11. **Errores visibles.** Un archivo inválido o con esquema desconocido nunca se ignora en silencio:
    la vista Portafolio lo lista con el motivo, en español, y el resto se sigue mostrando. *(v2.0.0: vale
    igual para copias publicadas y para Excel importados.)*
12. **Commits:** gitmoji + Conventional Commits en español — `✨ feat(portafolio): agregar filtro por
    fase`. Lo hace cumplir `gitmoji-guard`.

## 4. Ramas y entrega

13. Los cambios van **directo a `main`** (decisión de instalación). Antes de cada commit se cumple la
    Definición de Hecho. Si el equipo crece, se enmienda para exigir PR.
14. **La autoría en git es de la persona.** Sin `Co-Authored-By` de una IA ni pie "generado con".
    Lo hace cumplir la fase `ship`.

## 5. Seguridad y privacidad

15. **Nunca se versiona un secreto.** Si en algún momento hace falta uno, va en
    `01-TOOLS/<proveedor>/.env` (ignorado por git). Línea base: `security-audit`.
16. Electron con **`contextIsolation: true`, `nodeIntegration: false` y `sandbox: true`**. La interfaz
    solo accede al disco a través de un `preload` con API mínima y tipada.
17. Los datos de proyectos **no salen del equipo ni del tenant de Microsoft 365**: sin telemetría,
    sin analítica, sin envío a terceros. El contenido de un Excel importado o de una copia publicada se trata como entrada no confiable
    (sin fórmulas ejecutadas, sin macros: solo `.xlsx`, nunca `.xlsm`).
18. Las dependencias nuevas se justifican en `decisions.md`; `npm audit` sin vulnerabilidades altas
    o críticas antes de publicar un instalador.

## 6. Experiencia y accesibilidad

19. Mínimo **WCAG 2.2 AA**: todo se puede usar con teclado, el foco es visible y el contraste es
    suficiente. Ningún estatus se comunica solo con color (siempre con texto o ícono).
20. Cada formulario de artefacto se puede guardar como borrador y retomar; un cierre inesperado no
    pierde más del último campo editado.

## 7. Rendimiento

21. La app abre en **≤ 5 s** en un equipo estándar del equipo.
22. La vista Portafolio carga **200 proyectos publicados en ≤ 5 s** desde la carpeta sincronizada.

## 8. Conocimiento y decisiones

23. Toda decisión significativa se agrega a `02-DOCS/wiki/sdd/decisions.md` (fecha, opciones,
    porqué). Esta constitución es el registro de decisiones de mayor rango.
24. Cada artefacto PMO, su modelo de datos y su formato de exportación tienen una página en
    `02-DOCS/wiki/` antes de implementarse.

## Definición de Hecho (lo que `verify` revisa)

Un cambio entra a `main` solo si se cumple TODO:

- [ ] ESLint + Prettier limpios y `tsc --noEmit` sin errores (principios 5-6).
- [ ] Pruebas en verde; cobertura ≥ 80 % en lógica de dominio (principio 7).
- [ ] Migraciones probadas y fixtures de todas las versiones se siguen leyendo (principio 8a).
- [ ] Idioma, separación de módulos, errores visibles y formato de commit respetados (9-12).
- [ ] Autoría humana, sin pies de IA (principio 14).
- [ ] Base local fuera de carpetas sincronizadas; cada guardado publica su copia (4a-4b).
- [ ] Sin secretos; configuración segura de Electron; sin datos fuera del tenant (15-18).
- [ ] Lectura de libros: solo `.xlsx`, solo lectura, con tope y motivo visible (4c, 11, 17).
- [ ] Accesibilidad AA y presupuestos de rendimiento donde aplican (19-22).
- [ ] Decisiones registradas y artefacto documentado (23-24).

## Registro de enmiendas (solo se agrega)

| Fecha | Versión | Cambio | Porqué |
|-------|---------|--------|--------|
| 2026-12-02 | draft | Borrador generado por `rsc onboard`. | El piso SDD necesita una constitución. |
| 2026-12-02 | v1.0.0 | Constitución inicial ratificada por el responsable del proyecto. | Arranque del proyecto: stack, archivo Excel, portafolio en la app, idioma. |
| 2026-12-02 | v2.0.0 | MAJOR. Ratificada por el responsable («Ratifico v2.0.0»). La app es la fuente principal de datos: SQLite local por persona (3a), Excel solo para exportar/importar con `_meta` (3b), copia publicada de solo lectura en la carpeta del equipo (4a), datos recuperables desde esa copia (4b), migraciones (8a); ciclo de vida PULSE de 7 fases en la descripción. Ajustes en 7, 11, 17, 22, 24 y la Definición de Hecho. | Pedido del responsable: la app debe ser la fuente principal de inserción y guardado; Excel queda para exportar e importar. Reemplaza la v1.0.1 propuesta y no ratificada. |
| 2026-12-05 | v2.1.0 | MINOR. Ratificada por el responsable («Ratifico v2.1.0»). Se añade 4c: la vista Portafolio lee en solo lectura los `.xlsx` PULSE heredados y los exportados por la app (no es importación); 3b remite a 4c; la Definición de Hecho añade la lectura de libros. | Spec `pmo-portafolio`: compatibilidad pedida por el responsable el 2026-12-05; hallazgo F1 (CRITICAL) del análisis. Importar a la base sigue en `pmo-importacion`. |
| 2026-12-07 | v2.1.1 | PATCH. Ratificada por el responsable («Ratifico v2.1.1»). 3b y 4c dicen «los specs de importación» (pmo-importacion y pmo-cronograma) en lugar de «el spec de importación» / «la spec pmo-importacion». | Spec pmo-cronograma: importar el libro heredado del cronograma (libro 25) a un proyecto. Precisión de texto: no cambia ninguna regla. |
