## Context Sources

- GitHub issue [#68 — Clarify Playwright CI workers for the exhaustive project](https://github.com/javimb/aine.fyi/issues/68) (body, labels `enhancement`/`ready`, triage comment: keep exhaustive serial in CI with `workers: 1` and an explicit comment/config)
- Current `playwright.config.ts`: top-level `workers: process.env.CI ? 1 : undefined`, `exhaustive` project has `fullyParallel: true` and no per-project `workers`; `smoke`, `visual`, and `a11y` have `workers: 1` explicitly
- CI `.github/workflows/ci.yml`: `e2e` job runs smoke then exhaustive then visual then a11y against one production server (`npm run start`) on `ubuntu-latest`
- Existing spec: `openspec/specs/quality-pipeline/spec.md` (`Playwright configuration` requirement: exhaustive runs with parallel workers)
- Batch ledger: `openspec/batches/2026-12-31-issues-69-68-67-66-58.md`

## Design Summary

Keep `exhaustive` serial in CI as the triage decision requires, and make that intent explicit in `playwright.config.ts` by adding per-project `workers: process.env.CI ? 1 : undefined` to the `exhaustive` project with a comment explaining why (all E2E tests share one production server on the shared `ubuntu-latest` CI runner, so parallel workers contend and risk timeouts). Local runs keep Playwright's default parallelism because `workers` evaluates to `undefined`. The top-level `workers: process.env.CI ? 1 : undefined` remains as a safety default. `smoke`, `visual`, and `a11y` stay serial with `workers: 1`. No test code, assertions, or CI workflow steps change.

## Alternatives Considered

### Option A: Explicit per-project CI workers plus explanatory comment (chosen)

- **Approach**: Add `workers: process.env.CI ? 1 : undefined` to the `exhaustive` project and a comment explaining the shared-server/runner constraint.
- **Pros**: Satisfies the issue acceptance criterion that CI concurrency be explicit in `playwright.config.ts`; local parallelism preserved; no behavior change in CI; minimal diff.
- **Cons**: Comment may age if CI runner/server model changes; mitigated by naming the concrete reason.
- **Why chosen**: Matches triage decision and keeps CI stable.

### Option B: Enable parallel exhaustive workers in CI

- **Approach**: Set exhaustive `workers: 2` or `undefined` under CI and verify stability across runs.
- **Pros**: Faster exhaustive job.
- **Cons**: Contradicts triage decision; shared production server on the shared resource-constrained `ubuntu-latest` CI runner risks resource contention/timeouts; issue requires stability across repeated runs, which cannot be proven locally.
- **Why not chosen**: Explicitly rejected by issue triage.

### Option C: Comment only, keep relying on global workers

- **Approach**: Add a comment beside the top-level `workers` line without per-project config.
- **Pros**: Smallest diff.
- **Cons**: The exhaustive project's concurrency still depends implicitly on the global default; acceptance asks for explicit intended concurrency for `exhaustive`.
- **Why not chosen**: Per-project config makes the project's intent self-contained and resilient to future top-level changes.

## Agreed Approach

Option A. Add explicit per-project CI-serial `workers` and an explanatory comment to the `exhaustive` project in `playwright.config.ts`, leave all other config and test semantics untouched, and prove local parallel + prod serial runs pass. Modify the existing `quality-pipeline` `Playwright configuration` and `Playwright project configuration` requirements via the delta to document CI serial exhaustive concurrency while local runs remain parallel.

## Key Decisions

- `exhaustive` project gets `workers: process.env.CI ? 1 : undefined` and a why-comment about the shared production server on the shared `ubuntu-latest` CI runner.
- Top-level `workers: process.env.CI ? 1 : undefined` stays as a default.
- `smoke`, `visual`, and `a11y` remain `workers: 1`.
- No new unit test: config-only explicitness has no behavior to unit-test; verified by Playwright dev/prod runs and config read.
- Delta on `quality-pipeline` modifies the existing `Playwright configuration` and `Playwright project configuration` requirements to make CI exhaustive concurrency explicit.

## Open Questions

- None — resolved from issue, triage comment, and current config/CI.
