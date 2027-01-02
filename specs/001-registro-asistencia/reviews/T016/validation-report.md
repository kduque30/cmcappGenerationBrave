### Reporte de validación: T016

- **Veredicto**: PASS
- **Ejes**:
  - Spec (`spec.md`): OK
  - Contrato (`openapi.yaml`): OK
  - Constitución (`constitution.md`, versión leída: `1.5.0`): OK
  - Gates ejecutables: OK (`E2E`: `SKIP_ENV` — no aplica sin rutas/pantallas integradas; no se pasó `--with-e2e`)

- **Conformidad técnica actual vs. límite histórico de atribución en git**:
  - **Conformidad técnica actual**: Evaluada leyendo íntegramente los 6 archivos de código/pruebas de T016, `impl-report.md`, las fuentes de verdad y ejecutando `scripts/verify-all.sh` sobre el estado actual (`HEAD` = `ce0a1b8`). Los 7 archivos de T016 no presentan cambios sin confirmar en el árbol de trabajo (`git diff` acotado vacío). En el estado actual cumplen funcionalmente el objetivo de T016 (login/logout por contrato `/login` y `/logout`, sesión en memoria basada en signals, expiración proactiva por `expiresIn` y defensiva vía `getValidSession()`, bloqueo de envío de tokens expirados, limpieza selectiva ante `401` solo para la API propia y preservación de una sesión más nueva ante respuestas tardías de `logout`/`401`).
  - **Límite histórico de atribución (no inventado)**: Tal como documenta `specs/001-registro-asistencia/reviews/T016/impl-report.md`, durante las iteraciones previas no existió un baseline/snapshot/commit por archivo antes de la primera implementación exitosa; posteriormente el contenido quedó consolidado en `1d71ae8` (`"nuevoa cambios"`) y refinado en `c00a342` (`coderabbitai[bot]`, protección contra `logout`/`401` obsoletos). **No se establece ni inventa autoría histórica** de cada línea previa a `1d71ae8`. El veredicto `PASS` aplica exclusivamente a la **conformidad técnica actual** del código en disco/`HEAD`.

- **Evidencia revisada**:
  - Archivos leídos íntegramente:
    - `src/app/features/auth/data/auth.facade.ts` (líneas 1–51)
    - `src/app/features/auth/data/auth.facade.spec.ts` (líneas 1–146)
    - `src/app/core/auth/session.service.ts` (líneas 1–53)
    - `src/app/core/auth/session.service.spec.ts` (líneas 1–75)
    - `src/app/core/http/api.interceptor.ts` (líneas 1–49)
    - `src/app/core/http/api.interceptor.spec.ts` (líneas 1–208)
    - `specs/001-registro-asistencia/reviews/T016/impl-report.md` (líneas 1–34)
  - Comandos ejecutados (solo lectura):
    - `git status --short --untracked-files=all`: 13 entradas ajenas a T016. Ningún archivo de T016 aparece modificado ni sin seguimiento.
    - `git diff -- <7 archivos de T016>`: vacío.
    - `& 'C:\Program Files\Git\bin\bash.exe' scripts/verify-all.sh`: exit `0`.
      - `[1/4]` ESLint + fronteras de imports: OK
      - `[2/4]` Jest (`jest --ci`): **13 passed, 13 total suites; 136 passed, 136 total tests** (advertencias `ts-jest` `TS151001` sobre `esModuleInterop`, sin fallos).
      - `[3/4]` Build web SSR (`ng build`): OK — Browser `Initial total: 465.03 kB` (estimated transfer `122.92 kB`), `Prerendered 0 static routes.`
      - `[4/4]` Build Android (`ng build --configuration android`): OK — `Initial total: 430.24 kB` (estimated transfer `112.33 kB`).

- **Hallazgos**:
  - `[MINOR]` **Constitución III (redirección a `/login` ante 401/expiración)** — `src/app/core/http/api.interceptor.ts:39-45`, `src/app/core/auth/session.service.ts:29-52`: ambos limpian la sesión, pero no navegan a `/login`. Se completará en `T010`, `T011`, `T006b` y `T017`.
  - `[MINOR]` **Observación contractual `Usuario.id`** — `src/app/core/auth/session.service.ts:3-8` vs `specs/001-registro-asistencia/data-model.md:5`: `Session` no incluye `id`, correcto respecto a `contracts/openapi.yaml:38`.
  - `[MINOR]` **Validación de `token_type` y `expires_in` extremo** — `src/app/features/auth/data/auth.facade.ts:24-26`, `src/app/core/auth/session.service.ts:24`: endurecimiento opcional futuro.
  - `[MINOR]` **Cobertura Jest de bordes menores en `/login` y `/logout`** — `src/app/features/auth/data/auth.facade.spec.ts:59-145`: endurecimiento opcional futuro.
  - `[MINOR]` **Evidencia documental desactualizada en `impl-report.md`** — `specs/001-registro-asistencia/reviews/T016/impl-report.md`: refleja el estado previo a `1d71ae8`/`c00a342`. Este reporte de validación deja constancia del cierre actual (`13 suites / 136 tests`, `465.03 kB` web, `430.24 kB` Android).
  - `[SKIP_ENV]` **Pruebas E2E Playwright** — No aplica sin pantallas/rutas de Fase 7 (`T019`).

- **Nota de cierre (`leader`)**: Cerrada como `[X] T016` el 2027-01-01 tras veredicto `PASS` en contexto limpio sobre `HEAD` `ce0a1b8`.
