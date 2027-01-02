# Informe de Implementación — T022

## Resumen
Se implementó `AttendanceFacade` (`@Injectable({ providedIn: 'root' })`) en `src/app/features/attendance/data/attendance.facade.ts` con signals readonly para búsqueda paginada de niños (10 por página), cruce obligatorio con `/daily-attendance` en fecha `America/Panama`, carga por `searchId` y carga/caché en memoria de `/relationship-types`. Se exportaron las constantes (`SEARCH_PAGE_SIZE`, `MAX_CHILD_CONTACTS`), tipos (`CheckInEligibility`, `ChildSearchEntry`) y helpers puros (`getPanamaTodayIsoDate`, `resolveCheckInEligibility`), y se ampliaron las pruebas Jest en `src/app/features/attendance/data/attendance.facade.spec.ts` preservando intactos los tests de contrato de T020 (corrigiendo únicamente el UUID duplicado `...0102` → `...0111` en el fixture de la página 2).

## Archivos modificados
Únicos archivos creados/modificados por T022 (dentro de `archivos_permitidos`):
- **Nuevo**: `src/app/features/attendance/data/attendance.facade.ts` (381 líneas)
- **Actualizado** (carpeta `src/app/features/attendance/data/` aún sin rastrear en git): `src/app/features/attendance/data/attendance.facade.spec.ts` (939 líneas; +570 / -2 líneas respecto al archivo de T020)
- **Nuevo**: `specs/001-registro-asistencia/reviews/T022/impl-report.md`

Nota: `git status --short` y `git diff --stat` muestran otros cambios previos en el workspace ajenos a T022 (`angular.json`, `specs/*`, `src/app/features/auth/*`, `src/app/core/*`, `src/app/shared/*`), los cuales **no** fueron modificados por esta tarea.

## Referencias consultadas
- `.specify/memory/constitution.md` (v1.5.0: Principios I–VIII).
- `.agents/skills/cmc-architecture/SKILL.md` (fronteras de capas, `@core/*`, `@shared/*`, imports relativos dentro de feature, signals en facade).
- `.agents/skills/angular-developer/SKILL.md` y referencias:
  - `references/signals-overview.md` (`signal()`, `.asReadonly()`)
  - `references/creating-services.md` (servicios singleton con `inject()` y exposición readonly)
- `specs/001-registro-asistencia/data-model.md`, `specs/001-registro-asistencia/spec.md`, `specs/001-registro-asistencia/contracts/openapi.yaml` (`/search-children`, `/daily-attendance`, `/relationship-types`), `specs/001-registro-asistencia/tasks.md` (T022).
- **Context7 MCP**:
  - `/websites/angular_dev`: patrones de `signal` / `asReadonly()`, `@Injectable({ providedIn: 'root' })` y `HttpErrorResponse`.
  - `/reactivex/rxjs`: comportamiento de `forkJoin` ante errores en observables internos (uso obligatorio de `catchError(() => of(null))` sobre `/daily-attendance` para no abortar `/search-children`).

## Evidencia de verificación
Comando ejecutado: `& 'C:\Program Files\Git\bin\bash.exe' scripts/verify-all.sh` (exit code `0`).

- **Lint (`npm run lint`)**: PASS (`eslint .`, sin errores ni advertencias).
- **Pruebas unitarias (`npm test -- --ci`)**: PASS — **15/15 suites, 237/237 tests** (`attendance.facade.spec.ts` en PASS).
- **Build web SSR (`npm run build`)**: PASS — **Initial total: 465.03 kB** (`<= 500 kB`; `main`: 451.18 kB, `styles`: 13.85 kB, prerendered 0 static routes).
- **Build Android (`npm run build:android`)**: PASS — **Initial total: 430.24 kB** (`<= 500 kB`; `main`: 416.39 kB, `styles`: 13.85 kB).
- **E2E (`npm run test:e2e`)**: SKIP_ENV (no ejecutado por `scripts/verify-all.sh` sin `--with-e2e`; fuera del alcance de T022 al ser solo facade de datos sin ruta/UI conectada aún).

## Riesgos, supuestos o bloqueos
- **Sin bloqueos.**
- **Supuestos implementados**:
  - La protección contra respuestas obsoletas usa contadores de versión (`searchVersion`, `childLoadVersion`, `relationshipTypesVersion`) en lugar de cancelar suscripciones HTTP, permitiendo que los flujos fuera de orden se ignoren limpiamente sin errores en `HttpTestingController`.
  - En `loadMoreResults()`, ante un fallo HTTP se conserva `searchStatus = 'ready'` y la lista ya cargada, poniendo `loadingMore = false` y exponiendo el mensaje en `searchError` para permitir reintento sin perder el estado visible.
  - En `loadRelationshipTypes(force = true)`, ante un fallo HTTP se actualiza `relationshipTypesStatus` (`'offline' | 'error'`) sin borrar datos previamente cacheados ni marcar como no cargado si ya existía caché válida.
  - `dailyLoadFailed` refleja el resultado de `/daily-attendance` tanto en `searchChildren` como en `loadChildById`.
- **Pendiente para tareas posteriores** (fuera del alcance de T022): `submitCheckIn` / generación de código (`T028`), `createContact` (`T029`), polling de Control de Puerta (`T043`) y validación de salida (`T049`).
