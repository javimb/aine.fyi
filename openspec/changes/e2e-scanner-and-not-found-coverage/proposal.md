## Why

Playwright E2E coverage is missing for the barcode scanner overlay (open/close, focused overlay, focus trap/Escape, permission denial), empty result states, and 404/not-found behavior. The existing `barcode-scanner` spec already requires focus trapping in the overlay, but `ScannerOverlay` currently only handles Escape, so the "focused overlay" acceptance criterion requires fixing that spec drift before it can be covered.

## What Changes

- Add spec-conformant focus management to `ScannerOverlay`: focus the close button when the overlay opens, trap Tab/Shift+Tab among focusable controls inside the dialog, and restore focus to the previously focused element when it closes.
- Add TDD unit tests in `src/components/scanner-overlay.test.tsx` for initial focus, Tab/Shift+Tab trapping, and focus restoration.
- Add `e2e/exhaustive/scanner.spec.ts` covering scanner open with focus inside the overlay, Tab/Shift+Tab focus trap, close button and Escape close with focus restored, and permission-denied state using mocked `getUserMedia` rejection (retry/dismiss), with file-level fake-camera launch flags for the granted path.
- Add `e2e/exhaustive/not-found.spec.ts` covering empty `resultados` rendering the accessible empty-results status without errors, CN-lookup HTTP 404 falling back to name search (results and empty fallback), and unknown route HTTP 404 rendering the Next.js not-found page.
- Update `barcode-scanner` (focus/restore behavior) and `quality-pipeline` (E2E coverage requirement) specs.
- Keep `playwright.config.ts`, CI job order, smoke/exhaustive project split, `package.json`, i18n messages, and visual baselines unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `barcode-scanner`: clarifies scanner overlay focus management — initial focus in the dialog on open, Tab/Shift+Tab trapped within focusable controls, and focus restored to the opening scanner button on close.
- `quality-pipeline`: adds requirement that E2E tests cover scanner interactions (open, focused overlay, focus trap, Escape/close, permission denied), empty results, CN 404 fallback, and unknown route 404 using route/media mocks without changing the existing smoke/exhaustive split or CI order.

## Impact

- **Code**: `src/components/scanner-overlay.tsx` (focus management effects/refs only; existing Escape/close/permission UI unchanged).
- **Tests**: `src/components/scanner-overlay.test.tsx` (new focus tests), new `e2e/exhaustive/scanner.spec.ts` and `e2e/exhaustive/not-found.spec.ts`.
- **Config/CI/deps**: none (`playwright.config.ts`, `.github/workflows/ci.yml`, `package.json`, lockfile untouched).
- **OpenSpec**: delta specs for `barcode-scanner` and `quality-pipeline`; batch ledger updated.
- **Unchanged**: search/API logic, i18n content, ARIA roles/labels (except focus behavior), visual snapshots, Vitest configuration/coverage thresholds (80/80).
