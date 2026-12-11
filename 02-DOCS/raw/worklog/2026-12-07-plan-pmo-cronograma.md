# Worklog — plan, tareas y analyze de pmo-cronograma — 2026-12-07

- Hecho: plan `02-DOCS/wiki/sdd/plans/pmo-cronograma.md` §0–§7, aprobado tal cual por el responsable (D-1 a D-12, con los textos D-10 definitivos). Se añadieron *Tasks* T301 a T364 (64 tareas), la cobertura CR-01 a CR-50, el *Review Workload Forecast* y las *Revisiones*. Análisis en `02-DOCS/wiki/sdd/analysis/pmo-cronograma.md`. Aprobación registrada en `decisions.md`; plan y análisis indexados en `index.md`. Sin commit ni push.
- Comprobado: `rsc risk` corrido sobre las rutas previstas de cada tarea. Da tier 2 a T318 (migrations) y T340 (auth). T319 y T343 suben a tier 2 por indicación del responsable. Hay 6 tareas en tier 0 y 54 en tier 1. Un script confirma que cada CR tiene al menos una tarea, que cada tarea traza a un CR y que el grafo de dependencias no tiene ciclos. Archivos en UTF-8 sin BOM y con LF.
- Decisiones: los ID de las tareas son estables, y el orden lo fija *Depends-on* (T353 espera a T355). Las tareas que tocan `api.ts` van en serie: T305 → T307 → T319 → T327 → T328 → T329 → T348 → T350. G2 (T331) bloquea D, E2 y T359.
- Honesto: `rsc` clasifica por el contenido actual, así que los archivos nuevos salen `default`. `implement` debe recalcular el tier. El analyze da PASA con 3 MEDIUM sin corregir, como pidió el responsable:
  - el done-check de T308 no casa con `async`;
  - CR-45 choca con Q-5 si el libro real trae logo;
  - faltan *Interfaces* en T338, T352, T354, T355 y T359.
- Abierto: el responsable decide M-1 a M-3. Sigue pendiente el libro 25 real (P-1).
- Siguiente: `implement` del bloque A, cuando el responsable acepte o corrija M-1 y M-3.
- Correcciones posteriores (mismo día, por orden del responsable): M-1, M-3, L-1, L-2 y L-5 corregidos en plan y tareas; tarea nueva T365 (arranque ≤ 5 s con migración y respaldo); M-2 anotado como R12 antes del bloque F. Total 65 tareas; cobertura y ciclos comprobados de nuevo.
