# Implementation Plan: Registro de asistencia de niños

**Branch**: `001-registro-asistencia` | **Date**: 2027-01-01 | **Spec**: [spec.md](./spec.md)

## Summary

Implementar en Angular 22/Ionic 9 una aplicación compartida web y Android para autenticación,
registro de niños y contactos, búsqueda paginada, ingreso y salida de asistencia, consulta del
día y ficha de detalle. El flujo estará organizado como funcionalidades lazy-loaded con estado
basado en signals y acceso HTTP centralizado a través del interceptor en `core/http`.

Los datos se consumirán del contrato existente en [openapi.yaml](../../contracts/openapi.yaml).
La sincronización entre educadoras se cubrirá mediante sondeo periódico de la lista diaria cada
5 segundos mientras la pantalla esté activa, con respuesta objetivo inferior a 10 segundos. Las
rutas protegidas no se prerenderizarán y la sesión se conservará solo en memoria.

## Technical Context

**Language/Version**: TypeScript estricto, Angular 22.3, Ionic 9.1

**Primary Dependencies**: Angular Router/HTTP/SSR, Ionic standalone components, RxJS 7.8,
Apache Cordova Android 15, Jest 30, Playwright 1.66

**Storage**: Sesión de memoria mediante `SessionService`; sin persistencia en `localStorage`.
Datos de dominio en el backend Supabase/Edge Functions según OpenAPI.

**Testing**: Jest con `jest-preset-angular` y Playwright con proyectos móvil y escritorio

**Target Platform**: Web SSR con renderizado cliente para rutas protegidas y Android/Apache
Cordova sin SSR

**Project Type**: Aplicación web móvil/adaptativa con variante Android, y API externa definida por
OpenAPI

**Performance Goals**: ingreso <30 s, alta <2 min, lista de 100 niños <2 s y actualización
visible entre educadoras <10 s

**Constraints**: una aula, español, conexión requerida, sin actualización offline, sin QR,
sin corrección/anulación, sin recuperación de contraseña

**Scale/Scope**: 6 pantallas Stitch dentro del alcance, estados adicionales de carga/vacío/
error/conexión y flujos P1/P2

## Constitution Check

### Gate antes del diseño

- **Modern Angular y signals**: PASS. Componentes standalone, control de flujo nativo,
  signals y `httpResource`/`resource` para cargas reactiva.
- **Lazy loading**: PASS. Cada feature tendrá rutas propias con `loadComponent`/`loadChildren`;
  `app.routes.ts` solo contendrá el shell y rutas principales.
- **Autenticación por token**: PASS. El interceptor adjuntará Bearer solo a URLs propias y limpiará
  la sesión que originó la petición si sigue activa al recibir un 401. La sesión durará
  lo indicado por el backend y se perderá al recargar.
- **Protección de rutas**: PASS. `authGuard` protege las rutas privadas y los formularios
  conservarán datos ante expiración; `canDeactivate` se implementará para cambios sin guardar.
- **Ionic**: PASS. Importaciones standalone desde subpaths, `ion-router-outlet` y
  `provideIonicAngular()`. No se usará `IonicModule`.
- **Web/Android**: PASS. La misma aplicación se compartirá; Android usará build estático y sin SSR.
- **Pruebas**: PASS. Jest junto a los servicios/guards y Playwright para los flujos principales
  web en móvil y escritorio.

**Gate result**: PASS, sin excepciones de constitución pendientes.

### Gate posterior al diseño

**Post-design gate result**: PASS (T046 desbloqueado tras añadir `pickupContactId` a `GET /daily-attendance`).

### Decisión de implementación: uso del contrato existente

- La ficha y la recuperación de contactos consultan `/search-children?searchId=<childId>`;
  la historia de la fecha procede de `/daily-attendance`. `GET /daily-attendance` ya devuelve
  `pickupContactId: string | null` (requerido y nullable en `contracts/openapi.yaml` y su copia en
  `specs/001-registro-asistencia/contracts/openapi.yaml`), desbloqueando `T046` para mostrar quién
  retiró al niño incluso tras recargar o cuando otra educadora registra la salida.
- Decisiones aprobadas por el usuario (2027-01-01):
  - **Rutas aprobadas** (para Fase 7 y destino tras login): `/login`, `/attendance`,
    `/attendance/check-in`, `/attendance/check-in/:childId`, `/attendance/child/:childId`,
    `/children/register`.
  - **T029** (recuperación ante fallo de red en `/create-contact`): conservar los datos del
    formulario y consultar `/search-children?searchId=<childId>` para mostrar los contactos
    actuales antes de permitir un reintento manual.
- Tras un alta incierta, una coincidencia por nombre, incluso única y con la misma edad,
  no prueba que se guardó la operación. La búsqueda no devuelve la fecha de nacimiento.
  Se conservan los datos y el resultado queda sin confirmar; el flujo de reintento queda
  bloqueado hasta contar con evidencia verificable de la operación, según `tasks.md`.
- `inClass=false` de la búsqueda no distingue ausencia de asistencia y salida: antes de
  permitir un nuevo ingreso debe comprobarse la lista diaria.
- Context7: documentación de TypeScript sobre uniones discriminadas consultada para el
  primer handoff de DTO. Para cada tecnología adicional, el builder consultará la
  documentación pertinente antes de modificar código.

## Project Structure

### Documentation (this feature)

```text
specs/001-registro-asistencia/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── openapi.yaml
└── checklists/
```

### Source Code (repository root)

```text
src/app/
├── core/
│   ├── auth/
│   ├── config/
│   └── http/
├── shared/
└── features/
    ├── auth/
    │   ├── pages/login/
    │   └── auth.routes.ts
    ├── attendance/
    │   ├── pages/control-door/
    │   ├── pages/check-in-step-one/
    │   ├── pages/check-in-step-two/
    │   ├── pages/child-detail/
    │   ├── components/
    │   ├── data/
    │   └── attendance.routes.ts
    └── children/
        ├── pages/register-child/
        ├── components/
        ├── data/
        └── children.routes.ts
```

**Structure Decision**: Aplicación única con organización CMC por capas y features independientes.
`attendance` no importará `children`, y ambas reutilizarán contratos y utilidades desde `shared`
y servicios HTTP desde `core`.

## Complexity Tracking

Ninguna violación requiere justificación. El sondeo de 5 segundos sustituye a un canal en tiempo
real porque el contrato OpenAPI no expone suscripciones ni WebSockets y cumple el objetivo de
menos de 10 segundos sin introducir una dependencia nueva.
