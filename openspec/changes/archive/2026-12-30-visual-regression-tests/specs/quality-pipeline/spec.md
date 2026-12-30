## ADDED Requirements

### Requirement: Visual regression screenshot project

The project SHALL define a `visual` Playwright project that runs screenshot assertions using `expect(page).toHaveScreenshot()` against deterministic, route-mocked home, search, and result states. The project SHALL use a fixed viewport, serial execution (`workers: 1`), disabled animations/caret, and a production-build web server for visual runs. The visual tests SHALL use route mocks for `/api/cima*` and SHALL NOT depend on the live CIMA API or dynamic data. The existing `smoke` and `exhaustive` projects SHALL ignore the visual test directory so visual assertions do not duplicate or leak into the existing E2E suites.

#### Scenario: Visual project runs stable home and search states

- **WHEN** `npm run test:e2e:visual` is executed
- **THEN** the `visual` project SHALL render the home page and a mocked empty-search state and compare screenshots against committed baselines

#### Scenario: Visual project runs all result status states

- **WHEN** `npm run test:e2e:visual` is executed
- **THEN** the `visual` project SHALL render mocked RED, AMBER, GREEN, and YELLOW result states via `/api/cima*` route mocks and compare screenshots against committed baselines

#### Scenario: Screenshot mismatch fails the visual project

- **WHEN** a rendered state differs from its committed baseline beyond the configured tolerance
- **THEN** the visual Playwright test SHALL fail and report a screenshot diff

#### Scenario: Existing smoke and exhaustive projects exclude visual tests

- **WHEN** `npm run test:e2e:smoke` or `npm run test:e2e:exhaustive` is executed
- **THEN** the visual screenshot tests SHALL NOT run as part of those projects

#### Scenario: Visual tests run against a production server

- **WHEN** the visual test npm scripts run
- **THEN** Playwright SHALL start the production Next.js server (`npm run start`) rather than the development server, so screenshots do not include dev-only indicators or rendering

---

### Requirement: Visual regression baselines and update command

The visual regression screenshot baselines SHALL be committed to Git under the Playwright snapshot directory (`e2e/visual/visual.spec.ts-snapshots/`), retaining Playwright's platform suffix so Linux CI baselines and local platform baselines do not collide. The project SHALL provide an `npm run test:e2e:visual:update` command that updates the local platform's baselines, and SHALL document that command plus the pinned Linux baseline regeneration command using the official Playwright Docker image matching the `@playwright/test` version and CI `ubuntu-latest` environment. Updating baselines SHALL NOT require changing Vitest configuration or coverage thresholds.

#### Scenario: Baselines are stored in version control

- **WHEN** the repository is cloned
- **THEN** committed screenshot baselines for the visual project SHALL be present under `e2e/visual/visual.spec.ts-snapshots/`

#### Scenario: Documented command updates local baselines

- **WHEN** a developer runs `npm run test:e2e:visual:update`
- **THEN** Playwright SHALL run the `visual` project with `--update-snapshots` and write updated baselines for the local platform

#### Scenario: Linux CI baselines are regenerated in pinned Docker image

- **WHEN** a developer follows the documented Linux baseline regeneration command
- **THEN** the command SHALL run the official Playwright Docker image pinned to the `@playwright/test` version (e.g. `mcr.microsoft.com/playwright:v1.66.1-noble`) and update the `-linux` baseline files

#### Scenario: Vitest coverage thresholds remain unaffected

- **WHEN** `npm run test:coverage` is executed
- **THEN** Vitest SHALL continue to enforce the 80% line and 80% branch coverage thresholds and exclude `e2e/**` from unit test collection

---

### Requirement: Visual regression CI step

The CI workflow SHALL run the visual regression Playwright project in the existing `e2e` job after smoke and exhaustive E2E tests. A visual screenshot mismatch SHALL fail the `e2e` job and block the pull request from merging. The CI step SHALL use the committed Linux baselines and SHALL NOT require an external visual testing service.

#### Scenario: Visual assertions pass in CI

- **WHEN** the `e2e` job runs with committed Linux baselines matching the rendered output
- **THEN** the visual regression step SHALL pass and the `e2e` job SHALL report success if all other steps pass

#### Scenario: Visual mismatch fails CI

- **WHEN** a rendered screenshot differs from its committed Linux baseline in the `e2e` job
- **THEN** the visual regression step SHALL fail and the `e2e` job SHALL fail, blocking merge

#### Scenario: Visual step runs after exhaustive tests

- **WHEN** the `e2e` job executes
- **THEN** smoke tests SHALL run first, then exhaustive tests, then visual regression assertions

---

## MODIFIED Requirements

### Requirement: E2E job (merge gate)

The CI workflow SHALL include an `e2e` job that runs: Next.js build, Playwright browser installation, smoke E2E tests, exhaustive E2E tests, then visual regression tests sequentially. This job MUST pass before a pull request can be merged. The `e2e` job SHALL NOT have `continue-on-error` enabled. When any step in the `e2e` job fails, the workflow SHALL upload the Playwright HTML report and test results as workflow artifacts for inspection.

