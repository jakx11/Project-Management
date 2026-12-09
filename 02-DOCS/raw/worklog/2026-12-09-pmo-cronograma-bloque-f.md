# 2026-12-09 · pmo-cronograma, bloque F (T355–T359)

El Tablero reconoce el libro de cronograma (`FileInfo.kind`, fila propia en Datos con su frase, sin ilegible ni aviso),
lleva el digest del cronograma de las copias v2 (`scheduleDigest`) y resuelve hitos y % vigentes al corte del Tablero
(`resolveVigentes`, dentro de todos los agregados y memorizado en la pantalla). Golden: con corte = hoy el Tablero da lo
mismo que «Mis proyectos». Rendimiento con 200 × 250: 1,5 s en frío; el digest por IPC pasa 1 MiB si hay 25 hitos por
proyecto (638 KiB con 13). Un revisor: 0 altos/medios, 1 bajo aceptado. R12 sigue abierto. Detalle y traspaso a G:
`02-DOCS/wiki/sdd/progress/pmo-cronograma.md`. Sin commit, a la espera de «Apruebo y commit».
