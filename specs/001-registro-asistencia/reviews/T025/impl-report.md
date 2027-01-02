# Informe de implementación — T025

## Resumen
Se implementó la página standalone `CheckInStepTwoPage` (`OnPush`, Angular 22 Signals, Ionic 9 por subpath) para el paso 2 del registro de asistencia. La página valida el parámetro de ruta `:childId` contra `UUID_PATTERN` antes de llamar a `AttendanceFacade.loadChildById(childId)`, refresca datos en `ionViewWillEnter()` cuando existe un UUID válido y muestra `firstName`, `middleName`, `lastName`, `secondLastName` y `age` exclusivamente en solo lectura (`<dl>/<dt>/<dd>`, sin inputs editables, FR-008). Se añadieron 13 pruebas unitarias con `RouterTestingHarness` y mocks fieles a `contracts/openapi.yaml`.

## Archivos modificados
Archivos nuevos creados por T025 (verificados con `git status --short`):
- `src/app/features/attendance/pages/check-in-step-two/check-in-step-two.ts`
- `src/app/features/attendance/pages/check-in-step-two/check-in-step-two.html`
- `src/app/features/attendance/pages/check-in-step-two/check-in-step-two.css` (2772 bytes, `< 3 kB`)
- `src/app/features/attendance/pages/check-in-step-two/check-in-step-two.spec.ts`
- `specs/001-registro-asistencia/reviews/T025/impl-report.md`

No se modificó ningún archivo fuera de `archivos_permitidos`. En el árbol de trabajo ya existían cambios previos de otras tareas (`T023`/`T024`/`T028`/`T029` y `specs/001-registro-asistencia/tasks.md`):
```text
 specs/001-registro-asistencia/tasks.md             |   8 +-
 .../attendance/data/attendance.facade.spec.ts      | 363 +++++++++++-
 .../features/attendance/data/attendance.facade.ts  | 231 ++++++++
 .../check-in-step-one/check-in-step-one.spec.ts    | 654 +++++++++++++++++++++
 4 files changed, 1251 insertions(+), 5 deletions(-)
```

## Referencias consultadas
- `.specify/memory/constitution.md` (v1.5.0, Principios I, IV, V, VII)
- `.agents/skills/cmc-architecture/SKILL.md`
- `.agents/skills/angular-developer/SKILL.md` y referencias `components.md`, `navigate-to-routes.md`, `signals-overview.md`, `router-testing.md`
- **Context7 MCP**:
  - `/websites/angular_dev` (`takeUntilDestroyed` con `ActivatedRoute.paramMap` en contexto de inyección de componente standalone)
  - `/ionic-team/ionic-docs` (`ionViewWillEnter` y actualización por signals con `OnPush`/zoneless en Angular 22 + Ionic 9)
- `specs/001-registro-asistencia/spec.md` (FR-008)
- `specs/001-registro-asistencia/data-model.md` (`Niño.firstName`, `middleName`, `lastName`, `secondLastName`, `age`)
- `specs/001-registro-asistencia/contracts/openapi.yaml` (`GET /search-children?searchId=<uuid>`, `GET /daily-attendance`, `ChildSearchItem`, `DailyAttendance`, `DailyAttendanceEntry`)
- Archivos existentes del repositorio: `attendance.facade.ts`, `check-in-step-one.{ts,html,css,spec.ts}`, `request-state.{ts,html}`, `attendance-formatters.ts`, `child-search.ts`, `attendance.ts`, `eslint.config.mjs`

## Evidencia de verificación
- **CSS**: `check-in-step-two.css` = **2772 bytes** (`< 3 kB` / 3072 bytes).
- **TypeScript specs** (`npx tsc -p tsconfig.spec.json --noEmit`): **exit 0**, sin errores.
- **Gate completo** (`& 'C:\Program Files\Git\bin\bash.exe' scripts/verify-all.sh`): **exit 0** (`==> OK: todos los gates solicitados pasaron.`).
  - **ESLint (`npm run lint`)**: PASS, 0 errores.
  - **Jest (`npm test -- --ci`)**: PASS — `Test Suites: 17 passed, 17 total`, `Tests: 326 passed, 326 total`, `Time: 6.869 s` (incluye 13/13 en `check-in-step-two.spec.ts`).
  - **Build Web + SSR (`npm run build`)**: PASS — `Initial total`: **465.03 kB** (`<= 500 kB`, transfer estimado 122.92 kB), 0 rutas prerenderizadas.
  - **Build Android (`npm run build:android`)**: PASS — `Initial total`: **430.24 kB** (`<= 500 kB`, transfer estimado 112.33 kB).
  - **Playwright E2E (`npm run test:e2e`)**: `SKIP_ENV` — no ejecutado en este gate (el script `verify-all.sh` sin `--with-e2e` ejecuta solo los 4 gates anteriores y la ruta `/attendance/check-in/:childId` aún no se registra hasta la tarea de rutas).

## Riesgos, supuestos o bloqueos
- **Sin bloqueos**.
- En `CheckInStepTwoPage.constructor()`, `paramMap` dispara `loadChildById(rawId)` y, al entrar por primera vez vía Ionic `ion-router-outlet`, `ionViewWillEnter()` también refresca `loadChildById(currentChildId)` cuando es válido. Esto garantiza frescura al volver a una página cacheada (Principio V), replicando el patrón de `CheckInStepOnePage`.
- Con `RouterTestingHarness`, `ion-button` ejecuta la migración de atributos de accesibilidad (`aria-label`) hacia su botón interno en Shadow DOM tras `whenStable()`; las pruebas verifican el atributo tanto en host como en `shadowRoot`.
- La página queda lista para conectarse en `attendance.routes.ts` y ampliarse en `T026`/`T027` (selección/creación de contacto y envío de check-in). No se incluyó ninguna funcionalidad de `T026`/`T027` ni se modificaron archivos de rutas.
- Warning preexistente de `ts-jest` (`TS151001` sobre `esModuleInterop`) en Jest; no bloquea ni proviene de T025.
