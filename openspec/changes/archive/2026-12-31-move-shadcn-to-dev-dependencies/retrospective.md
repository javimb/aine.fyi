# Retrospective: move-shadcn-to-dev-dependencies

> Written: 2026-12-31 (after verify passed)
> Commit range: `28df242..4bcbc32` (code/plan/verify commits; retro/PR/archive commits follow)
> Worktree: `/Users/javimb/.t3/worktrees/aine.fyi/t3-e51cf23e-3e0c1e4cb07e562f` (branch `t3/issue-66`, based on `t3/issue-67`)

---

## 0. Evidence

- **Commit range**: `28df242..4bcbc32` (4 commits before retro; branch base `28df242` = `t3/issue-67` head)
- **Diff size**: +777 / −3 lines across 9 files at `4bcbc32` (includes planning docs, verify report, `package.json` move, and generated lockfile diff with 343 `dev` flag lines)
- **Tasks done**: 4/6 (`grep -c '^- \[x\]' plan.md` → 4; 2 remaining are the "Push branch" + "Create PR" completion steps, done via finishing-a-development-branch)
- **Active hours**: ~30 min
- **Subagent dispatches**: 3 subagent sessions (Task 1 implementer + reviewer, final whole-branch reviewer)
- **New external dependencies**: none
- **Bugs encountered post-merge**: none (not yet merged)
- **OpenSpec validate state at archive**: pass (`openspec validate --all --json` 13/13 valid; change `--strict` `issues: []`)
- **Test coverage signal**: 317 unit tests / 30 files passing; lines 93.07% / branches 88.05% / funcs 81.08% / stmts 93.07% (thresholds 80/80); `npm ci`/`npm run build`/tsc/lint/prettier clean (1 pre-existing `layout.tsx` warning)

Commit chain (chronological):

```
28df242 (t3/issue-67 base) docs(format): archive change, sync spec, update ledger
c24f71b docs(deps): plan move-shadcn-to-dev-dependencies
a8e00aa chore(deps): move shadcn to devDependencies
35fe2b6 chore(plan): check off Task 1
4bcbc32 docs(deps): add verification report
```

---

## 1. Wins

- [evidence: a8e00aa, `package.json:58`] Moved `"shadcn": "^4.4.0"` from `dependencies` to `devDependencies` in alphabetical position with the version specifier unchanged and no other package edits.
- [evidence: a8e00aa, review package] Regenerated `package-lock.json` with pinned Node 22 / npm 10 (`mise exec node@22 -- npm install`); task reviewer and final reviewer confirmed the lock diff is limited to the root dependency maps plus 343 `"dev": true` flags (one `typescript` `devOptional` → `dev`) on shadcn's dev-only subtree, with no added/removed packages and no version/resolved/integrity changes, and no runtime-reachable package demoted to dev-only.
- [evidence: task-1-report.md, controller re-run at 35fe2b6] Verified runtime import absence (`grep -rn 'from "shadcn"' src` none), build-time CSS import still compiles (`@import "shadcn/tailwind.css"` in `globals.css:3`; `npm run build` exit 0), and all acceptance gates (`npm ci`, build, lint, test:coverage 317 tests, tsc, format:check, openspec all + strict) pass.
- [evidence: delta spec, `openspec validate --strict`] MODIFIED `ui-system` `shadcn/ui setup` requirement preserves all four existing scenario names, adds the development-dependency scenario, stays at 423 chars (<500), and validates strict with `issues: []`.
- [evidence: final whole-branch review, 4bcbc32] Both task review and final whole-branch review approved with no Critical/Important findings; lockfile scope verified programmatically and by reachability analysis.

## 2. Misses

