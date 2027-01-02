# Impl Report — T021

## Resumen

Se crearon los validadores puros reutilizables para el Paso 1 del registro de asistencia en `src/app/features/attendance/data/check-in-validators.ts` (`MIN_SEARCH_LENGTH`, `ATTENDANCE_CODE_PATTERN`, `normalizeSearchTerm`, `minNormalizedSearchLengthValidator` y `attendanceCodeValidator`), alineados con FR-005, FR-011 y `contracts/openapi.yaml` (`/search-children` `search` y `CheckIn.attendanceCode`). Además, se añadieron pruebas unitarias completas con Jest y `FormControl` en `src/app/features/attendance/pages/check-in-step-one/check-in-step-one.spec.ts` cubriendo normalización de tildes/espacios, marcas combinantes Unicode, valores nulos/indefinidos, longitud mínima personalizada y validación estricta del código alfanumérico de 1–8 caracteres.

## Archivos modificados

Archivos creados en esta tarea (todos dentro de `archivos_permitidos`):

- `src/app/features/attendance/data/check-in-validators.ts` (nuevo)
- `src/app/features/attendance/pages/check-in-step-one/check-in-step-one.spec.ts` (nuevo)
- `specs/001-registro-asistencia/reviews/T021/impl-report.md` (nuevo)

Estado relevante en `git status --short` (el árbol contiene además cambios previos de otras tareas no tocados por T021):

```text
?? specs/001-registro-asistencia/reviews/T021/impl-report.md
?? src/app/features/attendance/data/check-in-validators.ts
?? src/app/features/attendance/pages/check-in-step-one/check-in-step-one.spec.ts
```

No se creó `check-in-step-one.ts` ni `check-in-step-one.html` (`T023`/`T024`), ni se modificó `attendance.facade.spec.ts` ni ningún otro archivo fuera de `archivos_permitidos`. No se ejecutó `git commit` ni `git push`.

## Referencias consultadas

- **Constitución**: `.specify/memory/constitution.md` (v1.5.0) — Principios I, VII y VIII.
- **Context7 MCP** (`context7_context7`):
  - `resolve-library-id` para `@angular/forms` → `/websites/angular_dev`.
  - `query-docs` sobre `ValidatorFn`, `AbstractControl`, `ValidationErrors` y custom validators en reactive forms (`https://angular.dev/guide/forms/form-validation` y `https://angular.dev/api/forms/ValidatorFn`).
- **Skills**:
  - `.agents/skills/angular-developer/SKILL.md` y `.agents/skills/angular-developer/references/reactive-forms.md`.
  - `.agents/skills/cmc-architecture/SKILL.md` (validadores en `features/attendance/data/`, import relativo `../../data/check-in-validators` desde `pages/check-in-step-one/`, sin imports entre features ni uso de `environment`).
- **Especificación y contratos**:
  - `specs/001-registro-asistencia/spec.md` (FR-005, FR-011).
  - `specs/001-registro-asistencia/data-model.md` (Asistencia: `attendanceCode` 1–8 caracteres alfanuméricos).
  - `specs/001-registro-asistencia/contracts/openapi.yaml` (`/search-children` parámetro `search` con `minLength: 3` tras normalizar tildes y espacios extremos; `CheckIn.attendanceCode` y `CheckOut.attendanceCode` con `pattern: "^[A-Za-z0-9]{1,8}$"`).

## Evidencia de verificación

Comando ejecutado: `& 'C:\Program Files\Git\bin\bash.exe' scripts/verify-all.sh` — **exit code 0**.

1. **Lint y arquitectura de imports (`npm run lint`)**: OK (0 errores, 0 warnings).
2. **Pruebas unitarias (`npm test -- --ci`)**:
   - `PASS src/app/features/attendance/pages/check-in-step-one/check-in-step-one.spec.ts`
   - `Test Suites: 15 passed, 15 total`
   - `Tests: 207 passed, 207 total`
   - `Time: 6.831 s`
   - (Warning preexistente de `ts-jest` `TS151001` sobre `esModuleInterop` en `tsconfig.json`, fuera del alcance de T021).
3. **Build web SSR (`npm run build`)**:
   - Browser `Initial total`: **465.03 kB** raw (`main`: 451.18 kB, `styles`: 13.85 kB), estimated transfer 122.92 kB (presupuesto `<= 500 kB`).
   - Prerendered 0 static routes.
4. **Build cliente Android (`npm run build:android`)**:
   - `Initial total`: **430.24 kB** raw (`main`: 416.39 kB, `styles`: 13.85 kB), estimated transfer 112.33 kB (presupuesto `<= 500 kB`).
5. **E2E (`npm run test:e2e`)**: `SKIP_ENV` — no requerido por `verify-all.sh` sin `--with-e2e` ni por el handoff de T021 (no se implementaron pantallas aún).

## Riesgos, supuestos o bloqueos

- **Supuesto menor**: tanto `minNormalizedSearchLengthValidator` como `attendanceCodeValidator` tratan valores que no son `string` (incluidos `null` y `undefined`) como `''` para evitar errores en tiempo de ejecución cuando `AbstractControl.value` es `null`/`undefined` o proviene de un `FormControl` reiniciado.
- **Nota de alcance**: `check-in-validators.ts` se ubicó dentro de `src/app/features/attendance/data/` según el handoff. Si más adelante el modal de salida o un componente fuera de `attendance` necesita reutilizarlos, se deberán promover a `src/app/shared/` conforme a `cmc-architecture`.
- **Bloqueos**: ninguno.
