# Quality Pipeline

## Purpose

GitHub Actions CI pipeline, Test-Driven Development mandate, Vitest unit test configuration with coverage enforcement, Playwright E2E test suites (smoke, exhaustive, and visual regression), and npm scripts — ensuring code quality through automated checks, branch protection, and test-first development practices.

## Requirements

### Requirement: GitHub Actions CI workflow

The project SHALL have a GitHub Actions workflow file at `.github/workflows/ci.yml` that runs on pull requests to main and on pushes to main. The workflow SHALL define three parallel jobs: `check`, `e2e`, and `openspec`. All three jobs SHALL be required status checks for branch protection on `main`, enforced via GitHub branch protection rules.

#### Scenario: Pull request opened against main

- **WHEN** a pull request is opened or updated against the main branch
- **THEN** the CI workflow SHALL run the `check`, `e2e`, and `openspec` jobs in parallel

#### Scenario: Push to main

- **WHEN** code is pushed to the main branch
- **THEN** the CI workflow SHALL run the `check`, `e2e`, and `openspec` jobs

#### Scenario: Branch protection blocks merge on failing CI

- **WHEN** the `check`, `e2e`, or `openspec` status check is failing or pending on a pull request
- **THEN** GitHub SHALL prevent the pull request from being merged to `main`

### Requirement: OpenSpec validation job (merge gate)

The CI workflow SHALL include an `openspec` job that validates the repository's OpenSpec specs and in-flight changes in strict mode. The job SHALL install the OpenSpec CLI globally at version `@fission-ai/openspec@1.8.0` and run `openspec validate --all --strict`. This job MUST pass before a pull request can be merged. The job SHALL NOT install project dependencies.

#### Scenario: All OpenSpec artifacts are valid

- **WHEN** all main specs under `openspec/specs/**` and all in-flight changes under `openspec/changes/**` pass strict validation
- **THEN** the `openspec` job SHALL report success and the PR SHALL be eligible for merge

#### Scenario: An OpenSpec artifact is invalid

- **WHEN** `openspec validate --all --strict` reports an ERROR-level issue in any spec or change
- **THEN** the `openspec` job SHALL fail and block the PR from merging

#### Scenario: Only INFO-level issues present

- **WHEN** `openspec validate --all --strict` reports only INFO-level issues (no errors)
- **THEN** the `openspec` job SHALL pass

#### Scenario: Pinned CLI version is installed

- **WHEN** the `openspec` job runs
- **THEN** it SHALL install `@fission-ai/openspec` version `1.8.0` globally

#### Scenario: Job does not install project dependencies

- **WHEN** the `openspec` job runs
- **THEN** it SHALL NOT run `npm ci`

### Requirement: Check job (merge gate)

The CI workflow SHALL include a `check` job that runs: Next.js build, ESLint, Prettier formatting check (`npm run format:check`), TypeScript typecheck (`tsc --noEmit`), and Vitest unit tests with coverage (enforcing 80% threshold). This job MUST pass before a pull request can be merged. This job SHALL NOT run E2E tests.

#### Scenario: All check steps pass

- **WHEN** all steps in the check job succeed
- **THEN** the check job SHALL report success and the PR SHALL be eligible for merge

#### Scenario: Coverage below threshold

- **WHEN** the Vitest coverage step reports line or branch coverage below 80%
- **THEN** the check job SHALL fail and block the PR from merging

#### Scenario: Build or typecheck fails

- **WHEN** `next build` or `tsc --noEmit` fails
- **THEN** the check job SHALL fail and block the PR from merging

#### Scenario: Formatting check fails

- **WHEN** `npm run format:check` reports a file not formatted according to Prettier
- **THEN** the check job SHALL fail and block the PR from merging

### Requirement: E2E job (merge gate)

