# Implementation Report: T026-T027 (`CheckInStepTwoPage`)

## Resumen

Se completó el Paso 2 del registro de llegada en `CheckInStepTwoPage` preservando íntegramente lo implementado en T025 (encabezado `GV`, subtítulo `Registro de asistencia · Paso 2 de 2`, validación `UUID_PATTERN`, estados de carga/error/offline/`notFound` y ficha `<dl>/<dt>/<dd>` de solo lectura sin inputs editables para el infante):

1. **Control de re-entrada (`hasEntered`) y reinicio de estado**:
   - Se corrigió el hallazgo minor de T025 agregando `private hasEntered = false;` para evitar que la primera llamada a `ionViewWillEnter()` duplique la carga HTTP inicial; las re-entradas posteriores siguen refrescando `loadChildById(currentChildId)`.
   - Se reinician `resetCheckInState()`, `resetCreateContactState()`, `selectedContactId`, `mode`, `lastSubmittedContactName` y `newContactForm` al cambiar `childId` (incluyendo cuando una nueva instancia de página se abre sobre un singleton `AttendanceFacade` con estado previo o al pasar de un UUID válido a inválido).
2. **Carga de parentescos (`GET /relationship-types`)**:
   - Al entrar con un UUID válido se invoca `attendanceFacade.loadRelationshipTypes()`.
   - En el formulario de nuevo contacto se muestran estados `loading`, `error`, `offline` y lista vacía con botón `"Reintentar"` (`attendanceFacade.loadRelationshipTypes(true)`).
3. **Modo contacto existente (`mode = 'existing'`)**:
   - Lista accesible (`role="radiogroup"`) con `<input type="radio">` dentro de tarjetas `<label>` mostrando nombre completo (`formatName`), parentesco (`contact.relationship.name`, capitalizado visualmente por CSS) y teléfono (`formatPhone`, `'—'` si es `null` o vacío).
   - Aviso claro cuando el infante no tiene contactos autorizados registrados.
   - Bloqueo total del envío de ingreso cuando `selectedChildEligibility() !== 'pending'` (`inClass`, `checkedOut`, `unknown`), mostrando un banner explicativo en español (y botón `"Reintentar"` en `unknown`).
4. **Modo nuevo contacto (`mode = 'new'`) y validación**:
   - Botón `"Agregar nuevo contacto"` deshabilitado con aviso explícito cuando `contacts.length >= MAX_CHILD_CONTACTS` (10).
   - `newContactForm` con `NonNullableFormBuilder`: `firstName` y `lastName` requeridos (no vacíos tras `trim()`), `middleName` / `secondLastName` opcionales (normalizados a `null` si quedan vacíos), `phone` opcional con validador dinámico de teléfono duplicado (comparación tras `trim()` contra `selectedChild().contacts`, revalidado también antes de enviar) y `relationshipTypeId` requerido (`FormControl<number | null>`) usando `<ion-select interface="popover">` con `<ion-select-option>`.
   - Al guardar, invoca `attendanceFacade.createContact(...)` y encadena `submitCheckIn(childId, contactId)` en el callback de éxito, autoseleccionando el contacto creado y cambiando a modo `'existing'` para permitir reintentar solo el ingreso si `PUT /save-attendance` falla posteriormente.
5. **Recuperación de `/create-contact` incierto (T029)**:
   - Estado `checking`: muestra spinner y `"Comprobando contactos actuales…"`, conservando los valores del formulario.
   - Estado `uncertain`: conserva los valores de `newContactForm`, muestra `createContactError()`, advierte si `recoveryCheckFailed()` es `true`, lista `recoveryContacts()` con botón `"Usar este contacto"` (que descarta el estado incierto y ejecuta `submitCheckIn(childId, contact.id)`), oculta el envío normal del formulario y ofrece únicamente reintento manual (`"Reintentar registro de contacto"`) y `"Cancelar"`.
   - Estado `error`: conserva los valores del formulario y muestra `createContactError()`.
