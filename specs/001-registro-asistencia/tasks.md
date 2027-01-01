# Tasks: Registro de asistencia de niños

**Input**: Design documents from `/specs/001-registro-asistencia/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md),
[research.md](./research.md), [data-model.md](./data-model.md),
[contracts/openapi.yaml](./contracts/openapi.yaml)

**Organization**: Tasks are grouped by user story to enable independent implementation and testing.

## Phase 1: Setup (Shared Infrastructure)

- [X] T001 Create the feature folders per plan in `src/app/features/auth/`, `src/app/features/attendance/`, `src/app/features/children/`, and `src/app/shared/`
- [X] T002 [P] Add shared attendance models and API DTO types from `contracts/openapi.yaml` in `src/app/shared/models/`
  - [X] T002a Model only `/search-children` response DTOs in `src/app/shared/models/child-search.ts`, including paginated search and direct UUID result; preserve contract nullability and do not invent birth date.
  - [X] T002b Model attendance request and response DTOs from the shared contract in `src/app/shared/models/attendance.ts`.
  - [X] T002c Model authentication request and response DTOs in `src/app/shared/models/auth.ts`.
  - [X] T002d Model child/contact creation request and response DTOs in `src/app/shared/models/child-creation.ts`.
  - [X] T002e Model relationship types and common API error DTOs in `src/app/shared/models/api.ts`.
- [X] T003 [P] Add shared formatting utilities for names, ages, dates, attendance states, and Panama time in `src/app/shared/utils/`
- [X] T004 [P] Configure Playwright coverage for mobile and desktop from `playwright.config.ts` and `specs/001-registro-asistencia/quickstart.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared core infrastructure that MUST be complete before feature implementation can begin. Root route integration is a later gate because its real page and feature-route targets are created by the user-story tasks.

- [X] T005 [P] Complete the session facade for `Usuario` with `accessToken`, `refreshToken`, and `expiresIn` fields according to `data-model.md`, in `src/app/core/auth/session.service.ts`
- [ ] T006 Add functional auth guard and protected route redirects in `src/app/core/auth/auth.guard.ts` and `src/app/app.routes.ts`
  - [X] T006a Implement and test the functional auth guard in `src/app/core/auth/auth.guard.ts` and `src/app/core/auth/auth.guard.spec.ts` (guard-only PASS: `reviews/T006-guard/impl-report.md`; this does not close T006).
  - [ ] T006b Attach the guard and `/login` redirect to registered root routes in `src/app/app.routes.ts`, after T011 creates those route entries. Do not add a route to an absent page.
- [X] T007 [P] Complete the API interceptor behavior for bearer headers and 401 cleanup in `src/app/core/http/api.interceptor.ts`
- [X] T008 [P] Add typed API services for login, logout, child search, attendance, and relationship types in `src/app/core/http/`
- [X] T009 [P] Implement shared loading, empty, error, and offline UI states in `src/app/shared/components/`
- [X] T012 [P] Add Jest contract mocks for `/login`, `/logout`, `/search-children`, `/daily-attendance`, `/save-attendance`, `/relationship-types`, `/create-child-with-contact`, and `/create-contact` in `src/app/**/*.spec.ts`

**Core foundation checkpoint**: Feature implementation may start only after Phase 1 and T005, T006a, T007, T008, T009, and T012 pass. T006 remains open until T006b. The route/form integration gate below is still mandatory before E2E, demo, or declaring any story complete.

---

## Phase 3: User Story 1 - Iniciar sesión (Priority: P1) 🎯 MVP

**Goal**: Allow an enabled educator to authenticate, access protected pages, and end the session.

**Independent Test**: With a valid account, log in, reach the door screen, and log out or expire the session.

