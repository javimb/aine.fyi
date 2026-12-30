## Context Sources

- GitHub issue [#45](https://github.com/javimb/aine.fyi/issues/45): "Add automated accessibility checks to CI" (scope, acceptance criteria, notes, constraints, open questions).
- Existing UI components and ARIA attributes: `src/components/search-bar.tsx`, `scanner-overlay.tsx`, `result-card.tsx`, `result-list.tsx`, `empty-results.tsx`, `disclaimer.tsx`, `compound-pill.tsx`, `src/app/layout.tsx`.
- Existing color tokens: `src/app/globals.css` (`--status-*`, `--callout*`, `--muted-foreground`).
- Existing Playwright setup: `playwright.config.ts`, `e2e/smoke.spec.ts`, `e2e/exhaustive/search.spec.ts`, `e2e/visual/visual.spec.ts`.
- Existing CI pipeline: `.github/workflows/ci.yml` (`check`, `e2e`, `openspec` jobs).
- Existing OpenSpec capabilities: `openspec/specs/quality-pipeline/spec.md`, `ui-system/spec.md`, `barcode-scanner/spec.md`.
- Reconnaissance probe on the running production build with `@axe-core/playwright@4.14.1` (axe-core 4.14.1) using tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` against home, all four result statuses, empty state, and the scanner overlay (fake camera and denied permission).
- Batch instruction: process autonomously, resolve open questions without asking, record decisions in the batch ledger.

## Design Summary

Add a dedicated `a11y` Playwright project (`e2e/a11y/`) powered by `@axe-core/playwright` (axe-core) with WCAG 2.1 Level A/AA gating tags (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`). Tests audit the rendered home page, results across all four statuses (RED, AMBER, GREEN, YELLOW), the empty-results state, and the scanner overlay in both active-scanning (fake camera) and permission-denied states, reusing existing `/api/cima*` route mocks and no live API/camera. The project runs serially in the existing `e2e` CI job after visual regression tests, so violations fail the required CI check.

Failure policy: any unwaived violation at the gating WCAG 2.1 A/AA level fails the accessibility test and blocks merge. Explicit waivers live in `e2e/a11y/waivers.ts` as `{ rule, target, reason }` entries and can only suppress a matching rule ID + violating node selector; the initial waiver list is empty. Violation failures report rule ID, impact, target selectors, and failure summaries.

Reconnaissance found real pre-existing violations of the existing ui-system AA contrast requirement: disclaimer callout (`--callout`) at 3.04:1, AMBER (`--status-amber`) at 3.04:1, GREEN (`--status-green`) at 4.04:1, YELLOW (`--status-yellow`) at 1.72:1, neutral pill/muted text (`--muted-foreground`) at 4.31:1, plus the scanner permission-denied ghost dismiss button (dark text on black, 1.06:1). The change fixes these by darkening the affected tokens in `:root` (callout/amber `oklch(0.52 0.14 75)`, green `oklch(0.50 0.15 150)`, yellow `oklch(0.52 0.13 90)`, muted-foreground `oklch(0.50 0.01 255)`) and giving the overlay dismiss button white text, then regenerating the committed visual-regression baselines (macOS local + Linux in the pinned Playwright Docker image) because status/callout/muted colors are visible in the snapshots. A temporary CSS-variable probe confirmed these values produce zero WCAG 2.1 A/AA violations across all audited states except the fixed overlay button. The `ui-system` and `barcode-scanner` specs are updated to record the compliant values/behavior.

## Alternatives Considered

### Option A: `@axe-core/playwright` in a dedicated `a11y` Playwright project inside the existing `e2e` CI job (chosen)

- **Approach**: Add `@axe-core/playwright` as a devDependency; add `a11y` project in `playwright.config.ts` (`testDir: "./e2e/a11y"`, serial, Desktop Chrome, fake-camera launch args); add `e2e/a11y/a11y.spec.ts` auditing home, all result statuses, empty state, and scanner overlay (scanning + permission denied) with WCAG 2.1 A/AA tags; add waiver filter/config and `e2e/a11y/waivers.spec.ts`; run `npx playwright test --project=a11y` in `e2e` job after visual; add `npm run test:e2e:a11y` and README docs; fix pre-existing contrast violations so initial waivers stay empty.
- **Pros**: Standard, actively maintained axe rule engine; runs in the existing Playwright/browser/CI setup with no new CI job, server, or hosted service; can audit interactive states via route mocks and fake/denied camera; failures land on the already-required `e2e` check; no new runtime dependency for the app; fits existing project split and local workflow.
- **Cons**: One new devDependency transitively pulling `axe-core`; requires regenerating visual baselines because fixing contrast tokens changes rendered colors; axe does not cover every WCAG criterion (e.g. keyboard focus order), so it complements rather than replaces manual ARIA/E2E checks.
- **Why not chosen**: N/A (chosen).

