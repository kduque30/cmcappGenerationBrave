# Informe de implementación: T002b-pickup-sync

## Resumen

Se sincronizó el DTO `DailyAttendanceEntry` en `src/app/shared/models/attendance.ts` añadiendo el campo requerido nullable `pickupContactId: string | null;` según `contracts/openapi.yaml` (`DailyAttendance.properties.data.items`, FR-012). Además, se actualizó la prueba unitaria `getDailyAttendance` en `src/app/core/http/attendance-api.service.spec.ts` para cubrir tanto un registro en aula (`inClass: true`, `checkedOutAt: null`, `pickupContactId: null`) como un registro retirado (`inClass: false`, `checkedOutAt: '2026-12-28T15:00:00Z'`, `pickupContactId: contactId`), sin alterar `CheckIn`, `CheckOut`, `Attendance`, `AttendanceApiService` ni otros modelos.

## Archivos modificados

```text
 src/app/core/http/attendance-api.service.spec.ts | 18 +++++++++++++-----
 src/app/shared/models/attendance.ts              |  1 +
 2 files changed, 14 insertions(+), 5 deletions(-)
```

Nuevo archivo creado por esta tarea:
- `specs/001-registro-asistencia/reviews/T002b-pickup-sync/impl-report.md`

Detalle de cambios en archivos permitidos:
- `src/app/shared/models/attendance.ts`: añadido `pickupContactId: string | null;` (propiedad requerida, no opcional) en `DailyAttendanceEntry`.
- `src/app/core/http/attendance-api.service.spec.ts`: actualizado el mock `DailyAttendance` en `it('gets daily attendance for the requested date', ...)` con un registro en aula (`pickupContactId: null`) y un registro retirado (`childId: '00000000-0000-0000-0000-000000000102'`, `inClass: false`, `checkedOutAt: '2026-12-28T15:00:00Z'`, `pickupContactId: contactId`).

Nota: el árbol de trabajo contiene cambios previos ajenos a esta tarea que no fueron modificados (`.specify/*`, `angular.json`, `contracts/openapi.yaml`, `specs/001-registro-asistencia/*`, `src/app/core/auth/auth.guard.spec.ts`, `src/app/features/auth/*`, etc.).

## Referencias consultadas

- **Constitución**: `.specify/memory/constitution.md` (v1.5.0).
- **Context7 MCP**:
  - `resolve-library-id` para `Angular` → seleccionado `/websites/angular_dev`.
  - `query-docs` sobre `HttpTestingController`, `provideHttpClientTesting`, `expectOne`, `TestRequest.flush` y `verify` para validar el patrón vigente de pruebas HTTP tipadas (`https://angular.dev/guide/http/testing`, `https://angular.dev/api/common/http/testing/TestRequest`, `https://angular.dev/api/common/http/testing/HttpTestingController`).
- **Skills**:
  - `.agents/skills/cmc-architecture/SKILL.md` (capas `shared/models/` y `core/http/`, pruebas `*.spec.ts` junto al archivo con Jest, tipos alineados a `contracts/openapi.yaml`).
  - `.agents/skills/angular-developer/SKILL.md` y `.agents/skills/angular-developer/references/http-client.md`.
- **Especificaciones y contratos**:
  - `contracts/openapi.yaml` y `specs/001-registro-asistencia/contracts/openapi.yaml` (líneas 618–668: `DailyAttendance.properties.data.items.required` incluye `pickupContactId` con `type: string`, `format: uuid`, `nullable: true`).
  - `specs/001-registro-asistencia/spec.md` (clarificación 2027-01-01 y FR-012).
  - `specs/001-registro-asistencia/data-model.md`.
  - Búsqueda de usos en `src/` y `e2e/`: solo `attendance.ts`, `attendance-api.service.ts` y `attendance-api.service.spec.ts` referencian `DailyAttendance` / `DailyAttendanceEntry`.

## Evidencia de verificación

Comando ejecutado: `& 'C:\Program Files\Git\bin\bash.exe' scripts/verify-all.sh` (código de salida `0`, duración `58s`):

1. **Lint y arquitectura de imports (`npm run lint` / `eslint .`)**: PASS.
2. **Pruebas unitarias (`jest --ci`)**: PASS — `Test Suites: 13 passed, 13 total`, `Tests: 153 passed, 153 total`, `Time: 12.764 s` (incluye `PASS src/app/core/http/attendance-api.service.spec.ts`).
   - Nota informativa: `ts-jest` emitió advertencias existentes `TS151001` sobre `esModuleInterop` (ajenas a esta tarea).
3. **Build web SSR (`ng build`)**: PASS — Initial total `465.03 kB` raw (`122.92 kB` estimated transfer), dentro del presupuesto `<= 500kB`. `Prerendered 0 static routes.`
4. **Build cliente Android (`ng build --configuration android`)**: PASS — Initial total `430.24 kB` raw (`112.33 kB` estimated transfer), dentro del presupuesto `<= 500kB`.
5. **Playwright E2E (`npm run test:e2e`)**: `SKIP_ENV` (no requerido por el handoff; `verify-all.sh` ejecutado sin `--with-e2e`).

## Riesgos, supuestos o bloqueos

- **Bloqueos**: ninguno.
- **Supuestos**: `contracts/openapi.yaml` y `specs/001-registro-asistencia/contracts/openapi.yaml` coinciden en `DailyAttendance.properties.data.items.properties.pickupContactId` (`type: string`, `format: uuid`, `nullable: true`, requerido).
- **Riesgos**: ninguno; ningún otro archivo en `src/` ni `e2e/` construye o consume `DailyAttendanceEntry` actualmente, por lo que el cambio no introduce regresiones y desbloquea T046.
