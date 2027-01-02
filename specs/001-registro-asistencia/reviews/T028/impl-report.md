# Informe de Implementación — T028

## Resumen
Se implementó en `AttendanceFacade` la generación SSR-safe de `Asistencia.attendanceCode` (`generateAttendanceCode`, longitud por defecto `6`, alfabeto sin caracteres ambiguos validado contra `ATTENDANCE_CODE_PATTERN`), el helper puro `isAttendanceCodeConflict` para diferenciar errores HTTP `409` por código en uso de ingresos/salidas duplicados, las signals readonly de ingreso (`checkInStatus`, `checkInError`, `confirmedAttendance`), `resetCheckInState()` y `submitCheckIn(childId, deliveryContactId, codeGenerator?)` con protección contra doble envío, reintento automático hasta `MAX_CODE_RETRIES = 5` generando códigos únicos (case-insensitive) ante conflicto de código y parada inmediata con refresco de estado ante ingreso duplicado.

## Archivos modificados
- `src/app/features/attendance/data/attendance.facade.ts` (`+339 / -2` líneas; `718` líneas totales tras el cambio)
- `src/app/features/attendance/data/attendance.facade.spec.ts` (`+348 / -0` líneas; `1287` líneas totales tras el cambio, preservando íntegramente los tests de T020 y T022)
- `specs/001-registro-asistencia/reviews/T028/impl-report.md` (nuevo)

Nota de git (`git status --short` / `git diff --stat`): al ejecutar la inspección posterior a las pruebas, los cambios de `attendance.facade.ts` y `attendance.facade.spec.ts` ya habían quedado incluidos externamente en el commit `2c865c0cae0bdfada66fc391b0510ea9d01bfb9e` (`avance de aplicacion`, `Sat Jan 2 00:12:37 2027 -0500`), por lo que el `git diff` contra `HEAD` en dichos archivos aparece vacío. Este agente no ejecutó `git commit` ni `git push`.

## Referencias consultadas
- `.specify/memory/constitution.md` (v1.5.0: Principios I, V, VI, VII, VIII)
- **Context7 MCP** (`context7_context7`):
  - `resolve-library-id`: `Angular` → `/websites/angular_dev`
  - `query-docs` (`/websites/angular_dev`): `HttpErrorResponse handling PUT request retry and HttpTestingController` (manejo de `HttpErrorResponse`, errores de red con `status: 0` y `ProgressEvent`, `flush()`, `match()`).
  - `query-docs` (`/websites/angular_dev`): `signal asReadonly update service state management` (exposición readonly de signals privados en servicios y actualizaciones reactivas sin `effect()`).
- `.agents/skills/angular-developer/SKILL.md` y referencias `signals-overview.md`, `http-client.md`.
- `.agents/skills/cmc-architecture/SKILL.md` (respeto de fronteras `features/attendance/data/` → `@core/http`, `@shared/models`, imports relativos a `./check-in-validators`).
- `specs/001-registro-asistencia/spec.md` (US2-AS2, FR-006, FR-007, FR-011, Edge Cases).
- `specs/001-registro-asistencia/data-model.md` (`Asistencia.attendanceCode`).
- `specs/001-registro-asistencia/contracts/openapi.yaml` (`PUT /save-attendance`).

## Detalles de implementación
- Constantes y helpers exportados en `attendance.facade.ts`:
  - `ATTENDANCE_CODE_LENGTH = 6`
  - `MAX_CODE_RETRIES = 5`
  - `generateAttendanceCode(length = ATTENDANCE_CODE_LENGTH): string` con alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (32 caracteres, sin `0/O/1/I`), validado con `ATTENDANCE_CODE_PATTERN` (`./check-in-validators`), usando `globalThis.crypto?.getRandomValues` con fallback `Math.random` si no existe `crypto` (SSR-safe).
  - `isAttendanceCodeConflict(error: HttpErrorResponse): boolean` que exige `status === 409`, inspecciona únicamente `error?.error?.error` normalizado en minúsculas sin tildes, coincide con `\b(codigo|code)\b` y excluye patrones de entrada/ingreso/salida ya registrada o duplicada.
