# REVIEW.md — qué revisar primero en PMO App pulse

> Ratificado junto con la constitución v1.0.0 (`02-DOCS/wiki/sdd/constitution.md`).

## El resumen empieza con un conteo

Primera línea de toda revisión: «N hallazgos: X bloqueantes, Y menores». Luego el detalle.

## Cómo se ve una falla aquí

1. **Un archivo Excel que el portafolio no puede leer**: cambio de columnas u hojas sin subir la
   versión de esquema, sin migración o sin fixture nuevo.
2. **Un archivo inválido que se ignora en silencio** en la vista Portafolio.
3. **Un import cruzado** entre `src/modules/pmo/` y `src/modules/energy-plants/`.
4. **Electron inseguro**: `nodeIntegration`, `contextIsolation: false`, `sandbox: false`, o un
   `preload` que expone `fs`/`ipcRenderer` completos.
5. **Datos fuera del tenant**: cualquier `fetch`, telemetría o librería que llame a internet.
6. **Texto al usuario en inglés** o estatus comunicado solo con color.
7. **Pérdida de trabajo**: un formulario que no guarda borrador.
8. **Una versión entregada sin manual nuevo**: cada versión regenera el manual de usuario con `npm run manual`
   (sus textos están en `e2e/manual.manual.ts`) y lo entrega junto al instalador y la guía.

## Rutas que no se revisan

`node_modules/`, `dist/`, `out/`, `release/`, `coverage/`, `package-lock.json`, `fixtures/*.xlsx`
(se revisa la prueba que los usa, no el binario).

## Tope de observaciones menores

Máximo **3** por revisión; el resto se descarta.

## Rutas que siempre requieren a una persona

- `src/main/` y `src/preload/` (proceso principal y puente de Electron: seguridad).
- `src/shared/schema/` (esquema del Excel: rompe el portafolio de todo el equipo).
- Configuración del instalador y firma (`electron-builder.*`, `forge.config.*`).

> Se aplican mediante `.rsc/sello-config.json` → `risk.raise` (nivel de riesgo 2: panel completo
> de revisión). Si se cambia esta lista, se actualiza también ese archivo.