- [X] T013 [P] [US1] Add contract tests for `/login` and `/logout` in `src/app/features/auth/pages/login/login.spec.ts`
- [ ] T016 [US1] Implement login/logout API state and enforce session expiration from `expiresIn` across `src/app/features/auth/data/auth.facade.ts`, `src/app/core/auth/session.service.ts`, and expired-token handling in `src/app/core/http/api.interceptor.ts`, with Jest coverage; use the `/login` and `/logout` contract.
- [ ] T014 [US1] Make `authGuard` check the active, unexpired session from T016 and test missing/expired-session redirects in `src/app/core/auth/auth.guard.ts` and `src/app/core/auth/auth.guard.spec.ts` (this spec is shared with T006a; run sequentially after T016, never concurrently).
- [ ] T015 [US1] Implement the login page and reactive form for email/password using `Usuario.accessToken` and `Usuario.refreshToken` from `data-model.md` in `src/app/features/auth/pages/login/login.ts`; use the auth facade from T016.
- [ ] T018 [US1] Add visible credential and account error handling in `src/app/features/auth/pages/login/login.html`
**Checkpoint**: Login implementation is ready for integration. US1 is not complete until the Control Door route is reachable and T019 passes in the Phase 7 gate.

---

## Phase 4: User Story 2 - Registrar la llegada (Priority: P1)

**Goal**: Search children, confirm attendance, select or create an authorized delivery contact, and show the generated code.

**Independent Test**: Search a registered child, record a check-in, verify `En aula`, the entry time, and the attendance code.

- [ ] T020 [P] [US2] Add contract tests for paginated `/search-children` and `/save-attendance` check-in in `src/app/features/attendance/data/attendance.facade.spec.ts`
- [ ] T021 [P] [US2] Add form validation tests for 3-character search and 1-8-character attendance code in `src/app/features/attendance/pages/check-in-step-one/check-in-step-one.spec.ts`
- [ ] T022 [US2] Implement the check-in search facade, paging at 10 results, and state fields `Niño.inClass`, `Niño.deliveryContactId`, and `Niño.contacts` cited from `data-model.md` in `src/app/features/attendance/data/attendance.facade.ts`
- [ ] T023 [US2] Implement the search page for step 1 with accent-insensitive search and no-second-check-in behavior in `src/app/features/attendance/pages/check-in-step-one/check-in-step-one.ts`
- [ ] T024 [US2] Implement step 1 template and states for results, no matches, high-confidence match, and offer-to-register in `src/app/features/attendance/pages/check-in-step-one/check-in-step-one.html`
- [ ] T025 [US2] Implement step 2 read-only `Niño.firstName`, `Niño.middleName`, `Niño.lastName`, `Niño.secondLastName`, and age display from `data-model.md` in `src/app/features/attendance/pages/check-in-step-two/check-in-step-two.ts`
- [ ] T026 [US2] Implement existing-contact selection and new-contact fields associated with `Contacto` plus `Contacto.relationship` from `data-model.md` in `src/app/features/attendance/pages/check-in-step-two/check-in-step-two.ts`
- [ ] T027 [US2] Implement step 2 template, contact options, relationship selector, and save confirmation in `src/app/features/attendance/pages/check-in-step-two/check-in-step-two.html`
- [ ] T028 [US2] Implement generated `Asistencia.attendanceCode` with 1-8 alphanumeric characters and uniqueness/retry behavior per `data-model.md` in `src/app/features/attendance/data/attendance.facade.ts`
- [ ] T029 [US2] Implement `/create-contact` recovery and idempotency confirmation before retry in `src/app/features/attendance/data/attendance.facade.ts`
**Checkpoint**: Check-in implementation is ready for route integration. US2 is not complete until its route is reachable and T031 passes in the Phase 7 gate.

---

## Phase 5: User Story 3 - Dar de alta a un niño (Priority: P2)

**Goal**: Register a new child and one or two authorized contacts while preserving unsaved form data on navigation.

**Independent Test**: Complete the required fields, save, and find the new child in search.

