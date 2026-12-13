# 2026-12-13 — pmo-transferencia-cierre, bloque F (T438–T443, T450)

Rama `claude/transferencia-bloque-f-2cc2ac`, salida de `origin/spec-pmo-proyecto` (`e717411`). Commits locales; sin push ni PR.

- T438: primer corte de rendimiento (200 copias v3): 1005 ms, dentro de la meta; no hace falta precalcular el digest.
- T439 a T441: `transferDigest`/`transferIssue` en el modelo, libro de transferencia reconocido en el Tablero y rechazado en la importación (`TransferBook`), fila de transferencia y filtro `readyToSign` en el agregador sin tocar salud ni nivel.
- T442, T443, T450: panel y chips en Portafolio, aviso de ilegible y etiqueta en Datos, medición final (1031 ms) y ficha de solo lectura en Proyecto.
- Entorno: un `index.lock` vacío en el gitdir del worktree (de un commit interrumpido) se retiró tras comprobar que no había proceso git.
