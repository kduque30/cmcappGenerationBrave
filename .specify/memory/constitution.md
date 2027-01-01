
<!--
Sync Impact Report:
- Version change: 1.4.0 -> 1.5.0
- Modified principles: none
- Added sections: VIII. Separacion de responsabilidades entre agentes
- Removed sections: none
- Follow-up TODOs: none
-->

# Control de Asistencia de Aula Constitution

## Core Principles

### I. Angular moderno y Signals

- El proyecto DEBE usar la última versión estable de Angular (línea base: 22.3) y actualizarse
  con `ng update`.
- Los componentes DEBEN ser standalone y usar el control de flujo nativo (`@if`, `@for`,
  `@switch`).
- El estado de la interfaz DEBE modelarse con signals (`signal`, `computed`, `linkedSignal`).
  Las entradas y salidas DEBEN declararse con `input()`, `output()` y `model()`.
- `effect()` NO DEBE usarse para derivar estado; se reserva para efectos secundarios.
- RxJS SOLO se usa para flujos asíncronos que lo requieran; lo que consuma la plantilla se
  expone como signal.
- La detección de cambios NO DEBE depender de Zone.js.

Justificación: un único modelo de reactividad hace el estado predecible y fácil de probar.

### II. Lazy loading obligatorio

- Cada ruta de funcionalidad DEBE cargarse con `loadComponent` o `loadChildren`.
- Solo el shell de la aplicación, los guards, los interceptores y los servicios globales PUEDEN
  incluirse en el bundle inicial.
- Una funcionalidad NO DEBE importar código interno de otra; lo compartido vive en una carpeta
  común.
- El contenido pesado y no esencial de una página SHOULD diferirse con `@defer`.
- Los presupuestos de tamaño de `angular.json` DEBEN cumplirse en el build de producción.

Justificación: la carga inicial no debe crecer con cada funcionalidad nueva.

### III. Autenticación por token

- El acceso a los datos de asistencia DEBE requerir un token válido emitido por el backend.
- Un único servicio de autenticación gestiona el token y expone el estado de sesión como signal.
- Un interceptor HTTP funcional DEBE adjuntar el token, y solo a las URL de la API propia.
- Ante un token expirado o una respuesta 401, la sesión DEBE cerrarse (o renovarse, si el
  backend lo permite) y redirigir al inicio de sesión.
- El token NO DEBE aparecer en URLs, logs, código fuente ni HTML renderizado en el servidor.
- El mecanismo de almacenamiento DEBE justificarse en el plan de la funcionalidad y SHOULD
  evitar `localStorage`. En web se SHOULD preferir cookie `HttpOnly` o memoria; en Android, si la
  sesión persiste, almacenamiento seguro respaldado por Android Keystore.

Justificación: centralizar el token reduce el riesgo de fugas y de sesiones inconsistentes.

### IV. Validación y protección entre páginas

- Toda ruta protegida DEBE usar guards funcionales (`canMatch` o `canActivate`) que validen la
  sesión y, cuando existan roles, los permisos.
- Los parámetros de ruta (aula, fecha, niño) DEBEN validarse antes de usarlos.
- Las páginas con cambios sin guardar DEBEN usar `canDeactivate` para pedir confirmación,
  también al usar el botón atrás de Android.
- Los formularios DEBEN validar sus datos antes de enviar o avanzar de página.
- Las validaciones del cliente son de experiencia de usuario; el backend DEBE repetirlas, junto
  con la autorización.
- Las rutas protegidas NO DEBEN prerenderizarse; DEBEN usar `RenderMode.Client` salvo que el
  plan demuestre un SSR autenticado seguro.

Justificación: navegar o escribir una URL no debe permitir saltarse la sesión ni perder datos.

### V. Interfaz estándar con Ionic

- La interfaz web y Android DEBE construirse con componentes de Ionic (línea base: 9) y un
  tema compartido.
- Los componentes Ionic DEBEN importarse como standalone desde `@ionic/angular`, configurados
  con `provideIonicAngular()`. NO DEBE usarse `IonicModule`.
- La navegación DEBE usar `ion-router-outlet` sobre Angular Router, conservando lazy loading y
  guards.
- Los datos que deban refrescarse al volver a una página DEBEN usar los eventos de ciclo de
  vida de Ionic (`ionViewWillEnter`), ya que las páginas pueden permanecer en memoria.
- El estado actualizado desde eventos o código asíncrono DEBE guardarse en signals.

Justificación: un mismo catálogo de componentes mantiene un formato uniforme en ambas versiones.

### VI. Un código, dos plataformas: web y Android

- Las versiones web y Android DEBEN compartir un único código base, con configuraciones de
  build separadas.
- La versión móvil DEBE empaquetarse con Apache Cordova y SOLO para Android
  (`cordova-android`, línea base: 15). iOS queda fuera del alcance.
- El build de Android DEBE ser una aplicación de cliente sin SSR ni dependencia de Express.
- Las funciones nativas DEBEN accederse mediante servicios que encapsulen los plugins de
  Cordova, con una alternativa definida para la web. Los componentes NO DEBEN llamar a los
  plugins directamente.
- La URL del backend DEBE configurarse por entorno, y el backend DEBE permitir por CORS los
  orígenes web y Android.

Justificación: compartir el código evita que las dos versiones diverjan.

### VII. Pruebas automatizadas

- Las pruebas unitarias DEBEN escribirse con Jest (`jest-preset-angular`) y cubrir la lógica de
  servicios, guards, interceptores, validaciones y estado.
- Las pruebas de pantallas DEBEN escribirse con Playwright y cubrir los flujos principales de
  cada historia de usuario.
- Playwright DEBE ejecutarse sobre la versión web, con tamaño de móvil y de escritorio. No
  sustituye la verificación en Android.
