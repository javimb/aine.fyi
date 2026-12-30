# Retrospective: e2e-scanner-and-not-found-coverage

> Written: 2026-12-30 (after verify passed)
> Commit range: `e730a4c..e9e3d6e`
> Worktree: `/Users/javimb/.t3/worktrees/aine.fyi/t3-ad070ce9-af6ef3527e7f517e` (branch `t3/issue-42`, based on `t3/issue-45`)

---

## 0. Evidence

- **Commit range**: `e730a4c..e9e3d6e` (10 commits; verify/retro/PR/archive commits follow)
- **Diff size**: +1150 / −11 lines across 13 files (at retrospective time, before verify/retro commit)
- **Tasks done**: 11/13 (2 remaining are the "push branch" + "create PR" completion steps, done via finishing-a-development-branch; `grep -c '^- \[x\]' plan.md` → 11)
- **Active hours**: ~1h
- **Subagent dispatches**: 10 subagent sessions (Task 1 implementer + fix follow-up, Task 1 reviewer + re-review, Task 2 implementer + reviewer, Task 3 implementer + reviewer, final whole-branch reviewer, final fix wave implementer + scoped re-review)
- **New external dependencies**: none
- **Bugs encountered post-merge**: none (not yet merged)
- **OpenSpec validate state at archive**: pass (`openspec validate --all --json` 13/13 valid; change `--strict` issues `[]`, 0 errors repo-wide; only pre-existing main-spec requirement-length WARNINGs remain)
- **Test coverage signal**: 265 tests passing; lines 92.68% / branches 87.8% (thresholds 80/80); scanner spec 5/5 under both smoke + exhaustive; not-found spec 4/4 under both smoke + exhaustive; prod-server Playwright smoke 33, exhaustive 33, visual 6, a11y 9

Commit chain (chronological):

```
ed34c5c docs(openspec): add e2e-scanner-and-not-found-coverage change artifacts
d24adee fix(a11y): manage focus in scanner overlay
b05034d fix(a11y): keep focus trapped when dialog container is focused
0802624 chore(plan): check off Task 1
92dd660 test(e2e): cover scanner overlay interactions and focus behavior
6159024 chore(plan): check off Task 2
9411798 test(e2e): cover empty results and not-found states
5b056c4 chore(plan): check off Task 3
a97f7ac fix(a11y): restore focus inside scanner overlay after action
e9e3d6e docs(openspec): trim E2E requirement text to clear length warning
```

---

## 1. Wins

- [evidence: d24adee, b05034d, scanner-overlay.test.tsx / scanner.spec.ts] Two real focus-trap defects were caught and fixed before merge with TDD RED→GREEN: Task 1 review caught Shift+Tab escaping the dialog when the container itself held focus (`b05034d` + unit test), and the final whole-branch review caught focus dropping to `<body>` after Retry unmounted the focused alert button (`a97f7ac` + 2 unit tests + E2E post-retry focus assertion).
- [evidence: e2e/exhaustive/scanner.spec.ts, e2e/exhaustive/not-found.spec.ts] All E2E coverage is deterministic and mock-only: file-level fake-camera `test.use` for granted access, `addInitScript` `getUserMedia` rejection with an asserted retry call count, and `/api/cima*` route mocks for empty results and CN 404 fallback — no live CIMA, no physical camera, no arbitrary sleeps.
- [evidence: e2e/exhaustive/not-found.spec.ts] Strong semantic assertions: exact fallback request sequence (`?cn=123456` → `?nombre=123456` with a length-2 guard), `role="status"` empty-results check with zero result cards/alerts scoped to `<main>`, and HTTP 404 + H1/H2 heading checks without the brittle `page.title()` assertion.
- [evidence: git diff --name-only t3/issue-45..HEAD] Hard constraints respected exactly: only the two new specs, `scanner-overlay.tsx`/`.test.tsx`, and OpenSpec files changed; `playwright.config.ts`, CI workflow, `package.json`, lockfile, i18n, API route, README, and visual baselines untouched; smoke/exhaustive split and CI order preserved.
- [evidence: e9e3d6e, `openspec validate --all --json`] Planning artifacts stayed coherent through the fix wave: design/plan/specs updated to document the focus-recovery effect and retry-focus assertion; strict validation reports `issues: []` for the change.

