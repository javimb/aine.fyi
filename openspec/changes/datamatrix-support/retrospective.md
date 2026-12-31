# Retrospective: datamatrix-support

> Written: 2026-12-31 (updated after manual device smoke test PASS)
> Commit range: `157674d..7dd6381` (plus follow-up artifact/device-test update commit)
> Worktree: `/Users/javimb/.t3/worktrees/aine.fyi/t3-4d6e365c-374baa63fc50dc03` (branch `t3/datamatrix-support`)

---

## 0. Evidence

- **Commit range**: `157674d..7dd6381` (implementation head; verify/retrospective/learnings and Task 3 checkoff committed separately on the same branch/PR #56)
- **Diff size**: +1089 / -18 lines across 10 files (2 implementation files + 2 test files + 6 change artifacts), plus verify/retrospective/learnings/device-test docs commits
- **Tasks done**: 15/15 checked (`grep -cE '^\s*- \[x\]' plan.md` → 15), including the manual iOS + Android device smoke test (PASS) and push + PR steps
- **Active hours**: ~1 hour (apply phase)
- **Subagent dispatches**: 5 (Task 1 implementer, Task 1 reviewer, Task 2 implementer, Task 2 reviewer, final whole-branch reviewer)
- **New external dependencies**: none (`html5-qrcode@^2.3.9` already in use)
- **Bugs encountered post-merge**: none
- **OpenSpec validate state at archive**: pass (`openspec validate --all --json` 13/13 valid; `openspec validate datamatrix-support --strict --json` valid, issues [])
- **Test coverage signal**: vitest 30 files / 316 tests passed; coverage 93.07% lines / 88.1% branches (`parse-gs1.ts` 100% lines, `use-barcode-scanner.ts` 94.16% lines / 81.81% branches); tsc/lint/build clean

Commit chain (chronological):

```
157674d Merge pull request #55 from javimb/t3/issue-40 (origin/main base)
e2b8ef9 docs(scanner): add datamatrix-support planning artifacts
1d84953 feat(scanner): add GS1 DataMatrix parser
9b7ed5b chore(plan): check off Task 1
ca74f2a feat(scanner): scan GS1 DataMatrix barcodes
0ff8d07 chore(plan): check off Task 2
819ab26 docs(scanner): verify and retrospective
7dd6381 chore(plan): check off Task 3
```

---

## 1. Wins

- [evidence: `1d84953`, `src/lib/parse-gs1.ts`, `src/lib/parse-gs1.test.ts`] Pure, decoder-agnostic parser with no React/barcode imports, real issue #37 payload fixtures (GS placement, AI reordering, indicator 1, foreign prefix, AI 712, truncation) and 100% line coverage; malformed input returns `null` without throwing.
- [evidence: `ca74f2a`, `src/hooks/use-barcode-scanner.ts`] Minimal hook change: `normalizeBarcode` centralizes canonical `{ cn, ean13 }`, confirmation keys on the 6-digit CN, canonical EAN-13 emission preserves the existing search/CIMA pipeline, and invalid/non-GS1 payloads are dropped silently.
- [evidence: Task 1/Task 2 reports] Both tasks followed TDD with real RED evidence before implementation and GREEN after; full verification (`test:coverage`, `tsc --noEmit`, `lint`, `build`) passed under the pinned Node 22 toolchain via mise.
- [evidence: final whole-branch review] Independent review verified `html5-qrcode@2.3.9` accepts `useBarCodeDetectorIfSupported` on the `Html5Qrcode` constructor and that `DATA_MATRIX` exists (enum value 6), confirming the constructor shape chosen from typings works as intended.
- [evidence: `verify.md`] Delta spec validated strict-clean (0 issues) and all 8 ADDED/MODIFIED requirements mapped to implementation and test evidence.
- [evidence: `verify.md` §7, plan.md Task 2 Step 6] Manual iOS + Android device smoke test on the PR #56 preview passed: real Spanish medicine GS1 DataMatrix and EAN-13 both scanned through overlay → canonical EAN-13 → CIMA result, and a generated non-GS1 DataMatrix (`HOLA MUNDO`) was ignored silently before recovering on a valid scan.

## 2. Misses

- 📌 [nit | evidence: final review Minors 1–2, SDD ledger parked items, `src/lib/parse-gs1.test.ts:56-71`] AI 712 precedence tests did not use distinct CN/EAN outcomes (both 01 and 712 fixtures produced `672723`/`8470006727232`), and the invalid-712 test did not include a valid AI 01, so accidental fallthrough/preference inversion would not have failed tests. Implementation code is correct; parked as follow-up test-hardening.
- 📌 [nit | evidence: final review Minor 4, `src/hooks/use-barcode-scanner.test.ts:418-432`] Replacing the old constructor test with the new formats/ZXing assertion dropped the only `fps: 10` scan-config assertion (plan-mandated test snippet). No behavior regression; parked as follow-up.
- 📌 [nit | evidence: final review Minor 3, `src/lib/parse-gs1.ts:76`] AI 712 branch uses `nhrn.slice(0, 6)` instead of `extractCnFromEan13(ean13)`, duplicating positional CN slicing logic across the two derivation paths. Functionally identical today; parked as follow-up.

## 3. Plan deviations

| Plan task | What changed                                                                                                                                 | Why                                                                                                                                                                                                                 |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2.1       | Replaced the existing `"starts html5-qrcode with EAN_13 format"` test (instead of keeping it) while keeping remaining EAN-13 tests unchanged | Preflight ruling: constructor now takes a second options object asserting both formats + `useBarCodeDetectorIfSupported`; replacement explicitly mandated in the plan item                                          |
| 2.6       | Initially marked deferred (`[~]`), then completed on real iOS + Android devices and flipped to `[x]`                                         | No physical device was available at implementation time; manual smoke test against the PR #56 preview later passed (Spanish medicine DataMatrix + EAN-13; non-GS1 `HOLA MUNDO` ignored), recorded in `verify.md` §7 |
| 3.1–3.2   | Push + PR creation deferred until after verify, retrospective, and queue learnings                                                           | Takt apply step order requires the PR diff to contain the complete cycle (verify.md, retrospective.md, learnings update); `superpowers:finishing-a-development-branch` performs push + PR in step 6                 |

## 4. Skill / workflow compliance

| Skill                                            | Used                                                                                                     |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| superpowers:brainstorming                        | ✓ (planning phase — brainstorm/design/proposal artifacts; nothing written to `docs/superpowers/specs/`)  |
| superpowers:writing-plans                        | ✓ (planning phase — `plan.md` with TDD steps, commit markers, Push and Create PR task group)             |
| superpowers:using-git-worktrees                  | ✓ (existing linked worktree on branch `t3/datamatrix-support`)                                           |
| superpowers:subagent-driven-development          | ✓ (fresh implementer + task reviewer per task, final whole-branch review, ledger + preflight scan)       |
| (transitive) superpowers:test-driven-development | ✓ (Task 1 and Task 2 RED evidence before implementation, then GREEN)                                     |
| (transitive) superpowers:requesting-code-review  | ✓ (review packages `e2b8ef9..1d84953`, `9b7ed5b..ca74f2a`, `157674d..0ff8d07`; per-task + final reviews) |
| openspec-verify-change                           | ✓ (this change's `verify.md`)                                                                            |
| superpowers:finishing-a-development-branch       | ✓ (next step)                                                                                            |

### Deliberately Skipped Skills

(none — all skills used or scheduled)

## 5. Surprises

- Local `main` ref was stale (`a7c15f2`) while `origin/main` was `157674d`; the final review base was taken from `origin/main` so the package covered the branch's planning artifacts and implementation commits.
- The final reviewer independently verified `DATA_MATRIX` enum value is 6 in html5-qrcode, while the hook test mock maps `DATA_MATRIX: 2` and asserts `[1, 2]`; the assertion is against the mocked enum values, so it does not depend on the real enum numbering.
- Pre-existing test stderr noise (search-bar Intl `MISSING_MESSAGE` and `act(...)` warnings) is unchanged and unrelated; new parser/hook tests produced no new warnings.

## 6. Promote candidates → long-term learning

- 📥 queued → [`openspec/learnings.md#precedence-tests-need-distinct-outcomes`](../../learnings.md#precedence-tests-need-distinct-outcomes) 🟡 **When a spec says one source wins over another, test precedence with inputs whose outputs differ; also test invalid-preferred + valid-fallback as its own case** → **Promote to AGENTS.md**

  > **Why**: Task 1's "prefers and validates AI 712" fixture had AI 01 and AI 712 producing the same CN/EAN-13, and the invalid-712 test had no AI 01 present; preferring AI 01 or falling through on invalid 712 would still have passed. Final review caught both as Minors (`src/lib/parse-gs1.test.ts:56-71`).
  > **How to apply**: Whenever a test covers a precedence/fallback rule (AI 712 over 01, cache over network, URL over default), give the preferred and fallback sources different observable outputs and assert the preferred result, plus a separate case where the preferred value is invalid and a valid fallback must still be rejected.

- 📥 queued → [`openspec/learnings.md#preserve-adjacent-test-assertions-on-replacement`](../../learnings.md#preserve-adjacent-test-assertions-on-replacement) 📌 **When replacing an existing test, carry over its independent assertions on unchanged behavior** → **Promote to AGENTS.md**
  > **Why**: Task 2 replaced the old `Html5Qrcode` constructor test with the new formats/ZXing assertion and dropped the only `fps: 10` assertion on `scanner.start` (`src/hooks/use-barcode-scanner.test.ts:418-432`); final review flagged it as a plan-mandated Minor.
  > **How to apply**: Before replacing or renaming a test, list every assertion it made beyond the part being updated (e.g., adjacent calls like `scanner.start` config) and keep those assertions in the replacement or a sibling test.
