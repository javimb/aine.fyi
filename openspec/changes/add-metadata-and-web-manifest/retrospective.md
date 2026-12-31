# Retrospective: add-metadata-and-web-manifest

> Written: 2026-12-31 (after verify passed)
> Commit range: `ce19180..b2c9bf2` (code/plan/verify commits; retro/PR/archive commits follow)
> Worktree: `/Users/javimb/.t3/worktrees/aine.fyi/t3-e51cf23e-3e0c1e4cb07e562f` (branch `t3/issue-69`, based on `main`)

---

## 0. Evidence

- **Commit range**: `ce19180..b2c9bf2` (8 commits before retro; branch base `ce19180` = `main` head)
- **Diff size**: +969 / −4 lines across 14 files at `6c6a8a1` (includes planning docs, batch ledger, and binary PNG adds; verify.md follows)
- **Tasks done**: 10/12 (`grep -c '^- \[x\]' plan.md` → 10; 2 remaining are the "Push branch" + "Create PR" completion steps, done via finishing-a-development-branch)
- **Active hours**: ~1 h
- **Subagent dispatches**: 7 subagent sessions (Task 1 implementer + reviewer, Task 2 implementer + reviewer, final whole-branch reviewer, final-fix implementer, scoped re-reviewer)
- **New external dependencies**: none
- **Bugs encountered post-merge**: none (not yet merged)
- **OpenSpec validate state at archive**: pass (`openspec validate --all --json` 13/13 valid; change `--strict` `issues: []`)
- **Test coverage signal**: 317 unit tests / 30 files passing; lines 93.07% / branches 88.05% / funcs 81.08% / stmts 93.07% (thresholds 80/80); Playwright prod-server 91 passed across smoke, exhaustive, visual, a11y (focused metadata + favicon specs 4 passed dev + prod smoke/exhaustive)

Commit chain (chronological):

```
ce19180 (main base)
ed0e6c7 docs(batch): start issues 69-68-67-66-58 batch ledger
bef9c93 docs(metadata): plan add-metadata-and-web-manifest
e2f91af feat(metadata): add site metadata, social image and web manifest
d44afcd chore(plan): check off Task 1
1956a25 test(e2e): cover metadata tags and manifest assets
28e5f11 docs(metadata): align URL expectations with Next.js normalization
02e4e36 chore(plan): check off Task 2
6c6a8a1 fix(metadata): correct OG preview capsule geometry
b2c9bf2 docs(metadata): add verification report
```

---

## 1. Wins

- [evidence: e2f91af, `src/app/layout.tsx:21-58`, `public/manifest.webmanifest`, `public/*.png`] Delivered complete production metadata with zero dependencies: `metadataBase` `https://aine.fyi`, robots, canonical, Open Graph/Twitter cards with a committed 1200×630 preview image, and a linked web manifest with committed 192×192/512×512 icons derived from the existing capsule-on-blue geometry.
- [evidence: `e2e/exhaustive/metadata.spec.ts`, `src/app/layout.test.tsx:117-142`, 6c6a8a1] Strong layered coverage: unit test asserts the metadata object from `generateMetadata()`, E2E asserts manifest JSON fields, PNG signature/IHDR + dimensions + byte equality with committed assets, rendered head tags with singleton counts, and catalog-sourced copy imported from `messages/es-ES.json`.
- [evidence: task-1-report, task-2-report, final-fix-report, verify.md §7] All gates green: 317 unit tests (93.07% lines / 88.05% branches), tsc/lint/build clean, full 91-test prod Playwright run across smoke/exhaustive/visual/a11y, OpenSpec strict validation `issues: []`, no visual baseline or i18n changes.
- [evidence: 6c6a8a1, final-fix-report] Final review and one fix wave corrected the OG preview capsule geometry (bbox 322×322, centroid 600,315, uniform −45°) and updated the plan's embedded generator so the documented script is correct.

## 2. Misses

- 🟡 [painful | evidence: final whole-branch review, 6c6a8a1] The plan-supplied temporary PNG generator normalized x and y independently (`x/width`, `y/height`); on the non-square 1200×630 canvas the white capsule was squashed to bbox 322×168 with ~28° effective rotation instead of 322×322 at −45°. Dimension/format checks (`file`, IHDR) passed, so only the final reviewer's bbox measurement caught the user-facing distortion; fixed by pixel-space geometry regeneration plus an independent bbox/centroid verification.
- 📌 [nit | evidence: 28e5f11] Next.js 16 normalizes root canonical/`og:url` to origin form `https://aine.fyi` (no trailing slash) even though `metadataBase.toString()` is `https://aine.fyi/`; the plan initially expected the trailing slash, so Task 2 paused for a controller ruling and docs/tests were aligned to the framework behavior.
- 📌 [nit | evidence: Task 2 review, 6c6a8a1] The first E2E spec used `.first()` head-tag locators (duplicate emission could pass) and read PNG offsets without validating the signature/`IHDR` chunk; both were folded into the final-review fix wave.
- 📌 [nit | evidence: `openspec instructions apply --json`] `openspec/config.yaml` has no `operations.apply.guidance`, so apply returned no `operationGuidance` (no Review risk/checklist entries for the PR body); the controller carried project rules from `config.context` only.

## 3. Plan deviations