## 2. Misses

- 🟡 [painful | evidence: Task 2 report, final review] Task 2's deferred minor ("retry test doesn't assert focus state after retry") was exactly the blind spot hiding the final review's Important finding: clicking Retry calls `setError(null)` before awaiting the dynamic import, unmounting the focused alert button and dropping focus to `<body>` while the dialog is open. Fixed in `a97f7ac`, but needed a second commit wave on the final fix round.
- 📌 [nit | evidence: task-3-report.md, `messages/es-ES.json`] The plan's literal empty-results copy `"No se han encontrado medicamentos."` did not match the real i18n string `"No se han encontrado medicamentos con ese nombre. Comprueba que está bien escrito."`; the spec asserts only the stable prefix, and the reviewer recommended importing `messages/es-ES.json` (deferred as optional).
- 📌 [nit | evidence: final review, e9e3d6e] Both delta-spec requirement paragraphs originally exceeded the validator's 500-char threshold, adding two new strict-validation WARNINGs (plan expected only pre-existing notes). Trimmed to <500 chars in `e9e3d6e`, keeping all scenarios.
- 📌 [nit | evidence: task-3-report.md] In dev mode Next.js dev-tools overlay exposes a `role="alert"` element, so unscoped alert assertions failed in dev; tests now scope app alerts to `<main>` via an `appAlerts(page)` helper (production unaffected).
- 📌 [nit | evidence: task-2-report.md] Closing the overlay mid-startup logs a benign `AbortError: play() interrupted` from html5-qrcode's camera teardown race (browser console only; reporter output clean); pre-existing app/library behavior, left as-is.
- 📌 [nit | evidence: task-1 review / deferred minors] `FOCUSABLE_SELECTOR` does not filter hidden elements (immaterial for current overlay DOM), and unit tests cover focus restoration only on close-button path (Escape/dismiss share the same cleanup and are covered in E2E).

## 3. Plan deviations

| Plan task            | What changed                                                                                                                                                   | Why                                                                                                                 |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Preflight / Task 2/3 | Corrected plan wording: locator scoping (`dialog.getByRole` / `alert.getByRole`) instead of nonexistent `within`; OpenSpec expected count 13/13                | Playwright has no `within`; repo now has 13 items validated                                                         |
| Task 1               | Added fix round 1 (`b05034d`): exclude the dialog container from `isInside`, add container-focus trap unit test                                                | Task 1 review found Shift+Tab could escape when the dialog container (`tabIndex={-1}`) held focus                   |
| Task 1 (final fix)   | Added `[open, error, isScanning]` focus-recovery effect + 2 unit tests + E2E post-retry focus assertion (`a97f7ac`); design/plan synced                        | Final whole-branch review found focus escapes the open dialog after Retry/dismiss unmounts the focused alert button |
| Task 3               | Asserted stable prefix of empty-results copy; scoped app alert assertions to `<main>`                                                                          | Actual i18n copy is longer than the plan literal; dev-tools overlay alert otherwise false-fails in dev              |
| Final fix wave       | Trimmed both delta-spec requirement paragraphs to <500 chars (`e9e3d6e`)                                                                                       | New strict-validation WARNINGs introduced by long requirement text                                                  |
| Task 4               | Push + PR to be done via `finishing-a-development-branch` using T3 `pull_request_create` (base `t3/issue-45`, head `t3/issue-42`) after verify + retrospective | Workflow order; T3 PR tool pushes + opens + links the PR in this harness instead of `gh pr create`                  |

## 4. Skill / workflow compliance

| Skill                                            | Used                                                                                                 |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| superpowers:brainstorming                        | ✓ (planning phase — artifacts predate this apply session)                                            |
| superpowers:writing-plans                        | ✓ (planning phase — plan.md predates this apply session)                                             |
| superpowers:using-git-worktrees                  | ✓ (existing `t3/issue-42` worktree stacked on `t3/issue-45`)                                         |
| superpowers:subagent-driven-development          | ✓ (fresh implementer + task reviewer per task, fix loop, final whole-branch review + fix wave)       |
| (transitive) superpowers:test-driven-development | ✓ (RED→GREEN for Task 1 focus management, Task 1 fix round, and final recovery effect: RED 2 failed) |
| (transitive) superpowers:requesting-code-review  | ✓ (per-task review packages + final whole-branch review + scoped re-review)                          |
| openspec-verify-change                           | ✓ (this verify report)                                                                               |
| superpowers:finishing-a-development-branch       | ✓ (immediately-next step)                                                                            |

