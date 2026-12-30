## Why

The UI has manual ARIA attributes but no automated accessibility audit in CI, and a production-build probe with axe-core found real WCAG 2.1 AA color-contrast failures in the callout/status/muted tokens and the scanner permission-denied button. Adding a Playwright axe-core audit gated at WCAG 2.1 A/AA makes PRs fail on accessibility regressions while keeping existing manual ARIA behavior and the 80/80 Vitest coverage thresholds intact.

## What Changes

- Add `@axe-core/playwright` devDependency and a dedicated serial `a11y` Playwright project (`e2e/a11y/`) using WCAG 2.1 A/AA rule tags (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`).
- Add accessibility audits for the home page, results across RED/AMBER/GREEN/YELLOW statuses, the empty-results state, and the scanner overlay in active-scanning (fake camera) and permission-denied states, using existing `/api/cima*` route mocks and media mocks.
- Add an explicit waiver registry (`e2e/a11y/waivers.ts`, initially empty) matching rule ID + exact target selector + reason, and a pure filter tested by `e2e/a11y/waivers.spec.ts`; unwaived violations fail with rule/impact/target/summary details.
- Fix pre-existing WCAG 2.1 AA contrast violations instead of waiving them: darken callout/amber/green/yellow/muted-foreground tokens in `src/app/globals.css`, make the scanner permission-denied dismiss button text white, and update the `ui-system`/`barcode-scanner` specs accordingly.
- Regenerate the committed macOS and Linux visual regression baselines to reflect the compliant colors.
- Add `npm run test:e2e:a11y`, run `npx playwright test --project=a11y` in the existing `e2e` CI job after visual tests (failing the required check blocks merge), and document target level, failure/waiver policy, and local invocation in `README.md`.
- Update the `quality-pipeline` spec for the a11y project/audit, waiver policy, CI step, script entry, and documentation.

## Capabilities

### New Capabilities

None — the accessibility audit extends the existing quality pipeline; contrast token fixes update the existing UI system and barcode scanner capabilities.

### Modified Capabilities

- `quality-pipeline`: adds requirements for the automated axe-core accessibility audit project/states, explicit waiver/failure policy, and local command/documentation; updates Playwright project configuration (fourth `a11y` project and ignores), the E2E CI job (accessibility step after visual), and package.json script entries.
- `ui-system`: updates status color token values to AA-compliant oklch values and adds requirements for callout/muted/overlay button contrast.
- `barcode-scanner`: updates camera permission handling to require legible (AA contrast) permission-denied action buttons on the dark overlay.

## Impact

- **Dependencies**: `@axe-core/playwright` devDependency (+ transitive `axe-core`); lockfile regenerated with pinned Node 22/npm 10; no production/runtime dependencies.
- **Config/tooling**: `playwright.config.ts` (new `a11y` project, ignore rules for smoke/exhaustive), `package.json` (`test:e2e:a11y` script), `.github/workflows/ci.yml` (`Accessibility audit` step in `e2e` job).
- **Tests**: new `e2e/a11y/a11y.spec.ts`, `e2e/a11y/waivers.ts`, `e2e/a11y/waivers.spec.ts`; updated committed snapshots under `e2e/visual/visual.spec.ts-snapshots/`.
- **UI styling**: `src/app/globals.css` token values, `src/components/scanner-overlay.tsx` dismiss button class; no ARIA/logic/behavior changes.
- **Docs**: `README.md` accessibility section and script row.
- **OpenSpec**: delta specs for `quality-pipeline`, `ui-system`, `barcode-scanner`.
- **Unchanged**: application logic/ARIA roles, i18n messages, data files, Vitest config/thresholds (80/80), existing smoke/exhaustive test assertions and CI order.