| Plan task       | What changed                                                                                                                                         | Why                                                                                                                                                    |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Task 1 / Task 2 | Canonical and `og:url` expectations changed from `https://aine.fyi/` to origin `https://aine.fyi` in plan, design, delta spec, and E2E (`28e5f11`)   | Next.js 16 resolves root metadata URLs to origin without trailing slash unless `trailingSlash: true`; framework behavior accepted by controller ruling |
| Task 2          | E2E gained PNG signature/`IHDR` validation, `og:image:alt`/`og:image:type`/`og:locale` assertions, and `toHaveCount(1)` singleton checks (`6c6a8a1`) | Final whole-branch review recommendations folded into one fix wave                                                                                     |
| Task 1 asset    | `public/og-image.png` regenerated with pixel-space generator; embedded script in plan.md corrected (`6c6a8a1`)                                       | Fix Important final-review finding of distorted OG capsule geometry                                                                                    |
| Task 3          | Push + PR done via `finishing-a-development-branch` after verify + retrospective using `gh pr create` (base `main`, head `t3/issue-69`)              | Workflow order required by takt schema; batch stack base fixed by manifest                                                                             |

## 4. Skill / workflow compliance

| Skill                                            | Used                                                                             |
| ------------------------------------------------ | -------------------------------------------------------------------------------- |
| superpowers:brainstorming                        | ✓ (planning phase — brainstorm/design/proposal/specs artifacts)                  |
| superpowers:writing-plans                        | ✓ (planning phase — plan.md)                                                     |
| superpowers:using-git-worktrees                  | ✓ (existing linked worktree on stacked branch `t3/issue-69`)                     |
| superpowers:subagent-driven-development          | ✓ (fresh implementer + task reviewer per task, final whole-branch review)        |
| (transitive) superpowers:test-driven-development | ✓ (RED→GREEN metadata unit test: `metadataBase` undefined before implementation) |
| (transitive) superpowers:requesting-code-review  | ✓ (per-task review packages + final whole-branch review + scoped re-review)      |
| openspec-verify-change                           | ✓ (this change's verify.md)                                                      |
| superpowers:finishing-a-development-branch       | ✓ (next step)                                                                    |

### Deliberately Skipped Skills

(none — all skills used or scheduled)

## 5. Surprises

- Next.js 16 strips the trailing slash from root metadata URLs: `metadataBase.toString()` keeps `https://aine.fyi/` in the unit test while the rendered `<link rel="canonical">` and `og:url` use `https://aine.fyi` unless `trailingSlash: true`.
- `file`/IHDR dimension checks were sufficient to prove the PNG container but not the rendered image: the anisotropic coordinate bug only affected the non-square OG canvas, while the square 192/512 icons were correct and byte-stable.
- Next emitted the complete expected head set (including `og:image:alt`, `og:image:type`, `og:locale` `es_ES`, and relative manifest href) without extra configuration, and `/manifest.webmanifest` served with a JSON content type from `public/`.

## 6. Promote candidates → long-term learning

- 📥 queued → [`openspec/learnings.md#verify-generated-image-geometry`](../../learnings.md#verify-generated-image-geometry) 🔴 **When committing generated raster assets, verify rendered geometry/content (bbox, centering, rotation), not only file format and dimensions** → **Promote to AGENTS.md**

  > **Why**: The plan-supplied generator normalized x/y independently and squashed the 1200×630 OG capsule (bbox 322×168, ~28° instead of 322×322 at −45°); `file` and IHDR checks passed, and only the final review's bbox measurement caught the user-facing defect (`6c6a8a1`).
  > **How to apply**: Whenever a task generates or commits an image asset (PNG/ICO/SVG raster), run an independent pixel/geometry check (e.g., white-shape bbox and centroid) or inspect the rendered image before committing, especially for non-square canvases; record the verification in the report.

- 📥 queued → [`openspec/learnings.md#nextjs-root-metadata-url-normalization`](../../learnings.md#nextjs-root-metadata-url-normalization) 📌 **Expect Next.js 16 root metadata URLs (`canonical`, `og:url`) to render in origin form without a trailing slash** → **Promote to AGENTS.md**

  > **Why**: `metadataBase: new URL("https://aine.fyi")` plus `alternates.canonical: "/"` / `openGraph.url: "/"` emitted `https://aine.fyi` (not `https://aine.fyi/`), causing Task 2 to pause for a ruling and docs/test updates (`28e5f11`).
  > **How to apply**: When writing metadata specs or E2E assertions for the root route in this repo, assert the origin form `https://aine.fyi` (or set `trailingSlash: true` deliberately); keep unit `metadataBase`.toString() expectations aware of the trailing slash.

- 📥 queued → [`openspec/learnings.md#config-apply-guidance-for-review-risk`](../../learnings.md#config-apply-guidance-for-review-risk) 📌 **Add `operations.apply.guidance` (Review risk / Review checklist) to `openspec/config.yaml`** → **Promote to config**
  > **Why**: `openspec instructions apply --json` returned no `operationGuidance`, so controllers had to reconstruct PR review-risk/checklist guidance from `config.context` and the schema template on every change; this will recur across the remaining batch changes.
  > **How to apply**: When preparing the next change in this repo, add `operations.apply.guidance` entries under `openspec/config.yaml` (review risk tier rule and checklist entries) so apply instructions and PR bodies carry them automatically.
