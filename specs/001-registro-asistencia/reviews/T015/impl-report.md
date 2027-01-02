# Implementation Report: T015

## Resumen
Se implementó la página standalone `LoginPage` (`app-login-page`, `OnPush`) en `src/app/features/auth/pages/login/` con formulario reactivo tipado (`NonNullableFormBuilder`), validación que rechaza vacíos/solo espacios y valida el correo tras recortar extremos, conexión a `AuthFacade.login` (import relativo `../../data/auth.facade`), almacenamiento en memoria vía `SessionService` y navegación a `/attendance` en éxito. La vista usa componentes Ionic 9 standalone por subpath, control de flujo `@if`, paleta Stitch `PLOGIN` y un distintivo tipográfico `GV` sin imágenes base64. Se conservaron intactos los 4 tests de `Contrato HTTP de auth` en `login.spec.ts` y se añadieron 5 pruebas para `LoginPage`.

## Archivos modificados
Archivos tocados por **T015**:
- `src/app/features/auth/pages/login/login.ts` (nuevo)
- `src/app/features/auth/pages/login/login.html` (nuevo)
- `src/app/features/auth/pages/login/login.css` (nuevo, 2,210 bytes / ~2.16 kB, bajo `< 3 kB` y `anyComponentStyle <= 4kB`)
- `src/app/features/auth/pages/login/login.spec.ts` (`1 file changed, 223 insertions(+)`, conservando sin cambios los 4 tests existentes de `Contrato HTTP de auth`)
- `specs/001-registro-asistencia/reviews/T015/impl-report.md` (nuevo)

`git status --short` acotado (señalando cambios preexistentes ajenos a T015):
- **T015**:
  - `M src/app/features/auth/pages/login/login.spec.ts`
  - `?? src/app/features/auth/pages/login/login.css`
  - `?? src/app/features/auth/pages/login/login.html`
  - `?? src/app/features/auth/pages/login/login.ts`
  - `?? specs/001-registro-asistencia/reviews/T015/impl-report.md`
- **Preexistentes (no tocados por T015)**:
  - `M .specify/init-options.json`
  - `M .specify/integration.json`
  - `M .specify/integrations/copilot.manifest.json`
  - `M specs/001-registro-asistencia/plan.md`
  - `M specs/001-registro-asistencia/tasks.md`
  - `M src/app/core/auth/auth.guard.spec.ts`
  - `?? .agents/skills/speckit-*`
  - `?? .specify/integrations/agy.manifest.json`
  - `?? specs/001-registro-asistencia/reviews/T014/`
  - `?? specs/001-registro-asistencia/reviews/T016/validation-report.md`

## Referencias consultadas
- **Constitución**: `.specify/memory/constitution.md` (v1.5.0, Principios I, III, V, VI, VII y VIII).
- **Specs y contrato**: `specs/001-registro-asistencia/spec.md` (US1-AS1, FR-001), `specs/001-registro-asistencia/data-model.md` (`Usuario`, `Estado de UI`), `specs/001-registro-asistencia/contracts/openapi.yaml` (`POST /login`).
- **Context7 MCP**:
  - `/websites/angular_dev` (`version: "22"`): `NonNullableFormBuilder`, `ReactiveFormsModule`, `takeUntilDestroyed`.
  - `/ionic-team/ionic-docs`: `ion-input`, `ion-input-password-toggle` con Angular standalone.
- **Verificación local en `node_modules/`**:
  - `node_modules/@ionic/angular/package.json` (v9.1.2) y `.d.ts` de `ion-input` e `ion-input-password-toggle`.
  - `node_modules/@angular/forms/fesm2022/forms.mjs` (`EMAIL_REGEXP` y `emailValidator`).
- **Skills**:
  - `.agents/skills/angular-developer/SKILL.md` y `.agents/skills/angular-developer/references/reactive-forms.md`.
  - `.agents/skills/cmc-architecture/SKILL.md`.

## Evidencia de verificación
Comando ejecutado: `& 'C:\Program Files\Git\bin\bash.exe' scripts/verify-all.sh` (exit code `0`, duración `27s`):
- **Lint y arquitectura (`npm run lint`)**: PASS (0 errores, 0 advertencias).
- **Pruebas unitarias (`npm test -- --ci`)**: PASS (`13 passed, 13 total` suites; `143 passed, 143 total` tests; incluye `PASS src/app/features/auth/pages/login/login.spec.ts`).
  - Se emiten advertencias preexistentes `ts-jest[config] (WARN) message TS151001` sobre `esModuleInterop` en `tsconfig.json` (no introducidas ni editadas por T015).
- **Build web SSR (`npm run build`)**: PASS (`Initial total: 465.03 kB`, transfer `122.92 kB`, `<= 500kB`; `Prerendered 0 static routes`).
- **Build cliente Android (`npm run build:android`)**: PASS (`Initial total: 430.24 kB`, transfer `112.33 kB`, `<= 500kB`).
- **E2E (`npm run test:e2e`)**: No solicitado en `verificacion_requerida` de T015 (`scripts/verify-all.sh` sin `--with-e2e`).

## Riesgos, supuestos o bloqueos
- **Validación de correo con espacios en extremos (`trimmedEmailValidator`)**: En `@angular/forms` v22, `EMAIL_REGEXP` rechaza espacios iniciales o finales. Si se hubiese aplicado `Validators.email` directamente sobre el valor sin recortar, entradas válidas como `'  educadora@example.test  '` fallarían la validación e impedirían cumplir el criterio de aceptación de recortar espacios en `email` al enviar. Por ello `trimmedEmailValidator` delega en `Validators.email(new FormControl(control.value.trim()))` cuando hay texto no vacío, mientras `trimmedRequiredValidator` rechaza vacíos/solo espacios y `password` jamás se recorta.
- **Contraste en botón y distintivo de marca**: Se usó texto `#2B0D00` sobre fondo `#FF6D00` (ambos pertenecientes a la paleta Stitch proporcionada) para mejorar contraste frente a blanco sobre naranja brillante (WCAG 2.1 AA).
- **Banner detallado de errores HTTP/offline**: Fuera del alcance de T015; queda el estado base `status = signal<'idle' | 'submitting' | 'error' | 'offline'>('idle')`, limpieza al reintentar y preservación de entradas para que T018 agregue el mapeo y UI de errores encima.
- **Compatibilidad Jest + Ionic 9**: `IonInput`, `IonInputPasswordToggle`, `IonButton`, `IonCard*`, `IonContent` e `IonSpinner` renderizaron y pasaron sin requerir cambios en `jest.config.js` ni `setup-jest.ts`.
- **Bloqueos**: Ninguno.