- 📌 [nit | evidence: task-1-report.md:22, review Minor] Report prose said "344 `dev`-flag recalculations" where the diff shows 343 packages gaining `"dev": true` (one also dropping `"devOptional": true`, i.e., 344 flag lines). Arithmetic wording only; lockfile correct and verified.
- 📌 [nit | evidence: task-1-report.md, task-2 scratch caveat] Local `npm run format:check` again flagged gitignored `.superpowers/sdd/plan/*.md` scratch files; implementer formatted them in place (uncommitted) per the already-queued learning. No repo/CI impact.
- 📌 [nit | evidence: task-1-report.md] `npm install` reported 45 pre-existing audit advisories; unchanged by the move (no package versions changed) and out of scope. No action.
- 📌 [nit | evidence: verify.md] Coverage branches show `88.1%` in the v8 table vs `88.05%` in briefs; same value, table rounding. No action.

## 3. Plan deviations

| Plan task | What changed                                                                                                    | Why                                                                                         |
| --------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Task 2    | Push + PR via `finishing-a-development-branch` after verify + retrospective (`gh pr create` base `t3/issue-67`) | Workflow order required by takt schema; batch stack base fixed by manifest                  |
| Task 1    | Implementer formatted gitignored `.superpowers/sdd/plan/*.md` scratch in place (uncommitted)                    | Local Prettier scans nested-gitignored scratch files; committed diff stayed exactly 2 files |

## 4. Skill / workflow compliance

| Skill                                            | Used                                                                                        |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| superpowers:brainstorming                        | ✓ (brainstorm/design/proposal/specs artifacts)                                              |
| superpowers:writing-plans                        | ✓ (plan.md)                                                                                 |
| superpowers:using-git-worktrees                  | ✓ (existing linked worktree on stacked branch `t3/issue-66`)                                |
| superpowers:subagent-driven-development          | ✓ (fresh implementer + task reviewer, final whole-branch review)                            |
| (transitive) superpowers:test-driven-development | ✓ (applied via schema `No new test` exception — dependency-manifest move, no behavior seam) |
| (transitive) superpowers:requesting-code-review  | ✓ (per-task review package + final whole-branch review)                                     |
| openspec-verify-change                           | ✓ (this change's verify.md)                                                                 |
| superpowers:finishing-a-development-branch       | ✓ (next step)                                                                               |

### Deliberately Skipped Skills

(none — all skills used or scheduled)

## 5. Surprises

- Moving one CLI package to `devDependencies` rewrites hundreds of lockfile lines: npm recalculates `"dev": true` reachability flags across the package's exclusive transitive subtree (343 packages here), so lockfile review must verify flag scope and runtime reachability rather than judging diff size.
- `src/app/globals.css` imports `shadcn/tailwind.css`; that does not block moving the package to `devDependencies` because it is a build-time CSS import compiled during `next build`, and local/CI/Vercel builds install devDependencies.
- Existing `ui-system` requirement had room to add the dependency-classification rule while staying under the 500-char strict limit, avoiding contradiction without condensing away normative content.

## 6. Promote candidates → long-term learning

- 📥 queued → [`openspec/learnings.md#verify-lockfile-dev-flag-reachability-on-dependency-move`](../../learnings.md#verify-lockfile-dev-flag-reachability-on-dependency-move) 📌 **When moving a package between `dependencies` and `devDependencies`, expect hundreds of lockfile `"dev"` flag recalcs; verify no runtime-reachable package is demoted and no versions/integrities churn** → **Promote to AGENTS.md**

  > **Why**: Moving `shadcn` to `devDependencies` produced a 346-line `package-lock.json` diff (343 `"dev": true` flags plus one `devOptional` → `dev` on `typescript`) with no version/integrity/package-set changes; the task report even miscounted 344 vs 343 flags, and reviewers had to analyze the diff programmatically and check production reachability to confirm lockfile scope (`task-1-report.md`, review package `28df242..35fe2b6`).
  > **How to apply**: When moving a package between dependency sections, regenerate with the pinned toolchain (`mise exec node@22 -- npm install`) and verify the lockfile diff programmatically: root dependency-map moves, only `"dev"`/`"devOptional"` flag changes on the package's subtree, zero added/removed packages, zero version/resolved/integrity changes, and no package reachable from production `dependencies` newly marked dev-only; then run `npm ci` and `npm run build`.
