# T018 — Informe de implementación

## Resumen

Se añadió manejo visible, accesible y seguro de errores de inicio de sesión y validación inline en `LoginPage`: mapeo exacto de `HttpErrorResponse` (`0`, `400`, `401`, `429`, `>= 500`, otros HTTP) y errores no-HTTP (como respuesta `200` inválida lanzada por `AuthFacade`) mediante `resolveLoginError` y `errorMessage = signal<string | null>(null)` sin filtrar respuestas crudas ni escribir en consola. Se agregó banner `role="alert"` / `aria-live="assertive"` con paleta Stitch (error y variante offline), mensajes inline accesibles por campo (`id`, `role="alert"`, `aria-live="polite"`, `aria-invalid`, `aria-describedby`), conservación de entradas, limpieza del banner al editar campos o reintentar y cobertura Jest ampliada preservando los tests previos de T013 y T015.

## Archivos modificados

### Cambios de T018
- `src/app/features/auth/pages/login/login.ts` (untracked previo, actualizado en T018)
- `src/app/features/auth/pages/login/login.html` (untracked previo, actualizado en T018)
- `src/app/features/auth/pages/login/login.css` (untracked previo, actualizado en T018; tamaño final: **2724 bytes**, < 4 kB)
- `src/app/features/auth/pages/login/login.spec.ts` (`+378` líneas en T018 sobre los tests previos de T013 y T015; `git diff --stat` acumulado vs HEAD: `601 insertions(+)`)
- `specs/001-registro-asistencia/reviews/T018/impl-report.md` (nuevo)

### Estado del árbol (`git status --short` acotado)
Cambios tocados por T018:
```text
 M src/app/features/auth/pages/login/login.spec.ts
?? specs/001-registro-asistencia/reviews/T018/impl-report.md
?? src/app/features/auth/pages/login/login.css
?? src/app/features/auth/pages/login/login.html
?? src/app/features/auth/pages/login/login.ts
```

Cambios preexistentes no tocados por T018:
```text
 M .specify/init-options.json
 M .specify/integration.json
 M .specify/integrations/copilot.manifest.json
 M specs/001-registro-asistencia/plan.md
 M specs/001-registro-asistencia/tasks.md
 M src/app/core/auth/auth.guard.spec.ts
?? .agents/skills/speckit-*
?? .specify/integrations/agy.manifest.json
?? specs/001-registro-asistencia/reviews/T014/
?? specs/001-registro-asistencia/reviews/T015/
?? specs/001-registro-asistencia/reviews/T016/validation-report.md
```

## Referencias consultadas

- `.specify/memory/constitution.md` (v1.5.0: Principios I, II, III, IV, V, VI, VII, VIII; SSR-safe, Signals, Ionic standalone por subpath, Jest).
- **Context7 MCP**:
  - `/ionic-team/ionic-docs`: guía de `ion-input` (`errorText`, clases `ion-invalid`/`ion-touched`, estados de validación Angular).
  - `/websites/angular_dev`: `takeUntilDestroyed` (uso en constructor y con `DestroyRef`), `HttpErrorResponse` (`status === 0` para red/timeout y códigos HTTP del backend).
- `.agents/skills/angular-developer/SKILL.md` y referencias `reactive-forms.md` y `signals-overview.md`.
- `.agents/skills/cmc-architecture/SKILL.md` (estructura de capas, imports por subpath `@ionic/angular/ion-*`, sin imports entre features).
- `specs/001-registro-asistencia/spec.md` (US1-AS2, FR-001, FR-015, Edge Cases "Sin conexión").
- `specs/001-registro-asistencia/data-model.md` ("Estado de UI").
- `specs/001-registro-asistencia/contracts/openapi.yaml` (`POST /login`: `200`, `400`, `401`, `429`, `500`, `502` y `components.responses`).
- `src/app/features/auth/data/auth.facade.ts` (solo lectura, para verificar la excepción lanzada ante respuesta `200` inválida).

## Detalle de implementación

