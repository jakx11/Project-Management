# 2026-12-09 — pmo-cronograma, bloque G (T360–T365)

Rama `spec-pmo-proyecto`, sin commit. Sesión única, un revisor (pruebas como evidencia).

- T360 `e2e/cronograma.e2e.ts` (+ helpers): recorrido real sin red; CR-27, CR-34, CR-48, CR-49, CR-50.
- T361 fusión en las tres páginas `pmo/` (formato-excel-pulse, formato-lectura-portafolio, importacion-excel).
- T362 54 capturas fechadas + recorrido con teclado automatizado; diferencias con el boceto en el archivo de progreso.
- T365 arranque con migración v2→v3 y respaldo, ≤ 5 s (2,7–5,3 s; 2,9–3,5 s el segundo).
- Arreglados 4 e2e viejos que C/D habían roto (hitos de solo lectura, 31 operaciones).
- T363: lista preparada, falta el veredicto del responsable. T364: no hecho (depende de T363).
- Puertas verdes (vitest 2 614, tsc, eslint, prettier, e2e 45). Dos fallos de vitest por carga en una corrida, verdes solos.
- Incluye las notas sin commit del digest por IPC (`progress/pmo-cronograma.md`, `decisions.md`).
