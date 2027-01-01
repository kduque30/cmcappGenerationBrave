---
name: cmc-architecture
description: Arquitectura obligatoria de cmcappGenerationBrave (Angular 22 + Ionic 9). Úsala al crear o mover archivos, rutas, servicios, providers, configuración por plataforma, llamadas HTTP, guards o reglas de imports en src/.
---

# Arquitectura de cmcappGenerationBrave

Esta arquitectura es **estricta**. Cualquier desviación requiere justificación escrita en `plan.md` y aprobación de `leader`.

## Capas

```
src/app/
├── core/        Servicios singleton transversales (auth, http, config). Sin UI de negocio.
│   ├── auth/    SessionService (signals), authGuard funcional
│   ├── config/  Tokens de configuración (API_BASE_URL)
│   └── http/    Interceptores funcionales (apiInterceptor) y cliente de la API
├── shared/      UI reutilizable, pipes, directivas y modelos sin estado de negocio.
├── features/    Una carpeta por funcionalidad (auth, attendance, children…).
│   └── <feature>/  pages/, components/, data/ (facade con signals), <feature>.routes.ts
├── app.config.common.ts   Providers comunes a web y Android.
├── app.config.ts          Web: common + provideClientHydration.
├── app.config.android.ts  Android: solo common (sin SSR ni hidratación).
└── app.config.server.ts   SSR: config web + provideServerRendering.
src/environments/  environment.ts (web) y environment.android.ts (fileReplacements en angular.json).
```

## Dependencias permitidas

| Origen        | Puede importar de                     | NO puede importar de                                |
|---------------|---------------------------------------|-----------------------------------------------------|
| `core/`       | `core/`, `shared/`                    | `features/`                                         |
| `shared/`     | `shared/`                             | `features/`, estado de `core/`                      |
| `features/x/` | su propia carpeta, `core/`, `shared/` | `features/y/` (ni relativo ni con `@features/*`)    |

Lo común entre features se mueve a `shared/` o `core/`. ESLint (`eslint.config.mjs`) lo hace cumplir; no lo desactives ni debilites.

## Alias de imports

`@core/*`, `@shared/*`, `@features/*` (solo para carga lazy desde rutas), `@env/*`. Dentro de una misma feature usa imports relativos. Si añades un alias, actualiza `tsconfig.json` **y** `jest.config.js`.

## Reglas

1. **Rutas lazy**: cada feature se carga con `loadChildren`/`loadComponent`. `app.routes.ts` solo enruta, sin lógica.
2. **Estado**: facades por feature con `signal`/`computed`/`resource`/`httpResource`; los componentes solo presentan. Sin `zone.js`.
3. **API**: toda llamada HTTP pasa por `core/http` con base `API_BASE_URL`; los tipos vienen de `contracts/openapi.yaml`. Los features no leen `environment`; inyectan `API_BASE_URL`.
4. **Auth**: `SessionService` en `core/auth`; rutas protegidas con `authGuard`; el interceptor añade Bearer solo a URLs que empiecen con `API_BASE_URL` y limpia la sesión en 401.
5. **Plataformas**: providers comunes solo en `app.config.common.ts`; lo específico de web/Android/SSR en su archivo. Nunca importes `app.config.server` desde código cliente.
6. **Ionic**: imports por subpath `@ionic/angular/ion-*`; nunca el barrel `@ionic/angular`.
7. **SSR**: rutas protegidas con `RenderMode.Client`; sin `window`/DOM directo en render de servidor.
8. **Tests**: `*.spec.ts` junto al archivo, con Jest; e2e con Playwright.

## Checklist antes de entregar

- [ ] Cada archivo nuevo está en la capa correcta.
- [ ] Sin imports entre features ni de `core/`/`shared/` hacia `features/`.
- [ ] Sin `environment` ni URLs de API fuera de `core/` y `app.config.common.ts`.
- [ ] `bash scripts/verify-all.sh` pasa (lint de fronteras, Jest, build web y Android).
