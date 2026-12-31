# Retrospective: reduce-yellow-classifications-missing-atc

> Written: 2026-12-31 (after verify passed)
> Commit range: `c93d018..1b5a1bc` (code/data head `d18fb39`; verify/retro/PR/archive commits follow)
> Worktree: `/Users/javimb/.t3/worktrees/aine.fyi/t3-d150dafe-24523a91fa980d2f` (branch `t3/issue-40`, based on `t3/issue-41`)

---

## 0. Evidence

- **Commit range**: `c93d018..1b5a1bc` (6 commits on branch before verify/retro; branch base `c93d018` = `t3/issue-41` head)
- **Diff size**: implementation diff `c441c7e..1b5a1bc` = +1,020 / −514 lines across 4 files (`scripts/generate-aine-classification.ts`, `scripts/generate-aine-classification.test.ts`, `data/aine-classification.ts`, `README.md`); full branch incl. artifacts +1,412 / −514 across 11 files
- **Tasks done**: 8/10 (`grep -cE '^\s*- \[x\]' plan.md` → 8; 2 remaining are "Push branch" + "Create PR" completion steps, done via finishing-a-development-branch)
- **Active hours**: ~35 min
- **Subagent dispatches**: 5 subagent sessions (Task 1 implementer + reviewer, Task 2 implementer + reviewer, final whole-branch reviewer) + 1 re-review follow-up on the final reviewer session
- **New external dependencies**: none (global `fetch`, existing `fast-xml-parser`/`tsx`)
- **Bugs encountered post-merge**: none (not yet merged)
- **OpenSpec validate state at archive**: pass (`openspec validate --all --json` 13/13 valid; change `--strict --json` `issues: []`)
- **Test coverage signal**: 300 unit tests / 29 files passing; 92.94% stmts / 88.73% branches / 92.94% lines / 78.78% funcs (thresholds 80/80); Playwright prod-server smoke 36, exhaustive 36, visual 6, a11y 9; data distribution 3,410 entries RED 33 / AMBER 3 / GREEN 3,071 / YELLOW 303 (507 CIMA fallback); two live generator runs identical hashes (`be13804e…` data, `0228e21f…` README)

Commit chain (chronological):

```
c93d018 docs(branding): archive change, sync spec, update ledger   (base = t3/issue-41 head)
c441c7e docs(classification): plan CIMA ATC fallback
ec3062c feat(classification): add CIMA ATC fallback for missing codes
504618d chore(plan): check off Task 1
e928b18 chore(classification): regenerate data with CIMA ATC fallback
d18fb39 chore(plan): check off Task 2
1b5a1bc docs(classification): preserve family mapping spec in delta
```

---

## 1. Wins

- [evidence: ec3062c, scripts/generate-aine-classification.ts, scripts/generate-aine-classification.test.ts] Implemented a narrow, fail-closed CIMA fallback (leading-digit CIMA id, `npactiv=1` listing, deterministic lowest numeric `nregistro`, `principiosActivos` id gate, per-id cache, XML precedence) with 23 new TDD tests covering happy path and every failure/unconfident path via injected mock fetch; no new dependencies, runtime/schema/classify-utils/config untouched.
- [evidence: e928b18, generator logs, data/aine-classification.ts] Reduced YELLOW classifications from 807 (checked-in baseline 3,395 entries) to 303 of 3,410 (about 9%) while keeping expected distribution RED 33 / AMBER 3 / GREEN 3,071; only `KETOROLACO` moved YELLOW→RED; no pre-existing RED/AMBER/GREEN entry changed level or family; 15 newly added fresh-snapshot principles are GREEN (3 of them resolved via fallback), reconciling 507 fallback principles with 504 existing transitions.
- [evidence: two live generator runs, hashes be13804e… / 0228e21f…] Deterministic regeneration verified by running `npm run generate-aines` twice against live AEMPS + CIMA: identical raw hashes and summary logs, no external drift; README date marker updated to 2026-12-31.
- [evidence: 1b5a1bc, final review + re-review] Final whole-branch review caught a lossy MODIFIED delta (condensed family-mapping requirement dropping tag fallback, prefix regex, family table and note); fixed before merge by preserving the original requirement verbatim and adding a focused YELLOW monitoring baseline requirement, keeping strict validation clean (`issues: []`). Re-review returned Approved with no code/data changes since initial approval.
- [evidence: /tmp/gates40.log, /tmp/gates40-pw.log] All gates green at code/data head d18fb39: 300 tests, 92.94/88.73 coverage, lint 0 errors (1 pre-existing warning), tsc 0, build OK, all four Playwright projects passing, openspec validate all 13/13.

## 2. Misses

