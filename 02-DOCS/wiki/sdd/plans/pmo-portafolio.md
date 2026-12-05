---
type: plan
title: Plan — Núcleo PMO · Tablero del portafolio
description: CÓMO se construye el Tablero del portafolio dentro de la app — lector de libros, modelo unificado, agregados puros, interfaz de cinco pestañas, pruebas y riesgos.
tags: [sdd, plan, pmo, portafolio]
timestamp: 2026-12-05T14:00:00Z
topic: sdd
slug: pmo-portafolio
status: approved
---

# Plan — Núcleo PMO · Tablero del portafolio

> Spec: [pmo-portafolio](../specs/pmo-portafolio.md) (aprobada 2026-12-05) · Hereda el plan
> [pmo-proyecto](pmo-proyecto.md) y la [constitución](../constitution.md).
> Aprobado por el responsable el 2026-12-05 («apruebo el plan»). Fuente de comportamiento: el Tablero original (21) y las reglas del dominio ya construido.

## 0. Restricciones globales

Se heredan **todas** las de `pmo-proyecto` §0 (stack, Electron seguro, sin red, entrada no confiable, calidad
≥ 80 %, español, módulos, commits, WCAG 2.2 AA, rendimiento ≤ 5 s, formato es-ES, anti-slop). Añadidas o
precisadas aquí:

- **Solo lectura:** el Tablero no escribe nada en la carpeta del equipo ni en la base (spec, *Qué debe respetar*).
- **Un libro es entrada no confiable:** tope de tamaño, validación de cada hoja y celda, nada se ejecuta (ni
  fórmulas ni macros), todo texto se muestra como texto. Lo ilegible se lista con su motivo en español.
- **Reglas PULSE = las del dominio.** Salud, nivel, riesgo, avance de beneficios y Puntos de Control salen de
  `src/modules/pmo/domain/`; el Tablero **no** reimplementa ninguna. Valores del original, ya iguales: cortes
  2,5 y 3,8; RAID 7 y 15; presupuesto 12 y 25 puntos; pesos 15/12/12/10/10/10/10/8/8/5.
- **Sin dependencia nueva de gráficos:** barras, dispersión, matriz 5×5, ruta de PC y calendario se dibujan con
  SVG y CSS propios (misma razón que el original; menos superficie, sin red).
- **Compatibilidad pedida el 2026-12-05:** el Tablero debe leer los libros originales de los colaboradores.

## 1. Contexto y restricciones

- La spec fija comportamiento; este plan lo reparte en componentes. Criterios cubiertos: ver §5.
- **Dos formatos conviven en la carpeta del equipo** y esta es la decisión que más pesa (§2):
  - Copias **JSON** `pmo-proyecto/<ID>.json`, ya publicadas por la app (plan `pmo-proyecto` §3.3): validadas
    por esquema, sin pérdida, con los parámetros usados. Son la base de la recuperación (CA-18).
  - Libros **`.xlsx`** originales (uno por responsable, varios proyectos, hoja «Archivo» posicional) y los que
    exporta la app (uno por proyecto, formato igualado al original en la fase C).
- El lector genérico `src/shared/team-folder/read.ts` ya lee JSON con esquema; **no** sirve tal cual para `.xlsx`.
- Lo calculado dentro de un libro puede venir **sin valor guardado** si nadie lo abrió en Excel; el Tablero
  original recalcula desde los datos y no confía en lo almacenado. Aquí igual.
- Depende de la fase B (look and feel de CMI) y de la fase C (exportación con el formato original) para la
  interfaz y para el caso «libro exportado por la app»; el lector y los agregados puros no dependen de ellas.

## 2. Arquitectura

```text
 carpeta del equipo (OneDrive, solo lectura)
   ├─ <persona>/…/Herramienta de Proyectos/*.xlsx   (originales)
   ├─ …/*.xlsx exportados por la app                (formato igualado, fase C)
   └─ <persona>/pmo-proyecto/<ID>.json              (copias publicadas, ya existen)
        │
  [proceso principal]
   escáner de carpeta ─► lector .xlsx ─┐
        │                              ├─► normalizador ─► PortfolioProject[] + problemas
        └─► lector JSON (existente) ───┘        │
                                          fusión y ID repetidos
        │  caché por archivo (ruta + fecha + tamaño)
   IPC  portfolio.load()  ──────────────────────────────────────────┐
                                                                    ▼
  [renderer]   agregados puros (fecha de corte, filtros) ─► PortfolioScreen
                  dominio PULSE (classify, health, riskLevel…)       ├─ Portafolio
                                                                    ├─ Proyecto
                                                                    ├─ Riesgos
                                                                    ├─ Hitos y beneficios
                                                                    └─ Datos
```

Componentes (una responsabilidad cada uno), en `src/modules/pmo/portfolio/` y `src/modules/pmo/ui/portfolio/`:

