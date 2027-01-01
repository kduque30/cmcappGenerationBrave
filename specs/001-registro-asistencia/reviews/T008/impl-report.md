### Reporte de implementación: T008 — iteración 2

- **Resumen**: `ChildSearchApiService.search` valida la búsqueda tras recortar extremos, descomponer Unicode a NFD e ignorar marcas diacríticas, contando puntos de código. También valida que `limit` y `offset` sean enteros dentro de los rangos del contrato; cada entrada inválida produce un `RangeError` observable sin solicitar HTTP. Las pruebas cubren entradas válidas, inválidas y la ausencia de solicitudes.
- **Archivos modificados**:
  - `src/app/core/http/child-search-api.service.ts`
  - `src/app/core/http/child-search-api.service.spec.ts`
  - `specs/001-registro-asistencia/reviews/T008/impl-report.md`
- **Referencias consultadas**:
  - Requisito: `specs/001-registro-asistencia/spec.md`, FR-005; contrato raíz `contracts/openapi.yaml`, parámetros de `/search-children`: `search` mínimo de 3 tras normalizar/recortar, `limit` entero 1–10 y `offset` entero 0–2147483647.
  - Context7: MDN `/mdn/content`, `String.prototype.normalize()` (NFD y equivalencia canónica) y `String[Symbol.iterator]` (iteración por puntos de código); RxJS `/reactivex/rxjs` 7.8.2 (fábrica de error con `throwError`); Angular `/angular/angular` (Observable frío de HttpClient y `HttpTestingController.expectNone`). API y guía cotejadas con la instalación Angular 22.3 y RxJS 7.8 del proyecto. No se normaliza el texto enviado al backend.
  - `angular-developer`: `SKILL.md`, `references/http-client.md` y `references/testing-fundamentals.md`; se conserva Jest como exige la constitución.
  - `cmc-architecture`: únicamente se editó la capa transversal `core/http` y su prueba junto al servicio; se preservan `API_BASE_URL`, HttpClient, el DTO compartido y las fronteras existentes.
- **Evidencia de verificación**:
  - `npx tsc --noEmit -p tsconfig.spec.json`: PASS, código de salida 0.
  - `bash scripts/verify-all.sh` por Git Bash: PASS, código de salida 0; lint PASS, Jest PASS (8 suites, 92 pruebas), build web PASS (initial 464.45 kB), build Android PASS (initial 429.66 kB).
  - Regresión: las entradas inválidas verifican literalmente `http.expectNone(url)` y reciben `expect.any(RangeError)`; los casos válidos mantienen la solicitud y el valor `search` original.
  - `npm run test:e2e`: SKIP; el handoff excluye E2E y no se modificaron pantallas ni flujos.
- **Riesgos, supuestos o bloqueos**: ninguno.
