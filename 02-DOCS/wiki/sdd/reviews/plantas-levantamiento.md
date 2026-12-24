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

## Panel de cierre (`f2b2829..fee3e9b`)

Tres refutadores nuevos sobre todo lo posterior al primer panel: **0 bloqueantes**.
Menores que quedan, sin corregir:
- Con un inicio ya posterior al COD (llegado por importación), no se puede guardar el Levantamiento hasta corregir una de las dos fechas; el borrador se conserva.
- Sin avance en el Checklist se respeta la fase elegida a mano, aunque CA-21 dice «Inicio» para el paso 1; el primer punto marcado la recalcula.
- Huecos de prueba: fallo al guardar los datos generales después de guardar el Levantamiento; fin planificado manual sin COD; mezcla del borrador de «Editar datos» con campos sincronizados; el recorrido e2e de teclado del cronograma ignora todo `tabindex="-1"`.
- Seguridad: la publicación deja el protocolo (plantilla y catálogo) en el repositorio público (S8); requiere la confirmación del responsable.
