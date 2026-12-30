# Retrospective: visual-regression-tests

> Written: 2026-12-30 (after verify passed)
> Commit range: `88197d2..781d05a`
> Worktree: `/Users/javimb/.t3/worktrees/aine.fyi/t3-fb0abc07-97d786409b6f472c` (branch `t3/issue-43`)

---

## 0. Evidence

- **Commit range**: `88197d2..781d05a` (7 commits; verify/retro/PR/archive commits follow)
- **Diff size**: +886 / −11 lines across 23 files
- **Tasks done**: 16/18 (2 remaining are the "push branch" + "open PR" completion steps, done via finishing-a-development-branch)
- **Active hours**: ~0.5h
- **Subagent dispatches**: 7 (Task 1 implementer, Task 1 reviewer, Task 2 implementer, Task 2 reviewer, final whole-branch reviewer, final-fix implementer, scoped re-reviewer)
- **New external dependencies**: none
- **Bugs encountered post-merge**: none (not yet merged)
- **OpenSpec validate state at archive**: pass (`openspec validate --all --json` 13/13 valid; `--strict` 0 errors / 23 WARNING-level requirement-length notes, 4 of them in this change's delta spec)
- **Test coverage signal**: 262 tests passing; lines 93.17% / branches 87.73% (thresholds 80/80); visual 6/6 darwin + 6/6 Linux container

Commit chain (chronological):

```
f26d39d docs(openspec): add visual-regression-tests change artifacts
647f23f feat(e2e): add Playwright visual regression project and specs
b4ffd15 chore(plan): check off Task 1
5117659 ci(e2e): run visual regression tests in CI and document baselines
a2e8d21 chore(plan): check off Task 2
cdf3fc2 fix(e2e): isolate visual project from default E2E and upload CI diffs
781d05a docs(openspec): sync visual-regression-tests delta spec with implementation
```

---

## 1. Wins

- [evidence: cdf3fc2 + final-review verdict] The final whole-branch review caught two real gaps the task-level reviews missed: the default `npm run test:e2e` selected all three projects (running visual against the dev server, contradicting `design.md`), and CI uploaded no screenshot-diff artifacts on failure. Both were fixed in one fix wave and verified by a scoped re-review.
- [evidence: 5117659 + Docker runs] Linux baselines were generated and re-verified inside the version-pinned `mcr.microsoft.com/playwright:v1.66.1-noble` image (6/6 pass) while macOS baselines pass locally (6/6), with no host `node_modules` contamination via the named volume.
- [evidence: 647f23f] Determinism was addressed deliberately: production server forced via `PW_PROD_SERVER`/`CI` with `reuseExistingServer` disabled, fixed viewport/deviceScaleFactor, serial workers, disabled animations/caret, `document.fonts.ready`, and route-mocked `/api/cima*` responses.
- [evidence: package.json, vitest.config.ts, src/] No application source, i18n, data, dependency, or Vitest/coverage changes; coverage stayed at 93.17%/87.73%.
- [evidence: 781d05a] The delta spec was synced to the implementation (`Playwright configuration`, `package.json` scripts, CI artifact upload) before archive, so archiving leaves the main spec consistent with the scripts and config.

## 2. Misses

- 🟡 [painful | evidence: cdf3fc2] The plan/design did not call out that the pre-existing `npm run test:e2e` script (`playwright test`) would also select the new `visual` project; only the final review caught it. Fixed by narrowing `test:e2e` to smoke+exhaustive and adding the MODIFIED spec requirement.
- 🟡 [painful | evidence: cdf3fc2] CI visual failures wrote reports only on the ephemeral runner; the plan's "fail and report a screenshot diff" scenario was satisfied textually but not diagnostically. Fixed with an `actions/upload-artifact@v4` step on failure.
- 📌 [nit | evidence: f26d39d / b4ffd15] Prettier in the pre-commit hook reformatted `plan.md`'s embedded YAML/README snippets (stripping indentation/table alignment) when checking off Task 1; implementers had to adapt to the real files.
- 📌 [nit | evidence: final review minors] Parked minor findings: `maxDiffPixelRatio: 0.01` is somewhat permissive on full-page screenshots; Docker regeneration writes root-owned files on Linux hosts; npm scripts use POSIX env-var syntax; README hardcodes the Docker image tag (mitigated with an upgrade reminder in `cdf3fc2`).
- 📌 [nit | evidence: pre-existing] `smoke` and `exhaustive` projects still cross-list each other's spec files (no per-project `testMatch`); untouched by this change.

## 3. Plan deviations

| Plan task       | What changed                                                                                                                                                | Why                                                                                      |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Task 2 (Step 1) | `test:e2e` narrowed to `playwright test --project=smoke --project=exhaustive`                                                                               | Final review Important 1: default E2E script otherwise ran visual against the dev server |
| Task 2 (Step 2) | Added `Upload Playwright artifacts` CI step (`if: failure()`, `upload-artifact@v4`)                                                                         | Final review Important 2: make screenshot diffs inspectable in CI                        |
| Task 1 (Step 1) | `mockCima` typed `SearchResult[]` via type-only import; `RESULT_FIXTURES` uses `satisfies Record<string, SearchResult>` instead of `unknown[]` + `as const` | Final review Minor 1: compile-time contract safety with identical runtime output         |
| Task 2 (Step 3) | Added README bullet reminding to bump Docker image tag and regenerate `-linux` baselines when upgrading `@playwright/test`                                  | Final review Minor 2: prevent version/tag drift                                          |
| Task 3          | Push + `gh pr create` executed via `finishing-a-development-branch`                                                                                         | Instruction step owns PR creation after verify + retrospective                           |

## 4. Skill / workflow compliance

| Skill                                            | Used                                                      |
| ------------------------------------------------ | --------------------------------------------------------- |
| superpowers:brainstorming                        | ✓ (planning phase — artifacts predate this apply session) |
| superpowers:writing-plans                        | ✓ (planning phase — plan.md predates this apply session)  |
| superpowers:using-git-worktrees                  | ✓                                                         |
| superpowers:subagent-driven-development          | ✓                                                         |
| (transitive) superpowers:test-driven-development | ✓ (visual spec RED on missing baselines → update GREEN)   |
| (transitive) superpowers:requesting-code-review  | ✓                                                         |
| superpowers:finishing-a-development-branch       | ✓ (immediately-next step)                                 |

### Deliberately Skipped Skills

(none — all skills used or scheduled)

## 5. Surprises

- Playwright's default snapshot filenames include the project name (`{arg}-visual-{platform}.png`), so committed baselines are e.g. `home-visual-darwin.png` / `home-visual-linux.png`, not just `home-darwin.png`.
- `openspec instructions apply --json` returned no `operationGuidance` (no `operations.apply.guidance` in `openspec/config.yaml`), so only the schema rules were carried into dispatches (logged as a WARNING in the SDD ledger).
- `openspec validate --all --strict --json` reports `valid: false` for items carrying only WARNING-level "requirement text > 500 characters" notes, while `openspec validate --all --json` reports 13/13 valid; the repo's existing verify convention is to treat these WARNINGs as non-blocking.
- The Docker container's `npm ci` ran husky's `prepare` with a harmless `not a git repository` warning because the worktree `.git` file points at a host path not mounted in the container.

## 6. Promote candidates → long-term learning

- [x] ❌ declined 🟡 **When adding a Playwright project, check the default `test:e2e` script's project selection against design/spec intent** → **Promote to config** (`operations.apply.guidance` in `openspec/config.yaml`)

  > **Why**: Adding the `visual` project made the pre-existing `"test:e2e": "playwright test"` run visual assertions against the dev server, contradicting the design; only the final review caught it.
  > **How to apply**: Whenever a plan adds a new Playwright project or changes project config, include a step verifying `npm run test:e2e -- --list` and each project invocation select the intended specs.

- [x] ❌ declined 🟡 **Visual/screenshot CI steps must upload report and diff artifacts on failure** → **Promote to skill** (review checklist for visual testing changes)

  > **Why**: The first CI wiring only failed with terminal text; expected/actual/diff images stayed on the ephemeral runner until the final review flagged it.
  > **How to apply**: When a change adds a screenshot-based gate, require an `if: failure()` artifact upload for the Playwright report and `test-results/` directory.

- [x] ❌ declined 📌 **Prettier reformats embedded code fences in markdown artifacts during pre-commit; keep plan snippets aligned with prettier or avoid indentation-sensitive snippets** → **Promote to memory** (type: feedback)

  > **Why**: Committing `plan.md` ran prettier, which de-indented embedded YAML/README fenced snippets and stripped table padding; implementers had to adapt instructions on the fly.
  > **How to apply**: When writing fenced code in markdown tracked by prettier, expect formatting normalization and describe snippet adaptation to the real file rather than relying on exact indentation.

- [x] ❌ declined 🟡 **Verify a third-party dependency's real API surface (option placement, enum values) against the installed package — and make test mocks mirror that real surface** → **Promote to config** (`operations.apply.guidance` in `openspec/config.yaml`) — carried forward from `upgrade-barcode-scanner` retro; declined per user pre-decline of all promote candidates.
  > **Why**: Prior-cycle learning: plan snippet and tests were self-consistent but wrong against `html5-qrcode@2.3.9`, costing an extra fix round. This cycle added no new dependency, so it did not trigger.
  > **How to apply**: When a plan encodes exact code for an unfamiliar dependency, read the installed package's `.d.ts`/source before transcribing and mirror real values in mocks.
