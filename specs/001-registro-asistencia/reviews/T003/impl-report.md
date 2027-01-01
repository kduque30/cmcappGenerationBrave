### Reporte de implementación: T003
- **Resumen**: Utilidades puras para nombres, edad recibida, fecha calendario, instantes en Panamá y estados explícitos. Las entradas inválidas se presentan como desconocidas; no se infiere ausencia ni confirmación. Iteración 2: se aceptan variantes RFC 3339 con separador `t` y sufijo `z` minúsculos, normalizándolas antes de crear el instante.
- **Archivos modificados**: `src/app/shared/utils/attendance-formatters.ts`, `src/app/shared/utils/attendance-formatters.spec.ts` y este informe (archivos nuevos sin seguimiento, por lo que `git diff --stat` no los incluye). El cambio preexistente en la constitución permanece intacto.
- **Referencias consultadas**:
  - Context7: no disponible en esta sesión; excepción registrada. Se validó contra las versiones instaladas (`Angular 22.3`, `Jest 30.5.2`) y el comportamiento nativo de `Date`/`Intl` en el entorno.
  - `angular-developer`: N/A; utilidades TypeScript sin APIs Angular.
  - `cmc-architecture`: utilidades y pruebas en `shared/`, sin imports entre capas ni acceso HTTP.
  - `specs/001-registro-asistencia/spec.md` FR-011 y zona de Panamá, `plan.md`, `tasks.md`, `contracts/openapi.yaml` (búsqueda y asistencia diaria).
- **Evidencia de verificación**:
  - `bash scripts/verify-all.sh`: PASS mediante `& 'C:\Program Files\Git\bin\bash.exe' scripts/verify-all.sh`; lint, Jest y ambos builds.
  - `npm test -- --ci`: PASS dentro de verify-all, 3 suites y 37 pruebas; incluye la regresión de `t`/`z`.
  - La iteración anterior con `$env:TZ='Pacific/Kiritimati'` pasó; no fue requerida como repetición por esta tarea.
  - `npm run build`: PASS, initial 464.22 kB.
  - `npm run build:android`: PASS, initial 429.44 kB.
  - `npm run test:e2e`: SKIP; no se modificaron pantallas ni flujos.
- **Riesgos, supuestos o bloqueos**: Los estados son valores explícitos aportados por el consumidor; `inClass=false` de búsqueda no determina ausencia ni salida. El formato depende de los datos regionales `es-PA` disponibles en la plataforma. Aviso preexistente TS151001 de ts-jest durante las pruebas.

### Aislamiento de alcance — iteración 3

| Archivos autorizados de T003 | Estado Git |
|---|---|
| `src/app/shared/utils/attendance-formatters.ts` | Sin seguimiento (`??`) |
| `src/app/shared/utils/attendance-formatters.spec.ts` | Sin seguimiento (`??`) |
| `specs/001-registro-asistencia/reviews/T003/impl-report.md` | Sin seguimiento (`??`) |

En esta iteración solo se añadió esta sección al informe. No se intentó resolver ni revertir los cambios externos reportados; el análisis de implementación se limita a los tres archivos anteriores y no afirma que el estado global del repositorio esté limpio. El primer PASS de T001 registró cambios ajenos como preexistentes en el workspace; esto no establece su procedencia ni fecha.

Comandos ejecutados en Git Bash y resultados literales, limitados a las tres rutas:

```text
$ git status --short --untracked-files=all -- src/app/shared/utils/attendance-formatters.ts src/app/shared/utils/attendance-formatters.spec.ts specs/001-registro-asistencia/reviews/T003/impl-report.md
?? specs/001-registro-asistencia/reviews/T003/impl-report.md
?? src/app/shared/utils/attendance-formatters.spec.ts
?? src/app/shared/utils/attendance-formatters.ts

$ git diff --stat -- src/app/shared/utils/attendance-formatters.ts src/app/shared/utils/attendance-formatters.spec.ts specs/001-registro-asistencia/reviews/T003/impl-report.md
(sin salida)

$ git diff --cached --stat -- src/app/shared/utils/attendance-formatters.ts src/app/shared/utils/attendance-formatters.spec.ts specs/001-registro-asistencia/reviews/T003/impl-report.md
(sin salida)
```

Los dos `diff` no enumeran archivos sin seguimiento; el `status` anterior sí los enumera individualmente.

Verificación en Git Bash (extractos literales; ambos comandos terminaron con código 0):

```text
$ git diff --check
(sin salida)

$ bash scripts/verify-all.sh
Test Suites: 3 passed, 3 total
Tests:       37 passed, 37 total
                     | Initial total    | 464.22 kB |               122.52 kB
                    | Initial total | 429.44 kB |               112.01 kB
==> OK: todos los gates solicitados pasaron.
```

E2E: no aplica; no se modificaron pantallas ni flujos.

### Resolución autorizada — T003, iteración 4