- 🟡 [painful | evidence: final review verdict, fixed in 1b5a1bc] Planning condensed the existing `ATC subgroup to family mapping` requirement under `MODIFIED Requirements` to satisfy the 500-char strict warning; that would have dropped the XML tag-fallback rule, exact prefix regex, expected-family table (incl. M01AX), and monitoring note on archive. Caught by the final whole-branch review; fixed by removing the MODIFIED block and adding a separate ADDED requirement.
- 📌 [nit | evidence: data/aine-classification.ts:1925, task-2-report] `KETOROLACO` is RED with family `"Otros AINE"` because CIMA `atcs` returns the 4-char parent `M01A` before `M01AB`/`M01AB15` and pre-existing `classifyPrincipio` locks family at the first RED-setting ATC with strict `>`; `classify-utils.ts` was frozen so this is spec-allowed (`Otros AINE` fallback), but the Task 2 report inaccurately attributed it to `M01AX`. Follow-up if more CIMA parent codes appear.
- 📌 [nit | evidence: scripts/generate-aine-classification.ts:124] `selectCimaNregistro` sorts non-numeric `nregistro` values with `localeCompare` without an explicit locale — minor cross-environment determinism nit; current dataset selection unaffected.
- 📌 [nit | evidence: plan D6, final review] `main()` fallback/cache integration (XML precedence, cache reuse, count/log) is verified by live runs and code review rather than unit tests; acceptable per plan but regression coverage depends on live data.
- 📌 [nit | environment | evidence: /tmp/gates40.log vs /tmp/gates40-pw.log] Full Playwright gates first failed with `browserType.launch: Executable doesn't exist … chromium_headless_shell-1260` because another worktree's Playwright install evicted the shared browser cache (1228 present, 1260 required); reinstalled chromium (`npx playwright install chromium`) and all projects passed. Not a code issue, but a shared-cache hazard across worktrees.

## 3. Plan deviations

| Plan task                     | What changed                                                                                                                                                                  | Why                                                                                                    |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| None                          | Tasks 1–2 implemented as planned; no code/data deviations                                                                                                                     | —                                                                                                      |
| Post-review fix (not planned) | Added commit `1b5a1bc` amending the delta spec after final whole-branch review flagged the lossy MODIFIED requirement                                                         | Preserve existing family-mapping spec content and keep strict validation clean without dropping detail |
| Task 2                        | Generator raw output is prettier-reformatted by pre-commit lint-staged on commit; determinism verified on raw generator hashes before commit (same flow as existing baseline) | Repo pre-commit formatting; no hand edits                                                              |
| Task 3                        | Push + PR done via `finishing-a-development-branch` after verify + retrospective using `gh pr create` (base `t3/issue-41`, head `t3/issue-40`)                                | Workflow order required by takt schema; PR rules via `gh` CLI                                          |

## 4. Skill / workflow compliance

| Skill                                            | Used                                                                                                 |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| superpowers:brainstorming                        | ✓ (planning phase — brainstorm/design/proposal/specs artifacts; nothing written to docs/superpowers) |
| superpowers:writing-plans                        | ✓ (planning phase — plan.md with tasks, TDD steps, commit markers, Push and Create PR group)         |
| superpowers:using-git-worktrees                  | ✓ (existing linked worktree on stacked branch `t3/issue-40` based on `t3/issue-41`)                  |
| superpowers:subagent-driven-development          | ✓ (fresh implementer + task reviewer per task, final whole-branch review + fix-wave re-review)       |
| (transitive) superpowers:test-driven-development | ✓ (23 new tests failed RED before implementation, then all 34 script tests green)                    |
| (transitive) superpowers:requesting-code-review  | ✓ (review packages c441c7e..ec3062c, 504618d..e928b18, c441c7e..d18fb39; per-task + final reviews)   |
| openspec-verify-change                           | ✓ (this change's verify.md)                                                                          |
| superpowers:finishing-a-development-branch       | ✓ (next step)                                                                                        |

### Deliberately Skipped Skills

(none — all skills used or scheduled)

## 5. Surprises

- Fresh AEMPS snapshot had 3,410 principles vs 3,395 in the checked-in baseline; the 15 extra fresh-snapshot principles were all GREEN and 3 of them resolved via CIMA fallback, so 507 fallback principles correspond to 504 existing transitions + 3 new entries (not 507 existing changes).
- CIMA `atcs` includes parent codes (`M01A`) before subgroup/leaf codes (`M01AB`, `M01AB15`); pre-existing `classifyPrincipio` family locking made `KETOROLACO` family `"Otros AINE"` rather than an M01AB family even though the level is correctly RED.
- Pre-commit lint-staged/prettier reformats generated `data/aine-classification.ts`, so the committed hash differs from the generator's raw deterministic hash; raw output hashes matched across two live runs.
- Playwright's shared browser cache under `~/Library/Caches/ms-playwright` had its chromium 1260 binary evicted by another worktree's Playwright 1.61 install (cache left with 1228), breaking E2E gates until chromium was reinstalled.

## 6. Promote candidates → long-term learning

- 📥 queued → [`openspec/learnings.md#preserve-existing-requirements-when-delta-length-warning`](../../learnings.md#preserve-existing-requirements-when-delta-length-warning) 🟡 **Don't condense an existing requirement to satisfy the 500-char delta warning — leave it untouched and add a separate ADDED requirement** → **Promote to AGENTS.md**
  > **Why**: Final whole-branch review flagged that rewriting the existing long `ATC subgroup to family mapping` requirement under `MODIFIED Requirements` dropped tag-fallback rules, prefix regex, the expected-family table, and monitoring note; the delta had been condensed only to clear strict validation's 500-char warning (`1b5a1bc`).
  > **How to apply**: When a change needs to update behavior covered by an existing requirement that already exceeds 500 chars, do not rewrite/condense it under `MODIFIED Requirements`; leave the existing requirement verbatim and add a focused `ADDED` requirement (with scenarios) for the new behavior, then run `openspec validate <change> --strict --json` to confirm no new warnings.