| Componente | Responsabilidad | Interno/externo |
|---|---|---|
| `scan` | Recorre la carpeta (4 niveles, omite `~$*` y carpetas `.`/`_`, prioriza «Herramienta de Proyectos») y lista archivos candidatos | proceso principal, toca disco |
| `read-workbook` | Un `.xlsx` → proyectos y avisos: busca hojas por nombre sin tildes, la fila «ID proyecto», columnas por nombre, fechas y números tolerantes | principal, puro sobre bytes |
| `normalize` | Une lo leído de `.xlsx` y de JSON en un solo modelo `PortfolioProject` con su origen | puro |
| `merge` | ID repetidos, mismo proyecto en dos formatos, etiqueta de archivo, rangos de ID | puro |
| `cache` | Evita releer lo que no cambió | principal |
| `aggregate` | Con corte y filtros: indicadores, ordenamientos, titular, matriz, calendario, beneficios | renderer, **puro** |
| UI de pestañas | Dibuja; no calcula reglas | renderer |

**La decisión que más pesa — dos lectores, un modelo.** El Tablero lee `.xlsx` **y** las copias JSON, y las
normaliza al mismo modelo. Alternativa descartada: que la app publique también un `.xlsx` en la carpeta (una sola
vía de lectura). Descartada porque duplicaría cada publicación, el `.xlsx` pierde la instantánea de parámetros
usada y obligaría a tocar el flujo de publicación y recuperación ya aprobado (T012–T018, tier 2). *Contra:* dos
lectores que mantener. *Mitigación:* ambos producen el mismo modelo y una prueba de equivalencia (§5) compara un
proyecto leído de un `.xlsx` y de su JSON.
**Mismo proyecto en dos formatos** (mismo ID y mismo autor): gana la lectura más reciente y **no** se avisa de
repetido; con autor distinto sí hay repetido, con sufijo y aviso (spec, caso borde). El autor sale de la hoja
«Archivo» o `_meta` (originales y exportados) o de `meta.author` (JSON).

## 3. Interfaces y contratos

### 3.1 Modelo unificado (puro)

```text
PortfolioProject = {
  key: string,              // ID mostrado (con sufijo ·A/·B si hay repetido)
  sourceId: string,         // ID tal como viene en el archivo
  source: { file, label, author | null, updatedAt, format: 'xlsx' | 'json' },
  general, classification,  // con las 10 calificaciones y 4 anclas tal como vienen
  weights: number[10],      // los del libro, o los de la copia; si no suman 1 → estándar + aviso
  controlPoints[], milestones[], raid[], tests[], benefits[],
  warnings: string[]
}
LoadResult = { projects: PortfolioProject[], files: FileInfo[], problems: {file, reason}[], warnings: string[] }
```

El nivel, el puntaje, la salud y el riesgo **no** vienen en el modelo: se calculan con el dominio.

### 3.2 Contrato del lector de libros

```text
readWorkbook(bytes, fileName) -> { projects, author | null, idRange | null, warnings } | Unreadable(reason)
  - hojas: Proyectos (obligatoria; sin ella el archivo se rechaza), Clasificación, Hitos, RAID, Pruebas,
    Beneficios, Puntos de Control y Archivo (opcionales, con aviso si faltan)
  - encabezado: la fila cuya primera columna es «ID proyecto», en las primeras 20 filas
  - una fila es dato solo si trae ID de proyecto; filas hijas con ID inexistente se ignoran con aviso
  - nunca lanza: todo fallo es Unreadable con motivo en español, sin ruta técnica
  - tope de tamaño y de filas por hoja; un valor de celda no esperado = campo vacío + aviso
```

### 3.3 API del preload (una operación nueva)

`portfolio.load(): IpcResult<LoadResult>` — sin argumentos; lee la carpeta del equipo ya configurada. Sin carpeta
→ error `NoTeamFolder` (la interfaz lleva a elegirla). Total de operaciones: 21. El contrato sigue validado en el
proceso principal; el renderer nunca toca el disco.

### 3.4 Agregados (renderer, puros)

```text
summarize(projects, { cutoff, filters, includeClosed }) -> { kpis, take, rows, scatter, lifecycle,
                                                             nextControlPoints, topRisks, byType, … }
```
Todas son funciones de `(proyectos, fecha de corte, filtros)`; no leen reloj ni disco (la fecha entra como dato).

## 4. Modelo de datos y flujo

- **Sin base nueva.** El Tablero no persiste datos de proyectos; lo leído vive en memoria del proceso principal con
  una caché por archivo (ruta + fecha de modificación + tamaño).
- **Preferencias:** tema y última pestaña en las preferencias que ya existen. Filtros y fecha de corte, en memoria.
- **Flujo de carga:** al abrir el Tablero, al volver a la ventana y cada 3 minutos el renderer pide
  `portfolio.load()`. El principal escanea, relee solo lo que cambió, normaliza, fusiona y responde. Una carga en
  curso no se duplica (la segunda espera a la primera). Si falla, la interfaz conserva lo último bueno y avisa.
- **Libros no descargados por OneDrive** o con permiso denegado: archivo en `problems` con el motivo, como ya hace
  el lector de copias.

## 5. Estrategia de pruebas