### Deliberately Skipped Skills

(none — all skills used or scheduled)

## 5. Surprises

- Clicking the permission-denied Retry button clears `error` synchronously before awaiting `import("html5-qrcode")`, so the alert (and the focused button) unmounts immediately and `document.activeElement` falls back to `<body>` while the dialog is still open — the Tab trap alone recovered only on the next keypress.
- Next.js dev-tools overlay renders its own `role="alert"` in development, so an unscoped `getByRole("alert")` assertion passed in production but failed in dev; scoping to `<main>` keeps the empty-results/fallback assertions valid in both.
- The real empty-results i18n copy is a full sentence with guidance ("…con ese nombre. Comprueba que está bien escrito."), not the short phrase the plan expected.
- The unknown-route 404 page in dev keeps the root layout `<title>` ("¿Es un AINE?"), so only HTTP status and H1/H2 headings are asserted.
- `openspec` CLI is only installed in the global Node 26 environment, not in the pinned Node 22 mise env; validation commands run directly with the global CLI.
- Playwright 1.66 has no `within` helper; locator scoping (`dialog.getByRole`, `alert.getByRole`) was used and plan wording corrected in preflight.

## 6. Promote candidates → long-term learning

- 📥 queued → [`openspec/learnings.md#focus-trap-conditional-unmount-recovery`](../../learnings.md#focus-trap-conditional-unmount-recovery) 🟡 **When a modal/dialog conditionally unmounts a focused control, add a focus-recovery effect keyed on the state transitions and assert focus at each transition** → **Promote to AGENTS.md** (project accessibility/tooling guidance)

  > **Why**: Clicking Retry cleared `error` synchronously and unmounted the focused alert button, dropping focus to `<body>` while the scanner dialog was still open; the Tab trap only recovered on the next keypress. Task 2's deferred "retry test doesn't assert focus after retry" hid this until the final whole-branch review caught it as Important (`a97f7ac`).
  > **How to apply**: Whenever a dialog with a focus-trap spec has a button whose click conditionally unmounts the focused UI (alert → scanning, loading → success/error), run an effect keyed on the state changes that re-focuses the first focusable inside the dialog when `document.activeElement` is outside it, and assert focus stays inside the dialog after every such transition in both unit and E2E tests.

- 📥 queued → [`openspec/learnings.md#delta-spec-requirement-length-strict`](../../learnings.md#delta-spec-requirement-length-strict) 📌 **Keep delta-spec requirement paragraphs under 500 chars and run `openspec validate <change> --strict` before apply** → **Promote to AGENTS.md** (OpenSpec authoring check)

  > **Why**: Both new delta specs exceeded the validator's 500-char requirement-text limit and introduced new strict-validation WARNINGs, even though the plan expected only pre-existing notes; they had to be trimmed during the final fix wave (`e9e3d6e`).
  > **How to apply**: When writing or editing `openspec/changes/<name>/specs/*/spec.md`, keep each `### Requirement:` paragraph concise (<500 chars) and put detail in scenarios; run `openspec validate <change> --strict --json` while authoring the specs artifact so new length warnings are caught before apply.

- 📥 queued → [`openspec/learnings.md#e2e-copy-assertions-from-i18n`](../../learnings.md#e2e-copy-assertions-from-i18n) 📌 **Import E2E UI copy from `messages/es-ES.json` instead of hardcoding literals or prefixes** → **Promote to AGENTS.md** (Playwright test guidance)

  > **Why**: The plan's assumed empty-results copy differed from the real i18n string, so the test settled for a prefix assertion that would pass even if the rest of the message changed; the final review recommended importing `messages/es-ES.json` for text constants (existing specs share the drift).
  > **How to apply**: When adding Playwright assertions against user-visible Spanish copy (empty states, alerts, button labels), import the constant from `messages/es-ES.json` (or a small shared helper) rather than hardcoding a literal or prefix; keep role/label queries tied to the i18n key.
