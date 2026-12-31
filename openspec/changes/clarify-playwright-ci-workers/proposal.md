## Why

`playwright.config.ts` forces `exhaustive` tests to run serially in CI only through a top-level `workers: process.env.CI ? 1 : undefined`, while the project itself is `fullyParallel: true` with no per-project workers. Nothing documents whether that is intentional, so the issue requires making the CI concurrency explicit and documenting why. Keeping exhaustive serial in CI matches the triage decision and avoids contention on the single shared production server and 2-core runner.

## What Changes

- Add explicit per-project `workers: process.env.CI ? 1 : undefined` to the `exhaustive` Playwright project with a comment explaining the shared production server/2-core CI runner constraint.
- Keep top-level `workers` default and serial `smoke`, `visual`, and `a11y` projects unchanged; local exhaustive runs keep Playwright default parallelism.
- Add a `quality-pipeline` delta requirement documenting explicit CI serial exhaustive execution and local parallelism; no test semantics, assertions, or CI workflow steps change.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `quality-pipeline`: adds a requirement for explicit per-project CI-serial Playwright `exhaustive` workers with explanatory comment while preserving local default parallelism.

## Impact

- Affected files: `playwright.config.ts`, `openspec/specs/quality-pipeline/spec.md` (after archive), and change artifacts.
- No test files, assertions, CI workflow, dependencies, API, i18n, or runtime changes; `smoke`/`visual`/`a11y` project settings unchanged.
