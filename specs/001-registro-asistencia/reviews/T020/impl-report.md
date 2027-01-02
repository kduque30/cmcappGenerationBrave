# Implementation Report: T020

## Resumen

Se agregaron pruebas unitarias de contrato HTTP en `src/app/features/attendance/data/attendance.facade.spec.ts` para `GET /search-children` (paginado con `limit <= 10` y segunda página usando `offset + data.length`, además de búsqueda directa por `searchId=<uuid>` sin `birthDate`) y `PUT /save-attendance` (`action: 'checkIn'` con código alfanumérico de 1–8 caracteres y respuesta `Attendance`). Las pruebas ejercitan `ChildSearchApiService`, `AttendanceApiService`, `SessionService` y `apiInterceptor` verificando el header `Authorization: Bearer <token>`, propagación de errores `400`, `401` (con limpieza de sesión), `404` (en `searchId`), `409` (entrada repetida hoy y código en uso), `429` y `502`, y `http.verify()` + `sessions.clear()` en `afterEach`. No se creó `attendance.facade.ts` (corresponde a `T022`).

## Archivos modificados

Archivos creados por `T020` (dentro de `archivos_permitidos`):

- `src/app/features/attendance/data/attendance.facade.spec.ts` (nuevo)
- `specs/001-registro-asistencia/reviews/T020/impl-report.md` (nuevo)

Nota sobre `git status --short` / `git diff --stat`: el árbol de trabajo ya contenía cambios previos de otras tareas/entorno; `T020` no modificó ninguno de los archivos preexistentes (verificado: `src/app/features/attendance/data/` aparece como `??` y `specs/001-registro-asistencia/reviews/T020/` se crea con este reporte).

## Referencias consultadas

- `.specify/memory/constitution.md` (v1.5.0, en particular Principio VII: Pruebas automatizadas, sin backend real y usando Jest).
- Context7 MCP (`context7_context7` -> `query-docs` sobre `/websites/angular_dev`): configuración de `provideHttpClient(withInterceptors([...]))` antes de `provideHttpClientTesting()`, `HttpTestingController.expectOne()`, `flush()` de respuestas y errores, y `http.verify()`.
- `.agents/skills/angular-developer/SKILL.md` y referencias `references/http-client.md` y `references/testing-fundamentals.md`.
- `.agents/skills/cmc-architecture/SKILL.md` y `eslint.config.mjs` (capas y fronteras de imports: `features/attendance/data/` solo importa de `@angular/*`, `@core/*`, `@shared/*`).
- `specs/001-registro-asistencia/contracts/openapi.yaml` (`/search-children`, `/save-attendance`, `CheckIn`, `Attendance`, `ChildSearchResult`, `ChildSearchItem`), `specs/001-registro-asistencia/data-model.md` y `specs/001-registro-asistencia/spec.md` (FR-005, FR-006, FR-007, FR-011).

## Evidencia de verificación

Comando ejecutado: `& 'C:\Program Files\Git\bin\bash.exe' scripts/verify-all.sh` (exit code `0`, duración `23s`):

- **Lint (`npm run lint` / `eslint .`)**: PASS sin errores ni advertencias.
- **Jest (`npm test -- --ci`)**: PASS — `Test Suites: 14 passed, 14 total`, `Tests: 170 passed, 170 total` (incluye `PASS src/app/features/attendance/data/attendance.facade.spec.ts`).
- **Build web SSR (`npm run build`)**: PASS — Browser `Initial total: 465.03 kB` (Estimated transfer: `122.92 kB`, presupuesto `<= 500 kB`). `Prerendered 0 static routes.`
- **Build Android (`npm run build:android`)**: PASS — `Initial total: 430.24 kB` (Estimated transfer: `112.33 kB`, presupuesto `<= 500 kB`).
- **E2E (`npm run test:e2e`)**: `SKIP_ENV` — no incluido en el script por defecto `scripts/verify-all.sh` ni requerido por el handoff de `T020`.

## Riesgos, supuestos o bloqueos

- **Observación de modelo (no bloqueante para T020)**: `ChildSearchItem` en `src/app/shared/models/child-search.ts` aún no declara la propiedad opcional `pickup_contact_id?: string` documentada en `specs/001-registro-asistencia/contracts/openapi.yaml` (solo presente con `searchId` cuando hubo retiro hoy; se omite si no aplica). No se modificó `src/app/shared/models/child-search.ts` por estar fuera de `archivos_permitidos`; considerar en la tarea que consuma `pickup_contact_id` desde `searchId`.
- **Advertencias preexistentes en Jest**: `ts-jest[config] (WARN) message TS151001` sobre `esModuleInterop` (preexistente en la configuración del proyecto; no bloquea ni falla la suite).
- **Bloqueos**: ninguno.
