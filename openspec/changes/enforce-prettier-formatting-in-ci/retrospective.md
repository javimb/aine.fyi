# Retrospective: enforce-prettier-formatting-in-ci

> Written: 2026-12-31 (after verify passed)
> Commit range: `4f9a5e9..79e03b4` (code/plan/verify commits; retro/PR/archive commits follow)
> Worktree: `/Users/javimb/.t3/worktrees/aine.fyi/t3-e51cf23e-3e0c1e4cb07e562f` (branch `t3/issue-67`, based on `t3/issue-68`)

---

## 0. Evidence

- **Commit range**: `4f9a5e9..79e03b4` (6 commits before retro; branch base `4f9a5e9` = `t3/issue-68` head)
- **Diff size**: +599 / −51 lines across 21 files at `79e03b4` (includes planning docs, verify report, 10-file formatting-only commit, 3-file CI/config change, and check-off commits)
- **Tasks done**: 7/9 (`grep -c '^- \[x\]' plan.md` → 7; 2 remaining are the "Push branch" + "Create PR" completion steps, done via finishing-a-development-branch)
- **Active hours**: ~40 min
- **Subagent dispatches**: 5 subagent sessions (Task 1 implementer + reviewer, Task 2 implementer + reviewer, final whole-branch reviewer)
- **New external dependencies**: none
- **Bugs encountered post-merge**: none (not yet merged)
- **OpenSpec validate state at archive**: pass (`openspec validate --all --json` 13/13 valid; change `--strict` `issues: []`)
- **Test coverage signal**: 317 unit tests / 30 files passing; lines 93.07% / branches 88.05% / funcs 81.08% / stmts 93.07% (thresholds 80/80); `npm run format:check` exit 0; tsc/lint clean (1 pre-existing `layout.tsx` warning)

Commit chain (chronological):

```
4f9a5e9 (t3/issue-68 base) docs(e2e): archive change, sync spec, update ledger
aa9c373 docs(format): plan enforce-prettier-formatting-in-ci
5ab9828 style: apply Prettier formatting to existing files
4032463 chore(plan): check off Task 1
8c05829 ci(format): enforce Prettier formatting check in CI
23d0d4f chore(plan): check off Task 2
79e03b4 docs(format): add verification report
```

---

## 1. Wins

- [evidence: 5ab9828, `git show --stat`] Isolated the 10 pre-existing formatting-drift files in a separate `style:` commit before the CI gate commit, so formatting-only churn is reviewable independently and the tree passes `prettier --check .` at each commit boundary.
- [evidence: 8c05829, `package.json:10-11`, `.github/workflows/ci.yml:39-40`, `.prettierignore:1-10`] Added a non-mutating `format:check` script (`prettier --check .`), wired a `Format check` step into the `check` job immediately after `Lint` without touching `e2e`/`openspec`, and extended `.prettierignore` with the four generated/artifact paths plus trailing newline while preserving all existing entries.
- [evidence: task-2-report.md, verify.md §5] Verified config/CI behavior without a prohibited config-pinning test (`No new test`): clean pass, drift probe exiting non-zero and reporting the file, `.prettierignore` probes under `coverage/`, `playwright-report/`, `test-results/`, and `prettier --file-info data/aine-classification.ts` → `"ignored": true`.
- [evidence: delta specs, `openspec validate --strict`] Both delta specs use `## MODIFIED Requirements` for the existing `quality-pipeline` Check job and `project-setup` Prettier configuration requirements, preserve existing scenario names, keep requirement paragraphs at 321/412 chars (<500), and validate strict with `issues: []`.
- [evidence: final whole-branch review, 79e03b4] Both task reviews and the final whole-branch review approved with no Critical/Important findings; final review independently checked the formatting hunks and confirmed no semantic changes were hidden (YAML quote normalization and trailing-whitespace cleanup only).

## 2. Misses