The CI workflow SHALL include an `e2e` job that runs: Next.js build, Playwright browser installation, smoke E2E tests, exhaustive E2E tests, visual regression tests, then the accessibility audit sequentially. This job MUST pass before a pull request can be merged. The `e2e` job SHALL NOT have `continue-on-error` enabled. When any step in the `e2e` job fails, the workflow SHALL upload the Playwright HTML report and test results as workflow artifacts for inspection.

#### Scenario: All E2E steps pass

- **WHEN** all steps in the `e2e` job succeed
- **THEN** the `e2e` job SHALL report success and the PR SHALL be eligible for merge

#### Scenario: Smoke E2E test fails

- **WHEN** any Playwright smoke E2E test fails
- **THEN** the `e2e` job SHALL fail and block the PR from merging, and exhaustive E2E tests, visual regression tests, and the accessibility audit SHALL NOT run

#### Scenario: Exhaustive E2E test fails

- **WHEN** any Playwright exhaustive E2E test fails
- **THEN** the `e2e` job SHALL fail and block the PR from merging, and visual regression tests and the accessibility audit SHALL NOT run

#### Scenario: Visual regression test fails

- **WHEN** any Playwright visual regression screenshot assertion fails
- **THEN** the `e2e` job SHALL fail and block the PR from merging, and the accessibility audit SHALL NOT run

#### Scenario: Accessibility audit fails

- **WHEN** any accessibility audit test reports an unwaived violation or otherwise fails
- **THEN** the `e2e` job SHALL fail and block the PR from merging

#### Scenario: E2E job runs on pull requests

- **WHEN** a pull request is opened or updated against the main branch
- **THEN** the `e2e` job SHALL run (not restricted to main branch only)

#### Scenario: E2E job failure uploads diagnostic artifacts

- **WHEN** any step in the `e2e` job fails
- **THEN** the workflow SHALL upload `playwright-report/` and `test-results/` as a workflow artifact

### Requirement: Smoke E2E runs before exhaustive E2E in CI

In the `e2e` job, smoke E2E tests SHALL run before exhaustive E2E tests. If smoke tests fail, exhaustive E2E tests SHALL NOT run (fast-fail behavior).

#### Scenario: Smoke tests pass, then exhaustive tests run

- **WHEN** the smoke E2E tests complete successfully
- **THEN** the exhaustive E2E tests SHALL run

#### Scenario: Smoke tests fail, exhaustive tests skipped

- **WHEN** any smoke E2E test fails
- **THEN** the exhaustive E2E tests SHALL NOT run and the `e2e` job SHALL fail immediately

### Requirement: CI uses Node.js 22 and caches dependencies

The CI workflow SHALL use Node.js 22 (matching `.nvmrc`), install dependencies via `npm ci`, cache `node_modules`, and install Playwright browsers with `npx playwright install --with-deps` only for jobs that run E2E tests.

#### Scenario: Node version in CI

- **WHEN** the CI workflow runs
- **THEN** it SHALL use Node.js version 22 as specified in `.nvmrc`

#### Scenario: Dependency caching

- **WHEN** the CI workflow installs dependencies
- **THEN** it SHALL cache `node_modules` to speed up subsequent runs

### Requirement: TDD mandate in OpenSpec configuration

The `openspec/config.yaml` context SHALL include the following testing rules: TDD is mandatory (write failing test before implementation), every tasks.md must include test tasks before implementation tasks, pre-commit gates must pass before committing, and coverage must not decrease between changes.

#### Scenario: OpenSpec config contains TDD rules

- **WHEN** the `openspec/config.yaml` file is read
- **THEN** it SHALL contain context lines mandating TDD, test-first task ordering, pre-commit gate enforcement, and coverage non-regression

#### Scenario: Change proposal references TDD rules

- **WHEN** a new OpenSpec change is created
- **THEN** the process context SHALL reflect the TDD mandate for all generated artifacts

### Requirement: Test-first task ordering in tasks.md

Every OpenSpec change `tasks.md` SHALL list test tasks (writing failing tests) before corresponding implementation tasks. No implementation task SHALL appear without a preceding test task that validates it.