6. **Confirmación de ingreso y manejo de error**:
   - Botones de envío deshabilitados con `<ion-spinner>` mientras `checkInStatus() === 'submitting'` o `createContactStatus() === 'submitting' | 'checking'`.
   - En `checkInStatus() === 'success'` y `confirmedAttendance() !== null`, muestra tarjeta destacada (`data-testid="check-in-success-card"`) con estado `"En aula"`, código generado (`data-testid="confirmed-attendance-code"`), mensaje `"Entrega este código a la familia para el retiro."`, hora en `America/Panama` (`formatPanamaTime`), nombre del contacto que entregó (resuelto por `deliveryContactId` desde `selectedChild().contacts` / `recoveryContacts()`, con respaldo en el nombre recién enviado mientras concluye el refresco en segundo plano) y botones `"Ir al Control de Puerta"` (`/attendance`) y `"Registrar otro ingreso"` (`/attendance/check-in`).
   - En `checkInStatus() === 'error' | 'offline'`, muestra un banner visible encima del switch de estados (sin parpadeo durante el refresco automático de conflictos 409) conservando selección y datos.
7. **Estilos y presupuesto**:
   - Paleta Stitch "Generación de Valientes", foco `#613378`, badges de estado, objetivos táctiles de `2.75rem`, grilla responsiva a 2 columnas (`>= 30rem`).
   - `check-in-step-two.css` pesa `3984` bytes raw (estrictamente `< 4 kB`, tanto bajo 4000 B como 4096 B).
8. **Pruebas unitarias**:
   - Se actualizaron las expectativas de `check-in-step-two.spec.ts` para reflejar `GET /relationship-types` en la primera carga con UUID válido y el comportamiento de `hasEntered` en `ionViewWillEnter()` sin eliminar aserciones de T025.
   - Se añadieron pruebas para selección de contacto existente y pantalla de éxito, infante sin contactos, alta de nuevo contacto encadenada a `PUT /save-attendance` (y refresco posterior), validaciones y teléfono duplicado, límite de 10 contactos, UI T029 (`checking`, `uncertain`, `recoveryContacts`, `recoveryCheckFailed`, reintento manual, uso de contacto recuperado, cancelar), error definitivo 409, bloqueo en `inClass`/`checkedOut`/`unknown`, error y lista vacía con reintento de `/relationship-types`, preservación de selección en error/offline de `/save-attendance` y reinicio de estado al cambiar `childId`.
   - Se asignaron selectores únicos a `SearchStubPage` y `ControlDoorStubPage` en el spec para eliminar el aviso `NG0912` detectado en la primera corrida.

## Archivos modificados

```text
git status --short:
 M src/app/features/attendance/pages/check-in-step-two/check-in-step-two.css
 M src/app/features/attendance/pages/check-in-step-two/check-in-step-two.html
 M src/app/features/attendance/pages/check-in-step-two/check-in-step-two.spec.ts
 M src/app/features/attendance/pages/check-in-step-two/check-in-step-two.ts
?? specs/001-registro-asistencia/reviews/T026-T027/impl-report.md

git diff --stat:
 .../pages/check-in-step-two/check-in-step-two.css  |  80 ++-
 .../pages/check-in-step-two/check-in-step-two.html | 550 +++++++++++++++-
 .../check-in-step-two/check-in-step-two.spec.ts    | 693 ++++++++++++++++++++-
 .../pages/check-in-step-two/check-in-step-two.ts   | 357 ++++++++++-
 4 files changed, 1611 insertions(+), 69 deletions(-)
```

Nota: No se modificó `attendance.facade.ts` ni ningún otro archivo fuera de `archivos_permitidos`. No se ejecutó `git commit` ni `git push`.

Tamaño del CSS del componente:

```text
3984 src/app/features/attendance/pages/check-in-step-two/check-in-step-two.css
```

## Referencias consultadas

