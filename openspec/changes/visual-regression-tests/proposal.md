## Why

Playwright currently has no screenshot assertions or committed visual baselines, and the HTML-only reporter lets visual regressions merge unnoticed. Adding deterministic `toHaveScreenshot` checks with version-controlled baselines gives the existing `e2e` CI check the ability to fail on visual regressions while keeping the Vitest suite and its 80/80 coverage thresholds untouched.

## What Changes

- Add a dedicated `visual` Playwright project in `playwright.config.ts` with fixed viewport, serial execution, deterministic screenshot options, and a production-server mode for visual runs; existing `smoke` and `exhaustive` projects ignore visual tests.
- Add `e2e/visual/visual.spec.ts` covering stable home, empty-search, and mocked RED/AMBER/GREEN/YELLOW result states via `/api/cima*` route mocks.
- Store committed Playwright screenshot baselines in Git, including Linux baselines generated with the version-pinned Playwright Docker image matching CI `ubuntu-latest` and macOS baselines for local parity.
- Add npm scripts `test:e2e:visual` and `test:e2e:visual:update`, and document the local update command plus the Linux CI baseline regeneration command.
- Add a visual regression step to the existing `e2e` CI job so mismatches fail the existing required check without duplicating the full E2E suite.
- Update the `quality-pipeline` OpenSpec capability to cover the visual project, baselines, commands, and CI step.

## Capabilities

### New Capabilities

None — visual regression testing extends the existing quality pipeline.

### Modified Capabilities

- `quality-pipeline`: adds requirements for the visual regression Playwright project/screenshot tests, committed baselines, documented update scripts/commands, and CI visual assertion step; updates Playwright project configuration requirement for the third `visual` project.

## Impact

- **Config/tooling**: `playwright.config.ts`, `package.json` scripts.
- **Tests**: new `e2e/visual/visual.spec.ts`, committed `e2e/visual/visual.spec.ts-snapshots/` baselines (Linux + macOS).
- **CI**: `.github/workflows/ci.yml` `e2e` job gains a visual regression step; `check` and `openspec` jobs unchanged.
- **Docs**: `README.md` and/or `CONTRIBUTING.md` document visual test/update commands and platform-baseline handling.
- **OpenSpec**: delta spec for `quality-pipeline`.
- **No changes**: application source (`src/`), i18n messages, data files, Vitest config/tests, dependencies (`@playwright/test` already installed).
