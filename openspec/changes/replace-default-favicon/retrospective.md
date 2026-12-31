# Retrospective: replace-default-favicon

> Written: 2026-12-31 (after verify passed)
> Commit range: `e05ad43..42af9e4` (code/plan commits; verify/retro/PR/archive commits follow)
> Worktree: `/Users/javimb/.t3/worktrees/aine.fyi/t3-d150dafe-24523a91fa980d2f` (branch `t3/issue-41`, based on `t3/issue-44`)

---

## 0. Evidence

- **Commit range**: `e05ad43..42af9e4` (4 commits on branch before verify/retro; branch base `e05ad43` = `t3/issue-44` head)
- **Diff size**: +92 / −16 lines across 12 files (includes planning docs + binary asset add/delete stats; at retrospective time before verify/retro commit)
- **Tasks done**: 14/16 (`grep -cE '^\s*- \[x\]' plan.md` → 14; 2 remaining are the "Push branch" + "Create PR" completion steps, done via finishing-a-development-branch)
- **Active hours**: ~25 min
- **Subagent dispatches**: 5 subagent sessions (Task 1 implementer + reviewer, Task 2 implementer + reviewer, final whole-branch reviewer)
- **New external dependencies**: none
- **Bugs encountered post-merge**: none (not yet merged)
- **OpenSpec validate state at archive**: pass (`openspec validate --all --json` 13/13 valid; change `--strict` `issues: []`)
- **Test coverage signal**: 277 unit tests / 29 files passing; lines 92.68% / branches 87.65% / stmts 92.68% (thresholds 80/80); Playwright prod-server smoke 36, exhaustive 36, visual 6, a11y 9; focused favicon spec passed dev + prod in both smoke and exhaustive

Commit chain (chronological):

```
0ddde2e docs(branding): plan project favicon replacement
0011322 feat(branding): replace default favicon with project icon
e38f6c2 chore(plan): check off Task 1
0c3410d test(e2e): cover project favicon assets and links
42af9e4 chore(plan): check off Task 2
```

---

## 1. Wins

- [evidence: 0011322, `public/icon.svg`, `public/favicon.ico`, `src/app/layout.tsx`] Replaced the default Vercel/Next favicon with a project-specific capsule-on-brand-blue icon served at both `/icon.svg` (vector) and `/favicon.ico` (valid 317-byte 2-icon 16/32 PNG-in-ICO), declared explicitly via `generateMetadata().icons`, and removed all six default create-next-app assets with zero new dependencies.
- [evidence: `e2e/exhaustive/favicon.spec.ts`, 0c3410d, `layout.test.tsx`] Strong behavioral coverage: E2E compares served `/favicon.ico` and `/icon.svg` bytes/content types against committed `public/` files and checks `<head>` icon links on home and results states; unit test asserts `metadata.icons` shape; focused spec passed in dev and production modes under both smoke and exhaustive.
- [evidence: `task-1-report.md`, `task-2-report.md`, final review] Both tasks stayed strictly in scope (10 files in Task 1, 1 new E2E file in Task 2), followed TDD RED→GREEN for the metadata test, and passed all gates with no fix waves: 277 unit tests, lint/tsc/build clean, OpenSpec strict `issues: []`, all four Playwright projects green.
- [evidence: `verify.md` §4-5] Coherent end-to-end: deleting `src/app/favicon.ico` prevented Next's metadata-file convention from injecting a conflicting default while explicit `icons` produced clean `/icon.svg` and `/favicon.ico` links, confirmed in rendered `<head>` across dev and prod.

## 2. Misses

- 📌 [nit | evidence: final whole-branch review] Results-state favicon assertion checks `<head>` after an in-page search state change (same single-route layout) rather than a fresh server render of a results deep link (`/?q=`); acceptable and no change required.
- 📌 [nit | evidence: final whole-branch review] `/favicon.ico` E2E content-type assertion accepts any `image/*` (byte equality is the primary assertion); `public/icon.svg` omits explicit `width`/`height` (viewBox only; ICO covers fallback).
- 📌 [nit | evidence: plan extraction] `sdd-workspace` derived the SDD workspace directory from the plan path (`plan-replace-default-favicon`), separate from the previous change's `plan` workspace; harmless, controller tracked the path explicitly.

## 3. Plan deviations

| Plan task | What changed                                                                                                                                   | Why                                                                                   |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| None      | No implementation deviations; Tasks 1–2 executed as planned                                                                                    | —                                                                                     |
| Task 3    | Push + PR done via `finishing-a-development-branch` after verify + retrospective using `gh pr create` (base `t3/issue-44`, head `t3/issue-41`) | Workflow order required by takt schema; project config rule specifies PR via `gh` CLI |

## 4. Skill / workflow compliance

| Skill                                            | Used                                                                          |
| ------------------------------------------------ | ----------------------------------------------------------------------------- |
| superpowers:brainstorming                        | ✓ (planning phase — brainstorm/design/proposal/specs artifacts)               |
| superpowers:writing-plans                        | ✓ (planning phase — plan.md)                                                  |
| superpowers:using-git-worktrees                  | ✓ (existing linked worktree on stacked branch `t3/issue-41`)                  |
| superpowers:subagent-driven-development          | ✓ (fresh implementer + task reviewer per task, final whole-branch review)     |
| (transitive) superpowers:test-driven-development | ✓ (RED→GREEN metadata test: `metadata.icons` undefined before implementation) |
| (transitive) superpowers:requesting-code-review  | ✓ (per-task review packages + final whole-branch review)                      |
| openspec-verify-change                           | ✓ (this change's verify.md)                                                   |
| superpowers:finishing-a-development-branch       | ✓ (next step)                                                                 |

### Deliberately Skipped Skills

(none — all skills used or scheduled)

## 5. Surprises

- Next.js explicit `metadata.icons` with `public/` assets emitted clean `<link rel="icon" href="/icon.svg" type="image/svg+xml">` and `<link rel="icon" href="/favicon.ico" sizes="any">` links in both dev and production once `src/app/favicon.ico` was removed.
- A pure-Node PNG-in-ICO generator (zlib + CRC32 + ICO container) produced a valid 2-icon ICO in 317 bytes, far smaller than the 25931-byte default, with no dependencies or committed script.
- `file` reports PNG-in-ICO entries as "MS Windows icon resource - 2 icons, 16x16 with PNG image data … 32x32 with PNG image data", confirming container validity without a browser.

## 6. Promote candidates → long-term learning

(none — no misses requiring durable prevention; plan and reviews caught no recurring pitfalls)
