# Learnings

> Central inbox for retrospective promote candidates. Status lives here, not in the retrospective.
> Resolved entries stay in this file as history. Triage pending entries on demand with `/sdd:learnings`.

## Pending

<a id="playwright-snapshots-update-all"></a>

### playwright-snapshots-update-all — After subtle CSS token changes, regenerate Playwright visual baselines with `--update-snapshots=all` and verify changed files in `git status`

- **Status**: pending
- **Severity**: 🟡
- **Destination**: AGENTS.md
- **Origins**: [automated-a11y-checks](changes/archive/2026-12-30-automated-a11y-checks/retrospective.md) (commit `49d1e13`, PR [#48](https://github.com/javimb/aine.fyi/pull/48))
- **Occurrences**: 1

> **Why**: Playwright 1.66's `maxDiffPixelRatio: 0.01` + pixelmatch colour threshold let the token color changes pass the visual gate (~2.2–2.5% raw pixel diffs masked), and plain `--update-snapshots` did not rewrite the stale baselines; only `--update-snapshots=all` worked, while `README.md`/`test:e2e:visual:update` still document plain `--update-snapshots`.
> **How to apply**: Whenever a change alters rendered colors/styles covered by `e2e/visual` snapshots and the visual tests still pass without failing, run the update with `--update-snapshots=all` (macOS and pinned Linux Docker image) and confirm both `*-darwin.png` and `*-linux.png` changed in `git status` before committing.

## Resolved