- **Decisión de alcance**: después de la escalación por el hallazgo MINOR del validator (se
  rechazaba `2016-12-31T23:59:60Z`), el usuario decidió expresamente «admitir los segundos
  intercalares de RFC 3339». Se resolvió según esa autorización; no se aceptó arbitrariamente
  cualquier valor `:60`.
- **Resolución técnica**: el parser valida el calendario, hora, minuto, segundo y offset antes
  de construir el instante, sin usar `Date.parse` para normalizar la entrada. Calcula el instante
  restando el offset firmado y comprueba que un segundo `:60`, llevado a su segundo base `:59`,
  mapea exactamente a `23:59:59 UTC` en una fecha anunciada. El `Date` correspondiente conserva
  el minuto del punto leap al presentarse en Panamá, en vez de avanzar al minuto siguiente.
- **Eventos UTC positivos incorporados**: tabla histórica conocida hasta la última inserción
  anunciada, el `2016-12-31`: `1972-06-30`, `1972-12-31`, `1973-12-31`, `1974-12-31`,
  `1975-12-31`, `1976-12-31`, `1977-12-31`, `1978-12-31`, `1979-12-31`, `1981-06-30`,
  `1982-06-30`, `1983-06-30`, `1985-06-30`, `1987-12-31`, `1989-12-31`, `1990-12-31`,
  `1992-06-30`, `1993-06-30`, `1994-06-30`, `1995-12-31`, `1997-06-30`, `1998-12-31`,
  `2005-12-31`, `2008-12-31`, `2012-06-30`, `2015-06-30` y `2016-12-31`. No se asumen
  eventos posteriores: una futura inserción requerirá actualizar la tabla según el anuncio IERS.
- **Fracciones/presentación**: se acepta `.` seguido de uno o más dígitos RFC 3339. Puesto que
  los formatters públicos presentan solo fecha y hora/minuto, se conservan internamente hasta
  tres dígitos de milisegundo; dígitos posteriores se truncan, nunca se redondean. La precisión
  descartada no puede modificar la salida en minutos.
- **Pruebas añadidas**: los tres equivalentes anunciados
  (`2016-12-31T23:59:60Z`, `2016-12-31T18:59:60-05:00`,
  `2017-01-01T00:59:60+01:00`), fracciones de precisión variable, offsets que cruzan fecha,
  inválidos/segundos no anunciados y el límite `59.999…` sin rollover. Se conservan las pruebas
  existentes para `t` y `z` minúsculas.
- **Fuentes consultadas en esta iteración**:
  - Context7 / RFC Editor, RFC 3339 §§5.6–5.7 y Appendix D: sintaxis de fracción, rango de hora,
    segundos `60` solo en inserción positiva anunciada, instante UTC común y offsets definidos
    como hora local menos UTC. Appendix D contiene la tabla publicada hasta 1998; se complementó
    con la lista histórica autorizada de inserciones UTC conocidas hasta 2016-12-31.
  - Context7 / MDN Web Docs, `Date.UTC()` y `Date`: los años 0–99 se remapean a 1900–1999 y los
    componentes fuera de rango se normalizan; por ello se evita `Date.parse` como validador y se
    establece el año UTC explícitamente. `Intl.DateTimeFormat` solo recibe el instante ya validado.
  - `angular-developer`: `SKILL.md` y `references/pipes.md`; helper de formato como función pura.
  - `cmc-architecture`: skill leída; solo se modifican utilidades y pruebas dentro de `shared/`,
    sin dependencias de otras capas.
  - Contrato: `contracts/openapi.yaml`, esquema de asistencia y campos `createdAt` y
    `checkedOutAt` con `format: date-time`; spec: FR-011 y zona de Panamá.
- **Estado Git previo, estrictamente acotado**: al iniciar esta resolución, el `git status
  --short --untracked-files=all` filtrado a los tres paths permitidos mostraba los tres como
  `??` (sin seguimiento); `git diff --stat` y `git diff --cached --stat` para esos paths no
  mostraban salida. Esos datos no describen el estado global del repositorio ni atribuyen la
  procedencia de otros cambios del workspace. No se editaron otros paths ni se marcaron tareas.
- **Identidad/operaciones**: unir y mostrar componentes de nombre no confirma la identidad de
  nadie; el formateo de un timestamp tampoco afirma que una operación de asistencia se haya
  guardado.
- **Evidencia de verificación de esta iteración**:
  - `npx tsc --noEmit -p tsconfig.spec.json`: PASS.
  - `npm test -- --ci`: PASS, 11 suites y 113 pruebas.
  - `npm run build`: PASS mediante `bash scripts/verify-all.sh`; initial total 464.45 kB.
  - `npm run build:android`: PASS mediante `bash scripts/verify-all.sh`; initial total 429.66 kB.
  - `bash scripts/verify-all.sh` en Git Bash: PASS; lint/fronteras, Jest, build web y build Android.
  - `npm run test:e2e`: SKIP; solo se modificaron utilidades y pruebas unitarias, sin pantallas
    ni flujos.
  - Jest conserva el aviso informativo preexistente `TS151001` de ts-jest sobre
    `esModuleInterop`; no impidió el PASS.
