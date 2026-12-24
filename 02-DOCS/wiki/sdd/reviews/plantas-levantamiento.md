# Revisión · Plantas Nuevas · Levantamiento (2.0.0) · 2026-12-23

Nivel 2 (`REVIEW.md`: `src/main`, `src/shared`): panel de tres refutadores sobre `0f88962..f2b2829`.

| Lente | Hallazgos | Cierre |
|---|---|---|
| Corrección | 2 bloqueantes, 3 menores | ronda 1 (`62b72db`) |
| Seguridad y privacidad | 1 menor (regex cuadrática); sin datos personales en la plantilla | ronda 1 (`62b72db`) |
| Pruebas como evidencia | 4 bloqueantes, 4 menores (huecos de prueba) | ronda 1 (`8b828b4`) |

Ronda 2 (un revisor nuevo sobre las correcciones): 0 bloqueantes, 2 menores, cerrados en `779e820`.
`779e820` lo leyó la sesión principal; no pasó por un revisor nuevo.

## Evidencia
prettier, eslint y tsc limpios; vitest 3508 pasan, 7 omitidas; e2e 51 de 51; la app empaquetada arranca y muestra v2.0.0.

## Sin ejecutar o pendiente
- El `Setup.exe` no se ejecutó: falta probar la instalación sobre la 1.2.1.
- `npm audit` no se corrió (sin dependencias nuevas).
- Aprobaciones muestra dos casillas en «Firmado».
- A 1280 px la tabla de Fechas clave se desplaza de lado y corta «Estado».
- Una fecha clave recuperada que el Levantamiento no tiene se borra escribiéndola allí y vaciándola.
- Falta la revisión humana de `src/main`, `src/preload` y `src/shared` antes de fusionar.
- Verificación humana de boceto y pantallas (review-after).
