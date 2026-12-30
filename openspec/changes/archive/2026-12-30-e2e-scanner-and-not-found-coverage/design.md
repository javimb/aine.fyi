## Context

Issue #42 asks for Playwright E2E coverage of scanner interactions (open, focused overlay, Escape/close, permission-denied), empty result sets, and 404/not-found states, while keeping the existing smoke/exhaustive project split and CI order and requiring no new app behavior except tests using route mocks where the app already handles the state.

Current implementation:

- `ScannerOverlay` renders `role="dialog"` with `aria-label`, a top-right close button (`aria-label="Cerrar escáner"`), status/live regions, and permission-denied alert with retry/dismiss buttons. It handles Escape via a document keydown listener, calls `startScanning`/`stopScanning` on open/close, but does not move focus into the dialog, trap Tab, or restore focus. `openspec/specs/barcode-scanner/spec.md` already requires: "Focus SHALL be trapped within the overlay while it is open; Tab/Shift+Tab SHALL NOT move focus outside."
- `SearchBar` already handles empty results (`role="status"` via `EmptyResults`) and CN/EAN-13 404 fallback to `/api/cima?nombre=...` (fallback results or empty array). There is no custom `not-found.tsx`; Next.js renders its default not-found page. Recon on the running app: unknown route returns HTTP 404 with H1 "404" and H2 "This page could not be found." (document title remains the root layout title "¿Es un AINE?" in dev, so tests should not assert `page.title()`).
- `playwright.config.ts` defines `smoke`, `exhaustive`, `visual`, `a11y`; `smoke`/`exhaustive` `testIgnore` only excludes `visual/` and `a11y/`, so new files under `e2e/exhaustive/` are discovered by both projects exactly like existing `search.spec.ts` (pre-existing cross-listing). Keeping config unchanged is a hard constraint.
- Recon confirmed file-level `test.use({ permissions: ["camera"], launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } })` works in an exhaustive spec (scanner opens and shows "Escaneando..." with fake camera) without editing `playwright.config.ts`. `addInitScript` rejecting `getUserMedia` works for deterministic permission denial (used by `e2e/a11y/a11y.spec.ts`).

## Goals / Non-Goals

**Goals:**

- Conform `ScannerOverlay` to the existing focus-trap requirement: initial focus inside dialog (close button), Tab/Shift+Tab cycling inside dialog, focus restoration on close.
- Unit-test focus behavior with TDD in `scanner-overlay.test.tsx`.
- E2E scanner coverage: open, focused overlay, Tab/Shift+Tab trap, close button/Escape close with focus restore, permission-denied alert/retry/dismiss.
- E2E empty-results and 404 coverage: empty `resultados`, CN 404 fallback to name (results and empty fallback), unknown route HTTP 404/not-found page.
- Keep smoke/exhaustive config, CI order, package scripts, dependencies, i18n, visual baselines unchanged.

**Non-Goals:**

- New app features, custom `not-found.tsx` page, i18n 404 copy, or API changes.
- Changing `playwright.config.ts` (project list/ignores/launch flags), CI workflow steps, or `package.json` scripts.
- Covering real camera hardware, real CIMA calls, or barcode decoding end-to-end.
- Changing visual regression snapshots or color tokens.

## Decisions

### Focus management in `ScannerOverlay`

- Add `dialogRef` on the `role="dialog"` container and `previouslyFocusedRef` to remember `document.activeElement` when opening.
- On `open` transition to true: save current active element (typically the scanner button), then focus the first focusable control inside the dialog (the top-right close button). On cleanup/close: restore focus to the saved element if still present. Add `tabIndex={-1}` on the dialog as a focus fallback when no focusable controls exist.
- Extend the existing document keydown listener: Escape still calls `onClose`; on `Tab`, collect focusable elements within the dialog (`button:not([disabled])`, `a[href]`, `input:not([disabled])`, `select:not([disabled])`, `textarea:not([disabled])`, `[tabindex]:not([tabindex="-1"])`). On `Shift+Tab` at the first focusable (or focus outside dialog), preventDefault and focus the last; on `Tab` at the last focusable (or focus outside dialog), preventDefault and focus the first.
- Add a recovery effect keyed on `open`, `error`, and `isScanning`: while open, if `document.activeElement` is outside the dialog (e.g. the permission-denied alert unmounts when Retry clears `error`, dropping focus to `<body>`), focus the first focusable control inside the dialog (fallback: the dialog itself).
- Rationale: minimal code-only fix for existing spec drift; the close button is always present so there is a deterministic initial focus target in both scanning and permission-denied states. Restoring focus to the scanner button is standard modal-dialog accessibility and makes E2E assertions deterministic. The recovery effect keeps focus trapped across conditional UI changes inside the open dialog.

### Unit tests for focus behavior

- Extend `src/components/scanner-overlay.test.tsx`:
  - Opening overlay moves focus to the "Cerrar escáner" button in the dialog.
  - In permission-denied state (close, retry, dismiss focusable), Tab/Shift+Tab cycle within the dialog and never move focus to an external trigger button.
  - Retry/error transitions that unmount or remount the permission-denied alert keep focus inside the dialog.
  - Closing via close button or Escape restores focus to the element that opened the overlay (small stateful harness component).
- Run tests RED before implementing, then GREEN.

### E2E scanner spec (`e2e/exhaustive/scanner.spec.ts`)

