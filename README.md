# BraveGenerationApp

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.2.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with [Jest](https://jestjs.io/) (`jest-preset-angular`), use the following command:

```bash
npm test
```

For watch mode or coverage:

```bash
npm run test:watch
npm run test:coverage
```

## Running end-to-end tests

To execute end-to-end (e2e) tests with [Playwright](https://playwright.dev/) on desktop and mobile viewports:

```bash
npx playwright install chromium
npm run test:e2e
```

## Android build (Cordova)

To generate the client-only bundle (without SSR or Express) for Apache Cordova Android:

```bash
npm run build:android
```

Output is written to `dist/brave-generation-app-android/` with `baseHref: "./"`.

## Google Stitch MCP

The workspace MCP server is configured in `.mcp.json`. Set a user environment variable named `STITCH_API_KEY` to your Google Stitch API key, then restart VS Code so Copilot can read it. Do not put the key in the configuration file or commit it.

In VS Code, open Copilot Chat and start the `stitch` MCP server from the MCP Servers controls. The project-level configuration is enabled by `.vscode/settings.json`.

## Context7 MCP

Per `.specify/memory/constitution.md`, every change in this project should consult the **Context7** MCP server to verify up-to-date documentation, APIs, and best practices.

To configure it in the workspace root `.mcp.json` (enabled by `.vscode/settings.json`), add the hosted HTTP server under `mcpServers`:

```json
{
  "mcpServers": {
    "context7": {
      "type": "http",
      "url": "https://mcp.context7.com/mcp",
      "headers": {
        "Authorization": "Bearer ${CONTEXT7_API_KEY}"
      }
    }
  }
}
```

Set `CONTEXT7_API_KEY` as a user environment variable (optional, recommended to avoid anonymous rate limits; get a free key at `https://context7.com/dashboard`). Do not put literal API keys in `.mcp.json` or commit them.

Alternatively, you can install the `Upstash.context7-mcp` extension in VS Code or use the local stdio server (`npx -y @upstash/context7-mcp`) if your MCP client requires stdio.

## Red de agentes (arnés)

El flujo de trabajo multi-agente vive en `.github/agents/` con separación de deberes:

- **`leader`** (`.github/agents/leader.agent.md`): planifica con Spec Kit, divide tareas atómicas, delega a `builder`/`validator` y cierra tras `PASS` (no edita código de producción).
- **`builder`** (`.github/agents/builder.agent.md`): implementa una única tarea consultando Context7 y `angular-developer`, y ejecuta el gate antes de entregar.
- **`validator`** (`.github/agents/validator.agent.md`): audita en contexto limpio y **solo lectura** (sin herramienta de edición) contra `spec.md`, `contracts/openapi.yaml`, `constitution.md` y los gates ejecutables.

Para correr manualmente el gate determinista (ESLint + Jest + build web SSR + build Android):

```bash
npm run verify
```

Para incluir las pruebas Playwright en escritorio y móvil:

```bash
npm run verify:e2e
```

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