- [ ] T032 [P] [US3] Add contract tests for `/relationship-types` and `/create-child-with-contact` in `src/app/features/children/data/children.facade.spec.ts`
- [ ] T033 [P] [US3] Add form validation tests for required names, future birth date, duplicate child, and additional-contact toggle in `src/app/features/children/pages/register-child/register-child.spec.ts`
- [ ] T034 [US3] Implement the register-child facade with validation based on `Niño.firstName`, `Niño.lastName`, `Niño.birthDate`, and `Niño.contacts.max=10` from `data-model.md` in `src/app/features/children/data/children.facade.ts`
- [ ] T035 [US3] Implement relationship loading and selection with `Contacto.relationship` from `data-model.md` in `src/app/features/children/pages/register-child/register-child.ts`
- [ ] T036 [US3] Implement required/optional fields for `Niño.firstName`, `Niño.middleName`, `Niño.lastName`, `Niño.secondLastName`, and `Niño.birthDate` from `data-model.md` in `src/app/features/children/pages/register-child/register-child.ts`
- [ ] T037 [US3] Implement primary contact and optional additional contact fields for `Contacto.firstName`, `Contacto.middleName`, `Contacto.lastName`, `Contacto.secondLastName`, `Contacto.phone`, and `Contacto.relationship` from `data-model.md` in `src/app/features/children/pages/register-child/register-child.ts`
- [ ] T038 [US3] Implement the register-child template and future-date, required-field, duplicate, and phone-duplicate feedback in `src/app/features/children/pages/register-child/register-child.html`
**Checkpoint**: Registration implementation is ready for route integration. US3 is not complete until its route is reachable and T040 passes in the Phase 7 gate.

---

## Phase 6: User Story 4 - Consultar el día y registrar la salida (Priority: P2)

**Goal**: Show today's attendance, filter/search, open details, and checkout only from an associated contact.

**Independent Test**: Open a child in class, select an associated contact and code, and verify checked-out status and totals.

- [ ] T041 [P] [US4] Add contract tests for `/daily-attendance` and `/save-attendance` check-out in `src/app/features/attendance/data/attendance.facade.spec.ts`
- [ ] T042 [P] [US4] Add tests for filters, previous-date read-only state, and attendance totals in `src/app/features/attendance/pages/control-door/control-door.spec.ts`
- [ ] T043 [US4] Implement the control-door facade with 5-second polling, filters, totals, and previous-date read-only state in `src/app/features/attendance/data/attendance.facade.ts`
- [ ] T044 [US4] Implement the control-door page with all/in-class/checked-out filters and name/last-name search in `src/app/features/attendance/pages/control-door/control-door.ts`
- [ ] T045 [US4] Implement the responsive control-door template for mobile and wide screens in `src/app/features/attendance/pages/control-door/control-door.html`
- [ ] T046 [US4] Implement child-detail state and contact/history display using `Asistencia.deliveryContactId`, `Asistencia.pickupContactId`, `Asistencia.createdAt`, and `Asistencia.checkedOutAt` from `data-model.md` in `src/app/features/attendance/pages/child-detail/child-detail.ts`
- [ ] T047 [US4] Implement the child-detail template for age, status, authorized contacts, and today's history in `src/app/features/attendance/pages/child-detail/child-detail.html`
- [ ] T048 [US4] Implement the checkout modal from the associated `Contacto[]` only and prohibit adding or typing a different person in `src/app/features/attendance/components/check-out-modal/check-out-modal.ts`
- [ ] T049 [US4] Implement checkout validation for selected `Asistencia.pickupContactId`, matching `Asistencia.attendanceCode`, and only `Asistencia.inClass=true` in `src/app/features/attendance/data/attendance.facade.ts`
- [ ] T050 [US4] Implement the checkout modal template and cancel/no-selection/code-mismatch states in `src/app/features/attendance/components/check-out-modal/check-out-modal.html`
**Checkpoint**: Attendance and checkout implementation is ready for route integration. US4 is not complete until its routes are reachable and T051 passes in the Phase 7 gate.

---

## Phase 7: Route Integration and E2E Gate

These are integration tasks, not prerequisites for creating feature pages. Run only after the referenced page files exist. Route entries must point to implemented screens and follow approved navigation; if a required destination/segment is not defined by the spec or approved project navigation, stop and request clarification rather than inventing it.

