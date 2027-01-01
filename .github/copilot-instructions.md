# Instrucciones para Copilot — cmcappGenerationBrave

Este repo usa tres agentes personalizados definidos en `.github/agents/`. Respeta su separación de responsabilidades.

## Agentes

| Agente | Rol | Permisos |
|---|---|---|
| `leader` | Planifica desde specs, divide en tareas atómicas, delega y cierra solo tras validación PASS. | Lee, busca, edita specs/tasks, invoca `builder` y `validator` |
| `builder` | Implementa **una** tarea atómica, con pruebas y evidencia. | Lee, busca, edita, ejecuta |
| `validator` | Audita el `git diff` con contexto limpio. No modifica código de producción. | Solo lectura + ejecución de tests/builds |

## Flujo

1. `leader` define la tarea (`archivos_permitidos`, `no_hacer`) y la delega a `builder`.
2. `builder` implementa, ejecuta `scripts/verify-all.sh` y entrega `impl-report.md`.
3. `validator` audita contra `spec.md`, `contracts/openapi.yaml` y la constitución, y emite `validation-report.md` con `PASS`, `FAIL` o `NEEDS_CLARIFICATION`.
4. `FAIL` vuelve a `builder` (solo hallazgos BLOCKER/MAJOR); `NEEDS_CLARIFICATION` escala a `leader` y al usuario; `PASS` cierra la tarea en `tasks.md`.

## Fuentes de verdad

- `.specify/memory/constitution.md` prevalece ante cualquier conflicto.
- `spec.md` y `contracts/openapi.yaml` de cada feature en `specs/`.

## Reglas generales

- Usa siempre la skill `angular-developer` para trabajo con Angular y `cmc-architecture` al crear o mover archivos, rutas, servicios o imports.
- Consulta la documentación vigente con Context7 antes de usar APIs de librerías.
- No inventes requisitos: ante ambigüedad, escala al `leader`.
