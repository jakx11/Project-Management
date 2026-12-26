---
status: aprobado por el usuario el 2026-12-25, implementación en autopiloto
date: 2026-12-25
spec: ../specs/cambios-2-3.md
base: refs/heads/claude/plantas-reporte-98965f (2.2.0)
---

# Plan — Cambios de la revisión (2.3.0)

## Enfoque

- **Un módulo nuevo y puro para el árbol** (`modules/pmo/schedule/tree.ts`): padre de un código, nivel,
  orden natural, siguiente código, hojas y cálculo de los padres. Sin campo nuevo: la jerarquía sale
  del código.
- **Los valores calculados se guardan en la tarea padre** al editar, importar y guardar. Así Excel, la
  copia publicada y las pantallas leen lo mismo. La duración del padre sale de sus fechas calculadas.
- **Solo las hojas cuentan** en avance, fases, pasos, conteos, hitos porcentuales, salud, portafolio y
  cumplimiento de transferencia.
- **Sin cambios de base de datos ni de formato** de la copia publicada.
- Transferencia: renumerar es una función pura sobre los puntos en el orden visible; los puntos de
  plantilla se reconocen por su texto, no por su número.
- Deshacer: se guarda en memoria el cronograma anterior; cualquier otro cambio lo descarta.
- Textos: primero términos y fechas (con alias de importación), después tono y gramática, pantalla por
  pantalla, registrando cada cambio en la tabla antes/después.

## Riesgos

| Riesgo | Cómo se controla |
|---|---|
| Doble conteo mueve la salud de los proyectos | T03: un cronograma sin subtareas da los mismos resultados que en 2.2 |
| Libros 2.2 que dejan de importar | T07 y T10: alias de encabezados y prueba con un libro 2.2 |
| Cientos de textos y unas 110 pruebas que los afirman | T10 y T11 separadas, con la suite completa al final de cada una |
| `texts.ts` fijado al boceto | T10 actualiza el boceto en el mismo commit |

## Tareas (en orden, una sola sesión escribe)

| Id | Tarea | Criterios | Riesgo | Hecho cuando |
|---|---|---|---|---|
| T01 | Reproducir y arreglar la figura que tapa el nombre | CR-15 | 0 | Captura en ancho mínimo con 60 caracteres, antes y después |
| T02 | Árbol de tareas: códigos, niveles, orden, hojas, cálculo de padres | CR-02, 04, 05, 06 | 1 | Pruebas del módulo, incluido `M-2` antes de `M-10` y diez niveles |
| T03 | Cálculos que usan solo hojas | CR-06 | 2 | Pruebas de cada consumidor; sin subtareas no cambia nada |
| T04 | Operaciones: agregar tarea y subtarea, renombrar rama, borrar rama, primera y última subtarea | CR-01, 02, 09b, 10 | 1 | Pruebas de cada transición |
| T05 | Pantalla del cronograma: botones, tarea activa, «¿A qué tarea…?», sangría, padres calculados, Gantt e impresión | CR-01–05 | 1 | Pruebas de interfaz y de extremo a extremo, en proyecto y planta |
| T06 | Confirmación con cuenta de subtareas y «Deshacer» | CR-08, 09, 10 | 1 | Deshacer deja datos idénticos; cancelar no borra |
| T07 | Excel y copia compartida con tres niveles | CR-07, 14 | 2 | Ida y vuelta sin cambios; libro 2.2 importado completo |
| T08 | Renumeración de transferencia | CR-11, 12 | 2 | Sin huecos; los puntos de plantilla se siguen reconociendo |
| T09 | Aviso rojo suave y lista de complejidad plegable | CR-17, 18 | 0 | Pruebas de interfaz |
| T10 | Términos y fechas: Verificación, Dependencia, Próximo paso, hitos, datos del proyecto, borrado | CR-13, 14 | 2 | Prueba que falla si reaparece una etiqueta retirada |
| T11 | Usted, brevedad, mayúsculas, ortografía, mensajes en positivo | CR-19 | 1 | Tabla antes/después completa; prueba sin formas de tú |
| T12 | Texto justificado en pantalla, PDF e impresión | CR-16 | 0 | Capturas y PDF |
| T13 | Versión 2.3.0, capturas, guía e instalador | CR-20 | 0 | `entrega\PULSE PMO 2.3.0\` con instalador y guía |

## Cierre

Prettier, ESLint sin advertencias, tipos, suite completa y extremo a extremo; panel de tres revisores;
registro del panel; sin publicar ni unir a `main`. La tabla antes/después va en
`02-DOCS/wiki/sdd/progress/cambios-2-3-textos.md`.
