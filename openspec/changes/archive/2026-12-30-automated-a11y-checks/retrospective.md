# Retrospective: automated-a11y-checks

> Written: 2026-12-30 (after verify passed)
> Commit range: `b6b4c0b..49d1e13`
> Worktree: `/Users/javimb/.t3/worktrees/aine.fyi/t3-ad070ce9-af6ef3527e7f517e` (branch `t3/issue-45`)

---

## 0. Evidence

- **Commit range**: `b6b4c0b..49d1e13` (8 commits; verify/retro/PR/archive commits follow)
- **Diff size**: +1463 / −25 lines across 32 files
- **Tasks done**: 24/26 (2 remaining are the "push branch" + "open PR" completion steps, done via finishing-a-development-branch; `grep -cE '^\s*- \[x\]' plan.md` → 24)
- **Active hours**: ~1.5h
- **Subagent dispatches**: 7 (Task 1 implementer, Task 1 reviewer, Task 2 implementer, Task 2 reviewer, Task 3 implementer, Task 3 reviewer, final whole-branch reviewer)
- **New external dependencies**: `@axe-core/playwright@4.14.1` (MPL-2.0, dev-only) + transitive `axe-core@4.14.1` (MPL-2.0; bumped from 4.11.3)
- **Bugs encountered post-merge**: none (not yet merged)
- **OpenSpec validate state at archive**: pass (`openspec validate --all --json` 13/13 valid; `--strict` 0 errors / 28 WARNING-level requirement-length notes, 5 of them in this change's delta specs)
- **Test coverage signal**: 262 tests passing; lines 92.68% / branches 87.73% (thresholds 80/80); a11y project 9/9 (5 axe audits + 4 waiver tests); visual 6/6 macOS + 6/6 Linux container

Commit chain (chronological):

```
23d6033 docs(openspec): add automated-a11y-checks change artifacts
53496d8 test(a11y): add Playwright axe audit project and waiver filter
c949bc0 chore(plan): check off Task 1
71253c6 fix(ui): meet WCAG AA contrast for callout, status, and scanner buttons
cd08541 chore(plan): check off Task 2
36dcfd3 ci(a11y): run accessibility audit in CI and document local usage
076f7a8 chore(plan): check off Task 3
49d1e13 docs(openspec): clarify permission-denied button contrast wording
```

---

## 1. Wins

- [evidence: 53496d8 / 71253c6] The dedicated `a11y` project caught real pre-existing WCAG 2.1 AA contrast failures (callout/amber 3.04, green 4.04, yellow 1.72, muted 4.31, permission-denied dismiss 1.06) with an empty waiver list, and the Task 2 token/button fixes turned the audit GREEN 9/9.
- [evidence: e2e/a11y/waivers.ts / waivers.spec.ts] The waiver gate is a small pure filter tested independently (4 tests covering rule match, selector match, mismatch, partial waiver), failing loudly with rule/impact/target/summary and requiring rule+selector together — narrow suppression instead of broad rule waivers.
- [evidence: playwright.config.ts:26-67] The `a11y` project is fully isolated (own `testDir`, fake-camera args scoped to it, serial worker, 30s timeout) and smoke/exhaustive `testIgnore` excludes `/a11y\//`; both Task 1 and Task 3 verified `--list` contains zero a11y entries for those projects.
- [evidence: 71253c6 + Docker runs] Linux and macOS visual baselines were regenerated and verified (macOS 6/6, pinned `mcr.microsoft.com/playwright:v1.66.1-noble` container 6/6 without `--update-snapshots`), with `.dark` and `--status-red*` untouched.
- [evidence: 36dcfd3] CI, script, and README landed as one coherent unit in the existing required `e2e` job after visual tests, with artifacts still uploaded on failure, and `npm run test:e2e:a11y` verified locally.
- [evidence: final review] The final whole-branch review found no Critical/Important issues and its only spec-precision finding (retry button is an opaque outline button, not text-on-black) was fixed in `49d1e13`.

## 2. Misses

- 🟡 [painful | evidence: Task 2 report / README.md:61] Plan Step 4 expected the existing visual gate to fail on the token color changes, but `maxDiffPixelRatio: 0.01` plus pixelmatch's per-pixel colour threshold masked the ~2.2–2.5% raw pixel diffs (tests passed). Plain `--update-snapshots` also did not rewrite the stale baselines; `--update-snapshots=all` was required. The existing README and `test:e2e:visual:update` script still document plain `--update-snapshots`, so future visual updates can silently keep stale baselines.
- 📌 [nit | evidence: 53496d8] The plan's `ViolationLike`/`ViolationNodeLike` snippet included `[key: string]: unknown` index signatures that broke `tsc` when passing axe's `Result[]`; the implementer removed them (behavior unchanged). Plan snippets interacting with third-party generic types were not typechecked at planning time.
- 📌 [nit | evidence: 71253c6 / 49d1e13] The original delta spec wording implied both permission-denied buttons render text directly on the black backdrop; the retry button is an opaque outline button, so the final review flagged the imprecision and the delta spec was clarified to "against their respective rendered backgrounds".
- 📌 [nit | evidence: Task 2 report] `npm run test:e2e:a11y`/`--project=a11y` remain separate from `vitest` coverage; `e2e/a11y/waivers.ts` appears at 0% in the coverage report (thresholds still 92.68%/87.73%, `vitest.config.ts` untouched per constraints).
- 📌 [nit | evidence: Task 3 report] `openspec` CLI is only installed in the global Node 26 environment, not the pinned Node 22 mise env, so validation ran with the global CLI.

## 3. Plan deviations

| Plan task         | What changed                                                                                                                  | Why                                                                                                                  |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Task 1 (Step 3)   | Dropped `[key: string]: unknown` index signatures from `ViolationNodeLike`/`ViolationLike` in `e2e/a11y/waivers.ts`           | `tsc --noEmit` rejected axe `Result[]` against the generic constraint; public API/behavior unchanged                 |
| Task 2 (Step 4)   | Expected visual RED did not occur (tests passed on token changes)                                                             | `maxDiffPixelRatio: 0.01` + pixelmatch colour threshold mask subtle color shifts; no threshold change (out of scope) |
| Task 2 (Step 5/6) | Used `--update-snapshots=all` instead of plain `--update-snapshots` for macOS and Linux baseline regeneration                 | Playwright 1.66 plain mode applies the comparator and did not rewrite stale baselines                                |
| Final review      | Clarified delta spec `ui-system`/`barcode-scanner` button contrast wording to "against their respective rendered backgrounds" | Retry button is opaque outline, not text directly on black backdrop; no code change                                  |
| Task 4            | Push + `gh pr create` executed via `finishing-a-development-branch` after verify + retrospective                              | Instruction step owns PR creation after verify + retrospective                                                       |

## 4. Skill / workflow compliance

| Skill                                            | Used                                                                    |
| ------------------------------------------------ | ----------------------------------------------------------------------- |
| superpowers:brainstorming                        | ✓ (planning phase — artifacts predate this apply session)               |
| superpowers:writing-plans                        | ✓ (planning phase — plan.md predates this apply session)                |
| superpowers:using-git-worktrees                  | ✓ (existing `t3/issue-45` worktree)                                     |
| superpowers:subagent-driven-development          | ✓                                                                       |
| (transitive) superpowers:test-driven-development | ✓ (waiver RED on missing module; axe RED contrast → token/button GREEN) |
| (transitive) superpowers:requesting-code-review  | ✓                                                                       |
| superpowers:finishing-a-development-branch       | ✓ (immediately-next step)                                               |

### Deliberately Skipped Skills

(none — all skills used or scheduled)

## 5. Surprises

- `@axe-core/playwright` resolved `4.14.1` and bumped the already-present transitive `axe-core` from `4.11.3` to `4.14.1`; lockfile diff was small and npm-10 shaped.
- The visual gate's default comparator thresholds (`maxDiffPixelRatio: 0.01` + pixelmatch threshold) are insensitive to subtle token color changes: raw diffs were ~2.2–2.5% but all 6 visual tests still passed, and even `--update-snapshots` (default `changed` mode) refused to rewrite them; `--update-snapshots=all` was needed.
- The scanner overlay's permission-denied dismiss ghost button had a 1.06:1 contrast ratio (default dark text on black overlay) — fixed with `className="text-white"`; the retry outline button was already legible due to its own white background.
- `openspec instructions apply --change automated-a11y-checks --json` again returned no `operationGuidance` (no `operations.apply.guidance` in `openspec/config.yaml`); only schema rules were carried into dispatches (WARNING logged in the SDD ledger).
- Docker's `npm ci` inside the pinned Playwright image prints a harmless husky `fatal: not a git repository` warning because the worktree `.git` file points to a host path outside the mounted `/work`; install/build/tests still succeed.
- `openspec validate --all --strict --json` again flags only WARNING-level requirement-length notes (0 ERROR); `--all --json` reports 13/13 valid.

## 6. Promote candidates → long-term learning

- 📥 queued → [`openspec/learnings.md#playwright-snapshots-update-all`](../../learnings.md#playwright-snapshots-update-all) 🟡 **After subtle CSS token changes, regenerate Playwright visual baselines with `--update-snapshots=all` and verify changed files in `git status`** → **Promote to AGENTS.md** (project tooling guidance)

  > **Why**: Playwright 1.66's `maxDiffPixelRatio: 0.01` + pixelmatch colour threshold let the token color changes pass the visual gate (~2.2–2.5% raw pixel diffs masked), and plain `--update-snapshots` did not rewrite the stale baselines; only `--update-snapshots=all` worked, while `README.md`/`test:e2e:visual:update` still document plain `--update-snapshots`.
  > **How to apply**: Whenever a change alters rendered colors/styles covered by `e2e/visual` snapshots and the visual tests still pass without failing, run the update with `--update-snapshots=all` (macOS and pinned Linux Docker image) and confirm both `*-darwin.png` and `*-linux.png` changed in `git status` before committing.
