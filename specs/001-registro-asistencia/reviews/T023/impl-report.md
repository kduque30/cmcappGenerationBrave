# Reporte de implementación: T023

## Resumen
Se implementó la página standalone `CheckInStepOnePage` (`app-check-in-step-one-page`) con `ChangeDetectionStrategy.OnPush`, búsqueda reactiva insensible a mayúsculas y tildes (`minNormalizedSearchLengthValidator(MIN_SEARCH_LENGTH)`), paginación `"Cargar más"`, bloqueo de selección/segundo ingreso para `'inClass'`, `'checkedOut'` y `'unknown'`, navegación hacia Paso 2 (`/attendance/check-in/:id`), alta de infante (`/children/register`) y Control de Puerta (`/attendance`), y refresco en `ionViewWillEnter()`. Se dejaron intactos todos los tests de `T021` y se añadieron pruebas unitarias completas en `check-in-step-one.spec.ts` para todos los flujos de la página.

## Archivos modificados
Archivos modificados/creados exclusivamente por `T023`:
- `src/app/features/attendance/pages/check-in-step-one/check-in-step-one.ts` (nuevo)
- `src/app/features/attendance/pages/check-in-step-one/check-in-step-one.html` (nuevo)
- `src/app/features/attendance/pages/check-in-step-one/check-in-step-one.css` (nuevo, 2754 bytes < 3 kB)
- `src/app/features/attendance/pages/check-in-step-one/check-in-step-one.spec.ts` (modificado: `+429 insertions`, sin borrar ni debilitar tests de `T021`)
- `specs/001-registro-asistencia/reviews/T023/impl-report.md` (nuevo / actualizado en Iteración 2)

Extracto `git diff --stat` de la tarea:
```text
 .../check-in-step-one/check-in-step-one.spec.ts    | 429 +++++++++++++++++++++
```

Extracto `git status --short` (referencia del árbol de trabajo; los demás cambios preexistían antes de `T023` y no fueron modificados por esta tarea):
```text
 M specs/001-registro-asistencia/tasks.md
 M src/app/features/attendance/data/attendance.facade.spec.ts
 M src/app/features/attendance/data/attendance.facade.ts
 M src/app/features/attendance/pages/check-in-step-one/check-in-step-one.spec.ts
?? specs/001-registro-asistencia/reviews/T023/
?? specs/001-registro-asistencia/reviews/T028/
?? specs/001-registro-asistencia/reviews/T029/
?? src/app/core/http/child-creation-api.service.spec.ts
?? src/app/core/http/child-creation-api.service.ts
?? src/app/features/attendance/pages/check-in-step-one/check-in-step-one.css
?? src/app/features/attendance/pages/check-in-step-one/check-in-step-one.html
?? src/app/features/attendance/pages/check-in-step-one/check-in-step-one.ts
```

## Referencias consultadas
- **Context7 MCP**:
  - `/ionic-team/ionic-docs` (query: Angular standalone `ionViewWillEnter` y subpath imports en Ionic 9). Validado también contra `node_modules/@ionic/angular/package.json` (v9.1.2) para confirmar exports individuales `./ion-header`, `./ion-toolbar`, `./ion-buttons`, `./ion-button`, `./ion-title`, `./ion-content`, `./ion-input`, `./ion-spinner`. Se mantuvo `ionViewWillEnter(): void` como método de ciclo de vida sin importar el barrel `@ionic/angular`.
  - `/websites/angular_dev` (query: standalone component, `ChangeDetectionStrategy.OnPush`, `NonNullableFormBuilder`, `ReactiveFormsModule`). Se conservaron `standalone: true` y `changeDetection: ChangeDetectionStrategy.OnPush` explícitos por requisito del handoff y coherencia con `LoginPage` y `RequestState` del repositorio.