- [ ] T017 Define the lazy login route in `src/app/features/auth/auth.routes.ts` after T015 and T018 provide the component and template; do not wire root routes here.
- [ ] T030 Define lazy attendance routes for check-in, Control de Puerta, and child detail in `src/app/features/attendance/attendance.routes.ts` after T023–T027 and T043–T050 provide their pages.
- [ ] T039 Define the lazy child-registration route and attach `canDeactivate` confirmation for unsaved fields in `src/app/features/children/children.routes.ts` after T035–T038 provide the page.
- [ ] T010 Implement route-level error and session-expiration handling for protected forms in `src/app/features/` after the relevant forms exist (T015, T023–T027, T035–T038, and T048–T050).
- [ ] T011 Configure the root protected-route graph with lazy `loadChildren` entries in `src/app/app.routes.ts` after T017, T030, and T039 exist. Verify protected routes remain `RenderMode.Client`; `app.routes.server.ts` currently applies a client render mode to all paths.
- Complete the pending T006b subtask in Phase 2 after T011. T006b shares `app.routes.ts` with T011 and MUST run sequentially after T011.
- [ ] T019 [US1] Add Playwright login, access-denied, logout, and session-expiration coverage in `e2e/auth.spec.ts`. Depends on T010, T011, T006b, and the Control Door page required by the US1 independent test (T043–T045).
- [ ] T031 [US2] Add Playwright coverage for check-in existing contact, new contact, duplicate attempt, and code display in `e2e/check-in.spec.ts`. Depends on T010, T011, T006b and the check-in pages/routes.
- [ ] T040 [US3] Add Playwright coverage for minimum child registration, optional contact disabled, validation, and unsaved-back navigation in `e2e/register-child.spec.ts`. Depends on T010, T011, T006b and the registration page/routes.
- [ ] T051 [US4] Add Playwright coverage for filter/search, checkout modal, mismatch/cancel, previous date, and detail view in `e2e/attendance.spec.ts`. Depends on T010, T011, T006b and all referenced attendance pages.

