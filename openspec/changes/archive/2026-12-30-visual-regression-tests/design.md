## Context

The project has Playwright E2E coverage split into `smoke` (serial fast gate) and `exhaustive` (parallel comprehensive) projects. Both assert text/ARIA behavior only; there are no screenshot assertions or visual baselines, so visual regressions can merge unnoticed. CI runs smoke then exhaustive in the `e2e` job on `ubuntu-latest`, plus `check` (build/lint/typecheck/Vitest with 80/80 coverage) and `openspec`. The app is Next.js 16 with next-intl, Tailwind v4, and shadcn/ui; the home page renders deterministic content from `messages/es-ES.json` and `data/aine-classification.ts`, and result states are mutable via `/api/cima*` route mocks.

Constraints from issue #43 and repo config: baselines must be in version control; CI must fail on mismatches; an update command must be documented; existing Vitest tests and 80/80 coverage thresholds must remain unaffected; avoid snapshotting dynamic data.

## Goals / Non-Goals

**Goals:**

- Add Playwright screenshot regression coverage for stable home, search, and result states.
- Store committed baselines in Git and make the update path explicit and documented.
- Make CI fail on visual mismatches without duplicating the E2E suite or adding a new required workflow job.
- Keep existing smoke/exhaustive tests, Vitest tests, and coverage thresholds unchanged.

**Non-Goals:**

- Hosted visual testing services, cross-browser screenshot matrices, or accessibility snapshots.
- Pixel-perfect screenshots of scanner overlays, live CIMA responses, or other dynamic/async UI.
- Changing application UI, i18n content, or production runtime behavior.
- Adding a new npm/Playwright dependency.

## Decisions

### Dedicated `visual` Playwright project

- Add a third project `{ name: "visual" }` in `playwright.config.ts` with `testDir: "./e2e/visual"`, `fullyParallel: false`, `workers: 1`, `timeout: 30000`, and `Desktop Chrome` with viewport `1280x720`, `deviceScaleFactor: 1`.
- Add `testIgnore: /visual\//` to `smoke` and `exhaustive` projects so `npm run test:e2e` / existing project commands do not run visual assertions accidentally; visual tests only run via `--project=visual`.
- Configure `expect.toHaveScreenshot` with `animations: "disabled"`, `caret: "hide"`, `scale: "css"`, and `maxDiffPixelRatio: 0.01` (allows negligible anti-aliasing noise while failing meaningful visual changes).
- Force production server for visual runs via an env flag (`PW_PROD_SERVER=1`): `webServer.command` uses `npm run start` when `CI` or `PW_PROD_SERVER` is set, else `npm run dev`; `reuseExistingServer` is disabled when production server is forced. This avoids Next.js dev indicators/dev-only rendering differing from CI.
  - Rationale: CI already builds before E2E; local visual scripts build first so screenshots match production rendering.

### Screenshot test states and determinism

- Add `e2e/visual/visual.spec.ts` with stable states:
  1. `home.png` — initial home page (`fullPage`).
  2. `empty-search.png` — mocked empty `/api/cima*` response, empty-results message visible.
  3. `result-red.png` — mocked RED result with matched AINE pills.
  4. `result-amber.png` — mocked AMBER result.
  5. `result-green.png` — mocked GREEN result.
  6. `result-yellow.png` — mocked YELLOW result.
- Reuse the same `/api/cima*` route mock payload shape as `e2e/exhaustive/search.spec.ts`; never hit the real CIMA API.
- Wait for `document.fonts.ready` and visible content before screenshotting; `toHaveScreenshot` options disable animations/caret. No dynamic timestamps/random data appear in the captured states (the data-source date is a fixed constant).
- Use full-page screenshots so layout changes in explainer/disclaimer/footer are caught alongside result cards.

### Baseline storage and platform handling

