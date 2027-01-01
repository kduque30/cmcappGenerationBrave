### Reporte de implementación: T002a
- **Resumen**: Se añadieron tipos para las respuestas paginada y directa de `/search-children`, incluyendo el contacto y su parentesco. Las propiedades nulas del contrato son obligatorias y nullable; no se añadió `birthDate` ni se atribuyó otro campo al backend.
- **Archivos modificados**:
  - `src/app/shared/models/child-search.ts` — nuevo; 31 líneas.
  - `specs/001-registro-asistencia/reviews/T002a/impl-report.md` — nuevo.
- **Referencias consultadas**:
  - Context7: TypeScript 6 (`/microsoft/typescript`), interfaces, uniones y nullabilidad bajo modo estricto.
  - `angular-developer`: skill leída; no se aplican referencias específicas de Angular para estos DTO sin comportamiento.
  - `cmc-architecture`: skill leída; modelos ubicados en `shared/models`, sin dependencias ni cruces entre capas.
  - Contrato: `contracts/openapi.yaml`, ruta `GET /search-children` y esquemas `ChildSearchResult`, `ChildSearchItem`, `ChildSearchContact`.
- **Evidencia de verificación**:
  - `bash scripts/verify-all.sh`: FAIL. El Bash del sistema no tiene una distribución WSL disponible. Reintentado con Git Bash: se detuvo en ESLint porque no existe `node_modules/.bin/eslint`.
  - `npm test -- --ci`: FAIL; el ejecutable `jest` no está disponible en `node_modules`.
  - `npm run build`: FAIL; la instalación no resuelve módulos de Ionic (`@ionic/angular/*` y `@ionic/angular-server`). No se generó tamaño inicial.
  - `npm run build:android`: FAIL por los mismos módulos de Ionic; no se generó tamaño inicial.
  - `tsc --ignoreConfig --strict --noEmit --target ES2022 --module preserve src/app/shared/models/child-search.ts`: PASS.
  - `npm run test:e2e`: SKIP_ENV; no requerido al no haber cambios de UI o flujo.
- **Riesgos, supuestos o bloqueos**: El gate completo queda bloqueado por dependencias/herramientas locales ausentes o no resolubles. Se detectaron cambios preexistentes en el árbol de trabajo (incluida la constitución); se conservaron intactos.

#### Continuación: restauración de dependencias y gate
- **Entorno inicial**: Windows, Node `v24.15.0`, npm `10.0.0`, lockfile v3. `npm ls --depth=0` falló con `ELSPROBLEMS`: faltaban, entre otros, ESLint, Jest e Ionic. Sus versiones estaban presentes en el lockfile. El lockfile oculto de `node_modules` registraba 371 entradas, 14 ausentes del lockfile del proyecto y 15 con versiones diferentes.
- **Referencias**: Context7 `/npm/cli` (documentación 10.9.4, versión más cercana disponible): `npm ci` elimina el contenido preexistente de `node_modules` y no modifica los archivos de manifiesto o lock. Código local de npm 10.0.0: `lib/commands/ci.js`, líneas 80-96.
- **Intento**: `npm ci --dry-run --ignore-scripts --no-audit --no-fund --maxsockets=1` terminó con código 0 y `added 996 packages in 53s`. No se ejecutó una instalación real, por el riesgo de perder el contenido preexistente.
- **Efecto inesperado observado**: después del ensayo, `node_modules` contenía únicamente `.package-lock.json`, con 996 entradas; antes tenía directorios de dependencias y el lock oculto registraba 371 entradas. `Test-Path node_modules\@angular\core\package.json` y `Test-Path node_modules\typescript\package.json` dieron `False`, y `npm ls --depth=0` informó también que faltaban Angular y TypeScript. No se borraron archivos manualmente. Se detuvo cualquier nuevo intento para evitar más riesgo; no se puede atribuir concluyentemente el cambio a una causa sin investigación adicional.
- **Gate: FAIL**. `wsl.exe -e bash -lc 'echo WSL_OK'` terminó con código 1 (`execvpe(bash) failed: No such file or directory`). Con `& 'C:\Program Files\Git\bin\bash.exe' scripts/verify-all.sh`, tanto antes como después del ensayo, el gate terminó con código 1 en `[1/4]`: `eslint` no se reconoce. Las etapas Jest, build web y build Android no se ejecutaron en esta continuación; los resultados anteriores corresponden a la ejecución histórica arriba. E2E no requerido para este cambio sin UI.
- **Archivos**: `git diff --quiet -- package.json package-lock.json` terminó con código 0. No se modificaron fuentes ni configuración versionada; este reporte es el único archivo actualizado para la continuación. Los cambios preexistentes del árbol de trabajo permanecieron sin tocar.

#### Continuación autorizada: instalación real y verificación
- **Referencia**: Context7 `/npm/cli` v10.9.4 (la más cercana disponible a npm 10.0.0): `npm ci` elimina `node_modules` y no escribe los manifiestos.
- **`npm ci`**: PASS, código 0. Resultado: `added 808 packages, and audited 809 packages in 1m`. Avisos de obsolescencia para `dts-resolver@3.0.0`, `glob@10.5.0` y `glob@13.0.7`; auditoría: `18 moderate severity vulnerabilities`. No se aplicaron correcciones automáticas.
- **`& 'C:\Program Files\Git\bin\bash.exe' scripts/verify-all.sh`**: PASS, código 0. Se usó Git Bash porque WSL falló en la continuación anterior. Etapas:
  - `npm run lint`: PASS.
  - `npm test -- --ci`: PASS, `Test Suites: 2 passed, 2 total`; `Tests: 5 passed, 5 total`. Aviso `ts-jest`: `TS151001` recomienda considerar `esModuleInterop` si hay problemas con imports.
  - `npm run build`: PASS; initial web `464.22 kB` (transferencia estimada `122.52 kB`).
  - `npm run build:android`: PASS; initial Android `429.44 kB` (transferencia estimada `112.01 kB`).
  - `npm run test:e2e`: SKIP; no requerido para una tarea sin UI.
- **Errores**: ninguno en esta continuación. Persisten los avisos y vulnerabilidades indicados arriba.
- **Integridad**: los hashes SHA-256 de `package.json` y `package-lock.json` coincidieron antes y después de `npm ci`; `git diff --quiet -- package.json package-lock.json` terminó con código 0. El estado de Git permaneció igual al inicial; solo se actualizó este reporte y se conservaron los cambios preexistentes. No se hizo commit ni push.