- 📌 [nit | evidence: Task 1 report, review Minor] Local `npx prettier --check .` scans gitignored `.superpowers/sdd/plan/*.md` SDD scratch files because Prettier does not honor the nested `.superpowers/sdd/.gitignore`. The Task 1 implementer formatted those untracked scratch files in place so the local clean-tree check passed; CI/committed tree were unaffected, and the Task 2 implementer did not need to touch them. No repo change needed for issue #67, but this will recur locally on every later `format:check` change.
- 📌 [nit | evidence: final review Minor #2] Task reports recorded non-strict `openspec validate --all --json` rather than also running the change's `--strict` validation; the final reviewer ran `openspec validate enforce-prettier-formatting-in-ci --strict --json` and confirmed valid with `issues: []`.
- 📌 [nit | evidence: Task 2 review Minor] `.prettierignore` uses bare directory names (`coverage`, `playwright-report`, `test-results`) rather than trailing-slash forms; matches existing bare-entry style, Prettier matches either, and the brief prescribed these exact entries. No action.

## 3. Plan deviations

| Plan task | What changed                                                                                                    | Why                                                                                              |
| --------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Task 3    | Push + PR via `finishing-a-development-branch` after verify + retrospective (`gh pr create` base `t3/issue-68`) | Workflow order required by takt schema; batch stack base fixed by manifest                       |
| Task 1    | Implementer also formatted gitignored `.superpowers/sdd/plan/*.md` scratch in place (uncommitted, not in repo)  | Local Prettier scans nested-gitignored scratch files; committed diff stayed exactly the 10 files |

## 4. Skill / workflow compliance

| Skill                                            | Used                                                                                           |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| superpowers:brainstorming                        | ✓ (brainstorm/design/proposal/specs artifacts)                                                 |
| superpowers:writing-plans                        | ✓ (plan.md)                                                                                    |
| superpowers:using-git-worktrees                  | ✓ (existing linked worktree on stacked branch `t3/issue-67`)                                   |
| superpowers:subagent-driven-development          | ✓ (fresh implementer + task reviewer for each task, final whole-branch review)                 |
| (transitive) superpowers:test-driven-development | ✓ (applied via schema `No new test` exception — config/CI/ignore/formatting, no behavior seam) |
| (transitive) superpowers:requesting-code-review  | ✓ (per-task review packages + final whole-branch review)                                       |
| openspec-verify-change                           | ✓ (this change's verify.md)                                                                    |
| superpowers:finishing-a-development-branch       | ✓ (next step)                                                                                  |

### Deliberately Skipped Skills

(none — all skills used or scheduled)

## 5. Surprises

- Prettier's file discovery honors root `.gitignore`/`.prettierignore` but not nested `.gitignore` files; gitignored SDD scratch under `.superpowers/sdd/plan/` can therefore make a local `prettier --check .` fail even though a clean clone/CI passes.
- A CI-only check step cannot be exercised end-to-end locally; the meaningful local evidence is the script behavior (clean/drift/ignore probes) plus workflow diff inspection, and the workflow itself runs the same `npm run format:check` command.
- Existing main-spec requirements are short enough here that MODIFIED deltas can restate them fully without condensing or exceeding the 500-char limit.

## 6. Promote candidates → long-term learning

- 📥 queued → [`openspec/learnings.md#prettier-check-scans-nested-gitignored-sdd-scratch`](../../learnings.md#prettier-check-scans-nested-gitignored-sdd-scratch) 📌 **Local `prettier --check .` scans nested-gitignored `.superpowers/sdd/plan/*.md` scratch files; format scratch in place (uncommitted) rather than widening `.prettierignore`** → **Promote to AGENTS.md**

  > **Why**: Prettier does not honor `.superpowers/sdd/.gitignore`, so local `npm run format:check` warned on 3 untracked scratch files during Task 1 and the implementer had to format them in place (`task-1-report.md`); the committed tree and CI were unaffected, and adding `.superpowers` to `.prettierignore` was out of scope for issue #67.
  > **How to apply**: When running `npm run format:check` / `npx prettier --check .` locally inside an SDD workspace, if Prettier only flags `.superpowers/sdd/plan/*.md` scratch files, format those untracked files in place (`npx prettier --write .superpowers/sdd/plan/*.md`) and never commit them or add `.superpowers` to repo `.prettierignore` unless the task explicitly changes formatting ignore policy.
