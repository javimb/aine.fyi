# Retrospective: upgrade-barcode-scanner

> Written: 2026-12-29 (after verify passed)
> Commit range: `7cf2e8e..a2b63da`
> Worktree: `/Users/javimb/.herdr/worktrees/aine.fyi/upgrade-barcode-scanner` (branch `upgrade-barcode-scanner`)

---

## 0. Evidence

- **Commit range**: `7cf2e8e..a2b63da` (9 commits)
- **Diff size**: +893 / −415 lines across 14 files
- **Tasks done**: 16/18 (2 remaining are the "push branch" + "open PR" completion steps, done via finishing-a-development-branch)
- **Active hours**: ~1.5h
- **Subagent dispatches**: 10 (3 implementers, 3 task reviewers, 1 final reviewer, 1 fix implementer, 1 re-reviewer, 1 Task-2 fix dispatch)
- **New external dependencies**: `html5-qrcode@^2.3.9` (Apache-2.0); removed `@ericblade/quagga2@^1.12.1`
- **Bugs encountered post-merge**: none (not yet merged)
- **OpenSpec validate state at archive**: pass (13/13 items `valid: true`)
- **Test coverage signal**: 262 tests passing; lines 93.19% / branches 89.24% (thresholds 80/80)

Commit chain (chronological):

```
b91731b docs(openspec): add upgrade-barcode-scanner change artifacts
3f80266 chore(deps): add html5-qrcode
c5857dc chore(plan): check off Task 1
caa961f feat(scanner): replace quagga2 with html5-qrcode
f2a35e7 chore(plan): check off Task 2
beb187e refactor(scanner): bind overlay container by id and drop quagga2
0e486b4 chore(plan): check off Task 3
4834f47 fix(scanner): prevent orphaned camera on stop during start
a2b63da chore(plan): check off commit steps
```

---

## 1. Wins

- [evidence: caa961f + final-review verdict] The TDD + per-task review loop caught **two real plan defects before they shipped**: `formatsToSupport` placed on `start()` instead of the constructor, and a desktop `undefined` camera config that the library rejects. Both were fixed against the installed `html5-qrcode@2.3.9` source and independently confirmed correct by two reviewers.
- [evidence: 4834f47] A session-token guard closed a subtle close-during-startup orphaned-camera race (and subsumed the double-start guard), with a genuinely discriminating deferred-`start()` test (`isScanning === false` post-stop).
- [evidence: 93.19%/89.24% coverage] Coverage stayed well above the 80/80 thresholds after deleting the manual quagga2 stream machinery, because the ported hook tests exercise the real validation seam (the mock stubs only the library boundary).
- [evidence: use-barcode-scanner.ts] The 3-gate validation pipeline (regex → `validateBarcodeEAN13` → multi-read confirmation) is preserved byte-for-byte; engine swap was behavior-neutral for users.

## 2. Misses

- 🟡 [painful | evidence: caa961f] The plan's verbatim hook snippet was **mutually consistent with its own tests yet wrong against the real library** — `formatsToSupport` on `start()` (ignored) and `undefined` desktop camera config (throws). The mock masked both, so only a reviewer reading the installed types caught it. Cost: one extra Task-2 fix round.
- 🟡 [painful | evidence: 4834f47] The orphaned-camera lifecycle gap was pre-existing in kind and only surfaced at final review; it needed a deferred-`start()` test to expose, which the ported suite didn't have.
- 📌 [nit | evidence: a2b63da] The three `**Commit:**` lines are `- [ ]` checkbox tasks (config `rules.tasks[1]`), but I initially flipped only the `**Step:**` boxes, leaving 3 stale unchecked and needing a follow-up `chore(plan)` commit.
- 📌 [nit | evidence: use-barcode-scanner.test.ts:3] The mock uses `Html5QrcodeSupportedFormats = { EAN_13: 1 }` while the real enum is `EAN_13 = 9`; production reads the real symbol so behavior is correct, but the mock masks the mapping (deferred, acceptable-as-is).

## 3. Plan deviations

| Plan task    | What changed                                                        | Why                                                                                                    |
| ------------ | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 2 (Step 3)   | `formatsToSupport` moved to the `Html5Qrcode` constructor           | Plan snippet passed it to `start()`, where the library silently ignores it                             |
| 2 (Step 3)   | Desktop camera config `undefined` → `videoConstraints: {}`          | `start()` throws on a falsy `cameraIdOrConfig`; `{}` is the real "unconstrained" form                  |
| 3 (Step 1/2) | Wiring test RED pre-empted                                          | Task 2's stopgap already switched the call site to the id literal, so the arg was already correct      |
| 3 (Step 3)   | Added an overlay-id assertion to `scanner-overlay.test.tsx`         | The plan's review focus names the overlay id as the load-bearing detail; the plan itself didn't pin it |
| 4            | Push + `gh pr create` executed via `finishing-a-development-branch` | Instruction step 5 owns PR creation after verify + retrospective                                       |

## 4. Skill / workflow compliance

| Skill                                            | Used                                                      |
| ------------------------------------------------ | --------------------------------------------------------- |
| superpowers:brainstorming                        | ✓ (planning phase — artifacts predate this apply session) |
| superpowers:writing-plans                        | ✓ (planning phase — plan.md predates this apply session)  |
| superpowers:using-git-worktrees                  | ✓                                                         |
| superpowers:subagent-driven-development          | ✓                                                         |
| (transitive) superpowers:test-driven-development | ✓                                                         |
| (transitive) superpowers:requesting-code-review  | ✓                                                         |
| superpowers:finishing-a-development-branch       | ✓ (immediately-next step)                                 |

### Deliberately Skipped Skills

(none — all skills used or scheduled)

## 5. Surprises

- `html5-qrcode@2.3.9`'s `start()` throws `"cameraIdOrConfig is required"` on a falsy first arg and requires constraint objects to have exactly one key — so "default/unconstrained camera" has no `undefined`/`{}` first-arg form; it must be expressed via `configuration.videoConstraints: {}`.
- `formatsToSupport` is a constructor-only option; a plan and its own tests can be perfectly self-consistent and still be wrong, because a mock reproduces whatever the plan says rather than what the library does.

## 6. Promote candidates → long-term learning

- [ ] ⏸ deferred 🟡 **Verify a third-party dependency's real API surface (option placement, enum values) against the installed package — and make test mocks mirror that real surface** → **Promote to config** (`operations.apply.guidance` in `openspec/config.yaml`)

  > **Why**: The plan's hook snippet and its own tests were mutually consistent but wrong against `html5-qrcode@2.3.9` (constructor-only `formatsToSupport`; falsy-first-arg throw), and the mock (`EAN_13: 1` vs real `9`) masked the mismatch — costing an extra fix round.
  > **How to apply**: When a plan encodes exact code for an unfamiliar dependency, an implementer should read the installed package's `.d.ts`/source before transcribing, and mocks should use the real enum/constant values so tests fail on wrong-library usage.

- [x] ✅ applied 📌 **Check off every `- [ ]` under a task heading, including the `**Commit:**` marker lines** → **Promote to memory** (type: feedback)
  > **Why**: This repo's `openspec/config.yaml` `rules.tasks[1]` makes each "Commit: <summary>" a checkbox task; I flipped only the `**Step:**` boxes and left 3 commit checkboxes stale, needing a follow-up `chore(plan)` commit.
  > **How to apply**: When flipping task checkboxes after review, also flip any `**Commit:**` line under that `## Task` heading in the same `chore(plan): check off` commit.