- Las pruebas NO DEBEN depender del backend ni de datos reales: los servicios se simulan según
  `contracts/openapi.yaml`.
- El proyecto NO DEBE mantener un segundo ejecutor de pruebas unitarias.

Justificación: la lógica y los flujos de puerta y retiro deben comprobarse en cada cambio.

### VIII. Separación de responsabilidades entre agentes

- El trabajo de implementación DEBE dividirse entre tres agentes con contexto y permisos
  independientes: `leader`, `builder` y `validator`.
- `leader` DEBE planificar desde `spec.md`, `plan.md`, `tasks.md`, contratos y constitución;
  dividir el trabajo en tareas atómicas; delegar cada tarea mediante un handoff acotado; y cerrar
  una tarea solo después de un veredicto `PASS`.
- Cada handoff de `leader` DEBE declarar explícitamente objetivo, requisitos, archivos permitidos,
  límites fuera de alcance, criterios de aceptación y verificación obligatoria.
- `builder` DEBE implementar una única tarea recibida y modificar únicamente sus archivos
  permitidos. NO DEBE alterar especificaciones, contratos, constitución ni planificar tareas
  adicionales.
- `builder` DEBE entregar el resultado mediante `impl-report.md`, incluyendo resumen, archivos
  modificados, fuentes consultadas y evidencia ejecutable.
- `validator` DEBE auditar el `git diff` en contexto limpio y modo solo lectura contra
  `spec.md`, `openapi.yaml`, la constitución vigente y la evidencia de pruebas. NO DEBE modificar
  código de producción ni corregir hallazgos por sí mismo.
- `validator` DEBE emitir `PASS`, `FAIL` o `NEEDS_CLARIFICATION` con severidades y evidencia
  verificable. Un `FAIL` solo se devuelve a `builder` con los hallazgos `BLOCKER` o `MAJOR`.
- Los agentes NO DEBEN compartir razonamiento interno, artefactos intermedios ni contexto de
  tareas ajenas por defecto. Las respuestas entre agentes se limitarán a handoffs, reportes y
  hallazgos necesarios para continuar el flujo.
- Las ejecuciones paralelas solo se permiten cuando las tareas usan archivos completamente
  disjuntos. Las tareas que compartan archivos se ejecutarán secuencialmente.
- Se permiten como máximo 3 iteraciones `builder ↔ validator` por tarea. Ante un tercer `FAIL`
  o `NEEDS_CLARIFICATION`, `leader` detiene el ciclo y escala la decisión al usuario.

Justificación: límites explícitos reducen el contexto acumulado, evitan cambios fuera de alcance
y permiten que la implementación y la validación sean revisadas de forma independiente.

## Restricciones técnicas

- Stack: Angular, Ionic, TypeScript en modo estricto, Jest, Playwright y Prettier.
- Web: SSR con `@angular/ssr`, Express y `@ionic/angular-server`.
- Android: Apache Cordova.
- El código que use APIs del navegador o nativas DEBE ser seguro durante el renderizado en
  servidor.
- Las dependencias nuevas DEBEN justificarse en el plan; primero se usan las capacidades nativas
  de Angular.
- La interfaz SHOULD cumplir WCAG 2.1 AA y ser usable en móvil y tablet.

## Flujo de desarrollo y calidad

- Las funcionalidades siguen el flujo Spec Kit: especificación, plan, tareas e implementación.
- El plan de cada funcionalidad DEBE verificar el cumplimiento de estos principios.
- Las funcionalidades complejas DEBEN seguir la separación de agentes `leader → builder →
  validator`. `leader` divide y delega, `builder` implementa una tarea atómica y `validator`
  verifica el resultado en contexto limpio antes del cierre.
- Antes de realizar cualquier cambio en el proyecto (código, configuración, dependencias, pruebas o
  arquitectura), DEBE consultarse siempre el MCP de **Context7** para verificar la documentación,
  APIs y buenas prácticas actualizadas de las librerías y versiones usadas (Angular, Ionic, Jest,
  Playwright, Cordova, etc.). Si la documentación consultada difiere de esta constitución,
  prevalece la constitución. Si el MCP de Context7 no está disponible en una sesión, la excepción
  DEBE documentarse por escrito y validarse contra las versiones instaladas o la documentación
  oficial.
- Toda tarea de diseño, implementación, pruebas o revisión de código Angular DEBE usar siempre
  la skill `angular-developer` (`.agents/skills/angular-developer/SKILL.md`) y consultar sus
  referencias aplicables. Si difiere de esta constitución, prevalece la constitución.
- Antes de integrar un cambio, el build web, el build de Android, las pruebas de Jest y las de
  Playwright DEBEN pasar.
- Los cambios de interfaz o de funciones nativas DEBEN verificarse en ambas plataformas.

## Governance

- Esta constitución prevalece sobre otras prácticas del proyecto.
- Toda enmienda DEBE documentar el motivo, ser aprobada por el responsable del proyecto e
  incluir un plan de migración si afecta a código existente.
- Versionado semántico: MAJOR para eliminar o redefinir principios de forma incompatible; MINOR
  para añadir principios o ampliar guías; PATCH para aclaraciones.
- Cada revisión de código DEBE comprobar el cumplimiento. Toda excepción DEBE justificarse por
  escrito en el plan de la funcionalidad.

**Version**: 1.5.0 | **Ratified**: 2026-12-31 | **Last Amended**: 2027-01-01
**Motivo de enmienda (1.5.0)**: se formaliza la separación de responsabilidades entre los agentes
`leader`, `builder` y `validator` para limitar el contexto, reducir cambios fuera de alcance y
mantener una validación independiente. No requiere migración de código existente.