| Criterio de la spec | Nivel | Qué afirma | Qué simula |
|---|---|---|---|
| Libro original + libro exportado → proyectos de ambos y Datos lista dos archivos | integración (principal) | carpeta temporal con ambos | solo el sistema de archivos real en temporal |
| Cifras iguales a «Mis proyectos» | unitaria + integración | un proyecto leído de `.xlsx` y de su JSON da el mismo `PortfolioProject` y mismos nivel/salud/PC que el dominio | nada |
| Archivo ilegible junto a válidos | integración | el resto sale, el malo en `problems` con motivo | libros dañados, vacíos, de otra cosa, grandes |
| ID repetido entre archivos | unitaria (`merge`) | sufijo y aviso; mismo autor y formato distinto = no repetido | – |
| Riesgo Alto → filtro Crítico | unitaria (`aggregate`) | aparece en tabla y en «Riesgos Altos» | – |
| Fecha de corte → hito vencido y salud recalculada | unitaria | cambia con la fecha | fecha inyectada |
| Cerrados ocultos / incluidos | unitaria | filtro | – |
| Refresco al volver o a los 3 min | componente | llama a `load` y repinta | cliente falso y reloj falso |
| Sin internet | e2e | abre y funciona con fuentes y logo | sin red real, detector de conexiones |
| Solo teclado y estado con glifo | componente + axe + manual | todas las acciones alcanzables, 0 violaciones | – |
| Carpeta sin proyectos | componente | mensaje de vacío, no error | – |

Además: **golden** de equivalencia de reglas (los casos del Anexo B de `pmo-proyecto` pasan por el Tablero con el
mismo resultado), pruebas de **mutación de control** en `read-workbook` y `merge`, y **fixtures sintéticos**
generados con la librería de Excel que imitan la estructura de los originales (no se copian los libros reales con
nombres de personas). Los libros reales de `Proyecto.zip` se usan solo para una comprobación manual local.

## 6. Orden y dependencias

Dos bloques de entrega (spec, decisión 3). El **lector y los agregados no dependen del diseño**, así que arrancan
sin esperar a B y C; la interfaz sí espera.

1. **Bloque 9 — lectura y modelo** (sin interfaz): escáner, lector de libros, adaptador desde JSON, normalización y
   fusión, caché, `portfolio.load`, agregados puros. Se puede construir ya.
2. **Bloque 10 — interfaz, pestañas Portafolio, Proyecto y Datos**: necesita B aprobada (boceto del Tablero con la
   paleta de CMI) y C hecha.
3. **Bloque 11 — Riesgos, y Hitos y beneficios.**
4. **Cierre:** e2e sin red, revisión visual con capturas, prueba manual con la carpeta real y sin internet.

## 7. Riesgos y decisiones abiertas

1. **Valores calculados ausentes en un libro** (alto): si Excel nunca recalculó, las calificaciones automáticas
   (Presupuesto, Duración) pueden venir vacías. *Mitigación:* recalcularlas con los rangos del libro, o de los
   estándar con aviso, y probar con un libro sin valores guardados.
2. **Libros protegidos o con contraseña** (medio): la carpeta se llama «protegido». La protección de hoja se lee
   sin problema; un libro cifrado no. *Mitigación:* se lista como ilegible con motivo claro; spike al inicio con un
   libro real.
3. **Variantes del formato original** (medio): hoja «Archivo» posicional, columnas movidas, estados con texto libre.
   *Mitigación:* normalizar vocabulario conocido, tratar lo desconocido como «sin dato» con aviso, y declarar la
   lista de estados aceptados.
4. **Mismo proyecto en JSON y en libro** (medio): puede contarse doble o con autor distinto. *Mitigación:* regla de
   §2 y prueba dedicada.
5. **Rendimiento con muchos libros** (bajo/medio): leer `.xlsx` es lo más lento. *Mitigación:* caché por archivo y
   lectura en el proceso principal sin bloquear la ventana; medir con 30 libros.
6. **Seguridad del libro** (medio): archivo hostil (zip enorme, cifras absurdas). *Mitigación:* tope de tamaño y de
   filas, revisión de seguridad en el lector (nivel 2).
7. **Desvío de reglas** (medio): el Tablero y «Mis proyectos» deben coincidir siempre. *Mitigación:* golden común y
   cero lógica de reglas fuera del dominio.
8. **Dependencia de B y C** (medio): cambia el aspecto y el formato de lectura de los exportados. *Mitigación:* el
   orden de §6.

**Decisiones tomadas al planificar** (se anotan en `decisions.md`): dos lectores y un modelo; sin gráficos de
terceros; la caché vive en el proceso principal; sin base nueva.

**Decididas por el responsable el 2026-12-05:** se aprueba leer el JSON sin publicar un `.xlsx` (§2); el Tablero **sí** lleva «Imprimir o guardar como PDF» de la pestaña visible (impresión a PDF desde el proceso principal, sin dependencia nueva; se verifica en el e2e y la maquetación se fija en el boceto).

**Abierta, para el responsable:** libros reales de `Proyecto.zip` para un fixture
anonimizado, si se quiere uno más fiel que los sintéticos.
