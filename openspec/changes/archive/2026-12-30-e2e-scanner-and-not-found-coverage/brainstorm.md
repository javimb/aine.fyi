## Context Sources

- GitHub issue [#42](https://github.com/javimb/aine.fyi/issues/42): "Add E2E coverage for scanner and empty/404 states" (scope, acceptance criteria, notes/constraints, open question on simulating camera denial).
- Existing E2E suites: `e2e/smoke.spec.ts` (7 smoke tests), `e2e/exhaustive/search.spec.ts` (~15 tests), `e2e/visual/visual.spec.ts`, `e2e/a11y/a11y.spec.ts` (scanner open/permission-denied pattern with `addInitScript`).
- Playwright config: `playwright.config.ts` (projects `smoke`, `exhaustive`, `visual`, `a11y`; smoke/exhaustive `testIgnore: [/visual\//, /a11y\//]`; `webServer` prod when `CI`/`PW_PROD_SERVER`, dev otherwise; CI order smoke → exhaustive → visual → a11y).
- Scanner implementation: `src/components/scanner-overlay.tsx`, `src/components/barcode-scanner-button.tsx`, `src/hooks/use-barcode-scanner.ts`, `src/components/scanner-overlay.test.tsx`, `e2e/a11y/a11y.spec.ts`.
- Search and fallback implementation: `src/components/search-bar.tsx`, `src/components/empty-results.tsx`, `src/lib/query-detection.ts`, `src/app/api/cima/route.ts`, `src/components/search-bar.test.tsx`.
- Existing specs: `openspec/specs/barcode-scanner/spec.md` (focus trap required), `openspec/specs/quality-pipeline/spec.md`, `openspec/specs/search-form/spec.md`, `openspec/specs/query-detection/spec.md`.
- Batch instruction: process autonomously, resolve open questions without asking, record decisions in the batch ledger.

## Design Summary

Add two Playwright exhaustive specs using only route/media mocks and no app behavior beyond fixing existing spec drift:

1. **Scanner overlay focus management (spec drift fix)** — `barcode-scanner` already requires focus trapped in the dialog, but `scanner-overlay.tsx` only handles Escape. Implement minimal focus management: when the overlay opens, focus moves to the close button inside the dialog; Tab/Shift+Tab cycle through the dialog's focusable controls without leaving the overlay; when the overlay closes, focus returns to the previously focused element (the scanner button). Cover with TDD unit tests in `scanner-overlay.test.tsx` and verify in E2E.
2. **Scanner E2E (`e2e/exhaustive/scanner.spec.ts`)** — file-level `test.use` with fake-camera launch args + camera permission (mirroring the `a11y` project, without modifying `playwright.config.ts`) for the granted-camera path; `addInitScript` overriding `navigator.mediaDevices.getUserMedia` with a rejected promise for permission denial. Tests cover open, focused overlay, Tab/Shift+Tab trap, close button and Escape close with focus restored, and permission-denied alert/retry/dismiss.
3. **Empty results and 404/not-found E2E (`e2e/exhaustive/not-found.spec.ts`)** — route-mock `/api/cima*` for an empty `resultados` array, mock CN lookup HTTP 404 with name fallback returning results, mock CN 404 with empty name fallback, and navigate to an unknown route expecting HTTP 404 plus Next.js default not-found page. Recon confirmed the default not-found page renders status 404 with H1 "404" and H2 "This page could not be found." (the document title remains the layout title in dev, so assert status/headings instead of `page.title()`).

No `playwright.config.ts`, CI workflow, `package.json`, messages, or visual baseline changes. Existing smoke/exhaustive project split and CI order stay intact.

## Alternatives Considered

### Option A: Minimal focus management fix + new exhaustive specs with route/media mocks (chosen)

- **Approach**: Implement spec-conformant focus trap/initial focus/restore in `ScannerOverlay`; add `e2e/exhaustive/scanner.spec.ts` and `e2e/exhaustive/not-found.spec.ts`; update `barcode-scanner` and `quality-pipeline` delta specs.
- **Pros**: Satisfies "focused overlay" and keyboard/focus acceptance criteria while respecting the existing barcode-scanner focus-trap requirement; stays deterministic and offline via route/media mocks; no config/CI changes; fixes real accessibility drift surfaced by #45's note that axe does not test focus traps.
- **Cons**: One small `src` behavior change (focus management) is required despite the issue's "no new app behavior" guidance; this is fixing existing spec drift, not adding a new capability.
- **Why not chosen**: N/A (chosen).

### Option B: Add E2E tests only, asserting current behavior without focus trap

- **Approach**: Only test Escape/close and permission denial; assert focus stays on the scan button or omit focus assertions.
- **Pros**: Zero `src` changes.
- **Cons**: Fails acceptance criterion "focused overlay"; contradicts the main `barcode-scanner` spec (focus SHALL be trapped); would document broken behavior in tests.
- **Why not chosen**: Acceptance explicitly requires focused overlay and focus behavior coverage; existing spec mandates the trap.

### Option C: Simulate permission denial with Playwright launch flags only

- **Approach**: Rely on default headless Chromium permission behavior or extra launch flags to deny camera.
- **Pros**: No page script override.
- **Cons**: Default behavior depends on browser/environment (prompt vs reject) and cannot deterministically produce a rejected `getUserMedia`; `a11y` tests already proved the `addInitScript` rejection override works reliably.
- **Why not chosen**: The issue asks whether to use a flag or mock; deterministic `addInitScript` rejection is the reliable mock, while fake-camera launch flags in the spec file cover the granted path.

### Option D: Extend existing `e2e/exhaustive/search.spec.ts` instead of new spec files

- **Approach**: Append scanner/empty/404 tests to `search.spec.ts`.
- **Pros**: No new files.
- **Cons**: Mixes scanner camera overrides and route-mocked 404 cases into a search-focused file; harder to read and maintain. Scanner granted-camera tests need file-level launch flags, which would change execution mode for all search tests.
- **Why not chosen**: Dedicated `scanner.spec.ts` and `not-found.spec.ts` keep media overrides isolated and match the exhaustive directory convention.

## Agreed Approach

Use **Option A**: fix scanner overlay focus management per the existing `barcode-scanner` spec with TDD unit coverage, then add `e2e/exhaustive/scanner.spec.ts` and `e2e/exhaustive/not-found.spec.ts` with mocked media/routes, keeping `playwright.config.ts`, CI order, and the existing smoke/exhaustive split untouched.

## Key Decisions

- **Focus management**: Move focus to the close button on open, trap Tab/Shift+Tab across focusable controls inside the dialog, and restore focus to the previously focused element on close. This fixes existing `barcode-scanner` spec drift rather than introducing new product behavior.
- **Camera denial simulation**: Mock `navigator.mediaDevices.getUserMedia` to reject with `DOMException("denied", "NotAllowedError")` via `page.addInitScript`, matching the existing a11y spec pattern.
- **Camera granted simulation**: File-level `test.use` with `permissions: ["camera"]` and fake-camera Chromium args (`--use-fake-device-for-media-stream`, `--use-fake-ui-for-media-stream`) in `scanner.spec.ts`, mirroring the `a11y` project without touching `playwright.config.ts`.
- **Empty/404 coverage**: Mock `/api/cima*` responses for empty results and CN 404 fallback (results + empty fallback); assert unknown route HTTP 404 with default Next.js not-found headings ("404", "This page could not be found.") rather than document title.
- **Project split**: Do not modify `playwright.config.ts` or CI; new exhaustive specs live under `e2e/exhaustive/` and are discovered the same way as existing `search.spec.ts` (smoke project's `testIgnore` only excludes visual/a11y — pre-existing cross-listing).
- **No other app behavior changes**: No changes to search logic, API route, i18n messages, `package.json`, or visual baselines.
- **Autonomous resolution**: Issue #42's open question (playwright flag vs mocking `getUserMedia`) resolved in favor of `addInitScript` rejection for denial and file-level fake-camera launch args for granted scanning; recorded in the batch ledger.

## Open Questions

None blocking. Resolved during brainstorming:

- Permission denial simulation: `addInitScript` overriding `navigator.mediaDevices.getUserMedia` to reject.
- Focused overlay: implement existing spec's focus trap/initial focus/restore as spec-drift fix.
- 404 coverage: route-mocked CN 404 fallback (results + empty) plus unknown route HTTP 404.
