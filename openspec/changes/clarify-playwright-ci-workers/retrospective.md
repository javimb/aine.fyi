# Retrospective: clarify-playwright-ci-workers

> Written: 2026-12-31 (after verify passed)
> Commit range: `9869d87..cdf4ef9` (code/plan/verify commits; retro/PR/archive commits follow)
> Worktree: `/Users/javimb/.t3/worktrees/aine.fyi/t3-e51cf23e-3e0c1e4cb07e562f` (branch `t3/issue-68`, based on `t3/issue-69`)

---

## 0. Evidence

- **Commit range**: `9869d87..cdf4ef9` (5 commits before retro; branch base `9869d87` = `t3/issue-69` head)
- **Diff size**: +487 / −0 lines across 8 files at `cdf4ef9` (includes planning docs, verify report, and 3-line config addition)
- **Tasks done**: 4/6 (`grep -c '^- \[x\]' plan.md` → 4; 2 remaining are the "Push branch" + "Create PR" completion steps, done via finishing-a-development-branch)
- **Active hours**: ~45 min
- **Subagent dispatches**: 5 subagent sessions (Task 1 implementer + reviewer, final whole-branch reviewer, fix implementer, scoped re-reviewer)
- **New external dependencies**: none
- **Bugs encountered post-merge**: none (not yet merged)
- **OpenSpec validate state at archive**: pass (`openspec validate --all --json` 13/13 valid; change `--strict` `issues: []`)
- **Test coverage signal**: 317 unit tests / 30 files passing; lines 93.07% / branches 88.05% / funcs 81.08% / stmts 93.07% (thresholds 80/80); Playwright dev exhaustive 38 passed (5 workers), prod smoke 38 passed, prod exhaustive 38 passed; build/tsc/lint/prettier clean

Commit chain (chronological):

```
9869d87 (t3/issue-69 base) docs(metadata): archive change, sync spec, update ledger
ebe1b2b docs(e2e): plan clarify-playwright-ci-workers
3f177fd ci(e2e): make exhaustive CI concurrency explicit
7eaa8c3 chore(plan): check off Task 1
c3e33f4 docs(e2e): resolve exhaustive CI spec contradiction
cdf4ef9 docs(e2e): add verification report
```

---

## 1. Wins

- [evidence: 3f177fd, `playwright.config.ts:34-41`] Made `exhaustive` CI concurrency explicit with per-project `workers: process.env.CI ? 1 : undefined` and a why-comment, preserving local default parallelism and leaving top-level `workers` plus `smoke`/`visual`/`a11y` serial settings untouched.
- [evidence: task-1-report.md, `playwright.config.ts:38-40`] Correctly avoided a config-pinning test (schema-prohibited) and marked the task `No new test`; verified through config read, dev exhaustive run with 5 local workers (38 passed), production build, prod smoke (38 passed) and prod exhaustive (38 passed), plus 317 unit tests and tsc/lint/prettier.
- [evidence: c3e33f4, delta spec lines 1-64] Final-review fix converted the delta from ADDED to MODIFIED Requirements covering both conflicting `quality-pipeline` requirements, kept requirement paragraphs at 425 and 498 chars (<500), preserved existing scenario names, and passed `openspec validate clarify-playwright-ci-workers --strict --json` with `issues: []`.
- [evidence: fix-report.md, re-review] Scoped re-review confirmed all findings addressed with no new Critical/Important breakage; diff stayed minimal (one config file + change artifacts; no tests, workflow, dependencies, i18n, or visual baselines touched).

## 2. Misses

- 🟡 [painful | evidence: final whole-branch review, c3e33f4] The initial delta used `## ADDED Requirements` for the new exhaustive CI concurrency requirement while `openspec/specs/quality-pipeline/spec.md` already had two unqualified requirements asserting parallel exhaustive workers (`Playwright configuration` lines 214-226 and `Playwright project configuration` lines 377-389). Archiving would have created contradictory normative requirements; strict validation cannot detect semantic conflicts, so only the final review caught it. Fixed by MODIFIED Requirements covering both requirements.
- 📌 [nit | evidence: Task 1 review, cdf4ef9] Plan Task 1 Step 2 expected local `PW_PROD_SERVER=1` production runs to be serial, but implementation intentionally keys serial on `CI` per triage/design D1; local prod runs remain parallel. Expectation wording was clarified during verify.
- 📌 [nit | evidence: final review Minor, c3e33f4] The initial comment pinned "2-core GitHub runner" while CI uses `ubuntu-latest` whose vCPU allocation can vary; reworded to "shared ubuntu-latest CI runner" in config and artifacts.
- 📌 [nit | evidence: fix-report.md] Renaming the existing scenario `Exhaustive project runs in parallel` in the MODIFIED delta failed `openspec validate --strict` because archive refuses dropped scenario names; the fix preserved the original scenario name with the updated THEN.