- Use Playwright's default snapshot path (`e2e/visual/visual.spec.ts-snapshots/`) and default platform suffix (`-linux`, `-darwin`). Commit both Linux and macOS baselines so CI and local mac development pass out of the box; other platforms can generate via update command.
- Linux baselines are generated in the official Playwright Docker image pinned to `mcr.microsoft.com/playwright:v1.66.1-noble`, matching `@playwright/test` version `1.66.1` and GitHub `ubuntu-latest` (Ubuntu 24.04 noble). The container uses an isolated `node_modules` volume and runs `npm ci && npm run build && npx playwright test --project=visual --update-snapshots`.
- Local baselines are updated with `npm run test:e2e:visual:update` on the developer's platform.

### Scripts and documentation

- Add npm scripts:
  - `test:e2e:visual`: build production, run visual project (`PW_PROD_SERVER=1 playwright test --project=visual`).
  - `test:e2e:visual:update`: build production, update local platform snapshots (`PW_PROD_SERVER=1 playwright test --project=visual --update-snapshots`).
- Document scripts and the Linux baseline Docker command in `README.md` (Available Scripts plus a concise visual regression note) and/or `CONTRIBUTING.md`; the documented update command is `npm run test:e2e:visual:update`.

### CI integration

- In `.github/workflows/ci.yml` `e2e` job, add a step after `E2E tests (smoke then exhaustive)`:
  - `Visual regression tests`: run `npx playwright test --project=visual` (CI env already selects production `npm run start`, build and browsers already installed). Using `npx playwright test --project=visual` avoids rebuilding in CI while still exercising the visual project; alternatively use the `test:e2e:visual` script if build duplication is acceptable.
- Because it stays inside the existing `e2e` job, a visual mismatch fails the existing required `e2e` status check; no branch-protection job changes needed.
- Do not change `check` job or Vitest config; `vitest.config.ts` already excludes `e2e/**`.

### OpenSpec capability update

- Modify `quality-pipeline` capability: add requirements/scenarios for the visual regression Playwright project, committed baselines, update scripts/docs, and CI visual step; update existing Playwright project configuration requirement to mention the third `visual` project alongside smoke/exhaustive (preserving smoke/exhaustive behavior).

## Risks / Trade-offs

- [Cross-platform font/rendering differences] → Commit platform-suffixed baselines; CI uses Linux baselines generated in the pinned Playwright Docker image matching `ubuntu-latest`; local dev uses local platform baseline/update command.
- [Local visual snapshots accidentally generated in dev mode] → Visual scripts build and force production server; `reuseExistingServer` disabled in production-server mode.
- [CI baseline drift when Playwright/OS updates] → Version-pin Docker image to `@playwright/test` version; document regeneration command; small `maxDiffPixelRatio` tolerance for anti-aliasing.
- [Flaky screenshots from loading fonts/animations/network] → Wait for `document.fonts.ready`, route-mock CIMA, disable animations/caret, use fixed viewport/deviceScaleFactor.
- [Existing E2E commands pick up visual tests] → `testIgnore: /visual\//` on smoke/exhaustive projects and project-specific `testDir`.
- [Vitest coverage impact] → No `src/` changes; E2E directory excluded; verify 80/80 coverage command before PR.

## Migration Plan

1. Add `visual` project config and `e2e/visual/visual.spec.ts`; generate Linux and macOS baselines; verify visual tests pass locally.
2. Add npm scripts and CI visual step; document update commands.
3. Update `quality-pipeline` spec delta; verify via `npm run test:coverage`, `npm run build`, `npm run lint`, `npx tsc --noEmit`, `npm run test:e2e:smoke`, `npm run test:e2e:exhaustive`, `npm run test:e2e:visual`, and `openspec validate --all --strict`.
4. Rollback: revert the change commit(s); no production code or data migration involved.

## Open Questions

None blocking; issue #43 open questions resolved in `brainstorm.md` (separate `visual` project; platform-suffixed baselines with pinned Linux Docker image).
