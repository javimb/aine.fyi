## Context

`playwright.config.ts` sets top-level `workers: process.env.CI ? 1 : undefined` while the `exhaustive` project is `fullyParallel: true` with no per-project `workers`. In CI the global value forces exhaustive tests to run serially; locally the project parallelism applies. Nothing in the config or comments states which behavior is intentional, so the issue asks for explicit intent. The CI `e2e` job runs all E2E projects sequentially against one production Next.js server on a 2-core `ubuntu-latest` runner. `smoke`, `visual`, and `a11y` already declare `workers: 1`.

## Goals / Non-Goals

**Goals:**

- Make the intended concurrency for `exhaustive` in CI explicit in `playwright.config.ts` (per-project `workers` and explanatory comment).
- Keep `exhaustive` serial in CI (`workers: 1`) per triage decision and preserve local default parallelism.
- Document the CI serial exhaustive behavior in the `quality-pipeline` spec.
- Keep the CI e2e sequence (smoke → exhaustive → visual → a11y) and all test semantics/assertions unchanged.

**Non-Goals:**

- No enabling parallel exhaustive execution in CI and no stability soak runs.
- No CI workflow step, command, or ordering changes.
- No test code, assertions, test data, or seed changes.
- No changes to `smoke`, `visual`, or `a11y` project config.

## Decisions

### D1: Explicit per-project CI workers on `exhaustive`

Add to the `exhaustive` project:

```ts
{
  name: "exhaustive",
  testIgnore: [/visual\//, /a11y\//],
  use: { ...devices["Desktop Chrome"] },
  fullyParallel: true,
  // Keep exhaustive serial in CI: all tests share one production server on a
  // 2-core GitHub runner, so parallel workers contend and risk timeouts.
  workers: process.env.CI ? 1 : undefined,
},
```

`workers: undefined` lets Playwright use its default CPU-based parallelism locally; `workers: 1` in CI makes the intended serial behavior explicit at the project level. Keep the top-level `workers: process.env.CI ? 1 : undefined` as a safety default for any project without explicit workers. `smoke`, `visual`, and `a11y` keep their `workers: 1`.

### D2: Delta requirement in `quality-pipeline`

Add an ADDED requirement (under 500 chars) stating that the `exhaustive` Playwright project SHALL run with 1 worker in CI via explicit per-project config with an explanatory comment, while local runs keep default parallelism; scenarios cover CI serial and local parallel.

### D3: Verification without a new test

Config explicitness has no behavior to unit-test, and a test that only pins config values is prohibited. Task 1 is marked `No new test: config-only explicitness` and verified by: reading the final config, running `npx playwright test --project=exhaustive` in dev (local default parallelism), building and running prod smoke + exhaustive sequentially (`PW_PROD_SERVER=1`), plus `tsc --noEmit`, lint, and Prettier checks. `npm run test:coverage` confirms no coverage change.

## Risks / Trade-offs

- [Comment can drift if CI runner/server changes] → Comment names the concrete shared-server/2-core-runner reason; revisit if CI infrastructure changes.
- [Setting `workers: undefined` explicitly could be mistaken for removing top-level default] → Top-level default stays, and D1 documents that `undefined` intentionally restores local default parallelism for exhaustive.
- [No automated guard prevents future regression to implicit config] → Acceptance is explicit config/comment; a config-pinning test would violate the no-config-pinning test rule and add no behavioral value.

## Migration Plan

Config-only change to `playwright.config.ts` plus spec delta; no runtime, test, or CI workflow changes. Rollback is reverting the branch. After archive, `quality-pipeline` gains the ADDED requirement.
