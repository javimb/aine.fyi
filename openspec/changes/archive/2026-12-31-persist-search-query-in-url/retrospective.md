# Retrospective: persist-search-query-in-url

> Written: 2026-12-31 (after verify passed)
> Commit range: `a7c15f2..af506be` (fix wave included; verify/retro/PR/archive commits follow)
> Worktree: `/Users/javimb/.t3/worktrees/aine.fyi/t3-d150dafe-24523a91fa980d2f` (branch `t3/issue-44`, based on `main`)

---

## 0. Evidence

- **Commit range**: `a7c15f2..af506be` (9 commits on branch before verify/retro; branch base `a7c15f2`)
- **Diff size**: +1021 / −11 lines across 12 files (code/test/planning at retrospective time, before verify/retro commit)
- **Tasks done**: 11/13 (`grep -cE '^\s*- \[x\]' plan.md` → 11; 2 remaining are the "Push branch" + "Create PR" completion steps, done via finishing-a-development-branch)
- **Active hours**: ~1h
- **Subagent dispatches**: 9 subagent sessions (Task 1 implementer + reviewer, Task 2 implementer + reviewer, Task 3 implementer + reviewer, final whole-branch reviewer, fix-wave implementer + scoped re-reviewer)
- **New external dependencies**: none
- **Bugs encountered post-merge**: none (not yet merged)
- **OpenSpec validate state at archive**: pass (`openspec validate --all --json` 13/13 valid; change `--strict` `issues: []`)
- **Test coverage signal**: 276 unit tests / 29 files passing; lines 92.68% / branches 87.65% / stmts 92.68% (thresholds 80/80); Playwright prod-server smoke 34, exhaustive 34, visual 6, a11y 9

Commit chain (chronological):

```
97c222d docs(search): plan URL query persistence change
94d14aa feat(search): persist search query in URL
798c7f6 chore(plan): check off Task 1
53b0462 feat(search): restore initial query from page URL
b07a335 chore(plan): check off Task 2
8dc0389 test(e2e): cover search URL persistence
32d8c11 chore(plan): check off Task 3
af506be fix(search): trim displayed query and cover URL guard cases
```

---

## 1. Wins

- [evidence: 94d14aa, 53b0462, 8dc0389, `search-bar.test.tsx`, `e2e/exhaustive/search.spec.ts`] Delivered `?q=` persistence with zero new dependencies and no router/API/i18n churn: server `searchParams` → `initialQuery`, ref-guarded mount auto-run, `history.pushState`/`popstate` sync, request-id guards for stale responses, and barcode URL updates; E2E covers load/submit/back/back/forward end to end.
- [evidence: `task-1-report.md`, `task-2-report.md`, `task-3-report.md`] All three implementation tasks followed TDD RED→GREEN with strict scope: only `search-bar.tsx`, `page.tsx`, their tests, and `e2e/exhaustive/search.spec.ts` changed; unit coverage held at 92.68% lines / 87.65% branches.
- [evidence: af506be, `review-32d8c11..af506be.diff`] The final whole-branch review caught a real spec gap (input kept whitespace though URL/search used trimmed query), and the fix wave closed it with a RED→GREEN test asserting the displayed trimmed input value, plus tests locking the stale-response and barcode URL scenarios.
- [evidence: `verify.md` §1, §7] Full post-fix gates passed cleanly: 276 unit tests, lint 0 errors (1 pre-existing warning), tsc 0, production build success, all four Playwright projects (smoke 34, exhaustive 34, visual 6, a11y 9), OpenSpec change strict valid with `issues: []`.

## 2. Misses

