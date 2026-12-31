## MODIFIED Requirements

### Requirement: Playwright configuration

The project SHALL have Playwright installed and configured with a `playwright.config.ts` at the project root using a `webServer` on localhost. The `webServer` SHALL run the production server (`npm run start`) when `CI` or `PW_PROD_SERVER` is set and otherwise run the Next.js development server (`npm run dev`), disabling `reuseExistingServer` when production mode is forced so visual runs do not silently reuse a dev server.

#### Scenario: Running Playwright smoke tests

- **WHEN** `npx playwright test --project=smoke` is executed
- **THEN** Playwright SHALL run the smoke test project against the configured server

#### Scenario: Running Playwright exhaustive tests

- **WHEN** `npm run test:e2e:exhaustive` is executed
- **THEN** Playwright SHALL run the exhaustive test project with default parallel workers locally when `CI` is unset and with 1 worker in CI

#### Scenario: CI runs exhaustive project serially

- **WHEN** the `e2e` CI job runs `npm run test:e2e:exhaustive` with `CI` set
- **THEN** the `exhaustive` project SHALL use exactly 1 worker and the config SHALL document the shared production server on the shared `ubuntu-latest` runner

#### Scenario: Production server used when CI or PW_PROD_SERVER is set

- **WHEN** `CI` or `PW_PROD_SERVER` is set
- **THEN** Playwright SHALL start the production Next.js server with `reuseExistingServer` disabled

### Requirement: Playwright project configuration

The Playwright configuration SHALL define four projects: `smoke` (serial, 1 worker, 30s timeout, fast-fail), `exhaustive` (default parallel workers locally, explicit 1 worker in CI, comprehensive), `visual` (serial, 1 worker, fixed viewport, screenshot assertions), and `a11y` (serial, 1 worker, fake-camera permissions/args, axe-core audits). CI SHALL run smoke, exhaustive, visual, then `a11y` sequentially in the `e2e` job; `smoke` and `exhaustive` SHALL ignore visual and a11y test directories.

#### Scenario: Smoke project runs serially

- **WHEN** Playwright is run with the `--project=smoke` flag
- **THEN** tests SHALL run serially with a single worker and a 30-second timeout

#### Scenario: Exhaustive project concurrency is explicit

- **WHEN** the Playwright configuration is read
- **THEN** the `exhaustive` project SHALL declare `workers: process.env.CI ? 1 : undefined` with a comment explaining the shared production-server constraint

#### Scenario: Exhaustive project runs in parallel

- **WHEN** Playwright is run with the `--project=exhaustive` flag
- **THEN** tests SHALL run with multiple workers locally when `CI` is unset and with a single worker when `CI` is set

#### Scenario: Visual project runs serially

- **WHEN** Playwright is run with the `--project=visual` flag
- **THEN** visual regression tests SHALL run serially with a single worker

#### Scenario: Accessibility project runs serially

- **WHEN** Playwright is run with the `--project=a11y` flag
- **THEN** accessibility audit tests SHALL run serially with a single worker

#### Scenario: Smoke and exhaustive exclude accessibility tests

- **WHEN** `npm run test:e2e:smoke`, `npm run test:e2e:exhaustive`, or `npm run test:e2e` is executed
- **THEN** tests under `e2e/a11y/` SHALL NOT run as part of those projects

#### Scenario: CI runs smoke before exhaustive

- **WHEN** the `e2e` CI job runs
- **THEN** it SHALL execute `npm run test:e2e:smoke` before `npm run test:e2e:exhaustive`, and SHALL NOT run exhaustive E2E if smoke fails
