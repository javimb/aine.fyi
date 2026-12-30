## Context Sources

- GitHub issue [#43](https://github.com/javimb/aine.fyi/issues/43): "Add visual regression tests with Playwright screenshot baselines" (scope, acceptance criteria, notes, open questions).
- Existing Playwright setup: `playwright.config.ts`, `e2e/smoke.spec.ts`, `e2e/exhaustive/search.spec.ts`.
- Existing CI pipeline: `.github/workflows/ci.yml` (`check`, `e2e`, `openspec` jobs).
- Existing OpenSpec capability: `openspec/specs/quality-pipeline/spec.md`.
- Existing project scripts and toolchain: `package.json`, `.nvmrc`, `vitest.config.ts`.
- User instruction: take workflow decisions on the user's behalf and present them with the PR link; decline all retrospective promote candidates.

## Design Summary

Add a dedicated `visual` Playwright project that runs screenshot assertions (`toHaveScreenshot`) against deterministic, route-mocked home, search, and result states. Baselines live in Git under Playwright's snapshot directory, with per-platform filenames. CI runs the visual project in the existing `e2e` job after smoke/exhaustive, so screenshot mismatches fail the required `e2e` check. The official Playwright Docker image pinned to the Playwright version is used to generate Linux baselines matching `ubuntu-latest`; local developers update their platform's baselines with an npm script. Existing Vitest configuration, tests, and 80/80 coverage thresholds are untouched.

## Alternatives Considered

### Option A: Separate `visual` Playwright project (chosen)

- **Approach**: Add a `visual` project in `playwright.config.ts` with its own test directory (`e2e/visual`), serial execution, fixed viewport, deterministic screenshot options, and a production-build web server. Existing `smoke` and `exhaustive` projects ignore the visual directory. Add npm scripts and a CI step in the existing `e2e` job.
- **Pros**: Visual assertions run only when requested (`npm run test:e2e:visual`) and in CI; no duplication of the existing E2E suite; existing smoke/exhaustive timing and behavior stay unchanged; clear ownership for baseline settings.
- **Cons**: One more Playwright project and script entry; platform-specific baselines need a documented update path.
- **Why not chosen**: N/A (chosen).

### Option B: Add screenshot assertions inside the `exhaustive` project

- **Approach**: Place screenshot tests in `e2e/exhaustive` and run them as part of `npm run test:e2e:exhaustive`.
- **Pros**: No new project or CI step.
- **Cons**: Visual assertions become coupled to the exhaustive suite; fixed viewport/serial settings and snapshot options would leak into functional exhaustive tests; updating baselines is less explicit; slower exhaustive feedback loop.
- **Why not chosen**: The issue explicitly asks not to duplicate the full E2E suite and to keep visual assertions isolated; a dedicated project gives deterministic rendering settings without changing existing tests.

### Option C: External visual regression service (Percy/Chromatic) or image-diff library

- **Approach**: Integrate a hosted visual testing service or add a separate image-diff tool.
- **Pros**: Hosted baselines and cross-browser dashboards.
- **Cons**: Adds an external dependency/service/account, new configuration surface, and possibly secrets; Playwright already provides `toHaveScreenshot` and baseline management natively.
- **Why not chosen**: Overkill for a small static Next.js app; violates minimal-dependency preference and acceptance criteria focus on Git-stored Playwright baselines.

## Agreed Approach

Use **Option A**: a dedicated `visual` Playwright project with Playwright's built-in screenshot assertions and Git-committed baselines. The project uses fixed viewport (`1280x720`), single worker, production server, disabled animations/caret, and a small pixel tolerance. Tests cover stable home, empty-search, and all four result-status states using existing `/api/cima*` route-mock patterns. CI runs the visual project in the existing `e2e` job so mismatch failures block the existing required check. Linux baselines are generated with the version-pinned official Playwright Docker image matching `ubuntu-latest`; macOS baselines are committed for local developer parity, and `npm run test:e2e:visual:update` updates the local platform's baselines.

## Key Decisions

- **Project placement**: New `visual` project, not inside `exhaustive`; existing projects ignore `e2e/visual/**`.
- **Deterministic states**: Home page, empty search, and mocked RED/AMBER/GREEN/YELLOW result states via `page.route("/api/cima*", ...)`; no live CIMA calls or dynamic data.
- **Baseline storage**: Playwright's default snapshot folder under `e2e/visual/` committed to Git; platform suffix (`-linux`, `-darwin`) retained per Playwright convention.
- **Platform differences**: CI runs on Linux (`ubuntu-latest`), so it compares against committed `-linux` baselines generated in `mcr.microsoft.com/playwright:v1.66.1-noble` (matching `@playwright/test` `1.66.1`). Local updates use the local platform's Playwright browser.
- **Update command**: `npm run test:e2e:visual:update` (plus a documented Docker command for regenerating Linux CI baselines).
- **CI integration**: Add visual test step to the existing `e2e` job after `test:e2e:exhaustive`; no new required workflow job.
- **Coverage impact**: No application/source code changes; `vitest.config.ts` already excludes `e2e/**`, and coverage thresholds stay at 80/80.
- **Decisions made autonomously**: Per explicit user instruction, open questions in issue #43 (project placement, CI platform handling) were resolved in this brainstorm without separate approval.

## Open Questions

None blocking. Resolved during brainstorming:

- Visual tests live in a separate Playwright project (`visual`).
- CI platform-specific rendering differences are handled by platform-suffixed baselines with `-linux` baselines generated in the pinned Playwright Docker image matching `ubuntu-latest`.