- 🟡 [painful | evidence: Task 1 brief/report, final whole-branch review finding #1, af506be] Task 1 implementation trimmed the submitted query for the URL/search request but never `setQuery(trimmed)`, so the visible input still showed whitespace; the unit test only asserted `pushState` and `window.location.search`, missing the spec line "the search input SHALL show the trimmed query". Caught only by the final whole-branch review and required a fix-wave commit.
- 📌 [nit | evidence: final whole-branch review minors] Two spec scenarios (stale in-flight response after back navigation; barcode detection updating the URL) had implementation but no direct test until the fix wave; the Task 1 plan/tests focused on URL push/popstate happy paths.
- 📌 [nit | evidence: `task-1-report.md`] The plan's suggested `findByText`/`queryByText` assertions would have thrown on ResultCard's duplicate name text; implementer used `findAllByText`/`queryAllByText` with identical semantics.
- 📌 [nit | evidence: Task 1/2 reviewer notes] Minor residual items left as-is: `buildUrlWithQuery` keeps a defensive `delete("q")` branch unreachable from current callers; `initialQuery` prop changes after mount are intentionally ignored per design non-goal. `src/app/layout.tsx` retains a pre-existing unused-import lint warning.

## 3. Plan deviations

| Plan task                    | What changed                                                                                                                                                                                      | Why                                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Task 1                       | Implementer used `findAllByText`/`queryAllByText` instead of brief's `findByText`/`queryByText`                                                                                                   | `ResultCard` renders the medicine name twice, so single-match queries throw           |
| Final fix wave (post Task 3) | Commit `af506be`: call `setQuery(trimmed)` in `handleSearch`; assert displayed trimmed input; add stale-response and barcode URL tests; early-bail stale CN fallback fetch; remove redundant trim | Final whole-branch review found Important spec gap + two uncovered spec scenarios     |
| Task 4                       | Push + PR done via `finishing-a-development-branch` after verify + retrospective using `gh pr create` (base `main`, head `t3/issue-44`)                                                           | Workflow order required by takt schema; project config rule specifies PR via `gh` CLI |

## 4. Skill / workflow compliance

| Skill                                            | Used                                                                                                   |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| superpowers:brainstorming                        | ✓ (planning phase — brainstorm/design/proposal/specs artifacts predate apply session)                  |
| superpowers:writing-plans                        | ✓ (planning phase — plan.md predates apply session)                                                    |
| superpowers:using-git-worktrees                  | ✓ (existing linked worktree on `t3/issue-44`)                                                          |
| superpowers:subagent-driven-development          | ✓ (fresh implementer + task reviewer per task, final whole-branch review, fix wave + scoped re-review) |
| (transitive) superpowers:test-driven-development | ✓ (RED→GREEN for Task 1, Task 2, and fix-wave trimmed-input assertion: RED 1 failed / 29 passed)       |
| (transitive) superpowers:requesting-code-review  | ✓ (per-task review packages + final whole-branch review + scoped re-review)                            |
| openspec-verify-change                           | ✓ (this change's verify.md)                                                                            |
| superpowers:finishing-a-development-branch       | ✓ (next step)                                                                                          |

### Deliberately Skipped Skills

(none — all skills used or scheduled)

## 5. Surprises

- The main spec's trim requirement applies to the visible input too, not only the persisted `q` parameter; testing `pushState` and `location.search` alone did not catch the UI state mismatch.
- `SearchBar`'s existing `ResultCard` renders the medicine name twice, so `findByText`/`queryByText` throw "Found multiple elements"; the test file already used `findAllByText`/`queryAllByText` patterns.
- jsdom's `popstate` tests need `window.history.pushState({}, "", "/")` before dispatching to make `window.location.search` reflect the no-`q` entry; the brief's popstate clear test required that setup.
- `openspec instructions apply --json` returns no `operationGuidance` for the takt schema; all other fields (`contextFiles`, `progress`, `trackingFiles`, `instruction`) were present and used.
- `git merge-base main HEAD` (b6b4c0b) is not the branch start commit (a7c15f2) in this worktree's main ref; whole-branch review package used the actual branch base a7c15f2 from the ledger.

## 6. Promote candidates → long-term learning

- 📥 queued → [`openspec/learnings.md#normalized-query-ui-state-assertions`](../../learnings.md#normalized-query-ui-state-assertions) 🟡 **When a submitted value is normalized (trimmed/canonicalized) for a request or URL, assert the normalized value in the visible form control too** → **Promote to AGENTS.md** (frontend test guidance)

  > **Why**: Task 1 trimmed the query for `pushState` and the API call but never wrote it back into the input; tests only checked the URL/request and missed the spec requirement that the input shows the trimmed query. The final whole-branch review caught it (`af506be`).
  > **How to apply**: When a spec or design says a user-submitted value is normalized before being persisted/sent, add an assertion on the visible control value (e.g., `expect(input.value).toBe("ibuprofeno")`) after submit, not only on the URL, state setters, or request payload.
