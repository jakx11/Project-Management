# Worklog — pmo-proyecto, bloque 6 (T021–T029) — 2026-12-05

- Hecho: interfaz completa del módulo PMO (shell, Mis proyectos, proyecto, 6 secciones de captura, parámetros, recuperar/exportar), e2e con Electron real y 72 capturas. Un commit por tarea en la rama `spec-pmo-proyecto`.
- Comprobado: lint, tsc, 549 pruebas, cobertura de líneas 97 %, 6 e2e, `npm run package`.
- Decisión: T026 (tier 2) aprobada por la persona responsable el 2026-12-05 antes de su commit.
- Honesto: los commits intermedios comparten archivos (`App.tsx`, `renderer/api.ts`, css) asignados a su tarea de origen; solo el árbol final compila y está verificado.
- Abierto (cola de decisiones): Q1 `MigrationFailed` vs base más nueva; S2 subcarpeta tras `rebuild`; S2 unicidad de ID H/R/PR; vaciado de borrador al cerrar la ventana (CA-16).
- Pendiente manual: CA-20 (teclado), CA-24 (abrir Excel), CA-31 (sin internet), arranque del `.exe`.
