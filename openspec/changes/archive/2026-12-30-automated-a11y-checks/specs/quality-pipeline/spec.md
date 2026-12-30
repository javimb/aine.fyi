## ADDED Requirements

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

## MODIFIED Requirements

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

### Requirement: Playwright project configuration

The Playwright configuration SHALL define four projects: `smoke` (serial, single worker, 30-second timeout, fast-fail gate), `exhaustive` (parallel, multiple workers, comprehensive), `visual` (serial, single worker, fixed viewport, screenshot regression assertions), and `a11y` (serial, single worker, fake-camera media permissions/args, axe-core accessibility audits). In CI, smoke and exhaustive SHALL run sequentially in the same job with smoke first as a fast-fail gate, followed by the visual project and then the `a11y` project in the same `e2e` job. The `smoke` and `exhaustive` projects SHALL ignore the visual and a11y test directories.

#### Scenario: Smoke project runs serially

- **WHEN** Playwright is run with the `--project=smoke` flag
- **THEN** tests SHALL run serially with a single worker and a 30-second timeout

#### Scenario: Exhaustive project runs in parallel

- **WHEN** Playwright is run with the `--project=exhaustive` flag
- **THEN** tests SHALL run with multiple workers for parallel execution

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
