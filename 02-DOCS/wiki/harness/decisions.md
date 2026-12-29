# Harness decisions

- Accepted plan `40c11ac5e1acfe18aca770febfdc21bb990110e61200161aa7b2ff01afb4acd2`.
- Project kind: mixed.
- SDD: selected.

## 2026-12-07 — pmo-importacion: cierre y decisiones de proceso

- **Importación cerrada con reservas.** T238 PASA CON RESERVAS tras verify y review de cierre (0 bloqueantes). Reservas resueltas en `84e4be6`; las abiertas están en `02-DOCS/wiki/sdd/progress/pmo-importacion.md` y en el worklog `02-DOCS/raw/worklog/2026-12-07-pmo-importacion-cierre.md`. Detalle de diseño en `02-DOCS/wiki/sdd/decisions.md`.
- **Las e2e fijan la escala de pantalla a 1** (`--force-device-scale-factor=1` en `e2e/harness.ts`). Motivo: con pantallas al 175 % la ventana se recorta y cambia el diseño responsive, y las pruebas dejan de ser deterministas. Alternativa descartada: pedir al equipo que baje la escala de Windows.
- **Override de `tar` a `^8.1.5`** en `package.json` para cerrar el high del audit. Es solo de la cadena de build (`@electron/rebuild` → `node-gyp`); la 7.x no tiene corrección. Riesgo: `node-gyp` declara `^7.5.4`; verificar en un `make` real antes del instalador. No se usa `npm audit fix --force` (bajaría `exceljs` a 3.4.0).
- **Rollback de la feature:** revertir uno a uno los 8 commits de importación, no el diff del rango (incluye el icono y el merge de la base). Sin migración ni flag.
- **Pendiente humano:** T124 (Tablero con carpeta real, sin internet); borrar `diag.png` y `progress/img/pmo-fase-b-pantallas-antes/`.

## 2026-12-26 · 2.4.0
Entregada en rama `claude/cambios-2-4-8813f1`. Manual de usuario obligatorio en cada versión (`REVIEW.md`). Detalle en `02-DOCS/wiki/sdd/decisions.md`.

## 2026-12-28 — 2.6.0: historial del avance con migración
La 2.6.0 agrega la migración 8 y la copia publicada versión 6: el equipo actualiza a la vez y volver atrás pide el
respaldo previo. Detalle en `02-DOCS/wiki/sdd/verifications/reportes-gerencia-2026-12-28.md`.

## 2026-12-28 — Pantalla y reporte con el mismo cálculo
El Resumen del cronograma usa la función y los textos del reporte (`report/schedule-view.ts`); el reporte de
proyecto usa la ficha del portafolio. Detalle en `02-DOCS/wiki/sdd/specs/reportes-pantallas.md`.
