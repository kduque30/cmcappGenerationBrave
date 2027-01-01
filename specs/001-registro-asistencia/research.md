# Research: Registro de asistencia de niños

## Decision: Angular 22 + Ionic 9 standalone

**Rationale**: El proyecto ya usa Angular 22.3 e Ionic 9.1. Los componentes standalone permiten
lazy loading y subpath imports, alineados con la constitución.

**Alternatives considered**:
- NgModules/IonicModule: descartado por la constitución y la práctica obsoleta para esta línea.
- Bibliotecas UI adicionales: descartadas; Ionic ya cubre formularios, modales y navegación.

## Decision: Signals y HTTP reactivo

**Rationale**: El estado de sesión, filtros, lista diaria y formularios se expondrá como signals.
Las facades de feature usarán `resource()`/`httpResource()` para cargas cuando sean apropiadas.
Las operaciones de escritura tendrán servicios HTTP explícitos para controlar confirmaciones,
errores e idempotencia visual.

**Alternatives considered**:
- Estado con BehaviorSubject/RxJS para todo: descartado por duplicar el modelo reactivo.
- Estado global de formularios: descartado; los datos de cada feature permanecen en su facade.

## Decision: Sondeo cada 5 segundos

**Rationale**: El contrato no define WebSockets ni eventos en tiempo real. Consultar
`/daily-attendance` cada 5 segundos mientras la pantalla esté activa permite cumplir el objetivo
de SC-004 (<10 segundos) sin aumentar dependencias.

**Alternatives considered**:
- Actualización solo manual: rechazada por SC-004.
- Canal WebSocket nuevo: fuera del alcance; requiere cambios backend no definidos en OpenAPI.

## Decision: Sesión solo en memoria

**Rationale**: `SessionService` ya usa un signal y la constitución permite memoria como opción
segura frente a `localStorage`. Al recargar o reiniciar Android se iniciará sesión nuevamente.

**Alternatives considered**:
- Persistencia en localStorage: rechazada por el principio de almacenamiento seguro.
- Keystore/Cordova plugin: no necesaria para esta versión y requeriría una API nativa no definida.

## Decision: RenderMode.Client para rutas protegidas

**Rationale**: Evita prerenderizar datos autenticados y mantiene compatibilidad con SSR web.

**Alternatives considered**:
- Prerender de rutas protegidas: descartado por riesgo de exponer datos y por la constitución.
- CSR global sin SSR: descartado porque el proyecto ya requiere SSR web.

## Decision: Reconocimiento previo antes de reintentar operaciones inciertas

**Rationale**: OpenAPI indica que crear niño/contacto puede completar el guardado sin recibir
respuesta. La UI conservará los datos y mantendrá el resultado sin confirmar hasta contar
con evidencia verificable de la operación. La coincidencia por nombre no basta para
confirmar el guardado ni habilitar un reintento.

**Alternatives considered**:
- Reenvío inmediato ciego: descartado por riesgo de duplicados.
- Deshabilitar reintentos: rechazada; puede dejar al usuario sin recuperación ante fallos reales.

## Context7 consulted

Se consultaron fuentes oficiales de Angular y Ionic para rutas funcionales, standalone,
`httpResource`, `provideIonicAngular`, modales y `ion-router-outlet`. Las decisiones concretas
del repositorio prevalecen sobre ejemplos generales cuando hay conflicto.