- **Constitución** (`.specify/memory/constitution.md`, v1.5.0): principios I–VIII, Ionic standalone por subpath, `RenderMode.Client`, `OnPush`, Signals sin `zone.js`, separación de responsabilidades.
- **Arquitectura** (`.agents/skills/cmc-architecture/SKILL.md`): fronteras entre `features/`, `core/`, `shared/`, imports relativos dentro de la feature, subpaths Ionic.
- **Skill Angular** (`.agents/skills/angular-developer/SKILL.md` y `references/reactive-forms.md`): `NonNullableFormBuilder`, `ReactiveFormsModule`, `markAllAsTouched()`, `updateValueAndValidity()`.
- **Especificaciones y contratos**:
  - `specs/001-registro-asistencia/spec.md` (US2-AS2/AS3/AS4, FR-006, FR-007, FR-008, FR-009, FR-011, FR-015, Edge Cases).
  - `specs/001-registro-asistencia/data-model.md` (`Niño.contacts.max=10`, `Contacto`, `Contacto.relationship`, `Asistencia.attendanceCode`).
  - `specs/001-registro-asistencia/plan.md` (decisión T029).
  - `specs/001-registro-asistencia/contracts/openapi.yaml` (`GET /relationship-types`, `POST /create-contact`, `PUT /save-attendance`, `GET /search-children`).
- **Context7 MCP**:
  - `resolve-library-id("Ionic Framework")` -> `/ionic-team/ionic-framework`.
  - `query-docs` (versión servida: `9.1.1`, instalada en repo: `9.1.2`) para `IonSelect` (`NG_VALUE_ACCESSOR`, `interface="popover"`, `labelPlacement`, `fill`), `IonSelectOption`, `IonInput` y confirmación de exports standalone en v9.
- **Verificación local en `node_modules/@ionic/angular`** (`v9.1.2`):
  - `package.json` (`./ion-select`, `./ion-select-option`, `./ion-input`, `./ion-spinner`, etc.).
  - `dist/standalone/directives/select.d.ts`, `ion-select-option.d.ts`, `input.d.ts` y `ion-spinner.d.ts`.

## Evidencia de verificación

Comando ejecutado: `bash scripts/verify-all.sh` → **exit code 0** (`==> OK: todos los gates solicitados pasaron.`).

- **ESLint (`npm run lint`)**: OK sin errores ni advertencias.
- **Jest (`npm test`, `jest --ci`)**:
  - `Test Suites: 17 passed, 17 total`
  - `Tests: 336 passed, 336 total`
  - `Time: 5.244 s`
  - Sin aviso `NG0912` tras la corrección en los stubs del spec (solo se mantienen 3 avisos globales preexistentes de `ts-jest` `TS151001` sobre `esModuleInterop`).
- **Build web SSR (`npm run build`)**:
  - `Initial total: 465.03 kB` raw (transfer `122.92 kB`) — cumple presupuesto `<= 500 kB`.
  - `Prerendered 0 static routes.`
- **Build cliente Android (`npm run build:android`)**:
  - `Initial total: 430.24 kB` raw (transfer `112.33 kB`) — cumple presupuesto `<= 500 kB`.
- **Playwright**: no solicitado en `verificacion_requerida` de este handoff.

## Riesgos, supuestos o bloqueos

- **Supuesto sobre nombre de contacto al completar ingreso encadenado**: `AttendanceFacade.createContact()` dispara `refreshContactsAfterCreate()` en paralelo antes de invocar `onSuccess(contactId)`; mientras ese `GET /search-children` termina, la tarjeta de éxito usa el nombre recién enviado (`lastSubmittedContactName`) como respaldo para evitar mostrar `'—'`, y prioriza el registro resuelto desde `selectedChild().contacts` o `recoveryContacts()` por `deliveryContactId`.
- **Supuesto sobre validación local de teléfono duplicado**: se compara igualdad exacta tras `trim()` contra `selectedChild().contacts` (sin eliminar guiones ni espacios internos, fiel al contrato y al handoff). La validación definitiva sigue siendo responsabilidad del backend (`409`).
- **Nota sobre `hasEntered` y el ciclo de vida**: en tests con `RouterTestingHarness` (donde `ion-router-outlet` no dispara `ionViewWillEnter` automáticamente), la primera llamada manual simula la primera entrada de Ionic y no duplica HTTP; la segunda llamada simula una re-entrada y refresca los datos.
- **Sin bloqueos**: no se detectaron ambigüedades bloqueantes ni discrepancias con `contracts/openapi.yaml`.