**Gate**: Do not run these E2E tasks or report a user story complete until feature routes and root routes compile, every destination is present, and T006 is closed by PASS. Run the E2E project for desktop and mobile.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [ ] T052 [P] Align shared Ionic components and responsive styles with the Stitch Daycare project in `src/app/`, `src/styles.css`, and `src/app/app.css`
- [ ] T053 [P] Add SSR-safe guards around browser-only APIs and Ionic lifecycle code in `src/app/features/`
- [ ] T054 [P] Add unit coverage for state transitions of `Asistencia.inClass`, `Asistencia.createdAt`, `Asistencia.checkedOutAt`, and `Asistencia.pickupContactId` in `src/app/features/attendance/data/attendance.facade.spec.ts`
- [ ] T055 [P] Verify Android and web environment API configuration in `src/environments/environment.ts`, `src/environments/environment.android.ts`, and `src/app/app.config.common.ts`
- [ ] T056 [P] Run route and architecture boundary checks in `eslint.config.mjs` and `scripts/verify-all.sh`
- [ ] T057 [P] Validate performance targets for 100 rows and 5-second refresh in `e2e/` and Jest tests
- [ ] T058 Run the complete quickstart validation in `specs/001-registro-asistencia/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- Setup (Phase 1): no dependencies.
- Foundational core (Phase 2): depends on Phase 1; T005, T006a, T007, T008, T009, and T012 form the implementation checkpoint. T006 is not complete until its later root-route subtask T006b passes.
- US1–US4 feature implementation (Phases 3–6): depends on the core checkpoint. Pages and feature logic may be implemented before root routing, but no story is complete or demo-ready until its route and E2E tasks pass in Phase 7.
- Route integration and E2E (Phase 7): depends on the relevant page files from Phases 3–6. Feature route tasks T017/T030/T039 precede T011; T006b follows T011. E2E tasks follow the compiled route graph and the form/session handling task T010.
- Polish (Phase 8): depends on all selected user-story E2E tasks and the route integration gate.

### User Story Dependencies

- US1: session implementation is a foundation for protected stories. Its independent test additionally requires the Control Door page/route (T043–T045), so do not mark US1 complete before T019 passes.
- US2: independent of US3 and US4; uses foundational HTTP/auth services.
- US3: independent of US2/US4; may add a child that is later found by US2.
- US4: uses the attendance feature foundation created by US2 but remains independently testable.

### Within Each User Story

- Add contract/unit tests first when they do not depend on a not-yet-implemented feature. T014 follows T016 because it tests expiration behavior and shares its spec file with T006a.
- US1 order: T013/T016 (disjoint work), then T014, T015, and T018. T015 uses the auth facade; T017 is deferred to Phase 7 until the page exists.
- US2/US3/US4 page and feature logic can be implemented after the core checkpoint. Their feature routes are deferred until all imported page files exist.
- US3 and US4 can proceed in parallel after the shared foundation is ready if file ownership is disjoint.
- One builder agent should implement each atomic handoff; validator should audit with clean context.

---

## Parallel Opportunities

- T002-T004 can run in parallel.
- T005, T007, T008, T009, and T012 can run in parallel only when paths remain disjoint; T006a is separate from route integration.
- T013 and T016 can run in parallel only if T013 tests the existing core API contract without editing T016's facade/session files. T014 is sequential after T016 and not parallel with T006a because both edit `auth.guard.spec.ts`.
- US2 tests T020-T021 can run in parallel.
- US3 tests T032-T033 can run in parallel.
- US4 tests T041-T042 can run in parallel.
- US2 and US3 can be delegated to separate builders after foundation completion.
- Route integration is sequential where tasks share route files: T017/T030/T039 create feature route modules before T011 wires `app.routes.ts`; T006b then updates the same root route file after T011.

## Parallel Example: User Story 2

```text
T020 contract tests: src/app/features/attendance/data/attendance.facade.spec.ts
T021 form tests: src/app/features/attendance/pages/check-in-step-one/check-in-step-one.spec.ts
T022 attendance facade: src/app/features/attendance/data/attendance.facade.ts
T023-T024 check-in step 1 page and template
T025-T027 check-in step 2 page and template
```

Playwright task T031 is deferred to Phase 7, after route integration.

---

## Implementation Strategy

### MVP First (US1)

1. Complete Phase 1 and the Phase 2 core checkpoint.
2. Complete US1 login/session implementation and the Control Door implementation in US4.
3. Complete Phase 7 route integration and T019.
4. Only then demo or report the MVP complete.

### Incremental Delivery

1. Foundation ready.
2. Implement the US1–US4 feature slices; do not claim independent completion before route integration.
3. Complete T010, T017, T030, T039, T011, and T006b in dependency order.
4. Run all four Playwright flows in both configured projects (desktop and mobile).
5. Run polish and full verification.

### Parallel Team Strategy

1. Complete Setup and Foundational together.
2. Assign feature pages to builders only when their files are disjoint.
3. Integrate route modules sequentially after target pages exist.
4. Use one clean-context validator after each builder handoff.

## Notes

- T002 remains open until all its subtasks have received independent validator PASS.
- Detail and contact retrieval by known ID use `/search-children?searchId=<childId>`.
  Name search does not return `birthDate`; therefore, even an unambiguous name match does not
  verify identity or birth date and must not confirm an uncertain child/contact creation.
  Keep the outcome unresolved and preserve input; block retry-confirmation flows such as T029
  until the operation can be checked with verifiable evidence supported by the contract. Do not
  treat a name-only match as proof that an operation was saved.
- A search result with `inClass=false` alone does not establish eligibility to check in:
  use the daily attendance list to distinguish an already checked-out child.
- **Observed route dependencies**: `src/app/app.routes.ts` is currently empty and the `auth`,
  `attendance`, and `children` feature directories contain only placeholders. Keep route tasks
  deferred until their target components exist: T017 follows the login page, T030 follows all
  attendance pages, and T039 follows child registration. T011 then wires those actual route
  modules; the root guard subtask T006b follows T011 because both change `app.routes.ts`. Do not
  add imports to absent files or redirects to unregistered pages. Retain `RenderMode.Client` for
  protected routes. If the required URL segments are not established by the specification or
  approved navigation, request clarification instead of inventing destinations.
- [P] tasks = different files and no dependency on incomplete tasks.
- [US] labels map tasks to spec user stories.
- Every constrained field citation points to `data-model.md` and an exact `Entity.field`.
- Commit only after each task or logical group and explicit user approval.
- Run `bash scripts/verify-all.sh` after each implementation handoff; run `--with-e2e` for UI/flow changes.
