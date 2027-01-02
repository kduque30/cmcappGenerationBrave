### Reporte de validación: T029

- **Veredicto**: PASS
- **Ejes**:
  - Spec (`spec.md`): OK
  - Contrato (`openapi.yaml`): OK
  - Constitución (`constitution.md`, versión leída: 1.5.0): OK
  - Gates ejecutables: OK (`Playwright E2E`: `SKIP_ENV`)
- **Evidencia revisada**:
  - `src/app/core/http/child-creation-api.service.ts` (29 líneas): `HttpClient` + `API_BASE_URL`, `POST /create-child-with-contact` y `POST /create-contact`. `create-api-contract.spec.ts` intacto.
  - `src/app/core/http/child-creation-api.service.spec.ts` (235 líneas): pruebas HTTP con `apiInterceptor`.
  - `src/app/features/attendance/data/attendance.facade.ts` (949 líneas): sin reintento automático ante fallo incierto (`0` o `>= 500`); guarda borrador, transita `'checking'` → consulta `GET /search-children?searchId=<childId>` → `'uncertain'` exponiendo `recoveryContacts` y `recoveryCheckFailed`, exigiendo `confirmManualRetryCreateContact()`. Bloqueo de doble envío, límite local de 10 contactos y mapeo de `409`/`400`/`401`/`403`/`429`.
  - `& 'C:\Program Files\Git\bin\bash.exe' scripts/verify-all.sh`: exit `0` — ESLint OK, Jest **16/16 suites, 300/300 tests**, Build web SSR `Initial total: 465.03 kB`, Build Android `Initial total: 430.24 kB`.
- **Hallazgos**:
  - `[MINOR]` **Protección de concurrencia al actualizar `selectedChild` en recuperación** — opcional capturar `childLoadVersion`.
  - `[MINOR]` **Manejo de `401` durante verificación de recuperación** — cubrir redirección conservando formulario en `T010`.
  - `[SKIP_ENV]` **Playwright E2E** — diferido a `T031`/Fase 7.

- **Nota de cierre (`leader`)**: Cerrada como `[X] T029` el 2027-01-02 tras veredicto `PASS` en contexto limpio.