#### Scenario: Tasks with test-first ordering

- **WHEN** a tasks.md is generated for a change
- **THEN** for each implementation task, there SHALL be a preceding test task that defines the expected behavior the implementation must satisfy

#### Scenario: Implementation task without preceding test

- **WHEN** a tasks.md contains an implementation task without a preceding test task for the same behavior
- **THEN** the tasks.md SHALL be considered incomplete

### Requirement: Coverage non-regression enforcement

The project SHALL enforce that code coverage does not decrease between changes. If a change causes coverage to drop below the established threshold, the CI check job SHALL fail.

#### Scenario: Change maintains or increases coverage

- **WHEN** a change is submitted and the coverage is at or above the 80% threshold
- **THEN** the CI check job SHALL pass the coverage step

#### Scenario: Change decreases coverage below threshold

- **WHEN** a change is submitted that reduces coverage below 80% for lines or branches
- **THEN** the CI check job SHALL fail on the coverage step

### Requirement: Vitest configuration

The project SHALL configure Vitest using the v8 provider with `text` and `lcov` reporters, and enforce a minimum threshold of 80% for lines and 80% for branches. The `passWithNoTests` option SHALL NOT be present in the configuration.

#### Scenario: Running tests with coverage

- **WHEN** `npx vitest run --coverage` is executed
- **THEN** Vitest SHALL generate coverage reports in both text (terminal) and lcov (file) formats

#### Scenario: Coverage below threshold fails the run

- **WHEN** code coverage for lines or branches falls below 80%
- **THEN** the Vitest run SHALL exit with a non-zero status code

#### Scenario: Coverage at or above threshold passes

- **WHEN** code coverage for lines and branches is at or above 80%
- **THEN** the Vitest run SHALL exit with status code 0

#### Scenario: Running tests when no test files exist

- **WHEN** `npx vitest run` is executed and no test files are found
- **THEN** the run SHALL fail with a non-zero exit code

#### Scenario: Running tests when test files exist

- **WHEN** `npx vitest run` is executed and test files are present and passing
- **THEN** the run SHALL succeed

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

### Requirement: Test script entries in package.json

The project SHALL define the following npm scripts in `package.json`:

- `test`: runs `vitest run`
- `test:coverage`: runs `vitest run --coverage`
- `test:e2e`: runs `playwright test --project=smoke --project=exhaustive`
- `test:e2e:smoke`: runs `playwright test --project=smoke`
- `test:e2e:exhaustive`: runs `playwright test --project=exhaustive`
- `test:e2e:visual`: builds and runs `playwright test --project=visual` against the production server
- `test:e2e:visual:update`: builds and runs `playwright test --project=visual --update-snapshots` against the production server
- `test:e2e:a11y`: builds and runs `playwright test --project=a11y` against the production server

#### Scenario: Running unit tests via npm script

- **WHEN** `npm test` is executed
- **THEN** Vitest SHALL run all unit tests once and exit

#### Scenario: Running coverage report via npm script

- **WHEN** `npm run test:coverage` is executed
- **THEN** Vitest SHALL run all unit tests with coverage and enforce thresholds

#### Scenario: Running E2E tests via npm script

- **WHEN** `npm run test:e2e` is executed
- **THEN** Playwright SHALL run the smoke and exhaustive E2E projects and SHALL NOT run the visual or a11y project

#### Scenario: Running visual regression tests via npm script

- **WHEN** `npm run test:e2e:visual` is executed
- **THEN** Playwright SHALL build the app and run the visual project against the production server

#### Scenario: Running accessibility audit via npm script

- **WHEN** `npm run test:e2e:a11y` is executed
- **THEN** Playwright SHALL build the app and run the a11y project against the production server

### Requirement: Playwright smoke E2E tests

