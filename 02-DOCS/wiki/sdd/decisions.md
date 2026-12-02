# Decisiones del proyecto (SDD)

Registro append-only. Cada entrada: fecha, decisión, opciones consideradas, porqué.

## 2026-12-02 — Base de la constitución v1.0.0 (ratificada)

| Decisión | Elegida | Opciones consideradas | Porqué |
|----------|---------|-----------------------|--------|
| Tecnología de la app | Electron + React + TypeScript | Tauri + React; .NET WPF/WinUI | Reutiliza los artefactos HTML/React hechos en chats de Claude; sin Rust; instalador Windows. |
| Archivo de intercambio | Excel `.xlsx` con hoja oculta `_meta` | JSON versionado; JSON + Excel | Legible y editable por el equipo. Riesgo de ediciones manuales mitigado con `_meta`, validación y errores visibles. |
| Dashboard del portafolio | Vista dentro de la app, leyendo la carpeta sincronizada con OneDrive | Power BI; página web aparte | Sin licencias extra ni infraestructura; sin credenciales. Contra: solo lo ve quien tiene la app. |
| Idioma | Interfaz, docs y commits en español; código en inglés | Todo en español | Las librerías y herramientas esperan identificadores en inglés. |

## 2026-12-02 — Control de versiones y revisión obligatoria

| Decisión | Elegida | Opciones consideradas | Porqué |
|----------|---------|-----------------------|--------|
| Control de versiones | `git init` con rama `main` | Sin git | Los controles de commit, revisión y entrega del harness requieren git. |
| Revisión obligatoria | `.rsc/sello-config.json` activo (`enabled: true`), con nivel 2 en `src/main/`, `src/preload/`, `src/shared/schema/` y configuración del instalador | Solo informativo en `REVIEW.md` | Lo que está en `REVIEW.md` como "siempre una persona" debe aplicarse, no solo listarse. |
