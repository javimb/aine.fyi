# Learnings

> Central inbox for retrospective promote candidates. Status lives here, not in the retrospective.
> Resolved entries stay in this file as history. Triage pending entries on demand with `/sdd:learnings`.

## Pending

<a id="focus-trap-conditional-unmount-recovery"></a>

### focus-trap-conditional-unmount-recovery — When a modal/dialog conditionally unmounts a focused control, add a focus-recovery effect keyed on the state transitions and assert focus at each transition

- **Status**: pending
- **Severity**: 🟡
- **Destination**: AGENTS.md
- **Origins**: [e2e-scanner-and-not-found-coverage](changes/archive/2026-12-30-e2e-scanner-and-not-found-coverage/retrospective.md) (commit `a97f7ac`, PR [#49](https://github.com/javimb/aine.fyi/pull/49))
- **Occurrences**: 1

> **Why**: Clicking Retry cleared `error` synchronously and unmounted the focused alert button, dropping focus to `<body>` while the scanner dialog was still open; the Tab trap only recovered on the next keypress. Task 2's deferred "retry test doesn't assert focus after retry" hid this until the final whole-branch review caught it as Important (`a97f7ac`).
> **How to apply**: Whenever a dialog with a focus-trap spec has a button whose click conditionally unmounts the focused UI (alert → scanning, loading → success/error), run an effect keyed on the state changes that re-focuses the first focusable inside the dialog when `document.activeElement` is outside it, and assert focus stays inside the dialog after every such transition in both unit and E2E tests.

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
