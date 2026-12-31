## Why

The repo configures Prettier and formats staged files through lint-staged, but CI does not verify formatting, so a PR that skips the local hook can merge with formatting drift and no signal. Adding a non-mutating `format:check` script to the CI `check` job, ignoring generated artifacts, and fixing the 10 existing drift files enforces consistent formatting at the merge gate without reformatting generated output.

## What Changes

- Add `"format:check": "prettier --check ."` to `package.json`.
- Add a `Format check` step (`npm run format:check`) to the CI `check` job in `.github/workflows/ci.yml`; leave `e2e` and `openspec` jobs unchanged.
- Extend `.prettierignore` with generated/artifact paths (`data/aine-classification.ts`, `coverage`, `playwright-report`, `test-results`).
- Format the 10 existing drifting files in a separate `style:` commit before the CI feature commit.
- Update `quality-pipeline` Check job and `project-setup` Prettier configuration requirements via MODIFIED delta requirements (preserving scenario names and keeping paragraph text <500 chars).

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `quality-pipeline`: modifies the `Check job (merge gate)` requirement to include `npm run format:check` and adds a scenario that formatting drift fails the check job and blocks PR merge.
- `project-setup`: modifies the `Prettier configuration` requirement to document `format:check`, `.prettierignore` generated/artifact paths, and scenarios for clean pass, drift detection, and ignored artifacts.

## Impact

- Affected files: `package.json`, `.github/workflows/ci.yml`, `.prettierignore`, 10 existing formatting-drift files (archived change docs, `openspec/config.yaml`, `openspec/schemas/takt/schema.yaml`), `openspec/specs/quality-pipeline/spec.md` and `openspec/specs/project-setup/spec.md` (after archive), and change artifacts.
- No dependencies, source behavior, tests, i18n, Playwright config, visual baselines, or CI job structure changes; existing CI jobs and outcomes unaffected apart from the fast format-check step in `check`.
