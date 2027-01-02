# Informe de Implementación — T024

## Resumen
Se completó la plantilla, estilos y estados visuales de `CheckInStepOnePage` alineados con la pantalla Stitch `Registro de Asistencia — Paso 1: Buscar infante` (`projects/10098344235735741160/screens/node_2610685042477860319`). Se incorporó el encabezado compacto con distintivo `GV` (sin base64 ni `img`), la tarjeta `"Buscar infante"` (`"Ya inscrito"`), los banners de coincidencia única de alta confianza (`#D4F8DF`/`#004D1F`/`#1B8A3D`) y de desambiguación con `role="alert"` (`#FFF0C2`/`#422C00`/`#B87800`), el estado `empty` con oferta de alta (`"Registrar nuevo infante"`), tarjetas enriquecidas con responsable/parentesco/teléfono opcional y motivo de bloqueo accesible (`aria-describedby`), y pruebas Jest DOM adicionales conservando las de T021/T023.

## Archivos modificados
Archivos tocados por T024 (dentro de `archivos_permitidos`):
- `src/app/features/attendance/pages/check-in-step-one/check-in-step-one.ts` (untracked desde T023, actualizado en T024: señales `computed` `isHighConfidenceMatch` e `isDisambiguationNeeded`, helpers puros `formatChildInitials`, `formatBlockedReason`, `formatPrimaryContactRelationship`, `hasPrimaryContactPhone`; se eliminó el import no usado `IonTitle`).
- `src/app/features/attendance/pages/check-in-step-one/check-in-step-one.html` (untracked desde T023, reescrito para T024 alineado con Stitch y WCAG 2.1 AA).
- `src/app/features/attendance/pages/check-in-step-one/check-in-step-one.css` (untracked desde T023, reescrito para T024; tamaño final en disco: **3743 bytes**, `< 3.8 kB` y `< 4 kB`).
- `src/app/features/attendance/pages/check-in-step-one/check-in-step-one.spec.ts` (modificado: se preservaron todos los tests de T021/T023, se actualizó únicamente el texto esperado del botón en `empty` de `'Dar de alta infante'` a `'Registrar nuevo infante'` conforme al criterio 3 de T024, y se añadieron 4 pruebas DOM para encabezado Stitch, banner positivo de coincidencia única, no-banner cuando el único resultado no está pendiente, banner de desambiguación + responsables/parentesco/teléfono/motivos de bloqueo + `Cargar más` y estado `unknown`).
- `specs/001-registro-asistencia/reviews/T024/impl-report.md` (nuevo).

Nota sobre `git status --short`: existen otros archivos modificados/no rastreados previos de tareas anteriores (`tasks.md`, `attendance.facade.*`, `child-creation-api.service.*`, `reviews/T023`, `T028`, `T029`) que no fueron modificados por T024.

`git diff --stat -- src/app/features/attendance/pages/check-in-step-one/`:
```
 .../check-in-step-one/check-in-step-one.spec.ts    | 654 +++++++++++++++++++++
 1 file changed, 654 insertions(+)
```

## Referencias consultadas
- Constitución: `.specify/memory/constitution.md` (v1.5.0, Principios I, V, VII).
- Skills: `.agents/skills/angular-developer/SKILL.md` (`references/components.md`), `.agents/skills/cmc-architecture/SKILL.md`.
- Context7 MCP (`context7_context7`):
  - `/websites/angular_dev`: `computed` signals y control de flujo nativo (`@if`, `@for`, `@switch`).
  - `/websites/ionicframework`: componentes standalone `ion-button`, `ion-input` y accesibilidad ARIA (respetando la regla de constitución/arquitectura de imports por subpath `@ionic/angular/ion-*`).
- Stitch MCP: `get_screen` + `download_file` para `projects/10098344235735741160/screens/node_2610685042477860319` (`Registro de Asistencia — Paso 1: Buscar infante`).
- Especificación y contratos: `specs/001-registro-asistencia/spec.md` (US2-AS1, US2-AS4, FR-005, FR-007, Edge Cases), `data-model.md`, `contracts/openapi.yaml` (`/search-children`, `/daily-attendance`), y modelos `src/app/shared/models/child-search.ts` y `attendance.ts`.

## Evidencia de verificación
- `npx tsc -p tsconfig.spec.json --noEmit`: **exit 0** (sin errores de tipos en pruebas; todos los mocks cumplen `DailyAttendance` y `ChildSearchItem`).
- `& 'C:\Program Files\Git\bin\bash.exe' scripts/verify-all.sh`: **exit 0** (`==> OK: todos los gates solicitados pasaron.`)
  - **Lint (`eslint .`)**: PASS (0 errores, 0 warnings).
  - **Jest (`jest --ci`)**: **16/16 suites, 313/313 tests PASS** (`7.635 s`).
  - **Build web SSR (`npm run build`)**: PASS — **Initial total: `465.03 kB`** (estimado transfer `122.92 kB`, `main-4JROWEHK.js` `451.18 kB` + `styles-3K57INKN.css` `13.85 kB`), sin warnings de presupuesto `anyComponentStyle`.
  - **Build Android (`npm run build:android`)**: PASS — **Initial total: `430.24 kB`** (estimado transfer `112.33 kB`, `main-YOOKIUS7.js` `416.39 kB` + `styles-3K57INKN.css` `13.85 kB`), sin warnings de presupuesto `anyComponentStyle`.
  - **E2E (`npm run test:e2e`)**: `SKIP_ENV` (no ejecutado en este gate; `verify-all.sh` se corrió sin `--with-e2e` y las rutas aún no están integradas en `attendance.routes.ts` / `app.routes.ts`).
- Tamaño de `check-in-step-one.css`: `3743 bytes` (`< 3.8 kB` / `< 4 kB`).

## Riesgos, supuestos o bloqueos
- **Actualización de etiqueta en test T023**: El test previo de estado `empty` buscaba el texto `'Dar de alta infante'`; se actualizó únicamente esa cadena esperada a `'Registrar nuevo infante'` para cumplir el criterio 3 de T024 manteniendo intactas todas las aserciones de comportamiento (`searchStatus === 'empty'`, `No hay resultados para mostrar.`, navegación a `/children/register`, `error`, `offline` y reintento).
- **Icono volver**: Se utilizó un SVG inline mínimo (`<path d="M15 18l-6-6 6-6" />`, `aria-hidden="true"`) para evitar registrar `ionicons` globalmente y mantener el bundle inicial ligero y compatible con SSR/Jest/Android.
- **Estado `disabled` en Ionic + JSDOM**: `ion-button` expone el estado deshabilitado en la propiedad DOM `.disabled` (no como atributo HTML `disabled` en JSDOM). La aserción de los nuevos tests DOM verifica `button.disabled` y `aria-describedby` apuntando al motivo de bloqueo.
- **Sin bloqueos**. No se realizaron `git commit`, `git push`, ni cambios fuera de `archivos_permitidos`.
