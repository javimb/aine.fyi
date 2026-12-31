# Learnings

> Central inbox for retrospective promote candidates. Status lives here, not in the retrospective.
> Resolved entries stay in this file as history. Triage pending entries on demand with `/sdd:learnings`.

## Pending

<a id="verify-generated-image-geometry"></a>

### verify-generated-image-geometry — When committing generated raster assets, verify rendered geometry/content (bbox, centering, rotation), not only file format and dimensions

- **Status**: pending
- **Severity**: 🔴
- **Destination**: AGENTS.md
- **Origins**: [add-metadata-and-web-manifest](changes/archive/2026-12-31-add-metadata-and-web-manifest/retrospective.md) (commit `625ed0d`, PR pending)
- **Occurrences**: 1

> **Why**: The plan-supplied generator normalized x/y independently and squashed the 1200×630 OG capsule (bbox 322×168, ~28° instead of 322×322 at −45°); `file` and IHDR checks passed, and only the final review's bbox measurement caught the user-facing defect (`6c6a8a1`).
> **How to apply**: Whenever a task generates or commits an image asset (PNG/ICO/SVG raster), run an independent pixel/geometry check (e.g., white-shape bbox and centroid) or inspect the rendered image before committing, especially for non-square canvases; record the verification in the report.

<a id="nextjs-root-metadata-url-normalization"></a>

### nextjs-root-metadata-url-normalization — Expect Next.js 16 root metadata URLs (`canonical`, `og:url`) to render in origin form without a trailing slash

- **Status**: pending
- **Severity**: 📌
- **Destination**: AGENTS.md
- **Origins**: [add-metadata-and-web-manifest](changes/archive/2026-12-31-add-metadata-and-web-manifest/retrospective.md) (commit `625ed0d`, PR pending)
- **Occurrences**: 1

> **Why**: `metadataBase: new URL("https://aine.fyi")` plus `alternates.canonical: "/"` / `openGraph.url: "/"` emitted `https://aine.fyi` (not `https://aine.fyi/`), causing Task 2 to pause for a ruling and docs/test updates (`28e5f11`).
> **How to apply**: When writing metadata specs or E2E assertions for the root route in this repo, assert the origin form `https://aine.fyi` (or set `trailingSlash: true` deliberately); keep unit `metadataBase`.toString() expectations aware of the trailing slash.

<a id="config-apply-guidance-for-review-risk"></a>

### config-apply-guidance-for-review-risk — Add `operations.apply.guidance` (Review risk / Review checklist) to `openspec/config.yaml`

- **Status**: pending
- **Severity**: 📌
- **Destination**: config
- **Origins**: [add-metadata-and-web-manifest](changes/archive/2026-12-31-add-metadata-and-web-manifest/retrospective.md) (commit `625ed0d`, PR pending)
- **Occurrences**: 1

> **Why**: `openspec instructions apply --json` returned no `operationGuidance`, so controllers had to reconstruct PR review-risk/checklist guidance from `config.context` and the schema template on every change; this will recur across the remaining batch changes.
> **How to apply**: When preparing the next change in this repo, add `operations.apply.guidance` entries under `openspec/config.yaml` (review risk tier rule and checklist entries) so apply instructions and PR bodies carry them automatically.

<a id="modify-conflicting-requirements-in-delta-specs"></a>

### modify-conflicting-requirements-in-delta-specs — Before adding an ADDED delta requirement, check the main spec for existing requirements that assert the old behavior; use MODIFIED Requirements for each conflicting requirement

- **Status**: pending
- **Severity**: 🟡
- **Destination**: AGENTS.md
- **Origins**: [clarify-playwright-ci-workers](changes/archive/2026-12-31-clarify-playwright-ci-workers/retrospective.md) (commit `9864985`, PR pending)
- **Occurrences**: 1

