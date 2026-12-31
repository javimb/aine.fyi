# Remove `typescript.ignoreBuildErrors` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** Remove `typescript: { ignoreBuildErrors: true }` from `next.config.ts` so `next build` (CI and Vercel) runs TypeScript type checking and fails on type errors, keep CI green, and update the `project-setup` Vercel deployment requirement.

**Architecture:** Edit `next.config.ts` so `nextConfig` is `{}` (no `typescript` key), leaving `withNextIntl` wrapper untouched and `.github/workflows/ci.yml` unchanged. Update `project-setup` `Vercel deployment configuration` via MODIFIED delta (scenario names preserved, type-error scenario added, requirement paragraph <500 chars).

**Tech Stack:** Next.js 16, TypeScript, GitHub Actions CI, OpenSpec.

**Spec:** `openspec/changes/remove-ignore-build-errors/specs/project-setup/spec.md`
**Design:** `openspec/changes/remove-ignore-build-errors/design.md`
**Proposal:** `openspec/changes/remove-ignore-build-errors/proposal.md`

**Branch:** `t3/issue-58` (based on `t3/issue-66`)

## Global Constraints

- Conventional commits; every commit must pass pre-commit gates (`npx vitest run`, `npx tsc --noEmit`, `npx lint-staged`).
- Use the pinned Node 22 toolchain for npm/npx/git/node commands (`mise exec node@22 -- <cmd>`); `openspec` CLI runs directly.
- Coverage must not decrease; `vitest.config.ts` stays untouched.
- No changes to `.github/workflows/ci.yml`, `vercel.json`, `withNextIntl` plugin usage, source code, components, styles, tests, i18n, Playwright config, visual baselines, or dependencies.
- Delta spec MODIFIES the existing `project-setup` `Vercel deployment configuration` requirement, preserves all five existing scenario names, adds `TypeScript type error fails the build`, keeps the requirement paragraph under 500 chars, and `openspec validate remove-ignore-build-errors --strict --json` reports no issues.
- Schema rules — Comments explain why, never what; No tests that only pin non-behavior (config or version values, file or dependency presence, constants); Versions and coordinates live where the project centralises them.
- Project rules — conventional commits; pre-commit gates must pass; TDD mandatory (except steps explicitly marked `No new test`); coverage must not decrease.
- `No new test` marker: this change is a config-only build flag with no behavioral test seam; Task 1 is marked `No new test` and names its verification commands.

## Review Focus

- `next.config.ts` has `const nextConfig: NextConfig = {};` with no `ignoreBuildErrors`/`typescript` key; `withNextIntl` wrapper and export unchanged.
- `.github/workflows/ci.yml` and `vercel.json` untouched.
- Clean `npm run build` succeeds; a temporary TypeScript type-error probe makes `npm run build` fail with non-zero exit (probe removed afterward).
- MODIFIED `project-setup` delta restates `Vercel deployment configuration` with all five existing scenario names preserved, updated THEN for `Vercel build optimization` and `Configuration is version-controlled`, new `TypeScript type error fails the build` scenario, paragraph 494 chars (<500), strict validation clean.

---

## Task 1: Remove ignoreBuildErrors and verify builds

**Files:**

- Modify: `next.config.ts`

**Interfaces:**

- Consumes: current `next.config.ts` with `typescript: { ignoreBuildErrors: true }`; `withNextIntl` plugin wrapper.
- Produces: `next.config.ts` with `const nextConfig: NextConfig = {};`; clean build passes and type-error build fails.

- [ ] **Step 1: Remove the TypeScript ignore flag**

`No new test: config-only build flag with no behavioral test seam; verified by clean/type-error build probes, grep, and quality gates below.`

Edit `next.config.ts`:

```ts
import createNextIntlPlugin from "next-intl/plugin";
import type { NextConfig } from "next";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {};

export default withNextIntl(nextConfig);
```

Do not touch any other file.

- [ ] **Step 2: Verify clean build passes and a type error fails the build**

Run:

```bash
mise exec node@22 -- npm run build
```

Expected: exit 0 (`next build` compiles successfully incl. type checking).

Then probe with a temporary type error (remove the probe afterward):

```bash
cat > src/__type-probe.ts <<'EOF'
export const typeProbe: number = "not a number";
EOF
mise exec node@22 -- npm run build > /tmp/build-type-probe.log 2>&1; rc=$?; echo "probe build exit=$rc"; tail -20 /tmp/build-type-probe.log
rm src/__type-probe.ts
mise exec node@22 -- npm run build
```

Expected: probe build exits non-zero and reports a TypeScript error (e.g. `Type 'string' is not assignable to type 'number'`) and "Failed to compile"; after deleting `src/__type-probe.ts`, the clean `npm run build` exits 0. Confirm no probe file remains (`git status --short`).

- [ ] **Step 3: Verify scope and project gates**

Run:

```bash
mise exec node@22 -- bash -c '! grep -n "ignoreBuildErrors" next.config.ts'
mise exec node@22 -- git diff -- next.config.ts .github/workflows/ci.yml vercel.json
mise exec node@22 -- npm run lint
mise exec node@22 -- npx tsc --noEmit
mise exec node@22 -- npm run test:coverage
mise exec node@22 -- npm run format:check
openspec validate --all --json
openspec validate remove-ignore-build-errors --strict --json
```

Expected: grep exits 0 (no `ignoreBuildErrors`); diff shows only `next.config.ts` changed (workflow/vercel unchanged); lint 0 errors (1 pre-existing `layout.tsx` unused-import warning allowed); tsc exit 0; 30 files / 317 tests pass with coverage 93.07% stmts / 88.05% branches / 81.08% funcs / 93.07% lines (thresholds 80/80); `format:check` exit 0 (local scratch caveat: if Prettier only flags gitignored `.superpowers/sdd/plan/*.md`, format scratch in place uncommitted); OpenSpec `--all` 12/12 specs valid + change valid, strict change validation `issues: []`; `git status --short` shows only `next.config.ts` modified (plus ignored scratch).

- [ ] **Commit:** `chore(build): remove ignoreBuildErrors from next.config.ts`

---

## Task 2: Push and Create PR

**Files:**

- No file changes beyond prior task plus verification/retrospective/learnings/archive artifacts created by the controller.

- [ ] **Step 1: Push branch to remote**

Run: `mise exec node@22 -- git push -u origin t3/issue-58`

Expected: branch pushed, pre-push hooks (if any) pass.

- [ ] **Step 2: Create pull request via `gh` CLI**

Run: `gh pr create --base t3/issue-66 --head t3/issue-58 --title "chore(build): remove ignoreBuildErrors from next.config.ts" --body-file <generated PR body>`

Expected: PR created and URL recorded; build type-check behavior noted in PR description; do not merge.