## 3. Plan deviations

| Plan task       | What changed                                                                                                                                              | Why                                                                                                                                                             |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task 1 / design | Delta spec changed from ADDED requirement to MODIFIED requirements for both conflicting `Playwright configuration` and `Playwright project configuration` | Final whole-branch review found main spec contradictions that archive could not reconcile; MODIFIED scopes exhaustive concurrency to local parallel / CI serial |
| Task 1          | Config comment changed from "2-core GitHub runner" to "shared ubuntu-latest CI runner"; plan/design/proposal/brainstorm wording aligned                   | Final-review Minor: avoid pinning runner core count that can vary on `ubuntu-latest`                                                                            |
| Task 1 Step 2   | Local `PW_PROD_SERVER=1` verification expectation clarified to note local default parallelism (CI-only serial)                                            | Task review flagged ambiguity between plan wording and design D1 / issue triage; fix keys serial on `process.env.CI`                                            |
| Task 2          | Push + PR via `finishing-a-development-branch` after verify + retrospective (`gh pr create` base `t3/issue-69`, head `t3/issue-68`)                       | Workflow order required by takt schema; batch stack base fixed by manifest                                                                                      |

## 4. Skill / workflow compliance

| Skill                                            | Used                                                                                        |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| superpowers:brainstorming                        | ✓ (brainstorm/design/proposal/specs artifacts)                                              |
| superpowers:writing-plans                        | ✓ (plan.md)                                                                                 |
| superpowers:using-git-worktrees                  | ✓ (existing linked worktree on stacked branch `t3/issue-68`)                                |
| superpowers:subagent-driven-development          | ✓ (fresh implementer + task reviewer, final whole-branch review, fix + scoped re-review)    |
| (transitive) superpowers:test-driven-development | ✓ (applied via schema `No new test` exception — config-only explicitness, no behavior seam) |
| (transitive) superpowers:requesting-code-review  | ✓ (per-task review package + final review + scoped re-review)                               |
| openspec-verify-change                           | ✓ (this change's verify.md)                                                                 |
| superpowers:finishing-a-development-branch       | ✓ (next step)                                                                               |

### Deliberately Skipped Skills

(none — all skills used or scheduled)

## 5. Surprises

- Existing main-spec requirements can contradict a new delta requirement without any validator signal; `openspec validate --strict` only checks structure/length, so semantic spec conflicts surface only in review.
- `openspec archive` strict validation refuses to drop existing scenario names when applying MODIFIED requirements; keeping the original scenario name with updated THEN was required even when the name ("Exhaustive project runs in parallel") became broader.
- Local production-server Playwright runs (`PW_PROD_SERVER=1` without `CI`) intentionally keep default parallelism; only CI is serial (`process.env.CI` gates the worker count).

## 6. Promote candidates → long-term learning

- 📥 queued → [`openspec/learnings.md#modify-conflicting-requirements-in-delta-specs`](../../learnings.md#modify-conflicting-requirements-in-delta-specs) 🟡 **Before adding an ADDED delta requirement, check the main spec for existing requirements that assert the old behavior; use MODIFIED Requirements for each conflicting requirement** → **Promote to AGENTS.md**

  > **Why**: The initial ADDED delta requirement for explicit CI exhaustive workers coexisted with two unqualified main-spec requirements asserting parallel exhaustive workers (`quality-pipeline` lines 214-226 and 377-389); archiving would have created contradictory normative claims, and only the final whole-branch review caught it (`c3e33f4`).
  > **How to apply**: When authoring `openspec/changes/<name>/specs/*/spec.md`, search the target `openspec/specs/<capability>/spec.md` for requirements/scenarios covering the same behavior. If new behavior narrows or contradicts an existing requirement, use `## MODIFIED Requirements` and restate each conflicting requirement with its existing scenarios and updated text (keep paragraphs <500 chars and run `openspec validate <change> --strict --json`).

- 📥 queued → [`openspec/learnings.md#preserve-scenario-names-in-modified-requirements`](../../learnings.md#preserve-scenario-names-in-modified-requirements) 📌 **When modifying an existing requirement in a delta spec, preserve all existing scenario names (update their THEN text instead of renaming)** → **Promote to AGENTS.md**

  > **Why**: Renaming `Exhaustive project runs in parallel` to `Exhaustive project runs in parallel locally and serially in CI` in a MODIFIED delta failed `openspec validate --strict` because archive refuses to drop existing scenario names (`fix-report.md`, `c3e33f4`).
  > **How to apply**: When writing `## MODIFIED Requirements` that restates an existing requirement, copy every existing `#### Scenario:` heading verbatim and update only its WHEN/THEN lines; add new scenario names for new behavior instead of renaming old ones.
