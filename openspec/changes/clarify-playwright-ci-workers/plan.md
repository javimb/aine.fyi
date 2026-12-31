# Clarify Playwright CI Workers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** Make the intended concurrency for the `exhaustive` Playwright project explicit in `playwright.config.ts` (serial in CI with explanatory comment, default parallelism locally), without changing test semantics or CI workflow.

**Architecture:** Add `workers: process.env.CI ? 1 : undefined` and a why-comment to the `exhaustive` project in `playwright.config.ts`. Keep top-level workers and serial `smoke`/`visual`/`a11y` projects unchanged. Modify the existing `quality-pipeline` requirements via `## MODIFIED Requirements` and verify via config read plus dev/prod Playwright runs.

**Tech Stack:** Playwright Test 1.66, TypeScript, Next.js 16 production server.

**Spec:** `openspec/changes/clarify-playwright-ci-workers/specs/quality-pipeline/spec.md`
**Design:** `openspec/changes/clarify-playwright-ci-workers/design.md`
**Proposal:** `openspec/changes/clarify-playwright-ci-workers/proposal.md`

**Branch:** `t3/issue-68` (based on `t3/issue-69`)

## Global Constraints

- Conventional commits; every commit must pass pre-commit gates (`npx vitest run`, `npx tsc --noEmit`, `npx lint-staged`).
- Use the pinned Node 22 toolchain for npm/npx/git/node commands (`mise exec node@22 -- <cmd>`); `openspec` CLI runs directly.
- Coverage must not decrease; `npm run test:coverage` must keep 80% line / 80% branch thresholds and `vitest.config.ts` stays untouched.
- No new dependencies; no changes to `messages/es-ES.json`, API routes, test semantics/assertions, CI workflow, or visual baselines.
- Keep `smoke`, `visual`, and `a11y` projects serial (`workers: 1`) and keep top-level `workers: process.env.CI ? 1 : undefined`.
- The delta MODIFIES the two existing `quality-pipeline` requirements (`Playwright configuration` and `Playwright project configuration`) via `## MODIFIED Requirements` (no duplicate ADDED requirement), keeps each requirement paragraph under 500 chars, and `openspec validate clarify-playwright-ci-workers --strict --json` reports no issues.
- Schema rules — Comments explain why, never what; No tests that only pin non-behavior (config or version values, file or dependency presence, constants); Versions and coordinates live where the project centralises them.
- Project rules — conventional commits; pre-commit gates must pass; TDD mandatory (except steps explicitly marked `No new test`); coverage must not decrease.
- `No new test` marker: this change is config-only explicitness with no behavioral test seam; Task 1 step is marked `No new test` and names its verification commands.

## Review Focus

- `exhaustive` project has explicit `workers: process.env.CI ? 1 : undefined` with a comment explaining the shared production server on the shared `ubuntu-latest` CI runner.
- Local exhaustive runs still use default parallelism (`workers` undefined); CI exhaustive runs use 1 worker.
- `smoke`, `visual`, `a11y` remain `workers: 1`; top-level `workers` unchanged.
- No test files, assertions, CI workflow, dependencies, or visual baselines changed.

---

## Task 1: Make exhaustive CI worker intent explicit in Playwright config

**Files:**

- Modify: `playwright.config.ts`

**Interfaces:**

- Consumes: existing `exhaustive` project config (`fullyParallel: true`, no per-project `workers`) and top-level `workers: process.env.CI ? 1 : undefined`.
- Produces: `exhaustive` project with `workers: process.env.CI ? 1 : undefined` plus explanatory comment; all other project config unchanged.

- [x] **Step 1: Update explicit CI workers for exhaustive project**

`No new test: config-only explicitness with no behavioral unit-test seam; verified by config read and Playwright dev/prod runs below.`

In `playwright.config.ts`, replace the `exhaustive` project object:

```ts
    {
      name: "exhaustive",
      testIgnore: [/visual\//, /a11y\//],
      use: { ...devices["Desktop Chrome"] },
      fullyParallel: true,
    },
```

with:

```ts
    {
      name: "exhaustive",
      testIgnore: [/visual\//, /a11y\//],
      use: { ...devices["Desktop Chrome"] },
      fullyParallel: true,
      // Keep exhaustive serial in CI: all tests share one production server on the
      // shared ubuntu-latest CI runner, so parallel workers contend and risk timeouts.
      workers: process.env.CI ? 1 : undefined,
    },
```

- [x] **Step 2: Verify config and Playwright runs**

Run:

```bash
mise exec node@22 -- npx playwright test --project=exhaustive
mise exec node@22 -- npm run build
PW_PROD_SERVER=1 mise exec node@22 -- npx playwright test --project=smoke
PW_PROD_SERVER=1 mise exec node@22 -- npx playwright test --project=exhaustive
```

Expected: all tests pass; dev exhaustive uses default local parallelism; prod smoke then exhaustive run sequentially against the shared production server (exhaustive stays locally parallel because `CI` is unset; serial CI behavior is covered by `workers: process.env.CI ? 1 : undefined`). If the dev run leaves port 3000 in use, wait for the server to stop before the next run.

- [x] **Step 3: Run unit/typecheck/lint/format checks**

```bash
mise exec node@22 -- npm run test:coverage
mise exec node@22 -- npx tsc --noEmit
mise exec node@22 -- npm run lint
mise exec node@22 -- npx prettier --check playwright.config.ts
```

Expected: full unit suite passes, coverage thresholds met (no decrease), tsc/lint exit 0 (1 pre-existing `layout.tsx` unused-import warning allowed), Prettier clean.

- [x] **Commit:** `ci(e2e): make exhaustive CI concurrency explicit`

---

## Task 2: Push and Create PR

**Files:**

- No file changes beyond prior tasks plus verification/retrospective/learnings/archive artifacts created by the controller.

- [x] **Step 1: Push branch to remote**

Run: `mise exec node@22 -- git push -u origin t3/issue-68`

Expected: branch pushed, pre-push hooks (if any) pass.

- [x] **Step 2: Create pull request via `gh` CLI**

Run: `gh pr create --base t3/issue-69 --head t3/issue-68 --title "ci(e2e): make exhaustive CI concurrency explicit" --body-file <generated PR body>`

Expected: PR created and URL recorded; do not merge.
