### Reporte de validación: T014

- **Veredicto**: PASS
- **Ejes**:
  - Spec (`spec.md`): OK
  - Contrato (`openapi.yaml`): N/A *(sin llamadas HTTP directas en `authGuard`; el test de `401` valida la integración con `apiInterceptor` sobre `${apiBase}/logout`)*
  - Constitución (`constitution.md`, versión leída: 1.5.0): OK
  - Gates ejecutables: OK *(E2E Playwright no ejecutado por el script por defecto: `SKIP_ENV`)*
- **Evidencia revisada**:
  - `src/app/core/auth/auth.guard.ts`: sin cambios vs `HEAD`; usa `SessionService.getValidSession()` y `Router.createUrlTree(['/login'])`.
  - `src/app/core/auth/auth.guard.spec.ts`: +40/-4 líneas vs `HEAD`. Los 4 tests de `T006a` se conservan intactos y se añadieron:
    - Expiración exacta en el límite (`now + 3_600_000`) → `UrlTree` `/login`, `session() === null`, `isAuthenticated() === false`.
    - Expiración tras disparar el temporizador (`useFakeTimers` + `advanceTimersByTime`) → `UrlTree` `/login`, `session() === null`.
    - Limpieza en `afterEach` con `try`/`finally` (`sessions.clear()`, `jest.useRealTimers()`, `jest.restoreAllMocks()`).
  - `& 'C:\Program Files\Git\bin\bash.exe' scripts/verify-all.sh`: exit `0` — ESLint OK, Jest **13/13 suites, 138/138 tests**, Build web SSR `Initial total: 465.03 kB`, Build Android `Initial total: 430.24 kB`.
- **Hallazgos**:
  - `[MINOR]` **Exactitud documental (`impl-report.md`)** — `specs/001-registro-asistencia/reviews/T014/impl-report.md:11-13`: lista `git status --short` acotado a los archivos de T014 omitiendo cambios preexistentes del entorno. No bloqueante.
  - `[SKIP_ENV]` **Pruebas E2E Playwright** — `scripts/verify-all.sh` sin `--with-e2e`.

- **Nota de cierre (`leader`)**: Cerrada como `[X] T014` el 2027-01-01 tras veredicto `PASS` en contexto limpio.
