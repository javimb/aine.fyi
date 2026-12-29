## Context Sources

- Code: `src/hooks/use-barcode-scanner.ts`, `src/components/scanner-overlay.tsx`, `src/components/search-bar.tsx`, `src/components/barcode-scanner-button.tsx`
- Logic: `src/lib/query-detection.ts` (`detectQueryType`, `extractCnFromEan13`), `src/lib/validate-barcode.ts` (`validateBarcodeEAN13`)
- Spec: `openspec/specs/barcode-scanner/spec.md` (current EAN-13 behavior contract)
- Docs: `docs/cima-api.md` (CIMA `cn` lookup)
- Deps: `package.json` — `@ericblade/quagga2` `^1.12.1` (current engine); `html5-qrcode` latest `2.3.9`
- GitHub issue #37 — "Add DataMatrix (GS1) barcode scanning support" (deferred scope)

## Design Summary

Replace the barcode scanning engine from `@ericblade/quagga2` with `html5-qrcode`, scoped to EAN-13 only for this change. The user-facing behavior (scan button, camera overlay, permission handling, detection validation, multi-read confirmation, auto-close, camera cleanup, accessibility) is preserved; only the underlying decode engine and camera wiring change. DataMatrix support is deliberately out of scope and captured in GitHub issue #37 for a later change.

## Alternatives Considered

### Option A: Migrate to `html5-qrcode` (chosen)

- **Approach**: Use the `Html5Qrcode` class from `html5-qrcode` as the single engine, configured with `formatsToSupport: [Html5QrcodeSupportedFormats.EAN_13]`, loaded via dynamic import. Replace the manual `getUserMedia` + quagga2 `init`/`start`/`onDetected` wiring with `Html5Qrcode.start()`. Keep the existing validation pipeline (`/^\d{13}$/` regex → `validateBarcodeEAN13` → multi-read confirmation).
- **Pros**: Actively maintained ZXing-based engine; clean, high-level API (camera lifecycle handled by the library); already supports DataMatrix, so a future DataMatrix change is additive with no second migration; drops the extra quagga2 dependency.
- **Cons**: Larger bundle than quagga2 (keeps the existing dynamic-import split); API differs from quagga2, so the hook, its mocks, and its tests must be rewritten.
- **Why chosen**: Matches the agreed direction; a single engine covering EAN-13 now and DataMatrix later.

### Option B: Native `BarcodeDetector` API

- **Approach**: Use the browser's built-in `BarcodeDetector` with `formats: ["ean_13"]`, no third-party dependency.
- **Pros**: Zero bundle cost; native speed; simplest code path.
- **Cons**: Inconsistent cross-browser support (DataMatrix support is missing or limited in several engines, notably Safari); would still require a JS fallback engine, reintroducing the two-engine problem; format coverage varies by device.
- **Why not chosen**: No guarantee of uniform EAN-13 (and future DataMatrix) support across supported browsers; adds a fallback path rather than removing complexity.

### Option C: `@zxing/browser` (raw ZXing)

- **Approach**: Use the ZXing-js browser wrapper directly.
- **Pros**: Direct access to the same ZXing decoders that `html5-qrcode` bundles.
- **Cons**: More manual camera and frame-handling wiring than `html5-qrcode`; essentially re-implements what `html5-qrcode` already provides.
- **Why not chosen**: `html5-qrcode` is the higher-level, better-supported wrapper over the same engine.

### Option D: Keep `@ericblade/quagga2` and add a second engine later

- **Approach**: Stay on quagga2 for EAN-13, and add a separate engine only when DataMatrix is needed.
- **Pros**: No migration now.
- **Cons**: quagga2 has no DataMatrix support, so a second engine would eventually be required anyway; leaves two engines in the codebase; postpones the migration cost.
- **Why not chosen**: The engine swap is best done now, while the scanner surface is small, so the future DataMatrix change becomes purely additive.

## Agreed Approach

Migrate to `html5-qrcode` (Option A), scoped to EAN-13. The `useBarcodeScanner` hook will use the `Html5Qrcode` class configured for EAN-13 only, with the existing validation pipeline and UX preserved. DataMatrix support is deferred to GitHub issue #37.

## Key Decisions

- **Engine**: `html5-qrcode` (latest `2.3.9`), dynamically imported, replacing `@ericblade/quagga2`.
- **Formats**: `[EAN_13]` only for this change.
- **Validation**: keep the existing 3-gate pipeline — `/^\d{13}$/` regex, `validateBarcodeEAN13` checksum, multi-read confirmation (default threshold 3) — unchanged.
- **CIMA mapping**: unchanged — detected EAN-13 flows through `detectQueryType` → `extractCnFromEan13` → `/api/cima?cn=…`.
- **UX/A11y**: button, overlay, permission-denied, retry/dismiss, green flash, `aria-live`, Escape/close, focus trap, rear-camera preference all preserved.
- **Scope cut**: DataMatrix support is not part of this change; captured in GitHub issue #37.

## Open Questions

None blocking for the EAN-13 migration. DataMatrix follow-up questions (sample codes, GTIN indicator digit handling, extra AIs, device reliability) are tracked in GitHub issue #37.
