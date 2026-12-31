## ADDED Requirements

### Requirement: Explicit CI workers for exhaustive Playwright project

The `exhaustive` Playwright project SHALL declare its CI concurrency explicitly as `workers: process.env.CI ? 1 : undefined` with a comment explaining that all E2E tests share one production server on a 2-core CI runner, while local runs keep Playwright default parallelism.

#### Scenario: CI runs exhaustive project serially

- **WHEN** the `e2e` job runs `npx playwright test --project=exhaustive` with `CI` set
- **THEN** the `exhaustive` project SHALL use exactly 1 worker and the config SHALL document the shared-server/runner reason

#### Scenario: Local runs keep exhaustive parallelism

- **WHEN** `npx playwright test --project=exhaustive` runs without `CI` set
- **THEN** the `exhaustive` project workers SHALL be `undefined` so Playwright uses its default parallelism

#### Scenario: Other Playwright projects stay serial

- **WHEN** the Playwright config is read
- **THEN** the `smoke`, `visual`, and `a11y` projects SHALL each declare `workers: 1`