- Top-level `test.use({ permissions: ["camera"], launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } })` for granted-camera scanning tests (mirrors `a11y` project; no config edit). Recon verified "Escaneando..." appears with these flags.
- Permission-denied helper via `page.addInitScript` overriding `navigator.mediaDevices.getUserMedia` to reject with `DOMException("denied", "NotAllowedError")`.
- Tests:
  1. Open: click scan button, dialog visible with `aria-label` "Apunta al código de barras", close button focused, "Escaneando..." visible.
  2. Focus trap: with permission-denied state (3 focusable buttons), focus starts on close button; Tab cycles close → retry → dismiss → close; Shift+Tab wraps back to dismiss; focus stays inside dialog (outside form controls never focused).
  3. Close button: closes dialog, focus returns to scan button.
  4. Escape: closes dialog, focus returns to scan button.
  5. Permission denied: alert visible with message, retry and dismiss buttons visible; clicking retry re-attempts `getUserMedia` (call count increases), keeps alert, and leaves focus inside the dialog; clicking dismiss closes overlay and restores focus to scan button.

### E2E empty/404 spec (`e2e/exhaustive/not-found.spec.ts`)

- Tests:
  1. Empty results: route-mock `/api/cima*` with 200 `{ resultados: [] }`, search "zzz", assert `role="status"` visible with "No se han encontrado medicamentos.", zero `[role="article"]`, zero `role="alert"`.
  2. CN 404 fallback to results: route handler returns 404 for requests with `cn=` param and 200 `{ resultados: [GREEN result] }` for `nombre=`; search a 6-digit CN "123456"; assert result card visible, no alert, and request URLs show `cn=123456` then `nombre=123456`.
  3. CN 404 fallback to empty: CN 404, name fallback 200 `{ resultados: [] }`; assert empty-results status visible, zero articles, no alert.
  4. Unknown route not-found: `page.goto("/ruta-inexistente")`, assert response status 404, H1 "404" and H2 "This page could not be found." visible (do not assert document title).
- Rationale: uses only route mocks for states the existing app already handles; no custom not-found page or app changes.

### Project split and CI

- Do not edit `playwright.config.ts`, `.github/workflows/ci.yml`, or `package.json`. New exhaustive specs are auto-discovered under both smoke (pre-existing `testIgnore` covers only visual/a11y) and exhaustive projects; this matches existing `search.spec.ts` behavior and preserves CI order smoke → exhaustive → visual → a11y.
- Verify discovery with `--project=smoke --list` / `--project=exhaustive --list` and run new specs under both projects.

### Spec deltas

- `barcode-scanner` MODIFIED "Scanner overlay close button and keyboard support": initial focus on open (close button), Tab/Shift+Tab trapped within overlay focusable controls, focus restored to opening element on close; keep close/Escape scenarios.
- `quality-pipeline` ADDED "Scanner, empty-results, and not-found E2E coverage": covers scanner open/focus/trap/Escape/close/permission-denied via mocked media, empty results, CN 404 fallback (results/empty), unknown route HTTP 404, mocks only, no config/CI order changes.

## Risks / Trade-offs

- [Focus trap code could interfere with Escape or normal typing] → Keydown listener only intercepts Escape and Tab when open; no focusable inputs inside overlay; unit + E2E tests cover both keys.
- [Restoring focus to unmounted/removed element] → Cleanup checks `previousActiveRef.current?.focus()`; jsdom/browser no-op if element gone; trigger scanner button always remains mounted in SearchBar.
- [File-level `test.use` launchOptions causes separate browser worker] → Playwright supports worker-scoped options per file; recon verified scanner fake camera works; tests still run under both smoke/exhaustive projects.
- [Fake camera test could be timing-sensitive] → Wait for `dialog` visible first and use auto-retrying `toBeVisible` for "Escaneando..." with generous timeout (dynamic `html5-qrcode` import).
- [Default Next.js not-found markup/copy could change with upgrade] → Assert HTTP 404 and semantic headings/text of Next's default page; if Next changes copy, test fails loudly and is easy to update. Documented in test comment.
- [CN fallback test relies on query detection rules (6-digit CN)] → Use "123456" matching `/^\d{6,7}$/` and inspect mocked request URLs to verify fallback sequence.
- [Pre-existing smoke/exhaustive cross-listing means new exhaustive tests also run in smoke] → Known config quirk; explicitly not changed per issue constraint; verify both projects pass.
- [Focus changes affect existing unit tests/a11y?] → Existing tests only assert rendering/Escape/click; run full `npm test`, `npm run test:coverage`, and a11y project in verification.

## Migration Plan

1. Add failing focus unit tests in `scanner-overlay.test.tsx`; implement focus management in `ScannerOverlay`; make unit tests GREEN.
2. Add `e2e/exhaustive/scanner.spec.ts` and verify RED/GREEN if appropriate against test server; run under exhaustive and smoke projects.
3. Add `e2e/exhaustive/not-found.spec.ts`; run under exhaustive and smoke projects.
4. Run full gates: unit tests/coverage (80/80), lint, typecheck, OpenSpec validation, production build + Playwright smoke/exhaustive/visual/a11y.
5. Rollback: revert commits; focus change and two new test files are isolated; no data/config/migration.

## Open Questions

None blocking. Resolved: permission denial simulated via `addInitScript` rejecting `getUserMedia`; granted path uses file-level fake-camera launch flags; focus management fixed per existing spec; 404 coverage includes CN fallback and unknown route default page.