The project SHALL include Playwright smoke E2E tests in an `e2e/smoke.spec.ts` file that verify the critical user path: the homepage renders with all sections, searching for a medication shows status-driven result cards, and status indicators are correctly displayed. Tests SHALL use semantic selectors (role, text, aria-label) and the new component structure (result cards with `role="article"`, status banners, shadcn Input/Button) instead of the old `data-testid` attributes on raw HTML elements. Test assertions for text content SHALL reference i18n keys from `messages/es-ES.json` rather than hardcoding literal strings, so that content changes do not cause test drift.

#### Scenario: Homepage renders with all content sections

- **WHEN** a user navigates to the application
- **THEN** the page SHALL display the title from i18n key `app.title`
- **AND** the page SHALL display the explainer section heading from i18n key `explainer.heading`
- **AND** the page SHALL display the medical disclaimer callout
- **AND** the page SHALL display the data source attribution including "AEMPS" and the lastUpdated date

#### Scenario: User searches for a medication with AINE shows RED result card

- **WHEN** a user searches for a medication containing an AINE (e.g., ibuprofeno)
- **THEN** a result card SHALL be displayed with `role="article"`
- **AND** the card SHALL display a status banner with the text from i18n key `status.RED.banner`
- **AND** the card SHALL have a red tinted background

#### Scenario: User searches for a medication without AINE shows GREEN result card

- **WHEN** a user searches for a medication without AINE (e.g., paracetamol)
- **THEN** a result card SHALL be displayed with `role="article"`
- **AND** the card SHALL display a status banner with the text from i18n key `status.GREEN.banner`
- **AND** the card SHALL have a green tinted background

#### Scenario: Search input has accessible label

- **WHEN** a user loads the application
- **THEN** the search input SHALL have an appropriate accessible label identifying it as a medication search field

#### Scenario: AINE status values are asserted

- **WHEN** a user searches for a medication containing an AINE (e.g., ibuprofeno)
- **THEN** the AINE status indicator SHALL display "RED"

- **WHEN** a user searches for a medication without AINE (e.g., paracetamol)
- **THEN** the AINE status indicator SHALL display "GREEN"

### Requirement: Playwright exhaustive E2E tests

The project SHALL include Playwright exhaustive E2E tests in an `e2e/exhaustive/` directory that cover all user-facing scenarios including: empty search, invalid input, error handling, multiple AINE detection, AMBER/YELLOW status rendering, result count, search states, and edge cases. Tests SHALL use the new component selectors. Test assertions for text content SHALL reference i18n keys from `messages/es-ES.json` rather than hardcoding literal strings.

#### Scenario: AMBER status result card renders correctly

- **WHEN** a search returns a medication with AMBER status (salicilato detected, via route mock)
- **THEN** the result card SHALL display a status banner with the text from i18n key `status.AMBER.banner`
- **AND** compound pills SHALL be displayed for matched salicilato compounds
- **AND** the warning message SHALL advise consulting a pharmacist

#### Scenario: YELLOW status result card renders correctly

- **WHEN** a search returns a medication with YELLOW status (uncertain, via route mock)
- **THEN** the result card SHALL display a status banner with the text from i18n key `status.YELLOW.banner`
- **AND** a warning message SHALL advise consulting a pharmacist

#### Scenario: GREEN status result card shows no compound pills

- **WHEN** a search returns a medication with GREEN status (no AINE, via route mock)
- **THEN** the result card SHALL display the message from i18n key `status.GREEN.message`
- **AND** no compound pills SHALL be rendered

#### Scenario: Result count heading shows correct count

- **WHEN** a search returns N results
- **THEN** the result list SHALL display the result count heading from i18n key `results.count` with the appropriate plural form

#### Scenario: Search remains full-size after search with auto-scroll

- **WHEN** a user submits a search and results appear
- **THEN** the search bar SHALL remain at full size (`h-12`)
- **AND** the page SHALL smoothly auto-scroll to the results section
- **AND** the search query SHALL remain in the input field

#### Scenario: Exhaustive E2E suite covers error states