- `AttendanceFacade`:
  - Signals readonly: `checkInStatus` (`'idle' | 'submitting' | 'success' | 'error' | 'offline'`), `checkInError`, `confirmedAttendance`.
  - `resetCheckInState()` incrementa `checkInVersion` para descartar respuestas en vuelo y limpia los tres signals.
  - `submitCheckIn(childId, deliveryContactId, codeGenerator?)`:
    - Bloquea envíos concurrentes cuando `checkInStatus() === 'submitting'`.
    - Mantiene un `Set<string>` en minúsculas de códigos intentados en la operación, con tope `MAX_CODE_GENERATION_ATTEMPTS = 20` para evitar bucles infinitos.
    - En `200`, guarda `confirmedAttendance`, `checkInStatus = 'success'`, `checkInError = null`, y actualiza en memoria `selectedChild`/`selectedChildEligibility` y `searchResults` cuando coincide `childId`.
    - En `409` con `isAttendanceCodeConflict(error)` y `attempt < MAX_CODE_RETRIES`, reintenta automáticamente con un código nuevo distinto (case-insensitive).
    - En `409` de código al agotar `MAX_CODE_RETRIES`, fija `checkInStatus = 'error'` con mensaje claro en español.
    - En `409` por entrada repetida (o no-código), no reintenta, fija `checkInStatus = 'error'` con mensaje claro en español y dispara `loadChildById(childId)` si coincide `selectedChild`, o recarga silenciosa de `/daily-attendance` para actualizar `inClass`/`eligibility` en `searchResults`.
    - Mapea `0` a `offline` (`"Sin conexión a internet. Verifica tu conexión e intenta nuevamente."`) y `400`/`401`/`403`/`404`/`429`/`500`/`502` a mensajes claros en español sin exponer detalles técnicos ni secretos.

## Evidencia de verificación
Comando ejecutado: `& 'C:\Program Files\Git\bin\bash.exe' scripts/verify-all.sh` (exit code `0`, duración `24s`):
- **ESLint (`npm run lint`)**: PASS (`eslint .`, sin errores ni advertencias).
- **Jest (`npm test -- --ci`)**: PASS (`Test Suites: 15 passed, 15 total`, `Tests: 268 passed, 268 total`, `6.917 s`). Incluye cobertura en `attendance.facade.spec.ts` para `generateAttendanceCode` (longitud 6, patrón, sin `crypto`, rango 1..8), `isAttendanceCodeConflict` (español/inglés, duplicados y cuerpos malformados), éxito al primer intento, reintento case-insensitive ante `409` de código, parada tras `MAX_CODE_RETRIES`, no reintento y refresco ante `409` duplicado (`selectedChild` y `searchResults`), errores `400`/`403`/`404`/`429`/`500`/`502`, error de red `0` (`offline`), bloqueo de doble envío, `resetCheckInState()` y entradas vacías.
- **Build web SSR (`npm run build`)**: PASS — `Initial total: 465.03 kB` (raw, `122.92 kB` transfer estimado; dentro del presupuesto `<= 500 kB`).
- **Build Android (`npm run build:android`)**: PASS — `Initial total: 430.24 kB` (raw, `112.33 kB` transfer estimado; dentro del presupuesto `<= 500 kB`).
- **Playwright (`npm run test:e2e`)**: `SKIP_ENV` (no ejecutado por el flujo estándar de `scripts/verify-all.sh` sin `--with-e2e`; tarea de capa de datos sin cambios de UI).

## Riesgos, supuestos o bloqueos
- **Commit externo concurrente**: los cambios en `attendance.facade.ts` y `attendance.facade.spec.ts` quedaron registrados en `2c865c0cae0bdfada66fc391b0510ea9d01bfb9e` mientras corría el gate (no ejecutado por este agente). `validator` deberá inspeccionar ese commit si desea ver el diff respecto al estado previo.
- **Supuesto de clasificación de `409`**: `isAttendanceCodeConflict` depende del texto de `error.error.error` porque `contracts/openapi.yaml` no define códigos de error estructurados diferenciados para `PUT /save-attendance`. Se cubrieron variantes en español e inglés normalizadas sin tildes y excluyendo explícitamente duplicados de entrada/ingreso/salida.
- **Bloqueos**: ninguno.
