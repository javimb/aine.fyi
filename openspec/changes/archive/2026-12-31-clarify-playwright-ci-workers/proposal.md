## Why

`playwright.config.ts` forces `exhaustive` tests to run serially in CI only through a top-level `workers: process.env.CI ? 1 : undefined`, while the project itself is `fullyParallel: true` with no per-project workers. Nothing documents whether that is intentional, so the issue requires making the CI concurrency explicit and documenting why. Keeping exhaustive serial in CI matches the triage decision and avoids contention on the single shared production server on the shared `ubuntu-latest` CI runner.

## What Changes

- Add explicit per-project `workers: process.env.CI ? 1 : undefined` to the `exhaustive` Playwright project with a comment explaining the shared production server on the shared `ubuntu-latest` CI runner constraint.
- Keep top-level `workers` default and serial `smoke`, `visual`, and `a11y` projects unchanged; local exhaustive runs keep Playwright default parallelism.
- Update the `quality-pipeline` delta to modify the two existing requirements (`Playwright configuration` and `Playwright project configuration`) so exhaustive concurrency is default parallel workers locally and explicit 1 worker in CI with an explanatory comment; no test semantics, assertions, or CI workflow steps change.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `quality-pipeline`: modifies the existing `Playwright configuration` and `Playwright project configuration` requirements via `## MODIFIED Requirements` to scope exhaustive concurrency to local default parallelism and explicit 1 worker in CI with an explanatory comment, removing contradictory unqualified parallel claims.

## Impact

- Affected files: `playwright.config.ts`, `openspec/specs/quality-pipeline/spec.md` (after archive, updating the two existing requirement texts without adding a duplicate), and change artifacts.
- No test files, assertions, CI workflow, dependencies, API, i18n, or runtime changes; `smoke`/`visual`/`a11y` project settings unchanged.