> **Why**: The initial ADDED delta requirement for explicit CI exhaustive workers coexisted with two unqualified main-spec requirements asserting parallel exhaustive workers (`quality-pipeline` lines 214-226 and 377-389); archiving would have created contradictory normative claims, and only the final whole-branch review caught it (`c3e33f4`).
> **How to apply**: When authoring `openspec/changes/<name>/specs/*/spec.md`, search the target `openspec/specs/<capability>/spec.md` for requirements/scenarios covering the same behavior. If new behavior narrows or contradicts an existing requirement, use `## MODIFIED Requirements` and restate each conflicting requirement with its existing scenarios and updated text (keep paragraphs <500 chars and run `openspec validate <change> --strict --json`).

<a id="preserve-scenario-names-in-modified-requirements"></a>

### preserve-scenario-names-in-modified-requirements — When modifying an existing requirement in a delta spec, preserve all existing scenario names (update their THEN text instead of renaming)

- **Status**: pending
- **Severity**: 📌
- **Destination**: AGENTS.md
- **Origins**: [clarify-playwright-ci-workers](changes/archive/2026-12-31-clarify-playwright-ci-workers/retrospective.md) (commit `9864985`, PR pending)
- **Occurrences**: 1

> **Why**: Renaming `Exhaustive project runs in parallel` to `Exhaustive project runs in parallel locally and serially in CI` in a MODIFIED delta failed `openspec validate --strict` because archive refuses to drop existing scenario names (`fix-report.md`, `c3e33f4`).
> **How to apply**: When writing `## MODIFIED Requirements` that restates an existing requirement, copy every existing `#### Scenario:` heading verbatim and update only its WHEN/THEN lines; add new scenario names for new behavior instead of renaming old ones.

<a id="prettier-check-scans-nested-gitignored-sdd-scratch"></a>

### prettier-check-scans-nested-gitignored-sdd-scratch — Local `prettier --check .` scans nested-gitignored `.superpowers/sdd/plan/*.md` scratch files; format scratch in place (uncommitted) rather than widening `.prettierignore`

- **Status**: pending
- **Severity**: 📌
- **Destination**: AGENTS.md
- **Origins**: [enforce-prettier-formatting-in-ci](changes/archive/2026-12-31-enforce-prettier-formatting-in-ci/retrospective.md) (commit `2114f74`, PR pending)
- **Occurrences**: 1

> **Why**: Prettier does not honor `.superpowers/sdd/.gitignore`, so local `npm run format:check` warned on 3 untracked scratch files during Task 1 and the implementer had to format them in place (`task-1-report.md`); the committed tree and CI were unaffected, and adding `.superpowers` to `.prettierignore` was out of scope for issue #67.
> **How to apply**: When running `npm run format:check` / `npx prettier --check .` locally inside an SDD workspace, if Prettier only flags `.superpowers/sdd/plan/*.md` scratch files, format those untracked files in place (`npx prettier --write .superpowers/sdd/plan/*.md`) and never commit them or add `.superpowers` to repo `.prettierignore` unless the task explicitly changes formatting ignore policy.

<a id="verify-lockfile-dev-flag-reachability-on-dependency-move"></a>

### verify-lockfile-dev-flag-reachability-on-dependency-move — When moving a package between `dependencies` and `devDependencies`, expect hundreds of lockfile `"dev"` flag recalcs; verify no runtime-reachable package is demoted and no versions/integrities churn

- **Status**: pending
- **Severity**: 📌
- **Destination**: AGENTS.md
- **Origins**: [move-shadcn-to-dev-dependencies](changes/archive/2026-12-31-move-shadcn-to-dev-dependencies/retrospective.md) (commit `236cf70`, PR pending)
- **Occurrences**: 1

