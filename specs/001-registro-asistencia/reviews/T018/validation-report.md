### Reporte de validación: T018

- **Veredicto**: PASS
- **Ejes**:
  - Spec (`spec.md`): OK
  - Contrato (`openapi.yaml`): OK
  - Constitución (`constitution.md`, versión leída: 1.5.0): OK
  - Gates ejecutables: OK (Playwright E2E: `SKIP_ENV`)
- **Evidencia revisada**:
  - `src/app/features/auth/pages/login/login.ts` (158 líneas): mapeo exacto de `status === 0` (`offline`), `400`/`401`, `429`, `>= 500`/otros/no-HTTP; sin fuga de errores crudos ni logs; SSR-safe; limpia banner al editar (`form.valueChanges`) y al reintentar.
  - `src/app/features/auth/pages/login/login.html` (108 líneas): banner `role="alert"` / `aria-live="assertive"`, validación inline por campo con `aria-invalid`, `aria-describedby` y `role="alert"` / `aria-live="polite"`.
  - `src/app/features/auth/pages/login/login.css` (166 líneas, 2,724 bytes < 4 kB): paleta Stitch para error (`#ffdad6`/`#690005`/`#ba1a1a`) y offline (`#fff0c2`/`#422c00`/`#b87800`).
  - `src/app/features/auth/pages/login/login.spec.ts` (715 líneas, `+601/-0` vs HEAD): tests de `T013` (4) y `T015` (5) intactos; 10 casos nuevos para validación inline, `401`, `400`, `429`, `500`, `502`, `0`, respuesta `200` inválida, conservación de inputs, limpieza del banner y no fuga de secretos.
  - Archivos protegidos (`auth.facade.ts`, `session.service.ts`, `api.interceptor.ts`, `app.routes.ts`, `src/styles.css`): sin cambios.
  - `& 'C:\Program Files\Git\bin\bash.exe' scripts/verify-all.sh`: exit `0` — ESLint OK, Jest **13/13 suites, 153/153 tests**, Build web SSR `Initial total: 465.03 kB`, Build Android `Initial total: 430.24 kB`.
- **Hallazgos**:
  - `[MINOR]` **Principio V / WCAG 2.1 AA — herencia dinámica de `aria-describedby` en `<ion-input>`** — `login.html:42-49,73-80`: Ionic 9 solo ejecuta `inheritAriaAttributes` en `componentWillLoad()`; comprobar en lector de pantalla real durante `T019`/Playwright.
  - `[SKIP_ENV]` **Constitución Principio VII — Playwright E2E** — diferido a `T019`/Fase 7.

- **Nota de cierre (`leader`)**: Cerrada como `[X] T018` el 2027-01-01 tras veredicto `PASS` en contexto limpio.
