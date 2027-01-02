# Impl Report — T014

## Resumen

Se confirmó que `src/app/core/auth/auth.guard.ts` ya cumple con el contrato requerido: utiliza `SessionService.getValidSession()` y retorna `true` o `Router.createUrlTree(['/login'])` sin invocar `router.navigate` ni `router.navigateByUrl` (sin cambios en producción). Se amplió `src/app/core/auth/auth.guard.spec.ts` manteniendo intactos los 4 casos existentes de `T006a`, añadiendo pruebas explícitas para la expiración exacta en el límite (`now + expiresIn * 1000`) y tras disparar el temporizador (`jest.useFakeTimers()` + `jest.advanceTimersByTime(...)`), y asegurando limpieza sin fugas (`sessions.clear()`, `jest.useRealTimers()`, `jest.restoreAllMocks()`) dentro de `try / finally` en `afterEach`.

## Archivos modificados

- `git diff --stat`:
  - `src/app/core/auth/auth.guard.spec.ts | 44 ++++++++++++++++++++++++++++++++----` (1 file changed, 40 insertions(+), 4 deletions(-))
- `git status --short`:
  - `M src/app/core/auth/auth.guard.spec.ts`
  - `?? specs/001-registro-asistencia/reviews/T014/impl-report.md`
- Sin modificaciones en `src/app/core/auth/auth.guard.ts` (ya cumplía los criterios de US1-AS3, US1-AS4, FR-001, FR-002 y Constitución v1.5.0 Principios III y IV).
- Sin cambios fuera de `archivos_permitidos` (`app.routes.ts`, `session.service.ts`, `api.interceptor.ts`, `auth.facade.ts`, `spec.md`, `plan.md`, `tasks.md`, `openapi.yaml` y `constitution.md` intactos).

### Cobertura en `src/app/core/auth/auth.guard.spec.ts`

1. `allows activation when a session is present` — sesión válida → `true` (existente).
2. `returns a login UrlTree when there is no session` — sesión ausente → `UrlTree` `/login` (existente).
3. `rejects a session exactly at the expiration boundary` — `now + 3_599_999` → `true`; `now + 3_600_000` (`now + expiresIn * 1000`) → `UrlTree` `/login`, `session() === null` e `isAuthenticated() === false` (nuevo).
4. `returns a login UrlTree after the expiration timer fires` — `jest.useFakeTimers()` + `jest.advanceTimersByTime(3_599_999)` → `true` y sesión aún presente; `+ 1` ms → `session() === null`, `isAuthenticated() === false` y `UrlTree` `/login` (nuevo).
5. `rejects an expired session before the timer fires or any API request is sent` — expiración con temporizador retrasado (`now + 3_600_001`) antes de disparar el timer → `UrlTree` `/login` y `session() === null` (existente).
6. `returns a login UrlTree after an API 401 clears the session` — HTTP `401` sobre la API propia limpia sesión y el guard devuelve `UrlTree` `/login` (existente).
7. `afterEach` verifica que `router.navigate`, `router.navigateByUrl` no se hayan llamado y `HttpTestingController.verify()`, y en bloque `finally` ejecuta `sessions.clear()`, `jest.useRealTimers()` y `jest.restoreAllMocks()` para evitar fugas de temporizadores o spies incluso ante fallos de aserción.

## Referencias consultadas

- **Context7 MCP**:
  - `@angular/router` (`/websites/angular_dev`): `CanActivateFn` y `Router.createUrlTree` — confirma que la redirección desde guards funcionales debe retornar `UrlTree` (o `RedirectCommand`) en lugar de llamar `router.navigate`.
  - `Jest` (`/websites/jestjs_io`): `jest.useFakeTimers()`, `jest.advanceTimersByTime()`, `jest.useRealTimers()` y `jest.clearAllTimers()`.
- **Skills**:
  - `.agents/skills/angular-developer/SKILL.md` y `.agents/skills/angular-developer/references/route-guards.md` (guards funcionales `CanActivateFn`).
  - `.agents/skills/cmc-architecture/SKILL.md` (ubicación en `src/app/core/auth/`, `authGuard` funcional y pruebas `*.spec.ts` junto al archivo con Jest).
- **Constitución y especificación**:
  - `.specify/memory/constitution.md` v1.5.0 (Principios III y IV).
  - `specs/001-registro-asistencia/spec.md` (US1-AS3, US1-AS4, FR-001, FR-002).
- **Versión instalada verificada**: `package.json` (`@angular/router: ^22.3.0`, `jest: ^30.5.2`, `jest-preset-angular: ^18.0.0`).

## Evidencia de verificación

Ejecución de `& 'C:\Program Files\Git\bin\bash.exe' scripts/verify-all.sh` (exit code `0`, duración `45s`):

- **`[1/4]` Lint y arquitectura de imports (`npm run lint` / `eslint .`)**: PASS (sin errores ni advertencias).
- **`[2/4]` Pruebas unitarias (`jest --ci`)**: PASS — `Test Suites: 13 passed, 13 total`, `Tests: 138 passed, 138 total` (incluye `PASS src/app/core/auth/auth.guard.spec.ts`). Nota: aparecen advertencias preexistentes `ts-jest[config] (WARN) message TS151001` sobre `esModuleInterop`, ajenas a T014.
- **`[3/4]` Build web SSR (`npm run build`)**: PASS — `Initial total: 465.03 kB` (transferencia estimada `122.92 kB`, presupuesto `<= 500 kB`). `Prerendered 0 static routes.`
- **`[4/4]` Build cliente Android (`npm run build:android`)**: PASS — `Initial total: 430.24 kB` (transferencia estimada `112.33 kB`, presupuesto `<= 500 kB`).
- **`npm run test:e2e`**: `SKIP_ENV` (no ejecutado por `scripts/verify-all.sh` sin `--with-e2e`; fuera del alcance requerido por el handoff de T014).

## Riesgos, supuestos o bloqueos

- **Bloqueos**: ninguno.
- **Riesgos**: ninguno detectado en `authGuard` ni en `auth.guard.spec.ts`. La limpieza de `sessions.clear()` y `jest.useRealTimers()` en `afterEach` elimina fugas de `setTimeout` reales que anteriormente quedaban activos tras pruebas con `sessions.start({ expiresIn: 3600 })`.
- **Supuestos**: `src/app/app.routes.ts` y la protección `RenderMode.Client` de rutas protegidas permanecen bajo el alcance de `T011`/`T006b` según el handoff.