> **Why**: Moving `shadcn` to `devDependencies` produced a 346-line `package-lock.json` diff (343 `"dev": true` flags plus one `devOptional` → `dev` on `typescript`) with no version/integrity/package-set changes; the task report even miscounted 344 vs 343 flags, and reviewers had to analyze the diff programmatically and check production reachability to confirm lockfile scope (`task-1-report.md`, review package `28df242..35fe2b6`).
> **How to apply**: When moving a package between dependency sections, regenerate with the pinned toolchain (`mise exec node@22 -- npm install`) and verify the lockfile diff programmatically: root dependency-map moves, only `"dev"`/`"devOptional"` flag changes on the package's subtree, zero added/removed packages, zero version/resolved/integrity changes, and no package reachable from production `dependencies` newly marked dev-only; then run `npm ci` and `npm run build`.

<a id="condense-long-conflicting-requirement-without-dropping-rules"></a>

### condense-long-conflicting-requirement-without-dropping-rules — When a >500-char existing requirement directly contradicts new behavior, MODIFY it retaining every normative rule and scenario name, trimming only rationale to fit strict validation

- **Status**: pending
- **Severity**: 📌
- **Destination**: AGENTS.md
- **Origins**: [remove-ignore-build-errors](changes/archive/2026-12-31-remove-ignore-build-errors/retrospective.md) (commit `fa365a6`, PR pending)
- **Occurrences**: 1

> **Why**: `project-setup` `Vercel deployment configuration` was 732 chars and explicitly required `typescript.ignoreBuildErrors: true`; an ADDED requirement would have left contradictory normative claims, while condensing under MODIFIED risked dropping rules (a prior learning). The delta removed the skip-TypeScript rule, kept all other normative rules and all five scenario names, and fit 494 chars with strict validation clean (`7c86493`, final review).
> **How to apply**: When a conflicting existing requirement already exceeds 500 chars, use `## MODIFIED Requirements` with the same header; copy every existing scenario name verbatim; retain every distinct SHALL/MUST rule (trim rationale/vendor notes only) to stay under 500 chars; add a scenario for the new behavior; run `openspec validate <change> --strict --json` and confirm `issues: []`.

## Resolved

<a id="playwright-snapshots-update-all"></a>

### playwright-snapshots-update-all — After subtle CSS token changes, regenerate Playwright visual baselines with `--update-snapshots=all` and verify changed files in `git status`