1. **Mapeo seguro de errores** (`login.ts`):
   - `HttpErrorResponse` con `status === 0` → `status = 'offline'`, `"Sin conexión a internet. Verifica tu conexión e intenta nuevamente."`
   - `HttpErrorResponse` con `status === 400 || 401` → `status = 'error'`, `"Correo o contraseña incorrectos, o tu cuenta no está habilitada."`
   - `HttpErrorResponse` con `status === 429` → `status = 'error'`, `"Demasiados intentos de inicio de sesión. Espera unos minutos e intenta nuevamente."`
   - `status >= 500`, otros `HttpErrorResponse`, o errores no-HTTP → `status = 'error'`, `"No se pudo iniciar sesión en este momento. Intenta nuevamente."`
   - Sin exposición de `error.error`, stack traces, tokens ni logs en consola.
2. **Banner accesible y paleta Stitch** (`login.html`, `login.css`):
   - Banner condicional con `role="alert"` y `aria-live="assertive"`.
   - Error (`.status-banner-error`): fondo `#ffdad6`, texto `#690005`, borde `#ba1a1a` (acento `border-inline-start-width: 0.25rem`).
   - Offline (`.status-banner-offline`): fondo `#fff0c2`, texto `#422c00`, borde `#b87800`.
3. **Validación inline accesible por campo** (`login.html`, `login.css`):
   - `email` requerido: `"Ingresa tu correo electrónico."`
   - `email` formato inválido: `"Ingresa un correo electrónico válido."`
   - `password` requerido: `"Ingresa tu contraseña."`
   - Atributos `[attr.aria-invalid]` y `[attr.aria-describedby]` en `<ion-input>` apuntando a `#login-email-error` / `#login-password-error` solo cuando el control está inválido y `touched`, con `role="alert"` y `aria-live="polite"`, color `#ba1a1a`.
4. **Conservación de entradas y limpieza**:
   - No se reinicia el formulario ante fallo ni offline; `isSubmitting()` vuelve a `false` y no se modifica `SessionService` ni se navega.
   - `this.form.valueChanges.pipe(takeUntilDestroyed())` y el inicio de `onSubmit()` ejecutan `clearError()` para limpiar el banner y devolver `error`/`offline` a `idle` sin interferir con `submitting`.
5. **Pruebas Jest** (`login.spec.ts`):
   - Conservados íntegros todos los tests existentes de T013 y T015.
   - Añadida cobertura para: validación inline por campo (requerido/espacios/formato y atributos ARIA), HTTP `401` y `400` sin fuga ni logs en consola, HTTP `429`, HTTP `500` y `502`, HTTP `0` (offline), respuestas `200` inválidas (`expires_in: 0` y campos faltantes), conservación de entradas, limpieza al editar correo o contraseña, limpieza al reintentar sin editar y reintento exitoso.

## Evidencia de verificación

Comando ejecutado: `& 'C:\Program Files\Git\bin\bash.exe' scripts/verify-all.sh` (exit code `0`).

- **ESLint (`npm run lint`)**: PASS sin errores ni advertencias.
- **Jest (`npm test -- --ci`)**: PASS — `Test Suites: 13 passed, 13 total`, `Tests: 153 passed, 153 total` (`7.601 s`). Incluye `src/app/features/auth/pages/login/login.spec.ts`.
  - Advertencia preexistente no bloqueante: `ts-jest[config] (WARN) message TS151001` sobre `esModuleInterop`.
- **Build web SSR (`npm run build`)**: PASS — `Initial total: 465.03 kB` (transfer estimado `122.92 kB`, dentro del presupuesto `<= 500 kB`).
- **Build Android (`npm run build:android`)**: PASS — `Initial total: 430.24 kB` (transfer estimado `112.33 kB`, dentro del presupuesto `<= 500 kB`).
- **Presupuesto de estilo**: `src/app/features/auth/pages/login/login.css` = `2724 bytes` (`< 4 kB`).
- **Playwright (`npm run test:e2e`)**: `SKIP_ENV` — no ejecutado por `scripts/verify-all.sh` (requiere flag `--with-e2e` fuera del comando de verificación requerido en el handoff).

## Riesgos, supuestos o bloqueos

- **Riesgos/supuestos**:
  - Ningún bloqueo ni ambigüedad respecto a `openapi.yaml` o la constitución.
  - Los atributos `aria-invalid` y `aria-describedby` están aplicados en el host `<ion-input>` y los errores se renderizan en `<p class="field-error">` en el DOM ligero (verificable en JSDOM y lectores de pantalla, evitando limitaciones del shadow DOM de `errorText`). Se recomienda comprobar la lectura en lector de pantalla real y flujo visual durante la suite E2E de Playwright.
  - No se hizo `git commit` ni `git push`.
