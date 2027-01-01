### Reporte de implementación: T016 — evidencia para reauditoría

- **Resumen**: Esta iteración modifica exclusivamente este informe. No implementa código ni establece la autoría histórica de la implementación. T016 queda pendiente de reauditoría; los resultados de gates no constituyen un PASS de la tarea.
- **Alcance documental**: `specs/001-registro-asistencia/reviews/T016/impl-report.md`. El archivo está sin seguimiento, por lo que `git diff --stat` no muestra su contenido; el estado Git no es un diff de contenido.

#### Evidencia de handoff y límites

- **Reporte del primer intento** (según el handoff): el builder indicó que no escribió archivos. Su estado acotado indicaba `session.service.ts`, `api.interceptor.ts` y `api.interceptor.spec.ts` modificados previamente; `session.service.spec.ts`, `auth-api.service*.ts` y `features/auth/` figuraban sin seguimiento. La mención del directorio `features/auth/` no demuestra qué archivos individuales existían.
- **Reporte de la iteración 2**: se reportó `git status --short` con `??` para `src/app/features/auth/data/auth.facade.ts`, `src/app/features/auth/data/auth.facade.spec.ts` y este informe. El `git diff --stat` acotado no pudo mostrar su contenido por estar sin seguimiento. Este estado reportado no prueba autoría.
- **Observación del validator anterior** (según el handoff): `git status --short --untracked-files=all` tenía 55 entradas; las tres rutas anteriores seguían sin seguimiento. No había baseline limpio ni commit base para atribuir los cambios de T016; existen rutas ajenas al alcance que no deben alterarse.
- **Observación en esta iteración**: el mismo comando muestra 55 entradas y confirma `??` para las tres rutas. Hay cambios tracked y archivos sin seguimiento fuera de este alcance; no se afirma que el árbol global esté limpio.
- **Límite histórico**: no existe snapshot, hash ni contenido de esos archivos anterior a la primera implementación exitosa. Git no establece su atribución histórica y no se dispone de un diff de contenido anterior para inventar o reconstruir.
- **Corrección puntual** (según la validación anterior comunicada en el handoff): se validó la resolución del bug `expires_in <= 0`. El informe de iteración 2 describió rechazo antes de iniciar sesión, propagación del error sin éxito y cobertura de cero y negativo. Esa validación puntual y los gates aprobados no equivalen a un PASS de T016.

#### Instrucciones para la siguiente validación

El validator debe abrir y revisar **íntegramente** los seis archivos de T016 y este informe, sin depender solo de `git diff`:

1. `src/app/features/auth/data/auth.facade.ts`
2. `src/app/features/auth/data/auth.facade.spec.ts`
3. `src/app/core/auth/session.service.ts`
4. `src/app/core/auth/session.service.spec.ts`
5. `src/app/core/http/api.interceptor.ts`
6. `src/app/core/http/api.interceptor.spec.ts`
7. `specs/001-registro-asistencia/reviews/T016/impl-report.md`

Debe revisar también los cambios y archivos tracked relevantes, comparando el contenido actual con la tarea, la especificación y el contrato. Debe separar expresamente la conformidad actual de la atribución histórica, que permanece sin establecer.

#### Referencias y verificación

- **Referencias consultadas**: constitución; `tasks.md` (T016); `spec.md` (FR-001/FR-002); `contracts/openapi.yaml` (`/login`); informe anterior y handoff. Context7, `angular-developer` y `cmc-architecture`: no aplican a esta edición exclusivamente documental.
- **Reporte anterior**: la iteración 2 registró PASS de 13 suites y 132 tests, builds web y Android con initial de 465.00 kB y 430.22 kB respectivamente, y E2E omitido.
- **Verificación actual**: se ejecutó el gate obligatorio pese a la instrucción del handoff de no ejecutar builds ni tests. `bash scripts/verify-all.sh` falló al no estar disponible `/bin/bash` en WSL; con `C:\Program Files\Git\bin\bash.exe scripts/verify-all.sh` pasó lint, Jest (13 suites, 132 tests), build web (initial 465.00 kB) y build Android (initial 430.22 kB). Jest emitió advertencias TS151001. No se ejecutó E2E; no se modificaron pantallas.
- **Riesgos y bloqueo**: no hay baseline histórico verificable para atribuir el contenido; corresponde al validator determinar la conformidad actual independientemente de ese límite.