- **`.agents/skills/angular-developer/SKILL.md`**: consultadas `references/components.md` y `references/reactive-forms.md` (control de flujo nativo `@if`/`@for`/`@switch`, `track entry.child.id`, self-closing tags, `NonNullableFormBuilder`).
- **`.agents/skills/cmc-architecture/SKILL.md`**: capas correctas (`features/attendance/pages/check-in-step-one/`), imports relativos dentro de la misma feature (`../../data/attendance.facade`, `../../data/check-in-validators`), compartidos desde `@shared/*`, Ionic por subpath, sin imports entre features, sin `environment`, sin `window`/`navigator`/`localStorage`, sin `effect()`.
- **Especificaciones y contratos**: `.specify/memory/constitution.md` (v1.5.0, Principios I, V, VI, VII), `specs/001-registro-asistencia/spec.md` (US2-AS1, US2-AS4, FR-005, FR-007), `specs/001-registro-asistencia/data-model.md`, `specs/001-registro-asistencia/contracts/openapi.yaml` (`/search-children`).

## Corrección Iteración 2 (tras `FAIL` de `validator`)
Se corrigieron los 2 hallazgos `MAJOR` (y el `MINOR` opcional) en `src/app/features/attendance/pages/check-in-step-one/check-in-step-one.spec.ts`:
1. **`[MAJOR]` `makeDaily()`**: se eliminaron las propiedades inexistentes `total`, `inClass` y `checkedOut`; ahora devuelve exactamente `{ date, data }` conforme a `DailyAttendance` y `contracts/openapi.yaml`.
2. **`[MAJOR]` mock de `DailyAttendanceEntry`**: se eliminaron `attendanceCode` (no presente en `/daily-attendance`) y `deliveryContactId`, y se incluyeron los campos requeridos `firstName`, `middleName`, `lastName`, `secondLastName` junto a `childId`, `inClass`, `createdAt`, `checkedOutAt` y `pickupContactId`.
3. **`[MINOR]` UUIDs sintéticos válidos**: en la prueba de búsqueda válida con tildes se reemplazaron los IDs de ejemplo por UUIDs sintéticos (`00000000-0000-0000-0000-000000000101`, `...0102`, `...0103`).

## Evidencia de verificación
1. **Typecheck de specs (`npx tsc -p tsconfig.spec.json --noEmit`)**: PASS (exit code `0`, sin errores).
2. **Gate completo (`& 'C:\Program Files\Git\bin\bash.exe' scripts/verify-all.sh`)**: PASS (exit code `0`).

- **Lint y arquitectura de imports (`npm run lint`)**: `eslint .` — PASS sin errores ni advertencias.
- **Pruebas unitarias (`npm test -- --ci`)**: PASS — `Test Suites: 16 passed, 16 total`, `Tests: 308 passed, 308 total` (incluye todos los tests de `T021` + nuevos tests de `CheckInStepOnePage`).
- **Build web SSR (`npm run build`)**: PASS — `Initial total: 465.03 kB` (transferencia estimada `122.92 kB`, presupuesto `<= 500 kB`). Output: `dist/brave-generation-app`. `Prerendered 0 static routes.`
- **Build cliente Android (`npm run build:android`)**: PASS — `Initial total: 430.24 kB` (transferencia estimada `112.33 kB`, presupuesto `<= 500 kB`). Output: `dist/brave-generation-app-android`.
- **Tamaño de estilos del componente**: `check-in-step-one.css` = `2754 bytes` (`< 3 kB`, presupuesto `anyComponentStyle <= 4 kB`).
- **E2E (`npm run test:e2e`)**: `SKIP_ENV` (no solicitado en `scripts/verify-all.sh` sin flag `--with-e2e`; la página aún no está registrada en rutas hasta `T030`).

Nota sobre advertencia preexistente de Jest: `ts-jest[config] (WARN) message TS151001` sobre `esModuleInterop` en `tsconfig.json` (común a toda la suite, fuera del alcance de `T023`).

## Riesgos, supuestos o bloqueos
- **Sin bloqueos**.
- **Alcance diferido**:
  - El pulido visual completo de Stitch (banners de desambiguación/alta confianza/tarjetas enriquecidas) corresponde a `T024`; aquí se entrega una plantilla funcional, accesible y limpia.
  - El enrutamiento lazy de `features/attendance` (`attendance.routes.ts`) corresponde a `T030` y el registro en `app.routes.ts` a `T011`/`T006b`.
- **Supuesto menor**: `formatPrimaryContactName` / `formatPrimaryContactPhone` priorizan el contacto coincidente con `entry.deliveryContactId` si existe en `entry.contacts`; de lo contrario, muestran el primer contacto (`entry.contacts[0]`) o `'—'` cuando no hay contactos o teléfono.