- **WHEN** the exhaustive E2E suite is run
- **THEN** it SHALL include tests for API error responses and invalid user input using updated component selectors

#### Scenario: Exhaustive E2E suite covers multiple AINE detection

- **WHEN** the exhaustive E2E suite is run
- **THEN** it SHALL include tests for medications containing multiple AINEs and verifying all compound pills are displayed

#### Scenario: Error feedback uses accessible role

- **WHEN** an API error occurs during search
- **THEN** the error message SHALL use `role="alert"` for screen reader accessibility

#### Scenario: Medication with multiple AINEs shows all detected AINEs

- **WHEN** a user searches for a medication whose active ingredients match multiple AINE entries (e.g., a medication containing both ibuprofeno and ácido acetilsalicílico)
- **THEN** the result SHALL display a RED status and SHALL list all detected AINE names

#### Scenario: API server error shows error feedback to user

- **WHEN** the CIMA API returns a server error (500) during a search
- **THEN** the application SHALL display error feedback to the user

#### Scenario: API network failure shows error feedback to user

- **WHEN** the CIMA API request fails due to a network error
- **THEN** the application SHALL display error feedback to the user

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

### Requirement: Automated accessibility audit

The project SHALL provide a dedicated `a11y` Playwright project under `e2e/a11y/` using `@axe-core/playwright` (axe-core) with gating tags `wcag2a`, `wcag2aa`, `wcag21a`, and `wcag21aa` (WCAG 2.1 Level A and AA). The audit SHALL evaluate at least the home page, search results covering all four statuses (RED, AMBER, GREEN, YELLOW), the empty-results state, and the scanner overlay in both active-scanning and camera-permission-denied states. Audits SHALL use route mocks and fake or denied camera media and SHALL NOT depend on the live CIMA API or a real camera. Existing manual ARIA attributes, roles, and Escape/focus behavior SHALL remain intact.

#### Scenario: Home page passes WCAG 2.1 A/AA audit

- **WHEN** the accessibility audit runs against the home page
- **THEN** axe-core SHALL analyze the rendered page with tags `wcag2a`, `wcag2aa`, `wcag21a`, and `wcag21aa` and report no unwaived violations

#### Scenario: Results states pass WCAG 2.1 A/AA audit

- **WHEN** the accessibility audit runs against mocked results covering RED, AMBER, GREEN, and YELLOW statuses
- **THEN** axe-core SHALL analyze the rendered result cards and report no unwaived violations

#### Scenario: Empty results state passes WCAG 2.1 A/AA audit

- **WHEN** the accessibility audit runs against a search returning an empty `resultados` array
- **THEN** axe-core SHALL analyze the rendered empty-results status message and report no unwaived violations

#### Scenario: Scanner overlay active-scanning state passes audit

- **WHEN** the accessibility audit opens the scanner overlay with a fake camera stream active
- **THEN** axe-core SHALL analyze the open dialog and report no unwaived violations

#### Scenario: Scanner overlay permission-denied state passes audit

- **WHEN** the accessibility audit opens the scanner overlay with `getUserMedia` rejecting permission
- **THEN** axe-core SHALL analyze the permission-denied alert and action buttons and report no unwaived violations

#### Scenario: Audit runs without live external dependencies

- **WHEN** the accessibility audit suite runs in CI or locally
- **THEN** it SHALL mock `/api/cima*` responses and camera media and SHALL NOT make live CIMA requests or require a physical camera

### Requirement: Accessibility violation failure policy and waivers

Any accessibility violation at the gating WCAG 2.1 A/AA level SHALL fail the accessibility audit test and block merge through the required `e2e` CI check unless explicitly waived. Waivers SHALL be declared in `e2e/a11y/waivers.ts` as entries containing the axe rule ID, the exact target selector of the violating node, and a non-empty rationale. A waiver SHALL suppress only nodes matching both rule ID and target selector; violations SHALL fail with rule ID, impact, target selectors, and failure summary details. The initial waiver list SHALL be empty because existing contrast violations are fixed to meet AA.