#### Scenario: All E2E steps pass

- **WHEN** all steps in the `e2e` job succeed
- **THEN** the `e2e` job SHALL report success and the PR SHALL be eligible for merge

#### Scenario: Smoke E2E test fails

- **WHEN** any Playwright smoke E2E test fails
- **THEN** the `e2e` job SHALL fail and block the PR from merging, and exhaustive E2E tests and visual regression tests SHALL NOT run

#### Scenario: Exhaustive E2E test fails

- **WHEN** any Playwright exhaustive E2E test fails
- **THEN** the `e2e` job SHALL fail and block the PR from merging, and visual regression tests SHALL NOT run

#### Scenario: Visual regression test fails

- **WHEN** any Playwright visual regression screenshot assertion fails
- **THEN** the `e2e` job SHALL fail and block the PR from merging

#### Scenario: E2E job runs on pull requests

- **WHEN** a pull request is opened or updated against the main branch
- **THEN** the `e2e` job SHALL run (not restricted to main branch only)

#### Scenario: E2E job failure uploads diagnostic artifacts

- **WHEN** any step in the `e2e` job fails
- **THEN** the workflow SHALL upload `playwright-report/` and `test-results/` as a workflow artifact

---

### Requirement: Playwright configuration

The project SHALL have Playwright installed and configured with a `playwright.config.ts` at the project root using a `webServer` on localhost. The `webServer` SHALL run the production server (`npm run start`) when `CI` or `PW_PROD_SERVER` is set and otherwise run the Next.js development server (`npm run dev`), disabling `reuseExistingServer` when production mode is forced so visual runs do not silently reuse a dev server.

#### Scenario: Running Playwright smoke tests

- **WHEN** `npx playwright test --project=smoke` is executed
- **THEN** Playwright SHALL run the smoke test project against the configured server

#### Scenario: Running Playwright exhaustive tests

- **WHEN** `npx playwright test --project=exhaustive` is executed
- **THEN** Playwright SHALL run the exhaustive test project with parallel workers

#### Scenario: Production server used when CI or PW_PROD_SERVER is set

- **WHEN** `CI` or `PW_PROD_SERVER` is set
- **THEN** Playwright SHALL start the production Next.js server with `reuseExistingServer` disabled

---

### Requirement: Test script entries in package.json

The project SHALL define the following npm scripts in `package.json`:

- `test`: runs `vitest run`
- `test:coverage`: runs `vitest run --coverage`
- `test:e2e`: runs `playwright test --project=smoke --project=exhaustive`
- `test:e2e:smoke`: runs `playwright test --project=smoke`
- `test:e2e:exhaustive`: runs `playwright test --project=exhaustive`
- `test:e2e:visual`: builds and runs `playwright test --project=visual` against the production server
- `test:e2e:visual:update`: builds and runs `playwright test --project=visual --update-snapshots` against the production server

#### Scenario: Running unit tests via npm script

- **WHEN** `npm test` is executed
- **THEN** Vitest SHALL run all unit tests once and exit

#### Scenario: Running coverage report via npm script

- **WHEN** `npm run test:coverage` is executed
- **THEN** Vitest SHALL run all unit tests with coverage and enforce thresholds

#### Scenario: Running E2E tests via npm script

- **WHEN** `npm run test:e2e` is executed
- **THEN** Playwright SHALL run the smoke and exhaustive E2E projects and SHALL NOT run the visual project

#### Scenario: Running visual regression tests via npm script

- **WHEN** `npm run test:e2e:visual` is executed
- **THEN** Playwright SHALL build the app and run the visual project against the production server

---

### Requirement: Playwright project configuration

The Playwright configuration SHALL define three projects: `smoke` (serial, single worker, 30-second timeout, fast-fail gate), `exhaustive` (parallel, multiple workers, comprehensive), and `visual` (serial, single worker, fixed viewport, screenshot regression assertions). In CI, smoke and exhaustive SHALL run sequentially in the same job with smoke first as a fast-fail gate, followed by the visual project in the same `e2e` job. The `smoke` and `exhaustive` projects SHALL ignore the visual test directory.

#### Scenario: Smoke project runs serially

- **WHEN** Playwright is run with the `--project=smoke` flag
- **THEN** tests SHALL run serially with a single worker and a 30-second timeout

#### Scenario: Exhaustive project runs in parallel

- **WHEN** Playwright is run with the `--project=exhaustive` flag
- **THEN** tests SHALL run with multiple workers for parallel execution

#### Scenario: Visual project runs serially

- **WHEN** Playwright is run with the `--project=visual` flag
- **THEN** visual regression tests SHALL run serially with a single worker

#### Scenario: CI runs smoke before exhaustive

- **WHEN** the `e2e` CI job runs
- **THEN** it SHALL execute `npm run test:e2e:smoke` before `npm run test:e2e:exhaustive`, and SHALL NOT run exhaustive E2E if smoke fails
