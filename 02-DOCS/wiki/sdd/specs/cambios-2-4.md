---
type: spec
title: Spec — Reportes, obligatorios y manual (2.4.0)
description: Qué cambia en la 2.4 según la revisión del usuario tras la 2.3 y cómo se comprueba.
tags: [sdd, spec]
timestamp: 2026-12-26T17:00:00Z
topic: sdd
slug: cambios-2-4
status: clarified
branch: claude/cambios-2-4-8813f1
---

# Spec — Reportes, obligatorios y manual (2.4.0)

> Análisis: `../analysis/cambios-2-4.md`. El usuario aprobó el boceto y las recomendaciones el
> 2026-12-26 («Aprobado»). Spec aprobada ese mismo día («Apruebo la spec»).

## Problem & why

No se sabe qué campos son obligatorios hasta que falla el guardado; «Mis proyectos» no sigue el orden
del ID; las pruebas no tienen fechas; el PDF se guarda sin poder verlo; los reportes no se pueden
explorar; y no hay un manual de uso.

## Cost of not building it

El equipo captura a ciegas, no puede dar seguimiento a cuándo se hacen las pruebas, guarda PDF que
tiene que repetir y depende de que alguien le explique la app.

## The cheapest alternative

Hacer solo los textos, los asteriscos, el orden y las tarjetas. No resuelve las fechas de pruebas, los
reportes ni el manual.

## Goals

- Ver de entrada qué es obligatorio.
- Dar fechas a las pruebas.
- Revisar un PDF antes de guardarlo y ofrecer el mismo reporte como HTML interactivo.
- Entregar con cada versión un manual visual al día.

## Non-goals / out of scope

- Una ficha completa de un proyecto en PDF o HTML: hoy no existe y no se crea.
- HTML de las actas para firma.
- Cambios en las exportaciones a Excel, salvo las dos columnas de fechas de las pruebas.
- Marcar como obligatorio lo que solo se necesita para clasificar o para aprobar un Punto de Control.
- Que las fechas de las pruebas cambien la salud del proyecto, los hitos o el avance.
- Editar datos desde el reporte HTML.

## Users & context

El equipo PMO y los gerentes de proyecto, que capturan en la app y comparten los reportes con personas
que no la tienen instalada.

## What the user can do

Crear y editar sabiendo qué es obligatorio; poner fechas a las pruebas; ver la vista previa de un PDF
y decidir si lo guarda; guardar un reporte como HTML y filtrarlo en un navegador.

## What result they get

Referencia aprobada: el boceto del 2026-12-26.

## What it must respect

- La app trata de usted.
- Los datos, copias publicadas y libros Excel de 2.0 a 2.3 se siguen abriendo e importando.
- El reporte HTML es un solo archivo, funciona sin internet y ningún dato capturado se puede ejecutar.
- Exportar no cambia nada en la app.
- Los módulos de proyectos y de plantas no se importan entre sí (principio 10 de la constitución).
- El repositorio es público: capturas y ejemplos solo con datos inventados, sin usuario de Windows.

## How it proves it

Pruebas automáticas por cada criterio, incluido un reporte HTML abierto en un navegador real con
textos maliciosos; capturas de las pantallas cambiadas; y el manual y la guía revisados antes de
entregar.

## Behaviour

- **Obligatorios:** asterisco rojo en la etiqueta y «* Campo obligatorio» una vez en cada formulario
  que tenga alguno.
- **Pruebas:** «Fecha programada» y «Fecha de ejecución», ambas opcionales.
- **Exportar reporte:** pregunta el formato. PDF abre la vista previa; HTML pide dónde guardarlo.
- **Actas:** sin pregunta de formato, van directo a la vista previa del PDF.
- **Alcance del HTML:** las pestañas del Tablero que hoy salen en PDF y el cronograma.

## Acceptance criteria

- **CR-01** El diálogo de proyecto nuevo dice «Cree un nuevo proyecto (con el nombre es suficiente para
  empezar).» y el texto «Con el nombre basta» no aparece en la app.
- **CR-02** Cada campo sin el que no se puede guardar o crear muestra el asterisco antes de intentar
  guardar, y su formulario muestra «* Campo obligatorio». Ningún campo opcional lo muestra.
- **CR-03** El asterisco no es la única señal: un lector de pantalla anuncia el campo como obligatorio.
- **CR-04** «Mis proyectos» abre ordenado por ID ascendente (`P-001`, `P-002`, `P-003`); al pulsar una
  columna, ordena por ella.
- **CR-05** Una tarjeta del checklist con varios pendientes dice «Faltan 4 puntos», con uno «Falta 1
  punto» y sin ninguno «✓ Lista».
- **CR-06** Puedo agregar, cambiar y vaciar las dos fechas de una prueba, y se ven en la lista.
- **CR-07** Las dos fechas se conservan al publicar, recuperar y exportar a Excel e importar.
- **CR-08** Una base, una copia publicada o un libro de 2.3 se abren con las fechas vacías y sin
  perder nada.
- **CR-09** Al pedir el PDF de cualquier reporte o acta, veo sus páginas antes de que se escriba un
  archivo.
- **CR-10** «Guardar PDF» pide dónde y guarda lo mismo que se vio; «Cerrar» no escribe nada.
- **CR-11** En el Tablero y en el cronograma, el botón de reporte pregunta PDF o HTML; en las actas no.
- **CR-12** El HTML abre sin internet, muestra los mismos datos que el PDF con los mismos filtros y
  fecha de corte, y permite buscar, filtrar y ordenar por columna.
- **CR-13** Un texto capturado como `<script>` o `<img onerror=…>` se ve como texto en el HTML.
- **CR-14** La entrega lleva el instalador, la guía de instalación y un manual de usuario.
- **CR-15** El manual cubre, con imágenes de la versión entregada: crear un proyecto y una planta,
  clasificar, Puntos de Control, cronograma, hitos, RAID, pruebas y beneficios, Tablero y reportes,
  transferencia y actas, importar y exportar Excel, y la carpeta del equipo.
- **CR-16** `REVIEW.md` exige que cada versión regenere el manual.

## Points to clarify

Ninguno. Decisiones asumidas:

- Lo que publique la 2.4 no lo lee la 2.3: las notas de la versión piden actualizar a todo el
  equipo a la vez.
- El manual es un archivo HTML, como la guía.