#### Scenario: Unwaived violation fails the audit

- **WHEN** axe-core reports a violation at the gating tags that does not match any waiver entry
- **THEN** the accessibility test SHALL fail and report the rule ID, impact, target selectors, and failure summary

#### Scenario: Matching waiver suppresses a violation

- **WHEN** a violation node matches both the rule ID and exact target selector of an entry in `e2e/a11y/waivers.ts`
- **THEN** that node SHALL be excluded from the failing violations

#### Scenario: Non-matching waiver does not suppress a violation

- **WHEN** a waiver entry's rule ID or target selector does not match a violating node
- **THEN** the violation SHALL remain and fail the audit

#### Scenario: Initial waiver list is empty

- **WHEN** a developer inspects `e2e/a11y/waivers.ts`
- **THEN** the waiver list SHALL be empty because all audited states pass WCAG 2.1 A/AA without exceptions

### Requirement: Accessibility audit local command and documentation

The project SHALL provide an `npm run test:e2e:a11y` script that builds the app and runs the `a11y` Playwright project against the production server. The `README.md` SHALL document the WCAG 2.1 A/AA target level, the audited states, the failure and waiver policy including the waiver file location and entry fields, and the local invocation command.

#### Scenario: Running accessibility audit via npm script

- **WHEN** `npm run test:e2e:a11y` is executed
- **THEN** the app SHALL be built and Playwright SHALL run the `a11y` project against the production server

#### Scenario: Local invocation is documented

- **WHEN** a developer reads the `README.md` accessibility section
- **THEN** they SHALL find the WCAG 2.1 A/AA gating level, audited states, failure/waiver policy, waiver file location, and the `npm run test:e2e:a11y` command

---

### Requirement: Scanner, empty-results, and not-found E2E coverage

The Playwright E2E suite SHALL cover scanner overlay interactions, empty search results, and not-found/404 states using route and media mocks without live CIMA API calls or a physical camera. Scanner coverage SHALL reside in `e2e/exhaustive/scanner.spec.ts`; empty-results and not-found coverage SHALL reside in `e2e/exhaustive/not-found.spec.ts`. The existing smoke/exhaustive Playwright project split, `playwright.config.ts`, and CI Playwright step order SHALL remain unchanged.

#### Scenario: Scanner overlay opens with focus inside the dialog

- **WHEN** the E2E scanner test clicks the scanner button
- **THEN** the scanner dialog SHALL be visible and focus SHALL move inside the overlay

#### Scenario: Scanner focus trap and Escape close are covered

- **WHEN** the scanner overlay is open and the user presses Tab, Shift+Tab, or Escape
- **THEN** Tab and Shift+Tab SHALL keep focus within the overlay and Escape SHALL close the overlay with focus restored to the scanner button

#### Scenario: Scanner close button and permission-denied state are covered

- **WHEN** the E2E scanner test clicks the close button or mocks `getUserMedia` to reject
- **THEN** the close button SHALL close the overlay and restore focus to the scanner button
- **AND** the rejected request SHALL display the permission-denied alert with retry and dismiss controls
- **AND** retrying SHALL re-attempt camera access while keeping focus inside the dialog

#### Scenario: Empty results state is covered

- **WHEN** the E2E test mocks `/api/cima*` to return an empty `resultados` array and submits a search
- **THEN** the empty-results status message SHALL be visible without error alerts or result cards

#### Scenario: CN 404 fallback is covered

- **WHEN** the E2E test mocks a CN lookup to return HTTP 404 and the name fallback to return results or an empty array
- **THEN** the app SHALL fall back to the name lookup and render the fallback results or the empty-results status message

#### Scenario: Unknown route not-found state is covered

- **WHEN** the E2E test navigates to an unknown route
- **THEN** the response SHALL have HTTP status 404 and the not-found page SHALL be visible
