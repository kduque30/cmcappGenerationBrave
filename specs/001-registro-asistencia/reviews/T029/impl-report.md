# Informe de implementación — T029

## Resumen
Se creó `ChildCreationApiService` en `src/app/core/http/` para `POST /create-child-with-contact` y `POST /create-contact`, reutilizando `HttpClient` y `API_BASE_URL` (sin leer `environment`) con sus pruebas Jest completas junto al interceptor `apiInterceptor`. En `AttendanceFacade` se añadió el flujo `createContact` con señales readonly, bloqueo de doble envío y de límite local de 10 contactos, mapeo de errores `400`/`401`/`403`/`409`/`429` y recuperación ante fallos inciertos (`status === 0` o `status >= 500`) consultando `GET /search-children?searchId=<childId>` sin reintento automático, junto con `confirmManualRetryCreateContact()`, `dismissUncertainContact()` y `resetCreateContactState()`.

## Archivos modificados
Archivos creados y modificados en T029:
- Nuevo: `src/app/core/http/child-creation-api.service.ts`
- Nuevo: `src/app/core/http/child-creation-api.service.spec.ts`
- Nuevo: `specs/001-registro-asistencia/reviews/T029/impl-report.md`
- Modificado: `src/app/features/attendance/data/attendance.facade.ts` (`+231`)
- Modificado: `src/app/features/attendance/data/attendance.facade.spec.ts` (`+363 / -1`)

Salida de `git diff --stat` (archivos modificados por T029):
```text
 .../attendance/data/attendance.facade.spec.ts      | 363 ++++++++++++++++++++-
 .../features/attendance/data/attendance.facade.ts  | 231 +++++++++++++
 2 files changed, 593 insertions(+), 1 deletion(-)
```

Salida de `git status --short` (previa a escribir este informe):
```text
 M specs/001-registro-asistencia/tasks.md
 M src/app/features/attendance/data/attendance.facade.spec.ts
 M src/app/features/attendance/data/attendance.facade.ts
?? specs/001-registro-asistencia/reviews/T028/
?? src/app/core/http/child-creation-api.service.spec.ts
?? src/app/core/http/child-creation-api.service.ts
```
*(Nota: `tasks.md` y `reviews/T028/` ya estaban presentes antes de iniciar T029 y no fueron modificados por esta tarea.)*

## Referencias consultadas
- **Constitución**: `.specify/memory/constitution.md` (v1.5.0).
- **Context7 MCP**: `resolve-library-id("Angular")` → `/websites/angular_dev`; `query-docs` sobre `HttpClient`, `HttpTestingController`, `provideHttpClientTesting`, `flush()` y simulación de errores de red (`req.error(new ProgressEvent(...))`, status `0`).
- **angular-developer**: `.agents/skills/angular-developer/SKILL.md` y referencias `http-client.md`, `creating-services.md` y `signals-overview.md`. *(Se mantuvo `@Injectable({ providedIn: 'root' })` conforme al handoff y la convención del repositorio.)*
- **cmc-architecture**: `.agents/skills/cmc-architecture/SKILL.md` (fronteras entre `core/http`, `shared/models` y `features/attendance/data`).
- **Especificaciones y contratos**: `specs/001-registro-asistencia/spec.md` (US2-AS3, FR-009, Edge Cases), `specs/001-registro-asistencia/plan.md` (decisión aprobada T029), `specs/001-registro-asistencia/data-model.md`, `specs/001-registro-asistencia/contracts/openapi.yaml` (`/create-child-with-contact`, `/create-contact`, `/search-children`).

## Evidencia de verificación
Comando ejecutado: `& 'C:\Program Files\Git\bin\bash.exe' scripts/verify-all.sh` (exit code `0`):
- **ESLint y fronteras de imports (`npm run lint`)**: OK (`eslint .` sin errores ni warnings).
- **Pruebas unitarias (`npm test -- --ci`)**: OK (`Test Suites: 16 passed, 16 total`, `Tests: 300 passed, 300 total`, `Time: 7.256 s`). Incluye `child-creation-api.service.spec.ts` (bearer vía `apiInterceptor`, `200`, `400`, `401` con limpieza de sesión, `403`, `409`, `429`, `502` en ambos endpoints) y los casos nuevos de `createContact` y recuperación en `attendance.facade.spec.ts` (éxito con recarga y `onSuccess`, bloqueo local a los 10 contactos, bloqueo de doble envío en `submitting`/`checking`, `409` por teléfono duplicado / límite 10 / ambigüedad / conflicto genérico, `400`/`401`/`403`/`429`, fallos inciertos `status 0`, `500` y `502` sin reintento automático con verificación vía `/search-children?searchId=<childId>`, fallo de la verificación de recuperación, `confirmManualRetryCreateContact`, `dismissUncertainContact` e invalidación con `resetCreateContactState`).
- **Build web SSR (`npm run build`)**: OK — `Initial total: 465.03 kB` (transferencia estimada `122.92 kB`, dentro del presupuesto `<= 500 kB`), `Prerendered 0 static routes`.
- **Build Android (`npm run build:android`)**: OK — `Initial total: 430.24 kB` (transferencia estimada `112.33 kB`, dentro del presupuesto `<= 500 kB`).
- **Playwright (`npm run test:e2e`)**: `SKIP_ENV` — no ejecutado porque `scripts/verify-all.sh` se corrió sin `--with-e2e` (tarea de servicio HTTP + facade sin cambios de UI).

## Riesgos, supuestos o bloqueos
- **Supuesto**: el refresco de `selectedChild.contacts` tras `200 { contact_id }` (`GET /search-children?searchId=<childId>`) se ejecuta en segundo plano con `catchError(() => of(null))` para no bloquear `onSuccess(contact_id)` ni revertir un alta ya confirmada si falla la recarga. Está protegido con `childLoadVersion` para evitar sobrescrituras si entretanto se invoca `loadChildById`.
- **Supuesto**: la verificación de límite local (`>= MAX_CHILD_CONTACTS`) se evalúa únicamente cuando `selectedChild()?.id === request.childId`; para otro `childId` o sin niño seleccionado delega la validación al backend.
- **Riesgo menor**: si `createContact` falla con `401` durante la consulta de verificación de recuperación (`searchById`), `apiInterceptor` limpia la sesión y la facade deja `recoveryCheckFailed = true` y `createContactStatus = 'uncertain'`; la capa de ruta/UI deberá redirigir al login conservando los datos según el flujo general de expiración.
- **Bloqueos**: ninguno.
