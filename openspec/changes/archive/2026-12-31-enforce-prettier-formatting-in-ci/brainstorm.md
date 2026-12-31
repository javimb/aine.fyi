## Context Sources

- GitHub issue [#67 — Enforce Prettier formatting in CI](https://github.com/javimb/aine.fyi/issues/67) (body, labels `enhancement`/`ready`): repo has `.prettierrc`, `.prettierignore`, `format` script (`prettier --write .`) and lint-staged hook, but CI does not check formatting; scope asks for `format:check` (`prettier --check .`), CI `check` job step, fixing any drift, and extending `.prettierignore` for generated artifacts.
- Current `package.json`: `"format": "prettier --write ."` only; no `format:check`.
- `.github/workflows/ci.yml`: `check` job runs build, lint, typecheck, and unit coverage; `e2e` and `openspec` are separate jobs.
- `.prettierignore`: currently `node_modules`, `.next`, `out`, `build`, `public`, `package-lock.json` (no trailing newline); missing generated `data/aine-classification.ts` and artifact dirs `coverage`, `playwright-report`, `test-results`.
- Running `npx prettier --check .` on the current tree reports formatting drift in 10 files: 8 archived change docs under `openspec/changes/archive/2026-08-09-barcode-scanner-improvements/`, plus `openspec/config.yaml` and `openspec/schemas/takt/schema.yaml`.
- Existing specs: `quality-pipeline` `Check job (merge gate)` lists build/lint/typecheck/coverage; `project-setup` `Prettier configuration` covers config file and `npm run format`.

## Design Summary

Add a non-mutating `"format:check": "prettier --check ."` script and run it as a step in the CI `check` job so unformatted files fail the merge gate. Extend `.prettierignore` with the generated data file (`data/aine-classification.ts`) and generated artifact directories (`coverage`, `playwright-report`, `test-results`) so formatter checks don't churn on generated output. Fix the 10 existing formatting violations in a separate `style:` commit before the CI feature commit so formatting-only churn is isolated and noted in the PR description. Update the `quality-pipeline` Check job requirement and the `project-setup` Prettier configuration requirement via MODIFIED delta requirements to document the format check and ignored paths.

## Alternatives Considered

### Option A: `format:check` script + CI check step + ignore generated paths + separate style commit (chosen)

- **Approach**: Add `"format:check": "prettier --check ."`, step `Format check` (`npm run format:check`) in `check` job, extend `.prettierignore`, fix 10 drift files in an isolated `style:` commit.
- **Pros**: Matches issue acceptance criteria exactly; CI fails on drift; no file mutation in CI; generated artifacts stay untouched; formatting churn isolated from feature diff.
- **Cons**: One extra step in `check` job (a few seconds locally).
- **Why chosen**: Directly satisfies issue scope and acceptance criteria with minimal change.

### Option B: Run `prettier --write` in CI

- **Approach**: Run `npm run format` in CI and check `git diff --exit-code`.
- **Pros**: Auto-fixes locally reusable command.
- **Cons**: Mutates files in CI, hides drift, and is explicitly rejected by issue guidance ("Generated artefacts are ignored rather than reformatted", CI fail signal).
- **Why not chosen**: CI should verify, not rewrite.

### Option C: Ignore all OpenSpec docs or only add script without fixing drift

- **Approach**: Add `openspec` to `.prettierignore` and only add `format:check`.
- **Pros**: Smaller diff.
- **Cons**: Existing drift files are legitimate formatted text artifacts; issue asks to fix formatting violations this surfaces and only ignore generated artifacts; ignoring OpenSpec docs would hide real Markdown/YAML drift.
- **Why not chosen**: Drift fixes are safe formatting-only edits; issue explicitly asks to fix violations and ignore only generated artifacts.

## Agreed Approach

Option A. Add `format:check`, wire it into the `check` job, extend `.prettierignore` with `data/aine-classification.ts`, `coverage`, `playwright-report`, `test-results`, and format the 10 drift files in a separate `style:` commit before the CI commit. No new unit test: config/CI-only behavior is verified by running `format:check` on clean/unformatted trees and inspecting CI workflow/spec deltas; config-pinning tests are prohibited by schema rules.

## Key Decisions

- `format:check` uses `prettier --check .` and does not write files.
- CI `check` job gains a `Format check` step running `npm run format:check`; `e2e` and `openspec` jobs unchanged.
- `.prettierignore` gains `data/aine-classification.ts`, `coverage`, `playwright-report`, `test-results`.
- 10 existing drift files formatted in separate `style:` commit; fix landed before CI gate so `format:check` passes at each commit boundary.
- MODIFIED delta requirements for `quality-pipeline` Check job and `project-setup` Prettier configuration, preserving existing scenario names.

## Open Questions

- None — resolved from issue, current scripts/config, and Prettier check output.