- **Status**: promoted
- **Severity**: 🟡
- **Destination**: AGENTS.md
- **Origins**: [automated-a11y-checks](changes/archive/2026-12-30-automated-a11y-checks/retrospective.md) (commit `49d1e13`, PR [#48](https://github.com/javimb/aine.fyi/pull/48))
- **Occurrences**: 1
- **Resolved**: 2026-12-31 — promoted to AGENTS.md (`AGENTS.md`, commit `chore(learnings): triage promote candidates`)

> **Why**: Playwright 1.66's `maxDiffPixelRatio: 0.01` + pixelmatch colour threshold let the token color changes pass the visual gate (~2.2–2.5% raw pixel diffs masked), and plain `--update-snapshots` did not rewrite the stale baselines; only `--update-snapshots=all` worked, while `README.md`/`test:e2e:visual:update` still document plain `--update-snapshots`.
> **How to apply**: Whenever a change alters rendered colors/styles covered by `e2e/visual` snapshots and the visual tests still pass without failing, run the update with `--update-snapshots=all` (macOS and pinned Linux Docker image) and confirm both `*-darwin.png` and `*-linux.png` changed in `git status` before committing.

<a id="delta-spec-requirement-length-strict"></a>

### delta-spec-requirement-length-strict — Keep delta-spec requirement paragraphs under 500 chars and run `openspec validate <change> --strict` before apply

- **Status**: promoted
- **Severity**: 📌
- **Destination**: AGENTS.md
- **Origins**: [e2e-scanner-and-not-found-coverage](changes/archive/2026-12-30-e2e-scanner-and-not-found-coverage/retrospective.md) (commit `e9e3d6e`, PR [#49](https://github.com/javimb/aine.fyi/pull/49))
- **Occurrences**: 1
- **Resolved**: 2026-12-31 — promoted to GH issue [javimb/takt#31](https://github.com/javimb/takt/issues/31)

> **Why**: Both new delta specs exceeded the validator's 500-char requirement-text limit and introduced new strict-validation WARNINGs, even though the plan expected only pre-existing notes; they had to be trimmed during the final fix wave (`e9e3d6e`).
> **How to apply**: When writing or editing `openspec/changes/<name>/specs/*/spec.md`, keep each `### Requirement:` paragraph concise (<500 chars) and put detail in scenarios; run `openspec validate <change> --strict --json` while authoring the specs artifact so new length warnings are caught before apply.

<a id="e2e-copy-assertions-from-i18n"></a>

### e2e-copy-assertions-from-i18n — Import E2E UI copy from `messages/es-ES.json` instead of hardcoding literals or prefixes

- **Status**: promoted
- **Severity**: 📌
- **Destination**: AGENTS.md
- **Origins**: [e2e-scanner-and-not-found-coverage](changes/archive/2026-12-30-e2e-scanner-and-not-found-coverage/retrospective.md) (commit `9411798`, PR [#49](https://github.com/javimb/aine.fyi/pull/49))
- **Occurrences**: 1
- **Resolved**: 2026-12-31 — promoted to AGENTS.md (`AGENTS.md`, commit `chore(learnings): triage promote candidates`)

> **Why**: The plan's assumed empty-results copy differed from the real i18n string, so the test settled for a prefix assertion that would pass even if the rest of the message changed; the final review recommended importing `messages/es-ES.json` for text constants (existing specs share the drift).
> **How to apply**: When adding Playwright assertions against user-visible Spanish copy (empty states, alerts, button labels), import the constant from `messages/es-ES.json` (or a small shared helper) rather than hardcoding a literal or prefix; keep role/label queries tied to the i18n key.

<a id="focus-trap-conditional-unmount-recovery"></a>

### focus-trap-conditional-unmount-recovery — When a modal/dialog conditionally unmounts a focused control, add a focus-recovery effect keyed on the state transitions and assert focus at each transition

- **Status**: declined
- **Severity**: 🟡
- **Destination**: AGENTS.md
- **Origins**: [e2e-scanner-and-not-found-coverage](changes/archive/2026-12-30-e2e-scanner-and-not-found-coverage/retrospective.md) (commit `a97f7ac`, PR [#49](https://github.com/javimb/aine.fyi/pull/49))
- **Occurrences**: 1
- **Resolved**: 2026-12-31 — declined

> **Why**: Clicking Retry cleared `error` synchronously and unmounted the focused alert button, dropping focus to `<body>` while the scanner dialog was still open; the Tab trap only recovered on the next keypress. Task 2's deferred "retry test doesn't assert focus after retry" hid this until the final whole-branch review caught it as Important (`a97f7ac`).
> **How to apply**: Whenever a dialog with a focus-trap spec has a button whose click conditionally unmounts the focused UI (alert → scanning, loading → success/error), run an effect keyed on the state changes that re-focuses the first focusable inside the dialog when `document.activeElement` is outside it, and assert focus stays inside the dialog after every such transition in both unit and E2E tests.

<a id="normalized-query-ui-state-assertions"></a>

### normalized-query-ui-state-assertions — When a submitted value is normalized (trimmed/canonicalized) for a request or URL, assert the normalized value in the visible form control too

- **Status**: declined
- **Severity**: 🟡
- **Destination**: AGENTS.md
- **Origins**: [persist-search-query-in-url](changes/archive/2026-12-31-persist-search-query-in-url/retrospective.md) (commit `af506be`, PR [#53](https://github.com/javimb/aine.fyi/pull/53))
- **Occurrences**: 1
- **Resolved**: 2026-12-31 — declined

> **Why**: Task 1 trimmed the query for `pushState` and the API call but never wrote it back into the input; tests only checked the URL/request and missed the spec requirement that the input shows the trimmed query. The final whole-branch review caught it (`af506be`).
> **How to apply**: When a spec or design says a user-submitted value is normalized before being persisted/sent, add an assertion on the visible control value (e.g., `expect(input.value).toBe("ibuprofeno")`) after submit, not only on the URL, state setters, or request payload.

<a id="preserve-existing-requirements-when-delta-length-warning"></a>

### preserve-existing-requirements-when-delta-length-warning — Don't condense an existing requirement to satisfy the 500-char delta warning; leave it untouched and add a separate ADDED requirement

- **Status**: promoted
- **Severity**: 🟡
- **Destination**: AGENTS.md
- **Origins**: [reduce-yellow-classifications-missing-atc](changes/archive/2026-12-31-reduce-yellow-classifications-missing-atc/retrospective.md) (commit `1b5a1bc`, PR [#55](https://github.com/javimb/aine.fyi/pull/55))
- **Occurrences**: 1
- **Resolved**: 2026-12-31 — promoted to GH issue [javimb/takt#37](https://github.com/javimb/takt/issues/37)

> **Why**: Final whole-branch review flagged that rewriting the existing long `ATC subgroup to family mapping` requirement under `MODIFIED Requirements` dropped tag-fallback rules, prefix regex, the expected-family table, and monitoring note; the delta had been condensed only to clear strict validation's 500-char warning (`1b5a1bc`).
> **How to apply**: When a change needs to update behavior covered by an existing requirement that already exceeds 500 chars, do not rewrite/condense it under `MODIFIED Requirements`; leave the existing requirement verbatim and add a focused `ADDED` requirement (with scenarios) for the new behavior, then run `openspec validate <change> --strict --json` to confirm no new warnings.

<a id="precedence-tests-need-distinct-outcomes"></a>

### precedence-tests-need-distinct-outcomes — When a spec says one source wins over another, test precedence with inputs whose outputs differ; also test invalid-preferred + valid-fallback as its own case

- **Status**: declined
- **Severity**: 🟡
- **Destination**: AGENTS.md
- **Origins**: [datamatrix-support](changes/datamatrix-support/retrospective.md) (commit `0ff8d07`, branch `t3/datamatrix-support`)
- **Occurrences**: 1
- **Resolved**: 2026-12-31 — declined

> **Why**: Task 1's "prefers and validates AI 712" fixture had AI 01 and AI 712 producing the same CN/EAN-13, and the invalid-712 test had no AI 01 present; preferring AI 01 or falling through on invalid 712 would still have passed. Final review caught both as Minors (`src/lib/parse-gs1.test.ts:56-71`).
> **How to apply**: Whenever a test covers a precedence/fallback rule (AI 712 over 01, cache over network, URL over default), give the preferred and fallback sources different observable outputs and assert the preferred result, plus a separate case where the preferred value is invalid and a valid fallback must still be rejected.

<a id="preserve-adjacent-test-assertions-on-replacement"></a>

### preserve-adjacent-test-assertions-on-replacement — When replacing an existing test, carry over its independent assertions on unchanged behavior

- **Status**: declined
- **Severity**: 📌
- **Destination**: AGENTS.md
- **Origins**: [datamatrix-support](changes/datamatrix-support/retrospective.md) (commit `0ff8d07`, branch `t3/datamatrix-support`)
- **Occurrences**: 1
- **Resolved**: 2026-12-31 — declined

> **Why**: Task 2 replaced the old `Html5Qrcode` constructor test with the new formats/ZXing assertion and dropped the only `fps: 10` assertion on `scanner.start` (`src/hooks/use-barcode-scanner.test.ts:418-432`); final review flagged it as a plan-mandated Minor.
> **How to apply**: Before replacing or renaming a test, list every assertion it made beyond the part being updated (e.g., adjacent calls like `scanner.start` config) and keep those assertions in the replacement or a sibling test.
