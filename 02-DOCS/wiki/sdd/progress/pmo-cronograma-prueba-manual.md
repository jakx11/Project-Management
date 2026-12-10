# Prueba manual del responsable — pmo-cronograma (T363)

**Estado:** `hecha el 2026-12-09 — veredicto: pasa` (dicho por el responsable en la conversación; anotado por Claude).

**Qué necesitas:** una **copia** de tu carpeta de datos de la app (no la original), el libro 25 real (el que traiga
tu equipo; si tiene logo o imágenes, mejor: es la duda P-1/R12) y un equipo **sin internet** (modo avión o cable
fuera).

| # | Paso | Resultado esperado | CR | ¿Pasa? |
|---|---|---|---|---|
| 1 | Abre la app con la copia de la base que ya trae hitos y % capturados a mano. | Abre en 5 s o menos; junto a la base hay un archivo `pulse.antes-v3-AAAA-MM-DD-HHMMSS.db`; los hitos y el % que tenías siguen visibles como «Referencia (capturado a mano)». | CR-18 | |
| 2 | Cierra y abre otra vez. | No aparece otro respaldo; abre igual de rápido. | CR-18 | |
| 3 | En un proyecto con hitos de referencia, pestaña Cronograma → «Importar cronograma desde Excel» con el libro 25 real. | Vista previa en español, sin rutas técnicas; si el libro trae imágenes, anota si la app lo lee o lo rechaza (P-1). | CR-35, CR-37 | |
| 4 | Aplica la importación. | Tareas e hitos del libro aparecen; el avance global se calcula; el Tablero (tras publicar) usa los hitos del cronograma. | CR-37 | |
| 5 | «Deshacer importación». | El cronograma y el Tablero vuelven a como estaban. | CR-34 | |
| 6 | En cada vista (Tabla, Resumen, Fechas clave, Gantt): «Imprimir o guardar como PDF». | PDF en horizontal con nombre del proyecto, fecha de corte y versión de la línea base. | CR-27 | |
| 7 | Con el equipo sin internet, repite 3 a 6. | Todo funciona igual. | CR-50 | |
| 8 | Pon el libro 25 real en la carpeta del equipo y abre el Tablero → Datos. | El libro sale como «Libro de cronograma» (no como ilegible), sin aviso. Anota qué pasa si trae logo (R12: CR-45 frente a Q-5). | CR-45 | |

**Respuestas a P-1..P-9 que resolvió el libro real:** el responsable dijo que fue «correcto», sin detalle por pregunta.
**Libro 25 real:** traía logo y la app lo leyó como libro de cronograma (confirmado por el responsable el 2026-12-10). **R12 cerrado:** CR-45 se cumple con el libro real; la regla del lector «con imagen → no se pudo leer» (Q-5) no bloqueó a este libro. Queda como nota que un libro con imágenes mucho más pesadas sí podría rechazarse por los topes de tamaño.

**Veredicto del responsable:** pasa — fecha: 2026-12-09 (los 8 pasos, según el responsable).