### Option B: Lighthouse CI accessibility audit as a new workflow job

- **Approach**: Add Lighthouse CI (`@lhci/cli`) as a separate CI job or step auditing rendered URLs with the accessibility category.
- **Pros**: Also reports performance/SEO metrics; no Playwright code.
- **Cons**: Heavier dependency and config surface; Lighthouse audits a single loaded URL and is awkward for mocked result statuses, empty route states, and the scanner overlay; contrast/ARIA details are less granular than axe's node-level violations; introduces a fourth CI job rather than reusing the required `e2e` gate.
- **Why not chosen**: The issue explicitly needs checks against results, empty state, and scanner overlay — interactive/mocked states Playwright+axe handles directly.

### Option C: Static ESLint accessibility rules (`eslint-plugin-jsx-a11y`) only

- **Approach**: Enable `eslint-plugin-jsx-a11y` rules in `eslint.config.mjs` and run them in the existing `check` job.
- **Pros**: Very fast; no browser; catches static JSX issues (labels, roles) at lint time.
- **Cons**: Cannot measure rendered color contrast (all current violations), cannot audit dynamically rendered results/empty/scanner states, cannot define WCAG tag levels or waive per rendered node; does not satisfy rendered-state audit acceptance criteria.
- **Why not chosen**: Static lint misses the actual rendered WCAG violations found in the probe and cannot cover the requested states.

### Option D: CLI scanner (`axe` CLI or `pa11y-ci`) against a running server

- **Approach**: Start the app and run a CLI audit against static URLs.
- **Pros**: Minimal Playwright integration.
- **Cons**: Difficult to mock `/api/cima*` and drive the scanner overlay to scanning/permission-denied states; duplicates server/browser management already provided by Playwright `webServer`; less type-safe test assertions.
- **Why not chosen**: Dedicated Playwright project already provides server lifecycle, route mocks, device/camera emulation, and CI artifact capture.

## Agreed Approach

Use **Option A**: a dedicated `a11y` Playwright project using `@axe-core/playwright` with WCAG 2.1 A/AA tags, run in the existing `e2e` CI job after visual regression tests. Fix the pre-existing contrast violations (tokens + scanner dismiss button) and update visual baselines so the initial waiver list is empty, while shipping an explicit waiver registry (`e2e/a11y/waivers.ts`) with rule+selector+reason matching for future accepted violations. Document the WCAG 2.1 A/AA target, failure policy, states, and local command in README, and provide `npm run test:e2e:a11y`.

## Key Decisions

- **Tooling**: `@axe-core/playwright` (axe-core) as a devDependency — integrates with Playwright, no hosted service, node-level rules and tags.
- **Gating level**: WCAG 2.1 Level A and AA (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`); the app is a public health-information tool and the existing ui-system spec already requires AA contrast.
- **CI placement**: New step in the existing `e2e` job after visual tests; no new CI job or branch-protection change; violation fails the required `e2e` check.
- **States audited**: Home, results with all four statuses (RED/AMBER/GREEN/YELLOW), empty-results state, scanner overlay while scanning (fake camera), scanner overlay permission-denied (mock `getUserMedia` rejection).
- **Failure policy**: Unwaived violation at the gating tags fails the audit test. Waivers are explicit entries `{ rule, target, reason }` in `e2e/a11y/waivers.ts` matching axe rule ID + exact target selector; initial list empty.
- **Pre-existing violations**: Fix contrast tokens rather than waive — callout/amber `oklch(0.52 0.14 75)`, green `oklch(0.50 0.15 150)`, yellow `oklch(0.52 0.13 90)`, muted-foreground `oklch(0.50 0.01 255)`; scanner overlay permission-denied dismiss button text white. Update `ui-system`/`barcode-scanner` specs accordingly.
- **Visual baselines**: Regenerate macOS baselines locally and Linux baselines in the pinned Playwright Docker image after token changes; existing visual regression tests signal the change first (RED then update).
- **No app logic/ARIA changes**: Manual ARIA attributes, roles, focus/Escape handling, and search/scanner behavior remain intact; only CSS token values and one button text-color class change.
- **Unit coverage**: Vitest configuration/coverage thresholds untouched (80/80); no `src` behavior logic changes.
- **Autonomous resolutions**: Issue #45 open questions resolved: tooling `@axe-core/playwright`; gating level WCAG 2.1 A/AA. Batch mode means no separate user approval; recorded in the ledger.

## Open Questions

None blocking. Resolved during brainstorming:

- Preferred tooling: `@axe-core/playwright` in a dedicated Playwright `a11y` project.
- Gating level: WCAG 2.1 Level A and AA.
- Existing violations: fixed (tokens + overlay button) with visual baseline regeneration rather than waived; waiver mechanism still provided.
