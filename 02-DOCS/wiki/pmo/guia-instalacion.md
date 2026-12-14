---
type: guide
title: Guía de instalación de PULSE PMO 1.0
timestamp: 2026-12-13
status: draft
---

# Guía de instalación de PULSE PMO 1.0

Para cada persona del equipo que usará la app. Se hace una vez por computadora. Toma unos 10 minutos.

## Lo que necesitas antes

- Una computadora con **Windows 10 u 11 de 64 bits**.
- **OneDrive** abierto con tu cuenta de la empresa.
- Acceso a la **biblioteca de SharePoint del equipo PMO** (si no lo tienes, pídelo a quien la administra).
- El archivo **`PULSE PMO-1.0.0 Setup.exe`** (lo reparte el responsable de la app).

No necesitas permisos de administrador, Excel ni internet para usar la app. Excel solo sirve para abrir los
libros que exportes, y un lector de PDF para las actas.

## Paso 1 — Sincronizar la carpeta del equipo con OneDrive

La app no se conecta a SharePoint por internet. Lee y escribe en una **carpeta normal de tu computadora** que
OneDrive mantiene igual a la de SharePoint. Por eso, primero esa carpeta tiene que existir en tu equipo.

1. Abre en el navegador la biblioteca de SharePoint del equipo PMO (por ejemplo «PMO TI Energía - Documentos»).
2. Pulsa **Sincronizar** en la barra de arriba. Si el navegador pregunta, acepta abrir OneDrive.
3. Espera a que OneDrive termine. En el Explorador de archivos, a la izquierda, aparece una carpeta con el
   nombre de la empresa; dentro está la biblioteca del equipo.
4. Comprueba que ves los archivos del equipo dentro de esa carpeta.

> Si en lugar de **Sincronizar** usas **Agregar acceso directo a Mis archivos**, también sirve: la carpeta aparece
> dentro de tu OneDrive. Lo importante es que exista en el Explorador.

## Paso 2 — Instalar la app

1. Haz doble clic en `PULSE PMO-1.0.0 Setup.exe`.
2. **Mientras el instalador no esté firmado por TI**, Windows puede mostrar «Windows protegió su PC». Pulsa
   **Más información** y luego **Ejecutar de todas formas**. Cuando TI lo firme, este aviso desaparece.
3. La app se instala sola, sin preguntas, y se abre. Queda un acceso directo «PULSE PMO» en el escritorio y en
   el menú Inicio.

## Paso 3 — Primera vez: elegir la carpeta del equipo

La primera vez, la app muestra **Primera vez · Configuración** con dos pasos.

1. **Elige la carpeta del equipo.** Pulsa **Elegir carpeta** y selecciona, en el Explorador, la carpeta del
   equipo que sincronizaste en el paso 1. Ahí la app publica una copia de solo lectura de cada proyecto, y de
   ahí leen el Portafolio y el Tablero los proyectos de todo el equipo.
2. **Tu subcarpeta** (opcional). Si el equipo ordena las copias por persona, pulsa **Elegir subcarpeta** y
   escribe tu nombre. Si no, pulsa **Publicar en la raíz**. Pregunta al responsable qué usa el equipo.

Listo. En la barra lateral verás **Carpeta del equipo · Conectada**.

## Si ya tenías proyectos en otra computadora

En la pantalla de inicio, cuando la carpeta esté lista, usa **Recuperar mis proyectos** para traer tus proyectos desde las
copias publicadas en la carpeta del equipo.

## Dónde quedan tus datos

- **Tus datos** se guardan dentro de la app, en tu perfil de Windows. No dependen de la carpeta del equipo.
- **La carpeta del equipo** solo recibe copias de solo lectura para que los demás vean tu avance.
- Si OneDrive se desconecta, la app sigue funcionando: verás **Carpeta del equipo · No disponible** y lo que
  captures se publica cuando la carpeta vuelva.

## Problemas frecuentes

| Ves esto | Qué hacer |
| --- | --- |
| «La carpeta del equipo no está disponible. Elígela o vuelve a conectar OneDrive.» | Abre OneDrive y revisa que esté conectado y sincronizando. Si moviste la carpeta, vuelve a elegirla. |
| «Windows protegió su PC» al instalar | Es porque el instalador aún no está firmado. **Más información → Ejecutar de todas formas.** |
| No ves los proyectos de los demás en el Portafolio | Espera a que OneDrive termine de sincronizar; revisa que elegiste la misma carpeta que el resto del equipo. |

## Desinstalar

**Configuración de Windows → Aplicaciones → Aplicaciones instaladas → PULSE PMO → Desinstalar.**
